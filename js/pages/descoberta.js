// descoberta.js — página descoberta.html (ESM)
// Varredura SNMP por sub-rede, cadastro dos equipamentos escolhidos e gerenciamento dos monitorados.
import { post, listar, atualizar, remover } from "../api.js";
import { RESOURCES } from "../config.js";
import { el, limpar, linha, ready } from "../dom.js";
import { iniciarLayout } from "../layout.js";
import { toast, confirmar } from "../ui.js";
const CHAVE_COMMUNITY = "webvision:descoberta:community";
const CHAVE_CONFIG = "webvision:descoberta:config";
const refs = {};
let ultima = null; // { community, porta, encontrados }
function segmento(texto, classe) { return el("span", { class: classe, text: texto }); }
function renderEncontrados() {
  limpar(refs.resultado);
  const { encontrados } = ultima;
  refs.titulo.textContent = `Equipamentos encontrados (${encontrados.length})`;
  if (!encontrados.length) {
    refs.resultado.appendChild(linha(["", "Nenhum equipamento respondeu. Verifique community, porta, firewall do host e rota até a sub-rede.", "", "", "", ""]));
  }
  encontrados.forEach((e, i) => {
    const caixa = el("input", { attrs: { type: "checkbox", "data-indice": i, disabled: e.cadastrado, checked: !e.cadastrado, "aria-label": `Selecionar ${e.nome}` } });
    refs.resultado.appendChild(linha([caixa, e.nome, e.ip, e.sistema, e.descricao, e.cadastrado ? "Já cadastrado" : "Novo"]));
  });
  refs.cadastrar.hidden = !encontrados.some(e => !e.cadastrado);
  refs.painel.hidden = false;
}
async function descobrir(evento) {
  evento.preventDefault();
  const dados = { cidr: refs.cidr.value.trim(), community: refs.community.value, porta: Number(refs.porta.value), versao: refs.versao.value };
  if (!dados.cidr || !dados.community) return toast("Informe a sub-rede e a community.", "error");
  refs.executar.disabled = true;
  refs.executar.textContent = "Verificando...";
  try {
    const r = await post("/descoberta/executar", dados);
    ultima = { community: dados.community, porta: dados.porta, encontrados: r.encontrados };
    renderEncontrados();
    toast(`${r.encontrados.length} de ${r.verificados} endereços responderam.`, r.encontrados.length ? "success" : "info");
  } catch (erro) {
    toast(`Falha na descoberta: ${erro.message}`, "error");
  } finally {
    refs.executar.disabled = false;
    refs.executar.textContent = "Descobrir dispositivos";
  }
}
async function cadastrar() {
  const escolhidos = [...refs.resultado.querySelectorAll("input[type=checkbox]:checked")]
    .map(c => ultima.encontrados[Number(c.dataset.indice)]).filter(Boolean)
    .map(e => ({ ip: e.ip, nome: e.nome, sistema: e.sistema }));
  if (!escolhidos.length) return toast("Selecione ao menos um equipamento.", "error");
  refs.cadastrar.disabled = true;
  try {
    const r = await post("/descoberta/cadastrar", { community: ultima.community, porta: ultima.porta, versao: "2c", dispositivos: escolhidos });
    toast(`${r.criados.length} cadastrado(s)${r.ignorados.length ? `, ${r.ignorados.length} ignorado(s)` : ""}. A coleta foi iniciada.`, "success");
    ultima.encontrados.forEach(e => { if (r.criados.some(c => c.ip === e.ip)) e.cadastrado = true; });
    renderEncontrados();
    await carregarMonitorados();
  } catch (erro) {
    toast(`Falha ao cadastrar: ${erro.message}`, "error");
  } finally {
    refs.cadastrar.disabled = false;
  }
}
async function alternar(d) {
  try {
    await atualizar(RESOURCES.dispositivos, d.id, { snmpAtivo: !d.snmpAtivo });
    toast(d.snmpAtivo ? "Coleta desabilitada." : "Coleta habilitada.", "success");
    await carregarMonitorados();
  } catch (erro) { toast(`Erro: ${erro.message}`, "error"); }
}
async function excluir(d) {
  if (!(await confirmar("Remover dispositivo", `Deseja remover "${d.nome}"? O histórico de leituras também será removido.`))) return;
  try {
    await remover(RESOURCES.dispositivos, d.id);
    toast("Dispositivo removido.", "success");
    await carregarMonitorados();
  } catch (erro) { toast(`Erro ao remover: ${erro.message}`, "error"); }
}
function botao(texto, fn, classe = "btn-outline") {
  return el("button", { class: ["btn", classe], text: texto, attrs: { type: "button" }, on: { click: fn } });
}
async function carregarMonitorados() {
  limpar(refs.monitorados);
  try {
    const lista = (await listar(RESOURCES.dispositivos)).filter(d => d.snmpConfigurado);
    if (!lista.length) refs.monitorados.appendChild(linha(["Nenhum equipamento com SNMP configurado.", "", "", "", ""]));
    lista.forEach(d => refs.monitorados.appendChild(linha([
      d.nome, d.ip, d.snmpAtivo ? "Habilitada" : "Desabilitada", d.status,
      el("div", { children: [botao(d.snmpAtivo ? "Desabilitar" : "Habilitar", () => alternar(d)), botao("Remover", () => excluir(d), "btn-danger")] }),
    ])));
  } catch (erro) { toast(`Falha ao carregar dispositivos: ${erro.message}`, "error"); }
}
ready(() => {
  if (!iniciarLayout()) return;
  Object.assign(refs, {
    cidr: document.getElementById("ds-cidr"), versao: document.getElementById("ds-versao"), porta: document.getElementById("ds-porta"),
    community: document.getElementById("ds-community"), executar: document.getElementById("ds-executar"),
    painel: document.getElementById("ds-painel-resultado"), titulo: document.getElementById("ds-titulo-resultado"),
    resultado: document.getElementById("ds-resultado"), cadastrar: document.getElementById("ds-cadastrar"),
    monitorados: document.getElementById("ds-monitorados"),
  });
  try { // Dados da página de agentes: preenchidos uma única vez e descartados.
    const guardada = sessionStorage.getItem(CHAVE_COMMUNITY);
    const configuracao = sessionStorage.getItem(CHAVE_CONFIG);
    sessionStorage.removeItem(CHAVE_COMMUNITY);
    sessionStorage.removeItem(CHAVE_CONFIG);
    if (guardada) refs.community.value = guardada;
    if (configuracao) {
      const { porta, cidr } = JSON.parse(configuracao);
      if (Number.isInteger(porta) && porta >= 1 && porta <= 65535) refs.porta.value = String(porta);
      if (typeof cidr === "string" && cidr) refs.cidr.value = cidr;
    }
    if (guardada) (refs.cidr.value ? refs.executar : refs.cidr).focus();
  } catch (_) { /* preenchimento manual continua disponível */ }
  document.getElementById("form-descoberta").addEventListener("submit", descobrir);
  refs.cadastrar.addEventListener("click", cadastrar);
  carregarMonitorados();
});