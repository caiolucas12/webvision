# WebVision

Sistema de gestão e monitoramento web com suporte a controle de dispositivos, alertas do sistema e geração de relatórios. Projeto 1.2 — Desenvolvimento Web (IFPB).

## Equipe

- Caio Lucas — 20251380034 — https://github.com/caiolucas12 — https://www.linkedin.com/in/caio-pinto/
- Guilherme Matias — 20251380012 — https://github.com/Guilherme-Matiass — https://www.linkedin.com/in/guilherm-matias
- Gabriel Neres — 20251380035 — https://github.com/GabrielNeres44 — https://www.linkedin.com/in/gabriel-ner

## Stack

- Front-end: HTML5, CSS3 e JavaScript ES Modules, sem framework.
- Back-end: Node.js e Express.js, com rotas, controllers, services, middlewares e validações.
- Persistência: Prisma ORM e SQLite, com migrations em `prisma/migrations/`.
- Autenticação: JWT e bcryptjs.
- Coleta: SNMP v2c com `net-snmp`, executada pelo próprio processo do back-end.
- Testes: Node.js Test Runner, Supertest e fast-check.

## Como executar localmente

O front-end utiliza ES Modules e precisa ser servido por HTTP. Para executar a aplicação sem Docker, são necessários Node.js e npm.

### 1. Instalar dependências e configurar ambiente

```bash
npm ci
cp .env.example .env
```

No Windows PowerShell, a cópia pode ser feita com `Copy-Item .env.example .env`. Edite `.env`, principalmente `JWT_SECRET`, `SEED_ADMIN_PASSWORD` e `SEED_USER_PASSWORD`. Não versione esse arquivo.

### 2. Preparar o banco de dados

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

Execute o seed na inicialização do banco. Ele utiliza `db.json` como origem dos dados demonstrativos e recria as leituras de demonstração dos dispositivos online.

### 3. Iniciar o back-end

```bash
npm start
```

O Express ficará disponível em `http://localhost:3000/api`. A rota pública `GET /api/health` verifica a conexão com o banco.

### 4. Iniciar o front-end

Em outro terminal:

```bash
npm run web
```

Acesse `http://localhost:5500/login.html`. Na porta 5500, `js/config.js` aponta diretamente para `http://localhost:3000/api`.

O arquivo `request.http` contém exemplos de requisições para testar a API com a extensão REST Client.

## Estrutura de código

```text
.
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── database/
│   ├── middlewares/
│   ├── routes/
│   ├── services/
│   └── validators/
├── prisma/
│   ├── migrations/
│   ├── seed.js
│   └── schema.prisma
├── js/
│   ├── config.js
│   ├── api.js
│   ├── dom.js
│   ├── ui.js
│   ├── layout.js
│   └── pages/
├── index.html
├── dispositivos.html
├── alertas.html
├── relatorios.html
├── configuracoes.html
├── login.html
├── cadastro.html
├── db.json
├── package.json
└── request.http
```

## Funcionalidades

- [x] Interface de dashboard, dispositivos, alertas, relatórios, configurações, login e cadastro.
- [x] API REST Express com rotas, controllers, services e middlewares.
- [x] Persistência SQLite com Prisma e migrations.
- [x] Autenticação JWT e hash de senhas com bcryptjs.
- [x] Validação de entradas e tratamento padronizado de erros.
- [x] CRUD de dispositivos e alertas.
- [x] Histórico de leituras e dados para relatórios/KPIs.
- [x] Coleta SNMP v2c e gravação das leituras no SQLite.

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

## Containerização com Docker Compose

A branch possui dois serviços de aplicação:

- **frontend**: Nginx serve os arquivos HTML/CSS/JavaScript e encaminha `/api/*` para o back-end.
- **backend**: Node.js executa Express, Prisma e o coletor SNMP periódico no mesmo processo. O SQLite fica em um volume Docker persistente.

O coletor SNMP **não é um terceiro container nesta implementação**: `backend/server.js` inicia `backend/services/snmp.coletor.js` quando o servidor começa a escutar. Separá-lo em outro container exigiria alterar a arquitetura e garantir que o back-end e o worker não executem coletas duplicadas.

### Pré-requisitos

- Docker Engine com Docker Compose v2 (ou Docker Desktop no Windows).
- Acesso à rede dos equipamentos monitorados, para que o container do back-end consiga enviar consultas SNMP.

