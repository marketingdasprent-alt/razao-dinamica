# Decisões pendentes para o Luiz (consolidado)

Estado: Por validar (consolidação do coordenador, 2026-12-09)

Agrupadas por documento de origem. A numeração é a do documento de origem; responder pelo par documento + número.


## 01_DISCOVERY/CURRENT_STATE_ANALYSIS.md

1. Alojamento do ERP: manter Vercel (como o CRM) ou migrar para Cloudflare Workers.
2. ERP como evolução do `crm/` (mesmo código e projeto Supabase) ou aplicação nova que absorve o M17.
3. Stack de front-end do ERP: React 19 + Tailwind v4 (`tw:`) desde o início, aceitando reescrever os componentes do CRM.
4. Adoção de Supabase CLI com `supabase/migrations` e ambiente de teste antes da primeira migration do ERP.
5. Confirmar a rotação do segredo antigo do Apps Script e remover o valor do comentário em `crm/supabase-migration-notificacao-lead.sql`.
6. Manter ou retirar o envio da senha temporária por email (Brevo).
7. Criar `AGENTS.md` e mapa do projeto (skill `mapa-projeto`) antes da fase de implementação.


## 01_DISCOVERY/EXCEL_AUDIT.md

1. Entregar cópias dos três ficheiros numa pasta fora do repositório, ou indicar o caminho onde existem.
2. Confirmar o nome completo do ficheiro `mapa_mensal_conta...xlsx` e se existem versões anteriores (meses ou anos).
3. Confirmar se `Acessos Clientes.xlsx` contém palavras-passe em claro; se sim, autorizar o tratamento descrito em `MIGRATION_STRATEGY.md`.
4. Confirmar se as palavras-passe dos clientes podem ser vistas pelo agente apenas de forma mascarada (proposta por omissão: sim).


## 01_DISCOVERY/FISCAL_OBLIGATIONS_RESEARCH.md

1. Confirmar que um contabilista certificado do gabinete valida cada regra (OB-01 a OB-43) antes de produção, e quem é o responsável por essa validação.
2. Decidir se o motor usa apenas feriados nacionais ou também municipais (por cliente).
3. Decidir se a data oficial do calendário AT é importada anualmente (manual ou semiautomática) e prevalece sobre o cálculo.
4. Definir prazos internos padrão do gabinete (ex.: N dias úteis antes do prazo legal) por obrigação.
5. Confirmar se as Regiões Autónomas e os clientes com período de tributação diferente do ano civil estão no âmbito.
6. Decidir se as obrigações raras do calendário AT (Modelos 11, 13, 18, 19, 37, 38, 42 a 49, contribuições setoriais, IUC) entram no catálogo inicial como inativas.
7. Atribuir a quem registar e validar prorrogações (despachos SEAF) e com que SLA.
8. Validar as 8 obrigações [Por validar] e os artigos marcados [Por validar] dentro das linhas confirmadas.
9. Autorizar que as fontes deste documento sejam copiadas para `01_DISCOVERY/SOURCES.md` (secção A03): este agente recebeu instrução para não editar outros ficheiros.


## 01_DISCOVERY/PORTUGAL_ERP_BENCHMARK.md

1. Autorizar sessões de demo (Konta, ACCGES, Quantelis) com dados sintéticos para avaliar qualidade visual e cobertura real. Sem isso, a coluna "qualidade visual" fica por avaliar.
2. Decidir se a Razão Dinâmica aceita guardar credenciais e dados de clientes num fornecedor externo (impacto RGPD e M04).
3. As fontes deste documento devem ser copiadas para `01_DISCOVERY/SOURCES.md` (secção A04). Este agente recebeu instrução para não editar outros ficheiros, por isso essa cópia fica pendente.
4. Confirmar se as listas de nomes do pedido (Konta, ACCGES, ContaCRM) correspondem aos produtos encontrados (konta.pt, accges.pt, contacrm.pt).


## 01_DISCOVERY/PROCESS_MAPPING.md

1. Aprovar a lista de processos P01 a P11 como base para as entrevistas, ou acrescentar processos (por exemplo, consultoria e auditoria interna, que constam dos serviços do site).
2. Indicar quem é o contabilista certificado que valida o motor de obrigações (M06) e os prazos marcados **[Prazo legal a confirmar]**.
3. Autorizar o pedido dos três ficheiros Excel em versão anonimizada à equipa.
4. Confirmar se haverá entrevistas a clientes ou só à equipa interna na fase de discovery.
5. Confirmar a priorização proposta (P0: IVA, salários e SS, acessos, via M02, M04, M05 e M06 mínimo).


## 02_REQUIREMENTS/ACCEPTANCE_CRITERIA.md

