// Módulo_Prisma: instância única do Prisma_Client compartilhada por todo o back-end.
// Uso: const { prisma } = require('../database/prisma');
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');

const prisma = global.__prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== 'production') global.__prisma = prisma;

module.exports = { prisma };
