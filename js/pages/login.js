// login.js — página login.html (ESM)
// Login real: POST /api/auth/login, guarda o JWT na sessão e redireciona.
import { toast } from "../ui.js";
import { ready } from "../dom.js";
import { login, estaAutenticado } from "../api.js";
import { PAGES } from "../config.js";

function iniciar() {
  // Já autenticado: não precisa ver a tela de login.
  if (estaAutenticado()) {
    window.location.replace(PAGES.home);
    return;
  }

  const form = document.getElementById("login-form");
  const email = document.getElementById("email");
  const senha = document.getElementById("password");
  const botao = form ? form.querySelector('button[type="submit"]') : null;

  if (!form) return;

  form.addEventListener("submit", async (evento) => {
    evento.preventDefault(); // impede o envio padrão / navegação por querystring

    const valorEmail = email.value.trim();
    const valorSenha = senha.value;

    if (!valorEmail || !valorEmail.includes("@")) {
      toast("Informe um e-mail válido.", "error");
      email.focus();
      return;
    }
    if (!valorSenha) {
      toast("Informe a senha.", "error");
      senha.focus();
      return;
    }

    botao.disabled = true;
    botao.textContent = "Entrando...";
    try {
      await login(valorEmail, valorSenha);
      toast("Login efetuado. Redirecionando...", "success");
      setTimeout(() => {
        window.location.href = PAGES.home;
      }, 600);
    } catch (erro) {
      toast(erro.message, "error");
      botao.disabled = false;
      botao.textContent = "Entrar";
    }
  });
}

ready(iniciar);
