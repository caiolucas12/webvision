// layout.js — elementos comuns a todas as páginas internas (ESM)
import { obter } from "./api.js";
import { RESOURCES } from "./config.js";

/**
 * Carrega os dados do usuário e preenche o rodapé da sidebar.
 * Trata erros silenciosamente (apenas loga), para não quebrar a página.
 */
export async function carregarUsuario() {
  try {
    const usuario = await obter(RESOURCES.usuario);
    const iniciais = document.getElementById("user-iniciais");
    const nome = document.getElementById("user-nome");
    const papel = document.getElementById("user-papel");
    if (iniciais) iniciais.textContent = usuario.iniciais;
    if (nome) nome.textContent = usuario.nome;
    if (papel) papel.textContent = usuario.papel;
  } catch (erro) {
    console.error("Falha ao carregar usuário:", erro.message);
  }
}

/**
 * Liga o botão "Sair" da sidebar: limpa a sessão de demonstração e volta ao login.
 */
export function configurarLogout() {
  const btnSair = document.querySelector(".sidebar-logout");
  if (!btnSair) return;
  btnSair.addEventListener("click", (evento) => {
    evento.preventDefault();
    try {
      sessionStorage.removeItem("webvision:autenticado");
    } catch (_) {
      /* ignore */
    }
    window.location.href = "login.html";
  });
}

/** Inicialização padrão do layout interno. */
export function iniciarLayout() {
  carregarUsuario();
  configurarLogout();
}
