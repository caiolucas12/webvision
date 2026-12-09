'use strict';
// Coletor periodico: consulta por SNMP os dispositivos com snmpAtivo e grava as leituras.
const { prisma } = require('../database/prisma');
const snmp = require('./snmp.service');
const dispositivos = require('./dispositivos.service');

const estados = new Map(); // id do dispositivo -> estado da coleta
let timer = null;
let emExecucao = false;

function estadoDe(id) {
  if (!estados.has(id)) estados.set(id, snmp.novoEstado());
  return estados.get(id);
}

/** Coleta um dispositivo. Em falha, marca como offline (cpu/ram nulos, igual ao CRUD). */
async function coletarDispositivo(d, coletar = snmp.coletar) {
  try {
    const leitura = await coletar(d, estadoDe(d.id));
    await dispositivos.registrarLeitura(d.id, leitura);
    return { id: d.id, ok: true, leitura };
  } catch (err) {
    await prisma.dispositivo.update({ where: { id: d.id }, data: { status: 'offline', cpu: null, ram: null, vmsAtivas: null } });
    return { id: d.id, ok: false, erro: err.message };
  }
}

async function coletarTodos() {
  if (emExecucao) return [];
  emExecucao = true;
  try {
    const lista = await prisma.dispositivo.findMany({ where: { snmpAtivo: true, snmpCommunity: { not: null } } });
    return await Promise.all(lista.map(d => coletarDispositivo(d)));
  } finally { emExecucao = false; }
}

function iniciar(intervaloMs = Number(process.env.SNMP_POLL_INTERVAL_MS ?? 30000)) {
  if (timer || !(intervaloMs > 0)) return false;
  timer = setInterval(() => coletarTodos().catch(e => console.error('Falha na coleta SNMP:', e.message)), intervaloMs);
  timer.unref();
  return true;
}

function parar() { if (timer) clearInterval(timer); timer = null; }

module.exports = { coletarDispositivo, coletarTodos, iniciar, parar };
