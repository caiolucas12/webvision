'use strict';

/**
 * Seed de demonstração do WebVision.
 *
 * Lê db.json (sem alterá-lo) e grava Usuario, Dispositivo, Alerta,
 * ConfiguracaoSistema e Leitura por upsert/recriação, de forma repetível.
 * Senhas vêm somente das variáveis SEED_* e são gravadas apenas como hash.
 *
 * Requirements 8, 9, 10 e 11 do spec backend-infraestrutura-banco.
 */

const fs = require('node:fs');
const path = require('node:path');

require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const { PrismaClient } = require('@prisma/client');
const { hashSenha } = require('./seed/hashSenha');
const { gerarLeituras } = require('./seed/gerarLeituras');

const VARIAVEIS_OBRIGATORIAS = [
  'SEED_ADMIN_EMAIL',
  'SEED_ADMIN_PASSWORD',
  'SEED_USER_EMAIL',
  'SEED_USER_PASSWORD',
];

const QUANTIDADE_LEITURAS = 24;
const ID_ADMIN = 1;
const ID_USER = 2;

const prisma = new PrismaClient();

/** Garante que as variáveis do seed existem antes de qualquer acesso ao banco. */
function validarAmbiente(env) {
  for (const nome of VARIAVEIS_OBRIGATORIAS) {
    if (!env[nome] || String(env[nome]).trim() === '') {
      throw new Error(`Variável de ambiente ausente: ${nome}`);
    }
  }
}

/** Remove hashes bcrypt e senhas do ambiente de qualquer mensagem de log. */
function omitirSegredos(texto) {
  let saida = String(texto).replace(/\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}/g, '[hash omitido]');
  for (const nome of ['SEED_ADMIN_PASSWORD', 'SEED_USER_PASSWORD']) {
    const senha = process.env[nome];
    if (senha) saida = saida.split(senha).join('[senha omitida]');
  }
  return saida;
}

function lerDbJson() {
  const caminho = path.resolve(__dirname, '..', 'db.json');
  return JSON.parse(fs.readFileSync(caminho, 'utf8'));
}

/** Converte "99.9%" (ou número) em número. */
function percentual(valor, nome) {
  const numero = typeof valor === 'number' ? valor : Number.parseFloat(String(valor).replace('%', ''));
  if (!Number.isFinite(numero)) {
    throw new Error(`Valor percentual inválido em db.json (${nome}): ${valor}`);
  }
  return numero;
}

/** Converte "Hoje, HH:MM" / "Ontem, HH:MM" em Date relativa a `agora` (horário local). */
function horarioParaData(horario, agora) {
  const m = /^(Hoje|Ontem),\s*(\d{1,2}):(\d{2})$/.exec(String(horario).trim());
  if (!m) throw new Error(`Formato de horário inválido em db.json: ${horario}`);
  const data = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), Number(m[2]), Number(m[3]), 0, 0);
  if (m[1] === 'Ontem') data.setDate(data.getDate() - 1);
  return data;
}

async function gravarUsuarios(env) {
  const usuarios = [
    { id: ID_ADMIN, nome: 'Admin', email: env.SEED_ADMIN_EMAIL, senha: env.SEED_ADMIN_PASSWORD, papel: 'ADMIN' },
    { id: ID_USER, nome: 'Usuário', email: env.SEED_USER_EMAIL, senha: env.SEED_USER_PASSWORD, papel: 'USER' },
  ];
  for (const u of usuarios) {
    const dados = { nome: u.nome, email: u.email, senhaHash: hashSenha(u.senha), papel: u.papel };
    await prisma.usuario.upsert({ where: { id: u.id }, update: dados, create: { id: u.id, ...dados } });
  }
}

async function gravarDispositivos(dispositivos) {
  for (const d of dispositivos) {
    const dados = {
      nome: d.nome,
      ip: d.ip,
      tipo: d.tipo,
      sistema: d.sistema,
      cpu: d.cpu ?? null,
      ram: d.ram ?? null,
      status: d.status,
      icone: d.icone,
      tipoIcone: d.tipo_icone,
    };
    await prisma.dispositivo.upsert({ where: { id: d.id }, update: dados, create: { id: d.id, ...dados } });
  }
}

