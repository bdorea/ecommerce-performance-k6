# Evidências da suíte k6

Projeto publicado em [github.com/bdorea/ecommerce-performance-k6](https://github.com/bdorea/ecommerce-performance-k6).

## Escopo e método

API avaliada: [ecommerce_performance_lab_api](https://github.com/tiagotaq/ecommerce_performance_lab_api),
checkout no commit `2aa7a155eaf4d2de665940fcfa5a9d8cfc5e3119`. O README da API
documenta Node.js, armazenamento em memória, inicialização em
`http://localhost:3000`, usuário demonstrativo e Swagger em `/api-docs`. O
OpenAPI 3.0.3 foi consultado na instância local em
`/api-docs/openapi.json`; as rotas usadas foram `POST /auth/register`,
`POST /auth/login`, `GET /auth/me`, `GET /products`, `GET /products/{id}`,
`GET /search/products`, `GET /cart`, `POST /cart/items`, `POST /orders`,
`GET /orders` e `GET /orders/{id}`. Os corpos e status esperados foram
conferidos com `src/app.js` e com o documento Swagger servido pela API.

O caminho de cada jornada é:

1. `setup()` autentica o administrador e cria um produto dedicado, com estoque
   de 1.000.000 unidades.
2. Cada iteração cadastra um usuário com e-mail derivado do run, VU e número da
   iteração; autentica esse usuário e reutiliza seu JWT.
3. Consulta o perfil, lista produtos, usa um ID retornado para consultar o
   produto, executa uma busca sorteada da fixture, consulta o carrinho vazio,
   adiciona uma unidade do produto dedicado e cria/lista/consulta o pedido.

Um usuário por iteração mantém carrinhos isolados. O produto de teste tem
estoque próprio e cada pedido consome apenas uma unidade; a carga observada
ficou muito abaixo do estoque criado. A API e seus perfis de falha não foram
alterados.

O modelo fechado usa `ramping-vus`, think time configurável (0,5 s por pausa
nas etapas de navegação/carrinho) e estágios padrão de 15 s de ramp-up, 30 s
em 10 VUs e 15 s de ramp-down. O modelo aberto usa
`constant-arrival-rate`: 6 iterações/s durante 30 s, 20 VUs pré-alocados e até
100 VUs. O smoke executa uma jornada e usa pausas para evitar ativar
acidentalmente os perfis de falha antes da carga.

## Ambiente observado

- Data: 13/12/2026.
- Sistema: Windows.
- Node.js `v24.15.0`, npm `11.12.1`, Grafana k6 `v2.4.0`.
- API: processo local `npm start`, porta 3000, seed em memória.
- Docker/Docker Compose não estão instalados neste ambiente; a configuração
  Docker foi criada, mas não executada.
- O hardware (CPU/RAM) não foi coletado; por isso não é usado para explicar os
  resultados.

`npm ci` instalou as dependências sem alterar os manifestos da API. O `npm test`
foi executado duas vezes; em ambas, 20 testes passaram e o teste de pedido
falhou: esperava `201`, mas recebeu `503` temporário em `POST /orders`. A
segunda saída foi salva em
[api-contract-tests.log](test/k6/reports/api-contract-tests.log). A rota aplica
o perfil de erro antes de criar o pedido. Isso é compatível com a falha injetada
no código da API e foi preservado, não corrigido. O `npm ci` também reportou
avisos de auditoria de dependências; nenhuma dependência da API foi atualizada.

## SLOs e falhas deliberadas

Os thresholds implementados são fixos: duração média por tag de endpoint
`<= 400 ms`; taxa de respostas 5xx da aplicação `<= 1%`; zero erros de script,
zero falhas de transporte e zero iterações descartadas. Os indicadores de
aplicação contam respostas HTTP `>= 500`; status 0 é transporte; resposta
4xx/status inesperado ou corpo incompatível é erro do script. Esses contadores
não misturam as categorias.

O modelo de falhas observado em `src/utils/performance.js` explica as
violações sem mascará-las:

- `GET /products`: atraso passa a 200 ms acima de 30 req/s e a 800 ms acima de
  60 req/s.
- `GET /search/products`: atraso passa de 50 ms a 2.000 ms quando a taxa global
  excede 60 req/s.
- `GET /orders`: acima de 30 req/s, a API pode responder 503; a probabilidade
  aumenta conforme a taxa.
- `POST /orders`: acima de 10 req/s, a API injeta falha temporária com alta
  probabilidade.

## Resultados reais

| Endpoint | SLO | Carga aberta 1 | Carga aberta 2 (confirmação) | Resultado |
|---|---:|---:|---:|---|
| `GET /products` — média | <= 400 ms | 493,67 ms; p95 818,17 ms | 477,21 ms; p95 817,30 ms | Reprovado nas duas execuções |
| `GET /products` — 5xx | <= 1% | 0/181 (0%) | 0/181 (0%) | Aprovado |
| `GET /search/products` — média | <= 400 ms | 677,43 ms; p95 2.017,46 ms | 600,70 ms; p95 2.016,79 ms | Reprovado nas duas execuções |
| `GET /search/products` — 5xx | <= 1% | 0/181 (0%) | 0/181 (0%) | Aprovado |
| `POST /orders` — média | <= 400 ms | 59,00 ms | 59,07 ms | Aprovado |
| `POST /orders` — 5xx | <= 1% | 172/181 (95,03%) | 167/181 (92,27%) | Reprovado nas duas execuções |
| `GET /orders` — média | <= 400 ms | 59,14 ms | 57,98 ms | Aprovado |
| `GET /orders` — 5xx | <= 1% | 36/181 (19,89%) | 27/181 (14,92%) | Reprovado nas duas execuções |

Cada carga aberta completou 181 jornadas. A primeira gerou 1.821 requests
(56,36 req/s no agregado) e a confirmação 1.826 requests (57,88 req/s). Embora
a taxa média agregada tenha ficado abaixo de 60 req/s, a janela móvel da API
ultrapassou esse valor durante os picos: as duas execuções registraram
respostas de 2,03 s em busca e p95 de aproximadamente 2,02 s. Por isso, a
média de `GET /search/products` não é uma estimativa do comportamento em baixa
carga; é o efeito medido do perfil de latência da API.

No modelo fechado, foram concluídas 191 jornadas e 1.937 requests (32,07
req/s), com ramp-up/ramp-down observados e zero iterações descartadas.
`POST /orders` teve 166/191 respostas 5xx (86,91%) e `GET /orders` teve 17/191
(8,90%); os outros endpoints medidos ficaram dentro dos SLOs nessa execução.

No smoke final, 13 requests completaram com **26/26 checks aprovados**. Não
houve 5xx, erros de script, falhas de transporte ou iterações descartadas.
Após esse smoke, as duas cargas abertas repetiram as violações de duração em
`GET /products` e `GET /search/products`, além das violações de erro nos dois
endpoints de pedidos.

Em ambas as cargas abertas: `dropped_iterations=0`,
`script_errors=0` e `transport_errors=0`. Os checks de status/conteúdo dos
pedidos que receberam 503 falharam como esperado; não foram classificados como
erro de script. O código de saída do k6 foi `99` nas cargas por causa dos
thresholds ultrapassados, não por erro de execução do cenário.

### Registros e artefatos

- Testes automatizados originais da API:
  [api-contract-tests.log](test/k6/reports/api-contract-tests.log).
- Smoke aprovado: [smoke.log](test/k6/reports/smoke.log),
  [smoke-summary.json](test/k6/reports/smoke-summary.json) e
  [smoke-raw.json](test/k6/reports/smoke-raw.json).
- Ramp-up/ramp-down: [closed.log](test/k6/reports/closed.log),
  [closed-summary.json](test/k6/reports/closed-summary.json),
  [closed-raw.json](test/k6/reports/closed-raw.json) e
  [closed-dashboard.html](test/k6/reports/closed-dashboard.html).
- Carga aberta: [open.log](test/k6/reports/open.log),
  [open-summary.json](test/k6/reports/open-summary.json),
  [open-raw.json](test/k6/reports/open-raw.json) e
  [open-dashboard.html](test/k6/reports/open-dashboard.html).
- Confirmação aberta: [open-confirm.log](test/k6/reports/open-confirm.log),
  [open-confirm-summary.json](test/k6/reports/open-confirm-summary.json),
  [open-confirm-raw.json](test/k6/reports/open-confirm-raw.json) e
  [open-confirm-dashboard.html](test/k6/reports/open-confirm-dashboard.html).

Os arquivos `*-raw.json` são o formato JSON Lines/NDJSON do output bruto nativo
do k6 (um evento por linha); `*-summary.json` contém um documento JSON de
resumo.

Os três dashboards foram exportados pelo dashboard HTML nativo do k6 com
`K6_WEB_DASHBOARD=true` e `K6_WEB_DASHBOARD_EXPORT`. O smoke é curto demais para
o k6 exportar um dashboard útil; o próprio log informa que a geração foi
ignorada por falta de dados. Uma execução exploratória inicial também foi
preservada em [smoke-initial-failed.log](test/k6/reports/smoke-initial-failed.log):
ela revelou que o runtime k6 não disponibiliza `URLSearchParams`. O código foi
corrigido para usar `encodeURIComponent`, e o smoke subsequente passou.

## Exemplos de requests válidas

As requisições abaixo correspondem ao README e aos schemas do Swagger. Execute
registro e login uma vez (ou altere o e-mail), use o JWT da resposta de login
em `$token` e o ID do pedido retornado em `$orderId`. O produto seedado de ID 1
tem estoque disponível na inicialização.

```powershell
$token = "<JWT obtido no login>"
$productId = 1
$orderId = "<id retornado por POST /orders>"

curl.exe -X POST http://localhost:3000/auth/register `
  -H "Content-Type: application/json" `
  -d '{"name":"Aluno","email":"aluno@example.local","password":"123456"}'

curl.exe -X POST http://localhost:3000/auth/login `
  -H "Content-Type: application/json" `
  -d '{"email":"aluno@example.local","password":"123456"}'

curl.exe "http://localhost:3000/products?page=1&limit=10"
curl.exe "http://localhost:3000/search/products?q=Notebook&category=Electronics&page=1&limit=10"
curl.exe http://localhost:3000/cart -H "Authorization: Bearer $token"

curl.exe -X POST http://localhost:3000/cart/items `
  -H "Authorization: Bearer $token" `
  -H "Content-Type: application/json" `
  -d "{`"productId`":$productId,`"quantity`":1}"

curl.exe -X POST http://localhost:3000/orders `
  -H "Authorization: Bearer $token"
curl.exe "http://localhost:3000/orders/$orderId" `
  -H "Authorization: Bearer $token"
```

## Trechos implementados

Thresholds imutáveis e selecionados por tags estáveis:

```javascript
thresholds[`http_req_duration{endpoint:${endpoint}}`] = ['avg<=400'];
thresholds[`application_errors{endpoint:${endpoint}}`] = ['rate<=0.01'];
```

Classificação independente de respostas:

```javascript
const isTransportError = response.status === 0;
const isApplicationError = response.status >= 500;
const isScriptError =
  !isTransportError && !isApplicationError && (!validStatus || !validBody);
```

Dados compartilhados e identidade única:

```javascript
const searchQueries = new SharedArray(
  'search-queries',
  () => JSON.parse(open('../fixtures/search-queries.json')),
);
const email =
  `k6-${data.runId}-${exec.vu.idInTest}-${exec.vu.iterationInInstance}@loadtest.local`;
```

## Matriz de rastreabilidade

| # | Requisito | Implementação | Executado e comprovado por |
|---:|---|---|---|
| 1 | Ramp-up e ramp-down por stages | `closed.js`, `closedOptions()` | `closed.log`: 1 minuto, até 10 VUs, zero dropped iterations |
| 2 | Think time no modelo fechado | `journey.js`, `sleep()`; `THINK_TIME_SECONDS` | `closed.log` e duração média de iteração 2,45 s |
| 3 | Checks de status e conteúdo | `verifyResponse()` em `utils/response.js` | Smoke: 26/26 checks; carga: 503 refletidos nos checks |
| 4 | Thresholds por endpoint | `config/options.js` | Logs e summaries; SLOs de produtos/busca/pedidos reprovados sem ajuste |
| 5 | Cadastro dinâmico único | `runJourney()` em `scenarios/journey.js` | 181 registros por carga aberta sem erro de cadastro ou conflito |
| 6 | Reuso de JWT e IDs de responses | `journey.js`, `services/auth.js`, `catalog.js`, `orders.js` | Smoke completa login, catálogo, carrinho e consulta do pedido |
| 7 | Variáveis de URL, credenciais e intensidade | `config/environment.js`, `config/options.js` | Execuções locais com BASE_URL local e taxa/duração/VUs definidos |
| 8 | Data Driven Testing com SharedArray/JSON | `journey.js`, `fixtures/search-queries.json` | Buscas exercitadas em smoke e nas cargas sem erro de script |
| 9 | Setup de autenticação e preparação | `scenarios/setup.js` | Smoke e cargas passaram pelo login admin e criação do produto de teste |
| 10 | Trend, Rate e Counter customizados | `metrics/index.js` | Métricas presentes nos resumos brutos JSON e logs |
| 11 | Modelo fechado ramping-vus | `closed.js` | `closed.log` e `closed-summary.json` |
| 12 | Modelo aberto constant-arrival-rate | `open.js` | `open.log` e `open-confirm.log`, 6 iterações/s por 30 s |
| 13 | Módulos de serviços, cenários, configs, métricas e utilitários | Pastas `services/`, `scenarios/`, `config/`, `metrics/`, `utils/` | Todos os módulos carregados e exercitados pelos três entrypoints |

## Conclusão e limitações

Os SLOs não são atendidos em carga: os dois endpoints de leitura de produtos
reprovaram a duração média em duas execuções independentes; `POST /orders` e
`GET /orders` reprovaram a taxa de falhas de aplicação nas duas execuções.
Esses resultados coincidem com os perfis de latência/erro implementados pela
API. O relatório não recomenda alterar esses perfis nem elevar thresholds.

A suíte k6, a API e os outputs locais foram executados. O caminho Docker Compose
está preparado, com a API fixada no commit citado, mas permanece não validado
por falta do Docker no ambiente. Não foram coletados dados de CPU/RAM do host.
