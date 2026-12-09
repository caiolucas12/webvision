// config.js — configuração central da aplicação (ESM)
// Base URL da API REST Express (npm run dev / backend). Contrato: http://localhost:3000/api
export const API_BASE_URL = "http://localhost:3000/api";

// Nomes dos recursos REST expostos pela API (caminhos relativos a API_BASE_URL).
export const RESOURCES = {
  dispositivos: "dispositivos",
  alertas: "alertas",
  relatorios: "relatorios",
  relatoriosSeries: "relatorios/series",
  sistema: "sistema",
  kpis: "kpis",
};

// Rotas de autenticação.
export const AUTH = {
  login: "/auth/login",
  register: "/auth/register",
  me: "/auth/me",
};

// Chaves de sessão (sessionStorage).
export const SESSION_KEYS = {
  token: "webvision:token",
  user: "webvision:user",
};

// Páginas.
export const PAGES = {
  login: "login.html",
  home: "index.html",
};
