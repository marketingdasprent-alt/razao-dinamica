Estado: Proposto

# Revisão técnica independente (RD-01)

Revisor: A12 Independent Technical Reviewer. Data: 2026-12-09. Âmbito: `RD-ERP/` pastas 00 a 05, 07 (exceto este ficheiro), 08 e raiz. Método: verificação direta nos ficheiros, sem confiar nos resumos dos autores. Limites: não corri Postgres nem PGlite (o `node_modules` do CRM não estava acessível a esta sessão), não abri o protótipo no browser (só análise estática e `node --check`), não consultei fontes externas de novo. Tudo o que está abaixo como [Facto verificado] foi visto em ficheiro ou calculado nesta revisão.

## 1. Verificações objetivas

### 1.1 Linha `Estado:` (verificação 1)
[Facto verificado] 58 ficheiros `.md` em `RD-ERP/` (antes deste). Todos têm `Estado:` na 1.ª ou 3.ª linha com valor válido (Confirmado, Proposto, Por validar, Bloqueado), alguns com nota entre parêntesis (DESIGN_SYSTEM, INFORMATION_ARCHITECTURE, MOCKUPS/README, SCREEN_INVENTORY, USER_FLOWS, OPEN_DECISIONS, SOURCES, RD-01_BRIEF). Nenhum fora do formato. Bloqueados: EXCEL_AUDIT, EXCEL_FIELD_MAPPING, DATA_QUALITY_REPORT.

### 1.2 Travessões e codificação (verificação 2)
[Facto verificado] `grep` por travessão longo e curto em todos os ficheiros de `RD-ERP/` fora do briefing: 0 ocorrências. Padrões de mojibake (`Ã£`, `â€`, `Â `, caractere de substituição): 0 ocorrências.

### 1.3 Entregáveis obrigatórios (verificação 3)
[Facto verificado] Existem todos os pedidos: raiz (MASTER_PLAN, CONTEXTO, DECISOES, CHANGELOG); 00 (EXECUTIVE_SUMMARY, PROJECT_CHARTER, MASTER_ROADMAP, DECISION_REGISTER, RISK_REGISTER); 01 (os 7); 02 (os 7); 03 (os 5 mais `ADR/` com 12 ADR); 04 (DESIGN_SYSTEM, INFORMATION_ARCHITECTURE, SCREEN_INVENTORY, USER_FLOWS, `MOCKUPS/`, `PROTOTYPE/`); 05 (os 5); 07 (QA_STRATEGY, TEST_MATRIX e este ficheiro); 08 (os 3). Extras úteis: OPEN_DECISIONS, OBLIGATIONS_ENGINE_DESIGN, `schema-preliminar.sql`, `tools/*.py`.
Em falta (registado, como pedido): `06_IMPLEMENTATION`, `09_DEPLOYMENT`, `10_USER_DOCUMENTATION` existem como pastas vazias (o Git não as regista). `MOCKUPS/` só tem README, sem imagens (o responsável não forneceu mockups).

### 1.4 Referências cruzadas (verificação 4)
[Facto verificado] Script sobre todos os `.md`: 496 caminhos de ficheiro citados entre acentos graves; todos resolvem exceto referências a ficheiros do repositório fora de `RD-ERP/` apresentadas de forma abreviada (`api/utilizadores.js`, `tools/audit_excel.py`), a `AGENTS.md`/`CLAUDE.md`/`DECISIONS.md`/`docs/CONTEXTO.md` (citados como inexistentes, correto) e a `validar_pglite.mjs` (harness que vive só no scratchpad do A07, não está no repositório: ver A-03). Este ficheiro é citado antes de existir (esperado).
IDs: todos os IDs citados existem onde são definidos. Contagem distinta citada contra definida: FR 200/200, BR 43/43, US 74/74, NFR 74/74 (nomes `NFR-xxx-nnn`), AC 168/168, OB 43/43, DR 35/35, DA 11/11, RK 24/24, R 26/26 (R-01 a R-25 mais R-01b), ADR 12/12. Zero IDs órfãos em amostra bem acima das 40 pedidas.
Contagens dos resumos conferem: 200 FR (77 P0, 55 P1, 50 P2, 18 P3), 74 NFR, 43 BR, 74 US, 168 AC, 26 tabelas no esboço SQL (26 `create table`, 27 `enable row level security` porque `perfis` já existe), 26 riscos de segurança e 24 de projeto, 35 decisões pendentes, 32 ecrãs (32 linhas em SCREEN_INVENTORY).
Cobertura de rastreio: [Facto verificado] 87 FR (18 P0) não aparecem na `TRACEABILITY_MATRIX.md` (A-09); 55 FR P1 não têm teste atribuído na `TEST_MATRIX.md` (âmbito declarado: só P0, ver A-11); todos os FR P0 e P1 têm critérios de aceitação.

