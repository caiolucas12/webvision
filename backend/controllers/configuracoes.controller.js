'use strict';
const { prisma } = require('../database/prisma');
const { apiError } = require('../middlewares/validate.middleware');
async function buscar(db) {
  const atual = await db.configuracaoSistema.findFirst({ orderBy: { id: 'asc' } });
  if (!atual) throw apiError(404, 'NOT_FOUND', 'Configurações não encontradas. Execute o seed.');
  return atual;
}
async function obter(req, res) { res.json({ data: await buscar(prisma) }); }
async function atualizar(req, res) {
  const data = await prisma.$transaction(async db => {
    const atual = await buscar(db);
    const final = { ...atual, ...req.body };
    if (final.alertasEmail && !final.emailDestino) throw apiError(400, 'VALIDATION_ERROR', 'Informe o e-mail de destino.');
    return db.configuracaoSistema.update({ where: { id: atual.id }, data: req.body });
  });
  res.json({ data });
}
module.exports = { obter, atualizar };
