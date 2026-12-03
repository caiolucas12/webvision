'use strict';

// auth.service.js — regras de negócio de autenticação (Integrante 3)
// Usa exclusivamente o model Usuario do Prisma (criado pelo Integrante 1).
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { prisma } = require('../database/prisma');

const SALT_ROUNDS = 10;

/** Erro de domínio com status HTTP e código no padrão do contrato. */
class AuthError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
    this.code = code;
  }
}

/** Lê o segredo em tempo de uso (o dotenv é carregado pelo app/server). */
function obterSegredo() {
  const segredo = process.env.JWT_SECRET;
  if (!segredo) {
    throw new Error('JWT_SECRET não está definido. Configure o arquivo .env.');
  }
  return segredo;
}

/** Remove campos sensíveis antes de devolver o usuário ao cliente. */
function usuarioPublico(usuario) {
  return {
    id: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    papel: usuario.papel,
  };
}

function gerarToken(usuario) {
  return jwt.sign(
    { sub: String(usuario.id), nome: usuario.nome, email: usuario.email, papel: usuario.papel },
    obterSegredo(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
  );
}

function verificarToken(token) {
  return jwt.verify(token, obterSegredo());
}

/** Cadastro público: o papel é SEMPRE USER (nunca vem do corpo da requisição). */
async function registrar({ nome, email, senha }) {
  const emailNormalizado = email.trim().toLowerCase();

  const existente = await prisma.usuario.findUnique({ where: { email: emailNormalizado } });
  if (existente) {
    throw new AuthError(409, 'EMAIL_IN_USE', 'Já existe um usuário cadastrado com este e-mail.');
  }

  const senhaHash = await bcrypt.hash(senha, SALT_ROUNDS);

  try {
    const usuario = await prisma.usuario.create({
      data: { nome: nome.trim(), email: emailNormalizado, senhaHash, papel: 'USER' },
    });
    return usuarioPublico(usuario);
  } catch (erro) {
    // P2002 = violação de unicidade (corrida entre duas requisições com o mesmo e-mail).
    if (erro && erro.code === 'P2002') {
      throw new AuthError(409, 'EMAIL_IN_USE', 'Já existe um usuário cadastrado com este e-mail.');
    }
    throw erro;
  }
}

async function autenticar({ email, senha }) {
  const usuario = await prisma.usuario.findUnique({ where: { email: email.trim().toLowerCase() } });

  // Mensagem única para e-mail inexistente e senha incorreta (evita enumeração de contas).
  const credenciaisInvalidas = new AuthError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha inválidos.');
  if (!usuario) throw credenciaisInvalidas;

  const senhaConfere = await bcrypt.compare(senha, usuario.senhaHash);
  if (!senhaConfere) throw credenciaisInvalidas;

  return { token: gerarToken(usuario), user: usuarioPublico(usuario) };
}

async function buscarUsuarioPorId(id) {
  const usuario = await prisma.usuario.findUnique({ where: { id: Number(id) } });
  if (!usuario) throw new AuthError(401, 'UNAUTHORIZED', 'Usuário não encontrado.');
  return usuarioPublico(usuario);
}

module.exports = {
  AuthError,
  usuarioPublico,
  gerarToken,
  verificarToken,
  registrar,
  autenticar,
  buscarUsuarioPorId,
};
