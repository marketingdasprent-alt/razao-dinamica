Estado: Proposto

# Proposta de arquitetura do Razão Dinâmica ERP (RD-01, agente A06)

Autor: A06 Enterprise Software Architect. Data: 2026-12-09. Base: `TECHNOLOGY_COMPARISON.md` (pontuações e fontes S01 a S30) e `INTEGRATION_STRATEGY.md`. Decisões detalhadas em `ADR/ADR-001` a `ADR-012`.

## 1. Resumo

[Proposta] Monólito modular sobre Supabase (Postgres, Auth, Storage, Cron, Queues) numa região UE, com duas aplicações React separadas (backoffice e portal do cliente) que partilham a mesma base de dados e um conjunto de pacotes comuns. A lógica que exige integridade fica em Postgres (RLS, funções SQL, triggers, transações). Uma camada HTTP fina, escrita com a API Web standard, trata operações privilegiadas e integrações. O CRM atual torna-se o módulo Comercial do backoffice, sem reescrita e sem remover funcionalidades.

| Dimensão | Recomendação | ADR |
|---|---|---|
| Estilo | Monólito modular, módulos com donos de tabelas e contratos explícitos | ADR-001 |
| Dados e autenticação | Supabase em região UE, Postgres como fonte de verdade, Auth com MFA TOTP obrigatório para a equipa | ADR-002 |
| Permissões | RLS como fonte de verdade + matriz RBAC em dados (módulo x operação) | ADR-010 |
| Alojamento | Condicional: manter Vercel Pro ou passar para Cloudflare Workers (decisão pendente 1) | ADR-003 |
| Segredos | Segredos de máquina nativos da plataforma; credenciais de clientes fora da base (delegação oficial ou gestor de palavras-passe empresarial) | ADR-004 |
| Recorrências | Supabase Cron + funções SQL idempotentes + Supabase Queues; HTTP só para efeitos externos | ADR-005 |
| Documentos | Supabase Storage com RLS + cópia independente em R2 jurisdição `eu` | ADR-006 |
| Portal do cliente | App separada, mesmo projeto Supabase, isolamento por RLS com testes obrigatórios | ADR-007 |
| Migrations | Supabase CLI, migrations versionadas, aplicação só por CI | ADR-008 |
| Testes | PGlite + pgTAP + Vitest + Playwright + casos de obrigações validados por contabilista certificado | ADR-009 |
| Backups e DR | Backups diários + dump lógico encriptado fora da Supabase; PITR opcional | ADR-011 |
| Repositório | Monorepo npm workspaces num repositório próprio do ERP | ADR-012 |

## 2. Princípios

1. [Proposta] Postgres é a fonte de verdade e a última linha de defesa: toda a tabela tem RLS desde a migration que a cria (regra já seguida no CRM).
2. [Proposta] Mudanças aditivas: nenhuma migration remove ou altera de forma incompatível uma tabela, coluna ou função usada pelo CRM sem fase de transição (expandir, migrar, contrair) e aprovação do Luiz.
3. [Proposta] Credenciais de clientes não ficam na base do ERP (ADR-004).
4. [Proposta] Regras fiscais (M06) são dados versionados com vigência, validados por contabilista certificado antes de produção; o código nunca tem prazos fiscais fixos.
5. [Proposta] Auditoria de negócio em tabelas append-only, independente de logs técnicos.
6. [Proposta] Dados pessoais e documentos em repouso só na UE.

## 3. Diagrama C4 nível 1 (contexto)

