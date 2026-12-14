Estado: Proposto

# Requisitos não funcionais do Razão Dinâmica ERP

Agente: A01 Chief Product Architect. Data: 2026-12-09.

Convenções: ID `NFR-<área>-nnn`; prioridade P0 a P3 com o mesmo significado de `FUNCTIONAL_REQUIREMENTS.md`. Todos os valores numéricos são [Proposta] e precisam de aprovação. Volumes de referência [Hipótese], usados só para dimensionar: 300 clientes ativos, 25 tipos de obrigação visíveis por mês, 25 utilizadores internos, 5 anos de histórico (cerca de 300 x 25 x 12 x 5 = 450 000 instâncias). O volume real do gabinete é desconhecido.

Ambiente de referência para medições: portátil de escritório com 8 GB de RAM, Chrome estável atual, ligação de 20 Mbit/s com 50 ms de latência, base de dados em região UE. Medição no percentil 95 (p95) em staging com dados sintéticos do volume de referência.

## 1. Desempenho

| ID | Requisito | Alvo | Prioridade |
|---|---|---|---|
| NFR-PERF-001 | Mapa mensal com 300 clientes x 25 colunas: tempo até a grelha estar interativa, a partir da navegação | Menos de 2,0 s p95 (carga inicial com cache de aplicação); menos de 3,5 s p95 a frio | P0 |
| NFR-PERF-002 | Deslocamento na grelha do mapa (vertical e horizontal) | 60 imagens por segundo sem quebras visíveis; renderização virtualizada de linhas e colunas | P0 |
| NFR-PERF-003 | Aplicar filtro ou pesquisa no mapa (300 x 25) | Menos de 300 ms p95 | P0 |
| NFR-PERF-004 | Mudança de estado de uma célula até confirmação do servidor | Menos de 500 ms p95; atualização otimista imediata com reversão em caso de erro | P0 |
| NFR-PERF-005 | Ação em lote sobre 100 células | Menos de 3 s p95, com indicador de progresso | P0 |
| NFR-PERF-006 | Exportação Excel do mapa 300 x 25 | Menos de 5 s p95 | P1 |
| NFR-PERF-007 | Lista de clientes (300) com pesquisa por nome ou NIF | Resultado em menos de 300 ms p95 | P0 |
| NFR-PERF-008 | Abertura da ficha 360 (separador Resumo) | Menos de 1,5 s p95 | P0 |
| NFR-PERF-009 | Geração mensal de instâncias para 300 clientes | Menos de 60 s; idempotente; sem bloquear a utilização | P0 |
| NFR-PERF-010 | Propagação de alterações em tempo real entre utilizadores | Menos de 2 s p95 | P1 |
| NFR-PERF-011 | Orçamento de JavaScript do backoffice na primeira carga | Menos de 350 KB comprimido no ecrã inicial; módulos carregados por rota | P1 |
| NFR-PERF-012 | Importação de 500 linhas de Excel de clientes (validação e pré-visualização) | Menos de 10 s | P1 |

## 2. Disponibilidade, continuidade e recuperação

Base: `05_SECURITY_COMPLIANCE/SECURITY_ARCHITECTURE.md` (RPO 24 h, RTO 8 h, por validar) e `03_ARCHITECTURE/ADR/ADR-011-backups-dr.md`.

| ID | Requisito | Alvo | Prioridade |
|---|---|---|---|
| NFR-AVL-001 | Disponibilidade mensal em horário de expediente (dias úteis, 08h00 a 20h00, hora de Lisboa) | 99,5% [Proposta] | P0 |
| NFR-AVL-002 | Disponibilidade reforçada nos 3 dias úteis antes de prazos legais principais | Sem janelas de manutenção planeadas nesses dias | P0 |
| NFR-AVL-003 | RPO (perda máxima de dados) | 24 h no MVP com backups diários e dump lógico encriptado fora do fornecedor; minutos se for aprovado PITR (ADR-011) [Por validar] | P0 |
| NFR-AVL-004 | RTO (tempo máximo de reposição) | 8 h [Por validar] | P0 |
| NFR-AVL-005 | Teste de restauro | Trimestral, documentado, para um projeto separado | P1 |
| NFR-AVL-006 | Modo de contingência | Exportação diária do mapa do mês corrente e da lista de clientes em ficheiro encriptado acessível aos SG, para trabalhar se o ERP estiver indisponível perto de um prazo | P1 |
| NFR-AVL-007 | Indisponibilidade do gestor de palavras-passe externo | Procedimento de emergência de `CREDENTIAL_VAULT_DESIGN.md` secção 4.8 | P1 |

## 3. Segurança

Base: `05_SECURITY_COMPLIANCE/SECURITY_ARCHITECTURE.md` (controlos por secção do ASVS), `ACCESS_CONTROL_MATRIX.md`, `CREDENTIAL_VAULT_DESIGN.md`, `THREAT_MODEL.md`.

