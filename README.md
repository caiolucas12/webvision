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
