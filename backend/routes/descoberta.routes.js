'use strict';
const router = require('express').Router();
const { requireAuth, requireRole } = require('../middlewares/auth.middleware');
const { validate, asyncHandler: run } = require('../middlewares/validate.middleware');
const schema = require('../validators/descoberta.validator');
const descoberta = require('../services/descoberta.service');
const agentes = require('../services/agentes.service');
// Descoberta e geracao de scripts lidam com credenciais SNMP: somente ADMIN, resposta nunca em cache.
const admin = [requireAuth, requireRole('ADMIN'), (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }];
router.post('/descoberta/executar', admin, validate({ body: schema.executar }), run(async (req, res) => {
  res.json({ data: await descoberta.descobrir(req.body) });
}));
router.post('/descoberta/cadastrar', admin, validate({ body: schema.cadastrar }), run(async (req, res) => {
  res.status(201).json({ data: await descoberta.cadastrar(req.body) });
}));
router.post('/agentes/script', admin, validate({ body: schema.script }), run(async (req, res) => {
  res.json({ data: agentes.gerarScript(req.body) });
}));
module.exports = router;
