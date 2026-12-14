Estado: Proposto

# RD-01 Matriz de controlo de acessos

Agente: A08 Security & Privacy Engineer. Data: 2026-12-09.
Base: `THREAT_MODEL.md` (R-02, R-05, R-08, R-11, R-13), `SECURITY_ARCHITECTURE.md` (C-AUTHZ-xx). Toda a matriz é [Proposta] e tem de ser validada pelo responsável e por um contabilista certificado do gabinete.

## 1. Ponto de partida

[Facto verificado] O CRM atual tem os papéis `admin` e `gestor`, a flag `pode_editar_leads`, contas desativáveis e RLS com funções `crm_private.admin()`, `ativo()`, `ver_lead()`, `editar_lead()` (`crm/supabase-migration-permissoes.sql:23-82`, `crm/supabase-migration-permissao-edicao.sql:17-27`). Regra de propriedade: só o dono e administradores veem leads atribuídos (`crm/ENTREGA-PERMISSOES.md`). [Proposta] O ERP generaliza este padrão: papéis em tabela protegida, permissões por módulo e operação, e uma função `pode(modulo, operacao, cliente_id)` usada pelas políticas RLS.

## 2. Papéis propostos

| Código | Papel | Tipo | Descrição |
|---|---|---|---|
| AD | Administrador | Equipa | Gestão técnica: utilizadores, papéis, integrações, configurações. Acesso de leitura a dados de clientes para suporte, registado. Sem revelação de segredos por defeito |
| SG | Sócio/Gestor | Equipa | Direção do gabinete: vê todos os clientes, aprova, gere carteiras, honorários e rentabilidade |
| CC | Contabilista certificado | Equipa | Responsável técnico pelos clientes da sua carteira; valida o motor de obrigações; aprova fechos e submissões |
| TC | Técnico de contabilidade | Equipa | Executa tarefas e obrigações dos clientes da carteira; não aprova o próprio trabalho |
| AF | Administrativo/Financeiro | Equipa | Contratos, honorários, cobranças, pedidos de documentos; sem acesso a conteúdo fiscal nem ao cofre |
| AU | Auditor só leitura | Equipa ou externo | Leitura e exportação para auditoria, com conta temporária obrigatória e prazo |
| PA | Cliente portal (admin do cliente) | Cliente | Representante do cliente: gere utilizadores do seu cliente, vê e envia documentos, vê estado de obrigações e conta corrente |
| PU | Cliente portal (utilizador) | Cliente | Colaborador do cliente: envia documentos e responde a pedidos; vê o que o PA permitir |

Regras sobre papéis:
- Uma pessoa pode acumular papéis de equipa (ex.: AD + SG num gabinete pequeno); cada acumulação fica registada e é revista trimestralmente.
- Papéis do portal nunca acumulam com papéis de equipa na mesma conta (contas separadas).
- MFA obrigatório para AD, SG, CC, TC, AF, AU e PA; recomendado para PU (`SECURITY_ARCHITECTURE.md`, C-AUTH-04 e C-AUTH-07).

## 3. Operações e âmbitos

Operações: **V** ver, **C** criar, **E** editar, **A** aprovar, **D** apagar (lógico, salvo indicação), **X** exportar, **R** revelar segredo ou dado mascarado.

Âmbitos (sufixo): **\*** todos os clientes; **c** clientes da carteira do utilizador; **t** apenas o cliente do portal (tenant); **p** apenas registos próprios; **m** apenas metadados (sem conteúdo nem valores). Célula vazia (`-`) significa sem acesso.

## 4. Matriz papel x módulo x operação

