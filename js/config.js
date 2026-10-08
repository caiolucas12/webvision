// config.js — configuração central da aplicação (ESM)
// Base URL da API REST servida pelo json-server (npm run api).
export const API_BASE_URL = "http://localhost:3000";

// Nomes dos recursos REST expostos pelo json-server a partir do db.json.
export const RESOURCES = {
  dispositivos: "dispositivos",
  alertas: "alertas",
  relatorios: "relatorios",
  usuario: "usuario",
  sistema: "sistema",
  kpis: "kpis",
};
