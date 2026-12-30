# Revisão "produto premium": Ficha do cliente (Resumo) e menus

Base: captura do Luiz (Alfa Ensaio QA, Resumo, tema escuro, ~1667 px). Regras para o DEV, só CSS/markup, sem mudar dados nem modelo.

## Defeitos observados e correção

1. **Cabeçalho, ações inconsistentes.** "Como funciona" é texto solto, sem botão, e quebra a simetria da fila (Voltar, Nova tarefa, Pedir documentos, Editar, Ver no mapa).
   Correção: mover "Como funciona" para um ícone "?" (botão ghost 36 px) à direita, ou para o menu do utilizador. Todos os botões com a mesma altura (36 px), raio e espaçamento (8 px). Primário (Ver no mapa) só um, sempre o último.
2. **Faixa de KPIs desigual.** "Equipa responsável" usa fonte menor, duas linhas e separador "·", e os outros três têm rótulo 12 px + valor 20 px.
   Correção: mesma estrutura nos 4 cartões (rótulo, valor, altura fixa 72 px). Equipa: avatares sobrepostos (iniciais) + "2 pessoas" no valor, nomes completos em tooltip.
3. **Cartão "Obrigações do mês" desalinhado.** "Ver tudo" fica abaixo do subtítulo, nos outros cartões fica no cabeçalho, à direita. Selos empilhados em 2 linhas com alturas diferentes por linha; texto do impedimento largo e solto.
   Correção: "Ver tudo" sempre na linha do título. Linha de obrigação em grelha fixa: nome (1fr) | selos (auto, alinhados à direita, uma só linha, sem quebra) | prazo (64 px, alinhado à direita). Impedimento como sub-linha recuada (12 px, cor secundária, truncada em 1 linha com tooltip).
4. **Três colunas de alturas diferentes.** O vazio por baixo do cartão da esquerda e do centro cria "buracos".
   Correção: colunas com `align-items: start` e cartões sem `min-height` forçado, ou 2 colunas (60/40). Não esticar cartões para igualar alturas.
5. **Texto truncado em "Atividade recente".** "(dado ..." corta a informação sem tooltip, com data desalinhada.
   Correção: 2 linhas máx. (`line-clamp: 2`), data numa coluna fixa à direita, `title` com texto completo.
6. **Abas.** Larguras iguais esticam o texto e criam vazios.
   Correção: abas com largura do conteúdo + padding 16 px, alinhadas à esquerda, ativa com sublinhado ou pílula; overflow com scroll discreto em vez de quebra.
7. **Estados vazios.** Três cartões com padrões diferentes (ícone+título+texto, com e sem botão).
   Correção: um só padrão (ícone 32 px, título, 1 linha de ajuda, ação opcional), centrado ou sempre alinhado à esquerda, o mesmo em todo o produto.

## Sistema (vale para todos os menus)

- Espaçamento múltiplo de 4 (8, 12, 16, 24). Margem de cartão 16; gap entre cartões 16.
- Tipografia: título de página 24/600; título de cartão 16/600; rótulo 12/500 secundário; corpo 14/400. Só estes tamanhos.
- Selos: altura 24, raio 6, texto 12/500, uma linha (`white-space: nowrap`). Se não couber, mostrar só o selo principal e "+1".
- Bordas 1 px de baixo contraste; sem sombras fortes; cantos 12 px nos cartões.
- Alvos clicáveis ≥ 32 px. Foco visível a 2 px.
- Nenhum texto sem truncar (ellipsis + tooltip) e nenhuma quebra de botão em 2 linhas.

## Critério de aceitação

Comparar em 1280×720, 1440×900 e 1667×855, claro e escuro: sem quebra de linha em botões e selos, alturas de cartões e KPIs iguais por fila, "Ver tudo" na linha do título em todos os cartões.
