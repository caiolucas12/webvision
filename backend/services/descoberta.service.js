'use strict';
// Descoberta de equipamentos SNMP por consultas unicast (um GET por IP). Nao usa broadcast,
// portanto funciona na rede bridge do Docker e em sub-redes roteaveis.
const { isIPv4 } = require('node:net');
const { prisma } = require('../database/prisma');
const { apiError } = require('../middlewares/validate.middleware');
const snmp = require('./snmp.service');
const coletor = require('./snmp.coletor');
const dispositivos = require('./dispositivos.service');
const MAX_HOSTS = 1024; // /22
const paraInt = (ip) => ip.split('.').reduce((a, o) => a * 256 + Number(o), 0);
const paraIp = (n) => [24, 16, 8, 0].map(s => Math.floor(n / 2 ** s) % 256).join('.');
/** Expande um CIDR IPv4 (ou IP unico) na lista de hosts. Exclui rede e broadcast quando prefixo <= 30. */
function expandirCidr(entrada, max = MAX_HOSTS) {
  const [ip, prefixoTxt = '32'] = String(entrada).trim().split('/');
  if (!isIPv4(ip) || !/^\d{1,2}$/.test(prefixoTxt) || Number(prefixoTxt) > 32) throw apiError(400, 'VALIDATION_ERROR', 'Sub-rede invalida. Use o formato 192.168.1.0/24.');
  const prefixo = Number(prefixoTxt);
  const total = 2 ** (32 - prefixo);
  const inicio = Math.floor(paraInt(ip) / total) * total;
  const [de, ate] = prefixo >= 31 ? [inicio, inicio + total - 1] : [inicio + 1, inicio + total - 2];
  if (ate - de + 1 > max) throw apiError(422, 'VALIDATION_ERROR', `Sub-rede muito grande. O limite e ${max} enderecos (/22).`);
  const lista = [];
  for (let n = de; n <= ate; n++) lista.push(paraIp(n));
  return lista;
}
/** Executa `fn` sobre os itens com no maximo `limite` chamadas simultaneas. */
async function emLotes(itens, limite, fn) {
  const resultados = new Array(itens.length);
  let proximo = 0;
  const trabalhador = async () => { while (proximo < itens.length) { const i = proximo++; resultados[i] = await fn(itens[i]); } };
  await Promise.all(Array.from({ length: Math.min(limite, itens.length) }, trabalhador));
  return resultados;
}
function inferirSistema(descricao) {
  if (/windows/i.test(descricao)) return 'Windows';
  if (/linux/i.test(descricao)) return 'Linux';
  return (descricao.split(/\s+/)[0] || 'Desconhecido').slice(0, 60);
}
/** Varre a sub-rede e devolve os equipamentos que responderam ao SNMP. A community nao e gravada. */
async function descobrir({ cidr, community, porta = 161 }, { sondar = snmp.sondar, concorrencia = Number(process.env.SNMP_DISCOVERY_CONCURRENCY ?? 64) } = {}) {
  const ips = expandirCidr(cidr);
  const respostas = await emLotes(ips, concorrencia, ip => sondar(ip, { community, porta }).catch(() => null));
  const encontrados = respostas.filter(Boolean);
  const cadastrados = new Set((await prisma.dispositivo.findMany({ where: { ip: { in: encontrados.map(e => e.ip) } }, select: { ip: true } })).map(d => d.ip));
  return {
    verificados: ips.length,
    encontrados: encontrados.map(e => ({ ...e, nome: e.nome || e.ip, sistema: inferirSistema(e.descricao), cadastrado: cadastrados.has(e.ip) })),
  };
}
/** Cadastra os equipamentos escolhidos com SNMP ativo e dispara a primeira coleta. */
async function cadastrar({ community, porta = 161, dispositivos: lista }, { coletarAgora = coletor.coletarDispositivo } = {}) {
  const criados = []; const ignorados = [];
  for (const item of lista) {
    try {
      const d = await dispositivos.criar({ nome: item.nome, ip: item.ip, tipo: item.tipo ?? 'Servidor', sistema: item.sistema ?? 'Desconhecido', snmpAtivo: true, snmpCommunity: community, snmpPorta: porta });
      criados.push(d);
    } catch (err) {
      ignorados.push({ ip: item.ip, motivo: err.status === 409 ? 'IP ja cadastrado.' : 'Falha ao cadastrar.' });
    }
  }
  // Primeira coleta em segundo plano: o periodico (SNMP_POLL_INTERVAL_MS) assume em seguida.
  for (const d of criados) prisma.dispositivo.findUnique({ where: { id: d.id } }).then(raw => raw && coletarAgora(raw)).catch(() => {});
  return { criados, ignorados };
}
module.exports = { expandirCidr, descobrir, cadastrar, inferirSistema };
