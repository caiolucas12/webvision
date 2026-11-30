'use strict';

/**
 * Geração determinística de leituras de demonstração (função pura).
 *
 * Não acessa banco de dados nem relógio. O instante de cada leitura é resolvido
 * pelo chamador (prisma/seed.js): coletadoEm = agora - offsetMinutos.
 *
 * Requirements 10.1 a 10.10 do spec backend-infraestrutura-banco.
 */

const QUANTIDADE_MINIMA = 12;
const PASSO_MINUTOS = 60; // intervalo entre leituras consecutivas
const LATENCIA_MEDIA_MS = 12;
const LATENCIA_MINIMA_MS = 4;
const LATENCIA_AMPLITUDE_MS = 16; // latências ficam entre 4 e 20 ms
const FOLGA_RAM = 20; // pontos percentuais acima da média permitidos nas leituras livres de RAM

/** Gerador pseudoaleatório com semente (mulberry32). Retorna números em [0, 1). */
function mulberry32(semente) {
  let estado = semente >>> 0;
  return function proximo() {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Converte a semente (número ou string) em inteiro de 32 bits. */
function normalizarSemente(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) return Math.floor(seed) | 0;
  if (typeof seed === 'string') {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i += 1) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h | 0;
  }
  return 1;
}

function limitar(valor, minimo, maximo) {
  return Math.min(maximo, Math.max(minimo, valor));
}

function arredondar(valor) {
  return Math.round(valor * 100) / 100;
}

function exigirPercentual(valor, nome) {
  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < 0 || valor > 100) {
    throw new RangeError(`${nome} deve ser um número entre 0 e 100.`);
  }
}

/**
 * Gera `quantidade` valores em [0, maximo] cuja soma é exatamente `soma`
 * (antes do arredondamento), com variação pseudoaleatória.
 * `expoente` > 1 concentra os valores perto de zero.
 */
function distribuirSoma(quantidade, soma, maximo, rng, expoente = 1) {
  if (quantidade <= 0) return [];
  if (maximo <= 0 || soma <= 0) return new Array(quantidade).fill(0);
  const fracao = Math.min(1, soma / (quantidade * maximo));
  if (fracao >= 1) return new Array(quantidade).fill(maximo);

  const base = [];
  for (let i = 0; i < quantidade; i += 1) base.push(rng() ** expoente);
  const mediaBase = base.reduce((acc, v) => acc + v, 0) / quantidade;

  return base.map((u) => {
    let normalizado;
    if (mediaBase <= 0 || mediaBase >= 1) {
      normalizado = fracao;
    } else if (fracao <= mediaBase) {
      normalizado = (u * fracao) / mediaBase; // escala para baixo, permanece <= 1
    } else {
      normalizado = 1 - ((1 - u) * (1 - fracao)) / (1 - mediaBase); // escala o complemento
    }
    return limitar(normalizado, 0, 1) * maximo;
  });
}

/**
 * Monta uma série de `quantidade` valores com média `media`, em [0, teto],
 * com o índice 0 fixado em `atual` (quando informado) e, se `pico` for
 * informado, exatamente um valor igual a `pico` fora do índice fixado.
 */
function montarSerie({ quantidade, media, teto, pico, atual, rng, expoente }) {
  const fixo = atual !== undefined && atual !== null;
  const somaTotal = quantidade * media;
  const limiteSuperior = pico === undefined ? teto : pico;

  let valorAtual = 0;
  if (fixo) {
    const minimo = Math.max(0, somaTotal - (quantidade - 1) * limiteSuperior);
    const maximo = Math.min(
      limiteSuperior,
      somaTotal - (pico === undefined ? 0 : pico),
    );
    valorAtual = limitar(atual, minimo, Math.max(minimo, maximo));
  }

  const indicePico = pico === undefined
    ? -1
    : (fixo ? 1 : 0) + Math.floor(rng() * (quantidade - (fixo ? 1 : 0)));

  const livres = quantidade - (fixo ? 1 : 0) - (pico === undefined ? 0 : 1);
  const somaLivres = Math.max(0, somaTotal - (fixo ? valorAtual : 0) - (pico === undefined ? 0 : pico));
  const valores = distribuirSoma(livres, somaLivres, limiteSuperior, rng, expoente)
    .map((v) => Math.min(limiteSuperior, arredondar(v)));

  const serie = [];
  let k = 0;
  for (let i = 0; i < quantidade; i += 1) {
    if (fixo && i === 0) serie.push(valorAtual);
    else if (i === indicePico) serie.push(pico);
    else {
      serie.push(valores[k]);
      k += 1;
    }
  }
  return serie;
}