### Primeira execução

No PowerShell, na raiz do repositório:

```powershell
Copy-Item .env.example .env
```

Edite `.env` e substitua, no mínimo, `JWT_SECRET`, `SEED_ADMIN_PASSWORD` e `SEED_USER_PASSWORD` por valores próprios. Não versione o arquivo `.env`.

Construa as imagens e inicie os serviços:

```powershell
docker compose up --build -d
```

Acesse:

- Front-end: http://localhost:8080/login.html
- Saúde da API: http://localhost:3000/api/health

As migrations são aplicadas automaticamente antes da inicialização do back-end. Para carregar os usuários e os dados demonstrativos na primeira execução, rode uma única vez:

```powershell
docker compose exec backend npx prisma db seed
```

O seed lê `db.json` e recria as leituras demonstrativas dos dispositivos online. Evite executá-lo novamente depois de começar a acumular leituras reais, pois ele substitui as leituras seed desses dispositivos.

### Comandos úteis

```powershell
# Estado dos serviços
docker compose ps

# Acompanhar os logs
docker compose logs -f

# Logs somente do back-end (inclui o coletor SNMP)
docker compose logs -f backend

# Parar os serviços sem apagar o banco
docker compose down

# Reconstruir as imagens após alterações no código
docker compose up --build -d
```

O banco é mantido no volume `webvision_data`, montado em `/data` no back-end. `docker compose down` preserva esse volume. **Não use `docker compose down -v`**, a menos que queira apagar também o banco persistido.

### Como o SNMP funciona em Docker

O back-end consulta cada dispositivo por IP usando SNMP v2c, com `net-snmp`, enviando tráfego UDP para `snmpPorta` (161 por padrão). O código atual faz consultas unicast; não implementa descoberta por broadcast nem recebimento de traps SNMP.

Por isso, a configuração padrão de rede bridge do Compose deve ser testada primeiro. Não é necessário publicar UDP 161 ou UDP 162 no host para as consultas de saída do coletor. O equipamento monitorado precisa estar roteável a partir do container, ter o agente SNMP habilitado e permitir consultas UDP na porta configurada. Verifique também firewall e community SNMP.

A coleta periódica é controlada por `SNMP_POLL_INTERVAL_MS` (30.000 ms por padrão). Defina `SNMP_POLL_INTERVAL_MS=0` no `.env` para desativá-la. `SNMP_TIMEOUT_MS` controla o timeout de cada consulta.

A coleta manual pode ser testada pelo endpoint autenticado de administrador `POST /api/dispositivos/:id/snmp/coletar`. Configure previamente o dispositivo com `snmpAtivo=true`, community e porta SNMP.

O healthcheck da API verifica o banco de dados. Para validar SNMP, execute a coleta manual em um equipamento autorizado e confirme que a leitura foi gravada no histórico do dispositivo.

Em caso de timeout, confira se o agente permite o IP de origem que recebe do backend. Com NAT, esse IP pode ser o do host Docker. Se o agente estiver no próprio host, use um endereço alcançável pelo contêiner, pois `127.0.0.1` aponta para o próprio contêiner.

**Mantenha uma única réplica do serviço backend.** O coletor periódico é iniciado pelo próprio servidor e mantém contadores em memória; executar duas réplicas do back-end faria ambas consultarem os mesmos dispositivos e duplicaria as leituras.

Se o host conseguir consultar um equipamento, mas o container não, investigue primeiro o roteamento da rede Docker e o firewall do equipamento/host. Não habilite `network_mode: host` ou `privileged` sem demonstrar que a rede bridge é insuficiente.

### Desenvolvimento sem Docker

O fluxo local existente continua disponível:

1. `npm ci`
2. Copie `.env.example` para `.env` e ajuste as credenciais.
3. Execute `npm run db:generate`, `npm run db:migrate` e `npm run db:seed` quando estiver inicializando o banco.
4. Em um terminal, execute `npm start`.
5. Em outro terminal, execute `npm run web` e acesse http://localhost:5500/login.html.

Quando o front-end estiver na porta 5500, `js/config.js` acessa diretamente `http://localhost:3000/api`. Nas demais origens, utiliza `/api`, que é encaminhado pelo Nginx no ambiente Docker.
