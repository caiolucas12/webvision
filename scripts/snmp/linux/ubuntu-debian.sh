#!/usr/bin/env bash
# WebVision - prepara um host Ubuntu/Debian para ser monitorado por SNMP.
#
# Uso:
#   sudo ./ubuntu-debian.sh --community <COMMUNITY> --server <IP_DO_WEBVISION> [--port 161] [--version 2c]
#
# Tambem aceita variaveis de ambiente: WV_COMMUNITY, WV_SERVER, WV_PORT, WV_VERSION.
# O script nao instala nada do WebVision: apenas o agente SNMP (snmpd).

set -euo pipefail

COMMUNITY="${WV_COMMUNITY:-}"
SERVER="${WV_SERVER:-}"
PORT="${WV_PORT:-161}"
VERSION="${WV_VERSION:-2c}"

log()  { printf '[webvision] %s\n' "$*"; }
fail() { printf '[webvision] ERRO: %s\n' "$*" >&2; exit 1; }

usage() {
  sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//'
  exit "${1:-0}"
}

while [ $# -gt 0 ]; do
  case "$1" in
    --community) COMMUNITY="${2:-}"; shift 2 ;;
    --server)    SERVER="${2:-}";    shift 2 ;;
    --port)      PORT="${2:-}";      shift 2 ;;
    --version)   VERSION="${2:-}";   shift 2 ;;
    -h|--help)   usage 0 ;;
    *) printf 'Argumento desconhecido: %s\n' "$1" >&2; usage 1 ;;
  esac
done

# --- Validacao das entradas (evita injecao nos arquivos de configuracao) -------------------------
[ "$(id -u)" -eq 0 ] || fail "execute como root (use sudo)."
[ -n "$COMMUNITY" ] || fail "informe --community."
[ -n "$SERVER" ]    || fail "informe --server (IP ou rede CIDR do servidor WebVision)."
[[ "$COMMUNITY" =~ ^[A-Za-z0-9_.-]{1,64}$ ]] || fail "community invalida: use apenas letras, numeros, '.', '_' e '-' (ate 64)."
[[ "$SERVER" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}(/[0-9]{1,2})?$ ]] || fail "--server deve ser um IPv4 (ou CIDR IPv4), ex.: 192.168.1.10."
[[ "$PORT" =~ ^[0-9]{1,5}$ ]] && [ "$PORT" -ge 1 ] && [ "$PORT" -le 65535 ] || fail "porta invalida."
[ "$VERSION" = "2c" ] || fail "versao SNMP '$VERSION' nao suportada pelo coletor atual (use 2c)."

# --- Identificacao do sistema operacional --------------------------------------------------------
[ -r /etc/os-release ] || fail "nao foi possivel identificar o sistema operacional."
# shellcheck disable=SC1091
. /etc/os-release
case "${ID:-} ${ID_LIKE:-}" in
  *ubuntu*|*debian*) log "Sistema detectado: ${PRETTY_NAME:-$ID}" ;;
  *) fail "sistema '${PRETTY_NAME:-desconhecido}' nao e Ubuntu/Debian. Use o script do seu sistema." ;;
esac

# --- Instalacao do agente ------------------------------------------------------------------------
if ! command -v snmpd >/dev/null 2>&1; then
  log "Instalando snmpd..."
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq snmpd snmp >/dev/null
else
  log "snmpd ja instalado."
fi
command -v snmpget >/dev/null 2>&1 || { export DEBIAN_FRONTEND=noninteractive; apt-get install -y -qq snmp >/dev/null; }

# --- Configuracao --------------------------------------------------------------------------------
CONF=/etc/snmp/snmpd.conf
if [ -f "$CONF" ] && ! grep -q 'Gerenciado pelo WebVision' "$CONF"; then
  BACKUP="$CONF.webvision.$(date +%Y%m%d%H%M%S).bak"
  cp -p "$CONF" "$BACKUP"
  log "Backup da configuracao anterior: $BACKUP"
fi

# A community so e aceita a partir do servidor informado (rocommunity <community> <origem>).
cat > "$CONF" <<EOF
# Gerenciado pelo WebVision - alteracoes manuais serao sobrescritas ao reexecutar o script.
agentAddress udp:${PORT}
view all included .1
rocommunity ${COMMUNITY} ${SERVER} -V all
sysLocation WebVision
sysContact admin@localhost
dontLogTCPWrappersConnects yes
EOF
chmod 640 "$CONF"

# --- Firewall (quando houver) --------------------------------------------------------------------
if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q '^Status: active'; then
  ufw allow from "$SERVER" to any port "$PORT" proto udp comment 'WebVision SNMP' >/dev/null
  log "ufw: liberado UDP ${PORT} somente para ${SERVER}."
elif command -v firewall-cmd >/dev/null 2>&1 && firewall-cmd --state >/dev/null 2>&1; then
  firewall-cmd --permanent --add-rich-rule="rule family=ipv4 source address=${SERVER} port port=${PORT} protocol=udp accept" >/dev/null
  firewall-cmd --reload >/dev/null
  log "firewalld: liberado UDP ${PORT} somente para ${SERVER}."
else
  log "Nenhum firewall ativo detectado (ufw/firewalld). Se houver outro, libere UDP ${PORT} para ${SERVER}."
fi

# --- Reinicio e verificacao ----------------------------------------------------------------------
systemctl enable snmpd >/dev/null 2>&1 || true
systemctl restart snmpd
sleep 1
systemctl is-active --quiet snmpd || fail "snmpd nao iniciou. Veja: journalctl -u snmpd -n 50"

if ss -ulnH 2>/dev/null | awk '{print $4}' | grep -Eq "[:.]${PORT}\$"; then
  log "snmpd escutando em UDP ${PORT}."
else
  fail "nada escutando em UDP ${PORT}."
fi

# Teste local usando a community. A regra de origem restringe ao servidor, entao o teste local
# so funciona se o servidor for este proprio host; por isso uma falha aqui e apenas um aviso.
if snmpget -v2c -c "$COMMUNITY" -t 2 -r 1 "127.0.0.1:${PORT}" 1.3.6.1.2.1.1.3.0 >/dev/null 2>&1; then
  log "Consulta SNMP local OK."
else
  log "AVISO: consulta local nao respondeu (esperado, pois so ${SERVER} pode consultar). Teste a partir do servidor WebVision."
fi

log "Concluido. Host pronto para ser descoberto pelo WebVision (SNMP v${VERSION}, porta ${PORT})."
