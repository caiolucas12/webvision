'use strict';

// Feature: backend-infraestrutura-banco, Property 3
// Property 3: Geração de leituras respeita as estatísticas-alvo e os limites de domínio
// **Validates: Requirements 10.1, 10.3, 10.4, 10.5, 10.6, 10.9**

const test = require('node:test');
const assert = require('node:assert/strict');
const fc = require('fast-check');

const { gerarLeituras } = require('../../prisma/seed/gerarLeituras');

const TOLERANCIA = 0.1;
const percentual = () => fc.double({ min: 0, max: 100, noNaN: true, noDefaultInfinity: true });

function media(valores) {
  return valores.reduce((acc, v) => acc + v, 0) / valores.length;
}

/**
 * Gera apenas entradas válidas conforme os preconditions de gerarLeituras:
 * quantidade >= 12, percentuais em [0, 100] e cpuMedia <= cpuPico <= min(100, quantidade * cpuMedia).
 * cpuAtual/ramAtual são opcionais (a função os ajusta quando inviáveis).
 */
const entradaValida = fc
  .record({
    quantidade: fc.integer({ min: 12, max: 200 }),
    cpuMedia: percentual(),
    fracaoPico: fc.double({ min: 0, max: 1, noNaN: true, noDefaultInfinity: true }),
    ramMedia: percentual(),
    uptimeMedio: percentual(),
    cpuAtual: fc.option(percentual(), { nil: undefined }),
    ramAtual: fc.option(percentual(), { nil: undefined }),
    seed: fc.oneof(fc.integer(), fc.string()),
  })
  .map(({ quantidade, cpuMedia, fracaoPico, ...resto }) => {
    const maximoPico = Math.min(100, quantidade * cpuMedia);
    const cpuPico = Math.min(maximoPico, Math.max(cpuMedia, cpuMedia + fracaoPico * (maximoPico - cpuMedia)));
    return { quantidade, cpuMedia, cpuPico, ...resto };
  });

test('Property 3: estatísticas-alvo e limites de domínio das leituras geradas', () => {
  fc.assert(
    fc.property(entradaValida, (entrada) => {
      const leituras = gerarLeituras(entrada);

      // quantidade solicitada (>= 12)
      assert.equal(leituras.length, entrada.quantidade);
      assert.ok(leituras.length >= 12);

      const cpu = leituras.map((l) => l.cpu);
      const ram = leituras.map((l) => l.ram);
      const uptime = leituras.map((l) => l.uptimePercent);

      // médias e máximo a no máx. 0,1 p.p. dos alvos
      assert.ok(Math.abs(media(cpu) - entrada.cpuMedia) <= TOLERANCIA, `média cpu ${media(cpu)} vs ${entrada.cpuMedia}`);
      assert.ok(Math.abs(Math.max(...cpu) - entrada.cpuPico) <= TOLERANCIA, `máx cpu ${Math.max(...cpu)} vs ${entrada.cpuPico}`);
      assert.ok(Math.abs(media(ram) - entrada.ramMedia) <= TOLERANCIA, `média ram ${media(ram)} vs ${entrada.ramMedia}`);
      assert.ok(
        Math.abs(media(uptime) - entrada.uptimeMedio) <= TOLERANCIA,
        `média uptime ${media(uptime)} vs ${entrada.uptimeMedio}`,
      );

      // limites de domínio
      for (const valor of [...cpu, ...ram, ...uptime]) {
        assert.ok(Number.isFinite(valor) && valor >= 0 && valor <= 100, `valor fora de [0,100]: ${valor}`);
      }

      // offsetMinutos distintos
      const offsets = leituras.map((l) => l.offsetMinutos);
      assert.equal(new Set(offsets).size, offsets.length);
    }),
    { numRuns: 200 },
  );
});