1. Aprovar que os critérios de desempenho sejam verificados em staging com dados sintéticos no volume de referência (300 clientes x 25 colunas).
2. Designar quem fornece e valida os casos de teste de datas do motor (AC-M06-004.1, AC-M06-015.1).


## 02_REQUIREMENTS/BUSINESS_RULES.md

1. Validar a lista de estados do cliente e as transições de BR-004 contra o `controloClientes.xlsx` e as entrevistas.
2. "Em atraso" derivado e mostrado como indicador está decidido (BR-020). Continua pendente se o rótulo conta a partir do prazo legal ou do prazo interno (decisão pendente 1 do desenho do motor).
3. Validar com CC a regra BR-017, incluindo a conclusão com pagamento "a cargo do cliente sem confirmação".
4. Resolver a divergência entre BR-014 (técnico responsável pode concluir) e `ACCESS_CONTROL_MATRIX.md` (TC só até Pronta para submissão), e aprovar a exceção aos quatro olhos para gabinetes com um só CC (BR-015).
5. Aprovar 30 dias como duração máxima de acessos temporários (BR-011) e 5 minutos de janela de MFA para revelações (BR-034).
6. Confirmar o algoritmo e a tabela de prefixos do NIF com fonte oficial (BR-001, BR-003).
7. Aprovar os limites de lembretes ao cliente (BR-043) e quem reabre fechos (BR-033).


## 02_REQUIREMENTS/FUNCTIONAL_REQUIREMENTS.md

1. Aprovar as prioridades P0 do MVP, em particular FR-M05-019 (teclado) e FR-M05-012 (evidências) como P0.
2. Confirmar os papéis de FR-M18-001 (ver também `ACCESS_CONTROL_MATRIX.md`, decisão 1).
3. Aprovar a substituição do envio de senha temporária por convite (FR-M18-008).
4. Confirmar se FR-M02-003 deve incluir o escritório (Leiria, Linda-a-Velha, Viseu) como atributo do cliente e critério de permissão.


## 02_REQUIREMENTS/NON_FUNCTIONAL_REQUIREMENTS.md

1. Aprovar os alvos de desempenho do mapa (NFR-PERF-001 a NFR-PERF-005) e o ambiente de referência.
2. Aprovar disponibilidade de 99,5% em horário de expediente e o horário indicado.
3. Escolher RPO 24 h (sem custo adicional) ou RPO de minutos com PITR (ADR-011).
4. Aprovar o tempo de inatividade da sessão (30 minutos) e a sessão máxima de 12 h.
5. Confirmar que o telemóvel (375 px) suporta só as funções essenciais listadas em NFR-CMP-004.


## 02_REQUIREMENTS/PRODUCT_REQUIREMENTS_DOCUMENT.md

1. Aprovar o âmbito do MVP (secção 5), incluindo a antecipação do M04 por referência para a F1.
2. Aprovar a posição construir vs comprar (secção 9) e o portão G1 com demos antes de construir M05 e M06.
3. Definir quantos meses de histórico do mapa mensal migrar (EXCEL_FIELD_MAPPING, decisão 2).
4. Designar o contabilista certificado que valida regras e prorrogações (DEP-02).
5. Aprovar os alvos das métricas OBJ-01 a OBJ-08.
6. Confirmar se o MVP pode entrar em produção sem M17 conversão (fica em F2) e sem portal.
7. Aprovar a atribuição das funções sem ecrã próprio (coluna "Acolhe também" da secção 10), em particular o motor de obrigações dentro de S27.


## 02_REQUIREMENTS/TRACEABILITY_MATRIX.md

1. Aprovar a convenção de IDs de testes (`T-DB`, `T-UN`, `T-E2E`, `T-PERF`, `T-A11Y`) para a pasta `07_TESTING`.


## 02_REQUIREMENTS/USER_STORIES.md

1. Validar as histórias nas entrevistas por papel e acrescentar histórias reais (especialmente de AF e TC).
2. Confirmar quem faz a conversão de leads (US-110): o papel `gestor` atual do CRM corresponde a SG, a um papel comercial novo, ou a ambos.


## 03_ARCHITECTURE/ARCHITECTURE_PROPOSAL.md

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


## 03_ARCHITECTURE/DATABASE_ERD.md

