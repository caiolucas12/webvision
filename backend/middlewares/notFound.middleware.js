'use strict';

// Responde 404 no Envelope_Erro para qualquer rota não correspondida.
function notFound(req, res, next) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Rota não encontrada.' } });
}

module.exports = { notFound };