```mermaid
C4Context
  title Razão Dinâmica ERP: contexto (proposta)
  Person(equipa, "Equipa interna", "Contabilistas, gestores, administração")
  Person(cliente, "Cliente do gabinete", "Pessoa singular ou representante de pessoa coletiva")
  System(erp, "Razão Dinâmica ERP", "Backoffice e portal do cliente: clientes, obrigações, tarefas, documentos, honorários")
  System_Ext(site, "Site institucional", "razaodinamica.pt, origem de leads (fluxo atual por validar)")
  System_Ext(email, "Fornecedor de email transacional", "Brevo (em uso no CRM)")
  System_Ext(cofre, "Gestor de palavras-passe empresarial", "Bitwarden ou 1Password (decisão pendente)")
  System_Ext(contab, "Software contabilístico", "Fornecedor por identificar")
  System_Ext(fat, "Software de faturação certificado", "Emite as faturas de honorários")
  System_Ext(at, "Portal das Finanças (AT)", "Submissões feitas fora do ERP")
  System_Ext(ss, "Segurança Social Direta", "Submissões feitas fora do ERP")
  System_Ext(cal, "Calendário Microsoft 365 ou Google", "Por validar, fora do âmbito inicial")
  System_Ext(banco, "Bancos ou agregador PSD2", "Fora do âmbito inicial")

  Rel(equipa, erp, "Gere clientes, obrigações, tarefas", "HTTPS, MFA")
  Rel(cliente, erp, "Consulta pedidos, envia documentos", "HTTPS")
  Rel(site, erp, "Leads", "Por validar")
  Rel(erp, email, "Envia notificações", "HTTPS API")
  Rel(equipa, cofre, "Consulta credenciais de clientes", "App do fornecedor")
  Rel(erp, cofre, "Guarda só referência do item", "Sem API na fase inicial")
  Rel(equipa, at, "Submete e consulta", "Manual, evidência anexada no ERP")
  Rel(equipa, ss, "Submete e consulta", "Manual, evidência anexada no ERP")
  Rel(erp, fat, "Referência de documentos de honorários", "Manual ou API por validar")
  Rel(erp, contab, "Importação futura", "Por validar")
  Rel(erp, cal, "Exportação de prazos", "Futuro")
  Rel(erp, banco, "Movimentos", "Futuro")
```

## 4. Diagrama C4 nível 2 (contentores)

```mermaid
C4Container
  title Razão Dinâmica ERP: contentores (proposta)
  Person(equipa, "Equipa interna")
  Person(cliente, "Cliente do gabinete")

  System_Boundary(erp, "Razão Dinâmica ERP") {
    Container(backoffice, "Backoffice", "React + TS + Vite, SPA", "Módulos M01 a M22; evolução do CRM atual")
    Container(portal, "Portal do cliente", "React + TS + Vite, SPA", "M14; domínio próprio; só vistas e funções do portal")
    Container(http, "Camada HTTP fina", "Handlers Web standard em Vercel Functions ou Cloudflare Worker", "Gestão de contas, envio de email, integrações; única detentora da service role")
    ContainerDb(db, "Postgres (Supabase, região UE)", "Postgres + RLS + funções SQL", "Dados de todos os módulos, auditoria append-only, regras de obrigações versionadas")
    Container(auth, "Supabase Auth", "GoTrue", "Contas internas e do portal, MFA TOTP, SSO SAML opcional")
    Container(api, "Supabase Data API", "PostgREST + Realtime", "Acesso do frontend sujeito a RLS")
    Container(cron, "Supabase Cron + Queues", "pg_cron + pgmq", "Geração de obrigações e tarefas recorrentes, fila de notificações")
    ContainerDb(storage, "Supabase Storage", "Objetos com RLS", "Documentos, evidências, uploads do portal")
  }
  System_Ext(copia, "Bucket R2 jurisdição eu", "Cópia de documentos e dumps encriptados")
  System_Ext(email, "Brevo")
  System_Ext(sentry, "Sentry", "Erros, sem dados pessoais")

  Rel(equipa, backoffice, "Usa", "HTTPS")
  Rel(cliente, portal, "Usa", "HTTPS")
  Rel(backoffice, auth, "Sessão, MFA")
  Rel(portal, auth, "Sessão")
  Rel(backoffice, api, "Leitura e escrita", "JWT, RLS")
  Rel(portal, api, "Leitura e escrita limitadas", "JWT, RLS")
  Rel(backoffice, http, "Operações privilegiadas", "JWT")
  Rel(api, db, "SQL")
  Rel(cron, db, "Funções SQL idempotentes")
  Rel(cron, http, "Despacha trabalho externo", "HTTP com segredo")
  Rel(http, db, "Service role, só quando necessário")
  Rel(http, email, "Email transacional", "HTTPS API")
  Rel(backoffice, storage, "Upload e download", "URLs assinados, RLS")
  Rel(portal, storage, "Upload para a pasta do próprio cliente", "RLS")
  Rel(http, copia, "Cópia agendada", "S3 API")
  Rel(backoffice, sentry, "Erros")
```