### 1.5 Contradições (verificação 5)
Ver achados A-01 a A-13. Resumo do que conferiu sem contradição: estados do mapa (9 persistidos mais "Em atraso" derivado, igual em FR-M05-003, BR-020, ERD, SQL, OBLIGATIONS_ENGINE_DESIGN, DESIGN_SYSTEM, `data.js`; 10 apresentados como no briefing); fases F0 a F4 (PRD, ROADMAP, EXECUTIVE_SUMMARY: F1 14 ecrãs, F2 9, F3 8, mais S21 = 32); hospedagem condicional Vercel ou Cloudflare (ADR-003, ARCHITECTURE_PROPOSAL, TECHNOLOGY_COMPARISON 4,00 contra 3,95, EXECUTIVE_SUMMARY, DR-17); retenção de auditoria 2 anos (BR-032, GDPR, ERD, SEC_ARCH); sessão 30 min e 12 h (DR-26, NFR-SEC-007, DESIGN_SYSTEM, SEC_ARCH); janela MFA de 5 min (vault, BR-034, SEC_ARCH).
Contraste e cores: [Facto verificado] recalculei os 10 estados do mapa, teal, gold, ink-3, line-strong e feedback com a fórmula WCAG; todos os valores de DESIGN_SYSTEM.md 4.1 coincidem com os hex de `styles.css` (NA 6,82, PE 8,96, AD 6,70, EX 7,18, RV 7,40, PS 6,20, SU 7,17, OK 5,62, AT 6,41, BL 13,09; teal sobre branco 4,34; gold sobre branco 2,23, sobre navy 7,81). Sem divergência.

### 1.6 Fontes (verificação 6)
[Facto verificado] Extração de todos os URLs dos documentos contra `SOURCES.md`: 156 URLs em SOURCES; só 4 URLs citados fora dele (2 do fornecedor accges em PORTUGAL_ERP_BENCHMARK, WCAG 2.2 em NFR, endpoint da API Brevo em TECHNOLOGY_COMPARISON). Amostra de 15 afirmações externas, todas com fonte: preço TOConline 9 EUR (F2); MFA por telefone 75 USD/mês (S01); Vercel Pro 20 USD (S16); Workers 5 USD (S12); PITR 100 USD (S01, S02); Bitwarden PM 4 e 6 USD (S21); 1Password 7,99 EUR (S22); Konta até 15 clientes (F17); Cegid Fiscal Automation (F8); TaxDome por cliente (F35); ASVS 5.0 (F-01 SEC_ARCH); NIS2 DL 125/2025 (SEC_ARCH); RGPD 72 h (F-01 GDPR); conservação 10 anos CIRC 123.º (F-06); Modelo 22 prorrogado por despacho 81/2026-XXV (F01 a F03, F23). Prazos do protótipo (`data.js`) coincidem com OB-01, 03, 04, 08, 11, 12, 13, 15, 28, 29 do FISCAL_OBLIGATIONS_RESEARCH. Fragilidade: várias fontes fiscais foram só lidas via excerto de pesquisa (FISCAL F07, F10, F16 a F23; o próprio documento avisa) e o SOURCES está marcado `Confirmado` (A-14).

