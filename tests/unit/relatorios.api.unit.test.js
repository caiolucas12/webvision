'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { janela, media, resumir, series } = require('../../backend/services/relatorios.service');
const { validate, asyncHandler } = require('../../backend/middlewares/validate.middleware');
const agora = new Date('2026-12-04T12:00:00Z');
const l = (id, cpu, hora) => ({ dispositivoId:id, cpu, ram:40, latenciaMs:12, uptimePercent:99, coletadoEm:new Date(`2026-12-04T${hora}:00:00Z`) });
test('períodos representam as quatro janelas aceitas', () => {
  for (const [p,h] of Object.entries({'24h':24,'7d':168,'30d':720,'90d':2160})) {
    const j = janela(p, agora); assert.equal(j.lte, agora); assert.equal(agora-j.gte,h*3600000);
  }
});
test('média vazia não inventa valores', () => { assert.equal(media([]), null); assert.equal(media([1,2,4]),2.33); });
test('relatório agrega apenas as leituras de cada dispositivo', () => {
  const rs = resumir([{id:1,nome:'A'},{id:2,nome:'B'}],[l(1,20,'10'),l(1,60,'11')],[{dispositivoId:1}]);
  assert.deepEqual(rs[0],{id:1,dispositivo:'A',cpuMedia:40,cpuPico:60,ramMedia:40,uptime:99,latenciaMedia:12,alertas:1});
  assert.equal(rs[1].cpuMedia,null); assert.equal(rs[1].alertas,0);
});
test('séries são ordenadas e agrupam leituras por hora', () => {
  const s = series([l(1,60,'11'),l(1,20,'10'),l(2,40,'10')],'24h');
  assert.deepEqual(s.cpu,[30,60]); assert.equal(s.timestamps.length,2); assert.deepEqual(s.latencia,[12,12]);
});
test('série vazia não fabrica pontos', () => assert.deepEqual(series([],'7d'),{timestamps:[],cpu:[],ram:[],latencia:[],uptime:[]}));
test('validate encaminha erro sem chamar o controller', () => {
  const err = new Error('inválido'); let recebido;
  validate({body:{parse(){throw err;}}})({body:{}},{},e=>{recebido=e;}); assert.equal(recebido,err);
});
test('validate substitui entrada pelo resultado do schema', () => {
  const req = {params:{id:'42'}}; let chamadas=0;
  validate({params:{parse:v=>({id:Number(v.id)})}})(req,{},e=>{assert.equal(e,undefined); chamadas++;});
  assert.deepEqual(req.params,{id:42}); assert.equal(chamadas,1);
});
test('asyncHandler encaminha rejeição ao middleware de erro', async () => {
  const err=new Error('falha'); let recebido;
  await asyncHandler(async()=>{throw err;})({}, {},e=>{recebido=e;}); assert.equal(recebido,err);
});
