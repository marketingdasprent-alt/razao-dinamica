Estado: Por validar

# Análise do estado atual (RD-01, A01 Chief Product Architect)

Data da análise: 2026-12-09. Fonte: leitura direcionada do repositório local `C:\dev\razao-dinamica` (ramo atual, último commit `032317e`). Não foram consultadas fontes externas; por isso não há entradas novas em `01_DISCOVERY/SOURCES.md` para este documento. Referências no formato `caminho:linha` são relativas à raiz do repositório.

## 1. Resumo

- [Facto verificado] O repositório contém dois produtos: o site institucional (raiz) e um CRM comercial de leads (`crm/`). Não existe nenhuma funcionalidade de gestão de clientes ativos, obrigações fiscais, documentos, honorários ou horas.
- [Facto verificado] O CRM tem uma base de segurança acima da média para a sua dimensão: RLS em todas as tabelas, funções `security definer` com `search_path` vazio, triggers de proteção, bloqueio otimista por versão, auditoria transacional e testes de base de dados com PGlite.
- [Proposta] O ERP deve reaproveitar os padrões (auth, perfis, RLS, auditoria, testes) e não o código tal como está. A modelação de papéis, a ferramenta de migrations e a stack de front-end precisam de ser refeitas antes de crescer para 22 módulos.

## 2. Inventário funcional

| Área | Rota / ficheiro | O que faz | Acesso |
|---|---|---|---|
| Login | `crm/src/pages/Login.tsx` | Email e palavra-passe via Supabase Auth. Sem registo público. | Público |
| Definir palavra-passe | `crm/src/pages/DefinirPalavraPasse.tsx` | Troca obrigatória da senha temporária no primeiro acesso. | Sessão |
| Dashboard | `/` `crm/src/pages/Dashboard.tsx` | Contagens por estado, leads recentes, ações em lote (apagar com confirmação de senha, só admin). | admin, gestor |
| Leads | `/leads` `crm/src/pages/Leads.tsx` | Vista Kanban (dnd-kit) e lista. Estados: Novo, Contactado, Qualificado, Proposta enviada, Ganho, Perdido (`crm/src/lib/types.ts:5`). | admin, gestor |
| Ficha do lead | `crm/src/components/crm/LeadSheet.tsx` | Painel lateral com dados, notas, conversa WhatsApp (estado `simulado` por omissão), atribuição. | Dono do lead ou admin |
| Chats | `/chats` `crm/src/pages/Chats.tsx` | Lista de conversas por lead. Não há integração real com WhatsApp. | admin, gestor |
| Atividade | `/atividade` `crm/src/pages/Atividade.tsx` | Últimos 200 eventos de auditoria (apagado, atribuido, reatribuido, devolvido). | Só admin (`crm/src/App.tsx:42`) |
| Utilizadores | `/utilizadores` `crm/src/pages/Utilizadores.tsx` | Criar conta com senha temporária, editar papel, ativar/desativar, permissão de edição, repor senha, excluir, último acesso e tipo de dispositivo. | Só admin |
| Pesquisa global | `crm/src/components/CommandPalette.tsx` | Atalho Ctrl/Cmd+K, pesquisa nos últimos 200 leads e navegação. | Sessão |
| Notificação de novo lead | `crm/supabase-migration-notificacao-lead.sql` | Trigger `after insert` chama um Apps Script por `pg_net` (URL guardada no Supabase Vault). | Sistema |
| Formulário do site | `js/main.js:7` | Insere leads diretamente na tabela `leads` com a chave pública (política só de insert para `anon`). | Público |

Serviços oferecidos (site e campo `servico` do lead): Contabilidade, Fiscalidade, Consultoria de gestão, Planeamento financeiro, Auditoria interna (`crm/src/lib/types.ts:16`, secção de soluções em `index.html`). [Facto verificado] Escritórios indicados no site: Leiria, Linda-a-Velha, Viseu. Posicionamento do site: "Contabilidade, fiscalidade e consultoria com rigor, proximidade e visão de negócio" (meta description de `index.html`).

