'use strict';
// Feature: backend-infraestrutura-banco, Property 6
// Property 6: Geração de leituras é determinística para a mesma entrada
// **Validates: Requirements 10.10**

const test = require('node:test');
const assert = require('node:assert/strict');
const fc = require('fast-check');

const { gerarLeituras } = require('../../prisma/seed/gerarLeituras');

/** Remove o campo de tempo (offsetMinutos), que é resolvido pelo chamador. */
function semTempo(leituras) {
  return leituras.map(({ cpu, ram, uptimePercent, latenciaMs }) => ({
    cpu,
    ram,
    uptimePercent,
    latenciaMs,
  }));
}

const percentual = fc.double({ min: 0, max: 100, noNaN: true, noDefaultInfinity: true });

/**
 * Entradas válidas: quantidade >= 12, percentuais em [0, 100],
 * cpuMedia <= cpuPico <= quantidade * cpuMedia, cpuAtual/ramAtual opcionais,
 * semente numérica, textual ou ausente.
 */
const entradaValida = fc
  .record({
    quantidade: fc.integer({ min: 12, max: 200 }),
    cpuMedia: percentual,
    fracaoPico: fc.double({ min: 0, max: 1, noNaN: true, noDefaultInfinity: true }),
    ramMedia: percentual,
    uptimeMedio: percentual,
    cpuAtual: fc.option(percentual, { nil: undefined }),
    ramAtual: fc.option(percentual, { nil: undefined }),
    seed: fc.option(
      fc.oneof(fc.integer(), fc.string({ maxLength: 20 })),
      { nil: undefined },
    ),
  })
  .map(({ fracaoPico, ...resto }) => {
    const limitePico = Math.min(100, resto.quantidade * resto.cpuMedia);
    const cpuPico = Math.min(
      limitePico,
      Math.max(resto.cpuMedia, resto.cpuMedia + fracaoPico * (limitePico - resto.cpuMedia)),
    );
    return { ...resto, cpuPico };
  });

test('gerarLeituras é determinística para a mesma entrada e semente', () => {
  fc.assert(
    fc.property(entradaValida, (entrada) => {
      const primeira = gerarLeituras({ ...entrada });
      const segunda = gerarLeituras({ ...entrada });

      assert.deepStrictEqual(semTempo(segunda), semTempo(primeira));
    }),
    { numRuns: 100 },
  );
});
