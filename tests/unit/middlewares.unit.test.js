'use strict';
// Testes de exemplo dos middlewares de erro e de rota não encontrada.
// Validates: Requirements 14.1, 14.3, 14.4, 14.5, 14.7, 14.8
const test = require('node:test');
const assert = require('node:assert/strict');
const { mapErrorToResponse, errorMiddleware } = require('../../backend/middlewares/error.middleware');
const { notFound } = require('../../backend/middlewares/notFound.middleware');

// Resposta falsa que captura status e corpo enviados.
function criarResFake() {
  const res = {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(corpo) {
      this.body = corpo;
      return this;
    },
  };
  return res;
}

test('mapErrorToResponse: ZodError vira 400 VALIDATION_ERROR (14.3)', () => {
  const err = new Error('invalid');
  err.name = 'ZodError';
  assert.deepEqual(mapErrorToResponse(err), {
    status: 400,
    code: 'VALIDATION_ERROR',
    message: 'Dados inválidos.',
  });
});

test('mapErrorToResponse: JSON malformado vira 400 INVALID_JSON (14.2)', () => {
  const resposta = mapErrorToResponse(Object.assign(new SyntaxError('x'), { type: 'entity.parse.failed' }));
  assert.equal(resposta.status, 400);
  assert.equal(resposta.code, 'INVALID_JSON');
});

test('mapErrorToResponse: Prisma P2002 vira 409 CONFLICT (14.4)', () => {
  const resposta = mapErrorToResponse(Object.assign(new Error('unique'), { code: 'P2002' }));
  assert.equal(resposta.status, 409);
  assert.equal(resposta.code, 'CONFLICT');
});

test('mapErrorToResponse: Prisma P2025 vira 404 NOT_FOUND (14.5)', () => {
  const resposta = mapErrorToResponse(Object.assign(new Error('missing'), { code: 'P2025' }));
  assert.equal(resposta.status, 404);
  assert.equal(resposta.code, 'NOT_FOUND');
});

test('mapErrorToResponse: erro genérico vira 500 INTERNAL_ERROR (14.7)', () => {
  assert.deepEqual(mapErrorToResponse(new Error('boom')), {
    status: 500,
    code: 'INTERNAL_ERROR',
    message: 'Erro interno do servidor.',
  });
});

test('notFound responde 404 NOT_FOUND no envelope de erro (14.1)', () => {
  const res = criarResFake();
  notFound({}, res, () => {});
  assert.equal(res.statusCode, 404);
  assert.equal(res.body.error.code, 'NOT_FOUND');
  assert.equal(typeof res.body.error.message, 'string');
});

test('errorMiddleware 500 registra o erro no log e omite a pilha da resposta (14.8)', (t) => {
  const logs = [];
  t.mock.method(console, 'error', (...args) => logs.push(args));

  const err = new Error('segredo interno do banco');
  const res = criarResFake();
  errorMiddleware(err, {}, res, () => {});

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, {
    error: { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor.' },
  });
  const serializado = JSON.stringify(res.body);
  assert.ok(!serializado.includes('stack'));
  assert.ok(!serializado.includes('segredo interno do banco'));
  assert.ok(!serializado.includes('at '));
  assert.equal(logs.length, 1);
  assert.equal(logs[0][0], err);
});
