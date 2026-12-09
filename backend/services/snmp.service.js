'use strict';
// Coleta SNMP v2c via net-snmp. As funcoes de calculo sao puras para facilitar os testes.
const snmp = require('net-snmp');

const OID = Object.freeze({
  cpuLoad: '1.3.6.1.2.1.25.3.3.1.2',      // hrProcessorLoad (por nucleo)
  storage: '1.3.6.1.2.1.25.2.3.1',        // hrStorageTable
  ramType: '1.3.6.1.2.1.25.2.1.2',        // hrStorageRam
  ifType: '1.3.6.1.2.1.2.2.1.3',          // ifType
  ifHCIn: '1.3.6.1.2.1.31.1.1.1.6',       // ifHCInOctets (64 bits)
  ifHCOut: '1.3.6.1.2.1.31.1.1.1.10',     // ifHCOutOctets (64 bits)
});
const IF_LOOPBACK = 24;
const MAX64 = (1n << 64n);

function arredondar(n) { return Math.round(n * 100) / 100; }

/** Converte Integer/Counter/Gauge (number) ou Counter64 (Buffer) em BigInt. */
function paraBigInt(valor) {
  if (Buffer.isBuffer(valor)) return valor.length ? BigInt('0x' + valor.toString('hex')) : 0n;
  if (typeof valor === 'bigint') return valor;
  if (typeof valor === 'number' && Number.isFinite(valor)) return BigInt(Math.trunc(valor));
  return null;
}

/** Agrupa varbinds de uma tabela por indice: { indice: { coluna: valor } }. */
function agruparTabela(varbinds, prefixo) {
  const linhas = new Map();
  for (const vb of varbinds) {
    if (!vb.oid.startsWith(prefixo + '.')) continue;
    const [coluna, ...indice] = vb.oid.slice(prefixo.length + 1).split('.');
    const chave = indice.join('.');
    if (!linhas.has(chave)) linhas.set(chave, {});
    linhas.get(chave)[coluna] = vb.value;
  }
  return linhas;
}

/** CPU (%): media de hrProcessorLoad entre os nucleos. */
function calcularCpu(varbinds) {
  const cargas = varbinds.map(v => Number(v.value)).filter(Number.isFinite);
  return cargas.length ? arredondar(cargas.reduce((s, v) => s + v, 0) / cargas.length) : null;
}

/** RAM (%): usado/total da linha hrStorageRam da hrStorageTable. */
function calcularRam(varbinds) {
  for (const l of agruparTabela(varbinds, OID.storage).values()) {
    if (String(l['2']) !== OID.ramType) continue;
    const total = Number(l['5']);
    const usado = Number(l['6']);
    if (total > 0 && Number.isFinite(usado)) return arredondar(Math.min(100, (usado / total) * 100));
  }
  return null;
}

/** Soma os contadores das interfaces, ignorando loopback. Retorna { entrada, saida } em BigInt. */
function somarOctetos(tipos, entradas, saidas) {
  const loopback = new Set();
  for (const vb of tipos) if (Number(vb.value) === IF_LOOPBACK) loopback.add(vb.oid.split('.').pop());
  const soma = (vbs) => {
    let total = 0n; let achou = false;
    for (const vb of vbs) {
      if (loopback.has(vb.oid.split('.').pop())) continue;
      const v = paraBigInt(vb.value);
      if (v !== null) { total += v; achou = true; }
    }
    return achou ? total : null;
  };
  return { entrada: soma(entradas), saida: soma(saidas) };
}

/** bits/s entre duas amostras de contador. Retorna null sem amostra anterior ou se o contador reiniciou. */
function taxaBps(anterior, atual, segundos) {
  if (anterior === null || anterior === undefined || atual === null || segundos <= 0) return null;
  const delta = atual >= anterior ? atual - anterior : null;
  return delta === null ? null : arredondar(Number(delta * 8n) / segundos);
}

/** Percentual de sucesso nas ultimas `janela` tentativas (estado em memoria). */
function registrarTentativa(estado, ok, janela = 100) {
  estado.tentativas.push(ok ? 1 : 0);
  if (estado.tentativas.length > janela) estado.tentativas.shift();
  return arredondar((estado.tentativas.reduce((s, v) => s + v, 0) / estado.tentativas.length) * 100);
}

function novoEstado() { return { tentativas: [], contadores: null }; }