## 5. Limites dos módulos

### 5.1 Contextos e donos

| Contexto | Módulos | Tabelas próprias (exemplos, nomes a definir) | Expõe a outros contextos |
|---|---|---|---|
| Núcleo | M18, M20, M22 | perfis (existente), papeis, permissoes, carteiras, configuracoes, auditoria | Funções `pode(modulo, operacao)`, `na_carteira(entidade)` |
| Comercial | M17 | leads, notas, eventos_leads, whatsapp_mensagens (existentes) | RPC `converter_lead_em_cliente` |
| Clientes | M02, M03 | entidades, enquadramentos (com vigência), contactos, servicos_contratados, etiquetas | Vista de ficha 360 (composição de leitura) |
| Obrigações | M05, M06, M07 | tipos_obrigacao, regras_obrigacao (versionadas), obrigacoes (instância por entidade e período), estados_obrigacao (histórico), evidencias | RPC de mudança de estado, vista do mapa mensal |
| Trabalho | M08, M09, M15 | tarefas, modelos_tarefa, recorrencias, fechos_mensais, registos_horas | Criação de tarefas a partir de obrigações |
| Documentos | M12, M13 | documentos, versoes_documento, pedidos_documentos | Ligação de documentos a obrigações e tarefas |
| Acessos | M04 | acessos (metadados: serviço, tipo de acesso, referência no cofre externo, responsável, última rotação), pedidos_acesso | Indicador "acesso disponível" na ficha 360 |
| Financeiro | M10, M11, M16 | contratos, avencas, honorarios, cobrancas, referencias_faturas | Indicadores para dashboard |
| Portal | M14 | utilizadores_portal (ligação utilizador a entidade) | Só vistas e funções com prefixo de portal |
| Leitura | M01, M19 | Vistas e vistas materializadas | Relatórios e exportações |
| Integrações | M21 | integracoes, execucoes_integracao | Adaptadores na camada HTTP |

### 5.2 Regras de fronteira

1. [Proposta] Cada tabela tem um único contexto dono; só ele escreve nela. Outros contextos chamam funções SQL do dono (por exemplo, Obrigações cria tarefas via função de Trabalho).
2. [Proposta] Funções privilegiadas ficam em schemas privados não expostos à Data API, um por contexto (seguindo o padrão `crm_private`). Tabelas expostas continuam em `public` com nomes claros. Alternativa: um schema exposto por contexto. Ver decisão pendente 6.
3. [Proposta] Efeitos assíncronos (email, integrações) saem por uma tabela de eventos (outbox) ou fila pgmq na mesma transação da mudança de estado, nunca chamados a meio da transação.
4. [Proposta] O frontend organiza código por contexto (`src/modulos/<contexto>/`), com importações entre contextos só através de um ficheiro de entrada público por módulo.
5. [Proposta] Estados do mapa mensal (Não aplicável, Pendente, A aguardar documentação, Em execução, Em revisão, Pronta para submissão, Submetida, Concluída, Em atraso, Bloqueada) são um tipo enumerado com transições permitidas definidas em tabela e validadas por trigger; preparação, submissão, aceitação e pagamento são datas e estados distintos na instância da obrigação.

## 6. Backoffice e portal: mesma app ou apps separadas

| Opção | Prós | Contras |
|---|---|---|
| A. Mesma app com rotas por papel | Um só build e deploy | Código e rotas internas chegam ao browser do cliente; maior risco de fuga por erro de rota; experiência de cliente presa ao design interno |
| B. Apps separadas, mesmo projeto Supabase (recomendada) | Bundle do portal sem código interno; domínio e política de sessão próprios; isolamento garantido por RLS; partilha de tipos e UI por pacotes | Dois deploys; RLS do portal tem de ser testado com rigor |
| C. Apps separadas e projeto Supabase separado para o portal | Isolamento físico | Sincronização de dados entre projetos, duas autenticações, custo de computação adicional (S01), consistência difícil |

[Proposta] Opção B (ADR-007). Utilizadores do portal identificados por `app_metadata` definido só pelo servidor; por omissão sem `GRANT` a tabelas internas; acesso por vistas e funções próprias; testes automáticos que tentam ler dados de outro cliente e têm de falhar.

