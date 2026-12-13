# Suíte de performance — E-commerce Performance Lab API

Suíte acadêmica de testes com Grafana k6 para a API de eCommerce do professor:
[tiagotaq/ecommerce_performance_lab_api](https://github.com/tiagotaq/ecommerce_performance_lab_api).
Repositório deste projeto: [bdorea/ecommerce-performance-k6](https://github.com/bdorea/ecommerce-performance-k6).
Os testes preservam o comportamento original da API, inclusive suas injeções
deliberadas de latência e erros HTTP 503. Thresholds reprovados são resultados,
não motivo para alterar a API nem relaxar os SLOs.

## Estrutura

```text
test/k6/
  config/          Variáveis de ambiente e opções dos executores
  fixtures/        Dados de busca para Data Driven Testing
  metrics/         Métricas customizadas e classificação de falhas
  scenarios/       Setup e jornada de compra
  services/        Clientes de autenticação, catálogo, carrinho e pedidos
  utils/           Validação de status e conteúdo
  reports/         Dashboards, métricas brutas, resumos e logs das execuções
  smoke.js         Uma jornada para validar a instalação e os contratos
  closed.js        Carga fechada com ramping-vus e think time
  open.js          Carga aberta com constant-arrival-rate
Dockerfile.api     Imagem da API do professor fixada no commit documentado
docker-compose.yml API e executor k6
EVIDENCIAS.md      Metodologia, resultados observados e rastreabilidade
```

## Requisitos implementados (13)

1. **Ramp-up/ramp-down:** `test/k6/closed.js` usa `closedOptions()` de
   `test/k6/config/options.js`, com estágios configuráveis por `CLOSED_RAMP_UP`,
   `CLOSED_HOLD`, `CLOSED_RAMP_DOWN` e `CLOSED_PEAK_VUS`.
2. **Think time fechado:** `test/k6/scenarios/journey.js` chama `sleep()` entre
   etapas da jornada fechada. `THINK_TIME_SECONDS` configura a pausa; o teste
   aberto não dorme.
3. **Checks de status e conteúdo:** `verifyResponse()` em
   `test/k6/utils/response.js` verifica o status contratado e o formato/
   conteúdo esperado de cada resposta.
4. **Thresholds por endpoint:** `test/k6/config/options.js` define, para cada
   tag de endpoint, `http_req_duration avg<=400` e
   `application_errors rate<=0.01`. Eles são fixos, não configuráveis.
5. **Cadastro único:** `runJourney()` cria e-mail com identificador da execução,
   VU e iteração; a senha de teste vem de `TEST_USER_PASSWORD`.
6. **JWT e IDs reutilizados:** `test/k6/scenarios/journey.js` reutiliza o JWT
   retornado pelo login; usa IDs do cadastro, da listagem de produtos, do
   produto preparado e do pedido criado nas chamadas seguintes.
7. **Ambiente/carga configuráveis:** `BASE_URL`, `ADMIN_EMAIL`,
   `ADMIN_PASSWORD`, `TEST_USER_PASSWORD`, `RUN_ID`, `LOAD_RATE`,
   `LOAD_DURATION`, `LOAD_PRE_ALLOCATED_VUS`, `LOAD_MAX_VUS`, `CLOSED_*`,
   `THINK_TIME_SECONDS` e `SMOKE_THINK_TIME_SECONDS` são tratados em
   `test/k6/config/environment.js` e `options.js`.
8. **Data Driven Testing:** `searchQueries` em
   `test/k6/scenarios/journey.js` consome o JSON externo
   `test/k6/fixtures/search-queries.json`.
9. **Setup:** os três entrypoints exportam `setup()` e chamam
   `prepareTestData()` em `test/k6/scenarios/setup.js`, que autentica o admin e
   cria um produto dedicado com estoque alto para a execução.
10. **Métricas customizadas:** `test/k6/metrics/index.js` define `Trend`,
    `Rate` e `Counter` para duração, requisições, erros de aplicação, erros do
    script, transporte, jornadas e etapas puladas.
11. **Modelo fechado:** `test/k6/closed.js` usa o executor `ramping-vus`.
12. **Modelo aberto:** `test/k6/open.js` usa `constant-arrival-rate`, com taxa,
    duração e VUs pré-alocados/maximizados configuráveis.
13. **Modularização:** `config/`, `metrics/`, `services/`, `scenarios/` e
    `utils/` separam opções, observabilidade, chamadas HTTP, jornadas e
    validação. Os contratos implementados vêm do README, rotas e Swagger da API.

Além dos checks, a métrica nativa `dropped_iterations` tem threshold zero. O k6
separa 5xx da API (`application_errors`), status 0/transporte
(`transport_errors`) e respostas incompatíveis com o contrato ou status
inesperado (`script_errors`).
`script_errors` e `transport_errors` também têm threshold zero, sem serem
misturados à taxa de falhas de aplicação.

## Variáveis de ambiente

| Variável | Padrão | Uso |
|---|---|---|
| `BASE_URL` | `http://localhost:3000` | URL base da API |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | `admin@ecommerce.local` / `123456` | Conta administrativa usada no setup |
| `TEST_USER_PASSWORD` | `PerfTest123!` | Senha dos usuários únicos criados pela carga |
| `RUN_ID` | `run` + timestamp | Prefixo para os e-mails únicos por execução |
| `LOAD_RATE` / `LOAD_DURATION` | `6` / `30s` | Iterações por segundo e duração no modelo aberto |
| `LOAD_PRE_ALLOCATED_VUS` / `LOAD_MAX_VUS` | `20` / `100` | Capacidade inicial e máxima do modelo aberto |
| `CLOSED_PEAK_VUS` | `10` | VUs máximos no ramping-vus |
| `CLOSED_RAMP_UP` / `CLOSED_HOLD` / `CLOSED_RAMP_DOWN` | `15s` / `30s` / `15s` | Duração dos estágios fechados |
| `THINK_TIME_SECONDS` | `0.5` | Pausa entre etapas da jornada fechada |
| `SMOKE_THINK_TIME_SECONDS` | `0.5` | Pausa para manter o smoke abaixo dos perfis de falha |

## Como executar os testes

Há duas opções: executar o k6 localmente pela CLI ou usar Docker Compose. Em
ambas, inicie/prepare a API, rode primeiro o smoke test e depois escolha o
modelo fechado ou aberto. Os comandos abaixo salvam logs, métricas brutas,
resumos e dashboards em `test/k6/reports/`.

### Pré-requisitos e API local

- Node.js 20+ e npm para a execução local da API.
- k6 2.4.0 ou compatível com o dashboard web nativo.
- Para o caminho Docker: Docker Engine e Docker Compose v2.

A instalação do k6 deve vir de uma distribuição oficial; no Windows, baixe o
arquivo `k6-v2.4.0-windows-amd64.zip` da
[release 2.4.0](https://github.com/grafana/k6/releases/tag/v2.4.0), extraia
`k6.exe` para uma pasta no `PATH` e confirme com `k6 version`.

A API do professor usa armazenamento em memória e repovoa seus dados na
inicialização. Seu README informa que ela inicia em `http://localhost:3000`,
com administrador `admin@ecommerce.local` / `123456`, e Swagger em
`/api-docs` (OpenAPI JSON em `/api-docs/openapi.json`). Não é necessário alterar
o repositório da API.

### CLI local — PowerShell

Em um terminal, clone e inicie a API:

```powershell
git clone https://github.com/tiagotaq/ecommerce_performance_lab_api.git ..\ecommerce_performance_lab_api
Set-Location ..\ecommerce_performance_lab_api
npm ci
npm start
```

Em outro terminal, na raiz deste projeto, configure o alvo e execute primeiro
o smoke:

```powershell
$env:BASE_URL = "http://localhost:3000"
$env:ADMIN_EMAIL = "admin@ecommerce.local"
$env:ADMIN_PASSWORD = "123456"
$env:TEST_USER_PASSWORD = "PerfTest123!"
$env:K6_WEB_DASHBOARD = "true"
$env:K6_WEB_DASHBOARD_EXPORT = "test/k6/reports/smoke-dashboard.html"
k6 run --out json=test/k6/reports/smoke-raw.json --summary-export test/k6/reports/smoke-summary.json test/k6/smoke.js 2>&1 | Tee-Object test/k6/reports/smoke.log
```

Depois execute os modelos de carga:

```powershell
$env:K6_WEB_DASHBOARD_EXPORT = "test/k6/reports/closed-dashboard.html"
k6 run --out json=test/k6/reports/closed-raw.json --summary-export test/k6/reports/closed-summary.json test/k6/closed.js 2>&1 | Tee-Object test/k6/reports/closed.log

$env:LOAD_RATE = "6"
$env:LOAD_DURATION = "30s"
$env:LOAD_PRE_ALLOCATED_VUS = "20"
$env:LOAD_MAX_VUS = "100"
$env:K6_WEB_DASHBOARD_EXPORT = "test/k6/reports/open-dashboard.html"
k6 run --out json=test/k6/reports/open-raw.json --summary-export test/k6/reports/open-summary.json test/k6/open.js 2>&1 | Tee-Object test/k6/reports/open.log
```

Um exit code diferente de zero por threshold reprovado é esperado quando a API
ultrapassa os SLOs e não deve ser contornado. A execução ainda gera os arquivos
de evidência configurados. Os caminhos `--out json` e `--summary-export` são
separados por execução para não sobrescrever resultados.

### Docker Compose

O Compose inicia a API fixada no commit `2aa7a155eaf4d2de665940fcfa5a9d8cfc5e3119`
e executa o smoke após o healthcheck:

```powershell
docker compose build api
docker compose up -d api
docker compose run --rm k6
```

Para executar carga fechada ou aberta pelo mesmo container:

```powershell
docker compose run --rm k6 run --out json=/reports/docker-closed-raw.json --summary-export /reports/docker-closed-summary.json /k6/closed.js
docker compose run --rm -e LOAD_RATE=6 -e LOAD_DURATION=30s k6 run --out json=/reports/docker-open-raw.json --summary-export /reports/docker-open-summary.json /k6/open.js
docker compose down
```

O serviço `k6` define `BASE_URL=http://api:3000`, habilita
`K6_WEB_DASHBOARD` e configura a exportação para `test/k6/reports/`. Como o
smoke é curto, o k6 pode não gerar dashboard para essa execução; rode
`/k6/open.js` ou `/k6/closed.js` para obter dados suficientes. Docker Compose
não está instalado no ambiente em que os resultados deste trabalho foram
coletados; portanto, o caminho Compose está configurado, mas não foi executado
nem validado aqui.

## Contratos e evidências

As buscas usam categorias e termos presentes nos dados seedados pela API; o
produto de carrinho é criado pelo `setup()` com estoque próprio alto, cada
iteração registra um usuário e, portanto, recebe seu próprio carrinho. Nenhum
endpoint administrativo de reset, atualização de estoque ou alteração de
status é usado nos testes.

Consulte [EVIDENCIAS.md](./EVIDENCIAS.md) para a metodologia, resultados reais,
limitações do ambiente e matriz de rastreabilidade. Artefatos de execução ficam
em `test/k6/reports/`.
