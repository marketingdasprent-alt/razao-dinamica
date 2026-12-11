Estado: Proposto

# Comparação de tecnologias do Razão Dinâmica ERP (RD-01, agente A06)

Autor: A06 Enterprise Software Architect. Data de consulta de todas as fontes externas: 2026-12-09. Preços em USD ou EUR conforme publicados, sem IVA, sujeitos a alteração pelo fornecedor.

## 1. Objetivo e método

Comparar alternativas para cada dimensão técnica do ERP sem escolher por preferência pessoal. A recomendação final está em `ARCHITECTURE_PROPOSAL.md` e nos ADR em `ADR/`.

### 1.1 Contexto que condiciona a avaliação

- [Facto verificado] Equipa pequena, poucas dezenas de utilizadores internos e até algumas centenas de clientes no portal (instrução RD-01, `00_PROJECT_MANAGEMENT/RD-01_BRIEF.md`).
- [Facto verificado] O CRM atual usa React 18.3, TypeScript 5.5 com `strict: true`, Vite 5.4, Tailwind 3.4, `@supabase/supabase-js` 2.45, react-router 6 e dnd-kit (`crm/package.json`, `crm/tsconfig.json`).
- [Facto verificado] O CRM está na Vercel com rewrite SPA que exclui `/api/` (`crm/vercel.json`). A função `crm/api/utilizadores.js` usa `SUPABASE_SERVICE_ROLE_KEY` só no servidor e envia email via API da Brevo. No cliente só existem `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` (`crm/src/lib/supabase.ts`).
- [Facto verificado] Em desenvolvimento local, a API é servida por um middleware Vite (`crm/server/local-api.js`, registado em `crm/vite.config.ts`).
- [Facto verificado] As migrations do CRM são ficheiros SQL soltos na raiz de `crm/` (`supabase-migration-*.sql`, `supabase-bootstrap-admin.sql`). Não existe pasta `supabase/migrations` nem configuração da Supabase CLI.
- [Facto verificado] Não existe pasta `.github/workflows` no repositório: não há CI automatizado.
- [Facto verificado] Testes com `node --test tests/*.test.mjs` e PGlite (`crm/tests/`).
- [Facto verificado] Tabelas usadas pelo frontend do CRM: `leads`, `notas`, `perfis`, `whatsapp_mensagens`, `eventos_leads`. Há uso de Realtime (`crm/src/hooks/useDataRefresh.ts`, `supabase-migration-realtime.sql`).
- [Facto verificado] O site institucional na raiz já usa React 19.1 e Vite 8 (`package.json` da raiz).
- [Hipótese] Plano atual da Vercel e da Supabase, e região do projeto Supabase: desconhecidos. Ver decisões pendentes.

### 1.2 Critérios e pesos

[Proposta] Escala de 1 (fraco) a 5 (forte) por critério. Pesos ajustáveis pelo Luiz; a pontuação total é a média ponderada.

| Critério | Peso | O que mede |
|---|---|---|
| Segurança (Seg) | 20 | Superfície de ataque, isolamento de dados, MFA, auditoria |
| Operação (Op) | 15 | Esforço de operar, atualizar, monitorizar com equipa pequena |
| Experiência da equipa (Exp) | 15 | Proximidade da stack atual e do padrão do responsável |
| Manutenibilidade (Man) | 15 | Clareza, testabilidade, maturidade, evolução |
| Custo (Cus) | 10 | Custo mensal à escala prevista, com fonte |
| Lock-in e portabilidade (Lock) | 10 | Facilidade de sair (5 = muito portátil) |
| Residência UE (UE) | 10 | Capacidade de manter dados pessoais na UE |
| Escalabilidade (Esc) | 5 | Adequação à escala prevista (peso baixo: escala pequena) |

As pontuações são juízo técnico do A06 com base nas fontes listadas; não são medições.

## 2. Estilo arquitetural

| Alternativa | Seg | Op | Exp | Man | Cus | Lock | UE | Esc | Total |
|---|---|---|---|---|---|---|---|---|---|
| Monólito modular (1 base de dados, módulos com fronteiras explícitas, 2 frontends) | 4 | 5 | 5 | 4 | 5 | 4 | 5 | 4 | **4,50** |
| Microserviços (serviço por domínio, bases separadas) | 4 | 1 | 2 | 3 | 2 | 4 | 5 | 5 | 3,05 |
| Funções serverless dispersas sem núcleo de domínio | 3 | 3 | 3 | 2 | 5 | 3 | 4 | 5 | 3,25 |
| Low-code (Retool ou similar) sobre Postgres | 3 | 4 | 2 | 2 | 2 | 1 | 3 | 3 | 2,55 |

