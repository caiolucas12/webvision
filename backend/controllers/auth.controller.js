'use strict';

// auth.controller.js — controllers de autenticação (Integrante 3)
// Respostas no padrão do contrato: { data } em sucesso e { error: { code, message } } em erro.
const { z } = require('zod');
const authService = require('../services/auth.service');

// Validação com Zod (auth.validator.js não tem responsável definido no plano;
// os schemas ficam aqui e podem ser extraídos depois sem alterar o contrato).
const registerSchema = z
  .object({
    nome: z.string({ required_error: 'Nome é obrigatório.' }).trim().min(2, 'O nome deve ter ao menos 2 caracteres.').max(100),
    email: z.string({ required_error: 'E-mail é obrigatório.' }).trim().email('E-mail inválido.').max(150),
    senha: z.string({ required_error: 'Senha é obrigatória.' }).min(6, 'A senha deve ter ao menos 6 caracteres.').max(72),
  })
  .strict(); // rejeita campos extras (ex.: "papel"), impedindo auto-promoção a ADMIN

const loginSchema = z.object({
  email: z.string({ required_error: 'E-mail é obrigatório.' }).trim().email('E-mail inválido.'),
  senha: z.string({ required_error: 'Senha é obrigatória.' }).min(1, 'Senha é obrigatória.'),
});

function validar(schema, corpo, res) {
  const resultado = schema.safeParse(corpo === undefined || corpo === null ? {} : corpo);
  if (resultado.success) return resultado.data;
  const mensagem = resultado.error.issues.map((i) => i.message).join(' ');
  res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: mensagem || 'Dados inválidos.' } });
  return null;
}

/** Converte AuthError em resposta; qualquer outro erro vai para o error.middleware. */
function tratarErro(erro, res, next) {
  if (erro instanceof authService.AuthError) {
    return res.status(erro.status).json({ error: { code: erro.code, message: erro.message } });
  }
  return next(erro);
}

async function register(req, res, next) {
  const dados = validar(registerSchema, req.body, res);
  if (!dados) return;
  try {
    const user = await authService.registrar(dados);
    return res.status(201).json({ data: user });
  } catch (erro) {
    return tratarErro(erro, res, next);
  }
}

async function login(req, res, next) {
  const dados = validar(loginSchema, req.body, res);
  if (!dados) return;
  try {
    const resultado = await authService.autenticar(dados);
    return res.status(200).json({ data: resultado });
  } catch (erro) {
    return tratarErro(erro, res, next);
  }
}

async function me(req, res, next) {
  try {
    const user = await authService.buscarUsuarioPorId(req.user.id);
    return res.status(200).json({ data: user });
  } catch (erro) {
    return tratarErro(erro, res, next);
  }
}

module.exports = { register, login, me };
