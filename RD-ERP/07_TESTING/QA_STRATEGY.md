Estado: Proposto

# Estratégia de qualidade do Razão Dinâmica ERP

Agente: A11 QA & Risk Engineer. Data: 2026-12-09. Complementa `TEST_MATRIX.md` (requisito para teste). Base: `03_ARCHITECTURE/ADR/ADR-009-estrategia-testes.md`, `02_REQUIREMENTS/ACCEPTANCE_CRITERIA.md`, `NON_FUNCTIONAL_REQUIREMENTS.md`, `05_SECURITY_COMPLIANCE/THREAT_MODEL.md`, `03_ARCHITECTURE/OBLIGATIONS_ENGINE_DESIGN.md`, `08_DATA_MIGRATION/MIGRATION_STRATEGY.md`.

## 1. Princípios

1. [Proposta] O risco dita o esforço: o que expõe dados de clientes (RLS, cofre, auditoria) e o que produz prazos fiscais (motor M06) tem testes obrigatórios e bloqueantes; o resto segue a pirâmide.
2. [Facto verificado] Nenhum código do ERP existe ainda. Todos os testes aqui são planeados; o único código testável hoje é o CRM (`crm/tests`, `node:test` com PGlite, ADR-009).
3. Nenhuma regra fiscal vai para produção sem casos validados por contabilista certificado (CC), conforme ADR-009 e BR-023. O QA não valida a exatidão fiscal: verifica que a implementação reproduz os casos que o CC aprovou.
4. Só dados sintéticos fora de produção (secção 9). Nunca copiar dados reais de clientes, nem o conteúdo dos Excel, para staging, CI ou protótipos.
5. Cada requisito P0 tem pelo menos um teste (`TEST_MATRIX.md`); um defeito corrigido ganha um teste de regressão antes do fecho.

## 2. Pirâmide de testes

[Proposta, sobre ADR-009] Proporção alvo por número de testes [Hipótese a rever com dados reais de CI]: cerca de 60% base de dados e unitários, 30% componentes e integração, 10% ponta a ponta.

| Camada | ID | Ferramenta (ADR-009) | Corre | Foco |
|---|---|---|---|---|
| SQL, RLS, funções e triggers, rápido | `T-DB` | node:test + PGlite (mantém os testes do CRM) | Cada push | Restrições, transições, idempotência, auditoria, políticas por papel |
| RLS e funções na stack real | `T-DB` | pgTAP via `supabase test db` | Cada pull request | Políticas com `auth.uid()` e `aal2` reais, roles `anon`, `authenticated`, `service_role`, `btree_gist` |
| Lógica TS e componentes | `T-UN` | Vitest + Testing Library | Cada push | Cálculo de prazos, validação de NIF, formatos PT-PT, escape de fórmulas |
| Jornadas e isolamento | `T-E2E` | Playwright contra staging com dados sintéticos, a 1280 px e 375 px | Antes de promover a produção; subconjunto por pull request | Fluxos P0, permissões visíveis, MFA, exportações |
| Desempenho | `T-PERF` | Playwright e carga sintética em staging | Por fase e antes de produção | Mapa 300 x 25, lote de 100, geração mensal |
| Acessibilidade | `T-A11Y` | axe em Playwright + revisão manual com teclado e leitor de ecrã | axe em CI; manual por fase | WCAG 2.2 AA (NFR-ACC) |
| Migração e segurança operacional | `T-MIG`, `T-SEC` | Scripts de reconciliação, scanners, checklist ASVS | Por ensaio de migração; por fase | Secções 5 e 6 |

Limite conhecido [Facto verificado, ADR-009 e `TECHNOLOGY_COMPARISON.md`]: PGlite emula `auth` e não é a Supabase real; por isso as políticas críticas têm também versão pgTAP. Quando houver diferença de resultado entre PGlite e pgTAP, prevalece o pgTAP.

## 3. RLS e isolamento entre clientes

Ameaças: R-01b, R-02, R-03, R-05, R-13 (`THREAT_MODEL.md`); requisitos NFR-SEC-002, NFR-SEC-003, FR-M18-002, FR-M18-004.

