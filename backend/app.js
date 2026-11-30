'use strict';

// App_Express: configura o Express sem chamar listen (a escuta fica em server.js).
require('dotenv').config();
const express = require('express');
const cors = require('cors');

const { prisma } = require('./database/prisma');
const { buildCorsOptions } = require('./config/cors.config');
const { notFound } = require('./middlewares/notFound.middleware');
const { errorMiddleware } = require('./middlewares/error.middleware');
const authRoutes = require('./routes/auth.routes');
const apiRoutes = require('./routes/index.routes');

const app = express();

app.disable('x-powered-by');

app.use(cors(buildCorsOptions(process.env.CORS_ORIGIN)));
app.use(express.json());

// Rota de saúde pública: verifica a conexão com o banco, sem exigir Authorization.
app.get('/api/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ data: { status: 'ok', database: 'up' } });
  } catch (err) {
    res.status(503).json({
      error: { code: 'DATABASE_UNAVAILABLE', message: 'Banco de dados indisponível.' },
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api', apiRoutes);

app.use(notFound);
app.use(errorMiddleware);

module.exports = app;
