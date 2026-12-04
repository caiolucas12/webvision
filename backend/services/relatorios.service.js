'use strict';
const HORA = 3600000;
const horas = Object.freeze({ '24h': 24, '7d': 168, '30d': 720, '90d': 2160 });
function janela(periodo, agora = new Date()) {
  return { gte: new Date(agora.getTime() - horas[periodo] * HORA), lte: agora };
}
function arredondar(n) { return Math.round(n * 100) / 100; }
function media(valores) { return valores.length ? arredondar(valores.reduce((s, v) => s + v, 0) / valores.length) : null; }
function resumir(dispositivos, leituras, alertas) {
  const porDispositivo = new Map();
  for (const l of leituras) {
    if (!porDispositivo.has(l.dispositivoId)) porDispositivo.set(l.dispositivoId, []);
    porDispositivo.get(l.dispositivoId).push(l);
  }
  const contagem = new Map();
  for (const a of alertas) contagem.set(a.dispositivoId, (contagem.get(a.dispositivoId) || 0) + 1);
  return dispositivos.map(d => {
    const ls = porDispositivo.get(d.id) || [];
    return { id: d.id, dispositivo: d.nome, cpuMedia: media(ls.map(l => l.cpu)),
      cpuPico: ls.reduce((max, l) => max === null ? l.cpu : Math.max(max, l.cpu), null),
      ramMedia: media(ls.map(l => l.ram)), uptime: media(ls.map(l => l.uptimePercent)),
      latenciaMedia: media(ls.map(l => l.latenciaMs)), alertas: contagem.get(d.id) || 0 };
  });
}
function series(leituras, periodo) {
  const tamanho = periodo === '24h' ? HORA : periodo === '7d' ? 6 * HORA : 24 * HORA;
  const grupos = new Map();
  for (const l of leituras) {
    const inicio = Math.floor(new Date(l.coletadoEm).getTime() / tamanho) * tamanho;
    if (!grupos.has(inicio)) grupos.set(inicio, []);
    grupos.get(inicio).push(l);
  }
  const resultado = { timestamps: [], cpu: [], ram: [], latencia: [], uptime: [] };
  for (const [inicio, ls] of [...grupos.entries()].sort((a,b) => a[0]-b[0])) {
    resultado.timestamps.push(new Date(inicio).toISOString());
    for (const [chave, campo] of [['cpu','cpu'], ['ram','ram'], ['latencia','latenciaMs'], ['uptime','uptimePercent']]) resultado[chave].push(media(ls.map(l => l[campo])));
  }
  return resultado;
}
module.exports = { horas, janela, media, resumir, series };
