# 02 - Inventário de ecrãs (estado «antes»)

Responsável: UX QA · Missão RD-EXCELLENCE-001 · Data: 2026-12-20
Ambiente: 8820 sintético, versão v8 (manifesto `aceitacao-ux-05719ec5d35a`). Só dados de ensaio. Sem alterações de código.
Legenda: **V** = verificado em navegador · **N/V** = não verificado nesta ronda.

## Ecrãs do backoffice

| Slug | Ecrã | Abre (AD) | Notas |
|---|---|---|---|
| s01-login | Entrar | V | Ligação «Entrar no portal do cliente». Regista `GET /api/auth/eu 401` na consola sem sessão (ruído). |
| s02-alterar-palavra / s02-legal / s02-recuperacao-acesso | Palavra-passe, legal, recuperação | N/V | |
| s03-dashboard | Painel | V | Altura 1154 px a 1280×720 (scroll). |
| s04-clientes | Carteira | V | Tabs Ativos/Inativos, Filtros, Exportar, «⋯» por linha. Sem seleção em massa. |
| s05-novo-cliente (`?id=` edita) | Novo / Editar cliente | V | 1280×720: altura 1100, «Guardar» abaixo da dobra. 1440×900: cabe. |
| s06-ficha-cliente | Ficha do cliente | V | 8 separadores. |
| s07-cofre-acessos | Cofre de acessos | V (carrega) | Conteúdo não inspecionado em detalhe. |
| s08-mapa-mensal | Mapa mensal | V | Tabela de 1290 px dentro de contentor com scroll (esperado). |
| s09-detalhe-obrigacao | Detalhe de obrigação | N/V | |
| s10-calendario-fiscal | Agenda fiscal | V (carrega) | |
| s11-tarefas-lista / s12-tarefas-kanban | Tarefas | V (carrega) | Salto de nível de título (1 por ecrã). |
| s13-detalhe-tarefa | Detalhe de tarefa | N/V | |
| s14-fecho-mensal | Fecho mensal | V | «Sem permissão» para AD e fora do menu. |
| s17-documentos / s18-pedidos-documentos | Documentos / Pedidos | V (carrega) | Salto de nível de título em Pedidos. |
| s19-registo-horas | Registo de horas | V (carrega) | |
| s21-leads | Leads | V (carrega) | |
| s23-permissoes | Utilizadores e permissões | V | Tabs Utilizadores / Desativadas / Cargos e permissões. |
| s25-auditoria | Auditoria | V (carrega) | |
| s27-configuracoes | Configurações | V (carrega) | |
| meu-trabalho, regras-fiscais | O meu trabalho, Regras fiscais | V | |
| s15, s16, s20, s22, s24, s26 | Contratos, Honorários, Rentabilidade, Equipa, Relatórios, Integrações | V (ocultos) | `OCULTOS_MVP`: redireciona para o Painel com «Módulo indisponível nesta versão». |
| s28-s32 | Portal do cliente | **N/V** | Sem conta de portal nas sete contas. Não inspecionado. |

## Menu por perfil (verificado)

| Perfil | Aterra em | Vê | Bloqueado («Sem permissão») |
|---|---|---|---|
| AD (Administrador) | Painel | Tudo exceto ocultos | Fecho mensal |
| AU (Auditor antigo) | O meu trabalho | O meu trabalho, Tarefas, Agenda, Horas, Clientes, Mapa, Gestão do gabinete | Painel, Cofre, Fecho, Permissões; Novo cliente «Registo indisponível» |
| AF2 (Administrativo sem edição) | O meu trabalho | Inclui Cofre | Painel, Auditoria, Utilizadores |
| SG, AF, CC, TC | | | **N/V** |

## Capturas (antes)

`evidencias/antes/ux/`: 01 login · 02 painel 1280 · 03 mapa 1280 · 04 carteira 1280 · 05 ficha 1280 · 06 editar 1280 · 07 painel 1440 claro · 08 utilizadores 1440 claro · 09 carteira zoom 200% (emulado) · 10 painel 2560.

## Limites desta ronda
- Viewports reais 1264/1424/2544 (scrollbar de ~16 px); zoom 125/150/200% **emulado** por viewport + escala, não zoom real do navegador.
- Ecrãs 1366×768, 1536×864, 1920×1080, portal 360/390/430/768 px: **N/V**.
- Perfis SG, AF, CC, TC não testados.

---

# Fase «depois» (v9, 8821)

| Item | Resultado |
|---|---|
| Rotas varridas (AD, 1280×720, escuro) | 18 abertas, 1 `h1` cada, sem overflow horizontal, sem campos sem rótulo; Fecho mensal = «Sem permissão» |
| Ecrãs/rotas novos ou alterados | Carteira com filtros na URL (`?q=&status=&owner=&tc=&regime=&type=&servico=&vista=`) e paginação; `#/portal-entrar` (entrada do portal) inspecionado (360/390/768) |
| Painel como SG (Sara) | Abre em Painel; Cofre, Permissões e Auditoria abrem; Fecho mensal «Sem permissão» |
| AD | Aterra em «O meu trabalho» (v8 aterrava no Painel; não confirmado se é por perfil/estado) |
| Perfis AU, AF, AF2, CC, TC na v9 | **N/V** |
| Portal autenticado (s28-s32) | **N/V** (sem conta de portal) |
| Evidência | `evidencias/depois/ux/` (10 capturas: 02, 04, 05, 06, 07, 09, 10, 11, 12, 13) |

---

# Fase «v10» (8821)

Ecrãs distintos **verificados por mim na v10: 2** (Login `#/s01-login`; Entrada do portal `#/portal-entrar`), em 1280×720 e 390, sem overflow. Os restantes 16 das 18 rotas autenticadas da v9 **não foram revistos na v10** (sessão expirada; sem login no Vault para a 8821). Do DEV: 18 rotas × 1280 e 640 (nível D, não confirmado). Fluxos: 7 cenários/63 passos S1–S7 pela Integração QA (API). Perfis na UI v10: nenhum.

## Fase v10 autenticada (RD-EXCELLENCE-002, base de comparação)

Medição ANTES das correções sobre a v10 preservada (8820, perfil SG, dados sintéticos): ver `Shared/RD-EXCELLENCE-002/ux-v10/MEDICOES-V10.md` (12 operações, atritos F-A…F-N, Etapa 3 parcial) e `medicoes-v10.json`. Atritos novos: Carteira com overflow horizontal a 375 px; histórico do cliente sem validação de pedido nem horas; «Situação do mês» da Carteira contradiz o Mapa; valor por omissão de «Mudar estado para» diferente do estado atual. Perfis AD/AF/AF2/CC/TC/AU e portal autenticado: N/V até desbloqueio de separadores de outro agente. Sem alterações a código.