Justificação: com poucas dezenas de utilizadores, transações que cruzam módulos (lead para cliente, obrigação para tarefa, honorário para contrato) e uma equipa pequena, microserviços acrescentam rede, consistência eventual e deploys múltiplos sem benefício de escala. O monólito modular mantém transações ACID e uma só fonte de verdade, e permite extrair um módulo mais tarde se for preciso. Low-code perde em lock-in e em lógica de domínio versionada (motor de obrigações M06).

## 3. Frontend

| Alternativa | Seg | Op | Exp | Man | Cus | Lock | UE | Esc | Total |
|---|---|---|---|---|---|---|---|---|---|
| A. Manter React 18 + Vite 5 + Tailwind 3 (CRM atual), SPA | 4 | 5 | 5 | 3 | 5 | 5 | 5 | 4 | 4,45 |
| B. React 19 + TS strict + Vite atual + Tailwind v4, SPA (evolução) | 4 | 5 | 4 | 5 | 5 | 5 | 5 | 4 | **4,60** |
| C. Next.js App Router | 3 | 3 | 3 | 4 | 4 | 3 | 4 | 4 | 3,40 |
| D. UI low-code (Retool) | 3 | 4 | 2 | 2 | 2 | 1 | 3 | 3 | 2,55 |

Justificação:
- B ganha em manutenibilidade porque alinha com o site (React 19, Vite 8, já em uso no repositório) e com a stack padrão do responsável; o custo é migrar Tailwind 3 para 4 no CRM, que muda configuração e sintaxe de classes. [Proposta] Fazer essa migração num passo isolado, não junto com funcionalidades.
- C só se justifica com SSR, SEO ou OG. Backoffice e portal são áreas autenticadas sem SEO, logo C acrescenta superfície de servidor (rotas e ações no servidor) sem benefício claro.
- Componente crítico: a grelha do mapa mensal (M05) com cabeçalhos e primeira coluna fixos, centenas de linhas, seleção múltipla e edição em lote. Alternativas: TanStack Table + TanStack Virtual (headless), AG Grid Community, grelha própria. [Hipótese] Licenças e limites (por exemplo, funcionalidades só na edição paga do AG Grid) por validar antes do protótipo do M05.
- Export Excel (M02, M05, M19): bibliotecas de geração XLSX no cliente ou no servidor. [Hipótese] Escolha e licença por validar no protótipo; não inventar compatibilidade com os Excel atuais, que não estão disponíveis.

## 4. Backend e lógica de domínio

| Alternativa | Seg | Op | Exp | Man | Cus | Lock | UE | Esc | Total |
|---|---|---|---|---|---|---|---|---|---|
| A. Supabase-first: PostgREST + RLS + funções SQL (RPC) + camada HTTP fina para operações privilegiadas e integrações | 4 | 5 | 5 | 4 | 5 | 3 | 4 | 4 | **4,30** |
| B. API própria Node/NestJS sobre Postgres (sem PostgREST) | 4 | 2 | 2 | 4 | 3 | 5 | 5 | 4 | 3,50 |
| C. BFF em Workers (ex.: Hono) com acesso por service role e permissões só na aplicação | 3 | 4 | 3 | 3 | 5 | 4 | 3 | 5 | 3,55 |
| D. Low-code | 3 | 4 | 2 | 2 | 2 | 1 | 3 | 3 | 2,55 |

Justificação:
- A é o padrão já provado no CRM (funções em `crm_private`, triggers de proteção, bloqueio otimista, eventos em transação). A lógica que precisa de garantias transacionais (geração de obrigações, mudança de estado com histórico, auditoria) fica em Postgres, testável com PGlite e pgTAP.
- Risco de A: lógica em SQL é menos familiar para alguns programadores e as políticas RLS ficam complexas. Mitigação: testes de políticas obrigatórios (ver ADR-009).
- [Proposta] A camada HTTP fina deve ser escrita com a API Web standard (`Request`/`Response`) para correr em Vercel Functions, Cloudflare Workers ou Supabase Edge Functions sem reescrita, o que reduz lock-in do alojamento.
- B dá mais controlo e portabilidade, mas obriga a operar servidor, autenticação e autorização próprias. Para a escala prevista, o custo de operação não compensa.

## 5. Base de dados e autenticação

| Alternativa | Seg | Op | Exp | Man | Cus | Lock | UE | Esc | Total |
|---|---|---|---|---|---|---|---|---|---|
| A. Supabase (Postgres + Auth + Storage), projeto em região UE | 4 | 5 | 5 | 4 | 5 | 3 | 4 | 4 | **4,30** |
| B. Neon (Postgres serverless) + fornecedor de auth separado | 3 | 3 | 2 | 3 | 4 | 4 | 3 | 4 | 3,10 |
| C. Postgres gerido de fornecedor UE + Keycloak próprio | 3 | 2 | 1 | 3 | 3 | 5 | 5 | 4 | 3,00 |

