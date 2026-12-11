Estado: Proposto (ecrãs e rotas verificados no protótipo em 2026-12-09; módulo, perfis e prioridades são propostas a alinhar com os requisitos)

# Inventário de ecrãs S01 a S32

Fontes: lista oficial dos 32 ecrãs no `RD-01_BRIEF.md` (responsável); rotas e perfis lidos em `PROTOTYPE/app.js` (`NAV`, `EXTRA_PERM`, `S[...]`, linhas 116 a 130 e 170 a 666); prioridades alinhadas com a distribuição de FR por módulo em `02_REQUIREMENTS/FUNCTIONAL_REQUIREMENTS.md` (secção 2 e convenções P0 a P3).

## 1. Convenções

- Rota do protótipo: abrir `PROTOTYPE/index.html#/<slug>` (hash). Os slugs são [Facto verificado] em `app.js`.
- Perfis internos: SG sócio/gestor, CC contabilista certificado, TC técnico de contabilidade, AF administrativo/financeiro, AD administrador, AU auditor só leitura. Perfis do portal: PA administrador do cliente e PU utilizador do cliente (`05_SECURITY_COMPLIANCE/ACCESS_CONTROL_MATRIX.md`); o protótipo mostra o portal sem distinguir PA de PU.
- «Perfis com acesso» é o que o protótipo permite no menu e em `allowed()`; é [Facto verificado] para S03 a S27. Dentro de cada ecrã, as operações (criar, editar, aprovar, exportar, revelar) e o âmbito por carteira dependem da matriz de controlo de acessos, não do menu. «Todos» abaixo significa SG, CC, TC, AF, AD e AU.
- Estados de sistema: números da secção 5 do `DESIGN_SYSTEM.md`: 1 a carregar, 2 vazio, 3 erro, 4 sem permissões, 5 confirmação, 6 sucesso, 7 dados indisponíveis, 8 sessão expirada. A coluna indica os que se aplicam ao desenho (proposta). No protótipo só alguns têm demonstração própria: a página `#/estados` mostra os 8 padrões, o estado 4 aparece em qualquer ecrã vedado ao papel escolhido em «Ver como», e o 7 no cofre de acessos [Hipótese: não verificado em cada ecrã].
- Prioridade [Proposta]: P0 obrigatório no MVP, P1 logo após o MVP, P2 fases seguintes, P3 futuro. Segue a prioridade dominante dos FR do módulo (M05 17 P0, M06 14 P0, M02 10 P0, M03 8 P0, M18 7 P0, M04 5 P0, M20 5 P0, M01 4 P0, M07 4 P0; M08 a M16 sem P0, exceto M17 com 1 P0).

## 2. Autenticação

| ID | Ecrã | Slug do protótipo | Módulo | Perfis | Estados de sistema | Prio. | Notas |
|---|---|---|---|---|---|---|---|
| S01 | Login | `s01-login` (e `s01-login?passo=mfa` para o segundo fator) | M18 (autenticação), M22 | Público (equipa) | 1, 3, 8 | P0 | Email profissional, MFA com código de 6 dígitos, ligação para o portal do cliente. O protótipo aceita qualquer código; não é autenticação real |
| S02 | Recuperação de acesso | `s02-recuperacao-acesso` | M18 | Público | 1, 3, 6 | P0 | Ligação de redefinição por email; perda de dispositivo MFA remetida ao administrador. Resposta idêntica exista ou não a conta [Proposta] |

## 3. Operação e clientes

| ID | Ecrã | Slug do protótipo | Módulo | Perfis | Estados de sistema | Prio. | Notas |
|---|---|---|---|---|---|---|---|
| S03 | Dashboard | `s03-dashboard` | M01 | Todos | 1, 2, 3, 4, 7 | P0 | KPIs (em atraso, prontas, pedidos abertos, honorários vencidos), riscos de incumprimento, carga da equipa. Valores financeiros dependem do perfil [Proposta] |
| S04 | Lista de clientes | `s04-clientes` | M02 | Todos | 1, 2, 3, 5, 6 | P0 | Pesquisa, filtros, ordenação, paginação, importação e exportação Excel. Substitui `controloClientes.xlsx` (conteúdo por confirmar: ficheiro indisponível) |
| S05 | Novo cliente | `s05-novo-cliente` | M02, M17 | SG, CC, AD (`EXTRA_PERM`) | 1, 3, 5, 6 | P0 | Assistente de 6 passos: dados gerais, enquadramento fiscal, serviços e avença, equipa, acessos e consentimentos, revisão. Pré-visualização das obrigações geradas pelo motor (regras ilustrativas) |
| S06 | Ficha individual | `s06-ficha-cliente?id=C002` | M03 | Todos | 1, 2, 3, 4, 7 | P0 | 13 separadores: Resumo, Dados gerais, Fiscal, Contactos, Contratos, Obrigações, Tarefas, Documentos, Acessos, Honorários, Horas, Comunicações, Histórico. Separadores financeiros condicionados ao perfil [Proposta] |
| S07 | Cofre de acessos | `s07-cofre-acessos` (e `s07-cofre-acessos?pedido=1` para o pedido de revelação) | M04 | SG, CC, TC, AD, AU (AF sem acesso) | 1, 2, 3, 4, 5, 7, 8 | P0 | Só metadados e referências; segredos no gestor externo [Proposta, CREDENTIAL_VAULT_DESIGN.md]. Pedido em 4 passos. Substitui `Acessos Clientes.xlsx` (indisponível) |