| Módulo | AD | SG | CC | TC | AF | AU | PA | PU |
|---|---|---|---|---|---|---|---|---|
| M01 Dashboard executivo | V\* | V X\* | V c | V c | V\* (financeiro) | V\* | V t (resumo) | V t (resumo) |
| M02 Gestão de clientes | V\* C E | V C E A D X\* | V E c, C (proposta) | V c, E c (não fiscal) | V\* (faturação), E\* (faturação) | V X\* | V t, E t (contactos) | V t |
| M03 Ficha 360 | V\* | V E X\*, R\* (dados mascarados) | V E X c, R c | V E c | V\* (contratos, honorários) | V\* | V t (vista do portal) | V t (limitado) |
| M04 Cofre de acessos | V m\*, gere coleções; R só break-glass | V m\*, A (acessos temporários), R c | V m c, C E c, R c | V m c, R c (se atribuído) | - | V m\* (registos de revelação) | V t (lista do que o gabinete detém), pedir revogação | - |
| M05 Mapa mensal de obrigações | V\* | V E A X\* | V E A X c | V E X c (até "Pronta para submissão") | V\* | V X\* | V t (estado resumido) | V t (se PA permitir) |
| M06 Motor de obrigações | V | V C E | V C E A (validação obrigatória) | V | - | V | - | - |
| M07 Calendário fiscal | V | V E | V E | V | V | V | V t | V t |
| M08 Tarefas | V\* | V C E A D\* | V C E A c | V C E c, p | V C E p (administrativas) | V\* | V t (pedidos ao cliente) | V t |
| M09 Fecho mensal | V\* | V A\*, reabrir | V E A c, reabrir com SG | V E c (checklist) | V\* | V\* | - | - |
| M10 Contratos e avenças | V\* | V C E A D X\* | V c | - | V C E X\* | V X\* | V t | - |
| M11 Honorários e cobranças | V\* | V C E A X\* | V c | - | V C E X\*, A (até limite definido) | V X\* | V t (conta corrente) | - |
| M12 Gestão documental | V m\* | V C E D A X\* | V C E X c | V C E c | V\* (documentos do gabinete) | V\* | V C t, D t (antes de validado) | V C t |
| M13 Pedidos de documentos | V\* | V C E\* | V C E c | V C E c | V C E\* | V\* | V t, responder | V t, responder |
| M14 Portal do cliente (acessos) | V C E D\* | V C E A\* | V C c (convidar PA) | V c | - | V\* | V C E D t (utilizadores do seu cliente) | V p |
| M15 Registo de horas | V\* | V A X\* | V A c, C E p | C E p | V X\* | V\* | - | - |
| M16 Rentabilidade | V\* | V X\* | V c (Decisão pendente 4) | - | V X\* | V\* | - | - |
| M17 Leads e oportunidades | V C E D X\* | V C E A D X\* | V C E p | - | V\* | V\* | - | - |
| M18 Equipa e permissões | V C E D\* | V A\* (carteiras, acessos temporários) | V p, V (equipa da carteira) | V p | V p | V\* | - | - |
| M19 Relatórios | V\* | V X\* | V X c | V c | V X\* (financeiros) | V X\* | V X t | V t (se PA permitir) |
| M20 Auditoria | V X\* | V X\* | V c (eventos dos seus clientes) | - | - | V X\* | V t (acessos ao seu cliente e revelações) [Proposta] | - |
| M21 Integrações | V C E D | V A | - | - | - | V | - | - |
| M22 Configurações | V C E D | V E A (parâmetros de negócio) | V | V | V | V | - | - |

Notas à matriz:
1. Ninguém edita ou apaga registos de auditoria (M20); nem AD. A eliminação no fim do prazo de retenção é um processo automático registado.
2. "Apagar" é lógico por defeito. Apagamento definitivo só por processo de retenção (ver `GDPR_ASSESSMENT.md`) ou pedido de apagamento validado, com aprovação SG.
3. **R** em M03 refere dados pessoais mascarados (NISS, IBAN, documentos de identificação). **R** em M04 refere segredos de portais. Ambos exigem reautenticação MFA recente e justificação (`SECURITY_ARCHITECTURE.md`, C-SES-03).
4. **X** (exportar) é uma permissão separada da leitura e é sempre registada.
5. AU recebe conta com data de fim obrigatória e âmbito explícito (todos os clientes ou lista).
6. PA vê no M20 os eventos sobre o seu próprio cliente (quem do gabinete acedeu a documentos e revelou acessos). É uma medida de transparência que reforça a confiança, mas exige decisão (Decisão pendente 5).

## 5. Regra de carteira de clientes

- Tabela `cliente_equipa(cliente_id, user_id, funcao, desde, ate)` com funções `responsavel_cc`, `tecnico`, `apoio`.
- Um cliente tem exatamente um CC responsável ativo e zero ou mais técnicos.
- "c" na matriz significa: existe linha ativa em `cliente_equipa` para o utilizador e o cliente (`desde <= now()` e `ate is null or ate > now()`), ou o utilizador tem acesso temporário ativo a esse cliente (secção 6).
- SG vê todos os clientes. AD vê todos para suporte em leitura, e cada acesso de AD a uma ficha de cliente é registado.
- Alterações de carteira: propostas por CC ou SG, aprovadas por SG, registadas.
- [Proposta] Substituições em férias e ausências resolvem-se por acesso temporário, não por alargar a carteira.

## 6. Acessos temporários

