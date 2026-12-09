'use strict';
const service = require('../services/dispositivos.service');
const listar = async (req, res) => res.json({ data: await service.listar() });
const buscar = async (req, res) => res.json({ data: await service.buscarPublico(req.params.id) });
const criar = async (req, res) => res.status(201).json({ data: await service.criar(req.body) });
const atualizar = async (req, res) => res.json({ data: await service.atualizar(req.params.id, req.body) });
const remover = async (req, res) => { await service.remover(req.params.id); res.status(204).end(); };
const registrarLeitura = async (req, res) => res.status(201).json({ data: await service.registrarLeitura(req.params.id, req.body) });
const historico = async (req, res) => res.json({ data: await service.historico(req.params.id) });
const coletor = require('../services/snmp.coletor');
const coletarSnmp = async (req, res) => {
  const d = await service.buscar(req.params.id);
  if (!d.snmpAtivo || !d.snmpCommunity) throw require('../middlewares/validate.middleware').apiError(422, 'VALIDATION_ERROR', 'SNMP nao configurado para este dispositivo.');
  res.json({ data: await coletor.coletarDispositivo(d) });
};
module.exports = { coletarSnmp, listar, buscar, criar, atualizar, remover, registrarLeitura, historico };