// --- Acesso de rede (net-snmp) ---------------------------------------------------------------
function abrirSessao(dispositivo, opcoes = {}) {
  const timeout = opcoes.timeoutMs ?? Number(process.env.SNMP_TIMEOUT_MS ?? 3000);
  const sessao = snmp.createSession(dispositivo.ip, dispositivo.snmpCommunity, {
    port: dispositivo.snmpPorta ?? 161, version: snmp.Version2c, timeout, retries: 1,
  });
  sessao.on('error', () => {}); // erros de socket chegam tambem pelos callbacks
  return sessao;
}

function obter(sessao, oids) {
  return new Promise((resolve, reject) => sessao.get(oids, (err, vbs) => err ? reject(err) : resolve(vbs)));
}

const OID_SISTEMA = Object.freeze({ descricao: '1.3.6.1.2.1.1.1.0', uptime: '1.3.6.1.2.1.1.3.0', nome: '1.3.6.1.2.1.1.5.0' });
/** Consulta sysDescr/sysUpTime/sysName de um IP. Lanca erro se nao houver resposta SNMP. */
async function sondar(ip, { community, porta = 161, timeoutMs } = {}, { abrir = abrirSessao } = {}) {
  const sessao = abrir({ ip, snmpCommunity: community, snmpPorta: porta }, { timeoutMs: timeoutMs ?? Number(process.env.SNMP_DISCOVERY_TIMEOUT_MS ?? 1500) });
  try {
    const vbs = await obter(sessao, [OID_SISTEMA.descricao, OID_SISTEMA.uptime, OID_SISTEMA.nome]);
    if (vbs.some(vb => snmp.isVarbindError(vb))) throw new Error('Resposta SNMP invalida.');
    const texto = (vb) => Buffer.isBuffer(vb.value) ? vb.value.toString('utf8') : String(vb.value ?? '');
    return { ip, descricao: texto(vbs[0]).slice(0, 255), uptimeCentesimos: Number(vbs[1].value) || 0, nome: texto(vbs[2]).slice(0, 100) };
  } finally {
    sessao.close();
  }
}
/** Percorre uma subarvore e devolve os varbinds validos. */
function percorrer(sessao, oid) {
  return new Promise((resolve, reject) => {
    const acc = [];
    sessao.subtree(oid, 20, (vbs) => { for (const vb of vbs) if (!snmp.isVarbindError(vb)) acc.push(vb); },
      (err) => err ? reject(err) : resolve(acc));
  });
}

/**
 * Consulta um dispositivo e devolve a leitura. Lanca erro se o equipamento nao responder
 * ou nao expuser CPU/RAM (HOST-RESOURCES-MIB).
 * `estado` guarda contadores anteriores e historico de tentativas do dispositivo.
 */
async function coletar(dispositivo, estado = novoEstado(), { agora = () => Date.now(), abrir = abrirSessao } = {}) {
  const sessao = abrir(dispositivo);
  try {
    const inicio = agora();
    await obter(sessao, ['1.3.6.1.2.1.1.3.0']); // sysUpTime: mede latencia e confirma que responde
    const latenciaMs = Math.max(0, agora() - inicio);
    const [cpuVbs, storage, tipos, entradas, saidas] = await Promise.all([
      percorrer(sessao, OID.cpuLoad), percorrer(sessao, OID.storage), percorrer(sessao, OID.ifType),
      percorrer(sessao, OID.ifHCIn), percorrer(sessao, OID.ifHCOut),
    ]);
    const cpu = calcularCpu(cpuVbs);
    const ram = calcularRam(storage);
    if (cpu === null || ram === null) throw new Error('Equipamento nao expoe CPU/RAM (HOST-RESOURCES-MIB).');
    const vmsAtivas = dispositivo.oidVms ? (await percorrer(sessao, dispositivo.oidVms)).length : null;

    const t = agora();
    const atual = somarOctetos(tipos, entradas, saidas);
    const ant = estado.contadores;
    const segundos = ant ? (t - ant.t) / 1000 : 0;
    const leitura = {
      cpu, ram, latenciaMs,
      trafegoEntradaBps: ant ? taxaBps(ant.entrada, atual.entrada, segundos) : null,
      trafegoSaidaBps: ant ? taxaBps(ant.saida, atual.saida, segundos) : null,
      vmsAtivas,
    };
    estado.contadores = { ...atual, t };
    leitura.uptimePercent = registrarTentativa(estado, true);
    return leitura;
  } catch (err) {
    registrarTentativa(estado, false);
    throw err;
  } finally {
    sessao.close();
  }
}

module.exports = { OID, paraBigInt, agruparTabela, calcularCpu, calcularRam, somarOctetos, taxaBps,
  registrarTentativa, novoEstado, coletar, sondar };
