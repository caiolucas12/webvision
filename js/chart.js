// chart.js — desenha mini-gráficos de área (sparklines) via SVG, usando
// createElementNS/appendChild (manipulação de DOM manual, sem innerHTML).

const SVG_NS = "http://www.w3.org/2000/svg";

const CORES = {
  blue: "#60a5fa",
  green: "#22c55e",
  purple: "#a855f7",
};

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
  return node;
}

/** Interpola uma curva suave (Catmull-Rom -> Bézier) a partir de pontos [{x,y}]. */
function caminhoSuave(pontos) {
  if (pontos.length < 2) return "";
  let d = `M ${pontos[0].x} ${pontos[0].y}`;
  for (let i = 0; i < pontos.length - 1; i++) {
    const p0 = pontos[i - 1] || pontos[i];
    const p1 = pontos[i];
    const p2 = pontos[i + 1];
    const p3 = pontos[i + 2] || p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

/**
 * Desenha um gráfico de área dentro de um container.
 * @param {HTMLElement} container - elemento .chart
 * @param {number[]} valores - série de 0..100
 * @param {"blue"|"green"|"purple"} cor
 */
export function desenharGrafico(container, valores, cor = "blue") {
  if (!container) return;
  const W = 600;
  const H = 220;
  const padX = 24;
  const padTop = 24;
  const padBottom = 24;
  const cor_ = CORES[cor] || CORES.blue;

  while (container.firstChild) container.removeChild(container.firstChild);

  const svg = svgEl("svg", {
    viewBox: `0 0 ${W} ${H}`,
    preserveAspectRatio: "none",
    role: "img",
  });

  // Gradiente de preenchimento da área.
  const gradId = `grad-${cor}-${Math.random().toString(36).slice(2, 7)}`;
  const defs = svgEl("defs");
  const grad = svgEl("linearGradient", { id: gradId, x1: 0, y1: 0, x2: 0, y2: 1 });
  grad.appendChild(svgEl("stop", { offset: "0%", "stop-color": cor_, "stop-opacity": 0.55 }));
  grad.appendChild(svgEl("stop", { offset: "100%", "stop-color": cor_, "stop-opacity": 0 }));
  defs.appendChild(grad);
  svg.appendChild(defs);

  // Linhas de grade horizontais.
  for (let i = 1; i <= 3; i++) {
    const y = padTop + ((H - padTop - padBottom) * i) / 4;
    svg.appendChild(svgEl("line", { class: "chart-gridline", x1: padX, y1: y, x2: W - padX, y2: y }));
  }

  // Mapeia valores -> coordenadas.
  const n = valores.length;
  const stepX = (W - padX * 2) / (n - 1);
  const yDe = (v) => padTop + (H - padTop - padBottom) * (1 - Math.max(0, Math.min(100, v)) / 100);
  const pontos = valores.map((v, i) => ({ x: padX + stepX * i, y: yDe(v) }));

  const dLinha = caminhoSuave(pontos);

  // Área preenchida (fecha no rodapé).
  const dArea = `${dLinha} L ${pontos[n - 1].x} ${H - padBottom} L ${pontos[0].x} ${H - padBottom} Z`;
  svg.appendChild(svgEl("path", { class: "chart-area", d: dArea, fill: `url(#${gradId})` }));

  // Linha.
  svg.appendChild(svgEl("path", { class: "chart-stroke", d: dLinha, stroke: cor_ }));

  // Pontos nos vértices.
  pontos.forEach((p) => {
    svg.appendChild(svgEl("circle", { class: "chart-dot", cx: p.x, cy: p.y, r: 3.5, fill: cor_ }));
  });

  container.appendChild(svg);
}

/** Gera uma série pseudo-aleatória porém estável (p/ visual demonstrativo). */
export function serieDemo(semente, n = 12, base = 40, amp = 35) {
  const out = [];
  let s = semente * 9301 + 49297;
  for (let i = 0; i < n; i++) {
    s = (s * 9301 + 49297) % 233280;
    const r = s / 233280;
    out.push(Math.round(base + Math.sin(i / 1.7 + semente) * amp * 0.5 + (r - 0.5) * amp));
  }
  return out.map((v) => Math.max(5, Math.min(98, v)));
}