## 3. Inventário técnico

| Componente | Site institucional (raiz) | CRM (`crm/`) |
|---|---|---|
| Build | Vite 8 (`package.json`) | Vite 5 (`crm/package.json`) |
| UI | HTML + JS; React 19 na `landing-page/` | React 18.3 + TypeScript (`strict: true`) |
| Estilos | CSS próprio (`css/`) | Tailwind 3.4 com tokens da marca em `crm/tailwind.config.js` (sem prefixo `tw:`) |
| Router | n/a | react-router-dom 6 |
| Dados | Supabase REST (insert anónimo) | supabase-js 2, Realtime em `leads` |
| Servidor | `api/meta-conversions.js` (Meta CAPI) | `crm/api/utilizadores.js` (service role, só servidor) + `crm/server/local-api.js` para desenvolvimento |
| Alojamento | Vercel (`vercel.json`) | Vercel, Root Directory `crm` (`crm/vercel.json`) |
| Email | n/a | Brevo (opcional, `BREVO_API_KEY`) e Apps Script por webhook |
| Testes | nenhum | `node --test` + PGlite: `crm/tests/permissoes.test.mjs`, `utilizadores.test.mjs`, `local-api.test.mjs`; `preview.mjs` para revisão visual com dados fictícios |
| Scripts | dev, build, preview | dev, build, preview, test, typecheck (sem lint, sem `check`) |

Dimensão: cerca de 1 570 linhas em páginas, componentes, hooks, lib e API do CRM. [Facto verificado] Componentes de domínio em `crm/src/components/crm/` (Avatar, EstadoBadge, KanbanBoard, LeadSheet, LeadsTable, Responsavel, WhatsAppChat, modais de senha).

## 4. Modelo de dados atual

```mermaid
erDiagram
  AUTH_USERS ||--o| PERFIS : "id"
  PERFIS ||--o{ LEADS : "atribuido_a"
  LEADS ||--o{ NOTAS : "lead_id"
  LEADS ||--o{ WHATSAPP_MENSAGENS : "lead_id"
  LEADS ||--o{ EVENTOS_LEADS : "lead_id (snapshot)"
  PERFIS {
    uuid id PK
    text nome
    text email
    text papel "admin | gestor"
    bool ativo
    bool pode_editar_leads
    bool exigir_troca_senha
    text ultimo_dispositivo
  }
  LEADS {
    uuid id PK
    text nome
    text email
    text servico
    lead_estado estado
    uuid atribuido_a FK
    timestamptz atualizado_em "versão otimista"
    text origem
    text device_type
  }
  EVENTOS_LEADS {
    uuid id PK
    text acao "apagado | atribuido | reatribuido | devolvido"
    uuid realizado_por
    text lead_nome
    text lead_email
  }
```

- Tabelas: `leads`, `notas`, `whatsapp_mensagens` (`crm/supabase-migration.sql`), `perfis` e `eventos_leads` (`crm/supabase-migration-permissoes.sql:6`, `:209`). Enum `lead_estado`.
- Schema privado `crm_private` com `ativo()`, `admin()`, `ver_lead()`, `editar_lead()`, `pode_editar_leads()`, `proteger_lead()`, `proteger_conteudo()`, `auditar_lead()`, `senha_atualizada()`, `notificar_novo_lead()`.
- RPC públicas: `mudar_estado_lead`, `atribuir_lead` (com versão), `alterar_perfil`, `excluir_perfil`, `registar_dispositivo`.
- [Facto verificado] Não existe nenhuma entidade de cliente, contrato, obrigação, documento, tarefa, honorário, hora ou acesso a portais.

## 5. Segurança atual