1. **Cobertura por construção.** Um teste de CI lê o catálogo do Postgres e falha se existir tabela em `public` sem RLS ativa ou sem pelo menos uma política (`T-DB-NFR-SEC-002`), e se uma política não chamar a função única de autorização (`T-DB-M18-004`). Corre em cada migration, incluindo as do CRM.
2. **Matriz gerada.** A partir de `05_SECURITY_COMPLIANCE/ACCESS_CONTROL_MATRIX.md` gera-se, para cada papel (AD, SG, CC, TC, AF, AU, PA, PU), módulo e operação (V, C, E, A, D, X, R), um caso: células com acesso passam; cada célula «sem acesso» tem um teste de recusa (NFR-SEC-003). A geração evita que a matriz e os testes divirjam; a fonte do teste é o ficheiro, não a memória de quem o escreve.
3. **Dois clientes sintéticos.** Dados com os clientes X e Y, dois CC com carteiras separadas, um TC de apoio, um utilizador de portal por cliente. Para cada tabela com `cliente_id`: leitura, inserção, atualização e eliminação cruzadas (sessão de X sobre linhas de Y) devem devolver zero linhas ou erro. Inclui `INSERT` com `cliente_id` de outro cliente, `UPDATE` que muda `cliente_id` e FK compostas `(cliente_id, organizacao_id)`.
4. **Carteira com datas.** Carteira terminada ontem não vê; acesso temporário expirado não vê; acesso temporário sem `R` não revela (BR-011, BR-034).
5. **Sessão.** Sessão `aal1` recusada em todas as tabelas do ERP (política restritiva); conta desativada perde acesso de imediato (FR-M18-007, R-08).
6. **Elevação.** Alterar o próprio papel, escrever em `utilizador_papeis`, forjar claims de metadata e chamar `security definer` com parâmetros de outro utilizador devem falhar (R-13). Revisão manual de cada função `security definer` com `search_path` vazio.
7. **Segredos.** O teste de CI de nomes proibidos de coluna (`senha`, `password`, `secret`, `pwd`, `pin`) corre em cada migration (FR-M04-002, BR-035).
8. **Portal.** Mesmo antes de o portal existir (M14 é P2), as políticas de `portal_membros` e o isolamento por `cliente_id` são testados na fase RD-03; os testes E2E de URL direto, identificadores adivinhados e cache entram quando o portal for construído (ADR-007, ADR-009).
9. **Critério mínimo (ADR-009):** cada política tem um teste positivo e um negativo.

## 4. Motor de obrigações (M06) e prazos: golden tests

Ameaça: R-14 (estados e prazos adulterados) e o risco de prazo fiscal errado. Requisitos: FR-M06-003, -004, -006 a -011, -013, -015, FR-M05-004 a -006, FR-M22-004.

1. **Casos golden em dados, não em código.** Cada caso é uma linha de uma tabela versionada no repositório: ID do caso, versão da regra testada, perfil fiscal sintético (campos de `cliente_perfil_fiscal`), período de referência, serviços contratados, feriados e prorrogações em vigor, e resultado esperado (obrigações geradas, fases, prazo legal efetivo e origem, prazo interno). O teste unitário percorre a tabela; o teste de base de dados corre os mesmos casos contra a geração em SQL para garantir que as duas implementações coincidem.
2. **Valores esperados vêm do CC.** O QA não preenche datas fiscais. Cada caso leva `validado_por` (CC), data e fonte (URL e data de consulta, FR-M06-018). Casos por validar ficam marcados `por_validar` e bloqueiam a publicação da regra (FR-M06-015, BR-023). Exemplo de formato com campos por preencher: `caso G-001 | regra IVA-trimestral v1 | perfil: [por validar] | período: [por validar] | prazo legal esperado: [por validar pelo CC]`.
3. **Cobertura mínima de dimensões**, a fechar com o CC: tipo de entidade, regime IVA e periodicidade, existência de trabalhadores, serviços contratados, cliente que entra ou sai a meio do período (BR-041, BR-006), perfil alterado a meio do ano (BR-028), prorrogação (BR-025) e prazo oficial publicado, fim de semana e feriado nacional e municipal, regra transversal de agosto (FR-M06-007), mudança de hora em `Europe/Lisbon`, mês de fevereiro e ano bissexto.
4. **Propriedades**, além dos exemplos: gerar duas vezes não cria duplicados (chave natural cliente, tipo, período, FR-M06-011); instância Submetida ou Concluída nunca é recalculada (FR-M06-013); só regra publicada gera (FR-M06-009); versão publicada imutável (FR-M06-002); validador diferente do autor (FR-M06-010); prazo legal efetivo = prorrogado, depois oficial, depois calculado (FR-M06-007, coluna gerada).
5. **Regressão por ano.** Qualquer alteração de regra reexecuta todos os golden do ano de referência; uma divergência não aprovada pelo CC bloqueia a publicação (FR-M06-015). Alteração de feriados ou de prorrogações também.
6. **Máquina de estados do mapa.** Matriz completa estado origem x estado destino x papel (BR-013, BR-014, tabela de transições em `obrigacoes_transicoes_permitidas`): as permitidas passam, todas as restantes são recusadas, incluindo alteração direta de `estado` por papéis aplicacionais (trigger `proteger_estado_obrigacao`). «Em atraso» é derivado: teste de que nunca é persistido e de que o indicador aparece para o prazo legal e para o prazo interno de forma distinta (BR-020).
7. **Concorrência.** Duas sessões na mesma célula: a segunda é recusada com o valor atual (BR-022); lote de 100 células com algumas inválidas aplica as válidas e lista as recusadas (BR-021).
8. [Hipótese] Divergência conhecida a resolver antes de escrever os testes de transição: BR-014 (técnico responsável pode concluir) contra `ACCESS_CONTROL_MATRIX.md` (TC só até Pronta para submissão), `BUSINESS_RULES.md` decisões pendentes 4.

