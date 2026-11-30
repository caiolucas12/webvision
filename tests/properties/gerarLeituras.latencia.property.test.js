'use strict';

// Feature: backend-infraestrutura-banco, Property 4: Latência média global converge para a meta
// **Validates: Requirements 10.7**

const test = require('node:test');
const assert = require('node:assert/strict');
const fc = require('fast-check');

const { gerarLeituras } = require('../../prisma/seed/gerarLeituras');

const META_LATENCIA_MS = 12;
const TOLERANCIA_MS = 0.5;

// Parâmetros válidos para um dispositivo online, respeitando as precondições
// de gerarLeituras: quantidade >= 12, percentuais em [0, 100],
// cpuMedia <= cpuPico <= quantidade * cpuMedia.
const dispositivoArb = fc
  .record({
    quantidade: fc.integer({ min: 12, max: 60 }),
    cpuMedia: fc.integer({ min: 1, max: 100 }),
    ramMedia: fc.integer({ min: 0, max: 100 }),
    uptimeMedio: fc.integer({ min: 0, max: 100 }),
    fracaoPico: fc.double({ min: 0, max: 1, noNaN: true }),
    cpuAtual: fc.option(fc.integer({ min: 0, max: 100 }), { nil: undefined }),
    ramAtual: fc.option(fc.integer({ min: 0, max: 100 }), { nil: undefined }),
    seed: fc.integer({ min: 0, max: 0x7fffffff }),
  })
  .map(({ fracaoPico, ...p }) => {
    const maxPico = Math.min(100, p.quantidade * p.cpuMedia);
    const cpuPico = p.cpuMedia + fracaoPico * (maxPico - p.cpuMedia);
    return { ...p, cpuPico: Math.round(cpuPico * 100) / 100 };
  })
  .filter((p) => p.cpuPico >= p.cpuMedia && p.cpuPico <= p.quantidade * p.cpuMedia);

test('Property 4: latência média global converge para 12 ms (±0,5)', () => {
  fc.assert(
    fc.property(fc.array(dispositivoArb, { minLength: 1, maxLength: 12 }), (dispositivos) => {
      let soma = 0;
      let total = 0;
      for (const params of dispositivos) {
        const leituras = gerarLeituras(params);
        for (const l of leituras) {
          soma += l.latenciaMs;
          total += 1;
        }
      }
      const media = soma / total;
      assert.ok(total > 0);
      assert.ok(
        Math.abs(media - META_LATENCIA_MS) <= TOLERANCIA_MS,
        `média global ${media} fora de ${META_LATENCIA_MS} ± ${TOLERANCIA_MS}`,
      );
    }),
    { numRuns: 100 },
  );
});
