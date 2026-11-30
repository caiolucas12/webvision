'use strict';

// Origens do Servidor_Estatico (porta 5500) permitidas quando CORS_ORIGIN não está definida.
const ORIGENS_PADRAO = ['http://localhost:5500', 'http://127.0.0.1:5500'];

/**
 * Converte o valor de CORS_ORIGIN (origens separadas por vírgula) em lista.
 * Remove espaços ao redor e descarta entradas vazias.
 * Sem valor definido, devolve ORIGENS_PADRAO.
 */
function parseAllowedOrigins(envValue) {
  if (!envValue) return ORIGENS_PADRAO;
  return envValue
    .split(',')
    .map((origem) => origem.trim())
    .filter((origem) => origem.length > 0);
}

/**
 * Verdadeiro se a origem está na lista. Requisições sem Origin
 * (ex.: curl, mesma origem) são aceitas.
 */
function isOriginAllowed(origin, allowedOrigins) {
  if (!origin) return true;
  return allowedOrigins.includes(origin);
}

/**
 * Monta as opções do pacote `cors` a partir de CORS_ORIGIN.
 */
function buildCorsOptions(envValue) {
  const allowedOrigins = parseAllowedOrigins(envValue);
  return {
    origin(origin, callback) {
      callback(null, isOriginAllowed(origin, allowedOrigins));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204,
  };
}

module.exports = { parseAllowedOrigins, isOriginAllowed, buildCorsOptions, ORIGENS_PADRAO };
