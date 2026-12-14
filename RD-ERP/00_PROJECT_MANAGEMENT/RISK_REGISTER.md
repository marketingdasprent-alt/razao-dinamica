Estado: Proposto

# Registo de riscos do Razão Dinâmica ERP

Agente: A01 Chief Product Architect. Data: 2026-12-09. Operação RD-01.

## 1. Método

- Riscos de segurança `R-xx` e `R-01b`: copiados de `05_SECURITY_COMPLIANCE/THREAT_MODEL.md` (probabilidade P e impacto I de 1 a 5, pontuação P x I, prioridade desse documento). Mitigação resumida; o detalhe está no modelo de ameaças.
- Riscos de projeto, produto e migração `RK-xx`: recolhidos de `CURRENT_STATE_ANALYSIS.md` (secção 7), `OBLIGATIONS_ENGINE_DESIGN.md` (secção 14), `MIGRATION_STRATEGY.md` (secção 9), `PORTUGAL_ERP_BENCHMARK.md`, `PRODUCT_REQUIREMENTS_DOCUMENT.md` e `ARCHITECTURE_PROPOSAL.md`. A probabilidade e o impacto dos `RK-xx` são [Proposta] do A01, na mesma escala 1 a 5, sem medições (os Excel e os dados reais não estão disponíveis).
- Responsável: [Proposta] papel que deve ter o risco; nomes por atribuir pelo Luiz.
- Responsáveis usados: LUIZ (responsável do projeto), CC (contabilista certificado a designar, DR-07), ARQ (arquiteto/líder técnico), DEV (equipa de desenvolvimento), ADM (administrador do ERP), SEG (responsável de segurança, pode ser ARQ), DPO/J (jurista de proteção de dados a consultar, DR-29).

## 2. Riscos de segurança (do THREAT_MODEL.md)

| ID | Risco | P | I | Pont. | Prior. | Mitigação resumida | Resp. proposto |
|---|---|---|---|---|---|---|---|
| R-01 | Exposição do Excel atual de acessos (senhas em claro, cópias não controladas) | 4 | 5 | 20 | P0 | Inventário de cópias, plano de saída do Excel, rotação de senhas, eliminação segura | LUIZ |
| R-01b | Tabela ou vista sem RLS exposta via API | 3 | 5 | 15 | P0 | RLS por defeito; teste de CI que falha se existir tabela sem RLS | ARQ |
| R-02 | Quebra de isolamento entre clientes no portal | 3 | 5 | 15 | P0 | `cliente_id` em tabelas do portal, políticas restritivas, testes negativos por tenant | ARQ |
| R-03 | Tomada de conta de colaborador sem MFA | 4 | 5 | 20 | P0 | MFA obrigatório, política RLS `aal2`, alertas | SEG |
| R-04 | Fuga da chave service role ou segredos de servidor | 2 | 5 | 10 | P0 | Segredos só em servidor, rotação, scanning | SEG |
| R-05 | Colaborador acede a clientes ou segredos fora da carteira | 4 | 4 | 16 | P0 | Regra de carteira em RLS, revelação com justificação, revisão periódica | ADM |
| R-06 | Comprometimento do armazenamento de segredos | 2 | 5 | 10 | P0 | Gestor externo ou envelope com KMS separado (DR-25) | SEG |
| R-07 | Segredos ou dados pessoais em logs, erros, analytics, backups | 3 | 4 | 12 | P1 | Logs com lista branca de campos, redação | DEV |
| R-08 | Ex-colaborador mantém acesso | 3 | 5 | 15 | P0 | Checklist de saída, desativação imediata, rotação das senhas reveladas | ADM |
| R-09 | Documentos expostos por Storage público ou URL longa | 3 | 4 | 12 | P1 | Buckets privados, URLs de 60 a 300 s | DEV |
| R-10 | Perda de dados sem backup testado | 2 | 5 | 10 | P1 | Backups, dump externo cifrado, teste de reposição trimestral (DR-21) | ARQ |
| R-11 | Exportação em massa indevida | 3 | 4 | 12 | P1 | Permissão `exportar` separada, registo, limites | DEV |
| R-12 | Roubo de sessão (XSS, máquina partilhada) | 3 | 4 | 12 | P1 | CSP estrita, sessão curta, reautenticação em ações sensíveis | DEV |
| R-13 | Elevação de privilégio | 2 | 5 | 10 | P1 | Papéis em tabela protegida, testes de escalada | SEG |
| R-14 | Adulteração de estados de obrigações ou documentos | 3 | 4 | 12 | P1 | Transições validadas no servidor, versões imutáveis, evidências | DEV |
| R-15 | Repúdio por falta de auditoria íntegra | 3 | 3 | 9 | P2 | Auditoria append-only na mesma transação | DEV |
| R-16 | Convite do portal para pessoa errada | 3 | 4 | 12 | P1 | Confirmação pelo admin do cliente, expiração | DEV |
| R-17 | Ficheiro malicioso carregado | 3 | 3 | 9 | P2 | Lista branca de tipos, limite de tamanho | DEV |
| R-18 | Senha temporária em claro por email (fluxo atual do CRM) | 4 | 3 | 12 | P1 | Link de definição de senha de uso único (DR-24) | DEV |
| R-19 | Integração ou webhook não autenticado | 2 | 4 | 8 | P2 | Assinatura HMAC, tokens de âmbito mínimo | DEV |
| R-20 | Transferência internacional sem base legal | 3 | 3 | 9 | P2 | Regiões UE, DPA, registo de subcontratantes | DPO/J |
| R-21 | Indisponibilidade do cofre ou do ERP em data limite | 2 | 4 | 8 | P2 | Procedimento de contingência | ARQ |
| R-22 | Abuso de recursos e negação de serviço aplicacional | 2 | 3 | 6 | P2 | Limitação de pedidos, paginação, quotas | DEV |
| R-23 | Formula injection em import/export Excel | 3 | 3 | 9 | P2 | Neutralizar células iniciadas por `=`, `+`, `-`, `@` | DEV |
| R-24 | Erro de mapeamento na migração (dados no cliente errado) | 3 | 4 | 12 | P1 | Amostragem, dupla verificação, ensaio com dados sintéticos | DEV |
| R-25 | Dependência npm comprometida | 2 | 5 | 10 | P1 | Lockfile, `npm ci`, auditoria, revisão de dependências novas | DEV |

