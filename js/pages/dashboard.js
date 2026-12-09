// dashboard.js — lógica da página index.html (ESM)
import { listar, obter, normalizarDispositivo, normalizarAlerta, normalizarKpis, extrairSerie } from "../api.js";
import { RESOURCES } from "../config.js";
import { el, limpar, linha, estado , ready } from "../dom.js";
import { iniciarLayout } from "../layout.js";
import { desenharGrafico } from "../chart.js";

/** Monta um card de dispositivo (coluna lateral do dashboard). */
function cardDispositivo(d, selecionado) {
  const iconeClasses = ["device-icon"];
  if (d.tipo_icone && d.tipo_icone !== "servidor") iconeClasses.push(d.tipo_icone);

  const cabecalho = el("div", {
    class: "device-heading",
    children: [
      el("span", { class: iconeClasses, text: d.icone }),
      el("div", {
        children: [
          el("h3", { text: d.nome }),
          el("p", { text: d.ip }),
        ],
      }),
      el("span", { class: "status-dot" }),
    ],
  });

  const metric = el("div", {
    class: "metric",
    children: [el("span", { text: "CPU" }), el("strong", { text: `${d.cpu}%` })],
  });

  const barra = el("span");
  barra.style.width = `${Math.round(d.cpu)}%`;
  const meter = el("div", { class: "meter", children: [barra] });

  return el("article", {
    class: ["device-card", selecionado ? "selected" : ""],
    children: [cabecalho, metric, meter],
  });
}

async function renderDispositivos() {
  const container = document.getElementById("device-list");
  try {
    const dispositivos = (await listar(RESOURCES.dispositivos)).map(normalizarDispositivo);
    const online = dispositivos.filter((d) => d.status === "online").slice(0, 4);
    limpar(container);
    if (online.length === 0) {
      estado(container, "Nenhum dispositivo online.", "info");
      return;
    }
    online.forEach((d, i) => container.appendChild(cardDispositivo(d, i === 0)));
  } catch (erro) {
    estado(container, erro.message, "error");
  }
}

async function renderKpis() {
  try {
    const kpis = normalizarKpis(await obter(RESOURCES.kpis));
    document.getElementById("badge-dispositivos-online").textContent =
      `${kpis.dispositivosOnline} máquinas ativas`;
    document.getElementById("kpi-dispositivos").textContent =
      `${kpis.dispositivosOnline} / ${kpis.dispositivosTotal}`;
    document.getElementById("kpi-uptime").textContent = kpis.uptimeMedio;
    document.getElementById("kpi-alertas").textContent = kpis.alertasAtivos;
    document.getElementById("kpi-latencia").textContent = kpis.latenciaMedia;
    document.getElementById("kpi-vms").textContent = kpis.vmsAtivas ?? 0;
  } catch (erro) {
    document.getElementById("badge-dispositivos-online").textContent = "indisponível";
    console.error("Falha ao carregar KPIs:", erro.message);
  }
}

async function renderAlertas() {
  const tbody = document.getElementById("alertas-recentes");
  try {
    const alertas = (await listar(RESOURCES.alertas)).map(normalizarAlerta);
    limpar(tbody);
    alertas.slice(0, 3).forEach((a) => {
      const horario = a.horario.replace("Hoje, ", "").replace("Ontem, ", "");
      const sev = el("span", {
        class: ["severity", `severity--${a.severidade}`],
        text: a.severidade_label,
      });
      tbody.appendChild(linha([sev, a.dispositivo, a.titulo, horario]));
    });
  } catch (erro) {
    limpar(tbody);
    const td = el("td", { class: "text-center text-secondary", text: erro.message });
    td.setAttribute("colspan", "4");
    tbody.appendChild(el("tr", { children: [td] }));
  }
}

/** Gráfico de CPU com a série calculada pelo servidor a partir das leituras persistidas. */
async function renderGrafico() {
  const container = document.getElementById("chart-cpu");
  try {
    const series = await obter(RESOURCES.relatoriosSeries);
    const cpu = extrairSerie(series, "cpu");
    if (cpu.length < 2) {
      estado(container, "Ainda não há leituras suficientes para exibir o gráfico.", "info");
      return;
    }
    desenharGrafico(container, cpu, "blue");
  } catch (erro) {
    estado(container, erro.message, "error");
  }
}

function iniciar() {
  if (!iniciarLayout()) return;
  renderKpis();
  renderDispositivos();
  renderAlertas();
  renderGrafico();
}

ready(iniciar);
