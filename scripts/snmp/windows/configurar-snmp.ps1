<#
.SYNOPSIS
  WebVision - prepara um host Windows para ser monitorado por SNMP.
.DESCRIPTION
  Instala o servico SNMP (se necessario), define a community somente leitura, permite
  consultas apenas do servidor WebVision, libera UDP 161 no firewall e reinicia o servico.
  Execute em um PowerShell como Administrador.
.EXAMPLE
  .\configurar-snmp.ps1 -Community minha-community -Servidor 192.168.1.10
#>
[CmdletBinding()]
param(
  [string]$Community = $env:WV_COMMUNITY,
  [string]$Servidor  = $env:WV_SERVER,
  [int]$Porta = $(if ($env:WV_PORT) { [int]$env:WV_PORT } else { 161 })
)

$ErrorActionPreference = 'Stop'
function Log($m) { Write-Host "[webvision] $m" }
function Falha($m) { Write-Error "[webvision] ERRO: $m"; exit 1 }

# --- Validacao ---------------------------------------------------------------------------------
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) { Falha 'execute como Administrador.' }
if (-not $Community) { Falha 'informe -Community.' }
if (-not $Servidor)  { Falha 'informe -Servidor (IP do servidor WebVision).' }
if ($Community -notmatch '^[A-Za-z0-9_.-]{1,64}$') { Falha "community invalida: use apenas letras, numeros, '.', '_' e '-'." }
$ip = $null
if (-not [System.Net.IPAddress]::TryParse($Servidor, [ref]$ip) -or $ip.AddressFamily -ne 'InterNetwork') { Falha '-Servidor deve ser um IPv4 valido.' }
if ($Porta -ne 161) { Falha 'o servico SNMP do Windows so escuta na porta UDP 161.' }

# --- Identificacao do sistema ------------------------------------------------------------------
$os = Get-CimInstance Win32_OperatingSystem
Log "Sistema detectado: $($os.Caption)"
$windowsServer = $os.ProductType -ne 1

# --- Instalacao do servico SNMP ----------------------------------------------------------------
if (-not (Get-Service -Name SNMP -ErrorAction SilentlyContinue)) {
  Log 'Instalando o servico SNMP...'
  if ($windowsServer) {
    Install-WindowsFeature -Name SNMP-Service -IncludeManagementTools | Out-Null
  } else {
    Add-WindowsCapability -Online -Name 'SNMP.Client~~~~0.0.1.0' | Out-Null
  }
  if (-not (Get-Service -Name SNMP -ErrorAction SilentlyContinue)) { Falha 'nao foi possivel instalar o servico SNMP.' }
} else {
  Log 'Servico SNMP ja instalado.'
}

# --- Configuracao (registro) -------------------------------------------------------------------
$base = 'HKLM:\SYSTEM\CurrentControlSet\Services\SNMP\Parameters'
$comm = "$base\ValidCommunities"
$mgr  = "$base\PermittedManagers"
foreach ($k in @($comm, $mgr)) { if (-not (Test-Path $k)) { New-Item -Path $k -Force | Out-Null } }

# Substitui as communities existentes pela informada (4 = somente leitura).
(Get-Item $comm).Property | ForEach-Object { Remove-ItemProperty -Path $comm -Name $_ -ErrorAction SilentlyContinue }
New-ItemProperty -Path $comm -Name $Community -PropertyType DWord -Value 4 -Force | Out-Null

# Somente o servidor WebVision pode consultar.
(Get-Item $mgr).Property | ForEach-Object { Remove-ItemProperty -Path $mgr -Name $_ -ErrorAction SilentlyContinue }
New-ItemProperty -Path $mgr -Name '1' -PropertyType String -Value $Servidor -Force | Out-Null

# --- Firewall ----------------------------------------------------------------------------------
$regra = 'WebVision SNMP'
Get-NetFirewallRule -DisplayName $regra -ErrorAction SilentlyContinue | Remove-NetFirewallRule
New-NetFirewallRule -DisplayName $regra -Direction Inbound -Protocol UDP -LocalPort $Porta `
  -RemoteAddress $Servidor -Action Allow | Out-Null
Log "Firewall: UDP $Porta liberado somente para $Servidor."

# --- Reinicio e verificacao --------------------------------------------------------------------
Set-Service -Name SNMP -StartupType Automatic
Restart-Service -Name SNMP -Force
Start-Sleep -Seconds 2
if ((Get-Service -Name SNMP).Status -ne 'Running') { Falha 'o servico SNMP nao iniciou.' }
if (-not (Get-NetUDPEndpoint -LocalPort $Porta -ErrorAction SilentlyContinue)) { Log "AVISO: nenhuma escuta em UDP $Porta detectada ainda." }

Log "Concluido. Host pronto para ser descoberto pelo WebVision (SNMP v2c, porta $Porta)."
