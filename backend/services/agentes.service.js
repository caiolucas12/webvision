'use strict';
// Gera scripts de instalacao do agente SNMP ja personalizados (community, servidor e porta).
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { apiError } = require('../middlewares/validate.middleware');
const PASTA = () => process.env.SCRIPTS_DIR || path.join(__dirname, '..', '..', 'scripts', 'snmp');
const SISTEMAS = Object.freeze({
  'ubuntu-debian': { arquivo: 'linux/ubuntu-debian.sh', nome: 'webvision-snmp-ubuntu-debian.sh', tipo: 'sh' },
  windows: { arquivo: 'windows/configurar-snmp.ps1', nome: 'webvision-snmp-windows.ps1', tipo: 'ps1' },
});
const COMMUNITY_RE = /^[A-Za-z0-9_.-]{1,64}$/;
/** Community aleatoria (24 caracteres base64url), unica por host. */
const gerarCommunity = () => crypto.randomBytes(18).toString('base64url');
function personalizar(tipo, modelo, { community, servidor, porta }) {
  const texto = modelo.replace(/\r\n/g, '\n');
  if (tipo === 'sh') {
    const [shebang, ...resto] = texto.split('\n');
    return [shebang, `export WV_COMMUNITY='${community}' WV_SERVER='${servidor}' WV_PORT='${porta}' WV_VERSION='2c'`, ...resto].join('\n');
  }
  // PowerShell: param() precisa ser o primeiro comando, entao o modelo e executado como scriptblock.
  return `# Gerado pelo WebVision. Contem a community: nao compartilhe este arquivo.\n$modelo = @'\n${texto}\n'@\n& ([scriptblock]::Create($modelo)) -Community '${community}' -Servidor '${servidor}' -Porta ${porta}\n`;
}
function gerarScript({ so, community, servidor, porta = 161 }) {
  const alvo = SISTEMAS[so];
  if (!alvo) throw apiError(400, 'VALIDATION_ERROR', 'Sistema operacional nao suportado.');
  const usada = community ?? gerarCommunity();
  if (!COMMUNITY_RE.test(usada)) throw apiError(400, 'VALIDATION_ERROR', 'Community invalida.');
  let modelo;
  try { modelo = fs.readFileSync(path.join(PASTA(), alvo.arquivo), 'utf8'); }
  catch { throw apiError(404, 'NOT_FOUND', 'Modelo de script indisponivel neste servidor.'); }
  return { community: usada, nomeArquivo: alvo.nome, conteudo: personalizar(alvo.tipo, modelo, { community: usada, servidor, porta }) };
}
module.exports = { gerarScript, gerarCommunity, COMMUNITY_RE, SISTEMAS };