Pontos fortes [Facto verificado]:
- RLS ativa e `revoke all` seguido de `grant` mínimo; funções `security definer` com `set search_path = ''` (`crm/supabase-migration-permissoes.sql:14-32`).
- Contas sem perfil, desativadas ou com troca de senha pendente ficam sem acesso aos dados mesmo com JWT válido; a libertação só ocorre por trigger em `auth.users` (`crm/supabase-migration-senha-temporaria.sql:18-31`).
- Proteção do último administrador, escalada de privilégios bloqueada por trigger, bloqueio otimista por versão, auditoria na mesma transação (falha de auditoria impede a exclusão).
- Service role apenas no servidor (`crm/api/utilizadores.js`), com verificação de origem, de papel admin ativo e de troca de senha concluída (`crm/api/utilizadores.js:63-75`). Registo público desativado no Supabase Auth segundo `crm/ENTREGA-PERMISSOES.md`.
- Segredo do webhook movido para o Supabase Vault.

Riscos e dívidas de segurança:
1. [Facto verificado] O comentário de `crm/supabase-migration-notificacao-lead.sql` (linhas 13 a 16) contém em texto simples o valor de um segredo antigo do Apps Script, que também está no histórico Git. O próprio ficheiro manda rodá-lo; não há evidência no repositório de que a rotação foi feita. [Proposta] Confirmar rotação e remover o valor do ficheiro (fora do âmbito desta tarefa, não editado).
2. [Facto verificado] Com `BREVO_API_KEY` configurada, a senha temporária é enviada por email em texto (`crm/api/utilizadores.js:7-36`). `crm/CONTAS-SENHA-TEMPORARIA.md` descreve entrega por canal privado, o que contradiz o código atual. Para o ERP (que terá dados fiscais), preferir convite com link de uso único e MFA.
3. [Facto verificado] Sem MFA, sem política de sessão, sem registo de acessos de leitura. Aceitável num CRM de leads; insuficiente para M04 (cofre de acessos) e M14 (portal do cliente).
4. [Facto verificado] Auditoria limitada a eventos de leads (atribuição e exclusão); alterações de perfis e de campos não ficam registadas com valor antigo e novo.
5. [Facto verificado] O ficheiro `crm/supabase-bootstrap-admin.sql` contém o UUID e o email da conta administrativa real. Não é um segredo, mas é dado de produção no repositório.
6. [Hipótese] A chave publicável do Supabase do CRM está no código do site (`js/main.js:7` usa o URL do projeto). O site e o CRM partilham o mesmo projeto Supabase; um ERP com dados fiscais no mesmo projeto aumenta a superfície de ataque do formulário público.

## 6. Reaproveitamento para o ERP

| Ativo atual | Decisão proposta | Notas |
|---|---|---|
| Supabase Auth + tabela `perfis` + gates `ativo()`/`admin()` | [Proposta] Reaproveitar o padrão | Evoluir para papéis e permissões por módulo e operação (M18); manter "sem perfil = sem acesso". |
| Schema privado para funções de autorização | [Proposta] Reaproveitar | Renomear para `erp_private` ou `app_private`; manter `search_path = ''`. |
| RLS por dono + admin (`ver_lead`/`editar_lead`) | [Proposta] Reaproveitar como modelo | Generalizar para carteiras de clientes (responsável, equipa, substituto) em M02/M18. |
| Triggers de proteção de colunas e RPC com versão | [Proposta] Reaproveitar | Essencial no M05 (edição em lote de células do mapa mensal) para evitar sobreposições. |
| Auditoria transacional (`auditar_lead`) | [Proposta] Generalizar | Tabela de auditoria única com entidade, ação, antes/depois, autor, IP; base do M20. |
| Fluxo de senha temporária e troca obrigatória | [Proposta] Reaproveitar com alteração | Substituir envio de senha por email por convite/link; acrescentar MFA. |
| Testes PGlite com papéis anon/authenticated | [Proposta] Reaproveitar | Torná-los obrigatórios por migration; cobrir isolamento entre clientes (M14). |
| Layout (sidebar navy, CommandPalette, toasts, LeadSheet) | [Proposta] Reaproveitar o padrão de interação | Reescrever em Tailwind v4 com tokens; a pesquisa global deve abranger clientes, NIF e obrigações. |
| Leads, Kanban, notas | [Proposta] Manter como base do M17 | Acrescentar conversão Ganho para cliente e onboarding. |
| Realtime + polling de segurança (`useDataRefresh`) | [Proposta] Reaproveitar | Útil no M05 com vários técnicos em simultâneo. |
| `api/utilizadores.js` (Vercel) | [Proposta] Reescrever | Depende da decisão de alojamento (Vercel ou Cloudflare Workers). |
| Tokens da marca | [Facto verificado] Já definidos | navy, gold, teal, sand; IBM Plex Sans/Mono; Plus Jakarta Sans como display no CRM (diverge do briefing, que indica só IBM Plex Sans). |

