// dispositivos.js — página dispositivos.html (ESM)
// CRUD completo: GET (listar), POST (adicionar), PATCH (editar), DELETE (remover).
import { listar, criar, atualizar, remover, normalizarDispositivo } from "../api.js";
import { RESOURCES } from "../config.js";
import { el, limpar, ready } from "../dom.js";
import { iniciarLayout } from "../layout.js";
import { toast, confirmar, modalFormulario, campo } from "../ui.js";

let dispositivos = []; // cache local da lista

const refs = {};

/* ---- Renderização de uma linha da tabela (DOM manual) ---- */
function medidor(valor, verde) {
  const barra = el("span");
  barra.style.width = `${Math.round(valor)}%`;
  const meter = el("div", { class: ["inline-meter", verde ? "inline-meter--green" : ""], children: [barra] });
  const texto = el("span", { class: "small", text: `${valor}%` });
  const wrap = el("span", { class: "cell-meter" });
  wrap.appendChild(meter);
  wrap.appendChild(texto);
  return wrap;
}

function botoesAcao(d) {
  const editar = el("button", {
    class: ["btn-icon", "btn-icon--edit"],
    text: "Editar",
    attrs: { type: "button", title: "Editar dispositivo" },
    on: { click: () => abrirEdicao(d) },
  });
  const excluir = el("button", {
    class: ["btn-icon", "btn-icon--delete"],
    text: "Excluir",
    attrs: { type: "button", title: "Remover dispositivo" },
    on: { click: () => excluirDispositivo(d) },
  });
  return el("div", { class: "table-actions", children: [editar, excluir] });
}

function linhaDispositivo(d) {
  const offline = d.status === "offline";

  const iconeClasses = ["device-icon"];
  if (d.tipo_icone && d.tipo_icone !== "servidor") iconeClasses.push(d.tipo_icone);

  const tdDevice = el("td", {
    class: "td-device",
    children: [
      el("span", { class: iconeClasses, text: d.icone }),
      el("strong", { text: d.nome }),
    ],
  });

  const tdIp = el("td", { class: "font-monospace", text: d.ip });
  const tdTipo = el("td", { text: d.tipo });
  const tdSistema = el("td", { text: d.sistema });

  const tdCpu = el("td");
  tdCpu.appendChild(offline ? el("span", { class: ["small", "text-secondary"], text: "—" }) : medidor(d.cpu, false));

  const tdRam = el("td");
  tdRam.appendChild(offline ? el("span", { class: ["small", "text-secondary"], text: "—" }) : medidor(d.ram, true));

  const statusLabel = d.status === "online" ? "Online" : "Offline";
  const statusClass = d.status === "online" ? "status-pill--online" : "status-pill--offline";
  const tdStatus = el("td", {
    children: [el("span", { class: ["status-pill", statusClass], text: statusLabel })],
  });

  const tdAcoes = el("td");
  tdAcoes.appendChild(botoesAcao(d));

  const tr = el("tr", { class: offline ? "row-offline" : "" });
  [tdDevice, tdIp, tdTipo, tdSistema, tdCpu, tdRam, tdStatus, tdAcoes].forEach((td) => tr.appendChild(td));
  return tr;
}

/* ---- Filtragem (eventos de input/change) ---- */
function aplicarFiltros() {
  const termo = refs.busca.value.trim().toLowerCase();
  const tipo = refs.filtroTipo.value;
  const status = refs.filtroStatus.value;

  const filtrados = dispositivos.filter((d) => {
    const casaTexto =
      !termo || d.nome.toLowerCase().includes(termo) || d.ip.toLowerCase().includes(termo);
    const casaTipo = tipo === "todos" || d.tipo === tipo;
    const casaStatus = status === "todos" || d.status === status;
    return casaTexto && casaTipo && casaStatus;
  });

  renderTabela(filtrados);
}

function renderTabela(lista) {
  const tbody = refs.tbody;
  limpar(tbody);

  if (lista.length === 0) {
    const td = el("td", { class: "text-center text-secondary", text: "Nenhum dispositivo encontrado." });
    td.setAttribute("colspan", "8");
    tbody.appendChild(el("tr", { children: [td] }));
    return;
  }

  lista.forEach((d) => tbody.appendChild(linhaDispositivo(d)));
}

/* ---- Operações CRUD ---- */
/** Renderiza uma linha única ocupando toda a largura da tabela (estado/erro). */
function linhaMensagem(mensagem, classe) {
  const td = el("td", { class: classe, text: mensagem });
  td.setAttribute("colspan", "8");
  limpar(refs.tbody);
  refs.tbody.appendChild(el("tr", { children: [td] }));
}

async function carregar() {
  // Importante: escrever o estado DENTRO do tbody, nunca em tbody.parentElement
  // (isso removeria o <thead> e o próprio <tbody> da tabela).
  linhaMensagem("Carregando dispositivos...", "text-center text-secondary");
  try {
    dispositivos = (await listar(RESOURCES.dispositivos)).map(normalizarDispositivo);
    aplicarFiltros();
  } catch (erro) {
    linhaMensagem(erro.message, "text-center state-message--error");
  }
}