Factos com fonte:
- Supabase Pro desde 25 USD/mês com 10 USD de crédito de computação que cobre uma instância Micro; Micro 10 USD, Small 15 USD, Medium 60 USD por mês; 8 GB de disco por projeto incluídos (S01).
- Regiões Supabase em Estados-Membros da UE: Irlanda `eu-west-1`, Paris `eu-west-3`, Frankfurt `eu-central-1`, Estocolmo `eu-north-1`. Londres e Zurique não são UE (S05).
- Neon: plano Launch sem mínimo mensal, 0,106 USD por CU-hora, 0,35 USD por GB-mês, histórico até 7 dias; regiões UE não confirmadas na página de preços (S29).
- [Hipótese] Preços de Postgres gerido de fornecedores UE (ex.: Scaleway): a página de preços consultada recusou o pedido (HTTP 403). Valor não estimado.

### 5.1 Autenticação, MFA e SSO

| Necessidade | Supabase Auth (facto com fonte) | Nota |
|---|---|---|
| MFA TOTP | Suportado; MFA básico incluído em todos os planos (S01, S06) | Recomendado obrigatório para equipa interna |
| MFA por telefone | Add-on 75 USD/mês no primeiro projeto, 10 USD por projeto adicional (S01) | [Proposta] Não usar: custo e risco de SIM swap |
| WebAuthn/passkeys como fator MFA | Não mencionado na documentação consultada (S06) | Por validar |
| Imposição de MFA | Política RLS `as restrictive` que exige `aal = 'aal2'` no JWT (S06) | Permite exigir MFA ao nível dos dados, não só da UI |
| SSO SAML 2.0 | Plano Pro ou superior; 50 MAU SSO incluídos, depois 0,015 USD por MAU; Entra ID e Google Workspace suportados; sem Single Logout; sem ligação automática a contas existentes com o mesmo email (S07, S01) | Útil se o gabinete usar Microsoft 365 ou Google Workspace (por validar) |
| Portal do cliente | Email e palavra-passe ou link mágico, com MFA TOTP opcional ou obrigatório | 100 000 MAU incluídos no Pro (S01), muito acima da escala prevista |

## 6. Permissões: RLS vs camada de aplicação

| Alternativa | Seg | Op | Exp | Man | Cus | Lock | UE | Esc | Total |
|---|---|---|---|---|---|---|---|---|---|
| A. RLS como fonte de verdade, funções de verificação em schema privado (padrão CRM) | 5 | 4 | 5 | 3 | 5 | 3 | 5 | 4 | 4,30 |
| B. Só camada de aplicação, base acedida por service role | 3 | 4 | 3 | 4 | 5 | 4 | 5 | 4 | 3,85 |
| C. Híbrido: RLS para isolamento (carteira, cliente do portal, MFA) + matriz RBAC em dados (módulo x operação) avaliada por funções SQL; UI só esconde | 5 | 4 | 5 | 4 | 5 | 3 | 5 | 4 | **4,45** |

Justificação: o portal do cliente (M14) exige isolamento total entre clientes. Com RLS, um erro na UI ou na API não expõe dados de outro cliente porque a base recusa. B concentra o risco numa única camada e no segredo service role. C estende o padrão atual (`admin()`, `ativo()`, `ver_lead()`, `editar_lead()`) para permissões por módulo e operação (M18) sem multiplicar políticas à mão. Lock-in: RLS é funcionalidade de Postgres; o acoplamento está em `auth.uid()` e `auth.jwt()`, que são da Supabase.

## 7. Armazenamento documental (M12, M13, M14)

| Alternativa | Seg | Op | Exp | Man | Cus | Lock | UE | Esc | Total |
|---|---|---|---|---|---|---|---|---|---|
| A. Supabase Storage com políticas RLS em `storage.objects` | 4 | 5 | 4 | 4 | 5 | 3 | 4 | 4 | **4,15** |
| B. Cloudflare R2 com jurisdição `eu`, URLs assinados emitidos pela camada HTTP | 4 | 3 | 3 | 3 | 5 | 4 | 5 | 5 | 3,80 |
| C. SharePoint ou Google Drive do gabinete, ERP guarda ligações | 3 | 3 | 2 | 2 | 4 | 2 | 3 | 4 | 2,75 |