## 4. Obrigações, calendário e tarefas

| ID | Ecrã | Slug do protótipo | Módulo | Perfis | Estados de sistema | Prio. | Notas |
|---|---|---|---|---|---|---|---|
| S08 | Mapa mensal de obrigações | `s08-mapa-mensal` | M05 (M06 para colunas) | Todos | 1, 2, 3, 4, 5, 6, 7 | P0 | Prioritário. Clientes em linhas, obrigações em colunas, 10 estados, fases preparação/submissão/aceitação/pagamento, filtros, pesquisa, seleção múltipla e lote com anular, colunas configuráveis, densidade, exportação, progresso. Substitui `mapa_mensal_conta...xlsx` (indisponível) |
| S09 | Detalhe de obrigação | `s09-detalhe-obrigacao?c=<cliente>&o=<obrigação>` | M05 | Todos (`EXTRA_PERM`) | 1, 2, 3, 4, 5 | P0 | Estado, fases, evidências, histórico, prazo legal e interno; transições com motivo. «Não aplicável» mostra estado vazio explicativo |
| S10 | Calendário fiscal | `s10-calendario-fiscal` | M07 | Todos | 1, 2, 3 | P0 | Vista mensal; em ecrã estreito passa a lista. Feriados vêm das configurações (S27) |
| S11 | Tarefas em lista | `s11-tarefas-lista` | M08 | Todos | 1, 2, 3, 4 | P1 | Alternância Lista e Quadro mantém filtros [Hipótese] |
| S12 | Tarefas em Kanban | `s12-tarefas-kanban` | M08 | Todos | 1, 2, 3, 4 | P1 | 4 colunas; no telemóvel colunas de 80 % da largura com rolagem horizontal |
| S13 | Detalhe de tarefa | `s13-detalhe-tarefa?id=<tarefa>` | M08 | Todos | 1, 3, 4, 5, 6 | P1 | Subtarefas, dependências, checklist, recorrência |
| S14 | Fecho mensal | `s14-fecho-mensal?id=<cliente>` | M09 | Todos; aprovar só SG e CC | 1, 2, 3, 4, 5, 6 | P1 | Checklist de 6 itens, estados Em curso, Pronto para aprovação, Aprovado, Reaberto; reabertura com motivo e aprovação do sócio-gestor |

## 5. Financeiro, documentos e pedidos

| ID | Ecrã | Slug do protótipo | Módulo | Perfis | Estados de sistema | Prio. | Notas |
|---|---|---|---|---|---|---|---|
| S15 | Contratos e avenças | `s15-contratos` | M10 | SG, CC, AF, AD, AU | 1, 2, 3, 4, 5 | P1 | Contratos versionados. Valores sintéticos |
| S16 | Honorários e cobranças | `s16-honorarios` | M11 | SG, CC, AF, AD, AU | 1, 2, 3, 4 | P2 | Sem emissão de fatura: só referências a documentos do software certificado (decisão do briefing) |
| S17 | Gestão documental | `s17-documentos` | M12 | Todos | 1, 2, 3, 4, 5 | P1 | Pastas por cliente e período, versões, prazo de retenção (prazos por validar em `GDPR_ASSESSMENT.md`) |
| S18 | Pedidos de documentos | `s18-pedidos-documentos` | M13 | Todos | 1, 2, 3, 6 | P1 | Lembretes D+3 e D+6 e escalada [Proposta]; pedido aberto põe a célula do mapa em «A aguardar documentação». Abre gaveta «Novo pedido» |
| S19 | Registo de horas | `s19-registo-horas` | M15 | Todos | 1, 2, 3 | P2 | Alimenta S20 |
| S20 | Rentabilidade | `s20-rentabilidade` | M16 | SG, CC, AF, AD, AU | 1, 2, 3, 4, 7 | P2 | Depende de horas e honorários |

## 6. Leads, equipa e gestão