async function gravarAlertas(alertas, dispositivos, agora) {
  const idPorNome = new Map(dispositivos.map((d) => [d.nome, d.id]));
  for (const a of alertas) {
    const dados = {
      severidade: a.severidade,
      titulo: a.titulo,
      descricao: a.descricao,
      ativo: a.ativo,
      createdAt: horarioParaData(a.horario, agora),
      dispositivoId: idPorNome.get(a.dispositivo) ?? null,
      criadoPorId: a.severidade === 'critical' || a.severidade === 'warning' ? ID_ADMIN : null,
    };
    await prisma.alerta.upsert({ where: { id: a.id }, update: dados, create: { id: a.id, ...dados } });
  }
}

async function gravarConfiguracao(sistema) {
  const dados = {
    nome: sistema.nome,
    intervaloAtualizacao: sistema.intervaloAtualizacao,
    fusoHorario: sistema.fusoHorario,
    tema: sistema.tema,
    subrede: sistema.subrede,
    portaAgente: sistema.portaAgente,
    timeoutConexao: sistema.timeoutConexao,
    alertasEmail: sistema.alertasEmail,
    emailDestino: sistema.emailDestino,
    limiteCPU: sistema.limiteCPU,
    limiteRAM: sistema.limiteRAM,
  };
  await prisma.configuracaoSistema.upsert({ where: { id: 1 }, update: dados, create: { id: 1, ...dados } });
}

/** Recria as leituras de cada dispositivo online (remove as existentes e insere as geradas). */
async function recriarLeituras(dispositivos, relatorios, agora) {
  const relatorioPorNome = new Map(relatorios.map((r) => [r.dispositivo, r]));
  for (const d of dispositivos) {
    if (d.status !== 'online') continue;
    const r = relatorioPorNome.get(d.nome);
    if (!r) throw new Error(`Dispositivo online sem registro em relatorios no db.json: ${d.nome}`);

    const geradas = gerarLeituras({
      cpuMedia: percentual(r.cpuMedia, 'cpuMedia'),
      cpuPico: percentual(r.cpuPico, 'cpuPico'),
      ramMedia: percentual(r.ramMedia, 'ramMedia'),
      uptimeMedio: percentual(r.uptime, 'uptime'),
      quantidade: QUANTIDADE_LEITURAS,
      cpuAtual: d.cpu,
      ramAtual: d.ram,
      seed: `webvision-${d.id}`,
    });

    const dados = geradas.map((l) => ({
      dispositivoId: d.id,
      cpu: l.cpu,
      ram: l.ram,
      latenciaMs: l.latenciaMs,
      uptimePercent: l.uptimePercent,
      coletadoEm: new Date(agora.getTime() - l.offsetMinutos * 60 * 1000),
    }));

    await prisma.$transaction([
      prisma.leitura.deleteMany({ where: { dispositivoId: d.id } }),
      prisma.leitura.createMany({ data: dados }),
    ]);
  }
}

async function main() {
  validarAmbiente(process.env);
  const db = lerDbJson();
  const agora = new Date();

  await gravarUsuarios(process.env);
  await gravarDispositivos(db.dispositivos);
  await gravarAlertas(db.alertas, db.dispositivos, agora);
  await gravarConfiguracao(db.sistema);
  await recriarLeituras(db.dispositivos, db.relatorios, agora);

  const contagens = {
    Usuario: await prisma.usuario.count(),
    Dispositivo: await prisma.dispositivo.count(),
    Alerta: await prisma.alerta.count(),
    Leitura: await prisma.leitura.count(),
    ConfiguracaoSistema: await prisma.configuracaoSistema.count(),
  };
  console.log('Seed concluído. Registros por entidade:');
  for (const [entidade, total] of Object.entries(contagens)) {
    console.log(`  ${entidade}: ${total}`);
  }
}

main()
  .catch((erro) => {
    console.error(`Erro no seed: ${omitirSegredos(erro && erro.message ? erro.message : String(erro))}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
