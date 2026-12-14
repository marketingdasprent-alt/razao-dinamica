# RD-01 Briefing comum para agentes

Estado: Confirmado (instrução do responsável, 2026-12-09)

## Missão

Operação RD-01 do Razão Dinâmica ERP: discovery, benchmark e planeamento de arquitetura de um ERP interno para a gestão de um gabinete de contabilidade em Portugal. Responsável: Luiz Henrique. Produto em Português de Portugal. Projeto independente de Midas Studio, Recovex, Taxnex e MobIdle (sem dependências técnicas, comerciais ou de PI).

O ERP substitui progressivamente processos manuais e ficheiros Excel e é o centro de controlo operacional: clientes ativos, enquadramento fiscal, obrigações aplicáveis e o seu estado, responsáveis, documentos em falta, honorários por receber, rentabilidade, carga da equipa, riscos de incumprimento.

## Regras para todos os agentes

1. Escrever em PT-PT. Não usar travessão (—) como separador; usar dois pontos, vírgula, parêntesis ou ponto. Evitar frases de IA ("não é X, é Y", trios retóricos, buzzwords).
2. Cada documento começa com uma linha `Estado:` com um de: Confirmado, Proposto, Por validar, Bloqueado. Dentro do texto, marcar afirmações como [Facto verificado], [Hipótese], [Proposta] ou [Decisão aprovada] quando relevante.
3. Não inventar dados da empresa, conteúdo dos Excel, prazos fiscais, preços ou funcionalidades de concorrentes. Toda a afirmação externa leva fonte (URL + data de consulta 2026-12-09) e entra também em `01_DISCOVERY/SOURCES.md` na secção do agente.
4. Não enviar código privado, dados de clientes nem credenciais a serviços externos. Pesquisas web só com termos genéricos.
5. Nada de desenvolvimento definitivo. Protótipos apenas com dados sintéticos e claramente marcados.
6. Decisões bloqueantes vão para a secção "Decisões pendentes para o Luiz" do próprio documento, numeradas e curtas.
7. Não editar nada fora de `RD-ERP/`. Não fazer commits.

## Estado atual conhecido (factos verificados no repositório, 2026-12-09)

- Repositório `marketingdasprent-alt/razao-dinamica`: site institucional (Vite, HTML/JS, React 19 em partes) + `crm/` (React 18 + TS + Vite 5 + Tailwind 3 + Supabase + react-router + dnd-kit), alojado na Vercel (Root Directory `crm`). Função serverless `crm/api/utilizadores.js` com service role só no servidor.
- CRM atual: Dashboard, Leads (tabela + Kanban com estados Novo, Contactado, Qualificado, Proposta enviada, Ganho, Perdido), ficha de lead (notas, WhatsApp simulado), Chats, Atividade (auditoria de atribuições, só admin), Utilizadores (admin cria contas com senha temporária, email via Brevo).
- Papéis: `admin` e `gestor`, flag `pode_editar_leads`, contas desativáveis. RLS em todas as tabelas, funções em schema `crm_private` (admin(), ativo(), ver_lead(), editar_lead()), proteção por trigger, bloqueio otimista por versão, eventos_leads em transação. Testes com node:test + PGlite (`crm/tests/*.test.mjs`).
- Serviços do lead: Contabilidade, Fiscalidade, Consultoria de gestão, Planeamento financeiro, Auditoria interna.
- Marca: navy #0B1B2B, gold #CBA968, teal #4A8288, sand #F5F3EE, tipografia IBM Plex Sans. Logos em `assets/images/` e `crm/src/assets/`.
- Bloqueios: os ficheiros `Acessos Clientes.xlsx`, `controloClientes.xlsx` e `mapa_mensal_conta...xlsx` não estão disponíveis na máquina. Os mockups preliminares do responsável também não foram encontrados. Não inventar o seu conteúdo.
- Preferências técnicas do responsável (a avaliar, não impor): React + TS strict + Vite + Tailwind v4, Supabase com RLS desde a primeira migration, deploy Cloudflare Workers; o CRM atual está em Vercel.