## 5. Migração de dados: reconciliação

[Por validar] Todo o conteúdo desta secção depende dos três Excel (`Acessos Clientes.xlsx`, `controloClientes.xlsx`, `mapa_mensal_conta...xlsx`), indisponíveis na máquina. Não se inventam colunas nem volumes. Ver `08_DATA_MIGRATION/MIGRATION_STRATEGY.md` e `EXCEL_FIELD_MAPPING.md` (todos os campos são [Hipótese]).

1. **Ensaios em staging** com cópias anonimizadas ou sintéticas com a mesma forma que os ficheiros reais; a primeira carga com dados reais só depois de dois ensaios limpos e de autorização do Luiz.
2. **Reconciliação em quatro níveis** (`T-MIG`): contagens (linhas lidas, importadas, rejeitadas, com motivo, soma igual ao total); chave (NIF único; reimportar o mesmo ficheiro não altera nada, BR-038); campo a campo numa amostra estratificada com dupla verificação por duas pessoas (R-24); totais por dimensão (clientes por estado, por responsável, por regime; células do mapa por estado e por obrigação).
3. **Mapa mensal.** Estados do Excel sem distinção de fases («feito») migram para um estado de legado a rever (BR-039); o teste confirma que nenhum é promovido a Concluída sem evidência. Cada instância migrada guarda `lote_importacao_id` e `origem_importacao` para rastrear a origem.
4. **Acessos.** O teste `T-MIG-M04-R01` verifica que nenhuma coluna migrada contém segredo, que só entram metadados e referências, que os acessos sem delegação ficam `a_migrar_para_delegacao` (FR-M04-011) e que existe inventário assinado das cópias do Excel e prova da sua eliminação segura (R-01).
5. **Rejeitados** em relatório descarregável com linha, campo e motivo; nunca descartados em silêncio. Dados pessoais do relatório só visíveis a quem importou.
6. **Retorno.** Ensaio de reversão do lote (`lotes_importacao`) e verificação de que as linhas importadas se removem sem tocar em registos criados à mão.
7. **Aceitação.** Reconciliação 100% explicada (cada diferença com causa e decisão) e assinatura do responsável do gabinete antes de retirar um Excel de uso.

## 6. Segurança

Referências: OWASP ASVS L2 para toda a aplicação e L3 para M04, M18, M20 e funções privilegiadas (NFR-SEC-001, `T-SEC-NFR-SEC-001`); OWASP Top 10:2025, em que A01 Broken Access Control continua em primeiro lugar e A03 passou a Software Supply Chain Failures [F-02 do `THREAT_MODEL.md`, consultado em 2026-12-09].