### 1.7 Segurança e RGPD (verificação 7)
[Facto verificado] Consistente com o `schema-preliminar.sql`: `acessos_referencias` só tem metadados e `ref_externa` (sem colunas de senha ou login, comentário e CHECK nas linhas 587 a 616); `acessos_pedidos_revelacao` append-only com `aal2` e justificação; `auditoria_eventos` append-only por trigger; RLS ativada nas 26 tabelas mais `perfis`; política restritiva transversal `sessao_equipa_valida()` (MFA `aal2`, não portal, ativo) em 25 tabelas. Nenhum segredo em claro previsto no desenho. Falhas no desenho: A-01, A-02, A-08, A-16.
Excel de acessos: [Facto verificado] MIGRATION_STRATEGY secção 6 e CREDENTIAL_VAULT_DESIGN secção 7 tratam as senhas sem as copiar para o repositório (nunca em tabelas, relatórios ou ficheiros intermédios; `audit_excel.py` só devolve contagens, hash com sal aleatório por execução, mascara NIF; plano de saída com rotação junto dos clientes e eliminação das cópias). Ressalva: a secção 6.2 e 6.5 admite uma carga para um "cofre do M04" que contradiz a decisão de cofre externo (A-07).

### 1.8 Protótipo (verificação 8)
[Facto verificado] `node --check app.js` e `node --check data.js`: sem erros. 32 rotas `s01-...` a `s32-...` definidas, mais `index` e `estados`; nomes iguais aos de SCREEN_INVENTORY. Todos os `#/...` literais em `app.js`, `data.js` e `index.html` apontam para rotas existentes (diferença de conjuntos vazia). Sem URLs externas (`http`, `@import`, `url()` ausentes), sem `fetch`, sem segredos; NIF sintéticos começam por 999 e falham o dígito de controlo de propósito; emails `.invalid`; faixa "Protótipo com dados sintéticos" fixa; o campo de mensagem do portal rejeita textos com "senha" ou "password". Fonte IBM Plex não é carregada (documentado em DESIGN_SYSTEM). Falta só higiene: A-18, A-19.

### 1.9 Documentos Bloqueados e conteúdo dos Excel (verificação 9)
[Facto verificado] EXCEL_AUDIT, EXCEL_FIELD_MAPPING e DATA_QUALITY_REPORT declaram o bloqueio, marcam todas as linhas como [Hipótese] ou deixam valores por preencher ("nenhum número foi estimado"). Pesquisa por colunas, folhas, cores ou conteúdo atribuído aos Excel nos restantes documentos: nenhuma afirmação sem marca. O único ponto de atrito é conceptual (identificador de login e cofre), em A-07.

## 2. Tabela de achados

Severidade: P0 crítico (bloqueia tudo), P1 elevado (corrigir antes de código do módulo afetado), P2 moderado, P3 melhoria. Não há P0: não encontrei no conjunto documental nenhuma falha que impeça decidir o arranque de RD-02. O risco crítico operacional R-01 (senhas em claro no Excel) continua aberto por natureza e depende de DR-01 e DR-02.