Factos com fonte:
- Supabase Storage: 100 GB incluídos no Pro, depois 0,0213 USD/GB (S01). Os backups diários da base de dados não incluem os ficheiros do Storage; restaurar um backup antigo não recupera objetos apagados depois (S02).
- R2 Standard: 0,0185 USD/GB-mês (subscrições anteriores a 2027-01-01 mantêm 0,015 até 2027-03-15), classe A 4,50 USD por milhão, classe B 0,36 USD por milhão, saída gratuita, 10 GB-mês grátis (S13).
- R2 jurisdição `eu`: garante armazenamento na jurisdição; definida na criação do bucket e imutável; a página não afirma garantia de processamento na UE (S14).

Consequência relevante: qualquer escolha precisa de cópia independente dos documentos, porque o backup da base não cobre ficheiros (ver secção 15).

## 8. Gestão de segredos

Há dois problemas distintos, que não devem ser resolvidos com a mesma ferramenta.

### 8.1 Segredos da aplicação (chaves de API, service role, SMTP)

| Alternativa | Seg | Op | Exp | Man | Cus | Lock | UE | Esc | Total |
|---|---|---|---|---|---|---|---|---|---|
| A. Variáveis secretas nativas da plataforma (Vercel env, Workers secrets, Supabase Edge secrets) + GitHub Actions secrets | 4 | 5 | 5 | 4 | 5 | 3 | 4 | 4 | **4,30** |
| B. Infisical (cloud UE ou self-host MIT) | 4 | 4 | 2 | 4 | 4 | 4 | 5 | 4 | 3,80 |
| C. Bitwarden Secrets Manager | 4 | 4 | 3 | 4 | 3 | 3 | 3 | 4 | 3,55 |
| D. Cloudflare Secrets Store | 4 | 4 | 3 | 3 | 4 | 2 | 3 | 4 | 3,40 |

Factos com fonte:
- Infisical: Free até 5 identidades; Pro 20 USD por identidade/mês anual; cloud em regiões EUA e UE; núcleo MIT auto-alojável (S20).
- Bitwarden Secrets Manager: Teams 6 USD por utilizador/mês com até 20 contas de máquina; Enterprise 12 USD (S21).
- Cloudflare Secrets Store: em beta aberto; compatível com Workers e AI Gateway; preço não indicado (S15).
- HashiCorp Vault: a página de preços consultada não mostrou preços do Vault (S24). [Hipótese] Para esta escala, operar Vault próprio tem custo operacional desproporcionado.
- AWS KMS: 1 USD por chave gerida pelo cliente por mês; 0,03 USD por 10 000 pedidos simétricos; 20 000 pedidos grátis por mês (S23). GCP KMS não consultado.

Justificação: com uma mão-cheia de segredos de máquina e um ou dois programadores, A chega. B passa a compensar se o número de serviços e ambientes crescer.

### 8.2 Cofre de acessos dos clientes (M04)

Credenciais de clientes (Portal das Finanças, Segurança Social Direta, faturação, bancos) são dados de altíssimo impacto. A ordem de preferência do brief é: primeiro representação delegada oficial, só depois guardar segredos.

| Alternativa | Seg | Op | Exp | Man | Cus | Lock | UE | Esc | Total |
|---|---|---|---|---|---|---|---|---|---|
| A. Não guardar: usar representação ou acesso delegado oficial onde existir; ERP regista só a existência e o tipo de acesso | 5 | 3 | 4 | 5 | 5 | 5 | 5 | 4 | **4,50** |
| B. Gestor de palavras-passe empresarial (Bitwarden ou 1Password) com coleção por cliente; ERP guarda só referência e metadados | 5 | 4 | 3 | 5 | 3 | 3 | 3 | 4 | 3,90 |
| C. Cofre na aplicação com Supabase Vault, revelação por RPC com `aal2`, motivo e registo | 3 | 4 | 4 | 3 | 5 | 3 | 4 | 4 | 3,65 |
| D. Cofre na aplicação com encriptação envelope e chave em KMS externo (ex.: AWS KMS em região UE) | 4 | 3 | 2 | 3 | 5 | 3 | 4 | 5 | 3,45 |
| E. HashiCorp Vault auto-alojado | 4 | 1 | 1 | 2 | 3 | 4 | 5 | 5 | 2,85 |
| F. Infisical, Bitwarden Secrets Manager, Cloudflare Secrets Store | n/a | | | | | | | | Desenhados para segredos de máquina, não para credenciais humanas por cliente com revelação controlada |

