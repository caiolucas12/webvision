'use strict';
/**
 * Property 5: A leitura mais recente reflete os valores atuais do dispositivo.
 * Validates: Requirements 10.8
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fc = require('fast-check');

const { gerarLeituras } = require('../../prisma/seed/gerarLeituras');

const FOLGA_RAM = 20; // mesma folga usada por gerarLeituras para o teto de RAM

const percentual = fc.double({ min: 0, max: 100, noNaN: true, noDefaultInfinity: true });
const fracao = fc.double({ min: 0, max: 1, noNaN: true, noDefaultInfinity: true });

function entre(minimo, maximo, f) {
  return Math.min(maximo, Math.max(minimo, minimo + f * (maximo - minimo)));
}

/**
 * Entradas compatíveis: cpuAtual e ramAtual ficam dentro das faixas viáveis para
 * as médias/pico pedidos, então o gerador não precisa ajustá-los.
 */
const entradaCompativel = fc
  .record({
    quantidade: fc.integer({ min: 12, max: 60 }),
    cpuMedia: percentual,
    fPico: fracao,
    ramMedia: percentual,
    uptimeMedio: percentual,
    fCpu: fracao,
    fRam: fracao,
    seed: fc.integer(),
  })
  .map(({ quantidade: n, cpuMedia, fPico, ramMedia, uptimeMedio, fCpu, fRam, seed }) => {
    // cpuPico em [cpuMedia, min(100, n * cpuMedia)] (pico atingível)
    const cpuPico = entre(cpuMedia, Math.min(100, n * cpuMedia), fPico);

    // Faixa viável de cpuAtual com um pico fixo e n - 2 leituras livres.
    const cpuMin = Math.max(0, n * cpuMedia - (n - 1) * cpuPico);
    const cpuMax = Math.min(cpuPico, n * cpuMedia - cpuPico);
    const cpuAtual = entre(cpuMin, Math.max(cpuMin, cpuMax), fCpu);

    // Faixa viável de ramAtual considerando o teto padrão (média + folga).
    const tetoRam = Math.min(100, ramMedia + FOLGA_RAM);
    const ramMin = Math.max(0, n * ramMedia - (n - 1) * tetoRam);
    const ramMax = Math.min(100, n * ramMedia);
    const ramAtual = entre(ramMin, Math.max(ramMin, ramMax), fRam);

    return {
      quantidade: n,
      cpuMedia,
      cpuPico,
      ramMedia,
      uptimeMedio,
      cpuAtual,
      ramAtual,
      seed,
    };
  });

// Feature: backend-infraestrutura-banco, Property 5: A leitura mais recente reflete os valores atuais do dispositivo
test('Property 5: a leitura de menor offsetMinutos tem cpu e ram iguais a cpuAtual e ramAtual', () => {
  fc.assert(
    fc.property(entradaCompativel, (entrada) => {
      const leituras = gerarLeituras(entrada);
      const maisRecente = leituras.reduce((a, b) => (b.offsetMinutos < a.offsetMinutos ? b : a));

      assert.equal(maisRecente.offsetMinutos, Math.min(...leituras.map((l) => l.offsetMinutos)));
      assert.equal(maisRecente.cpu, entrada.cpuAtual);
      assert.equal(maisRecente.ram, entrada.ramAtual);
    }),
    { numRuns: 100 },
  );
});