const CAMPOS_TIPO = [
  { value: "Servidor", label: "Servidor" },
  { value: "Desktop", label: "Desktop" },
  { value: "Notebook", label: "Notebook" },
];
const CAMPOS_STATUS = [
  { value: "online", label: "Online" },
  { value: "offline", label: "Offline" },
];
const ICONE_POR_TIPO = { Servidor: ["SV", "servidor"], Desktop: ["PC", "desktop"], Notebook: ["NB", "laptop"] };

function camposFormulario(d = {}) {
  return [
    campo({ id: "f-nome", label: "Nome", valor: d.nome, placeholder: "Ex.: Servidor Web", required: true }),
    campo({ id: "f-ip", label: "Endereço IP", valor: d.ip, placeholder: "192.168.1.x", required: true }),
    campo({ id: "f-tipo", label: "Tipo", tipo: "select", opcoes: CAMPOS_TIPO, valor: d.tipo || "Desktop" }),
    campo({ id: "f-sistema", label: "Sistema", valor: d.sistema, placeholder: "Ex.: Windows 11 Pro" }),
    campo({ id: "f-cpu", label: "CPU (%)", tipo: "number", valor: d.cpu ?? 0 }),
    campo({ id: "f-ram", label: "RAM (%)", tipo: "number", valor: d.ram ?? 0 }),
    campo({ id: "f-status", label: "Status", tipo: "select", opcoes: CAMPOS_STATUS, valor: d.status || "online" }),
  ];
}

function coletarFormulario() {
  const nome = document.getElementById("f-nome").value.trim();
  const ip = document.getElementById("f-ip").value.trim();
  if (!nome || !ip) {
    toast("Nome e IP são obrigatórios.", "error");
    return null;
  }
  const tipo = document.getElementById("f-tipo").value;
  const status = document.getElementById("f-status").value;
  const [icone, tipoIcone] = ICONE_POR_TIPO[tipo] || ["PC", "desktop"];
  const cpuRaw = parseFloat(document.getElementById("f-cpu").value);
  const ramRaw = parseFloat(document.getElementById("f-ram").value);

  return {
    nome,
    ip,
    tipo,
    sistema: document.getElementById("f-sistema").value.trim() || "—",
    status,
    icone,
    tipoIcone, // campo do schema.prisma (coluna tipo_icone)
    cpu: status === "offline" ? null : (Number.isFinite(cpuRaw) ? cpuRaw : 0),
    ram: status === "offline" ? null : (Number.isFinite(ramRaw) ? ramRaw : 0),
  };
}

async function abrirCriacao() {
  const dados = await modalFormulario({
    titulo: "Adicionar Dispositivo",
    textoConfirmar: "Adicionar",
    campos: camposFormulario(),
    coletar: coletarFormulario,
  });
  if (!dados) return;
  try {
    await criar(RESOURCES.dispositivos, dados);
    toast("Dispositivo adicionado com sucesso.", "success");
    await carregar();
  } catch (erro) {
    toast(`Erro ao adicionar: ${erro.message}`, "error");
  }
}

async function abrirEdicao(d) {
  const dados = await modalFormulario({
    titulo: `Editar: ${d.nome}`,
    textoConfirmar: "Salvar",
    campos: camposFormulario(d),
    coletar: coletarFormulario,
  });
  if (!dados) return;
  try {
    await atualizar(RESOURCES.dispositivos, d.id, dados); // PATCH
    toast("Dispositivo atualizado.", "success");
    await carregar();
  } catch (erro) {
    toast(`Erro ao atualizar: ${erro.message}`, "error");
  }
}

async function excluirDispositivo(d) {
  const ok = await confirmar("Remover dispositivo", `Deseja remover "${d.nome}"? Esta ação não pode ser desfeita.`);
  if (!ok) return;
  try {
    await remover(RESOURCES.dispositivos, d.id); // DELETE
    toast("Dispositivo removido.", "success");
    await carregar();
  } catch (erro) {
    toast(`Erro ao remover: ${erro.message}`, "error");
  }
}

/* ---- Inicialização e ligação de eventos ---- */
function iniciar() {
  if (!iniciarLayout()) return;

  refs.tbody = document.getElementById("tabela-dispositivos");
  refs.busca = document.getElementById("busca-dispositivo");
  refs.filtroTipo = document.getElementById("filtro-tipo");
  refs.filtroStatus = document.getElementById("filtro-status");
  refs.btnAdicionar = document.getElementById("btn-adicionar");

  // Eventos de filtro
  refs.busca.addEventListener("input", aplicarFiltros);
  refs.filtroTipo.addEventListener("change", aplicarFiltros);
  refs.filtroStatus.addEventListener("change", aplicarFiltros);

  // Evento de clique para adicionar
  refs.btnAdicionar.addEventListener("click", abrirCriacao);

  carregar();
}

ready(iniciar);
