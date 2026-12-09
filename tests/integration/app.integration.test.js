'use strict';
// Feature: backend-infraestrutura-banco, tarefa 4.10
// Teste de integração do App_Express via supertest (sem abrir porta):
// /api/health (200 e 503), rota inexistente, JSON malformado, CORS e X-Powered-By.
// Usa um SQLite temporário em os.tmpdir(); prisma/dev.db nunca é tocado.
// **Validates: Requirements 3.6, 3.7, 12.7, 13.1, 13.2, 13.3, 14.1, 14.2**
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const RAIZ = path.resolve(__dirname, '..', '..');
const PRISMA_CLI = require.resolve('prisma/build/index.js', { paths: [RAIZ] });

const ORIGEM_PERMITIDA = 'http://localhost:5500';
const ORIGEM_NAO_LISTADA = 'http://origem-nao-listada.exemplo.com';

// O ambiente precisa estar definido ANTES de importar o app (e, com ele, o Prisma).
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'webvision-app-'));
const arquivoBanco = path.join(pasta, 'app-test.db');
fs.writeFileSync(arquivoBanco, '', { flag: 'wx' });
const url = `file:${arquivoBanco.split(path.sep).join('/')}`;
process.env.DATABASE_URL = url;
process.env.CORS_ORIGIN = 'http://localhost:5500,http://127.0.0.1:5500';

const migracao = spawnSync(process.execPath, [PRISMA_CLI, 'migrate', 'deploy'], {
  cwd: RAIZ,
  env: { ...process.env, DATABASE_URL: url },
  encoding: 'utf8',
  windowsHide: true,
});
if (migracao.status !== 0) {
  fs.rmSync(pasta, { recursive: true, force: true });
  throw new Error(`prisma migrate deploy falhou:\n${migracao.stdout}\n${migracao.stderr}`);
}

const request = require('supertest');
const app = require('../../backend/app');
const { prisma } = require('../../backend/database/prisma');

test.after(async () => {
  await prisma.$disconnect();
  fs.rmSync(pasta, { recursive: true, force: true });
});

test('GET /api/health responde 200 com banco disponível', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { data: { status: 'ok', database: 'up' } });
});

test('GET /api/health responde 503 DATABASE_UNAVAILABLE quando o banco falha', async () => {
  // O cliente Prisma é um Proxy: $queryRaw não é propriedade própria, então
  // t.mock.method não se aplica. Substitui-se e restaura-se por atribuição.
  const original = prisma.$queryRaw;
  prisma.$queryRaw = async () => {
    throw new Error('banco indisponível (simulado)');
  };
  try {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 503);
    assert.equal(res.body.error.code, 'DATABASE_UNAVAILABLE');
    assert.equal(typeof res.body.error.message, 'string');
    assert.equal(res.body.data, undefined);
  } finally {
    prisma.$queryRaw = original;
  }
  assert.equal(prisma.$queryRaw, original, 'prisma.$queryRaw deve ser restaurado');

  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200, 'o health deve voltar a responder 200 após a restauração');
});

test('rota inexistente responde 404 NOT_FOUND', async () => {
  const res = await request(app).get('/api/rota-que-nao-existe');
  assert.equal(res.status, 404);
  assert.equal(res.body.error.code, 'NOT_FOUND');
  assert.equal(typeof res.body.error.message, 'string');
});

test('JSON malformado responde 400 INVALID_JSON', async () => {
  const res = await request(app)
    .post('/api/auth/login')
    .set('Content-Type', 'application/json')
    .send('{"email": "a@b.com", ');
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'INVALID_JSON');
  assert.equal(typeof res.body.error.message, 'string');
});

test('preflight OPTIONS com origem permitida responde 204 com cabeçalhos CORS', async () => {
  const res = await request(app)
    .options('/api/dispositivos')
    .set('Origin', ORIGEM_PERMITIDA)
    .set('Access-Control-Request-Method', 'POST')
    .set('Access-Control-Request-Headers', 'Content-Type, Authorization');
  assert.equal(res.status, 204);
  assert.equal(res.headers['access-control-allow-origin'], ORIGEM_PERMITIDA);
  const metodos = res.headers['access-control-allow-methods'].split(',').map((m) => m.trim());
  for (const metodo of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
    assert.ok(metodos.includes(metodo), `método ${metodo} deve estar permitido`);
  }
  const cabecalhos = res.headers['access-control-allow-headers'].toLowerCase();
  assert.ok(cabecalhos.includes('content-type'));
  assert.ok(cabecalhos.includes('authorization'));
});

test('origem não listada não recebe Access-Control-Allow-Origin', async () => {
  const res = await request(app).get('/api/health').set('Origin', ORIGEM_NAO_LISTADA);
  assert.equal(res.headers['access-control-allow-origin'], undefined);

  const preflight = await request(app)
    .options('/api/dispositivos')
    .set('Origin', ORIGEM_NAO_LISTADA)
    .set('Access-Control-Request-Method', 'GET');
  assert.equal(preflight.headers['access-control-allow-origin'], undefined);
});

test('respostas não expõem o cabeçalho X-Powered-By', async () => {
  const ok = await request(app).get('/api/health');
  assert.equal(ok.headers['x-powered-by'], undefined);
  const naoEncontrada = await request(app).get('/api/rota-que-nao-existe');
  assert.equal(naoEncontrada.headers['x-powered-by'], undefined);
});
