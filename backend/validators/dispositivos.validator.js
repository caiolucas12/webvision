'use strict';
const { z } = require('zod');
const { isIP } = require('node:net');
const texto = z.string().trim().min(1).max(200);
const percentual = z.number().min(0).max(100);
const id = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().max(2147483647));
const params = z.object({ id });
const base = z.object({
  nome: texto, ip: z.string().trim().refine(v => isIP(v) !== 0), tipo: texto,
  sistema: texto, cpu: percentual.nullable().optional(), ram: percentual.nullable().optional(),
  status: z.enum(['online', 'offline']).optional(), icone: texto.optional(),
  tipoIcone: texto.optional(), tipo_icone: texto.optional(),
}).strict();
const criar = base;
const atualizar = base.partial().refine(v => Object.keys(v).length > 0);
const leitura = z.object({ cpu: percentual, ram: percentual, latenciaMs: z.number().min(0),
  uptimePercent: percentual, coletadoEm: z.string().datetime({offset:true}).transform(v => new Date(v)).optional() }).strict();
module.exports = { params, criar, atualizar, leitura };