Os riscos pré-condição do arranque, segundo o `THREAT_MODEL.md`, são R-01, R-01b, R-02, R-03, R-04, R-05, R-06 e R-08.

## 3. Riscos de projeto, produto e migração

| ID | Risco | P | I | Pont. | Mitigação | Resp. proposto | Origem |
|---|---|---|---|---|---|---|---|
| RK-01 | Os três Excel e os mockups continuam indisponíveis: colunas, estados e hábitos da equipa ficam por validar; o mapa pode não corresponder ao uso real [Facto verificado: bloqueio atual] | 4 | 5 | 20 | Resolver DR-01 antes de RD-03; não fechar desenho do M05 sem ver o ficheiro; auditar com `08_DATA_MIGRATION/tools/audit_excel.py` | LUIZ | `EXCEL_AUDIT.md`; `PRODUCT_REQUIREMENTS_DOCUMENT.md` DEP-01 |
| RK-02 | Nenhum CC designado ou sem tempo para validar regras: M05 não pode ir para produção (DA-07) | 3 | 5 | 15 | Designar CC (DR-07) com SLA; começar por IVA, salários e SS | LUIZ | PRD DEP-02 |
| RK-03 | Regras mal validadas geram falsos negativos silenciosos (obrigação esquecida) | 3 | 5 | 15 | Campos em lista branca, erro em vez de "não aplica", simulação antes de publicar, casos de teste validados pelo CC | CC | `OBLIGATIONS_ENGINE_DESIGN.md` secção 14 |
| RK-04 | Prorrogação registada tarde: atraso falso no mapa | 3 | 3 | 9 | Formulário curto, notificação, derivação imediata do atraso | CC | idem |
| RK-05 | Fuso horário: `current_date` em UTC dá atrasos errados entre 23:00 e 00:00 de Lisboa | 2 | 3 | 6 | `hoje_lisboa()` e teste dedicado | DEV | idem |
| RK-06 | Volume de email em dias de prazo acima do plano | 3 | 2 | 6 | Digest, tetos, contagem diária (DR-22) | DEV | idem |
| RK-07 | Equipa continua a usar o Excel em paralelo e os dados divergem | 4 | 4 | 16 | Corrida paralela com comparação semanal, data de cutover clara, eliminação registada do Excel (OBJ-01) | LUIZ | `MIGRATION_STRATEGY.md` secção 9 |
| RK-08 | Estados do Excel só por cor perdem-se na migração | 3 | 3 | 9 | Tabela cor para estado aprovada (DR-04), revisão manual | DEV | idem |
| RK-09 | NIF duplicados ou inválidos nos dados de origem | 4 | 3 | 12 | Validação, lista de exceções, resolução manual (DR-05) | CC | idem |
| RK-10 | Colunas do mapa mensal mudam de mês para mês: catálogo inconsistente | 3 | 3 | 9 | Catálogo de obrigações validado pelo CC | CC | idem |
| RK-11 | Dados reais copiados para locais indevidos durante a migração | 3 | 4 | 12 | Pasta isolada fora do repositório, nunca commitar, limpeza no fim | ARQ | idem |
| RK-12 | Dívida técnica do CRM: migrations soltas em `crm/*.sql` sem ordem codificada, queries nas páginas, Tailwind 3 e React 18, sem CI nem E2E [Facto verificado] | 4 | 3 | 12 | Fase F0 (baseline com `supabase db pull`, CI, staging); migrações de React e Tailwind em passos próprios | ARQ | `CURRENT_STATE_ANALYSIS.md` secção 7 |
| RK-13 | Regressão no CRM em produção durante a evolução para ERP | 2 | 4 | 8 | Mudanças aditivas (expandir, migrar, contrair), testes `crm/tests` verdes a cada passo | ARQ | `ARCHITECTURE_PROPOSAL.md` princípio 2 |
| RK-14 | Plano Vercel Hobby (termos sem uso comercial) ou projeto Supabase fora da UE [Hipótese: planos por confirmar] | 3 | 4 | 12 | Confirmar planos e região (DR-18); migrar antes da F1 | LUIZ | `ARCHITECTURE_PROPOSAL.md` secção 11 |
| RK-15 | Segredo antigo do Apps Script visível em comentário de `crm/supabase-migration-notificacao-lead.sql` [Facto verificado no estado atual] | 3 | 3 | 9 | Confirmar rotação e retirar o valor (DR-24) | ARQ | `CURRENT_STATE_ANALYSIS.md` |
| RK-16 | Construir o que já existe a baixo preço no mercado (sete soluções anunciam mapa de obrigações) | 3 | 4 | 12 | Portão G1: demos antes de construir M05 e M06 (DR-32) | LUIZ | `PORTUGAL_ERP_BENCHMARK.md`; PRD secção 9 |
| RK-17 | Âmbito grande (22 módulos, 200 FR, 32 ecrãs) com equipa pequena: derrapagem do MVP | 4 | 4 | 16 | MVP restrito a F1; P0 estrito; fases com critérios de saída (`MASTER_ROADMAP.md`) | LUIZ | PRD secção 5 |
| RK-18 | Estimativas de esforço sem base histórica nem dados da equipa [Hipótese] | 4 | 3 | 12 | Rever estimativas após DR-01, DR-07 e G1; reservar contingência de 25% | ARQ | `EXECUTIVE_SUMMARY.md` secção 13 |
| RK-19 | RGPD: tratar credenciais, documentos e horas sem AIPD nem parecer jurídico | 3 | 5 | 15 | Jurista e AIPD antes de M04, M12 a M16 (DR-29) | DPO/J | `GDPR_ASSESSMENT.md` |
| RK-20 | Adoção baixa: a equipa não muda de hábitos nem aceita MFA | 3 | 4 | 12 | Entrevistas por papel, atalhos de teclado no mapa (FR-M05-019), formação, métrica OBJ-07 | LUIZ | PRD OBJ-07 |
| RK-21 | Protótipo com dados sintéticos confundido com o produto ou com dados reais | 2 | 3 | 6 | Marca visível de dados sintéticos em todos os ecrãs; não migrar código do protótipo para produção sem revisão | ARQ | `04_DESIGN_SYSTEM/PROTOTYPE/` |
| RK-22 | Dependência de fornecedor do gestor de palavras-passe (custo, API, região) | 2 | 3 | 6 | Teste e cotação antes de escolher; plano de saída | SEG | `CREDENTIAL_VAULT_DESIGN.md` |
| RK-23 | Informação externa (preços, funcionalidades de concorrentes, prazos fiscais) desatualiza-se | 3 | 3 | 9 | Datas de consulta em `SOURCES.md`; revalidar antes de decidir comprar ou publicar regras | CC | `SOURCES.md` |
| RK-24 | Revisão independente (`07_TESTING/INDEPENDENT_REVIEW.md`) ainda não disponível: o parecer deste conjunto é provisório | 3 | 3 | 9 | Rever o `EXECUTIVE_SUMMARY.md` quando a revisão chegar | LUIZ | `EXECUTIVE_SUMMARY.md` secção 16 |

## 4. Leitura rápida

- Pontuação 20 ou mais: R-01, R-03, RK-01.
- Pontuação 15 ou 16: R-01b, R-02, R-05, R-08, RK-02, RK-03, RK-07, RK-17, RK-19.
- Os riscos RK-01 e RK-02 são também as duas decisões bloqueantes mais antigas (DR-01 e DR-07) e controlam o início do trabalho de RD-03 e RD-04.
- A revisão do registo deve acontecer no fim de cada fase do `MASTER_ROADMAP.md` e sempre que uma decisão bloqueante for respondida.
