'use strict';

// Função pura: traduz qualquer erro para { status, code, message }.
function mapErrorToResponse(err) {
  if (err?.name === 'ZodError') {
    return { status: 400, code: 'VALIDATION_ERROR', message: 'Dados inválidos.' };
  }
  if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    return { status: 400, code: 'INVALID_JSON', message: 'JSON malformado.' };
  }
  if (err?.code === 'P2002') {
    return { status: 409, code: 'CONFLICT', message: 'Registro já existe.' };
  }
  if (err?.code === 'P2025') {
    return { status: 404, code: 'NOT_FOUND', message: 'Registro não encontrado.' };
  }
  if (typeof err?.status === 'number' && typeof err?.code === 'string') {
    const message = typeof err.message === 'string' && err.message ? err.message : 'Erro.';
    return { status: err.status, code: err.code, message };
  }
  return { status: 500, code: 'INTERNAL_ERROR', message: 'Erro interno do servidor.' };
}

// Middleware de erro do Express (4 argumentos).
function errorMiddleware(err, req, res, next) {
  const resposta = mapErrorToResponse(err);
  if (resposta.status === 500) {
    // Log completo apenas no servidor; a resposta nunca inclui pilha ou detalhes internos.
    console.error(err);
  }
  res.status(resposta.status).json({ error: { code: resposta.code, message: resposta.message } });
}

module.exports = { errorMiddleware, mapErrorToResponse };