1. Aprovar `organizacao_id` desde a primeira migration, com catálogos do motor por organização.
2. Aprovar `numeric(12,2)` em euros para todos os valores monetários.
3. Mapear os papéis atuais do CRM para a matriz: `admin` passa a AD, a SG ou a ambos? `gestor` (gestão de leads) corresponde a que papel do ERP, dado que a matriz de A08 não tem papel comercial?
4. Clientes sem NIF português (não residentes): aceitar só identificador fiscal estrangeiro, como no esboço?
5. Ativar a exigência de MFA (`aal2`) nas tabelas do ERP desde a F1, o que obriga todos os utilizadores do ERP a configurar MFA antes do primeiro acesso.
6. Contas bancárias dos clientes (necessárias para a reconciliação do fecho mensal): guardar o IBAN completo com revelação controlada, ou só a versão mascarada e o banco?
7. Confirmar com fonte oficial o algoritmo de validação do NIF (dígito de controlo e prefixos admitidos) antes de o tornar restrição definitiva.
8. Validar com jurista os prazos de retenção por entidade (secção 8), incluindo as cópias de trabalho após o fim do contrato e os 2 anos de auditoria.
9. Aprovar um schema privado único `erp_private` no MVP (em vez de um por contexto).
10. Conversão de lead em cliente: manual por RPC a partir de `Ganho` (proposta) ou automática ao mudar o lead para `Ganho`?


## 03_ARCHITECTURE/INTEGRATION_STRATEGY.md

1. O gabinete usa Microsoft 365 ou Google Workspace (email, calendário, armazenamento)?
2. Que software contabilístico e que software de faturação certificado usa o gabinete?
3. Confirmar com o contabilista certificado o procedimento oficial de acesso em representação dos clientes na AT e na Segurança Social, para reduzir o que o M04 tem de guardar.
4. Confirmar em fonte oficial as alterações ao ciclo contributivo da Segurança Social referidas na secção 3.1.
5. Aprovar que integrações bancárias ficam fora do âmbito inicial.
6. Como entram hoje os leads do site no CRM?


## 03_ARCHITECTURE/OBLIGATIONS_ENGINE_DESIGN.md

1. "Em atraso" (vermelho) conta a partir do prazo legal ou do prazo interno? Proposta: legal para "Em atraso", interno como marca âmbar.
2. Uma obrigação com pagamento a cargo do cliente pode ficar "Concluída" sem confirmação de pagamento, só com prova de envio da guia? Proposta: sim, com o valor `a_cargo_do_cliente_sem_confirmacao` visível como risco.
3. Entidade que entra a meio do mês: o gabinete assume por defeito o período que contém a data de início (proposta), e os períodos anteriores com prazo futuro só por escolha do CC?
4. Entidade desativada: as obrigações de períodos anteriores à saída ainda por cumprir ficam a cargo do gabinete até serem entregues ou transferidas? Quem decide?
5. Mapa mensal organizado por período de referência (proposta) ou por mês de prazo? Depende de ver o `mapa_mensal_conta...xlsx`.
6. Declaração de substituição: reabrir a instância concluída (proposta, com `ciclo`) ou criar instância nova ligada?
7. Segregação de funções: exigir quatro olhos (revisor diferente do preparador, validador de prorrogação diferente de quem a regista, aprovador do fecho diferente de quem o executou)? Se o gabinete tiver um só CC, permitir exceção registada?
8. Quem pode reabrir um fecho mensal: só CC, ou também gestor?
9. Limites de lembretes ao cliente (proposta: 5 lembretes, 2 dias úteis de intervalo, 09:00 a 19:00) e de email interno (10 imediatos não críticos por dia).
10. Prazos internos padrão por obrigação (retoma a decisão 4 de A03) e lembretes internos (proposta: D-3 e D-1 do interno, D-2 e D0 do legal).
11. Os emails de notificação podem conter o nome da entidade cliente, ou só um código interno?
12. Confirmar com A07 a remoção da versão da regra da chave natural da instância e "Em atraso" derivado (divergências com A06, secção 1).


## 03_ARCHITECTURE/TECHNOLOGY_COMPARISON.md

1. Qual o plano atual da Vercel e da Supabase do CRM, e em que região está o projeto Supabase? (condiciona cenário A ou B e eventual migração de região).
2. Aprovar os pesos dos critérios da secção 1.2 ou indicar outros.
3. O gabinete usa Microsoft 365 ou Google Workspace? (SSO, calendários, email).
4. Aceitar que o cofre M04 não guarda segredos na base e usa gestor de palavras-passe empresarial (opção B), ou exigir cofre na aplicação (C ou D)?
5. Objetivos de RPO e RTO: 24 horas sem PITR ou minutos com PITR (100 USD/mês)?
6. Volume previsto de emails em dias de prazo para decidir plano de email.


## 05_SECURITY_COMPLIANCE/ACCESS_CONTROL_MATRIX.md

1. Validar a lista de 8 papéis e confirmar se existem outras funções reais no gabinete (ex.: recursos humanos ou processamento salarial).
2. Confirmar se a equipa trabalha por carteira de clientes ou se todos tratam de todos (muda o âmbito "c").
3. Definir se o Administrador é uma pessoa técnica externa ou um sócio (afeta a segregação de funções e o break-glass).
4. Decidir se o CC vê a rentabilidade (M16) dos clientes da sua carteira.
5. Decidir se o admin do cliente vê no portal o registo de acessos e revelações do gabinete ao seu cliente.
6. Definir o limite de valor para aprovação de notas de crédito e abates (M11).
7. Aprovar a duração máxima de 30 dias para acessos temporários.