## 7. Dívida técnica

1. [Facto verificado] Migrations soltas em `crm/*.sql`, aplicadas à mão no SQL Editor, sem ordem codificada nem tabela de controlo. A ordem só está descrita em comentários e em `crm/ENTREGA-PERMISSOES.md`. Há sobreposição: `supabase-migration-eventos.sql` cria políticas permissivas que `supabase-migration-permissoes.sql` substitui, e não se deve voltar a correr a primeira. [Proposta] Adotar `supabase/migrations` com Supabase CLI, numeração temporal e ambiente de teste.
2. [Facto verificado] Tailwind 3 no CRM, sem prefixo `tw:`; a preferência do responsável é Tailwind v4 com prefixo.
3. [Facto verificado] React 18 no CRM e React 19 no site; Vite 5 e Vite 8 no mesmo repositório, com dois `package.json` independentes.
4. [Facto verificado] Alojamento Vercel; preferência do responsável por Cloudflare Workers. A decisão afeta a função de servidor e as variáveis de ambiente.
5. [Facto verificado] Não existe `AGENTS.md` nem `CLAUDE.md` no repositório, nem `docs/CONTEXTO.md` ou `DECISIONS.md`. A documentação técnica está em três ficheiros `.md` dentro de `crm/`.
6. [Facto verificado] Sem lint, sem CI declarada no repositório, sem testes de interface (E2E). Aviso de tamanho de bundle referido em `crm/ENTREGA-PERMISSOES.md`.
7. [Facto verificado] Tipos TypeScript escritos à mão em `crm/src/lib/types.ts`, sem geração a partir do schema.
8. [Facto verificado] Queries Supabase diretamente nas páginas, sem camada de dados nem cache (cada página faz o seu `select`). Para 22 módulos isto não escala.
9. [Facto verificado] `crm/ENTREGA-PERMISSOES.md` regista que a pasta foi copiada de outra máquina sem histórico Git; o histórico atual começa depois dessa cópia.
10. [Hipótese] Site e CRM no mesmo projeto Supabase; separar o ERP num projeto próprio (ou pelo menos num schema próprio com políticas independentes) deve ser avaliado.

## 8. Lacunas face aos módulos M01 a M22

Legenda: Existe (funcional para o ERP), Parcial (padrão ou base reaproveitável), Inexistente.

| Módulo | Situação | Observação |
|---|---|---|
| M01 Dashboard executivo | Parcial | Só KPIs de leads. |
| M02 Gestão de clientes | Inexistente | Não há entidade cliente, NIF, CAE, regime IVA. |
| M03 Ficha 360 | Parcial | Padrão de painel lateral (`LeadSheet`) reaproveitável. |
| M04 Cofre de acessos | Inexistente | Vault do Supabase usado só para um segredo de sistema; não serve como cofre de credenciais de clientes. |
| M05 Mapa mensal de obrigações | Inexistente | Prioritário. Exige grelha editável com estados e lote. |
| M06 Motor de obrigações | Inexistente | Requer validação por contabilista certificado. |
| M07 Calendário fiscal | Inexistente | |
| M08 Tarefas | Inexistente | Kanban dnd-kit reaproveitável como componente. |
| M09 Fecho mensal | Inexistente | |
| M10 Contratos e avenças | Inexistente | |
| M11 Honorários e cobranças | Inexistente | |
| M12 Gestão documental | Inexistente | Supabase Storage não é usado. |
| M13 Pedidos de documentos | Inexistente | |
| M14 Portal do cliente | Inexistente | Exige modelo de identidade separado de funcionários e testes de isolamento. |
| M15 Registo de horas | Inexistente | |
| M16 Rentabilidade | Inexistente | Depende de M10, M11, M15. |
| M17 Leads e oportunidades | Parcial (Existe para leads) | Falta conversão em cliente e onboarding. |
| M18 Equipa e permissões | Parcial | Só admin/gestor e uma flag; faltam funções, grupos, carteiras, permissões por módulo, acessos temporários. |
| M19 Relatórios | Inexistente | Sem export Excel/PDF. |
| M20 Auditoria | Parcial | Padrão transacional existe, âmbito só leads. |
| M21 Integrações | Parcial | Brevo, Apps Script, Meta CAPI (marketing). Nenhuma integração fiscal ou bancária. |
| M22 Configurações | Inexistente | Listas (estados, serviços) estão fixas em código e enum SQL. |