Factos com fonte:
- Bitwarden Password Manager Teams 4 USD e Enterprise 6 USD por utilizador/mês, faturação anual (S21).
- 1Password Teams Starter Pack 2,49 USD por utilizador/mês até 10 utilizadores (pacote) e Business 7,99 EUR por utilizador/mês; região de dados UE não confirmada na página (S22).
- Supabase Vault: encriptação autenticada baseada em libsodium; chave raiz por projeto gerida pela Supabase fora da base; quem tiver acesso à vista `vault.decrypted_secrets` vê os segredos em claro (S03). A extensão pgsodium está marcada para descontinuação e a Supabase recomenda o Vault (S04).

Justificação: em C, um compromisso da service role ou de um papel com acesso à vista desencriptada expõe todos os segredos de todos os clientes de uma vez, e a chave e os dados estão no mesmo fornecedor. D separa a chave do dado mas exige código criptográfico próprio, que é o tipo de implementação que o brief pede para evitar. B usa produto especializado com MFA, partilha por coleção, registo de acessos e rotação; o ERP fica com metadados (cliente, serviço, onde está a credencial, responsável, data da última rotação, pedidos de acesso). [Hipótese] Propriedades de encriptação ponta a ponta e regiões UE de Bitwarden e 1Password a confirmar nas páginas de segurança dos fornecedores antes da decisão. A viabilidade de A por serviço está em `INTEGRATION_STRATEGY.md` e depende de autorização.

## 9. Processamento assíncrono e motor de recorrências (M05, M06, M07, M08)

| Alternativa | Seg | Op | Exp | Man | Cus | Lock | UE | Esc | Total |
|---|---|---|---|---|---|---|---|---|---|
| A. Supabase Cron (pg_cron) a chamar funções SQL idempotentes + Supabase Queues (pgmq) para trabalho assíncrono | 5 | 5 | 4 | 4 | 5 | 4 | 5 | 4 | **4,55** |
| B. Supabase Edge Functions disparadas por cron (para trabalho com HTTP: email, integrações) | 4 | 4 | 3 | 4 | 5 | 3 | 3 | 4 | 3,75 |
| C. Cloudflare Cron Triggers + Queues + Workflows | 4 | 3 | 3 | 3 | 5 | 2 | 3 | 5 | 3,40 |
| D. Worker Node dedicado com fila Redis | 4 | 2 | 2 | 3 | 3 | 4 | 5 | 5 | 3,30 |

Factos com fonte:
- Supabase Cron assenta em pg_cron; corre SQL, funções da base ou pedidos HTTP (por exemplo, para Edge Functions); intervalo mínimo de 1 segundo; histórico em `cron.job_run_details`; recomenda no máximo 8 jobs em simultâneo e menos de 10 minutos por job (S08).
- Supabase Queues assenta em pgmq; entrega garantida; entrega única dentro da janela de visibilidade; mensagens em Postgres com arquivo; acesso controlado por RLS (S09).
- Edge Functions: 2 milhões de invocações incluídas no Pro, depois 2 USD por milhão (S01).
- Cloudflare: Cron Triggers faturados como pedidos e CPU de Workers; Queues 1 milhão de operações/mês incluídas no plano pago e 0,40 USD por milhão; Workflows com passos e armazenamento faturados (S12).

Justificação: gerar instâncias mensais de obrigações é uma operação de dados (ler enquadramento e regras versionadas, inserir linhas). Fazê-lo dentro de Postgres dá transação única e idempotência por restrição única (cliente, obrigação, versão da regra, período). B e C só entram para efeitos externos (enviar email, chamar APIs). C obriga a manter dois sistemas de agendamento se a base for Supabase.

## 10. Notificações

| Alternativa | Seg | Op | Exp | Man | Cus | Lock | UE | Esc | Total |
|---|---|---|---|---|---|---|---|---|---|
| Email: Brevo (já em uso no CRM) | 4 | 5 | 5 | 4 | 5 | 4 | 4 | 4 | **4,40** |
| Email: Resend | 4 | 5 | 3 | 4 | 4 | 4 | 3 | 4 | 3,90 |
| Email: SMTP do Microsoft 365 ou Google Workspace do gabinete | 3 | 3 | 3 | 3 | 4 | 3 | 4 | 2 | 3,15 |
| In-app: tabela `notificacoes` com RLS + Supabase Realtime (já usado no CRM) | 5 | 5 | 5 | 4 | 5 | 3 | 5 | 4 | **4,60** |

Factos com fonte:
- Brevo: plano Free com 300 emails por dia; Starter a partir de 9 USD/mês (S25, obtido por resultado de pesquisa; confirmar na página de preços).
- Resend: Free 3 000 emails/mês com limite de 100 por dia; Pro 20 USD/mês para 50 000 (S26).
- [Facto verificado] O CRM já envia email transacional via `https://api.brevo.com/v3/smtp/email` com remetente `geral@razaodinamica.pt` (`crm/api/utilizadores.js`). O ficheiro `crm/BREVO-DNS.md` indica configuração DNS já tratada (não lido em detalhe).
- [Hipótese] Lembretes do calendário fiscal a centenas de clientes podem exceder 300 emails num dia de prazo; validar volume antes de escolher plano.

