// api.js — camada de acesso HTTP via Fetch (ESM)
// Centraliza as requisições à API Express: envia o JWT, interpreta o padrão
// { data } / { error: { code, message } } e trata erros de rede e respostas 204.
//
// Decisão de implementação (acadêmica): o JWT fica no sessionStorage, com validação
// de expiração local (UX) e validação definitiva pelo servidor. sessionStorage é
// acessível a scripts da página; não substitui proteção contra XSS (ex.: cookie
// HttpOnly + CSP). O front-end evita innerHTML e só escreve texto via textContent.
import { API_BASE_URL, AUTH, PAGES, SESSION_KEYS } from "./config.js";

/** Erro de API com status HTTP e código do contrato (ex.: VALIDATION_ERROR). */
export class ApiError extends Error {
  constructor(message, status, code = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

/* ================= Sessão (token + usuário) ================= */

function lerStorage(chave) {
  try {
    return sessionStorage.getItem(chave);
  } catch (_) {
    return null;
  }
}

/** Decodifica o payload do JWT (sem validar assinatura — quem valida é o servidor). */
function decodificarPayload(token) {
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0"))
        .join("")
    );
    return JSON.parse(json);
  } catch (_) {
    return null;
  }
}

export function salvarSessao({ token, user }) {
  try {
    sessionStorage.setItem(SESSION_KEYS.token, token);
    sessionStorage.setItem(SESSION_KEYS.user, JSON.stringify(user));
  } catch (_) {
    /* storage indisponível: sessão não persiste */
  }
}

export function limparSessao() {
  try {
    sessionStorage.removeItem(SESSION_KEYS.token);
    sessionStorage.removeItem(SESSION_KEYS.user);
  } catch (_) {
    /* ignore */
  }
}

/** Retorna o token se existir e não estiver expirado; caso contrário limpa a sessão. */
export function obterToken() {
  const token = lerStorage(SESSION_KEYS.token);
  if (!token) return null;
  const payload = decodificarPayload(token);
  if (!payload || (payload.exp && payload.exp * 1000 <= Date.now())) {
    limparSessao();
    return null;
  }
  return token;
}

export function obterUsuarioLocal() {
  try {
    return JSON.parse(lerStorage(SESSION_KEYS.user));
  } catch (_) {
    return null;
  }
}

export function estaAutenticado() {
  return obterToken() !== null;
}

/** Encerra a sessão local e volta para a tela de login. */
export function encerrarSessao() {
  limparSessao();
  window.location.href = PAGES.login;
}

/* ================= Requisição base ================= */

const ROTAS_PUBLICAS = [AUTH.login, AUTH.register];

/**
 * Executa uma requisição Fetch e trata respostas e falhas de rede.
 * @param {string} path - caminho relativo (ex.: "/dispositivos").
 * @param {RequestInit} options - opções do fetch.
 * @returns {Promise<any>} conteúdo de `data` (ou null se a resposta for vazia/204).
 */
async function request(path, options = {}) {
  const publica = ROTAS_PUBLICAS.includes(path);
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };

  if (!publica) {
    const token = obterToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  } catch (_) {
    // Falha de rede: servidor fora do ar, CORS, DNS, etc.
    throw new ApiError(
      "Não foi possível conectar à API. Verifique se o servidor está rodando em " + API_BASE_URL + ".",
      0,
      "NETWORK_ERROR"
    );
  }

  // HTTP 204 (ou qualquer resposta sem corpo): não há JSON para interpretar.
  const texto = response.status === 204 ? "" : await response.text();
  let corpo = null;
  if (texto) {
    try {
      corpo = JSON.parse(texto);
    } catch (_) {
      corpo = null;
    }
  }

  if (!response.ok) {
    const erro = corpo && corpo.error ? corpo.error : {};
    const mensagem = erro.message || `Falha na requisição (${response.status} ${response.statusText}).`;

    // Sessão inválida/expirada em rota privada: encerra a sessão e volta ao login.
    if (response.status === 401 && !publica) {
      limparSessao();
      window.location.href = PAGES.login;
    }
    throw new ApiError(mensagem, response.status, erro.code || null);
  }

  if (corpo === null) return null;
  // Padrão do contrato: { data: ... }
  return Object.prototype.hasOwnProperty.call(corpo, "data") ? corpo.data : corpo;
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

/* ---- Helpers por recurso (CRUD) — mesmos nomes usados pelas páginas ---- */

export const listar = (recurso) => get(`/${recurso}`);
export const buscar = (recurso, id) => get(`/${recurso}/${id}`);
export const criar = (recurso, dados) => post(`/${recurso}`, dados);
export const substituir = (recurso, id, dados) => put(`/${recurso}/${id}`, dados);
export const atualizar = (recurso, id, dados) => patch(`/${recurso}/${id}`, dados);
export const remover = (recurso, id) => del(`/${recurso}/${id}`);

