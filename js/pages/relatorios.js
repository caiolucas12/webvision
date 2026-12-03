// relatorios.js — página relatorios.html (ESM)
// GET (listar relatórios). Eventos: abas de período e filtro por dispositivo.
import { listar, obter, normalizarRelatorio, extrairSerie } from "../api.js";
import { RESOURCES } from "../config.js";
import { el, limpar, linha, estado, ready } from "../dom.js";
import { iniciarLayout } from "../layout.js";
import { desenharGrafico } from "../chart.js";

let relatorios = [];
const refs = {};
let periodoAtivo = "7 dias";

// Valor enviado à API (?periodo=) para cada aba. A API (Integrante 2) deve aceitar estes valores.
const PERIODO_API = { "24h": "24h", "7 dias": "7d", "30 dias": "30d", "90 dias": "90d" };

function preencherFiltro() {
  const select = refs.filtro;
  while (select.options.length > 1) select.remove(1);
  relatorios.forEach((r) => {
    select.appendChild(el("option", { text: r.dispositivo, attrs: { value: r.dispositivo } }));
  });
}

function renderTabela(lista) {
  limpar(refs.tbody);
  if (lista.length === 0) {
    const td = el("td", { class: "text-center text-secondary", text: "Nenhum relatório disponível." });
    td.setAttribute("colspan", "6");
    refs.tbody.appendChild(el("tr", { children: [td] }));
    return;
  }
  lista.forEach((r) => {
    const nome = el("strong", { text: r.dispositivo });
    refs.tbody.appendChild(linha([nome, r.cpuMedia, r.cpuPico, r.ramMedia, r.uptime, String(r.alertas)]));
  });
}

function aplicarFiltro() {
  const dispositivo = refs.filtro.value;
  const lista = dispositivo === "todos" ? relatorios : relatorios.filter((r) => r.dispositivo === dispositivo);
  renderTabela(lista);
}

function atualizarBadgesPeriodo() {
  // Reflete o período escolhido nos badges dos painéis de gráfico.
  document.querySelectorAll(".panel-badge").forEach((b) => (b.textContent = periodoAtivo));
}

function ligarAbasPeriodo() {
  refs.abas.forEach((aba) => {
    aba.addEventListener("click", () => {
      refs.abas.forEach((a) => a.classList.remove("active"));
      aba.classList.add("active");
      periodoAtivo = aba.textContent.trim();
      atualizarBadgesPeriodo();
      carregar(); // recarrega tabela e gráficos para o novo período
    });
  });
}

async function carregar() {
  renderGraficos();
  const td = el("td", { class: "text-center text-secondary", text: "Carregando relatórios..." });
  td.setAttribute("colspan", "6");
  limpar(refs.tbody);
  refs.tbody.appendChild(el("tr", { children: [td] }));

  const consulta = `?periodo=${PERIODO_API[periodoAtivo] || "7d"}`;
  try {
    relatorios = (await listar(RESOURCES.relatorios + consulta)).map(normalizarRelatorio);
    preencherFiltro();
    aplicarFiltro();
  } catch (erro) {
    const errTd = el("td", { class: ["text-center", "state-message--error"], text: erro.message });
    errTd.setAttribute("colspan", "6");
    limpar(refs.tbody);
    refs.tbody.appendChild(el("tr", { children: [errTd] }));
  }
}

// [id do container, chave da série em /relatorios/series, cor]
const GRAFICOS = [
  ["chart-rel-cpu", "cpu", "blue"],
  ["chart-rel-ram", "ram", "green"],
  ["chart-rel-rede", "latencia", "purple"],
  ["chart-rel-uptime", "uptime", "green"],
];

/** Gráficos alimentados por GET /relatorios/series (calculado a partir das leituras). */
async function renderGraficos() {
  let series = null;
  let falha = null;
  try {
    series = await obter(`${RESOURCES.relatoriosSeries}?periodo=${PERIODO_API[periodoAtivo] || "7d"}`);
  } catch (erro) {
    falha = erro;
  }
  GRAFICOS.forEach(([id, chave, cor]) => {
    const container = document.getElementById(id);
    if (falha) return estado(container, falha.message, "error");
    const valores = extrairSerie(series, chave);
    if (valores.length < 2) return estado(container, "Sem leituras suficientes no período.", "info");
    desenharGrafico(container, valores, cor);
  });
}

function iniciar() {
  if (!iniciarLayout()) return;

  refs.tbody = document.getElementById("tabela-relatorio");
  refs.filtro = document.getElementById("filtro-dispositivo");
  refs.abas = Array.from(document.querySelectorAll(".period-tab"));

  refs.filtro.addEventListener("change", aplicarFiltro);
  ligarAbasPeriodo();

  carregar();
}

ready(iniciar);
