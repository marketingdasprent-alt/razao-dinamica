Estado: Confirmado

# RD-UX-02 · Medições antes e depois

Resumo: tempos, interacções e mudanças de rota medidos no Chrome local com dados fictícios.

## Resumo em cinco linhas

1. A linha de base cobre os 12 cenários, com duas larguras para UX-11.
2. Na linha de base, UX-05 e UX-09 cumpriram o objectivo ensaiado.
3. A pesquisa por NIF e a reposição da posição da matriz falharam na linha de base.
4. A pesquisa inicial do técnico sugeriu uma ficha fora da carteira.
5. A comparação usa a mesma matriz de cenários no código revisto.

## Método

Chrome local, sessão nova por cenário, base SQLite em memória partilhada pelo ensaio e dados fictícios. A medição começa após abrir o ecrã inicial e seleccionar o papel. Uma interacção equivale a um clique, comando de teclado, preenchimento de um campo, selecção ou carregamento local. Contam-se mudanças de rota por fragmento de URL, excluindo alterações aos parâmetros. Os tempos observados, em milissegundos, correspondem a uma passagem automatizada e excluem a preparação e a captura. Servem para rastrear a execução e não estimam o tempo de trabalho humano.

O cenário UX-02 começa pelo NIF e recorre ao nome se o NIF não devolver a ficha. Os demais cenários não repetem campos no percurso medido. O pedido documental e o carregamento de ficheiro têm limites identificados na [revisão independente](09_INDEPENDENT_QA.md).

## Resultados

Cada célula numérica liga à captura do respectivo ecrã final. A ordem é interacções, mudanças de rota, milissegundos.

| Cenário | Largura | Antes | Depois | Observação antes | Observação depois |
|---|---:|---|---|---|---|
| UX-01 | 1280 px | [0 / 0 / 15](evidencias/antes-ux-01-1280.png) | [1 / 1 / 396](evidencias/depois-ux-01-1280.png) | Boa tarde, Tiago. Tarefas da equipa: 1; vista própria no painel: 0. | Atalho no painel para trabalho próprio. Tabelas de trabalho visíveis: 1. |
| UX-02 | 1280 px | [5 / 1 / 199](evidencias/antes-ux-02-1280.png) | [5 / 1 / 600](evidencias/depois-ux-02-1280.png) | Nome abriu a ficha; resultados por NIF: 0. | Consulta fiscal aberta por NIF; resultados por NIF: 1. |
| UX-03 | 1280 px | [1 / 0 / 80](evidencias/antes-ux-03-1280.png) | [3 / 0 / 555](evidencias/depois-ux-03-1280.png) | Painel de célula abriu, motivo visível: true; sem ligação contextual a pedido. | Pedido contextual com cliente correcto e assunto «Segurança Social: declaração de remunerações · Novembro 2026». Envio simulado confirmado. |
| UX-04 | 1280 px | [1 / 0 / 30](evidencias/antes-ux-04-1280.png) | [1 / 0 / 104](evidencias/depois-ux-04-1280.png) | Abriu arquivo contextual. Carregamento observado: mensagem simulada. | Abriu arquivo contextual. Carregamento observado: mensagem simulada. |
| UX-05 | 1280 px | [4 / 1 / 244](evidencias/antes-ux-05-1280.png) | [4 / 1 / 686](evidencias/depois-ux-05-1280.png) | CC gravou revisão para pronta para submissão no mapa. | CC gravou revisão para pronta para submissão no mapa. |
| UX-06 | 1280 px | [2 / 2 / 265](evidencias/antes-ux-06-1280.png) | [2 / 2 / 427](evidencias/depois-ux-06-1280.png) | Prazo abriu o mapa. A ligação do calendário não contém a obrigação ou filtro de prazo. | Prazo abriu o mapa. Obrigação efat e data 2026-12-05 mantidas no destino. |
| UX-07 | 1280 px | [0 / 0 / 11](evidencias/antes-ux-07-1280.png) | [1 / 0 / 281](evidencias/depois-ux-07-1280.png) | Checklist visível (6 caixas), 0 selectores. Agregação por impedimento e persistência de fecho por validar. | 11 de 14 clientes visíveis ficaram no filtro Por fechar. Persistência do fecho fora do ensaio. |
| UX-08 | 1280 px | [0 / 0 / 10](evidencias/antes-ux-08-1280.png) | [0 / 0 / 14](evidencias/depois-ux-08-1280.png) | Carga da equipa. Acções de distribuição visíveis: 0. | Carga da equipa. Acções de distribuição visíveis: 0. |
| UX-09 | 1280 px | [2 / 2 / 198](evidencias/antes-ux-09-1280.png) | [2 / 2 / 457](evidencias/depois-ux-09-1280.png) | Filtro de vencidos apresentou 6 linhas; ligação abriu a ficha do cliente. | Filtro de vencidos apresentou 6 linhas; ligação abriu a ficha do cliente. |
| UX-10 | 1280 px | [3 / 0 / 128](evidencias/antes-ux-10-1280.png) | [3 / 0 / 249](evidencias/depois-ux-10-1280.png) | Ficheiro sintético seleccionado e enviado na interface; marcadores de simulação visíveis: 2. | Ficheiro sintético seleccionado e enviado na interface; marcadores de simulação visíveis: 2. |
| UX-11 | 1280 px | [5 / 2 / 500](evidencias/antes-ux-11-1280.png) | [5 / 2 / 1241](evidencias/depois-ux-11-1280.png) | Filtros iguais antes e depois; posição horizontal 118 → 0 px. | Filtros iguais antes e depois; posição horizontal 118 → 118 px. |
| UX-11 | 375 px | [5 / 2 / 437](evidencias/antes-ux-11-375.png) | [5 / 2 / 1024](evidencias/depois-ux-11-375.png) | Filtros iguais antes e depois; posição horizontal 465 → 0 px. | Filtros iguais antes e depois; posição horizontal 465 → 465 px. |
| UX-12 | 1280 px | [2 / 0 / 29](evidencias/antes-ux-12-1280.png) | [2 / 0 / 86](evidencias/depois-ux-12-1280.png) | Sugestões de ficha fora da carteira: 1. | Sugestões de ficha fora da carteira: 0. |
| UX-12-AU | 1280 px | Fora da linha de base | [0 / 0 / 18](evidencias/depois-ux-12-au-1280.png) | Ensaio complementar | Ficha acessível ao auditor; ausência de acções de tarefa e pedido documental. |

Dados completos: [antes](evidencias/medicoes-antes.json) e [depois](evidencias/medicoes-depois.json).