## 9. Bloqueios

1. [Facto verificado] `Acessos Clientes.xlsx`, `controloClientes.xlsx` e `mapa_mensal_conta...xlsx` não estão disponíveis. Sem eles não é possível definir colunas, estados reais, volume de clientes nem regras de M02, M04 e M05. Nada foi inferido sobre o seu conteúdo.
2. [Facto verificado] Os mockups preliminares do responsável não foram encontrados (`RD-ERP/04_DESIGN_SYSTEM/MOCKUPS` está vazio).
3. [Facto verificado] Sem acesso ao projeto Supabase remoto: o schema real em produção pode divergir dos ficheiros `.sql` (aplicados manualmente).
4. [Facto verificado] Sem entrevistas à equipa; os processos estão em `PROCESS_MAPPING.md` como hipóteses.

## 10. Perguntas abertas para a equipa

1. Quantos clientes ativos existem, e qual a divisão entre pessoas singulares e coletivas?
2. Quantos utilizadores internos usarão o ERP e com que funções (contabilista certificado, técnico, administrativo, gestor)? Há colaboradores externos?
3. Os três ficheiros Excel podem ser partilhados (mesmo anonimizados) e quem os mantém hoje?
4. Que software de contabilidade e de faturação certificado é usado? Exporta dados (SAF-T, CSV, API)?
5. Como são hoje guardadas as credenciais dos portais (AT, Segurança Social Direta, bancos)? Usam representação delegada ou senhas dos clientes?
6. O CRM atual está em produção e em uso diário? O ERP deve substituir o CRM ou integrá-lo?
7. O ERP deve ficar no mesmo projeto Supabase do site/CRM ou num projeto separado?
8. Há obrigação ou preferência de alojamento dos dados na UE e de que fornecedor?
9. Quem valida as regras do motor de obrigações (M06) e com que periodicidade são revistas?
10. Os clientes devem ter portal (M14) na primeira fase ou só mais tarde?
11. Os três escritórios (Leiria, Linda-a-Velha, Viseu) têm carteiras separadas? As permissões devem seguir o escritório?
12. Existe política de retenção documental definida internamente?

## Decisões pendentes para o Luiz

1. Alojamento do ERP: manter Vercel (como o CRM) ou migrar para Cloudflare Workers.
2. ERP como evolução do `crm/` (mesmo código e projeto Supabase) ou aplicação nova que absorve o M17.
3. Stack de front-end do ERP: React 19 + Tailwind v4 (`tw:`) desde o início, aceitando reescrever os componentes do CRM.
4. Adoção de Supabase CLI com `supabase/migrations` e ambiente de teste antes da primeira migration do ERP.
5. Confirmar a rotação do segredo antigo do Apps Script e remover o valor do comentário em `crm/supabase-migration-notificacao-lead.sql`.
6. Manter ou retirar o envio da senha temporária por email (Brevo).
7. Criar `AGENTS.md` e mapa do projeto (skill `mapa-projeto`) antes da fase de implementação.