// Recursos "objeto" (não-array): /sistema, /kpis
export const obter = (recurso) => get(`/${recurso}`);
export const atualizarObjeto = (recurso, dados) => patch(`/${recurso}`, dados);
export const substituirObjeto = (recurso, dados) => put(`/${recurso}`, dados);

/* ---- Autenticação ---- */

export async function login(email, senha) {
  const resultado = await post(AUTH.login, { email, senha });
  salvarSessao(resultado);
  return resultado.user;
}

export const cadastrar = (nome, email, senha) => post(AUTH.register, { nome, email, senha });
export const usuarioAtual = () => get(AUTH.me);

/* ================= Adaptadores: contrato da API -> formato esperado pelas telas =================
 * As telas foram escritas para o json-server (ex.: `horario`, `severidade_label`, `dispositivo`
 * como texto, percentuais como string). A API real devolve o modelo do Prisma (ex.: `createdAt`,
 * `dispositivoId`, números). Estes adaptadores preservam as telas sem alterar o contrato.
 * Cada função aceita o formato antigo OU o novo, para tolerar pequenas variações de campo. */

const ICONE_PARA_CLASSE = { SV: "servidor", DB: "database", PC: "desktop", NB: "laptop" };
const ROTULO_SEVERIDADE = { critical: "Crítico", warning: "Aviso", info: "Info" };
const ALIAS_SEVERIDADE = { critico: "critical", crítico: "critical", aviso: "warning", warn: "warning" };

export function normalizarDispositivo(d) {
  return {
    ...d,
    tipo_icone: d.tipo_icone ?? d.tipoIcone ?? ICONE_PARA_CLASSE[d.icone] ?? "desktop",
  };
}

function formatarHorario(valor) {
  if (!valor) return "—";
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return String(valor); // já é texto (formato antigo)
  const hoje = new Date();
  const ontem = new Date();
  ontem.setDate(hoje.getDate() - 1);
  const mesmoDia = (a, b) => a.toDateString() === b.toDateString();
  const hora = data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (mesmoDia(data, hoje)) return `Hoje, ${hora}`;
  if (mesmoDia(data, ontem)) return `Ontem, ${hora}`;
  return `${data.toLocaleDateString("pt-BR")}, ${hora}`;
}

export function normalizarAlerta(a) {
  const bruta = String(a.severidade ?? "info").toLowerCase();
  const severidade = ALIAS_SEVERIDADE[bruta] || bruta;
  const nomeDispositivo =
    (a.dispositivo && typeof a.dispositivo === "object" ? a.dispositivo.nome : a.dispositivo) ??
    a.dispositivoNome ??
    "Múltiplos";
  return {
    ...a,
    severidade,
    severidade_label: a.severidade_label ?? ROTULO_SEVERIDADE[severidade] ?? severidade,
    dispositivo: nomeDispositivo,
    horario: a.horario ?? formatarHorario(a.createdAt),
  };
}

const comPercentual = (v) => (typeof v === "number" ? `${Number(v.toFixed(1))}%` : v ?? "—");

export function normalizarKpis(k) {
  return {
    ...k,
    uptimeMedio: comPercentual(k.uptimeMedio),
    latenciaMedia: typeof k.latenciaMedia === "number" ? `${Math.round(k.latenciaMedia)}ms` : k.latenciaMedia ?? "—",
  };
}

export function normalizarRelatorio(r) {
  const nome = r.dispositivo && typeof r.dispositivo === "object" ? r.dispositivo.nome : r.dispositivo;
  return {
    ...r,
    dispositivo: nome ?? r.nome ?? "—",
    cpuMedia: comPercentual(r.cpuMedia),
    cpuPico: comPercentual(r.cpuPico),
    ramMedia: comPercentual(r.ramMedia),
    uptime: comPercentual(r.uptime ?? r.uptimePercent),
    alertas: r.alertas ?? 0,
  };
}

/**
 * Extrai uma série numérica (0..100) de GET /relatorios/series.
 * Aceita { cpu: [..] } com números ou objetos { valor }, ou { cpu: { valores: [..] } }.
 */
export function extrairSerie(series, chave) {
  let bruta = series ? series[chave] : null;
  if (bruta && !Array.isArray(bruta)) bruta = bruta.valores ?? bruta.pontos ?? bruta.data ?? null;
  if (!Array.isArray(bruta)) return [];
  return bruta
    .map((p) => (typeof p === "number" ? p : Number(p?.valor ?? p?.value ?? p?.y)))
    .filter((n) => Number.isFinite(n));
}
