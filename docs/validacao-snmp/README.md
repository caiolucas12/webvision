# WebVision — validação do SNMP para a apresentação

Em 09/12/2026, executamos a suíte em Windows com Node.js 26.14.0, SQLite temporário e um agente SNMPv2c local em 127.0.0.1:16161. O teste de descoberta troca pacotes UDP com esse agente. O teste unitário das métricas usa respostas simuladas. O teste posterior no painel está registrado abaixo.

| Base testada com os ajustes de teste | Passaram | Falharam | Ignorados |
|---|---:|---:|---:|
| main · 54f19a5 | 76 | 0 | 0 |
| feat/containerizacao · 88cc63a | 76 | 0 | 0 |

A referência remota para Docker é `feat/containerizacao`. As duas bases diferem apenas no README e no modelo de ambiente. Na primeira tentativa, o Prisma falhou ao iniciar os bancos temporários no Windows. Os testes agora criam os arquivos vazios antes das migrações. Dois cenários negativos que já tinham verificações dentro de outros testes passaram a aparecer individualmente no relatório.

## Quatro casos para apresentar

| Caso | Ação e condição | Resultado esperado e observado em ambas as bases |
|---|---|---|
| S1 · Descobrir equipamento | Como ADMIN, consultar o IP do agente local com a community correta | HTTP 200, um endereço verificado e um equipamento encontrado, identificado como host-lab, Linux |
| S2 · Cadastrar equipamento | Cadastrar o equipamento descoberto com a porta e a community do laboratório | HTTP 201, um dispositivo com SNMP ativo e registro no SQLite. A resposta omite a community. Repetir o cadastro ignora o duplicado |
| E1 · Community incorreta | Repetir S1 com outra community | HTTP 200 e zero equipamentos encontrados. A API conclui a busca e o agente rejeita a credencial |
| E2 · Sistema sem script | Como ADMIN, pedir um script para macOS | HTTP 400. A API rejeita o sistema sem modelo disponível |

Nesta revisão, a suíte passou em 77 de 77 testes, incluindo a regressão do endereço Windows com /32. Os quatro cenários estão em `tests/integration/descoberta.integration.test.js`. Também passaram as verificações de autenticação (401 e 403) e o teste de cálculo de tráfego entre duas amostras. Os relatórios TAP completos acompanham este documento.

## Repetir os testes

Na raiz da revisão que contém os ajustes, com Node e npm instalados:

```powershell
npm ci
npm run db:generate
node --test tests/integration/descoberta.integration.test.js
npm test
```

Em um ambiente Windows com caracteres especiais no caminho temporário, aponte TEMP e TMP para uma pasta de testes gravável antes da execução.

## Demonstração no Windows em 10/12/2026

O WebVision reúne inventário de dispositivos, alertas, relatórios e monitoramento SNMPv2c. O Nginx serve a interface e encaminha as requisições ao backend Express. O coletor consulta os equipamentos e grava leituras no SQLite via Prisma. No teste presencial, o Windows monitorado apareceu online com CPU de 17,88% e RAM de 78,09%. Esses números correspondem a uma leitura.

### Preparação antes da aula

No PowerShell, abra a cópia usada no teste. Atualize a revisão uma vez, antes da apresentação, para incluir a correção de contraste. Esses comandos pressupõem o mesmo arquivo .env e o mesmo volume já usados no teste.

```powershell
cd "$env:USERPROFILE\Downloads\webvision"
$env:Path = "$env:LOCALAPPDATA\Programs\DockerDesktop\resources\bin;$env:Path"
git fetch origin
git switch melhoria/agentes-snmp-apresentacao
docker compose up -d --build
docker compose ps
```

### Na hora

Abra o Docker Desktop e aguarde o motor iniciar. Se o sistema já estiver em pé, abra http://localhost:8080/dispositivos.html. Se reiniciou o computador, na pasta do projeto rode:

```powershell
docker compose up -d
docker compose ps
Start-Process 'http://localhost:8080/dispositivos.html'
```

Se o terminal novo não reconhecer docker, repita a linha de Path da preparação. O volume conserva o banco e o cadastro. Rodar o seed novamente pode substituir leituras de demonstração. Se o serviço SNMP ou a regra de firewall tiverem sido desativados após o ensaio, reative-os antes de testar.

1. Faça login, filtre pelo nome do PC e mostre o IP, o status online, a CPU e a RAM. Guarde dois prints com horário, separados por pelo menos um intervalo de coleta (30 segundos por padrão).
2. Para demonstrar a descoberta, confira o IPv4 atual do Windows com `ipconfig`. Na mesma rede do ensaio, consulte o endereço do PC com /32. Se o IP mudar no local, atualize a origem permitida no agente Windows e o endereço monitorado antes de apresentar.
3. Mostre um caso de erro usando a community incorreta apenas para a consulta de descoberta. A lista deve ficar vazia. Com a correta, o equipamento já cadastrado deve reaparecer. Preserve a credencial fora do projetor e dos prints.
4. Para mostrar o tratamento de erros e os casos de sucesso sem depender da rede da sala, use a tabela de testes e os relatórios TAP deste diretório.

### Contribuições para apresentar

O [PR #3 de Guilherme](https://github.com/caiolucas12/webvision/pull/3) integrou a API REST de dispositivos e leituras, alertas, configurações, relatórios e indicadores, com testes e exemplos HTTP. Os PRs #4 e #5 de Gabriel integraram o coletor SNMP e a descoberta. Esta revisão trata da legibilidade dos comandos, da configuração do agente Windows e da reprodução dos testes. A configuração Docker está em feat/containerizacao. A main atual retirou os arquivos de containerização no PR #6.