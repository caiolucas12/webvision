// dom.js — utilitários de criação manual de DOM (ESM)
// Usa exclusivamente document.createElement / appendChild / setAttribute,
// sem innerHTML, atendendo ao critério de manipulação manual do DOM.

/**
 * Cria um elemento configurando classes, atributos, texto e filhos.
 * @param {string} tag - nome da tag (ex.: "div").
 * @param {object} [options]
 * @param {string|string[]} [options.class] - classe(s) CSS.
 * @param {string} [options.text] - textContent do elemento.
 * @param {object} [options.attrs] - atributos (ex.: { href: "x", "data-id": 1 }).
 * @param {object} [options.on] - listeners (ex.: { click: fn }).
 * @param {Node[]} [options.children] - filhos a anexar.
 * @returns {HTMLElement}
 */
export function el(tag, options = {}) {
  const node = document.createElement(tag);

  if (options.class) {
    // Aceita string ("a b"), array (["a","b"]) ou valores com múltiplas classes.
    // Divide por espaços para evitar InvalidCharacterError no classList.add.
    const entradas = Array.isArray(options.class) ? options.class : [options.class];
    entradas
      .filter(Boolean)
      .flatMap((c) => String(c).split(/\s+/))
      .filter(Boolean)
      .forEach((c) => node.classList.add(c));
  }

  if (options.text !== undefined && options.text !== null) {
    node.textContent = String(options.text);
  }

  if (options.attrs) {
    Object.entries(options.attrs).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== false) {
        node.setAttribute(key, value === true ? "" : String(value));
      }
    });
  }

  if (options.on) {
    Object.entries(options.on).forEach(([evt, handler]) => {
      node.addEventListener(evt, handler);
    });
  }

  if (options.children) {
    options.children.filter(Boolean).forEach((child) => node.appendChild(child));
  }

  return node;
}

/** Remove todos os filhos de um nó (sem usar innerHTML). */
export function limpar(node) {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

/** Anexa uma lista de nós a um pai, retornando o pai. */
export function anexar(pai, filhos) {
  filhos.filter(Boolean).forEach((f) => pai.appendChild(f));
  return pai;
}

/**
 * Cria uma linha de tabela (<tr>) a partir de células.
 * Cada célula pode ser string/number (vira textContent) ou um Node.
 * @param {(string|number|Node)[]} celulas
 * @param {object} [options] - { class }
 * @returns {HTMLTableRowElement}
 */
export function linha(celulas, options = {}) {
  const tr = el("tr", { class: options.class });
  celulas.forEach((conteudo) => {
    const td = document.createElement("td");
    if (conteudo instanceof Node) {
      td.appendChild(conteudo);
    } else {
      td.textContent = conteudo;
    }
    tr.appendChild(td);
  });
  return tr;
}

/**
 * Renderiza um estado de "mensagem" (vazio/erro/carregando) dentro de um container,
 * limpando o conteúdo anterior.
 * @param {HTMLElement} container
 * @param {string} mensagem
 * @param {"info"|"error"|"loading"} [tipo]
 */
export function estado(container, mensagem, tipo = "info") {
  limpar(container);
  container.appendChild(
    el("div", {
      class: ["state-message", `state-message--${tipo}`],
      text: mensagem,
    })
  );
}

/**
 * Preenche uma célula de tabela quando ela precisa de HTML estruturado
 * (ex.: medidor + texto). Retorna um fragmento com os filhos informados.
 */
export function celulaComplexa(filhos) {
  const frag = document.createDocumentFragment();
  filhos.filter(Boolean).forEach((f) => frag.appendChild(f));
  return frag;
}

/**
 * Executa `fn` quando o DOM estiver pronto. Necessário porque os scripts são
 * módulos (deferidos): o evento DOMContentLoaded pode já ter disparado quando
 * o módulo roda, então um addEventListener tardio nunca seria chamado.
 * @param {() => void} fn
 */
export function ready(fn) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", fn, { once: true });
  } else {
    fn();
  }
}