/**
 * @param {object} params
 * @param {number} params.cpuMedia    média alvo de CPU (0-100)
 * @param {number} params.cpuPico     máximo alvo de CPU (0-100, >= cpuMedia)
 * @param {number} params.ramMedia    média alvo de RAM (0-100)
 * @param {number} params.uptimeMedio média alvo de uptime (0-100)
 * @param {number} params.quantidade  número de leituras (>= 12)
 * @param {number} [params.cpuAtual]  CPU da leitura mais recente (offsetMinutos = 0)
 * @param {number} [params.ramAtual]  RAM da leitura mais recente (offsetMinutos = 0)
 * @param {number|string} [params.seed] semente do gerador pseudoaleatório
 * @returns {{cpu:number, ram:number, uptimePercent:number, latenciaMs:number, offsetMinutos:number}[]}
 *   ordenado por offsetMinutos crescente (índice 0 = leitura mais recente).
 *
 * Quando `cpuAtual`/`ramAtual` são incompatíveis com as médias/pico pedidos
 * (impossível atingir os alvos mantendo-os), o valor atual é ajustado ao valor
 * viável mais próximo: as estatísticas-alvo têm prioridade.
 */
function gerarLeituras({
  cpuMedia,
  cpuPico,
  ramMedia,
  uptimeMedio,
  quantidade,
  cpuAtual,
  ramAtual,
  seed,
} = {}) {
  if (!Number.isInteger(quantidade) || quantidade < QUANTIDADE_MINIMA) {
    throw new RangeError(`quantidade deve ser um inteiro maior ou igual a ${QUANTIDADE_MINIMA}.`);
  }
  exigirPercentual(cpuMedia, 'cpuMedia');
  exigirPercentual(cpuPico, 'cpuPico');
  exigirPercentual(ramMedia, 'ramMedia');
  exigirPercentual(uptimeMedio, 'uptimeMedio');
  if (cpuMedia > cpuPico) throw new RangeError('cpuMedia não pode ser maior que cpuPico.');
  if (cpuPico > quantidade * cpuMedia + 1e-9) {
    throw new RangeError('cpuPico inatingível: excede a soma total de CPU (quantidade * cpuMedia).');
  }
  if (cpuAtual !== undefined && cpuAtual !== null) exigirPercentual(cpuAtual, 'cpuAtual');
  if (ramAtual !== undefined && ramAtual !== null) exigirPercentual(ramAtual, 'ramAtual');

  const rng = mulberry32(normalizarSemente(seed));

  const cpu = montarSerie({
    quantidade,
    media: cpuMedia,
    teto: cpuPico,
    pico: cpuPico,
    atual: cpuAtual,
    rng,
  });

  const tetoRam = Math.min(100, Math.max(ramMedia + FOLGA_RAM, ramAtual ?? 0));
  const ram = montarSerie({
    quantidade,
    media: ramMedia,
    teto: tetoRam,
    atual: ramAtual,
    rng,
  });

  // Uptime: quedas (dips) abaixo de 100, concentradas perto de zero.
  const quedas = distribuirSoma(quantidade, quantidade * (100 - uptimeMedio), 100, rng, 3);
  const uptime = quedas.map((q) => limitar(arredondar(100 - q), 0, 100));

  // Latência: média exata de 12 ms por dispositivo, entre 4 e 20 ms.
  const variacao = distribuirSoma(
    quantidade,
    quantidade * (LATENCIA_MEDIA_MS - LATENCIA_MINIMA_MS),
    LATENCIA_AMPLITUDE_MS,
    rng,
  );
  const latencia = variacao.map((v) => arredondar(LATENCIA_MINIMA_MS + v));

  const leituras = [];
  for (let i = 0; i < quantidade; i += 1) {
    leituras.push({
      cpu: cpu[i],
      ram: ram[i],
      uptimePercent: uptime[i],
      latenciaMs: latencia[i],
      offsetMinutos: i * PASSO_MINUTOS,
    });
  }
  return leituras;
}

module.exports = { gerarLeituras, mulberry32 };