## 7. Evolução do CRM para o ERP sem partir o que existe

[Proposta] Padrão de substituição progressiva: o CRM continua em produção a cada passo.

| Fase | Conteúdo | Garantia de não regressão |
|---|---|---|
| F0 Fundações | Repositório e estrutura (ADR-012); `supabase init`; migration de base obtida do esquema de produção com `supabase db pull` e verificada contra os ficheiros SQL soltos atuais; projeto de staging; CI com typecheck, testes PGlite atuais e `supabase db push` para staging | Nenhuma alteração funcional; os testes atuais de `crm/tests` passam sem mudanças |
| F1 Núcleo e Clientes | Matriz de permissões por módulo (estende `admin`/`gestor` e `pode_editar_leads` sem os remover); MFA obrigatório para a equipa; entidades e enquadramento; conversão de lead em cliente; importação de Excel de clientes (formato a definir quando os ficheiros estiverem disponíveis) | Papéis e flags atuais mantêm o mesmo efeito; testes de permissões existentes continuam verdes |
| F2 Mapa mensal | Catálogo e regras de obrigações versionadas (dados validados por contabilista certificado); geração mensal por cron; grelha do M05 com estados, histórico, lote e export | Funcionalidades do CRM intactas; regras só ativas em produção após validação |
| F3 Acessos e tarefas | M04 com metadados e referência ao cofre externo; M08 com recorrências | Nenhum segredo de cliente na base |
| F4 Documentos e portal | M12, M13, M14 | Testes de isolamento do portal obrigatórios no CI |
| F5 Financeiro e análise | M10, M11, M15, M16, M19, M01 | Sem emissão de fatura fiscal |

Pontos de atenção do CRM atual:
- [Facto verificado] `crm/api/utilizadores.js` aceita o domínio configurado e o URL automático da Vercel; uma mudança de alojamento obriga a rever essa validação e as variáveis `CRM_SITE_URL` e `VERCEL_URL`.
- [Facto verificado] O desenvolvimento local depende de `crm/server/local-api.js`; com a Supabase CLI local, a API local passa a apontar para a stack local em vez do projeto remoto.
- [Proposta] Migração Tailwind 3 para 4 e React 18 para 19 em passos próprios, fora das fases funcionais, com verificação visual a 375 px e 1280 px.

## 8. Repositório, ambientes e migrations

### 8.1 Estrutura proposta (ADR-012)

```
rd-erp/                      repositório privado do ERP (decisão pendente 4)
  apps/
    backoffice/              origem: crm/ (histórico preservado)
    portal/
  packages/
    ui/                      tokens de marca (navy, gold, teal, sand, IBM Plex Sans) e componentes
    dominio/                 tipos gerados da base, estados, validações partilhadas
    http/                    handlers Web standard (contas, email, integrações)
  supabase/
    config.toml
    migrations/              uma migration por alteração, nunca editada depois de aplicada
    seed.sql                 apenas dados sintéticos marcados
    tests/                   pgTAP (RLS, funções)
  tests/e2e/                 Playwright
  .github/workflows/
  docs/adr/                  ADR aprovados
  package.json               npm workspaces
```

### 8.2 Ambientes

| Ambiente | Base de dados | Frontend | Dados | Segredos |
|---|---|---|---|---|
| dev | Supabase CLI local (`supabase start`, requer Docker) | Vite local | Seed sintético | `.env.local` não versionado |
| staging | Projeto Supabase separado, região UE | Deploys de pré-visualização e ramo de staging | Só sintéticos; nunca cópia de produção sem anonimização aprovada | Próprios, diferentes de produção |
| prod | Projeto Supabase de produção, região UE | Domínio final do backoffice e do portal | Reais | Só na plataforma e no GitHub Environments com aprovação |

### 8.3 Migrations (ADR-008)

1. `supabase migration new <nome>` cria ficheiro com data e hora em `supabase/migrations` (S10).
2. Localmente: `supabase db reset` aplica tudo e corre o seed; testes pgTAP e PGlite correm a seguir.
3. Merge para o ramo principal: CI corre `supabase db push` para staging.
4. Produção: workflow manual com aprovação, `supabase migration list` para detetar divergência antes, `supabase db push` depois.
5. Alterações feitas à mão em produção são proibidas; se acontecerem, capturar com `supabase db pull` e rever (S10).
6. Migrations destrutivas seguem expandir, migrar, contrair, com aprovação do Luiz.

