'use strict';

// auth.middleware.js — requireAuth e requireRole (Integrante 3)
// Uso nas rotas de recursos (Integrante 2):
//   const { requireAuth, requireRole } = require('../middlewares/auth.middleware');
//   router.use(requireAuth);
//   router.post('/', requireRole('ADMIN'), controller.criar);
const { verificarToken } = require('../services/auth.service');

function responderErro(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

/**
 * Exige um JWT válido no cabeçalho "Authorization: Bearer <token>".
 * Em caso de sucesso, disponibiliza { id, nome, email, papel } em req.user.
 */
function requireAuth(req, res, next) {
  const cabecalho = req.headers.authorization || '';
  const [esquema, token] = cabecalho.split(' ');

  if (esquema !== 'Bearer' || !token) {
    return responderErro(res, 401, 'UNAUTHORIZED', 'Token de autenticação não informado.');
  }

  try {
    const payload = verificarToken(token);
    req.user = {
      id: Number(payload.sub),
      nome: payload.nome,
      email: payload.email,
      papel: payload.papel,
    };
    return next();
  } catch (erro) {
    if (erro && erro.name === 'TokenExpiredError') {
      return responderErro(res, 401, 'TOKEN_EXPIRED', 'Sessão expirada. Faça login novamente.');
    }
    if (erro && (erro.name === 'JsonWebTokenError' || erro.name === 'NotBeforeError')) {
      return responderErro(res, 401, 'INVALID_TOKEN', 'Token inválido.');
    }
    return next(erro); // falha inesperada (ex.: JWT_SECRET ausente) -> error.middleware
  }
}

/**
 * Exige que req.user possua um dos papéis informados. Deve vir DEPOIS de requireAuth.
 * Ex.: requireRole('ADMIN')  ou  requireRole('ADMIN', 'USER')
 */
function requireRole(...papeis) {
  const permitidos = papeis.flat();
  return (req, res, next) => {
    if (!req.user) {
      return responderErro(res, 401, 'UNAUTHORIZED', 'Usuário não autenticado.');
    }
    if (!permitidos.includes(req.user.papel)) {
      return responderErro(res, 403, 'FORBIDDEN', 'Você não tem permissão para realizar esta operação.');
    }
    return next();
  };
}

module.exports = { requireAuth, requireRole };
