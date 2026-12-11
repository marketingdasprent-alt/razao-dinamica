Estado: Proposto (mapeamento verificado contra `PROTOTYPE/app.js` em 2026-12-09; não há imagens de mockup)

# Mockups de alta fidelidade

## O que existe e o que não existe

- [Facto verificado] Os mockups de alta fidelidade desta fase são o protótipo navegável em `../PROTOTYPE/` (HTML, CSS e JavaScript estáticos, sem servidor e sem rede), com dados sintéticos. Cada dado inventado leva a etiqueta «fictício» e a página mostra uma faixa de protótipo.
- [Facto verificado] Esta pasta não contém imagens (PNG, SVG, PDF ou Figma). Não foram geradas capturas de ecrã nem imagens de mockup; qualquer imagem teria de ser tirada do protótipo por quem o abra no navegador.
- [Facto verificado] Os mockups preliminares do responsável não foram encontrados na máquina (indicado no `RD-01_BRIEF.md`). O protótipo foi desenhado sem os ver, por isso pode divergir do que o responsável tinha em mente. Quando estiverem disponíveis, devem ser comparados com o protótipo ecrã a ecrã.
- Os ficheiros Excel da equipa (acessos, controlo de clientes, mapa mensal) também não estão disponíveis; os campos, colunas e dados do protótipo são ilustrativos.

## Como abrir

1. Abrir `RD-ERP/04_DESIGN_SYSTEM/PROTOTYPE/index.html` no navegador (duplo clique, ou servidor local à escolha). A navegação usa o hash do endereço, por isso funciona a partir de ficheiro.
2. Ir direto a um ecrã com `index.html#/<slug>`, por exemplo `index.html#/s08-mapa-mensal`. O índice (`index.html`, sem hash) lista todos os ecrãs.
3. Para ver o menu e as permissões de cada perfil, usar «Ver como» na barra superior (SG, CC, TC, AF, AD, AU). Só existe no protótipo.
4. Os 8 estados de sistema estão todos em `index.html#/estados`. O estado «Sem permissões» aparece também em qualquer ecrã vedado ao perfil escolhido.
5. Largura: verificar a 1280 px (ou 1440 px) e a 375 px; o protótipo tem pontos de rutura a 1100 e 640 px.

Limitações: qualquer código de 6 dígitos é aceite no segundo fator; as ações gravam só em memória ou mostram toasts de simulação; [Hipótese] ao recarregar a página os dados repõem-se. Não é autenticação nem persistência reais.

## Mapa de ecrãs para o protótipo

Ver detalhes (módulo, perfis, prioridade) em `../SCREEN_INVENTORY.md`. Estados de sistema: números da secção 5 de `../DESIGN_SYSTEM.md` (1 a carregar, 2 vazio, 3 erro, 4 sem permissões, 5 confirmação, 6 sucesso, 7 dados indisponíveis, 8 sessão expirada).

| ID | Ecrã | Abrir | Estados a rever |
|---|---|---|---|
| S01 | Login | `#/s01-login` e `#/s01-login?passo=mfa` | 1, 3, 8 |
| S02 | Recuperação de acesso | `#/s02-recuperacao-acesso` | 1, 3, 6 |
| S03 | Dashboard | `#/s03-dashboard` | 1, 2, 3, 4, 7 |
| S04 | Lista de clientes | `#/s04-clientes` | 1, 2, 3, 5, 6 |
| S05 | Novo cliente | `#/s05-novo-cliente` | 1, 3, 5, 6 |
| S06 | Ficha individual | `#/s06-ficha-cliente?id=C002` | 1, 2, 3, 4, 7 |
| S07 | Cofre de acessos | `#/s07-cofre-acessos`, pedido em `#/s07-cofre-acessos?pedido=1` | 1, 2, 3, 4, 5, 7, 8 |
| S08 | Mapa mensal de obrigações | `#/s08-mapa-mensal` | 1, 2, 3, 4, 5, 6, 7 |
| S09 | Detalhe de obrigação | `#/s09-detalhe-obrigacao` (abrir a partir de uma célula do mapa) | 1, 2, 3, 4, 5 |
| S10 | Calendário fiscal | `#/s10-calendario-fiscal` | 1, 2, 3 |
| S11 | Tarefas em lista | `#/s11-tarefas-lista` | 1, 2, 3, 4 |
| S12 | Tarefas em Kanban | `#/s12-tarefas-kanban` | 1, 2, 3, 4 |
| S13 | Detalhe de tarefa | `#/s13-detalhe-tarefa` (abrir a partir de uma tarefa) | 1, 3, 4, 5, 6 |
| S14 | Fecho mensal | `#/s14-fecho-mensal` | 1, 2, 3, 4, 5, 6 |
| S15 | Contratos e avenças | `#/s15-contratos` | 1, 2, 3, 4, 5 |
| S16 | Honorários e cobranças | `#/s16-honorarios` | 1, 2, 3, 4 |
| S17 | Gestão documental | `#/s17-documentos` | 1, 2, 3, 4, 5 |
| S18 | Pedidos de documentos | `#/s18-pedidos-documentos` | 1, 2, 3, 6 |
| S19 | Registo de horas | `#/s19-registo-horas` | 1, 2, 3 |
| S20 | Rentabilidade | `#/s20-rentabilidade` | 1, 2, 3, 4, 7 |
| S21 | Leads | `#/s21-leads` | 1, 2, 3, 4, 5, 6 |
| S22 | Equipa (e carga) | `#/s22-equipa` | 1, 2, 3 |
| S23 | Permissões e acessos temporários | `#/s23-permissoes` | 1, 3, 4, 5, 6 |
| S24 | Relatórios | `#/s24-relatorios` | 1, 2, 3, 4, 5, 6 |
| S25 | Auditoria | `#/s25-auditoria` | 1, 2, 3, 4, 7 |
| S26 | Integrações | `#/s26-integracoes` | 1, 3, 4, 7 |
| S27 | Configurações | `#/s27-configuracoes` e motor de obrigações em `#/s27-configuracoes?sec=regras` | 1, 3, 4, 5, 6 |
| S28 | Portal: dashboard | `#/s28-portal-dashboard` | 1, 2, 3, 8 |
| S29 | Portal: documentos | `#/s29-portal-documentos` | 1, 2, 3, 6, 8 |
| S30 | Portal: obrigações | `#/s30-portal-obrigacoes` | 1, 2, 3, 8 |
| S31 | Portal: honorários | `#/s31-portal-honorarios` | 1, 2, 3, 8 |
| S32 | Portal: comunicações | `#/s32-portal-comunicacoes` | 1, 2, 3, 6, 8 |

