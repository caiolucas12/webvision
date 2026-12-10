'use strict';
// Descoberta e cadastro contra um agente SNMP real (net-snmp Agent) em 127.0.0.1.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'webvision-descoberta-'));
fs.writeFileSync(path.join(pasta, 'test.db'), '', { flag: 'wx' });
process.env.DATABASE_URL = `file:${path.join(pasta, 'test.db').split(path.sep).join('/')}`;
process.env.JWT_SECRET = 'segredo-local-exclusivo-dos-testes-de-descoberta';
process.env.SNMP_DISCOVERY_TIMEOUT_MS = '500';
const cli = require.resolve('prisma/build/index.js');
const migracao = spawnSync(process.execPath, [cli, 'migrate', 'deploy'], { cwd: path.resolve(__dirname, '../..'), env: process.env, encoding: 'utf8' });
if (migracao.status !== 0) { fs.rmSync(pasta, { recursive: true, force: true }); throw new Error(migracao.stderr || migracao.stdout || 'Falha na migration'); }
const snmp = require('net-snmp');
const request = require('supertest');
const app = require('../../backend/app');
const { prisma } = require('../../backend/database/prisma');
const { gerarToken } = require('../../backend/services/auth.service');
const PORTA = 16161; const COMMUNITY = 'comm-teste';
let agente, admin, user;
const api = (metodo, url, token = admin) => request(app)[metodo](`/api${url}`).set('Authorization', `Bearer ${token}`);
function iniciarAgente() {
  return new Promise((resolve, reject) => {
    const a = snmp.createAgent({ port: PORTA, address: '127.0.0.1', disableAuthorization: false }, (err) => err && reject(err));
    a.getAuthorizer().addCommunity(COMMUNITY);
    const mib = a.getMib();
    const escalar = (nome, oid, tipo, valor) => { mib.registerProvider({ name: nome, type: snmp.MibProviderType.Scalar, oid, scalarType: tipo, maxAccess: snmp.MaxAccess['read-only'] }); mib.setScalarValue(nome, valor); };
    escalar('sysDescr', '1.3.6.1.2.1.1.1', snmp.ObjectType.OctetString, 'Linux lab 6.1.0');
    escalar('sysUpTime', '1.3.6.1.2.1.1.3', snmp.ObjectType.TimeTicks, 12345);
    escalar('sysName', '1.3.6.1.2.1.1.5', snmp.ObjectType.OctetString, 'host-lab');
    setTimeout(() => resolve(a), 100);
  });
}
test.before(async () => {
  agente = await iniciarAgente();
  const a = await prisma.usuario.create({ data: { nome: 'Admin', email: 'admin@example.invalid', senhaHash: 'x', papel: 'ADMIN' } });
  const u = await prisma.usuario.create({ data: { nome: 'User', email: 'user@example.invalid', senhaHash: 'x', papel: 'USER' } });
  admin = gerarToken(a); user = gerarToken(u);
});
test.after(async () => { agente?.close(); await prisma.$disconnect(); fs.rmSync(pasta, { recursive: true, force: true }); });
test('rotas de descoberta exigem ADMIN', async () => {
  assert.equal((await request(app).post('/api/descoberta/executar').send({})).status, 401);
  assert.equal((await api('post', '/descoberta/executar', user).send({ cidr: '127.0.0.1/32', community: COMMUNITY })).status, 403);
  assert.equal((await api('post', '/agentes/script', user).send({ so: 'windows', servidor: '1.2.3.4' })).status, 403);
});
test('descobre apenas o host que responde com a community correta', async () => {
  const ok = await api('post', '/descoberta/executar').send({ cidr: '127.0.0.1/32', community: COMMUNITY, porta: PORTA });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.data.verificados, 1);
  assert.equal(ok.body.data.encontrados.length, 1);
  assert.deepEqual({ ip: ok.body.data.encontrados[0].ip, nome: ok.body.data.encontrados[0].nome, sistema: ok.body.data.encontrados[0].sistema, cadastrado: ok.body.data.encontrados[0].cadastrado },
    { ip: '127.0.0.1', nome: 'host-lab', sistema: 'Linux', cadastrado: false });
});

test('community incorreta retorna zero equipamentos', async () => {
  const errada = await api('post', '/descoberta/executar').send({ cidr: '127.0.0.1/32', community: 'outra', porta: PORTA });
  assert.equal(errada.status, 200);
  assert.equal(errada.body.data.encontrados.length, 0);
});
test('cadastra o host descoberto com SNMP ativo sem expor a community', async () => {
  const r = await api('post', '/descoberta/cadastrar').send({ community: COMMUNITY, porta: PORTA, dispositivos: [{ ip: '127.0.0.1', nome: 'host-lab', sistema: 'Linux' }] });
  assert.equal(r.status, 201);
  assert.equal(r.body.data.criados.length, 1);
  assert.equal(r.body.data.criados[0].snmpAtivo, true);
  assert.ok(!JSON.stringify(r.body).includes(COMMUNITY));
  const bruto = await prisma.dispositivo.findFirst({ where: { ip: '127.0.0.1' } });
  assert.equal(bruto.snmpCommunity, COMMUNITY);
  const de_novo = await api('post', '/descoberta/cadastrar').send({ community: COMMUNITY, porta: PORTA, dispositivos: [{ ip: '127.0.0.1', nome: 'host-lab' }] });
  assert.equal(de_novo.body.data.ignorados.length, 1);
  const novamente = await api('post', '/descoberta/executar').send({ cidr: '127.0.0.1/32', community: COMMUNITY, porta: PORTA });
  assert.equal(novamente.body.data.encontrados[0].cadastrado, true);
});
test('gerenciamento: desabilitar e remover pelo CRUD existente', async () => {
  const d = await prisma.dispositivo.findFirst({ where: { ip: '127.0.0.1' } });
  const p = await api('patch', `/dispositivos/${d.id}`).send({ snmpAtivo: false });
  assert.equal(p.body.data.snmpAtivo, false);
  assert.equal((await api('delete', `/dispositivos/${d.id}`)).status, 204);
});
test('POST /agentes/script devolve script personalizado sem cache', async () => {
  const r = await api('post', '/agentes/script').send({ so: 'ubuntu-debian', servidor: '192.168.1.10' });
  assert.equal(r.status, 200);
  assert.equal(r.headers['cache-control'], 'no-store');
  assert.ok(r.body.data.conteudo.includes(r.body.data.community));
});

test('sistema sem script retorna HTTP 400', async () => {
  assert.equal((await api('post', '/agentes/script').send({ so: 'macos', servidor: '192.168.1.10' })).status, 400);
});
