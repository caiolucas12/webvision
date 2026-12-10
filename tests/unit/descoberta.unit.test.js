'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const d = require('../../backend/services/descoberta.service');
const a = require('../../backend/services/agentes.service');
const schema = require('../../backend/validators/descoberta.validator');

test('expandirCidr: /24 exclui rede e broadcast', () => {
  const ips = d.expandirCidr('192.168.1.0/24');
  assert.equal(ips.length, 254);
  assert.equal(ips[0], '192.168.1.1');
  assert.equal(ips.at(-1), '192.168.1.254');
});
test('expandirCidr: normaliza host dentro da rede, aceita /32 e /31', () => {
  assert.deepEqual(d.expandirCidr('10.0.0.77/30'), ['10.0.0.77', '10.0.0.78']);
  assert.deepEqual(d.expandirCidr('10.0.0.5'), ['10.0.0.5']);
  assert.deepEqual(d.expandirCidr('10.0.0.4/31'), ['10.0.0.4', '10.0.0.5']);
});
test('expandirCidr: rejeita entrada invalida e rede grande demais', () => {
  assert.throws(() => d.expandirCidr('abc'), { status: 400 });
  assert.throws(() => d.expandirCidr('10.0.0.0/33'), { status: 400 });
  assert.throws(() => d.expandirCidr('10.0.0.0/16'), { status: 422 });
  assert.equal(d.expandirCidr('10.0.0.0/22').length, 1022);
});
test('inferirSistema reconhece Windows e Linux', () => {
  assert.equal(d.inferirSistema('Linux host 6.1.0 x86_64'), 'Linux');
  assert.equal(d.inferirSistema('Hardware: Intel - Software: Windows Version 10'), 'Windows');
  assert.equal(d.inferirSistema('RouterOS RB750'), 'RouterOS');
});
test('gerarScript (Linux) injeta valores apos o shebang e gera community unica', () => {
  const r = a.gerarScript({ so: 'ubuntu-debian', servidor: '192.168.1.10', porta: 161 });
  const linhas = r.conteudo.split('\n');
  assert.equal(linhas[0], '#!/usr/bin/env bash');
  assert.match(linhas[1], /^export WV_COMMUNITY='[A-Za-z0-9_.-]{24}' WV_SERVER='192\.168\.1\.10' WV_PORT='161'/);
  assert.ok(!r.conteudo.includes('\r'));
  assert.notEqual(r.community, a.gerarScript({ so: 'ubuntu-debian', servidor: '192.168.1.10' }).community);
});
test('gerarScript (Windows) chama o modelo com parametros', () => {
  const r = a.gerarScript({ so: 'windows', servidor: '192.168.1.10', community: 'abc-123' });
  assert.match(r.conteudo, /-Community 'abc-123' -Servidor '192\.168\.1\.10' -Porta 161/);
  assert.equal(r.nomeArquivo, 'webvision-snmp-windows.ps1');
});
test('gerarScript rejeita community com caracteres de shell', () => {
  assert.throws(() => a.gerarScript({ so: 'ubuntu-debian', servidor: '1.2.3.4', community: "x';rm -rf /" }), { status: 400 });
  assert.equal(schema.script.safeParse({ so: 'ubuntu-debian', servidor: '1.2.3.4', community: "x';id" }).success, false);
  assert.equal(schema.script.safeParse({ so: 'ubuntu-debian', servidor: '1.2.3.4;id' }).success, false);
});

test('CIDR no servidor é permitido para Linux e rejeitado para Windows', () => {
  const servidor = '192.168.1.10/32';
  assert.equal(schema.script.safeParse({ so: 'windows', servidor }).success, false);
  assert.equal(schema.script.safeParse({ so: 'ubuntu-debian', servidor }).success, true);
  assert.equal(schema.script.safeParse({ so: 'windows', servidor: '192.168.1.10' }).success, true);
});