A coluna «Estados a rever» indica os estados que o desenho do ecrã deve prever (proposta); o protótipo não os demonstra todos em cada ecrã, só como padrões em `#/estados`.

## Estados de sistema (referência visual)

| N.º | Estado | Onde ver no protótipo |
|---|---|---|
| 1 | A carregar | `#/estados` (cartão 1) |
| 2 | Vazio | `#/estados` (2); no mapa mensal ou em clientes, filtrar sem resultados |
| 3 | Erro | `#/estados` (3) |
| 4 | Sem permissões | `#/estados` (4); em «Ver como» escolher TC e abrir `#/s15-contratos`, ou AF e abrir `#/s07-cofre-acessos` |
| 5 | Confirmação | `#/estados` (5); converter lead em S21 |
| 6 | Sucesso | `#/estados` (6); aprovar fecho em S14 |
| 7 | Dados indisponíveis | `#/estados` (7) |
| 8 | Sessão expirada | `#/estados` (8) |

## Defeitos conhecidos do protótipo (não corrigidos nesta tarefa)

- [Facto verificado pela leitura do código] O roteador desenha `s03-dashboard` sem barra lateral e `s28-portal-dashboard` dentro do shell do backoffice (`app.js`, linhas 713 e 714). Ver `../INFORMATION_ARCHITECTURE.md`, secção 1.
- IBM Plex Sans não é carregada; se não estiver instalada no computador, o navegador usa Segoe UI ou a fonte de sistema.
- Os logos usados são os de `PROTOTYPE/assets/`; não foram comparados com o manual de marca (não disponível).

## Decisões pendentes para o Luiz

1. Fornecer os mockups preliminares e os ficheiros de marca (logos oficiais, manual), para comparar com o protótipo e fixar a cor de ação.
2. Aprovar que o protótipo navegável é o artefacto de mockup desta fase, ou pedir imagens ou ficheiros de design (Figma) para uma fase seguinte.
3. Escolher 3 a 5 pessoas da equipa para testar o fluxo do mapa mensal no protótipo, antes de qualquer desenvolvimento.

## Atualização 2026-12-11 (iteração de navegação)

- [Facto verificado] Acrescentadas `#/navegacao` (mapa de navegação e correspondência S01 a S32) e `#/guia-estilo` (cores, tipografia, componentes, estados).
- [Facto verificado] Menu reagrupado em 4 grupos: Operação fiscal, Clientes e documentos, Financeiro, Equipa e administração.
- [Facto verificado] Painel: indicadores com filtro (`s18...?f=abertos`, `s16...?f=vencidos`), faixa «Rotinas frequentes»; detalhe da obrigação com «Voltar ao mapa de <mês e filtros>».
- [Facto verificado] Em navegador (servidor local): páginas novas, filtros do painel, botão «Voltar ao mapa de novembro 2026, estado em atraso» e 4 grupos do menu funcionam, sem erros de consola (exceto favicon 404). Corrigido transbordo horizontal a 375 px (`minmax(0,1fr)`). Capturas: `painel-1280.png`, `painel-375.png`.
- [Hipótese] O mapa mensal tem rolagem horizontal ligeira a 375 px (438 px), por rever.