| ID | Ecrã | Slug do protótipo | Módulo | Perfis | Estados de sistema | Prio. | Notas |
|---|---|---|---|---|---|---|---|
| S21 | Leads | `s21-leads` | M17 | SG, CC, AF, AD, AU | 1, 2, 3, 4, 5, 6 | P1 | Continuidade do CRM atual (Novo, Contactado, Qualificado, Proposta enviada, Ganho, Perdido). «Converter em cliente» abre S05 |
| S22 | Equipa | `s22-equipa` | M18, M08 (carga) | Todos | 1, 2, 3 | P0 | O slug do protótipo mostra equipa e carga semanal. Gestão de utilizadores está em S23 |
| S23 | Permissões | `s23-permissoes` | M18 | SG, AD, AU | 1, 3, 4, 5, 6 | P0 | Três separadores: Utilizadores, Papéis e permissões (excerto da matriz), Acessos temporários (aprovação, prazo, motivo). Destino do «Pedir acesso temporário» do estado 4 |
| S24 | Relatórios | `s24-relatorios` | M19 | Todos | 1, 2, 3, 4, 5, 6 | P1 | Exportação Excel e PDF; cada exportação fica na auditoria |
| S25 | Auditoria | `s25-auditoria` | M20 | SG, CC, AD, AU | 1, 2, 3, 4, 7 | P0 | Registo imutável, exportável; ninguém edita ou apaga, nem o administrador |
| S26 | Integrações | `s26-integracoes` | M21 | SG, AD, AU | 1, 3, 4, 7 | P1 | Classificação M21 (Confirmada a Fora do âmbito inicial); não se assumem APIs públicas |
| S27 | Configurações | `s27-configuracoes` (e `?sec=regras` para o motor de obrigações) | M22, M06 | Todos para ver; editar só SG e AD | 1, 3, 4, 5, 6 | P0 | Gabinete, segurança (MFA, fim de sessão), calendário (feriados), notificações; para os outros perfis é só leitura. Regras de obrigações versionadas sujeitas a validação por CC |

## 7. Portal do cliente

O portal tem layout próprio (sem barra lateral do backoffice) e é isolado por cliente (M14). Os perfis são PA e PU; o protótipo não os distingue, usa um cliente sintético fixo.

| ID | Ecrã | Slug do protótipo | Módulo | Perfis | Estados de sistema | Prio. | Notas |
|---|---|---|---|---|---|---|---|
| S28 | Portal: dashboard | `s28-portal-dashboard` | M14 | PA, PU | 1, 2, 3, 8 | P2 | «O que precisamos de si», próximos prazos, conta corrente resumida |
| S29 | Portal: documentos | `s29-portal-documentos` | M14, M12, M13 | PA, PU | 1, 2, 3, 6, 8 | P2 | Envio por zona de largar ficheiros, resposta a pedidos. Verificação de tipo e tamanho dos ficheiros [Proposta] |
| S30 | Portal: obrigações | `s30-portal-obrigacoes` | M14, M05, M07 | PA, PU (PU conforme o que o PA permitir) | 1, 2, 3, 8 | P2 | Visão simplificada do estado e dos pagamentos; nunca expõe notas internas |
| S31 | Portal: honorários | `s31-portal-honorarios` | M14, M11 | PA (PU conforme permissão) | 1, 2, 3, 8 | P2 | Conta corrente e documentos do software certificado; sem faturação no ERP |
| S32 | Portal: comunicações | `s32-portal-comunicacoes` | M14, M03 | PA, PU | 1, 2, 3, 6, 8 | P2 | Conversa com a equipa; aviso fixo «não envie senhas por mensagem» |

## 8. Páginas extra do protótipo (fora dos 32)

| Slug | Função |
|---|---|
| `index` (ou sem hash) | Índice navegável dos 32 ecrãs e da página de estados |
| `estados` | Referência visual dos 8 estados de sistema (secção 5 do `DESIGN_SYSTEM.md`) |

## 9. Cobertura e lacunas

- [Facto verificado] Os 32 slugs de S01 a S32 existem em `app.js`.
- [Facto verificado] O protótipo só desenha o estado «sem permissões» de forma sistemática (qualquer ecrã vedado ao papel). Os restantes estados aparecem como padrões em `#/estados`; a aplicação a cada ecrã é proposta.
- [Facto verificado pela leitura do código] O roteador do protótipo desenha S03 sem o shell do backoffice e S28 com ele (regex em `app.js`, linhas 713 e 714); detalhe em `INFORMATION_ARCHITECTURE.md`, secção 1. Corrigir no protótipo na próxima iteração.
- [Hipótese] Não há ecrã dedicado a M06 (motor de obrigações), que o protótipo acomoda em `s27-configuracoes?sec=regras`; por ser P0 em requisitos, pode justificar ecrã próprio. Ver decisão 1.
- Sem ecrã para PA gerir utilizadores do portal (M14 FR de utilizadores do cliente): [Hipótese] cabe em S28 ou num ecrã novo; ver decisão 2.

## Decisões pendentes para o Luiz

1. Motor de obrigações (M06): manter como secção de Configurações (S27) ou aprovar um 33.º ecrã dedicado, dado que concentra 14 requisitos P0.
2. Gestão de utilizadores do cliente no portal (PA): ecrã novo fora da lista de 32, ou subsecção de S28.
3. Confirmar as prioridades P0 a P3 por ecrã, em especial S22 e S27 como P0 e o portal (S28 a S32) como P2.
4. Confirmar o acesso de AF ao cofre (hoje sem acesso no protótipo) e de TC a contratos, honorários e rentabilidade (hoje sem acesso), a validar contra `ACCESS_CONTROL_MATRIX.md`.