## 11. Observabilidade

| Alternativa | Seg | Op | Exp | Man | Cus | Lock | UE | Esc | Total |
|---|---|---|---|---|---|---|---|---|---|
| A. Sentry (erros frontend e camada HTTP) + logs nativos Supabase e da plataforma + auditoria de domínio em tabela própria (M20) | 4 | 4 | 3 | 4 | 5 | 4 | 4 | 4 | **3,95** |
| B. Só logs nativos | 3 | 4 | 4 | 2 | 5 | 4 | 5 | 3 | 3,65 |
| C. Stack completa (Grafana Cloud, Better Stack ou similar) | 4 | 3 | 2 | 4 | 3 | 3 | 3 | 5 | 3,30 |

Factos com fonte:
- Retenção de logs de API e base de dados Supabase: Free 1 dia, Pro 7 dias, Team 28 dias (S01).
- Sentry Developer gratuito: 5 000 erros, 1 utilizador, 1 monitor de disponibilidade e 1 monitor de cron; Team 29 USD/mês (26 anual); "Data Residency" listada em todos os planos sem nomear regiões (S27).
- Vercel Runtime Logs: 1 hora no Hobby, 1 dia no Pro (S17). Cloudflare Workers Logs: preço não consultado.
- [Proposta] A auditoria de negócio (quem viu ou alterou o quê) nunca depende de logs técnicos com retenção curta: fica em tabelas append-only na base, como `eventos_leads` já faz.

Preços de C não consultados.

## 12. Testes

São camadas complementares; a tabela avalia cada uma no seu papel.

| Camada | Ferramenta | Estado | Seg | Op | Exp | Man | Nota |
|---|---|---|---|---|---|---|---|
| SQL, RLS e funções (rápido, sem Docker) | node:test + PGlite | Já existe | 4 | 5 | 5 | 4 | Emula `auth`; não é a Supabase real |
| RLS na stack real | pgTAP via `supabase test db` com Supabase CLI local | A adicionar | 5 | 4 | 3 | 4 | Requer Docker local e CI |
| Lógica de frontend e domínio TS | Vitest + Testing Library | A adicionar | 3 | 5 | 4 | 5 | Alinha com Vite |
| Jornadas ponta a ponta | Playwright contra staging com dados sintéticos | A adicionar | 4 | 3 | 3 | 4 | Incluir teste de isolamento do portal |
| Regras de obrigações (M06) | Tabelas de casos validadas por contabilista certificado | A adicionar | 5 | 4 | 3 | 5 | Casos de teste são artefactos de negócio |

## 13. CI/CD

| Alternativa | Seg | Op | Exp | Man | Cus | Lock | UE | Esc | Total |
|---|---|---|---|---|---|---|---|---|---|
| A. GitHub Actions: typecheck, testes, lint SQL, `supabase db push` para staging em merge e para produção com aprovação manual; deploy de frontend por integração Git da plataforma | 4 | 4 | 4 | 5 | 5 | 4 | 4 | 4 | **4,25** |
| B. Só integração Git da plataforma (sem pipeline de base de dados) | 3 | 4 | 5 | 2 | 5 | 3 | 4 | 3 | 3,60 |
| C. Manual (situação atual para a base de dados) | 2 | 2 | 5 | 1 | 5 | 5 | 5 | 2 | 3,20 |

Factos com fonte:
- GitHub Free inclui 12 USD/mês de computação de Actions; Linux 2 núcleos a 0,006 USD/minuto (cerca de 2 000 minutos, cálculo do A06) (S28).
- Supabase CLI: `supabase migration new`, `db reset`, `db push --remote`, `migration list`, `migration repair`; sugere pipeline que corre `supabase db push` em merge para o ramo principal, ou Supabase Branching (S10). Branching custa 0,01344 USD por ramo por hora (S01).

## 14. Infraestrutura (cenários completos)

| Cenário | Seg | Op | Exp | Man | Cus | Lock | UE | Esc | Total |
|---|---|---|---|---|---|---|---|---|---|
| A. Supabase + Vercel (atual) | 4 | 5 | 5 | 4 | 3 | 3 | 3 | 4 | **4,00** |
| B. Supabase + Cloudflare Workers (static assets + Worker fino) | 4 | 4 | 4 | 4 | 5 | 3 | 3 | 5 | **3,95** |
| C. Postgres gerido UE + backend próprio Node/NestJS + auth própria | 3 | 2 | 1 | 3 | 3 | 5 | 5 | 4 | 3,00 |
| D. Low-code (Retool Business) sobre Postgres | 3 | 4 | 2 | 2 | 2 | 1 | 3 | 3 | 2,55 |

