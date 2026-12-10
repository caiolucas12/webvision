'use strict';
// Feature: backend-infraestrutura-banco, tarefa 3.9
// Teste de integração do banco: migrations, seed (idempotência, restauração,
// falha por variável ausente) e regras de exclusão (Cascade e SetNull).
// Usa um SQLite temporário em os.tmpdir(); prisma/dev.db nunca é tocado.
// **Validates: Requirements 5.6, 5.7, 5.8, 8.10, 11.1, 11.2**
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { PrismaClient } = require('@prisma/client');

const RAIZ = path.resolve(__dirname, '..', '..');
const PRISMA_CLI = require.resolve('prisma/build/index.js', { paths: [RAIZ] });
const SEED = path.join(RAIZ, 'prisma', 'seed.js');

const SEED_ENV = {
  SEED_ADMIN_EMAIL: 'admin.teste@exemplo.com',
  SEED_ADMIN_PASSWORD: 'senha-admin-de-teste',
  SEED_USER_EMAIL: 'usuario.teste@exemplo.com',
  SEED_USER_PASSWORD: 'senha-usuario-de-teste',
};

const ENTIDADES = ['usuario', 'dispositivo', 'alerta', 'leitura', 'configuracaoSistema'];

let pasta;
let modelo; // banco migrado e vazio, copiado para cada cenário
let contador = 0;
const clientes = [];

/** Caminho absoluto no formato aceito pelo SQLite do Prisma (barras normais). */
function urlDoArquivo(arquivo) {
  return `file:${arquivo.split(path.sep).join('/')}`;
}

function executar(comando, args, env) {
  return spawnSync(comando, args, {
    cwd: RAIZ,
    env: { ...process.env, ...env },
    encoding: 'utf8',
    windowsHide: true,
  });
}

/** Copia o banco migrado para um arquivo novo e devolve { url, prisma }. */
function novoBanco() {
  contador += 1;
  const arquivo = path.join(pasta, `banco-${contador}.db`);
  fs.copyFileSync(modelo, arquivo);
  const url = urlDoArquivo(arquivo);
  const prisma = new PrismaClient({ datasources: { db: { url } } });
  clientes.push(prisma);
  return { url, prisma };
}

function rodarSeed(url, sobrescritas = {}) {
  return executar(process.execPath, [SEED], { DATABASE_URL: url, ...SEED_ENV, ...sobrescritas });
}

async function contagens(prisma) {
  const resultado = {};
  for (const entidade of ENTIDADES) resultado[entidade] = await prisma[entidade].count();
  return resultado;
}

/** Estado comparável entre execuções (omite campos que variam a cada seed). */
async function estado(prisma) {
  const porId = { orderBy: { id: 'asc' } };
  const usuarios = await prisma.usuario.findMany({
    ...porId,
    select: { id: true, nome: true, email: true, papel: true },
  });
  const dispositivos = await prisma.dispositivo.findMany(porId);
  const alertas = await prisma.alerta.findMany({
    ...porId,
    select: { id: true, severidade: true, titulo: true, descricao: true, ativo: true, dispositivoId: true, criadoPorId: true },
  });
  const configuracoes = await prisma.configuracaoSistema.findMany(porId);
  return { usuarios, dispositivos, alertas, configuracoes };
}

test.before(() => {
  pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'webvision-banco-'));
  modelo = path.join(pasta, 'modelo.db');
  fs.writeFileSync(modelo, '', { flag: 'wx' });
  const migracao = executar(
    process.execPath,
    [PRISMA_CLI, 'migrate', 'deploy', '--schema', path.join(RAIZ, 'prisma', 'schema.prisma')],
    { DATABASE_URL: urlDoArquivo(modelo) }
  );
  assert.equal(migracao.status, 0, `prisma migrate deploy falhou:\n${migracao.stdout}\n${migracao.stderr}`);
  assert.ok(fs.existsSync(modelo), 'o banco temporário deveria ter sido criado pela migration');
});

test.after(async () => {
  for (const prisma of clientes) await prisma.$disconnect();
  fs.rmSync(pasta, { recursive: true, force: true });
});

test('seed é idempotente: duas execuções produzem as mesmas contagens', async () => {
  const { url, prisma } = novoBanco();

  const primeira = rodarSeed(url);
  assert.equal(primeira.status, 0, `1ª execução do seed falhou:\n${primeira.stderr}`);
  const apos1 = await contagens(prisma);

  const segunda = rodarSeed(url);
  assert.equal(segunda.status, 0, `2ª execução do seed falhou:\n${segunda.stderr}`);
  const apos2 = await contagens(prisma);

  assert.deepEqual(apos2, apos1);
  assert.equal(apos1.usuario, 2);
  assert.equal(apos1.configuracaoSistema, 1);
  assert.ok(apos1.dispositivo > 0 && apos1.alerta > 0 && apos1.leitura > 0);
});

