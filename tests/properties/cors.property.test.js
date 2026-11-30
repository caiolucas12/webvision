'use strict';
// Feature: backend-infraestrutura-banco, Property 1
// Property 1: Parsing e verificação de origens CORS são consistentes
// **Validates: Requirements 3.3, 3.7**

const test = require('node:test');
const assert = require('node:assert/strict');
const fc = require('fast-check');

const {
  parseAllowedOrigins,
  isOriginAllowed,
  ORIGENS_PADRAO,
} = require('../../backend/config/cors.config');

const NUM_RUNS = 100;

/** Origem sem vírgula e sem espaços nas pontas (valor já aparado, não vazio). */
const origem = fc
  .string({ minLength: 1, maxLength: 30 })
  .filter((s) => !s.includes(',') && s.trim().length > 0)
  .map((s) => s.trim());

/** Espaços em branco que o parsing deve descartar ao redor de cada entrada. */
const espacos = fc.string({ unit: fc.constantFrom(' ', '\t'), maxLength: 4 });

/** Entrada da string de ambiente: origem com espaços ao redor, ou entrada vazia/só espaços. */
const entradaBruta = fc.oneof(
  fc.record({ esperada: origem, prefixo: espacos, sufixo: espacos }),
  fc.record({ esperada: fc.constant(null), prefixo: espacos, sufixo: fc.constant('') }),
);

test('Property 1: parseAllowedOrigins devolve a lista sem espaços e sem entradas vazias', () => {
  fc.assert(
    fc.property(fc.array(entradaBruta, { minLength: 1, maxLength: 10 }), (entradas) => {
      const envValue = entradas
        .map((e) => `${e.prefixo}${e.esperada ?? ''}${e.sufixo}`)
        .join(',');
      const esperado = entradas.filter((e) => e.esperada !== null).map((e) => e.esperada);

      // String de ambiente totalmente vazia significa "sem valor definido" (usa ORIGENS_PADRAO,
      // coberto pelo teste dedicado abaixo); aqui só interessa o parsing de valores definidos.
      fc.pre(envValue.length > 0);

      const resultado = parseAllowedOrigins(envValue);

      assert.deepEqual(resultado, esperado);
      for (const item of resultado) {
        assert.equal(item, item.trim());
        assert.ok(item.length > 0);
      }
    }),
    { numRuns: NUM_RUNS },
  );
});

test('Property 1: isOriginAllowed é verdadeiro se e somente se a origem está na lista', () => {
  fc.assert(
    fc.property(
      fc.array(origem, { minLength: 1, maxLength: 10 }),
      fc.oneof(origem, fc.string({ minLength: 1, maxLength: 30 })),
      fc.nat({ max: 9 }),
      fc.boolean(),
      (lista, candidata, indice, usarDaLista) => {
        const permitidas = parseAllowedOrigins(lista.join(', '));
        const testada = usarDaLista ? lista[indice % lista.length] : candidata;

        assert.equal(isOriginAllowed(testada, permitidas), permitidas.includes(testada));
      },
    ),
    { numRuns: NUM_RUNS },
  );
});

test('Property 1: sem valor em CORS_ORIGIN usa as origens padrão, e requisição sem Origin é aceita', () => {
  for (const vazio of [undefined, null, '']) {
    assert.deepEqual(parseAllowedOrigins(vazio), ORIGENS_PADRAO);
  }
  fc.assert(
    fc.property(fc.array(origem, { maxLength: 5 }), (lista) => {
      assert.equal(isOriginAllowed(undefined, lista), true);
      assert.equal(isOriginAllowed('', lista), true);
    }),
    { numRuns: NUM_RUNS },
  );
});