| ID | Requisito | Alvo | Prioridade |
|---|---|---|---|
| NFR-SEC-001 | Nível de verificação OWASP ASVS | L2 para toda a aplicação; L3 para M04, M18, M20 e funções privilegiadas do servidor | P0 |
| NFR-SEC-002 | Autorização na base de dados | Todas as tabelas com políticas de acesso desde a migration que as cria; nenhuma tabela exposta sem política | P0 |
| NFR-SEC-003 | Testes de autorização | Para cada célula "sem acesso" da matriz de acessos, um teste automático que confirma a recusa; testes cruzados entre dois clientes sintéticos para o portal | P0 |
| NFR-SEC-004 | MFA | TOTP obrigatório para papéis de equipa, imposto na própria política de acesso; reautenticação para revelações e exportações | P0 |
| NFR-SEC-005 | Segredos de máquina | Só no servidor; nunca em variáveis com prefixo público do cliente; nunca no repositório | P0 |
| NFR-SEC-006 | Segredos de clientes | Fora da base do ERP (BR-035) | P0 |
| NFR-SEC-007 | Sessões | Expiração por inatividade de 30 minutos [Proposta] e sessão máxima de 12 h; terminação global ao desativar conta | P0 |
| NFR-SEC-008 | Cabeçalhos HTTP | CSP restritiva, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'` | P0 |
| NFR-SEC-009 | Dependências | Análise automática de vulnerabilidades em cada pull request; correção de vulnerabilidades críticas em 7 dias | P1 |
| NFR-SEC-010 | Dados em repouso e em trânsito | Só região UE para base, ficheiros e cópias; TLS 1.2 ou superior | P0 |
| NFR-SEC-011 | Importação e exportação | Validação de tipo e tamanho de ficheiros; proteção contra injeção de fórmulas em exportações Excel (valores iniciados por `=`, `+`, `-`, `@` escapados) | P0 |
| NFR-SEC-012 | Teste de intrusão | Antes da produção do MVP e anual | P1 |

## 4. Acessibilidade

Referência: W3C, Web Content Accessibility Guidelines (WCAG) 2.2, https://www.w3.org/TR/WCAG22/ (referência normativa; a consolidação em `01_DISCOVERY/SOURCES.md` é feita pelo coordenador). Números dos critérios a confirmar na fonte durante a revisão de design.

| ID | Requisito | Alvo | Prioridade |
|---|---|---|---|
| NFR-ACC-001 | Conformidade geral | WCAG 2.2 nível AA em todos os ecrãs do backoffice e do portal | P0 |
| NFR-ACC-002 | Estados por cor | Nenhum estado do mapa comunicado só por cor: texto abreviado ou ícone com nome acessível | P0 |
| NFR-ACC-003 | Contraste | Texto 4,5:1; texto grande e componentes de interface 3:1, incluindo as cores de estado sobre o fundo da célula | P0 |
| NFR-ACC-004 | Teclado | Todas as funções operáveis por teclado; grelha do mapa com padrão de grelha acessível (setas, Home, End, Page Up, Page Down, Enter, Escape) | P0 |
| NFR-ACC-005 | Foco | Indicador de foco visível e nunca escondido por cabeçalhos fixos ou painéis laterais | P0 |
| NFR-ACC-006 | Arrastar | Toda a ação de arrastar (kanban, reordenar colunas) tem alternativa sem arrastar | P0 |
| NFR-ACC-007 | Tamanho de alvos | Alvos interativos com pelo menos 24 x 24 px CSS | P0 |
| NFR-ACC-008 | Autenticação | Login e MFA sem testes cognitivos; permitir colar e gestores de senhas | P0 |
| NFR-ACC-009 | Leitores de ecrã | Mudanças de estado e resultados de lote anunciados por regiões vivas | P1 |
| NFR-ACC-010 | Movimento | Respeitar `prefers-reduced-motion` | P1 |
| NFR-ACC-011 | Verificação | Testes automáticos de acessibilidade em CI e revisão manual com teclado e leitor de ecrã antes de cada fase | P1 |

## 5. Língua e localização (PT-PT)

| ID | Requisito | Alvo | Prioridade |
|---|---|---|---|
| NFR-I18N-001 | Língua | Toda a interface, mensagens de erro, emails e exportações em Português de Portugal; sem travessão como separador | P0 |
| NFR-I18N-002 | Datas e horas | Formato `dd/mm/aaaa` e 24 h; fuso `Europe/Lisbon` para prazos e registos apresentados; armazenamento em UTC | P0 |
| NFR-I18N-003 | Números e moeda | Vírgula decimal, espaço como separador de milhares, `1 234,56 €` | P0 |
| NFR-I18N-004 | Ordenação | Ordenação alfabética com regras portuguesas (acentos) | P1 |
| NFR-I18N-005 | Textos externalizados | Textos num catálogo próprio para revisão de linguagem sem alterar código | P1 |
| NFR-I18N-006 | Terminologia | Glossário único (estados, fases, papéis) usado em interface, exportações e documentação | P0 |

## 6. Compatibilidade de browsers e dispositivos