Factos com fonte:
- Vercel Hobby gratuito com 1 lugar; Pro 20 USD/mês por lugar de programador com 20 USD de crédito incluído (S16). Os termos dizem que o Hobby só pode ser usado para uso pessoal ou não comercial (S18). Runtime logs 1 hora (Hobby) e 1 dia (Pro) (S17).
- Cloudflare Workers Paid: mínimo 5 USD/mês por conta, 10 milhões de pedidos e 30 milhões de ms de CPU incluídos; pedidos a static assets gratuitos e ilimitados (S12).
- Retool Business: 46 EUR por builder e 14 EUR por utilizador interno por mês (anual); 0 a 50 utilizadores externos grátis; self-host só em Enterprise (S30).

Justificação: A e B estão praticamente empatados. A ganha em experiência (está em produção e funciona) e B ganha em custo e no alinhamento com a stack padrão do responsável. [Hipótese] Se o CRM estiver no plano Hobby, o uso comercial contraria os termos da Vercel (S18) e é preciso mudar de qualquer forma (Pro ou Cloudflare). Ver decisão pendente 1. Em ambos os cenários, os dados pessoais em repouso ficam na Supabase; o alojamento serve ficheiros estáticos e a camada HTTP fina.

## 15. Backups, DR, RPO e RTO

| Opção | RPO | Custo mensal | Notas (fonte) |
|---|---|---|---|
| Backups diários Supabase Pro | Até cerca de 24 h | Incluído no Pro | Retenção 7 dias no Pro, 14 no Team; não inclui ficheiros do Storage; projeto inacessível durante o restauro (S02, S01) |
| PITR Supabase | Pior caso 2 minutos (WAL a cada 2 minutos) | 100 USD por cada 7 dias de retenção | Substitui backups diários; restauro substitui o estado atual, recomenda restaurar para projeto novo para preservar dados (S02, S01) |
| Dump lógico agendado (`supabase db dump` ou `pg_dump`) encriptado, guardado fora da Supabase (ex.: R2 `eu`) | Intervalo do agendamento | Custo de armazenamento R2 (S13) | Protege contra perda da conta ou do fornecedor; a chave de encriptação fica fora do bucket |
| Cópia dos ficheiros do Storage para bucket independente | Intervalo do agendamento | Custo de armazenamento R2 (S13) | Necessária porque os backups não cobrem ficheiros (S02) |
| Chave raiz do Vault exportada e guardada fora do projeto (se usar Vault) | n/a | 0 | Sem ela, um restauro por `pg_dump` para projeto novo não desencripta os segredos (S03) |

RTO: a documentação indica que o tempo de indisponibilidade cresce com o tamanho da base, sem número (S02). [Proposta] Objetivo inicial RTO de 4 horas úteis e RPO de 24 horas para P0, a rever com o Luiz; RPO de minutos exige PITR. Testar restauro em staging pelo menos uma vez por trimestre.

## 16. Residência de dados na UE

| Componente | Situação | Fonte |
|---|---|---|
| Base de dados, Auth, Storage (Supabase) | Escolher região UE (Frankfurt, Paris, Irlanda ou Estocolmo) na criação do projeto; não muda depois sem migração | S05 |
| Transferências pela Supabase | DPA disponível; dados podem ser transferidos para EUA e Singapura sob cláusulas contratuais-tipo | S11 |
| Documentos em R2 | Jurisdição `eu` garante armazenamento na UE; processamento não garantido na página | S14 |
| Alojamento estático e funções (Vercel ou Cloudflare) | Execução em rede global; fixação de região de funções na Vercel não confirmada na página de preços | S16, S12 |
| Email (Brevo) | [Hipótese] Fornecedor europeu; localização de processamento por validar no DPA | não consultado |
| Erros (Sentry) | "Data Residency" em todos os planos; regiões por confirmar | S27 |
| Gestor de palavras-passe | Região UE por confirmar (Bitwarden, 1Password) | S21, S22 |

[Proposta] Regra: nenhum dado de cliente em logs de erro (scrubbing no Sentry), nenhuma credencial em email, e documentos e base sempre na UE.

## 17. Custos de referência (resumo)

Ver cálculo completo em `ARCHITECTURE_PROPOSAL.md`, secção 9.

