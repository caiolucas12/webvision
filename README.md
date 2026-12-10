# WebVision

Sistema de gestão e monitoramento web com suporte a controle de dispositivos, alertas do sistema e geração de relatórios. Projeto 1.1 — Desenvolvimento Web (IFPB).

## Equipe

- Caio Lucas — 20251380034 — https://github.com/caiolucas12 — https://www.linkedin.com/in/caio-pinto/
- Guilherme Matias — 20251380012 — https://github.com/Guilherme-Matiass — https://www.linkedin.com/in/guilherm-matias
- Gabriel Neres — 20251380035 — https://github.com/GabrielNeres44 — https://www.linkedin.com/in/gabriel-ner

## Stack

- HTML5 semântico + CSS3 (design system próprio em `style.css`, tema escuro).
- JavaScript ES Modules (`import` / `export`), sem framework.
- API REST simulada com **json-server** sobre o `db.json`.

## Como executar

O projeto usa ES Modules, então **precisa ser servido por HTTP** (abrir o arquivo
direto via `file://` quebra os `import`). São necessários dois processos:

### 1. API REST (json-server) — porta 3000

```bash
npm install        # primeira vez
npm run api
```

Recursos expostos:

- `GET/POST                 http://localhost:3000/dispositivos`
- `GET/PATCH/PUT/DELETE     http://localhost:3000/dispositivos/:id`
- `GET/POST                 http://localhost:3000/alertas`
- `GET/PATCH/DELETE         http://localhost:3000/alertas/:id`
- `GET                      http://localhost:3000/relatorios`
- `GET/PATCH/PUT            http://localhost:3000/sistema`
- `GET                      http://localhost:3000/usuario`
- `GET                      http://localhost:3000/kpis`

### 2. Servidor estático do front-end — porta 5500

Em outro terminal:

```bash
npm run web        # usa http-server na porta 5500
```

Depois acesse `http://localhost:5500/login.html` (ou use a extensão
*Live Server* do VS Code apontando para a mesma pasta).

> O arquivo `request.http` (extensão REST Client) contém exemplos prontos de
> todas as requisições GET/POST/PATCH/PUT/DELETE.

## Estrutura de código

```
.
├── index.html            # Dashboard
├── dispositivos.html     # CRUD de dispositivos
├── alertas.html          # Alertas (toggle/exclusão)
├── relatorios.html       # Relatórios + exportar (print)
├── configuracoes.html    # Configurações do sistema (form + PUT)
├── login.html            # Autenticação (modo demonstração)
├── style.css             # Design system e estilos
├── db.json               # Base de dados do json-server
└── js/
    ├── config.js         # URL base da API e nomes dos recursos
    ├── api.js            # Camada Fetch: GET/POST/PUT/PATCH/DELETE + erros
    ├── dom.js            # Criação manual de DOM (createElement/appendChild)
    ├── ui.js             # Toasts, modais de confirmação e de formulário
    ├── layout.js         # Usuário na sidebar + logout
    └── pages/
        ├── dashboard.js
        ├── dispositivos.js
        ├── alertas.js
        ├── relatorios.js
        ├── configuracoes.js
        └── login.js
```

## Funcionalidades

- [x] Interface completa (dashboard, dispositivos, alertas, relatórios, configurações, login).
- [x] Consumo da API via `fetch` com todos os verbos HTTP e tratamento de erros.
- [x] CRUD de dispositivos (adicionar, editar, remover) e de alertas (resolver/reativar, remover).
- [x] Filtros e busca com tratamento de eventos (`input`, `change`, `click`, `submit` com `preventDefault`).
- [x] Manipulação do DOM 100% manual (sem `innerHTML`).
- [x] Modularização com ES Modules.

## Monitoramento por SNMP
O back-end consulta os equipamentos por SNMP v2c (biblioteca `net-snmp`), sem agente. A cada
`SNMP_POLL_INTERVAL_MS` os dispositivos com `snmpAtivo=true` sao consultados e a leitura e gravada.

| Metrica | OID |
|---|---|
| CPU (%) | `hrProcessorLoad` 1.3.6.1.2.1.25.3.3.1.2 (media dos nucleos) |
| RAM (%) | `hrStorageTable` 1.3.6.1.2.1.25.2.3.1, linha `hrStorageRam` |
| Trafego in/out (bps) | `ifHCInOctets` / `ifHCOutOctets` (31.1.1.1.6 / .10), sem loopback; calculado entre duas coletas |
| Latencia | tempo da consulta a `sysUpTime` 1.3.6.1.2.1.1.3.0 |
| VMs | linhas da subarvore em `oidVms` (ex.: ESXi `1.3.6.1.4.1.6876.2.1.1.2`, VMWARE-VMINFO-MIB) |

Configure um dispositivo (ADMIN) com `PATCH /api/dispositivos/:id`:
`{ "snmpAtivo": true, "snmpCommunity": "public", "snmpPorta": 161, "oidVms": "1.3.6.1.4.1.6876.2.1.1.2" }`
e teste na hora com `POST /api/dispositivos/:id/snmp/coletar`. A community nunca e devolvida pela API.
No equipamento, habilite o agente SNMP (ex.: `snmpd` no Linux) e libere UDP/161 para o servidor.
Requisito: o equipamento precisa expor HOST-RESOURCES-MIB (CPU/RAM); sem isso a coleta falha.

### Agentes SNMP e descoberta automática

Os hosts monitorados precisam apenas do agente SNMP (nada do WebVision é instalado neles).

1. Em **Agentes SNMP**, escolha o sistema (Ubuntu/Debian ou Windows), o IP do servidor WebVision e, opcionalmente, a community e o IP ou sub-rede do equipamento a monitorar. O servidor gera o script já configurado (community única por host, consultas permitidas somente do IP informado) e o navegador o baixa. A community não trafega em URL.
2. Execute o script no host (`sudo bash webvision-snmp-ubuntu-debian.sh` ou `powershell -ExecutionPolicy Bypass -File .\webvision-snmp-windows.ps1`).
3. Clique em **Ir para a descoberta com estes dados** para preencher automaticamente a community, a porta e o endereço do host, quando informado. Também é possível preencher esses dados manualmente em **Descoberta SNMP** (ex.: `192.168.1.0/24`, até /22). A varredura é unicast (um GET SNMP por IP), sem broadcast. O servidor precisa ter rota até a sub-rede.
4. Marque os equipamentos e clique em **Monitorar selecionados**: o cadastro é feito com SNMP ativo e a coleta de CPU, RAM e tráfego começa em seguida. A mesma página permite habilitar, desabilitar e remover.

Modelos genéricos (sem credenciais) ficam em `scripts/snmp/` e podem ser usados diretamente, informando `--community` e `--server` na linha de comando. A entrega pelo Nginx existe apenas na branch `feat/containerizacao`. Limitações: somente SNMPv2c; o script do Fedora ainda não existe; o SNMP do Windows só escuta na porta 161.

API (ADMIN): `POST /api/descoberta/executar`, `POST /api/descoberta/cadastrar`, `POST /api/agentes/script`.