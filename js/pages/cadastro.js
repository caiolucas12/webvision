// cadastro.js — página cadastro.html (ESM)
// Cadastro real: POST /api/auth/register. O papel (USER) é definido pelo servidor.
import { toast } from "../ui.js";
import { ready } from "../dom.js";
import { cadastrar, estaAutenticado } from "../api.js";
import { PAGES } from "../config.js";

function iniciar() {
  if (estaAutenticado()) {
    window.location.replace(PAGES.home);
    return;
  }

  const form = document.getElementById("cadastro-form");
  if (!form) return;

  const nome = document.getElementById("nome");
  const email = document.getElementById("email");
  const senha = document.getElementById("password");
  const confirmar = document.getElementById("confirm-password");
  const botao = form.querySelector('button[type="submit"]');

  form.addEventListener("submit", async (evento) => {
    evento.preventDefault();

    const valorNome = nome.value.trim();
    const valorEmail = email.value.trim();

    if (valorNome.length < 2) {
      toast("Informe seu nome (mínimo 2 caracteres).", "error");
      nome.focus();
      return;
    }
    if (!valorEmail || !valorEmail.includes("@")) {
      toast("Informe um e-mail válido.", "error");
      email.focus();
      return;
    }
    if (senha.value.length < 6) {
      toast("A senha deve ter ao menos 6 caracteres.", "error");
      senha.focus();
      return;
    }
    if (senha.value !== confirmar.value) {
      toast("As senhas não coincidem.", "error");
      confirmar.focus();
      return;
    }

    botao.disabled = true;
    botao.textContent = "Cadastrando...";
    try {
      await cadastrar(valorNome, valorEmail, senha.value);
      toast("Cadastro realizado! Faça login para continuar.", "success");
      setTimeout(() => {
        window.location.href = PAGES.login;
      }, 900);
    } catch (erro) {
      toast(erro.message, "error"); // ex.: 409 e-mail já cadastrado, 400 dados inválidos
      botao.disabled = false;
      botao.textContent = "Criar conta";
    }
  });
}

ready(iniciar);
