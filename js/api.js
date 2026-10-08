// api.js — camada de acesso HTTP via Fetch (ESM)
// Centraliza todas as requisições à API REST (json-server) e o tratamento de erros.
import { API_BASE_URL } from "./config.js";

/**
 * Erro de API com informação de status para tratamento no chamador.
 */
export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/**
 * Executa uma requisição Fetch e trata respostas e falhas de rede.
 * @param {string} path - caminho relativo (ex.: "/dispositivos").
 * @param {RequestInit} options - opções do fetch.
 * @returns {Promise<any>} corpo da resposta em JSON (ou null se vazio).
 */
async function request(path, options = {}) {
  const url = `${API_BASE_URL}${path}`;
  let response;

  try {
    response = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
  } catch (networkError) {
    // Falha de rede: servidor fora do ar, CORS, DNS, etc.
    throw new ApiError(
      "Não foi possível conectar à API. Verifique se o json-server está rodando (npm run api).",
      0
    );
  }

  if (!response.ok) {
    throw new ApiError(
      `Falha na requisição (${response.status} ${response.statusText}).`,
      response.status
    );
  }

  // DELETE no json-server retorna {} ; respostas sem corpo retornam null.
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

/* ---- Verbos HTTP ---- */

export function get(path) {
  return request(path, { method: "GET" });
}

export function post(path, body) {
  return request(path, { method: "POST", body: JSON.stringify(body) });
}

export function put(path, body) {
  return request(path, { method: "PUT", body: JSON.stringify(body) });
}

export function patch(path, body) {
  return request(path, { method: "PATCH", body: JSON.stringify(body) });
}

export function del(path) {
  return request(path, { method: "DELETE" });
}

/* ---- Helpers por recurso (CRUD) ---- */

export const listar = (recurso) => get(`/${recurso}`);
export const buscar = (recurso, id) => get(`/${recurso}/${id}`);
export const criar = (recurso, dados) => post(`/${recurso}`, dados);
export const substituir = (recurso, id, dados) => put(`/${recurso}/${id}`, dados);
export const atualizar = (recurso, id, dados) => patch(`/${recurso}/${id}`, dados);
export const remover = (recurso, id) => del(`/${recurso}/${id}`);

// Recursos "objeto" (não-array): /usuario, /sistema, /kpis
export const obter = (recurso) => get(`/${recurso}`);
export const atualizarObjeto = (recurso, dados) => patch(`/${recurso}`, dados);
export const substituirObjeto = (recurso, dados) => put(`/${recurso}`, dados);
