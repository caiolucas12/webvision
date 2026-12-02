// layout.js — elementos comuns a todas as páginas internas (ESM)
import { usuarioAtual, obterUsuarioLocal, estaAutenticado, encerrarSessao } from "./api.js";
import { PAGES } from "./config.js";

const ROTULO_PAPEL = { ADMIN: "Administrador", USER: "Usuário" };

export function rotuloPapel(papel) {
  return ROTULO_PAPEL[papel] || papel || "";
}

export function iniciaisDe(nome = "") {
  const partes = String(nome).trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  const primeira = partes[0][0];
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : partes[0][1] || "";
  return (primeira + ultima).toUpperCase();
}

function preencherUsuario(usuario) {
  const iniciais = document.getElementById("user-iniciais");
  const nome = document.getElementById("user-nome");
  const papel = document.getElementById("user-papel");
  if (iniciais) iniciais.textContent = iniciaisDe(usuario.nome);
  if (nome) nome.textContent = usuario.nome;
  if (papel) papel.textContent = rotuloPapel(usuario.papel);
}

/**
 * Preenche o rodapé da sidebar. Usa o usuário em cache para renderizar de imediato
 * e confirma no servidor (GET /auth/me), que valida o token. Se o token for
 * rejeitado, api.js encerra a sessão e redireciona ao login.
 */
export async function carregarUsuario() {
  const local = obterUsuarioLocal();
  if (local) preencherUsuario(local);
  try {
    const usuario = await usuarioAtual();
    if (usuario) preencherUsuario(usuario);
  } catch (erro) {
    console.error("Falha ao carregar usuário:", erro.message);
  }
}

/** Liga o botão "Sair" da sidebar: encerra a sessão local e volta ao login. */
export function configurarLogout() {
  const btnSair = document.querySelector(".sidebar-logout");
  if (!btnSair) return;
  btnSair.addEventListener("click", (evento) => {
    evento.preventDefault();
    encerrarSessao();
  });
}

/**
 * Inicialização padrão do layout interno.
 * Retorna false (e redireciona ao login) quando não há sessão válida; as páginas
 * devem interromper sua inicialização nesse caso.
 */
export function iniciarLayout() {
  if (!estaAutenticado()) {
    window.location.replace(PAGES.login);
    return false;
  }
  carregarUsuario();
  configurarLogout();
  return true;
}
