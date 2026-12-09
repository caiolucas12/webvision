'use strict';

// Servidor_Express: valida o ambiente, confere o banco, inicia a escuta e trata o encerramento.
require('dotenv').config();

const PORTA_PADRAO = 3000;

function resolvePort(env = process.env) {
  const porta = Number.parseInt(env.PORT, 10);
  return Number.isInteger(porta) && porta >= 0 && porta <= 65535 ? porta : PORTA_PADRAO;
}

async function main() {
  // Validação antes de carregar o Prisma_Client e o app, que dependem de DATABASE_URL.
  if (!process.env.DATABASE_URL || process.env.DATABASE_URL.trim() === '') {
    console.error('Variável de ambiente DATABASE_URL ausente. Defina-a no arquivo .env (veja .env.example).');
    process.exit(1);
  }

  const PORT = resolvePort(process.env);
  const { prisma } = require('./database/prisma');

  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (err) {
    console.error('Não foi possível conectar ao banco de dados:', err);
    await prisma.$disconnect().catch(() => {});
    process.exit(1);
  }

  const app = require('./app');
  const server = app.listen(PORT);

  server.on('error', async (err) => {
    if (err && err.code === 'EADDRINUSE') {
      console.error(`A porta ${PORT} já está em uso. Libere a porta ou defina outra em PORT.`);
    } else {
      console.error('Erro ao iniciar o servidor:', err);
    }
    await prisma.$disconnect().catch(() => {});
    process.exit(1);
  });

  server.on('listening', () => {
    require('./services/snmp.coletor').iniciar();
    console.log(`http://localhost:${server.address().port}/api`);
  });

  let encerrando = false;
  const encerrar = (sinal) => {
    if (encerrando) return;
    encerrando = true;
    console.log(`${sinal} recebido. Encerrando o servidor...`);
    require('./services/snmp.coletor').parar();
    server.close(async (err) => {
      if (err) console.error('Erro ao fechar o servidor:', err);
      try {
        await prisma.$disconnect();
      } catch (e) {
        console.error('Erro ao desconectar o banco:', e);
      }
      process.exit(0);
    });
    if (typeof server.closeIdleConnections === 'function') server.closeIdleConnections();
  };

  process.on('SIGINT', () => encerrar('SIGINT'));
  process.on('SIGTERM', () => encerrar('SIGTERM'));
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Falha ao iniciar o servidor:', err);
    process.exit(1);
  });
}

module.exports = { resolvePort };