| ID | Sev. | Documento e linha | Evidência | Recomendação |
|---|---|---|---|---|
| A-01 | P1 | `03_ARCHITECTURE/schema-preliminar.sql:738-767` (`na_carteira`, `pode`); `ACCESS_CONTROL_MATRIX.md` secção 6; BR-034 | `na_carteira()` devolve verdadeiro também por acesso temporário e `pode()` usa-o no ramo dos papéis (linha 766). Um acesso temporário limitado a `modulos=[M05]`, `operacoes=[V]` dá ao beneficiário todas as permissões do seu papel nesse cliente (incluindo editar, aprovar e a operação `R` do M04). Contradiz "revelação só se explicitamente incluída" (matriz secção 6) e BR-034 ("com revelação incluída"). Mesmo padrão na linha 1037 (política de `acessos_temporarios`). | `na_carteira` só deve contar a carteira em `cliente_equipa`; o acesso temporário deve ser avaliado apenas no segundo ramo, com módulo e operação. Adicionar teste negativo por papel (T-DB). |
| A-02 | P1 | `schema-preliminar.sql:776` e secção 11 (linhas 983-1126); ADR-007; THREAT_MODEL R-02 | `erp_private.portal_tem_cliente()` está definida e nunca usada. A restritiva `sessao_equipa_valida()` exclui o portal de todas as tabelas de negócio e não há política permissiva para o portal em nenhuma delas (só `portal_membros`). O esboço diz demonstrar "o isolamento por cliente" mas não há nenhuma tabela de negócio isolada; R-02 (P0) não é demonstrável. | Acrescentar ao esboço pelo menos uma tabela do portal (obrigações em estado resumido, ou documentos) com política `portal_tem_cliente(cliente_id)` e o teste cruzado com dois clientes antes da F3. Corrigir a frase do cabeçalho da secção 7. |
| A-03 | P2 | `03_ARCHITECTURE/DATABASE_ERD.md:899`; `schema-preliminar.sql` | [Facto verificado] "Validação com Postgres real não executada"; o harness `validar_pglite.mjs` está no scratchpad do A07 e não no repositório. Nenhuma das garantias de RLS, `exclude using gist`, triggers e vista foi executada. | Antes de RD-03, executar o esboço em PGlite ou Postgres local com `btree_gist` e guardar o harness em `03_ARCHITECTURE/tools/`. Até lá, tratar o SQL como não validado. |
| A-04 | P2 | `BUSINESS_RULES.md:52,60` (BR-012, BR-020); `DATABASE_ERD.md:17-20` | Marcadas [Decisão aprovada pela coordenação] / [Decisão aprovada] (orquestração). O `DECISION_REGISTER.md` diz que só é aprovado o que o briefing declara (DA-01 a DA-11) e mantém DR-15 pendente sobre a mesma matéria. O briefing lista "Em atraso" como estado do M05; derivá-lo é um desvio razoável mas é decisão do Luiz. | Trocar para [Proposta] e ligar a DR-15; quando o Luiz responder, passar a [Decisão aprovada] com referência. |
| A-05 | P2 | `ADR/ADR-005-motor-recorrencias.md:13`; `TECHNOLOGY_COMPARISON.md:189` (secção 9) | Os dois descrevem a restrição única com a versão da regra; `schema-preliminar.sql:28`, ERD (D1), BR-012 e OBLIGATIONS_ENGINE_DESIGN usam `(cliente_id, tipo_obrigacao_id, periodo_codigo)` sem versão. Risco real: duas instâncias para o mesmo período quando a regra muda. | Atualizar ADR-005 e a secção 9 da comparação para a chave sem versão, ou registar a divergência no próprio ADR. |
| A-06 | P2 | `ADR-011-backups-dr.md:15`; `TECHNOLOGY_COMPARISON.md:272` contra `NON_FUNCTIONAL_REQUIREMENTS.md:37` (NFR-AVL-004), `SECURITY_ARCHITECTURE.md:154`, `TEST_MATRIX.md:114` | RTO: 4 horas úteis nos primeiros dois, 8 horas nos restantes e no teste de restauro. | Uniformizar (proposta: 4 h úteis, o mais exigente) e alinhar o teste T-DB-NFR-AVL-004. Decisão de DR-21. |
| A-07 | P2 | `MIGRATION_STRATEGY.md:121,124`; `EXCEL_FIELD_MAPPING.md:70-71`; contra `ADR-004`, `CREDENTIAL_VAULT_DESIGN.md` secções 1, 7 e 4.4, `DATABASE_ERD.md` D3, `schema-preliminar.sql:588` | A migração prevê "migrar para o cofre do M04" com "ferramenta dedicada que lê o Excel, encripta e grava", e o mapeamento tem `identificador_login` como campo de acesso. O cofre aprovado em desenho é externo, o ERP não recebe segredos nem logins e a introdução dos segredos residuais faz-se diretamente no gestor, fora do pipeline de importação. Quem implementar a migração pode criar o cofre interno que o desenho rejeita. | Reescrever as secções 6.2 e 6.5 da migração: segredos nunca passam pelo ERP nem por ferramenta de importação; só metadados para `acessos_referencias`. Remover `identificador_login` do mapeamento ou marcá-lo "fora do ERP". |
| A-08 | P2 | `schema-preliminar.sql:895` (`auditar`); `SECURITY_ARCHITECTURE.md:105` (C-LOG-03); `GDPR_ASSESSMENT` T09 | C-LOG-03 exige lista branca; o trigger faz redação por lista negra de 5 chaves (`iban`, `password`, `senha`, `token`, `secret`) e grava `antes` e `depois` com a linha completa (NIF, emails, contactos de `clientes`) durante 2 anos, com IP. Chaves como `niss`, `identificador`, `ref_externa` ou um campo livre passam. | Auditar só campos listados por tabela (lista branca) ou guardar apenas `campos_alterados` mais hash. Documentar o IP como dado pessoal na AIPD. |
| A-09 | P2 | `02_REQUIREMENTS/TRACEABILITY_MATRIX.md` | 87 dos 200 FR não aparecem na matriz, incluindo 18 P0: FR-M01-003, FR-M01-010, FR-M02-009, FR-M02-011, FR-M03-007, FR-M05-002, 007, 013, 016, 017, 019, FR-M06-006, 015, FR-M07-002 a 004, FR-M20-002, 003. A cadeia é montada por necessidade (Q e P), não por requisito. | Acrescentar secção "Por FR" gerada por script a partir de FUNCTIONAL_REQUIREMENTS e TEST_MATRIX, para que o rastreio seja completo para P0 e P1. |
| A-10 | P2 | `BUSINESS_RULES.md:54` (BR-014); `ACCESS_CONTROL_MATRIX.md:44` e secção 8 (linha 103) | Divergência conhecida e já listada (DR-28, QA_STRATEGY 56): BR-014 deixa o técnico responsável concluir; a matriz limita o TC a "até Pronta para submissão" e a segregação exige segundo utilizador. Também afeta AC-M05-004.2 e os testes de transição. Não tem outra contradição escondida: a origem é única. | Decidir antes de escrever a máquina de estados (decisão do Luiz com o CC). Proposta de redação única: TC leva a Pronta para submissão; Submetida e Concluída por quem tem permissão de submeter. |
| A-11 | P3 | `07_TESTING/TEST_MATRIX.md:12` | Só 77 FR P0 e 49 NFR P0 têm teste; os 55 FR P1 só têm AC. Declarado, mas o PRD fala em "77 P0 e 55 P1" como MVP. | Estender a TEST_MATRIX aos P1 do MVP antes de RD-04. |
| A-12 | P3 | `ACCESS_CONTROL_MATRIX.md:43` (M04, operação `R`) contra ADR-004 ("sem revelação dentro do ERP") | A operação `R` no M04 significa "pedir acesso e receber a ligação", não revelar valores (vault 4.3). A legenda da matriz diz "revelar segredo". Fonte de mal-entendidos para o implementador. | Redefinir `R` no M04 como "pedir revelação (ligação ao gestor externo)". |
| A-13 | P3 | `CREDENTIAL_VAULT_DESIGN.md:55` (linha Custo, "preços não pesquisados") contra ADR-004 e TECHNOLOGY_COMPARISON 168 e 303 | Os preços de Bitwarden e 1Password existem em S21 e S22. | Remover a frase "não pesquisados" e citar S21 e S22. |
| A-14 | P3 | `01_DISCOVERY/SOURCES.md:3,88,114`; vários documentos | `Estado: Confirmado` num ficheiro onde parte das fontes só foi lida via excerto de pesquisa; notas obsoletas "este agente não editou SOURCES.md, devem ser copiadas"; 4 URLs citados fora do SOURCES (accges x2, WCAG, Brevo). | Passar a `Por validar`, apagar as notas obsoletas, juntar os 4 URLs. |
| A-15 | P3 | `SOURCES.md` (todas as secções) | Cinco esquemas de IDs com colisão: `F01` (fiscal), `[F1]` (benchmark), `F-01` (vault, GDPR, SEC_ARCH, THREAT), `S01` (tecnologia), `I01`. `F-01` significa fontes diferentes em cada documento. | Prefixar por documento (FISC-, ERPB-, VAULT-, GDPR-, SEC-, TEC-, INT-). |
| A-16 | P3 | `schema-preliminar.sql` (`ref_externa` linha 601, `ambito`, `plataforma_detalhe`, `justificacao_texto`) | Campos de texto livre podem receber segredos: a regex de `ref_externa` aceita qualquer sequência alfanumérica de 200 caracteres (também uma senha). O vault prevê só um aviso de interface. | Verificação no servidor (padrões, entropia, prefixos esperados da ref) e teste T-MIG-M04-R01 também sobre estes campos. |
| A-17 | P3 | Texto desatualizado: EXECUTIVE_SUMMARY:75,90; CHARTER:44; CONTEXTO:15; CHANGELOG:18; MASTER_PLAN:23,25 | Dizem "em escrita por outro agente" para documentos já concluídos (DATA_DICTIONARY, 04, 07) e "revisão pendente" (agora existe). | Atualizar no fecho da RD-01 e preencher a secção 16 do EXECUTIVE_SUMMARY. |
| A-18 | P3 | `04_DESIGN_SYSTEM/PROTOTYPE/app.js:189,227,254,277,507,516,539,563,573,589,604` | Cabeçalhos de comentário com numeração de ecrãs antiga (ex.: "Painel (S04)", "Equipa e carga (S22)", "Cofre (S15)"), diferente da lista oficial (S03, S22, S07). Só comentários, mas enganam quem mantiver o protótipo. | Corrigir os comentários para a numeração oficial. |
| A-19 | P3 | `PROTOTYPE/data.js:89-99`; ecrãs S08 e S10 | Os prazos fiscais usados na grelha e no calendário não levam etiqueta de "ilustrativo" no próprio ecrã (só S27 tem o aviso, `app.js:458`). A faixa global diz dados sintéticos, mas os prazos são os reais de OB-xx. | Acrescentar chip "prazos ilustrativos, por validar por CC" em S08 e S10. |
| A-20 | P3 | Raiz de `RD-ERP/`: `06_IMPLEMENTATION`, `09_DEPLOYMENT`, `10_USER_DOCUMENTATION`; `MOCKUPS/` | Pastas vazias (não ficam no Git) e MOCKUPS sem imagens. | Acrescentar um `README.md` de uma linha em cada pasta vazia ("por iniciar, RD-0x") para que existam no repositório. |