| Área | Verificação | Quando |
|---|---|---|
| Controlo de acesso (A01) | Secção 3; testes de IDOR por URL e API em cada rota com `cliente_id` | Cada pull request |
| Autenticação e sessão | MFA TOTP obrigatório (NFR-SEC-004), expiração 30 min e 12 h (NFR-SEC-007), reautenticação para revelar e exportar, links de definição de senha de uso único (R-18), sem testes cognitivos (NFR-ACC-008) | Por fase |
| Injeção e entrada | Parâmetros SQL só por RPC e consultas parametrizadas; testes com cargas maliciosas nos campos de texto livre; validação de ficheiros (tipo, tamanho, `Content-Disposition: attachment`, R-17) | Cada pull request |
| Fórmulas em Excel | Exportações escapam `=`, `+`, `-`, `@` (NFR-SEC-011, R-23); importações lêem só valores | Cada alteração de exportação |
| Cabeçalhos e XSS | CSP restritiva, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'` em todas as rotas (NFR-SEC-008, R-12) | Cada pull request (teste em staging) |
| Segredos | Scanner no repositório e no bundle; nada com prefixo público; service role só no servidor (NFR-SEC-005, R-04) | Cada push |
| Cadeia de fornecimento (A03) | Lockfile, instalação por `ci`, análise de vulnerabilidades em cada pull request, correção de críticas em 7 dias (NFR-SEC-009, P1), revisão de dependências novas (R-25) | Cada pull request |
| Dados e região | Base, ficheiros e cópias na UE; TLS 1.2 ou superior (NFR-SEC-010) | Por fase, por inspeção da configuração |
| Auditoria | Append-only para todos os papéis, mesma transação (secção 3 do `TEST_MATRIX.md`, FR-M20) | Cada migration |
| Teste de intrusão | Antes da produção do MVP e anual (NFR-SEC-012, P1); âmbito mínimo: RLS, cofre, portal, upload | Fase RD-05 |
| Logs | Sem segredos nem dados pessoais (NFR-OBS-001, R-07) | Cada pull request |

## 7. Acessibilidade

Alvo WCAG 2.2 AA (NFR-ACC-001) em backoffice e portal.

1. **Automático:** axe em Playwright sobre cada ecrã e estado de sistema (Loading, Empty, Erro, Sem permissões, Confirmação, Sucesso, Dados indisponíveis, Sessão expirada, do brief) a 1280 px e 375 px; falha bloqueia o pull request em violações sérias ou críticas.
2. **Manual por fase** (NFR-ACC-011): teclado puro em todas as jornadas P0; leitor de ecrã (um à escolha em Windows e um em iOS ou macOS, [Hipótese] a confirmar); zoom 200% e redução de movimento.
3. **Mapa mensal (S08):** padrão de grelha acessível com setas, Home, End, Page Up e Page Down, Enter e Escape (NFR-ACC-004); foco nunca tapado por cabeçalho fixo (NFR-ACC-005); nenhum estado só por cor e contraste das 10 cores de estado sobre o fundo (NFR-ACC-002, -003), medido por ferramenta e não por inspeção visual; resultado de lote anunciado em região viva (NFR-ACC-009, P1).
4. **Arrastar:** cada kanban e reordenação de colunas tem alternativa por botões ou menu (NFR-ACC-006); alvos com pelo menos 24 x 24 px (NFR-ACC-007).
5. Resultado das revisões manuais guardado como relatório datado por fase; defeitos com severidade segundo a secção 12.

## 8. Desempenho

Alvos de `NON_FUNCTIONAL_REQUIREMENTS.md` secção 1 (p95): mapa 300 x 25 interativo em menos de 2,0 s com cache e 3,5 s frio; filtro em menos de 300 ms; mudança de estado em menos de 500 ms; lote de 100 em menos de 3 s; lista de clientes em menos de 300 ms; ficha em menos de 1,5 s; geração mensal de 300 clientes em menos de 60 s, idempotente.

1. **Volume sintético** (secção 9): 300 clientes, 25 tipos de obrigação, 12 meses de histórico (cerca de 90 000 instâncias) mais transições e auditoria, gerado por script determinístico. [Hipótese] Os valores 300 e 25 vêm dos NFR; a dimensão real do gabinete está por confirmar.
2. **Medição:** no mínimo 30 execuções por cenário, em staging com a mesma região e plano do alvo, cache frio e quente separados; relatório com p50, p95 e máximo. Sem medições em máquina de desenvolvimento.
3. **Cenários:** carga inicial do mapa; filtros e pesquisa; deslocamento com virtualização a 60 fps (NFR-PERF-002); transição simples e em lote; simultaneidade de 5 a 10 utilizadores na mesma grelha [Hipótese]; geração mensal durante utilização; exportação 300 x 25 (NFR-PERF-006, P1); importação de 500 linhas (NFR-PERF-012, P1).
4. **Custo das políticas RLS** é o risco principal do mapa (`DATABASE_ERD.md` secção 13): comparar planos de execução com e sem funções de autorização em `erp_private`, com os índices de `DATABASE_ERD.md` secção 6.
5. **Orçamento de JavaScript** do ecrã inicial abaixo de 350 KB comprimidos (NFR-PERF-011, P1), verificado no CI.
6. Sem cumprir um alvo P0, a fase não fecha, salvo exceção registada pelo Luiz.

