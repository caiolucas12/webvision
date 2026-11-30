'use strict';
// Testes de exemplo da configuração do projeto (package.json, .env.example, .gitignore, Prisma).
// Validates: Requirements 1.1, 1.4, 1.11, 2.1, 2.4, 2.5, 6.3
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..', '..');
const ler = (arquivo) => fs.readFileSync(path.join(RAIZ, arquivo), 'utf8');

test('package.json declara as dependências de execução (1.1)', () => {
  const pkg = JSON.parse(ler('package.json'));
  for (const dep of ['express', '@prisma/client', 'cors', 'dotenv', 'zod', 'bcryptjs', 'jsonwebtoken']) {
    assert.ok(pkg.dependencies?.[dep], `dependência ausente: ${dep}`);
  }
});

test('package.json declara prisma e json-server em devDependencies (1.2, 1.3)', () => {
  const pkg = JSON.parse(ler('package.json'));
  assert.ok(pkg.devDependencies?.prisma, 'prisma ausente');
  assert.equal(pkg.devDependencies['json-server'], '0.17.4');
  const maior = (v) => String(v).replace(/^[^\d]*/, '').split('.')[0];
  assert.equal(maior(pkg.devDependencies.prisma), '6');
  assert.equal(maior(pkg.dependencies['@prisma/client']), '6');
});

test('package.json define os scripts exigidos (1.4)', () => {
  const pkg = JSON.parse(ler('package.json'));
  for (const script of ['start', 'dev', 'api', 'web', 'db:generate', 'db:migrate', 'db:seed', 'db:reset']) {
    assert.equal(typeof pkg.scripts?.[script], 'string', `script ausente: ${script}`);
  }
  assert.ok(pkg.prisma?.seed, 'chave prisma.seed ausente');
});

test('package.json não declara "type": "module" (1.11)', () => {
  const pkg = JSON.parse(ler('package.json'));
  assert.notEqual(pkg.type, 'module');
  assert.ok(!('type' in pkg) || pkg.type === 'commonjs');
});

test('.env.example declara as variáveis exigidas (2.1)', () => {
  const conteudo = ler('.env.example');
  const nomes = [
    'PORT',
    'DATABASE_URL',
    'CORS_ORIGIN',
    'JWT_SECRET',
    'JWT_EXPIRES_IN',
    'SEED_ADMIN_EMAIL',
    'SEED_ADMIN_PASSWORD',
    'SEED_USER_EMAIL',
    'SEED_USER_PASSWORD',
  ];
  for (const nome of nomes) {
    assert.match(conteudo, new RegExp(`^${nome}=`, 'm'), `variável ausente: ${nome}`);
  }
  assert.match(conteudo, /^PORT=3000\s*$/m);
});

test('.gitignore ignora .env, bancos SQLite e node_modules, sem ignorar migrations (2.4, 2.5)', () => {
  const linhas = ler('.gitignore')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
  assert.ok(linhas.includes('.env'));
  assert.ok(linhas.includes('*.db'));
  assert.ok(linhas.includes('*.db-journal'));
  assert.ok(linhas.includes('node_modules/') || linhas.includes('node_modules'));
  assert.ok(!linhas.some((l) => l.includes('migrations')), 'prisma/migrations não pode ser ignorado');
});

test('Modulo_Prisma fornece a mesma instância em duas importações (6.3)', async (t) => {
  const { prisma: primeira } = require('../../backend/database/prisma');
  delete require.cache[require.resolve('../../backend/database/prisma')];
  const { prisma: segunda } = require('../../backend/database/prisma');
  t.after(async () => {
    await primeira.$disconnect();
  });
  assert.ok(primeira);
  assert.equal(primeira, segunda);
});