## 05_SECURITY_COMPLIANCE/CREDENTIAL_VAULT_DESIGN.md

1. Aprovar a regra "delegação oficial primeiro; senhas só como exceção com autorização escrita do cliente".
2. Escolher o gestor externo (Bitwarden ou 1Password, região UE) após teste e cotação; ou rejeitar a opção B e aprovar o esforço da opção de recurso.
3. Confirmar com um CC do gabinete que operações de cada cliente ficam cobertas pela nomeação de CC, subutilizadores, autorizações e representação na SS Direta, e quais exigem mesmo a senha principal.
4. Validar com jurista a questão dos termos de utilização dos portais oficiais e o texto da autorização escrita do cliente.
5. Aprovar o plano de saída do Excel e a data limite para a sua eliminação.
6. Decidir se a reconciliação de eventos do gestor com as justificações do ERP é automática (API, custo de plano superior possível) ou manual na fase 1.


## 05_SECURITY_COMPLIANCE/GDPR_ASSESSMENT.md

1. Contratar ou consultar jurista de proteção de dados para validar papéis, bases legais, prazos e necessidade de AIPD e de encarregado.
2. Confirmar se o gabinete faz processamento salarial (muda T03 e as categorias especiais).
3. Aprovar a realização de AIPD para M04, M12 a M14 e M15/M16 antes do desenvolvimento destes módulos.
4. Aprovar o modelo de contrato de subcontratação (art. 28.º) a anexar aos contratos de clientes, incluindo a autorização geral de subcontratantes ulteriores.
5. Decidir a política sobre cópias de trabalho do gabinete após o fim do contrato com um cliente (devolver e apagar, ou conservar com fundamento a validar).
6. Confirmar região UE para Supabase e para as funções servidor e escolher entre Vercel e Cloudflare.
7. Decidir sobre indicadores individuais de produtividade em M15 e M16 (impacto na AIPD e na informação aos colaboradores).


## 05_SECURITY_COMPLIANCE/SECURITY_ARCHITECTURE.md

1. Aprovar ASVS L2 como alvo geral e L3 para cofre, papéis, auditoria e funções privilegiadas.
2. Aprovar MFA obrigatório para toda a equipa desde o primeiro dia (TOTP na fase 1, passkeys na fase 2).
3. Confirmar plano Supabase (algumas funcionalidades de sessão e proteção de senhas podem depender do plano; Por validar) e região UE.
4. Aprovar orçamento para teste de intrusão externo antes da abertura do portal e do cofre.
5. Definir RPO e RTO aceitáveis para o gabinete.
6. Escolher fornecedor de email transacional (Brevo atual ou outro) e aceitar a mudança do fluxo de senha temporária para link de uso único.


## 05_SECURITY_COMPLIANCE/THREAT_MODEL.md

1. Confirmar onde existem hoje cópias do `Acessos Clientes.xlsx` (pastas, email, cloud, papel) para dimensionar R-01.
2. Confirmar número de colaboradores e se existem carteiras de clientes por pessoa (afeta R-05 e a matriz de acessos).
3. Aprovar a escala de prioridade (P0 a P3) usada nesta matriz para alinhar com o backlog.
4. Confirmar plataforma de alojamento alvo (Vercel atual ou Cloudflare Workers) para fechar o modelo das funções servidor.


## 08_DATA_MIGRATION/DATA_QUALITY_REPORT.md

1. Entregar os ficheiros para permitir as medições.
2. Aprovar os limiares propostos na secção 3 ou indicar outros.
3. Indicar quem corrige à mão os clientes com NIF inválido ou duplicado antes da carga.


## 08_DATA_MIGRATION/EXCEL_FIELD_MAPPING.md

1. Entregar os três ficheiros (ver `EXCEL_AUDIT.md`).
2. Indicar se a migração histórica do mapa mensal deve cobrir só o período corrente ou também meses anteriores (quantos).
3. Indicar se o estado histórico "feito" deve ser migrado como Concluída ou ficar com um estado de legado a rever.


## 08_DATA_MIGRATION/MIGRATION_STRATEGY.md

1. Aprovar o modelo do cofre (M04) antes de migrar qualquer segredo, ou confirmar que nenhum segredo migra e se usa só representação delegada.
2. Definir o período histórico do mapa mensal a migrar.
3. Definir a duração da corrida paralela e a janela de rollback.
4. Indicar quem aprova a tabela cor para estado e os mapeamentos de estados.
5. Indicar o contabilista certificado que valida o catálogo de obrigações migrado.