## 9. Dados de teste sintéticos

1. **Regras:** nenhum dado real de cliente, colaborador ou Excel em CI, staging ou protótipos (brief, regra 4). Marcar visivelmente os dados como sintéticos (prefixo no nome, por exemplo `TESTE`).
2. **NIF sintético:** gerado com o dígito de controlo correto por função de teste, e conjuntos de NIF inválidos; evitar NIF que possam pertencer a pessoas reais (usar gerador, não exemplos copiados). O algoritmo do NIF é «A CONFIRMAR COM FONTE OFICIAL (AT)» no esboço SQL; o conjunto de testes acompanha a confirmação.
3. **Gerador determinístico** (semente fixa) em `RD-ERP/` ou no futuro repositório de código: organização única mais, para testes de isolamento, uma segunda organização; 300 clientes com mistura de tipos de pessoa, regimes de IVA e periodicidades, estados, carteiras e etiquetas; perfis fiscais com histórico; instâncias em todos os 10 estados; prorrogações e feriados; acessos como referências fictícias (`ref_externa` sem relação com itens reais); eventos de auditoria.
4. **Papéis:** uma conta sintética por papel (AD, SG, CC, TC, AF, AU, PA, PU) mais variantes (sem MFA, desativada, acesso temporário válido e expirado).
5. **Casos adversos:** nomes com acentos e apóstrofos, NIF duplicados, strings que começam por `=`, `+`, `-`, `@`, textos muito longos, datas limite (29 de fevereiro, mudança de hora), valores monetários com `numeric(12,2)`.
6. **Contas de teste de produto** só em ambientes de desenvolvimento e staging; credenciais nunca no repositório. O ambiente de produção nunca recebe dados sintéticos.
7. **Isolamento de ambientes:** staging é um projeto separado; o restauro de backup (NFR-AVL-005, P1; NFR-AVL-003 e -004, P0) corre num terceiro projeto descartável.

## 10. Não regressão do CRM

FR-M17-001, FR-M18-012, NFR-MNT-004. A suite `crm/tests/*.test.mjs` corre sem alterações em cada fase e em cada pull request que toque em migrations; falhar bloqueia a promoção. Teste adicional `T-DB-M18-012` confirma que `admin`, `gestor` e `pode_editar_leads` mantêm o mesmo efeito em leads, notas e atividade. Verificação manual a 375 px e 1280 px de Dashboard, Leads (tabela e Kanban), ficha, Chats, Atividade e Utilizadores.

## 11. Critérios de entrada e de saída por fase

[Proposta] As fases RD-02 a RD-08 não estão definidas noutro documento do RD-ERP. Mapeei-as sobre as fases F0 a F4 de `PRODUCT_REQUIREMENTS_DOCUMENT.md` e de `ARCHITECTURE_PROPOSAL.md`: RD-02 = F0; RD-03 e RD-04 e RD-05 repartem o MVP F1 (núcleo, motor e mapa, acessos e migração); RD-06 = F2; RD-07 = F3; RD-08 = F4. A numeração real depende do Luiz.

Critérios comuns de saída em todas as fases: `crm/tests` verdes; todos os testes `T-DB` e `T-UN` da fase verdes; E2E P0 da fase verdes em staging; axe sem violações sérias; verificação a 375 px e 1280 px; nenhum defeito de severidade 1 ou 2 aberto (secção 12); matriz atualizada (requisito sem teste não fecha a fase).