test('re-seed restaura registros alterados e leituras removidas', async () => {
  const { url, prisma } = novoBanco();
  assert.equal(rodarSeed(url).status, 0);
  const original = await estado(prisma);
  const leiturasOriginais = await prisma.leitura.count();

  await prisma.usuario.update({ where: { id: 2 }, data: { nome: 'Alterado', email: 'alterado@exemplo.com' } });
  await prisma.dispositivo.update({ where: { id: original.dispositivos[0].id }, data: { nome: 'Alterado', status: 'offline', cpu: 1 } });
  await prisma.alerta.update({ where: { id: original.alertas[0].id }, data: { titulo: 'Alterado', ativo: !original.alertas[0].ativo } });
  await prisma.configuracaoSistema.update({ where: { id: 1 }, data: { nome: 'Alterado', limiteCPU: 1 } });
  await prisma.leitura.deleteMany({ where: { id: { lte: 5 } } });
  assert.notDeepEqual(await estado(prisma), original, 'a alteração de teste deveria ter efeito');

  const reseed = rodarSeed(url);
  assert.equal(reseed.status, 0, `re-seed falhou:\n${reseed.stderr}`);

  assert.deepEqual(await estado(prisma), original);
  assert.equal(await prisma.leitura.count(), leiturasOriginais);
});

test('excluir Dispositivo remove suas Leituras (Cascade) e zera Alerta.dispositivoId (SetNull)', async () => {
  const { url, prisma } = novoBanco();
  assert.equal(rodarSeed(url).status, 0);

  const leituraRef = await prisma.leitura.findFirst({ orderBy: { id: 'asc' } });
  const alvo = leituraRef.dispositivoId;
  const alertasDoAlvo = await prisma.alerta.findMany({ where: { dispositivoId: alvo }, select: { id: true } });
  assert.ok(alertasDoAlvo.length > 0, 'o dispositivo escolhido deveria ter alertas no seed');
  const leiturasDoAlvo = await prisma.leitura.count({ where: { dispositivoId: alvo } });
  assert.ok(leiturasDoAlvo > 0);
  const totalLeituras = await prisma.leitura.count();
  const totalAlertas = await prisma.alerta.count();

  await prisma.dispositivo.delete({ where: { id: alvo } });

  assert.equal(await prisma.leitura.count({ where: { dispositivoId: alvo } }), 0);
  assert.equal(await prisma.leitura.count(), totalLeituras - leiturasDoAlvo);
  assert.equal(await prisma.alerta.count(), totalAlertas, 'nenhum alerta deve ser excluído');
  const alertasApos = await prisma.alerta.findMany({ where: { id: { in: alertasDoAlvo.map((a) => a.id) } } });
  assert.equal(alertasApos.length, alertasDoAlvo.length);
  for (const alerta of alertasApos) assert.equal(alerta.dispositivoId, null);
});

test('excluir Usuario preserva seus Alertas e zera Alerta.criadoPorId (SetNull)', async () => {
  const { url, prisma } = novoBanco();
  assert.equal(rodarSeed(url).status, 0);

  const criadosPorAdmin = await prisma.alerta.findMany({ where: { criadoPorId: 1 }, select: { id: true, dispositivoId: true } });
  assert.ok(criadosPorAdmin.length > 0, 'o admin deveria ter alertas criados no seed');
  const totalAlertas = await prisma.alerta.count();

  await prisma.usuario.delete({ where: { id: 1 } });

  assert.equal(await prisma.alerta.count(), totalAlertas, 'nenhum alerta deve ser excluído');
  const apos = await prisma.alerta.findMany({ where: { id: { in: criadosPorAdmin.map((a) => a.id) } } });
  assert.equal(apos.length, criadosPorAdmin.length);
  for (const alerta of apos) assert.equal(alerta.criadoPorId, null);
  for (const original of criadosPorAdmin) {
    assert.equal(apos.find((a) => a.id === original.id).dispositivoId, original.dispositivoId);
  }
});

// O seed carrega o .env local com dotenv, que não sobrescreve variáveis já
// definidas no ambiente (inclusive vazias). O seed trata valor vazio como ausente.
for (const variavel of Object.keys(SEED_ENV)) {
  test(`seed falha citando ${variavel} ausente e não altera banco vazio`, async () => {
    const { url, prisma } = novoBanco();

    const resultado = rodarSeed(url, { [variavel]: '' });

    assert.notEqual(resultado.status, 0);
    assert.ok(resultado.stderr.includes(variavel), `stderr deveria citar ${variavel}:\n${resultado.stderr}`);
    assert.ok(!resultado.stderr.includes(SEED_ENV.SEED_ADMIN_PASSWORD));
    assert.ok(!resultado.stderr.includes(SEED_ENV.SEED_USER_PASSWORD));
    assert.deepEqual(await contagens(prisma), { usuario: 0, dispositivo: 0, alerta: 0, leitura: 0, configuracaoSistema: 0 });
  });
}

test('seed com variável ausente não altera um banco já populado', async () => {
  const { url, prisma } = novoBanco();
  assert.equal(rodarSeed(url).status, 0);
  await prisma.dispositivo.update({ where: { id: 1 }, data: { nome: 'Alterado manualmente' } });
  const antes = await estado(prisma);
  const contagensAntes = await contagens(prisma);

  const resultado = rodarSeed(url, { SEED_ADMIN_EMAIL: '' });

  assert.notEqual(resultado.status, 0);
  assert.ok(resultado.stderr.includes('SEED_ADMIN_EMAIL'));
  assert.deepEqual(await estado(prisma), antes);
  assert.deepEqual(await contagens(prisma), contagensAntes);
});