Contagem: P0 0, P1 2, P2 8, P3 10. Total 20.

## 3. Notas (0 a 10)

Escala: 10 só com validação externa ou execução comprovada; nada neste conjunto está validado pelo CC, pelo gabinete ou em execução, por isso não há notas acima de 8.

| Dimensão | Nota | Evidência |
|---|---|---|
| Cobertura funcional | 7 | 22 módulos, 200 FR com AC (todos os P0 e P1), 32 ecrãs com protótipo, 43 obrigações pesquisadas. Desconta: 87 FR fora do rastreio (A-09), sem requisitos reais dos Excel, regras fiscais sem validação CC. |
| Adequação à operação real | 4 | Os três Excel, os mockups e as entrevistas não existem; todo o mapeamento é [Hipótese] (EXCEL_FIELD_MAPPING). O desenho segue o briefing, não a prática do gabinete. É a maior lacuna. |
| UX | 6 | 32 ecrãs navegáveis, 8 estados de sistema, teclado e foco documentados. Não testado com utilizadores nem por mim no browser; prazos sem etiqueta ilustrativa (A-19). |
| Consistência visual | 8 | Tokens do documento iguais a `styles.css`; mais de 20 contrastes recalculados coincidem; fonte da marca não embebida (documentado). |
| Segurança | 6 | Desenho forte: cofre por referência, MFA `aal2` imposto em RLS, append-only, break-glass, plano de saída do Excel. Mas A-01 e A-02 (P1), A-08, e nada executado (A-03). |
| Arquitetura | 7 | Monólito modular coerente, ADR com alternativas e pontuações, hospedagem condicional honesta. Desconta ADR-005 desatualizado (A-05), RTO (A-06) e dependência de planos Vercel e Supabase por conhecer. |
| Integridade dos dados | 6 | Restrições e `exclude using gist`, chave natural, histórico append-only, hashes e idempotência previstos; SQL nunca corrido (A-03); migração bloqueada; contradição sobre o cofre na migração (A-07). |
| Escalabilidade | 6 | Volumes de um gabinete pequeno (dezenas a centenas de clientes) são compatíveis; vista `obrigacoes_mapa` e índices previstos; NFR de desempenho sem baseline medido. |
| Manutenibilidade | 7 | Convenções, dicionário gerado por script, migrations versionadas (ADR-008), monorepo proposto; IDs de fontes colidem (A-15) e há texto obsoleto (A-17). |
| Conformidade | 6 | RGPD tratado com seriedade (papéis responsável e subcontratante, AIPD, retenções com fontes). Pendentes: jurista, CC, AIPD, termos dos portais AT e SS, DPAs. Prazos fiscais com fonte, mas parte via excerto de pesquisa. |
| Testabilidade | 6 | Estratégia por camadas, matriz de teste de todos os P0, protótipo de dados sintéticos, casos T01 a T25 do motor. Sem P1 (A-11), sem execução, divergência BR-014 por resolver antes dos testes de transição (A-10). |
| Viabilidade | 6 | Roteiro RD-02 a RD-08 com critérios de entrada, custos estimados e fontes. Depende de decisões abertas (12 bloqueantes), plano da Vercel e da Supabase, disponibilidade de um CC para validar regras. |