| Fase | Âmbito | Entrada | Saída |
|---|---|---|---|
| RD-02 Fundações (F0) | Repositório, `supabase init`, staging, CI, baseline do schema | ADR-008, ADR-009 e ADR-012 aprovados; projeto de staging criado | CI com typecheck, lint, PGlite, pgTAP e scanner de segredos; testes de CI de RLS em todas as tabelas, de nomes proibidos e de cabeçalhos HTTP; baseline do schema igual ao de produção; `crm/tests` verdes sem alterações; gerador de dados sintéticos funcional |
| RD-03 Núcleo | M18 papéis, carteiras, MFA; M20 auditoria; M02 e M03; M22 listas; M17 não regressão | RD-02 fechada; matriz de acessos aprovada; mapeamento `admin`/`gestor` para papéis aprovado | Matriz de recusa gerada e verde; testes de dois clientes verdes; MFA `aal2` imposto; auditoria append-only na mesma transação; validação de NIF com suite de casos; E2E de criar, editar, arquivar cliente; PERF de lista e ficha dentro dos alvos |
| RD-04 Motor e mapa | M06, M05, M07, M01 | RD-03 fechada; ao menos um CC nomeado; lista de obrigações do MVP com fonte; desenho da grelha (S08) validado | Golden validados pelo CC para todas as regras do MVP publicadas, regressão do ano verde; máquina de estados completa; concorrência e lote; mapa 300 x 25 dentro dos alvos PERF; A11Y do mapa (teclado, contraste, sem só cor) manual e automático |
| RD-05 Acessos e migração (fecho do MVP) | M04 por referência, importação Excel, exportação, ensaios de migração, retirada dos Excel | Os três Excel disponíveis e auditados (`EXCEL_AUDIT.md`); decisão do gestor de senhas (ADR-004); plano de saída do Excel | Reconciliação 100% explicada em dois ensaios; teste de ausência de segredos; inventário e eliminação de cópias do Excel; checklist ASVS L2 e L3; teste de intrusão sem achados críticos ou altos abertos; restauro cronometrado dentro de RPO e RTO aprovados; assinatura do responsável |
| RD-06 Operação (F2) | M08, M09, M12, M13, M10, M17 onboarding, M19, M21 email | MVP em produção estável; P1 desta fase com AC definidos | Testes P0 e P1 da fase; documentos em bucket privado com URLs curtas (R-09); testes de fecho e reabertura (BR-033); lembretes com limites (BR-043); E2E do ciclo mensal completo |
| RD-07 Financeiro e portal (F3) | M11, M15, M16, M14 | AC de M11 a M16 escritos (hoje sem AC); decisão de portal (ADR-007) | Testes de isolamento do portal obrigatórios no CI (dois clientes, URL direto, convites R-16); confirmação de que nenhum documento fiscal é emitido (BR-030); rentabilidade com casos calculados à mão por quem a vai usar; portal utilizável a 375 px |
| RD-08 Integrações e otimização (F4) | M21 integrações, relatórios agendados, P3 | Classificação de integrações aprovada; autorizações do fornecedor obtidas | Integrações em ambiente de teste do fornecedor, nunca em produção de clientes; webhooks autenticados por assinatura (R-19); sondas de disponibilidade e alertas (NFR-OBS-005); revisão anual do teste de intrusão agendada |

## 12. Gestão de defeitos e portões de qualidade

1. [Proposta] Severidade 1: exposição de dados entre clientes ou de segredos, perda ou corrupção de dados, prazo fiscal calculado errado em produção, auditoria adulterável. Severidade 2: bloqueio de uma jornada P0, regressão do CRM, violação de acessibilidade crítica no mapa. Severidade 3: degradação com contorno. Severidade 4: cosmético.
2. Severidade 1 ou 2 abertas impedem a promoção a produção. Defeito de severidade 1 em produção abre incidente e entra no registo de incidentes (RGPD, `GDPR_ASSESSMENT.md`).
3. Todo o defeito corrigido leva teste de regressão do mesmo tipo da camada onde devia ter sido apanhado.
4. Relatório por fase com: testes planeados e executados, falhas, estado da matriz (P0 cobertos), defeitos abertos por severidade, riscos P0 do modelo de ameaças e seu estado, desvios aprovados.

## Decisões pendentes para o Luiz

1. Aprovar a distribuição das fases RD-02 a RD-08 (secção 11), que mapeei sobre F0 a F4 por não existir definição noutro documento.
2. Indicar o contabilista certificado que valida os casos golden e o prazo de resposta; sem ele, nenhuma regra do M06 se publica (BR-023).
3. Aprovar a extensão `T-MIG` e `T-SEC` da convenção de IDs (`TEST_MATRIX.md` secção 1).
4. Disponibilizar os três Excel (ou confirmar que não existem) para definir a reconciliação de migração e os testes de importação.
5. Aprovar os portões de severidade da secção 12 e a regra de que Severidade 1 ou 2 abertas bloqueiam a produção.
6. Confirmar a dimensão real do gabinete (clientes, colaboradores, utilizadores simultâneos) para fixar o volume dos testes de desempenho (300 x 25 vem dos NFR).
7. Decidir sobre o teste de intrusão externo antes do MVP (NFR-SEC-012 é P1): orçamento e fornecedor.
8. Resolver a divergência BR-014 contra a matriz de acessos (técnico pode concluir?) antes de escrever os testes da máquina de estados.
