'use strict';
const { z } = require('zod');
const { isIPv4 } = require('node:net');
const community = z.string().min(1).max(128).regex(/^[\x21-\x7E]+$/);
const porta = z.number().int().min(1).max(65535).default(161);
const versao = z.literal('2c').default('2c'); // versao suportada pelo coletor atual
const ipv4 = z.string().trim().refine(isIPv4);
const executar = z.object({
  cidr: z.string().trim().regex(/^\d{1,3}(\.\d{1,3}){3}(\/\d{1,2})?$/), community, porta, versao,
}).strict();
const cadastrar = z.object({
  community, porta, versao,
  dispositivos: z.array(z.object({
    ip: ipv4, nome: z.string().trim().min(1).max(200), tipo: z.string().trim().min(1).max(200).optional(),
    sistema: z.string().trim().min(1).max(200).optional(),
  }).strict()).min(1).max(256),
}).strict();
const script = z.object({
  so: z.enum(['ubuntu-debian', 'windows']),
  servidor: z.string().trim().regex(/^\d{1,3}(\.\d{1,3}){3}(\/\d{1,2})?$/).refine(v => isIPv4(v.split('/')[0])),
  community: z.string().regex(/^[A-Za-z0-9_.-]{1,64}$/).optional(),
  porta: z.number().int().min(1).max(65535).default(161),
  versao,
}).strict().refine(v => v.so !== 'windows' || isIPv4(v.servidor), {
  path: ['servidor'], message: 'Para Windows, informe um IPv4 sem prefixo CIDR.',
});
module.exports = { executar, cadastrar, script };