| Campo | Regra |
|---|---|
| Beneficiário | Utilizador de equipa ativo (ou AU) |
| Âmbito | Lista de clientes e de módulos e operações (ex.: M05 V E para 3 clientes) |
| Revelação de segredos | Só se explicitamente incluída; nunca por defeito |
| Motivo | Texto obrigatório (ex.: "substituição em férias de X") |
| Aprovador | SG (ou CC responsável para a sua carteira, se o SG delegar) |
| Início e fim | Obrigatórios; máximo 30 dias [Proposta]; renovação exige nova aprovação |
| Aplicação | Expiração verificada na própria RLS (`now() < expira_em`), não apenas por tarefa agendada |
| Registo | Criação, uso, renovação e expiração registados em M20 |
| Fim antecipado | Revogável a qualquer momento por SG ou AD |

## 7. Acesso de emergência (break-glass)

- [Proposta] Para o cofre: duas pessoas (SG e outro SG ou CC) aprovam; acesso válido 4 h; alerta imediato a todos os SG; revisão obrigatória após uso.
- AD não revela segredos sem break-glass, mesmo sendo administrador técnico (segregação de funções).

## 8. Segregação de funções

| Conflito | Regra [Proposta] |
|---|---|
| Preparar e aprovar a mesma obrigação ou fecho | Quem coloca "Pronta para submissão" não pode marcar "Concluída" sem segundo utilizador, salvo SG ou exceção configurada para clientes de baixo risco |
| Criar utilizador e conceder-lhe acesso ao cofre | AD cria; SG aprova acesso ao cofre |
| Emitir nota de crédito ou abater dívida | AF prepara; SG aprova acima de limite a definir |
| Alterar regras do motor de obrigações | SG ou CC propõe; CC diferente valida antes de produção (exigência do briefing para M06) |
| Gerir integrações e ver dados | AD configura integrações sem precisar de ler conteúdo fiscal |

[Hipótese] Num gabinete pequeno, algumas regras de dupla aprovação podem ser inviáveis no dia a dia. A alternativa é permitir exceção registada com revisão a posteriori pelo SG.

## 9. Entrada, mudança e saída de colaboradores

Entrada: conta criada por AD, papel e carteira aprovados por SG, MFA registado antes de qualquer acesso a dados (política `aal2`).

Mudança de funções: carteira e papel revistos no mesmo dia; acessos antigos terminados, não acumulados.

Saída (mesmo dia):
1. Desativar conta e terminar sessões (padrão `ativo()` já existente, mais sign-out global).
2. Remover de todas as coleções do cofre e do gestor de segredos externo.
3. Listar todos os segredos que a pessoa revelou nos últimos 12 meses [Proposta] (a partir do registo M04) e iniciar rotação desses acessos com os clientes ou retirar representações em nome da pessoa (ver `CREDENTIAL_VAULT_DESIGN.md`).
4. Retirar o colaborador como representante ou subutilizador nos portais oficiais em que tenha sido designado pessoalmente.
5. Recolher equipamentos e confirmar que não há cópias locais de documentos.
6. Registar a conclusão do checklist em M18 e M20.

## 10. Implementação técnica (resumo)

- Tabelas: `papeis`, `permissoes(papel, modulo, operacao, ambito)`, `utilizador_papeis`, `cliente_equipa`, `acessos_temporarios`, `portal_membros(cliente_id, user_id, papel, ativo)`.
- Função privada `crm_private.pode(p_modulo text, p_operacao text, p_cliente uuid) returns boolean`, `stable security definer set search_path = ''`, usada em todas as políticas.
- Políticas restritivas transversais: MFA `aal2` (equipa), `ativo()`, e isolamento por `cliente_id` no portal.
- Testes PGlite por papel e por módulo: para cada célula "-" da matriz, um teste que confirma a recusa; para o portal, testes cruzados com dois clientes sintéticos.

## 11. Decisões pendentes para o Luiz

1. Validar a lista de 8 papéis e confirmar se existem outras funções reais no gabinete (ex.: recursos humanos ou processamento salarial).
2. Confirmar se a equipa trabalha por carteira de clientes ou se todos tratam de todos (muda o âmbito "c").
3. Definir se o Administrador é uma pessoa técnica externa ou um sócio (afeta a segregação de funções e o break-glass).
4. Decidir se o CC vê a rentabilidade (M16) dos clientes da sua carteira.
5. Decidir se o admin do cliente vê no portal o registo de acessos e revelações do gabinete ao seu cliente.
6. Definir o limite de valor para aprovação de notas de crédito e abates (M11).
7. Aprovar a duração máxima de 30 dias para acessos temporários.

## Fontes

- Repositório interno (factos verificados): `crm/supabase-migration-permissoes.sql`, `crm/supabase-migration-permissao-edicao.sql`, `crm/ENTREGA-PERMISSOES.md`.
- Módulos M01 a M22: `RD-ERP/00_PROJECT_MANAGEMENT/RD-01_BRIEF.md`.
- Sem fontes externas novas neste documento; requisitos de MFA e sessão em `SECURITY_ARCHITECTURE.md`.
