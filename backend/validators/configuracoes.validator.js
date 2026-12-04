'use strict';
const { z } = require('zod');
const { isIP } = require('node:net');
const texto = z.string().trim().min(1).max(200);
function cidr(v) {
  const partes = v.split('/');
  if (partes.length !== 2 || !/^\d{1,3}$/.test(partes[1])) return false;
  const tipo = isIP(partes[0]);
  return tipo !== 0 && Number(partes[1]) <= (tipo === 4 ? 32 : 128);
}
const base = z.object({ nome: texto, intervaloAtualizacao: texto, fusoHorario: texto, tema: texto,
  subrede: texto.refine(cidr), portaAgente: z.number().int().min(1).max(65535),
  timeoutConexao: z.number().int().positive().max(2147483647), alertasEmail: z.boolean(),
  emailDestino: z.union([z.string().trim().email(), z.literal('')]),
  limiteCPU: z.number().int().min(0).max(100), limiteRAM: z.number().int().min(0).max(100),
}).strict();
module.exports = { completa: base, parcial: base.partial().refine(v => Object.keys(v).length > 0) };