## 4. Parecer

**GO CONDICIONAL, restrito a RD-02 e à F0 (fundações, repositório, CI, staging, baseline do CRM).** **NO-GO para código de produção de M04 (cofre), M05 (mapa mensal) e M06 (motor)** até cumprir as condições abaixo. Não recomendo iniciar o desenvolvimento definitivo dessas áreas com os riscos R-01 (senhas em claro, ação operacional do Luiz, independente do código) e R-02 (isolamento do portal, ver A-02) por resolver. Concordo com o parecer provisório do EXECUTIVE_SUMMARY (secção 17) e acrescento as condições C-1 a C-3.

Condições:
1. C-1 [A-01, A-02, A-03]: corrigir `pode()`/`na_carteira()`, acrescentar uma tabela de portal isolada e executar o esboço SQL com testes negativos por papel e por tenant antes de RD-03.
2. C-2 [A-07]: alinhar migração e mapeamento com o cofre externo (ERP sem segredos nem logins) antes de qualquer ensaio de migração.
3. C-3 [A-04, A-10, A-05]: o Luiz decide DR-15 e a divergência BR-014; atualizar ADR-005; só então escrever a máquina de estados do M05.
4. C-4: DR-01 (entregar os três Excel, auditados com `audit_excel.py` fora do repositório), DR-02 (confirmar senhas em claro e iniciar saída do Excel), DR-07 (CC que valida regras), DR-17 e DR-18 (hospedagem, planos e região Supabase), DR-25 (cofre), DR-27 (papéis e carteiras), DR-29 (jurista e AIPD).
5. C-5: tratar a rotação das senhas do Excel de acessos como ação independente do ERP, a começar já.

