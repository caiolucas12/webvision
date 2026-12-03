// alertas.js — página alertas.html (ESM)
// GET (listar), PATCH (alternar "ativo"), DELETE (remover). Filtros com eventos.
import { listar, atualizar, remover, normalizarAlerta } from "../api.js";
import { RESOURCES } from "../config.js";
import { el, limpar, estado , ready } from "../dom.js";
import { iniciarLayout } from "../layout.js";
import { toast, confirmar } from "../ui.js";

const ICONE_SEVERIDADE = { critical: "!", warning: "\u26A0", info: "i" };

let alertas = [];
const refs = {};

function atualizarContadores() {
  const ativos = alertas.filter((a) => a.ativo).length;
  refs.badge.textContent = `${ativos} alerta${ativos !== 1 ? "s" : ""} ativo${ativos !== 1 ? "s" : ""}`;
  document.getElementById("contador-critico").textContent =
    alertas.filter((a) => a.severidade === "critical").length;
  document.getElementById("contador-warning").textContent =
    alertas.filter((a) => a.severidade === "warning").length;
  document.getElementById("contador-info").textContent =
    alertas.filter((a) => a.severidade === "info").length;
}

function preencherFiltroDispositivos() {
  const select = refs.filtroDispositivo;
  // mantém a primeira opção ("Todos os dispositivos") e recria o resto
  while (select.options.length > 1) select.remove(1);
  const nomes = [...new Set(alertas.map((a) => a.dispositivo))];
  nomes.forEach((nome) => {
    const opt = el("option", { text: nome, attrs: { value: nome } });
    select.appendChild(opt);
  });
}

function cardAlerta(a) {
  const icone = el("div", { class: "alert-item-icon", text: ICONE_SEVERIDADE[a.severidade] || "i" });

  const titulo = el("h3", { class: "alert-item-title", text: a.titulo });
  const time = el("time", { class: "alert-item-time", text: a.horario });
  const header = el("div", { class: "alert-item-header", children: [titulo, time] });

  const desc = el("p", { class: "alert-item-desc", text: a.descricao });

  const device = el("span", { class: "alert-item-device", text: a.dispositivo });
  const sev = el("span", { class: ["severity", `severity--${a.severidade}`], text: a.severidade_label });

  const btnToggle = el("button", {
    class: ["btn-icon", a.ativo ? "btn-icon--mute" : "btn-icon--active"],
    text: a.ativo ? "Marcar resolvido" : "Reativar",
    attrs: { type: "button" },
    on: { click: () => alternarAtivo(a) },
  });
  const btnExcluir = el("button", {
    class: ["btn-icon", "btn-icon--delete"],
    text: "Excluir",
    attrs: { type: "button" },
    on: { click: () => excluirAlerta(a) },
  });
  const acoes = el("div", { class: "alert-item-actions", children: [btnToggle, btnExcluir] });

  const meta = el("div", { class: "alert-item-meta", children: [device, sev, acoes] });

  const body = el("div", { class: "alert-item-body", children: [header, desc, meta] });

  const classes = ["alert-item", `alert-item--${a.severidade}`];
  if (!a.ativo) classes.push("alert-item--resolvido");
  return el("article", { class: classes, children: [icone, body] });
}

function aplicarFiltros() {
  const termo = refs.busca.value.trim().toLowerCase();
  const severidade = refs.filtroSeveridade.value;
  const dispositivo = refs.filtroDispositivo.value;

  const filtrados = alertas.filter((a) => {
    const casaTexto =
      !termo ||
      a.titulo.toLowerCase().includes(termo) ||
      a.descricao.toLowerCase().includes(termo);
    const casaSev = severidade === "todas" || a.severidade === severidade;
    const casaDisp = dispositivo === "todos" || a.dispositivo === dispositivo;
    return casaTexto && casaSev && casaDisp;
  });

  renderLista(filtrados);
}

function renderLista(lista) {
  limpar(refs.lista);
  if (lista.length === 0) {
    estado(refs.lista, "Nenhum alerta encontrado para os filtros atuais.", "info");
    return;
  }
  lista.forEach((a) => refs.lista.appendChild(cardAlerta(a)));
}

async function carregar() {
  estado(refs.lista, "Carregando alertas...", "loading");
  try {
    alertas = (await listar(RESOURCES.alertas)).map(normalizarAlerta);
    atualizarContadores();
    preencherFiltroDispositivos();
    aplicarFiltros();
  } catch (erro) {
    estado(refs.lista, erro.message, "error");
    refs.badge.textContent = "indisponível";
  }
}

async function alternarAtivo(a) {
  try {
    await atualizar(RESOURCES.alertas, a.id, { ativo: !a.ativo }); // PATCH
    toast(a.ativo ? "Alerta marcado como resolvido." : "Alerta reativado.", "success");
    await carregar();
  } catch (erro) {
    toast(`Erro ao atualizar alerta: ${erro.message}`, "error");
  }
}

async function excluirAlerta(a) {
  const ok = await confirmar("Remover alerta", `Deseja remover "${a.titulo}"?`);
  if (!ok) return;
  try {
    await remover(RESOURCES.alertas, a.id); // DELETE
    toast("Alerta removido.", "success");
    await carregar();
  } catch (erro) {
    toast(`Erro ao remover alerta: ${erro.message}`, "error");
  }
}

function iniciar() {
  if (!iniciarLayout()) return;

  refs.lista = document.getElementById("alert-list");
  refs.badge = document.getElementById("badge-alertas-ativos");
  refs.busca = document.getElementById("busca-alerta");
  refs.filtroSeveridade = document.getElementById("filtro-severidade");
  refs.filtroDispositivo = document.getElementById("filtro-dispositivo");

  refs.busca.addEventListener("input", aplicarFiltros);
  refs.filtroSeveridade.addEventListener("change", aplicarFiltros);
  refs.filtroDispositivo.addEventListener("change", aplicarFiltros);

  carregar();
}

ready(iniciar);
