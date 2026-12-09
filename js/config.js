// config.js — configuração central da aplicação (ESM)
// No desenvolvimento local (npm run web), o front-end roda na porta 5500 e
// acessa a API diretamente na porta 3000. No Docker, o Nginx faz proxy de /api
// para o serviço backend, permitindo acesso pela mesma origem.
const usaApiLocal = window.location.port === "5500";
export const API_BASE_URL = usaApiLocal
  ? `${window.location.protocol}//${window.location.hostname}:3000/api`
  : "/api";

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