## 5. Correções rápidas (sem decisão do Luiz)

1. A-17: atualizar os textos "em escrita" e "pendente" no EXECUTIVE_SUMMARY, CONTEXTO, CHANGELOG, MASTER_PLAN e CHARTER.
2. A-14: apagar as notas obsoletas de SOURCES.md, juntar os 4 URLs em falta e mudar o `Estado` para `Por validar`.
3. A-13: retirar "preços não pesquisados" do CREDENTIAL_VAULT_DESIGN e citar S21 e S22.
4. A-18: corrigir os comentários de secção do `app.js` para a numeração oficial.
5. A-19: acrescentar o chip "prazos ilustrativos, por validar por CC" a S08 e S10.
6. A-20: criar README de uma linha em `06_IMPLEMENTATION`, `09_DEPLOYMENT` e `10_USER_DOCUMENTATION`.
7. A-05: atualizar ADR-005 e a secção 9 de TECHNOLOGY_COMPARISON para a chave natural sem versão (alinha com o ERD, já adotado no SQL).
8. A-06: uniformizar o RTO como "4 h úteis, por validar (DR-21)" nos quatro documentos.
9. A-12: redefinir a operação `R` do M04 na legenda da matriz de acessos.
10. A-09: gerar a secção "Por FR" da TRACEABILITY_MATRIX por script a partir dos FR, AC e testes existentes.

## Atualização pós-revisão (2026-12-09)

- A-01 [Corrigido no esboço, por executar]: `erp_private.na_carteira()` passou a contar só `cliente_equipa`. O acesso temporário é avaliado apenas no segundo ramo de `pode()`, com módulo e operação explícitos.
- A-02 [Corrigido no esboço, por executar]: nova vista `public.portal_obrigacoes` (dono do esquema, filtra por `portal_tem_cliente()`, estado simplificado [Proposta]). A tabela base continua inacessível ao portal. Os 5 testes negativos a correr antes da F3 estão listados em comentário no fim da secção 11 do SQL.
- Limite: o SQL continua sem ser executado (A-03). Estas correções não alteram o parecer: GO condicional só para RD-02 e F0, até haver execução com testes negativos por papel e por cliente.