| ID | Requisito | Alvo | Prioridade |
|---|---|---|---|
| NFR-CMP-001 | Browsers | As duas últimas versões estáveis de Chrome, Edge, Firefox e Safari | P0 |
| NFR-CMP-002 | Desktop primeiro | Experiência completa a partir de 1280 px de largura | P0 |
| NFR-CMP-003 | Tablet | 768 a 1279 px: todas as funções disponíveis; mapa com deslocamento horizontal e primeira coluna fixa | P1 |
| NFR-CMP-004 | Telemóvel (375 px) | Sem quebra de layout nem deslocamento horizontal da página; funções essenciais: dashboard, pesquisa de cliente, ficha resumo, lista de prazos, mudar estado de uma instância, pedir acesso. O mapa completo apresenta-se como lista por cliente | P1 |
| NFR-CMP-005 | Verificação visual | Cada alteração visual verificada a 375 px e 1280 px | P0 |
| NFR-CMP-006 | Portal do cliente | Totalmente utilizável a 375 px (clientes usam telemóvel para enviar documentos) [Hipótese] | P2 |

## 7. Observabilidade

| ID | Requisito | Alvo | Prioridade |
|---|---|---|---|
| NFR-OBS-001 | Erros de interface e servidor | Captura centralizada com remoção de dados pessoais e lista branca de campos (C-LOG-03) | P0 |
| NFR-OBS-002 | Tarefas agendadas | Cada execução (geração de instâncias, cálculo de atrasos, expiração de acessos) regista início, fim, resultado e número de registos; falha gera alerta para AD e SG | P0 |
| NFR-OBS-003 | Registos estruturados | JSON com identificador de pedido, utilizador (identificador interno), operação, duração; sem segredos nem conteúdo de documentos | P1 |
| NFR-OBS-004 | Métricas de produto | Tempos de carga do mapa e de mudança de estado medidos em produção | P1 |
| NFR-OBS-005 | Monitorização externa | Verificação de disponibilidade a cada 5 minutos com alerta | P1 |

## 8. Auditabilidade

| ID | Requisito | Alvo | Prioridade |
|---|---|---|---|
| NFR-AUD-001 | Cobertura | Toda a criação, alteração, transição de estado, revelação, exportação, importação, alteração de permissões e login registados (M20) | P0 |
| NFR-AUD-002 | Integridade | Registo só de acréscimo; sem permissões de alteração para nenhum papel; cópia periódica imutável fora do fornecedor principal (P2) | P0 |
| NFR-AUD-003 | Reconstituição | Possível reconstituir o estado de qualquer instância em qualquer data a partir do histórico | P0 |
| NFR-AUD-004 | Relógio | Hora do servidor da base de dados como fonte única de tempo para eventos | P0 |

## 9. Retenção

| ID | Requisito | Alvo | Prioridade |
|---|---|---|---|
| NFR-RET-001 | Prazos por categoria | Conforme BR-031 e BR-032 | P1 |
| NFR-RET-002 | Backups | Rotação de 30 a 90 dias para que a eliminação se propague (`GDPR_ASSESSMENT.md`) | P1 |
| NFR-RET-003 | Eliminação | Eliminação definitiva só por processo de retenção aprovado pelo SG e registado | P1 |

## 10. Portabilidade de dados e saída de fornecedor

| ID | Requisito | Alvo | Prioridade |
|---|---|---|---|
| NFR-PORT-001 | Exportação completa | Exportar todos os dados de um cliente (dados, perfil fiscal, instâncias, histórico, evidências, documentos) em formatos abertos (CSV ou XLSX, JSON, ficheiros originais) | P1 |
| NFR-PORT-002 | Exportação total do gabinete | Dump lógico completo e ficheiros, restaurável fora do fornecedor atual | P0 |
| NFR-PORT-003 | Formatos de importação | Modelos Excel documentados para clientes e acessos (metadados) | P0 |
| NFR-PORT-004 | Independência de fornecedor | Lógica de negócio em SQL e TypeScript standard; sem funcionalidades proprietárias sem alternativa documentada | P1 |

## 11. Manutenção e qualidade

| ID | Requisito | Alvo | Prioridade |
|---|---|---|---|
| NFR-MNT-001 | Tipagem | TypeScript em modo estrito; tipos gerados a partir do schema | P0 |
| NFR-MNT-002 | Testes | Testes de base de dados por migration; testes unitários do cálculo de prazos; testes de ponta a ponta dos fluxos P0 | P0 |
| NFR-MNT-003 | Migrations | Versionadas, aplicadas só por CI; nenhuma alteração manual em produção (ADR-008) | P0 |
| NFR-MNT-004 | Não regressão do CRM | Testes atuais de `crm/tests` verdes em cada fase | P0 |

## Decisões pendentes para o Luiz

1. Aprovar os alvos de desempenho do mapa (NFR-PERF-001 a NFR-PERF-005) e o ambiente de referência.
2. Aprovar disponibilidade de 99,5% em horário de expediente e o horário indicado.
3. Escolher RPO 24 h (sem custo adicional) ou RPO de minutos com PITR (ADR-011).
4. Aprovar o tempo de inatividade da sessão (30 minutos) e a sessão máxima de 12 h.
5. Confirmar que o telemóvel (375 px) suporta só as funções essenciais listadas em NFR-CMP-004.