| Item | Preço público | Fonte |
|---|---|---|
| Supabase Pro | 25 USD/mês (inclui 10 USD de computação) | S01 |
| Computação Micro / Small / Medium | 10 / 15 / 60 USD/mês | S01 |
| PITR | 100 USD/mês por 7 dias | S01 |
| Domínio próprio Supabase | 10 USD/mês por projeto | S01 |
| Vercel Pro | 20 USD/mês por lugar de programador | S16 |
| Cloudflare Workers Paid | 5 USD/mês mínimo | S12 |
| R2 | 0,0185 USD/GB-mês, 10 GB grátis | S13 |
| Brevo | Free 300 emails/dia; Starter desde 9 USD/mês | S25 |
| Sentry | Free; Team 26 a 29 USD/mês | S27 |
| Bitwarden PM Teams | 4 USD/utilizador/mês | S21 |
| 1Password Business | 7,99 EUR/utilizador/mês | S22 |
| GitHub Actions | 12 USD/mês incluídos no Free | S28 |

## 18. Decisões pendentes para o Luiz

1. Qual o plano atual da Vercel e da Supabase do CRM, e em que região está o projeto Supabase? (condiciona cenário A ou B e eventual migração de região).
2. Aprovar os pesos dos critérios da secção 1.2 ou indicar outros.
3. O gabinete usa Microsoft 365 ou Google Workspace? (SSO, calendários, email).
4. Aceitar que o cofre M04 não guarda segredos na base e usa gestor de palavras-passe empresarial (opção B), ou exigir cofre na aplicação (C ou D)?
5. Objetivos de RPO e RTO: 24 horas sem PITR ou minutos com PITR (100 USD/mês)?
6. Volume previsto de emails em dias de prazo para decidir plano de email.

## 19. Fontes (consultadas em 2026-12-09)

Nota: por instrução da tarefa, este agente não editou `01_DISCOVERY/SOURCES.md`. Estas fontes devem ser copiadas para a secção A06 desse ficheiro.

| Id | URL | Uso |
|---|---|---|
| S01 | https://supabase.com/pricing | Planos, computação, PITR, MFA, SSO, branching, logs, Edge Functions, Storage |
| S02 | https://supabase.com/docs/guides/platform/backups | Backups diários, PITR, RPO, restauro |
| S03 | https://supabase.com/docs/guides/database/vault | Supabase Vault |
| S04 | https://supabase.com/docs/guides/database/extensions/pgsodium | pgsodium em descontinuação |
| S05 | https://supabase.com/docs/guides/platform/regions | Regiões UE |
| S06 | https://supabase.com/docs/guides/auth/auth-mfa | MFA, `aal2` em RLS |
| S07 | https://supabase.com/docs/guides/auth/enterprise-sso/auth-sso-saml | SSO SAML |
| S08 | https://supabase.com/docs/guides/cron | Supabase Cron |
| S09 | https://supabase.com/docs/guides/queues | Supabase Queues |
| S10 | https://supabase.com/docs/guides/deployment/database-migrations | Migrations com CLI |
| S11 | https://supabase.com/privacy | DPA e transferências |
| S12 | https://developers.cloudflare.com/workers/platform/pricing/ | Workers, Queues, Cron, Workflows |
| S13 | https://developers.cloudflare.com/r2/pricing/ | R2 |
| S14 | https://developers.cloudflare.com/r2/reference/data-location/ | Jurisdição UE do R2 |
| S15 | https://developers.cloudflare.com/secrets-store/ | Cloudflare Secrets Store |
| S16 | https://vercel.com/pricing | Planos Vercel |
| S17 | https://vercel.com/docs/plans/hobby | Limites Hobby vs Pro |
| S18 | https://vercel.com/legal/terms | Hobby só para uso pessoal ou não comercial |
| S19 | https://vercel.com/docs/limits/fair-use-guidelines | Uso razoável |
| S20 | https://infisical.com/pricing | Infisical |
| S21 | https://bitwarden.com/pricing/business/ | Bitwarden PM e Secrets Manager |
| S22 | https://1password.com/business-pricing | 1Password |
| S23 | https://aws.amazon.com/kms/pricing/ | AWS KMS |
| S24 | https://www.hashicorp.com/en/pricing | HashiCorp (sem preço Vault visível) |
| S25 | https://help.brevo.com/hc/en-us/articles/208580669 | Limites do plano Free Brevo (via resultado de pesquisa, confirmar) |
| S26 | https://resend.com/pricing | Resend |
| S27 | https://sentry.io/pricing/ | Sentry |
| S28 | https://docs.github.com/en/billing/concepts/product-billing/github-actions | GitHub Actions |
| S29 | https://neon.com/pricing | Neon |
| S30 | https://retool.com/pricing | Retool |
