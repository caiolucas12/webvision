'use strict';
const { prisma } = require('../database/prisma');
const { apiError } = require('../middlewares/validate.middleware');
const include = { dispositivo: { select: { id: true, nome: true } } };
async function verificarDispositivo(id, db) {
  if (id != null && !await db.dispositivo.findUnique({ where: { id } })) throw apiError(404, 'NOT_FOUND', 'Dispositivo não encontrado.');
}
async function listar(req, res) {
  const data = await prisma.alerta.findMany({ where: req.query, include, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] });
  res.json({ data });
}
async function criar(req, res) {
  const data = await prisma.$transaction(async db => {
    await verificarDispositivo(req.body.dispositivoId, db);
    return db.alerta.create({ data: { ...req.body, criadoPorId: req.user.id }, include });
  });
  res.status(201).json({ data });
}
async function atualizar(req, res) {
  const data = await prisma.$transaction(async db => {
    await verificarDispositivo(req.body.dispositivoId, db);
    return db.alerta.update({ where: { id: req.params.id }, data: req.body, include });
  });
  res.json({ data });
}
async function remover(req, res) { await prisma.alerta.delete({ where: { id: req.params.id } }); res.status(204).end(); }
async function buscar(req, res) {
  const data = await prisma.alerta.findUnique({ where: { id: req.params.id }, include });
  if (!data) throw apiError(404, 'NOT_FOUND', 'Alerta não encontrado.');
  res.json({ data });
}
module.exports = { listar, criar, atualizar, remover, buscar };
