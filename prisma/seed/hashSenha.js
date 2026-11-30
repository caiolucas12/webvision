'use strict';

const bcrypt = require('bcryptjs');

const RODADAS_PADRAO = 10;

/**
 * Gera o hash bcrypt de uma senha.
 * O padrão (e o mínimo usado em produção) é de 10 rodadas de salt.
 * Os testes podem informar um valor menor para ganhar velocidade.
 *
 * @param {string} senha
 * @param {number} [rounds=10]
 * @returns {string}
 */
function hashSenha(senha, rounds = RODADAS_PADRAO) {
  return bcrypt.hashSync(senha, rounds);
}

module.exports = { hashSenha };
