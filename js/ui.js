// ui.js — componentes de feedback (toast e confirmação) via DOM manual (ESM)
import { el, limpar } from "./dom.js";

let containerToast = null;

function garantirContainerToast() {
  if (!containerToast) {
    containerToast = el("div", { class: "toast-container", attrs: { "aria-live": "polite" } });
    document.body.appendChild(containerToast);
  }
  return containerToast;
}

/**
 * Exibe uma notificação temporária.
 * @param {string} mensagem
 * @param {"success"|"error"|"info"} [tipo]
 */
export function toast(mensagem, tipo = "info") {
  const container = garantirContainerToast();
  const item = el("div", { class: ["toast", `toast--${tipo}`], text: mensagem });
  container.appendChild(item);

  setTimeout(() => item.classList.add("toast--visible"), 10);
  setTimeout(() => {
    item.classList.remove("toast--visible");
    setTimeout(() => item.remove(), 250);
  }, 3200);
}

/**
 * Abre um modal de confirmação. Resolve com true/false.
 * @param {string} titulo
 * @param {string} mensagem
 * @returns {Promise<boolean>}
 */
export function confirmar(titulo, mensagem) {
  return new Promise((resolve) => {
    const overlay = el("div", { class: "modal-overlay" });

    const fechar = (resultado) => {
      overlay.remove();
      resolve(resultado);
    };

    const btnCancelar = el("button", {
      class: ["btn", "btn-outline"],
      text: "Cancelar",
      attrs: { type: "button" },
      on: { click: () => fechar(false) },
    });

    const btnConfirmar = el("button", {
      class: ["btn", "btn-danger"],
      text: "Confirmar",
      attrs: { type: "button" },
      on: { click: () => fechar(true) },
    });

    const modal = el("div", {
      class: "modal",
      attrs: { role: "dialog", "aria-modal": "true" },
      children: [
        el("h2", { class: "modal-title", text: titulo }),
        el("p", { class: "modal-text", text: mensagem }),
        el("div", { class: "modal-actions", children: [btnCancelar, btnConfirmar] }),
      ],
    });

    overlay.appendChild(modal);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) fechar(false);
    });

    document.body.appendChild(overlay);
    btnConfirmar.focus();
  });
}

/**
 * Abre um modal com formulário customizado. O conteúdo (campos) é fornecido
 * pelo chamador; resolve com os valores ao submeter, ou null ao cancelar.
 * @param {object} cfg
 * @param {string} cfg.titulo
 * @param {HTMLElement[]} cfg.campos - elementos de formulário já construídos.
 * @param {string} [cfg.textoConfirmar]
 * @param {() => (object|null)} cfg.coletar - função que lê os campos e retorna o objeto (ou null se inválido).
 * @returns {Promise<object|null>}
 */
export function modalFormulario(cfg) {
  return new Promise((resolve) => {
    const overlay = el("div", { class: "modal-overlay" });

    const fechar = (resultado) => {
      overlay.remove();
      resolve(resultado);
    };

    const form = el("form", { class: "modal-form" });
    cfg.campos.forEach((campo) => form.appendChild(campo));

    const btnCancelar = el("button", {
      class: ["btn", "btn-outline"],
      text: "Cancelar",
      attrs: { type: "button" },
      on: { click: () => fechar(null) },
    });

    const btnConfirmar = el("button", {
      class: ["btn", "btn-primary"],
      text: cfg.textoConfirmar || "Salvar",
      attrs: { type: "submit" },
    });

    form.appendChild(el("div", { class: "modal-actions", children: [btnCancelar, btnConfirmar] }));

    // Tratamento de evento de submit com preventDefault.
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const dados = cfg.coletar();
      if (dados) fechar(dados);
    });

    const modal = el("div", {
      class: "modal",
      attrs: { role: "dialog", "aria-modal": "true" },
      children: [el("h2", { class: "modal-title", text: cfg.titulo }), form],
    });

    overlay.appendChild(modal);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) fechar(null);
    });

    document.body.appendChild(overlay);
  });
}

/** Monta um campo de formulário (label + input/select) para uso em modais. */
export function campo(cfg) {
  const grupo = el("div", { class: "form-group" });
  grupo.appendChild(el("label", { class: "form-label", text: cfg.label, attrs: { for: cfg.id } }));

  let controle;
  if (cfg.tipo === "select") {
    controle = el("select", { class: "form-select", attrs: { id: cfg.id } });
    (cfg.opcoes || []).forEach((opt) => {
      controle.appendChild(
        el("option", { text: opt.label ?? opt, attrs: { value: opt.value ?? opt } })
      );
    });
    if (cfg.valor !== undefined) controle.value = cfg.valor;
  } else {
    controle = el("input", {
      class: "form-input",
      attrs: {
        id: cfg.id,
        type: cfg.tipo || "text",
        value: cfg.valor ?? "",
        placeholder: cfg.placeholder || "",
        required: cfg.required ? true : undefined,
      },
    });
  }

  grupo.appendChild(controle);
  return grupo;
}
