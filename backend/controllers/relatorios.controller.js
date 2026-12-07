'use strict';
const { prisma } = require('../database/prisma');
const { janela, resumir, series } = require('../services/relatorios.service');
async function listar(req, res) {
  const periodo = janela(req.query.periodo);
  const [ds, ls, as] = await prisma.$transaction([
    prisma.dispositivo.findMany({ select: { id: true, nome: true }, orderBy: { id: 'asc' } }),
    prisma.leitura.findMany({ where: { coletadoEm: periodo } }),
    prisma.alerta.findMany({ where: { createdAt: periodo }, select: { dispositivoId: true } }),
  ]);
  res.json({ data: resumir(ds, ls, as) });
}
async function listarSeries(req, res) {
  const ls = await prisma.leitura.findMany({ where: { coletadoEm: janela(req.query.periodo) } });
  res.json({ data: series(ls, req.query.periodo) });
}
async function kpis(req, res) {
  const [dispositivosTotal, dispositivosOnline, alertasAtivos, leitura, vms] = await prisma.$transaction([
    prisma.dispositivo.count(), prisma.dispositivo.count({ where: { status: 'online' } }),
    prisma.alerta.count({ where: { ativo: true } }),
    prisma.leitura.aggregate({ where: { coletadoEm: janela('24h') }, _avg: { uptimePercent: true, latenciaMs: true } }),
    prisma.dispositivo.aggregate({ where: { status: 'online' }, _sum: { vmsAtivas: true } }),
  ]);
  res.json({ data: { dispositivosTotal, dispositivosOnline, alertasAtivos, uptimeMedio: leitura._avg.uptimePercent, latenciaMedia: leitura._avg.latenciaMs, vmsAtivas: vms._sum.vmsAtivas ?? 0 } });
}
module.exports = { listar, listarSeries, kpis };
