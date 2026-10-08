// login.js — página login.html (ESM)
// Formulário com preventDefault, validação de campos e redirecionamento.
import { toast } from "../ui.js";
import { ready } from "../dom.js";

function iniciar() {
  const form = document.getElementById("login-form");
  const email = document.getElementById("email");
  const senha = document.getElementById("password");

  if (!form) return;

  form.addEventListener("submit", (evento) => {
    evento.preventDefault(); // impede o envio padrão / navegação por querystring

    const valorEmail = email.value.trim();
    const valorSenha = senha.value;

    if (!valorEmail || !valorEmail.includes("@")) {
      toast("Informe um e-mail válido.", "error");
      email.focus();
      return;
    }
    if (valorSenha.length < 4) {
      toast("A senha deve ter ao menos 4 caracteres.", "error");
      senha.focus();
      return;
    }

    // Modo demonstração: qualquer credencial válida autentica.
    try {
      sessionStorage.setItem("webvision:autenticado", "true");
    } catch (_) {
      /* ignore */
    }

    toast("Login efetuado. Redirecionando...", "success");
    setTimeout(() => {
      window.location.href = "index.html";
    }, 600);
  });
}

ready(iniciar);
