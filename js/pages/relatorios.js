// relatorios.js — página relatorios.html (ESM)
// GET (listar relatórios). Eventos: abas de período e filtro por dispositivo.
import { listar } from "../api.js";
import { RESOURCES } from "../config.js";
import { el, limpar, linha , ready } from "../dom.js";
import { iniciarLayout } from "../layout.js";
import { desenharGrafico, serieDemo } from "../chart.js";

let relatorios = [];
const refs = {};
let periodoAtivo = "7 dias";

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
    });
  });
}

async function carregar() {
  const td = el("td", { class: "text-center text-secondary", text: "Carregando relatórios..." });
  td.setAttribute("colspan", "6");
  limpar(refs.tbody);
  refs.tbody.appendChild(el("tr", { children: [td] }));

  try {
    relatorios = await listar(RESOURCES.relatorios);
    preencherFiltro();
    aplicarFiltro();
  } catch (erro) {
    const errTd = el("td", { class: ["text-center", "state-message--error"], text: erro.message });
    errTd.setAttribute("colspan", "6");
    limpar(refs.tbody);
    refs.tbody.appendChild(el("tr", { children: [errTd] }));
  }
}

function renderGraficos() {
  desenharGrafico(document.getElementById("chart-rel-cpu"), serieDemo(1, 12, 32, 30), "blue");
  desenharGrafico(document.getElementById("chart-rel-ram"), serieDemo(2, 12, 50, 24), "green");
  desenharGrafico(document.getElementById("chart-rel-rede"), serieDemo(5, 12, 45, 40), "purple");
  desenharGrafico(document.getElementById("chart-rel-uptime"), serieDemo(8, 12, 90, 10), "green");
}

function iniciar() {
  iniciarLayout();

  refs.tbody = document.getElementById("tabela-relatorio");
  refs.filtro = document.getElementById("filtro-dispositivo");
  refs.abas = Array.from(document.querySelectorAll(".period-tab"));

  refs.filtro.addEventListener("change", aplicarFiltro);
  ligarAbasPeriodo();

  renderGraficos();
  carregar();
}

ready(iniciar);
