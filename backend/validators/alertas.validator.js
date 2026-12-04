'use strict';
const { z } = require('zod');
const { params } = require('./dispositivos.validator');
const severidade = z.enum(['critical', 'warning', 'info']);
const base = z.object({ severidade, titulo: z.string().trim().min(1).max(200), descricao: z.string().trim().min(1).max(2000), ativo: z.boolean().optional(), dispositivoId: z.number().int().positive().max(2147483647).nullable().optional() }).strict();
const query = z.object({ severidade: severidade.optional(), ativo: z.enum(['true','false']).transform(v => v === 'true').optional() }).strict();
module.exports = { params, query, criar: base, atualizar: base.partial().refine(v => Object.keys(v).length > 0) };
