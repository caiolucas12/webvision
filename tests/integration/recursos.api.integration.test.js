'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'webvision-recursos-'));
fs.writeFileSync(path.join(pasta, 'test.db'), '', { flag: 'wx' });
process.env.DATABASE_URL = `file:${path.join(pasta,'test.db').split(path.sep).join('/')}`;
process.env.JWT_SECRET = 'segredo-local-exclusivo-dos-testes-de-recursos';
const cli = require.resolve('prisma/build/index.js');
const migracao = spawnSync(process.execPath,[cli,'migrate','deploy'],{cwd:path.resolve(__dirname,'../..'),env:process.env,encoding:'utf8'});
if (migracao.status !== 0) { fs.rmSync(pasta,{recursive:true,force:true}); throw new Error(migracao.stderr || migracao.stdout || 'Falha na migration'); }
const request = require('supertest');
const app = require('../../backend/app');
const { prisma } = require('../../backend/database/prisma');
const { gerarToken } = require('../../backend/services/auth.service');
let admin, user, dispositivoId, alertaId;
const bearer = token => `Bearer ${token}`;
const api = (metodo, url, token=admin) => request(app)[metodo](`/api${url}`).set('Authorization',bearer(token));
test.before(async()=>{
  const a = await prisma.usuario.create({data:{nome:'Admin teste',email:'admin@example.invalid',senhaHash:'teste-sem-login',papel:'ADMIN'}});
  const u = await prisma.usuario.create({data:{nome:'User teste',email:'user@example.invalid',senhaHash:'teste-sem-login',papel:'USER'}});
  admin=gerarToken(a); user=gerarToken(u);
  await prisma.configuracaoSistema.create({data:{nome:'Lab',intervaloAtualizacao:'5 segundos',fusoHorario:'UTC',tema:'Escuro',subrede:'192.168.1.0/24',portaAgente:8089,timeoutConexao:5000,alertasEmail:false,emailDestino:'',limiteCPU:80,limiteRAM:85}});
});
test.after(async()=>{await prisma.$disconnect();fs.rmSync(pasta,{recursive:true,force:true});});
const dispositivo = {nome:'PC teste',ip:'192.168.1.99',tipo:'Desktop',sistema:'Linux'};
test('recursos exigem autenticação e USER não pode cadastrar',async()=>{
  assert.equal((await request(app).get('/api/dispositivos')).status,401);
  assert.equal((await api('post','/dispositivos',user).send(dispositivo)).status,403);
});
test('CRUD: valida IP e CPU, calcula ícone e rejeita duplicidade',async()=>{
  assert.equal((await api('post','/dispositivos').send({...dispositivo,ip:'inválido'})).status,400);
  assert.equal((await api('post','/dispositivos').send({...dispositivo,cpu:101})).status,400);
  const r=await api('post','/dispositivos').send(dispositivo); assert.equal(r.status,201); dispositivoId=r.body.data.id; assert.equal(r.body.data.tipoIcone,'desktop');
  assert.equal((await api('post','/dispositivos').send(dispositivo)).status,409);
  assert.equal((await api('get',`/dispositivos/${dispositivoId}`,user)).status,200);
  const p=await api('patch',`/dispositivos/${dispositivoId}`).send({cpu:20}); assert.equal(p.status,200); assert.equal(p.body.data.cpu,20);
});
test('leituras persistem e alimentam relatórios e séries',async()=>{
  const r=await api('post',`/dispositivos/${dispositivoId}/leituras`).send({cpu:40,ram:50,latenciaMs:10,uptimePercent:99}); assert.equal(r.status,201);
  const hist=await api('get',`/dispositivos/${dispositivoId}/leituras`,user); assert.equal(hist.body.data.length,1);
  for(const periodo of ['24h','7d','30d','90d']){
    const rel=await api('get',`/relatorios?periodo=${periodo}`,user); assert.equal(rel.status,200); assert.equal(rel.body.data[0].cpuMedia,40);
    const serie=await api('get',`/relatorios/series?periodo=${periodo}`,user); assert.equal(serie.status,200); assert.deepEqual(serie.body.data.cpu,[40]);
  }
  assert.equal((await api('get','/relatorios?periodo=invalid')).status,400);
  const k=await api('get','/kpis'); assert.equal(k.status,200); assert.equal(k.body.data.uptimeMedio,99);
});
test('alertas: criação, filtro, alteração e autorização',async()=>{
  const r=await api('post','/alertas').send({severidade:'warning',titulo:'Teste',descricao:'Descrição',dispositivoId}); assert.equal(r.status,201); alertaId=r.body.data.id; assert.equal(r.body.data.dispositivo.nome,'PC teste');
  const f=await api('get','/alertas?severidade=warning&ativo=true',user); assert.equal(f.status,200); assert.equal(f.body.data.length,1);
  assert.equal((await api('patch',`/alertas/${alertaId}`,user).send({ativo:false})).status,403);
  assert.equal((await api('patch',`/alertas/${alertaId}`).send({ativo:false})).body.data.ativo,false);
});
test('configurações: persistência, validação, permissões',async()=>{
  assert.equal((await api('get','/sistema',user)).status,200);
  assert.equal((await api('patch','/sistema',user).send({limiteCPU:90})).status,403);
  assert.equal((await api('patch','/sistema').send({portaAgente:70000})).status,400);
  assert.equal((await api('patch','/sistema').send({limiteCPU:90})).status,200);
  assert.equal((await api('get','/sistema')).body.data.limiteCPU,90);
});
test('exclusão retorna 204 e recurso ausente retorna 404',async()=>{
  assert.equal((await api('delete',`/alertas/${alertaId}`)).status,204);
  assert.equal((await api('delete',`/dispositivos/${dispositivoId}`)).status,204);
  assert.equal((await api('get',`/dispositivos/${dispositivoId}`)).status,404);
});
