'use strict';
// Feature: backend-infraestrutura-banco, Property 2
// Property 2: Hash de senha é reversível apenas pela comparação correta
// **Validates: Requirements 9.1, 9.4**

const test = require('node:test');
const assert = require('node:assert/strict');
const fc = require('fast-check');
const { compareSync } = require('bcryptjs');

const { hashSenha } = require('../../prisma/seed/hashSenha');

// Custo reduzido apenas nos testes, para manter a velocidade (produção usa 10).
const ROUNDS_TESTE = 4;
// bcrypt trunca senhas acima de 72 bytes; o gerador respeita esse limite.
const MAX_BYTES = 72;

/** Senha não vazia, UTF-8 bem formado, sem NUL e com no máximo 72 bytes. */
const senhaValida = fc
  .string({ unit: 'binary', minLength: 1, maxLength: MAX_BYTES })
  .filter(
    (s) =>
      !s.includes('\u0000') &&
      Buffer.byteLength(s, 'utf8') <= MAX_BYTES &&
      Buffer.from(s, 'utf8').toString('utf8') === s,
  );

test('Property 2: compareSync é verdadeiro para a senha correta e falso para qualquer outra', () => {
  fc.assert(
    fc.property(senhaValida, senhaValida, (senha, outraSenha) => {
      fc.pre(senha !== outraSenha);

      const hash = hashSenha(senha, ROUNDS_TESTE);

      assert.notEqual(hash, senha);
      assert.equal(compareSync(senha, hash), true);
      assert.equal(compareSync(outraSenha, hash), false);
    }),
    { numRuns: 100 },
  );
});
