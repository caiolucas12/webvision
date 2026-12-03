// configuracoes.js — página configuracoes.html (ESM)
// GET (obter sistema) e PUT (salvar todas as configurações) via submit do formulário.
import { obter, atualizarObjeto, substituirObjeto, usuarioAtual } from "../api.js";
import { RESOURCES } from "../config.js";
import { el, limpar, ready } from "../dom.js";
import { iniciarLayout } from "../layout.js";
import { toast } from "../ui.js";
import { rotuloPapel } from "../layout.js";

const refs = {};

function setSelectValue(selectEl, value) {
  const opts = selectEl.options;
  for (let i = 0; i < opts.length; i++) {
    if (opts[i].text === value || opts[i].value === value) {
      selectEl.selectedIndex = i;
      return;
    }
  }
}

function preencher(s) {
  document.getElementById("sys-name").value = s.nome;
  setSelectValue(document.getElementById("refresh-rate"), s.intervaloAtualizacao);
  setSelectValue(document.getElementById("timezone"), s.fusoHorario);

  document.querySelectorAll('input[name="theme"]').forEach((radio) => {
    radio.checked = radio.value === s.tema;
  });

  document.getElementById("subnet").value = s.subrede;
  document.getElementById("port").value = s.portaAgente;
  document.getElementById("timeout").value = s.timeoutConexao;

  document.getElementById("email-toggle").checked = s.alertasEmail;
  document.getElementById("email-dest").value = s.emailDestino;
  document.getElementById("cpu-threshold").value = s.limiteCPU;
  document.getElementById("ram-threshold").value = s.limiteRAM;
}

function coletar() {
  const temaSelecionado = document.querySelector('input[name="theme"]:checked');
  return {
    nome: document.getElementById("sys-name").value.trim(),
    intervaloAtualizacao: document.getElementById("refresh-rate").value,
    fusoHorario: document.getElementById("timezone").value,
    tema: temaSelecionado ? temaSelecionado.value : "Escuro",
    subrede: document.getElementById("subnet").value.trim(),
    portaAgente: Number(document.getElementById("port").value),
    timeoutConexao: Number(document.getElementById("timeout").value),
    alertasEmail: document.getElementById("email-toggle").checked,
    emailDestino: document.getElementById("email-dest").value.trim(),
    limiteCPU: Number(document.getElementById("cpu-threshold").value),
    limiteRAM: Number(document.getElementById("ram-threshold").value),
  };
}

async function carregar() {
  try {
    const sistema = await obter(RESOURCES.sistema);
    preencher(sistema);
  } catch (erro) {
    toast(`Falha ao carregar configurações: ${erro.message}`, "error");
  }
}

async function salvar(evento) {
  evento.preventDefault();

  const dados = coletar();
  if (!dados.nome) {
    toast("O nome do sistema é obrigatório.", "error");
    return;
  }
  if (dados.emailDestino && !dados.emailDestino.includes("@")) {
    toast("Informe um e-mail de destino válido.", "error");
    return;
  }

  refs.btnSalvar.disabled = true;
  refs.btnSalvar.textContent = "Salvando...";
  try {
    // PUT substitui o objeto sistema inteiro; se indisponível, cai para PATCH.
    try {
      await substituirObjeto(RESOURCES.sistema, dados);
    } catch (_) {
      await atualizarObjeto(RESOURCES.sistema, dados);
    }
    toast("Configurações salvas com sucesso.", "success");
  } catch (erro) {
    toast(`Erro ao salvar: ${erro.message}`, "error");
  } finally {
    refs.btnSalvar.disabled = false;
    refs.btnSalvar.textContent = "Salvar Alterações";
  }
}

/**
 * Liga o menu lateral de configurações: ao clicar, marca o item ativo e rola
 * suavemente até a seção correspondente. Usa preventDefault para controlar a
 * navegação (em vez do salto brusco padrão da âncora).
 */
function ligarMenu() {
  const itens = Array.from(document.querySelectorAll(".settings-menu-item"));
  itens.forEach((item) => {
    const link = item.querySelector("a");
    if (!link) return;
    link.addEventListener("click", (evento) => {
      evento.preventDefault();
      const id = link.getAttribute("href").replace("#", "");
      const alvo = document.getElementById(id);
      itens.forEach((i) => i.classList.remove("active"));
      item.classList.add("active");
      if (alvo) alvo.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
}

/** Preenche a tabela de usuários (seção Usuários) com o usuário autenticado (GET /auth/me). */
async function carregarUsuarios() {
  const tbody = document.getElementById("tabela-usuarios");
  if (!tbody) return;
  try {
    const usuario = await usuarioAtual();
    const lista = Array.isArray(usuario) ? usuario : [usuario];
    limpar(tbody);
    lista.forEach((u) => {
      const tr = el("tr");
      tr.appendChild(el("td", { children: [el("strong", { text: u.nome })] }));
      tr.appendChild(el("td", { text: rotuloPapel(u.papel) }));
      tr.appendChild(el("td", { children: [el("span", { class: ["status-pill", "status-pill--online"], text: "Ativo" })] }));
      tbody.appendChild(tr);
    });
  } catch (_) {
    /* seção informativa: silencia erro para não bloquear a página */
  }
}
function iniciar() {
  if (!iniciarLayout()) return;

  refs.form = document.getElementById("form-configuracoes");
  refs.btnSalvar = document.getElementById("btn-salvar");

  refs.form.addEventListener("submit", salvar);

  ligarMenu();
  carregar();
  carregarUsuarios();
}

ready(iniciar);
