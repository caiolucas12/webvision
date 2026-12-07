'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const s = require('../../backend/services/snmp.service');

const vb = (oid, value) => ({ oid, value });

test('CPU e a media dos nucleos; sem dados retorna null', () => {
  assert.equal(s.calcularCpu([vb('a', 10), vb('b', 30)]), 20);
  assert.equal(s.calcularCpu([]), null);
});

test('RAM usa apenas a linha hrStorageRam', () => {
  const p = s.OID.storage;
  const vbs = [
    vb(`${p}.2.1`, '1.3.6.1.2.1.25.2.1.4'), vb(`${p}.5.1`, 1000), vb(`${p}.6.1`, 900), // disco
    vb(`${p}.2.2`, s.OID.ramType), vb(`${p}.5.2`, 2000), vb(`${p}.6.2`, 500),          // RAM
  ];
  assert.equal(s.calcularRam(vbs), 25);
  assert.equal(s.calcularRam([]), null);
});

test('Counter64 em Buffer vira BigInt', () => {
  assert.equal(s.paraBigInt(Buffer.from([1, 0])), 256n);
  assert.equal(s.paraBigInt(42), 42n);
  assert.equal(s.paraBigInt('x'), null);
});

test('somarOctetos ignora loopback', () => {
  const tipos = [vb(`${s.OID.ifType}.1`, 24), vb(`${s.OID.ifType}.2`, 6)];
  const ent = [vb(`${s.OID.ifHCIn}.1`, Buffer.from([100])), vb(`${s.OID.ifHCIn}.2`, Buffer.from([10]))];
  const sai = [vb(`${s.OID.ifHCOut}.1`, 999), vb(`${s.OID.ifHCOut}.2`, 5)];
  assert.deepEqual(s.somarOctetos(tipos, ent, sai), { entrada: 10n, saida: 5n });
});

test('taxaBps calcula bits por segundo e trata reinicio de contador', () => {
  assert.equal(s.taxaBps(1000n, 2000n, 2), 4000);
  assert.equal(s.taxaBps(2000n, 1000n, 2), null);
  assert.equal(s.taxaBps(null, 10n, 2), null);
});

test('coletar monta a leitura e calcula trafego na segunda amostra', async () => {
  const P = s.OID;
  let rodada = 0;
  const dados = () => ({
    [P.cpuLoad]: [vb(`${P.cpuLoad}.1`, 40), vb(`${P.cpuLoad}.2`, 60)],
    [P.storage]: [vb(`${P.storage}.2.1`, P.ramType), vb(`${P.storage}.5.1`, 100), vb(`${P.storage}.6.1`, 50)],
    [P.ifType]: [vb(`${P.ifType}.1`, 6)],
    [P.ifHCIn]: [vb(`${P.ifHCIn}.1`, rodada * 1000)],
    [P.ifHCOut]: [vb(`${P.ifHCOut}.1`, rodada * 500)],
    '1.3.6.1.4.1.6876.2.1.1.2': [vb('1.3.6.1.4.1.6876.2.1.1.2.1', 'a'), vb('1.3.6.1.4.1.6876.2.1.1.2.2', 'b'), vb('1.3.6.1.4.1.6876.2.1.1.2.3', 'c')],
  });
  const abrir = () => ({
    get: (_o, cb) => cb(null, [vb('1.3.6.1.2.1.1.3.0', 1)]),
    subtree: (oid, _m, feed, done) => { feed(dados()[oid] || []); done(); },
    close() {},
  });
  let t = 0;
  const dep = { agora: () => (t += 1000), abrir };
  const d = { ip: '127.0.0.1', snmpCommunity: 'x', oidVms: '1.3.6.1.4.1.6876.2.1.1.2' };
  const estado = s.novoEstado();
  rodada = 1;
  const l1 = await s.coletar(d, estado, dep);
  assert.equal(l1.cpu, 50);
  assert.equal(l1.ram, 50);
  assert.equal(l1.vmsAtivas, 3);
  assert.equal(l1.trafegoEntradaBps, null);
  assert.equal(l1.uptimePercent, 100);
  rodada = 2;
  const l2 = await s.coletar(d, estado, dep);
  assert.ok(l2.trafegoEntradaBps > 0 && l2.trafegoSaidaBps > 0);
});

test('coletar falha sem CPU/RAM e reduz uptimePercent', async () => {
  const abrir = () => ({ get: (_o, cb) => cb(null, []), subtree: (_o, _m, _f, done) => done(), close() {} });
  const estado = s.novoEstado();
  await assert.rejects(s.coletar({ ip: '127.0.0.1', snmpCommunity: 'x' }, estado, { abrir }));
  assert.equal(estado.tentativas.length, 1);
  assert.equal(estado.tentativas[0], 0);
});
