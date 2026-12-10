// agentes.js — página agentes.html (ESM)
// Gera, via API autenticada, um script de instalação do agente SNMP já personalizado.
// A community nunca vai em URL: o script é montado no servidor e baixado como arquivo local (Blob).
import { post } from "../api.js";
import { el, limpar, ready } from "../dom.js";
import { iniciarLayout } from "../layout.js";
import { toast } from "../ui.js";
export const CHAVE_COMMUNITY = "webvision:descoberta:community";
const CHAVE_CONFIG = "webvision:descoberta:config";
const refs = {};
function baixar(nomeArquivo, conteudo) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: "text/plain;charset=utf-8" }));
  const a = el("a", { attrs: { href: url, download: nomeArquivo } });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function bloco(texto) {
  return el("pre", { class: "upd8-code", text: texto });
}
function mostrarInstrucoes(so, resultado, servidor, porta, alvo) {
  const comando = so === "windows"
    ? `powershell -ExecutionPolicy Bypass -File .\\${resultado.nomeArquivo}`
    : `sudo bash ${resultado.nomeArquivo}`;
  limpar(refs.instrucoes);
  refs.instrucoes.append(
    el("p", { text: "1. Copie o arquivo baixado para o host que será monitorado." }),
    el("p", { text: so === "windows" ? "2. Abra o PowerShell como Administrador e execute:" : "2. Execute no terminal do host:" }),
    bloco(comando),
    el("p", { text: `3. Volte ao WebVision e use a descoberta com o IP ou a sub-rede do host (origem permitida: ${servidor}).` }),
    el("p", { text: "Community deste host (guarde com segurança, o arquivo baixado também a contém):" }),
    bloco(resultado.community),
    el("button", {
      class: ["btn", "btn-primary"], text: "Ir para a descoberta com estes dados", attrs: { type: "button" },
      on: { click: () => {
        try {
          sessionStorage.setItem(CHAVE_COMMUNITY, resultado.community);
          sessionStorage.setItem(CHAVE_CONFIG, JSON.stringify({ porta, cidr: alvo }));
        } catch (_) { /* preenchimento manual continua disponível */ }
        window.location.href = "descoberta.html";
      } },
    })
  );
  refs.resultado.hidden = false;
}
async function gerar(evento) {
  evento.preventDefault();
  const so = refs.so.value;
  const servidor = refs.servidor.value.trim();
  const community = refs.community.value.trim();
  const porta = Number(refs.porta.value);
  const alvo = refs.alvo.value.trim();
  if (alvo && !/^\d{1,3}(\.\d{1,3}){3}(\/\d{1,2})?$/.test(alvo)) return toast("Informe um IP ou uma sub-rede para a descoberta.", "error");
  if (!/^\d{1,3}(\.\d{1,3}){3}(\/\d{1,2})?$/.test(servidor)) return toast("Informe o IPv4 do servidor WebVision.", "error");
  if (so === "windows" && servidor.includes("/")) return toast("Para Windows, informe o IP do servidor sem /32.", "error");
  if (community && !/^[A-Za-z0-9_.-]{1,64}$/.test(community)) return toast("Community inválida.", "error");
  if (so === "windows" && porta !== 161) return toast("O Windows só suporta a porta 161.", "error");
  refs.botao.disabled = true;
  try {
    const corpo = { so, servidor, porta, versao: refs.versao.value };
    if (community) corpo.community = community;
    const resultado = await post("/agentes/script", corpo);
    baixar(resultado.nomeArquivo, resultado.conteudo);
    mostrarInstrucoes(so, resultado, servidor, porta, alvo);
    toast("Script gerado.", "success");
  } catch (erro) {
    toast(`Falha ao gerar script: ${erro.message}`, "error");
  } finally {
    refs.botao.disabled = false;
  }
}
ready(() => {
  if (!iniciarLayout()) return;
  Object.assign(refs, {
    so: document.getElementById("ag-so"), versao: document.getElementById("ag-versao"),
    porta: document.getElementById("ag-porta"), servidor: document.getElementById("ag-servidor"),
    alvo: document.getElementById("ag-alvo"),
    community: document.getElementById("ag-community"), botao: document.getElementById("ag-gerar"),
    resultado: document.getElementById("ag-resultado"), instrucoes: document.getElementById("ag-instrucoes"),
  });
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(window.location.hostname)) refs.servidor.value = window.location.hostname;
  document.getElementById("form-agente").addEventListener("submit", gerar);
});