## Módulos do âmbito (M01 a M22)

M01 Dashboard executivo. M02 Gestão de clientes (singulares e coletivas, NIF, CAE, regime IVA, enquadramento, responsável, serviços, estado, histórico, etiquetas, import/export Excel). M03 Ficha 360 do cliente (resumo, gerais, fiscais, contactos, contratos, obrigações, tarefas, documentos, acessos, honorários, horas, comunicações, histórico). M04 Cofre seguro de acessos (AT, SS Direta, faturação, bancos; preferir representação delegada oficial; se guardar segredos: encriptação, gestão de chaves, MFA, revelação controlada, registo de consultas, rotação, revogação; avaliar soluções existentes antes de implementação própria). M05 Mapa mensal de obrigações (PRIORITÁRIO: linhas clientes, colunas obrigações, células com estado; estados: Não aplicável, Pendente, A aguardar documentação, Em execução, Em revisão, Pronta para submissão, Submetida, Concluída, Em atraso, Bloqueada; distinguir preparação, submissão, aceitação e pagamento; colunas configuráveis, cabeçalhos e 1.ª coluna fixos, filtros, pesquisa, seleção múltipla, lote, export Excel, histórico, progresso, evidências). M06 Motor de obrigações configurável e versionado (enquadramento, tipo de entidade, regime IVA, periodicidade, atividade, serviços, vigência; prazo legal vs interno, período de referência, datas de submissão, pagamento, conclusão; validação por contabilista certificado antes de produção). M07 Calendário fiscal. M08 Tarefas (recorrentes, subtarefas, dependências, checklist, kanban, carga). M09 Fecho mensal (checklist, reconciliações, aprovação, reabertura controlada). M10 Contratos e avenças. M11 Honorários e cobranças (sem emissão de fatura fiscal; referências a documentos do software certificado). M12 Gestão documental (versões, retenção, arquivo fiscal). M13 Pedidos de documentos. M14 Portal do cliente (isolamento total entre clientes). M15 Registo de horas. M16 Rentabilidade. M17 Leads e oportunidades (já existe parcialmente; conversão em cliente e onboarding). M18 Equipa e permissões (funções, grupos, carteiras, permissões por módulo e operação, acessos temporários). M19 Relatórios (Excel e PDF). M20 Auditoria. M21 Integrações (classificar: Confirmada, Tecnicamente possível por validar, Dependente de autorização, Dependente de fornecedor, Indisponível, Fora do âmbito inicial; não assumir APIs públicas). M22 Configurações.

Prioridade: substituir primeiro os três processos Excel (acessos, controlo de clientes, mapa mensal). Funcionalidades em P0 a P3.

## Lista oficial dos 32 ecrãs (definida pelo responsável)

S01 Login. S02 Recuperação de acesso. S03 Dashboard. S04 Lista de clientes. S05 Novo cliente. S06 Ficha individual. S07 Cofre de acessos. S08 Mapa mensal de obrigações. S09 Detalhe de obrigação. S10 Calendário fiscal. S11 Tarefas em lista. S12 Tarefas em Kanban. S13 Detalhe de tarefa. S14 Fecho mensal. S15 Contratos e avenças. S16 Honorários e cobranças. S17 Gestão documental. S18 Pedidos de documentos. S19 Registo de horas. S20 Rentabilidade. S21 Leads. S22 Equipa. S23 Permissões. S24 Relatórios. S25 Auditoria. S26 Integrações. S27 Configurações. S28 Portal do cliente: dashboard. S29 Portal do cliente: documentos. S30 Portal do cliente: obrigações. S31 Portal do cliente: honorários. S32 Portal do cliente: comunicações.

Estados de sistema a desenhar: Loading, Empty state, Erro, Sem permissões, Confirmação, Sucesso, Dados indisponíveis, Sessão expirada.

## Estrutura

`RD-ERP/` na raiz do repositório, pastas 00 a 10 conforme o plano mestre. Ficheiros de saída indicados a cada agente.
