'use strict';

// Feature: backend-infraestrutura-banco, Property 7
// O envelope de erro é sempre bem formado e respeita status/code explícitos.
// **Validates: Requirements 14.6, 14.9**

const test = require('node:test');
const assert = require('node:assert/strict');
const fc = require('fast-check');
const { z } = require('zod');

const { mapErrorToResponse } = require('../../backend/middlewares/error.middleware');

const RUNS = { numRuns: 100 };

const CODIGOS_RECONHECIDOS = ['P2002', 'P2025'];

function assertBemFormado(resultado) {
  assert.equal(typeof resultado, 'object');
  assert.notEqual(resultado, null);
  assert.equal(typeof resultado.status, 'number');
  assert.equal(typeof resultado.code, 'string');
  assert.equal(typeof resultado.message, 'string');
}

// Gera um ZodError real a partir de uma validação que falha.
function criarZodError(campo) {
  const resultado = z.object({ [campo]: z.string() }).safeParse({});
  assert.equal(resultado.success, false);
  return resultado.error;
}

// Erro com status inteiro e code em texto, que não coincide com nenhum caso reconhecido.
const erroExplicitoArb = fc
  .record({
    status: fc.integer({ min: 400, max: 599 }),
    code: fc.string({ minLength: 1 }).filter((c) => !CODIGOS_RECONHECIDOS.includes(c)),
    message: fc.string(),
  })
  .map(({ status, code, message }) => {
    const err = new Error(message);
    err.status = status;
    err.code = code;
    return err;
  });

// Entradas arbitrárias, incluindo as formas reconhecidas e valores não-objeto.
const erroArbitrarioArb = fc.oneof(
  fc.anything(),
  fc.constant(null),
  fc.constant(undefined),
  fc.string().map((m) => new Error(m)),
  fc.string().map((m) => new SyntaxError(m)),
  fc.string({ minLength: 1 }).map((campo) => criarZodError(campo)),
  fc.string().map((m) => Object.assign(new Error(m), { code: 'P2002' })),
  fc.string().map((m) => Object.assign(new Error(m), { code: 'P2025' })),
  fc.record(
    {
      status: fc.oneof(fc.integer(), fc.string(), fc.constant(undefined)),
      code: fc.oneof(fc.string(), fc.integer(), fc.constant(undefined)),
      message: fc.oneof(fc.string(), fc.integer(), fc.constant(undefined)),
      name: fc.oneof(fc.string(), fc.constant('ZodError')),
      type: fc.oneof(fc.string(), fc.constant('entity.parse.failed')),
    },
    { requiredKeys: [] }
  ),
  erroExplicitoArb
);

test('Property 7: o resultado é sempre bem formado para qualquer erro de entrada', () => {
  fc.assert(
    fc.property(erroArbitrarioArb, (err) => {
      assertBemFormado(mapErrorToResponse(err));
    }),
    RUNS
  );
});

test('Property 7: status e code explícitos são preservados', () => {
  fc.assert(
    fc.property(erroExplicitoArb, (err) => {
      const resultado = mapErrorToResponse(err);
      assertBemFormado(resultado);
      assert.equal(resultado.status, err.status);
      assert.equal(resultado.code, err.code);
    }),
    RUNS
  );
});

test('Property 7: ZodError, P2002 e P2025 são mapeados mesmo com status/code explícitos', () => {
  fc.assert(
    fc.property(
      fc.string({ minLength: 1 }),
      fc.integer({ min: 400, max: 599 }),
      fc.string({ minLength: 1 }),
      (campo, status, code) => {
        const zod = criarZodError(campo);
        zod.status = status;
        zod.code = code;
        const rZod = mapErrorToResponse(zod);
        assertBemFormado(rZod);
        assert.equal(rZod.status, 400);
        assert.equal(rZod.code, 'VALIDATION_ERROR');

        const p2002 = mapErrorToResponse(Object.assign(new Error('x'), { code: 'P2002', status }));
        assertBemFormado(p2002);
        assert.equal(p2002.status, 409);
        assert.equal(p2002.code, 'CONFLICT');

        const p2025 = mapErrorToResponse(Object.assign(new Error('x'), { code: 'P2025', status }));
        assertBemFormado(p2025);
        assert.equal(p2025.status, 404);
        assert.equal(p2025.code, 'NOT_FOUND');
      }
    ),
    RUNS
  );
});