## 9. Custos mensais estimados

Preços públicos consultados em 2026-12-09, sem IVA. [Hipótese] Número de utilizadores internos do gestor de palavras-passe: 10 (o brief diz "poucas dezenas"; valor real por confirmar).

| Item | Cenário B (Cloudflare) | Cenário A (Vercel) | Fonte |
|---|---|---|---|
| Supabase Pro (produção, Micro coberta pelo crédito) | 25 USD | 25 USD | S01 |
| Projeto de staging (computação Micro) [Hipótese: faturado por projeto na mesma organização] | 10 USD | 10 USD | S01 |
| Alojamento | 5 USD (Workers Paid) | 20 USD (Vercel Pro, 1 lugar) | S12, S16 |
| Email Brevo Free | 0 | 0 | S25 |
| Sentry Developer | 0 | 0 | S27 |
| GitHub Actions (crédito Free) | 0 | 0 | S28 |
| R2 até 10 GB | 0 | 0 | S13 |
| **Base** | **40 USD** | **55 USD** | |
| Gestor de palavras-passe (Bitwarden Teams, 10 utilizadores) | +40 USD | +40 USD | S21 |
| **Base com cofre** | **80 USD** | **95 USD** | |
| PITR 7 dias (se RPO de minutos) | +100 USD | +100 USD | S01 |
| Opcionais: domínio próprio Supabase 10 USD; computação Small +5 USD líquidos; Sentry Team 26 a 29 USD; Brevo Starter desde 9 USD | variável | variável | S01, S27, S25 |

Alternativas para comparação: 1Password Business 7,99 EUR por utilizador (S22); Retool Business com 1 builder e 20 utilizadores internos seria 46 + 20 x 14 = 326 EUR/mês só de licenças (S30, cálculo do A06).

Notas:
- [Hipótese] Se o CRM já estiver na Vercel Pro, o custo incremental do cenário A é zero até haver mais lugares de programador.
- [Proposta] Staging poderia usar o plano Free numa organização separada (0 USD), mas sem backups automáticos (S02); limites de pausa do plano Free por validar.

## 10. Segurança (resumo)

- MFA TOTP obrigatório para utilizadores internos, imposto em RLS com políticas restritivas `aal2` (S06).
- Service role só na camada HTTP; nunca com prefixo `VITE_` (padrão já cumprido no CRM).
- Revelação de dados sensíveis registada em auditoria com motivo.
- Scrubbing de dados pessoais nos eventos enviados ao Sentry.
- Testes de RLS no CI, incluindo isolamento entre clientes do portal.
- Cabeçalhos de segurança (CSP, HSTS) definidos no alojamento.
- Revisão de acessos trimestral e acessos temporários com expiração (M18).

## 11. Decisões pendentes para o Luiz

1. Plano atual da Vercel (Hobby ou Pro) e da Supabase, e região do projeto Supabase atual. Se for Hobby, os termos não permitem uso comercial (S18).
2. Alojamento: manter Vercel (A) ou passar para Cloudflare Workers (B). Pontuações praticamente empatadas (4,00 vs 3,95).
3. Cofre M04: aprovar gestor de palavras-passe empresarial (qual) com o ERP a guardar só referências, ou exigir cofre na aplicação.
4. Repositório: criar repositório privado próprio do ERP numa organização controlada pela Razão Dinâmica, ou manter dentro de `marketingdasprent-alt/razao-dinamica` junto do site.
5. RPO e RTO alvo: 24 horas sem PITR ou minutos com PITR (100 USD/mês).
6. Organização de schemas: tabelas expostas em `public` com nomes por contexto (proposta) ou um schema exposto por contexto.
7. Se o projeto Supabase atual não estiver numa região UE, aprovar migração de região antes da F1.
8. Gabinete usa Microsoft 365 ou Google Workspace (SSO e calendários)?
9. Contabilista certificado responsável pela validação das regras do M06.
10. Fontes desta proposta a acrescentar em `01_DISCOVERY/SOURCES.md` (este agente não editou esse ficheiro por instrução da tarefa).
