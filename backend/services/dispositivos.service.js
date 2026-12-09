'use strict';
const { prisma } = require('../database/prisma');
const { apiError } = require('../middlewares/validate.middleware');

const icones = { Servidor: ['SV', 'servidor'], Desktop: ['PC', 'desktop'], Notebook: ['NB', 'laptop'] };
function dadosDispositivo(entrada, atual = {}) {
  const { tipo_icone, ...dados } = entrada;
  const [icone, classe] = icones[dados.tipo ?? atual.tipo] || ['PC', 'desktop'];
  if (!atual.id || (dados.tipo && dados.tipo !== atual.tipo)) {
    dados.icone ??= icone;
    dados.tipoIcone ??= tipo_icone ?? classe;
  } else if (tipo_icone !== undefined) dados.tipoIcone ??= tipo_icone;
  if (dados.icone && !dados.tipoIcone) dados.tipoIcone = ({SV:'servidor', DB:'database', PC:'desktop', NB:'laptop'})[dados.icone] || classe;
  const status = dados.status ?? atual.status ?? 'online';
  if (status === 'offline') { dados.cpu = null; dados.ram = null; }
  else if (!atual.id || atual.status === 'offline') { dados.cpu ??= 0; dados.ram ??= 0; }
  return dados;
}
async function buscar(id, db = prisma) {
  const dispositivo = await db.dispositivo.findUnique({ where: { id } });
  if (!dispositivo) throw apiError(404, 'NOT_FOUND', 'Dispositivo não encontrado.');
  return dispositivo;
}
const buscarPublico = async (id) => publico(await buscar(id));
async function verificarIp(db, ip, id) {
  const existente = await db.dispositivo.findFirst({ where: { ip, ...(id ? { id: { not: id } } : {}) } });
  if (existente) throw apiError(409, 'CONFLICT', 'Endereço IP já cadastrado.');
}
const publico = ({ snmpCommunity, ...d }) => ({ ...d, snmpConfigurado: Boolean(snmpCommunity) }); // a community nunca sai pela API
async function listar() { return (await prisma.dispositivo.findMany({ orderBy: { id: 'asc' } })).map(publico); }
function criar(entrada) { return prisma.$transaction(async db => {
  await verificarIp(db, entrada.ip);
  return publico(await db.dispositivo.create({ data: dadosDispositivo(entrada) }));
}); }
function atualizar(id, entrada) { return prisma.$transaction(async db => {
  const atual = await buscar(id, db);
  if (entrada.ip !== undefined) await verificarIp(db, entrada.ip, id);
  return publico(await db.dispositivo.update({ where: { id }, data: dadosDispositivo(entrada, atual) }));
}); }
function remover(id) { return prisma.dispositivo.delete({ where: { id } }); }
function registrarLeitura(id, entrada) { return prisma.$transaction(async db => {
  await buscar(id, db);
  const leitura = await db.leitura.create({ data: { ...entrada, dispositivoId: id, coletadoEm: entrada.coletadoEm ?? new Date() } });
  const ultima = await db.leitura.findFirst({ where: { dispositivoId: id }, orderBy: [{ coletadoEm: 'desc' }, { id: 'desc' }] });
  if (ultima.id === leitura.id) await db.dispositivo.update({ where: { id }, data: { cpu: leitura.cpu, ram: leitura.ram, status: 'online', vmsAtivas: leitura.vmsAtivas } });
  return leitura;
}); }
async function historico(id) {
  await buscar(id);
  return prisma.leitura.findMany({ where: { dispositivoId: id }, orderBy: [{ coletadoEm: 'desc' }, { id: 'desc' }] });
}
module.exports = { listar, buscar, buscarPublico, criar, atualizar, remover, registrarLeitura, historico };
