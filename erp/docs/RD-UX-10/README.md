Estado: Validado (comparação tela a tela com os mockups a 16/12/2026; as diferenças que ficam estão na secção "Comparação com os mockups" e nenhuma impede o uso)
# RD-UX-10: sistema de composição de todos os ecrãs
Resumo: revisão transversal pedida pelo Luiz em 2026-12-16. Cartões da mesma linha partilham topo e fundo, as listas vão até ao limite do ecrã e os estados vazios fazem parte do desenho. Só local: nada publicado, nada em commit. Substitui a regra da RD-UX-09 "cada cartão tem a altura do seu conteúdo".

## Causa
As camadas RD-UX-06 a RD-UX-09 do `backoffice/styles.css` corrigiam-se umas às outras. Os cartões encolhiam até ao conteúdo, em colunas independentes, e os tamanhos tinham descido para 11 a 13 px para tudo caber. Daí os fundos desalinhados e a folga toda em baixo. Essas regras foram retiradas e substituídas por um só bloco no fim do ficheiro: "Sistema de composição (RD-UX-10)".

## Padrões
| Padrão | Onde | Regra |
|---|---|---|
| Painel | Painel, O meu trabalho | Indicadores e `.painel-grelha`: linhas partilhadas, altura repartida |
| Listagem | Tarefas, Pedidos, Gestão documental, Cofre, Carteira, Permissões, Auditoria, Regras fiscais, Mapa | `superficie()`: filtros em cima, linhas compactas, contagem e páginas no fundo |
| Ficha | Ficha do cliente | `.fc-grelha`: 3 x 2 no Resumo e nos Dados, 8/12 + 4/12 nos restantes |
| Lista e formulário | Registo de horas, Comunicação | `.lista-form`: 8/12 + 4/12, mesma altura |
| Estado vazio | Todos | `vazio()`: ícone, título, uma frase e, quando existe, a ação real |

Tamanhos: texto 14 a 15 px, informação secundária 12 a 13 px, título da página 24 px, controlos 36 px, linhas 44 a 48 px, espaço entre cartões 16 px, margem 24 px. Em janelas até 760 px de altura, as folgas descem para 12 e 16 px e o texto mantém-se. Sem `zoom` nem `transform: scale`.

Abaixo de 1180 px de largura, ou com zoom de 200%, os cartões passam a uma coluna e a página rola.

## Por ecrã
| Ecrã | O que mudou |
|---|---|
| Painel | Mapa, Agenda e Tarefas na primeira linha; Acessos a expirar e Por responsável na segunda; ocupa o ecrã inteiro com muitos ou poucos dados |
| O meu trabalho | Prioridades, Credenciais, A aguardar resposta e Tempo de hoje em 2 x 2. Próximos prazos e Tarefas ficam numa linha abaixo, com o título já à vista. A lista completa tem colunas fixas e estado separado da próxima ação |
| Tarefas | Quadro com três colunas iguais; na lista, título em duas linhas e filtros dentro da superfície. Voltar de uma tarefa mantém os filtros |
| Agenda fiscal | O calendário ocupa a área; "1 cliente" no singular |
| Mapa mensal | Células e texto maiores; "Não aplicável" sem contorno, para os estados com trabalho se destacarem; desliza dentro do quadro |
| Pedidos de documentos | Larguras de Pedido e Cliente equilibradas; pedido em até duas linhas, texto completo na dica |
| Gestão documental | Envio em faixa baixa e arquivo até ao fundo; "O arquivo está pronto para receber documentos" |
| Cofre | Uma só superfície, com colunas Cliente, Endereço, Utilizador, Senha e Ações alinhadas em todos os grupos |
| Registo de horas | Lista e formulário com a mesma altura nas vistas diária e mensal; no Resumo, duas tabelas iguais |
| Permissões | "Configurar" visível; Mudar cargo, Repor palavra-passe, Terminar sessões e Desativar conta num menu por pessoa |
| Auditoria | Cliente longo cortado, para o detalhe ficar visível; "Limpar filtros" quando há filtros |
| Configurações | Quatro quadros regulares; "Só consulta" com cadeado |
| Carteira | Filtros e lista na mesma superfície; "Por indicar" em vez de traço |
| Ficha, Resumo | Seis cartões fixos em 3 x 2. Pedidos e Documentos ficam sempre no lugar, com estado vazio quando não há nada |
| Ficha, Dados | Seis cartões em 3 x 2; "Contactos por preencher" e "Morada por preencher" abrem a edição |
| Ficha, outros separadores | Obrigações, Tarefas, Documentos, Acessos, Comunicação e Histórico até ao fundo; título repetido do separador só para leitores de ecrã |
| Novo cliente e Editar | "Guardar cliente" numa barra fixa no fundo, sem tapar campos |

## Estados vazios
Distinguem: ainda não existe nada, filtros sem resultados ("Nenhum resultado para estes filtros" e "Limpar filtros"), nada pendente, sem permissão, erro (com "Tentar novamente") e a carregar. "Sem prioridades pendentes" diz se é em seu nome ou na carteira.

## Acabamentos
- Botões só com ícone mostram o nome com rato e teclado. Texto cortado mostra-se inteiro com foco ou toque.
- Títulos sem contorno de foco; tudo o que recebe foco mantém-no visível.
- Tema escuro com menos brilho, menos contornos verdes e mais diferença entre fundo, cartão e faixa.

## Verificação
Ensaio local com o Worker real sobre D1 em memória e dados fictícios.
- 1190 capturas automáticas: 24 ecrãs e separadores a 375, 720 (1440 com zoom de 200%), 1280 x 720, 1440 x 900 e 1680 x 1050, claro e escuro, muitos, poucos e zero registos, Administrador e Administrativo. Nenhuma com conteúdo cortado ou rolagem horizontal.
- Rolagem da página no computador: O meu trabalho (354 a 404 px, pela linha Próximos prazos e Tarefas) e Ficha Dados a 1280 x 720 (cerca de 140 px). Com o cronómetro aberto a 1280 x 720, vários ecrãs rolam cerca de 50 px, porque a página lhe reserva espaço.
- Ecrãs com passos, a 1440 x 900: cofre aberto, menu e matriz de cargos, detalhe de tarefa e de obrigação, novo cliente, horas mensais e resumo, filtros sem resultados, detalhe no mapa, comunicação com registos.
- Cliente com 12 documentos a 375, 1280 e 1680 px; ecrã baixo (1366 x 620).
- Interações: destinos dos indicadores contra as listas, pedido, reautenticação, mostrar e ocultar senha, auditoria da consulta, concluir tarefa, filtros mantidos ao voltar, menu por pessoa (Esc devolve o foco), paginação, cronómetro (contar, pausar, arrastar, setas, recarregar, fechar, finalizar) e rotas vedadas ao Administrativo.
- Teclado: foco visível em 40 paragens seguidas no Painel, Carteira e Ficha.
- `npm run check`: 235/235, typecheck e build ok.

## Capturas
- `screenshots/individuais/`: cada ecrã em tamanho real, `<ecrã>_<ad ou af>_<muitos, poucos ou nenhum>_<largura>_<tema>.jpg` (ad: Administrador; af: Administrativo).
- `screenshots/comparacoes/`: antes à esquerda, depois à direita.

## Limitações
- Os mockups referidos no pedido não chegaram à sessão, só o texto. O trabalho seguiu a especificação escrita.
- A janela flutuante do cronómetro não foi reaberta; os testes usaram o painel da página.
- Verificado com as migrações até à `0021`. A `0022_base_obrigacao.sql` (frente RD-FLUXOS-01, em curso no mesmo dia) retira os estados "A aguardar documentação" e "Bloqueada": os indicadores e filtros que os usam têm de ser revistos nessa frente.
- O modo de demonstração antigo (sem servidor) não foi verificado.
- Em O meu trabalho, na Ficha Dados, nos detalhes de tarefa e de obrigação e nos formulários, a página pode rolar no computador quando o conteúdo não cabe.

## Visto e não alterado
- Ficha, Obrigações: uma obrigação fora do prazo aparece como "Pendente", e no Resumo como "Em atraso". Já era assim. (Corrigido na versão integrada: ver abaixo.)

## Verificação da versão integrada (2026-12-16, com a `0022`)
Ensaio local (`scripts/ensaio-ux.mjs`, Worker real, D1 em memória, dados fictícios) com a árvore de trabalho atual, incluindo a `0022_base_obrigacao.sql` e a correção da etiqueta na Ficha. Microsoft Edge num perfil descartável, ecrã com escala de 125% do Windows.

| Ponto pendente | Resultado |
|---|---|
| "Pendente" e "Em atraso" entre ecrãs | Resolvido. DMR e SS decl. fora do prazo mostram "Em atraso · trabalho: Pendente" na Ficha > Obrigações, no detalhe da obrigação e no mapa ("EA"); o Resumo mostra "Em atraso". |
| Zoom real de 200% | Verificado com Ctrl + no Edge (zoom do navegador 200%, área útil de 764 x 366 px). 18 ecrãs sem rolagem horizontal da página. Na Ficha, os separadores deslizam dentro da sua faixa (com barra visível); a barra de topo fixa ocupa cerca de 20% da altura. |
| Janela flutuante do cronómetro | Abre por clique real no Edge (Document Picture-in-Picture). Contar, pausar, Reduzir/Expandir e fechar funcionam; o painel da página e o relógio do topo acompanham, e fechar não para o tempo. Ver problema 1. |
| Modo de demonstração (sem servidor) | Abre com o aviso "Ambiente local com dados fictícios". Painel, Carteira, Ficha, Mapa, Tarefas, Registo de horas e Cofre carregam sem erros nem rolagem horizontal. Continua a mostrar "A aguardar documentação" e "Bloqueada" como estados (dados antigos do protótipo). |
| Mockups | Continuam por receber. Sem comparação possível. |

Problemas encontrados
1. A janela flutuante abriu com 1230 x 658 px no Edge, em vez dos 320 x 240 pedidos, e "Reduzir" só compacta o conteúdo (o navegador recusou o `resizeTo` sem gesto). Proposta: tentar `resizeTo(...PIP_TAM.normal)` logo após `requestWindow`, dentro do mesmo clique, e confirmar no Chrome.
2. Resumo da Ficha: a e-fatura com prazo por validar mostra só "Pendente"; em Obrigações aparece também "Prazo por validar". Pequena diferença de detalhe, não de estado.
3. Mapa: o contador "A aguardar documentação" continua na legenda, agora alimentado pelos impedimentos da `0022`. Confirmar com a frente RD-FLUXOS-01 se o nome deve passar a "Com impedimento".

Capturas: `screenshots/integrada/` (8 ecrãs a 1528 px, tema escuro, e a janela flutuante) e `screenshots/integrada/zoom200/` (18 ecrãs com zoom real de 200%).

### Correções depois da verificação (2026-12-16)

1. Janela flutuante: passa a abrir com cerca de 320 x 240 px no Edge, e "Reduzir" encolhe a própria janela (cerca de 266 x 70). O botão do relógio no topo abre sempre o painel da página. A janela flutuante tem "Voltar à página", e fechá-la (X, relógio ou "Voltar à página") devolve o cronómetro ao painel da página sem parar o tempo. Confirmado por cliques reais no Edge.
2. Resumo da Ficha: mostra "Prazo por validar" ao lado da etapa, como em Obrigações e no Mapa. Captura: `screenshots/integrada/ficha-resumo-prazo-por-validar.png`.
3. A legenda passou a "Com impedimento" (frente RD-FLUXOS-01).
4. Opção A, escolhida pelo utilizador: "Bloqueada" deixa de existir. Qualquer impedimento (Documentos, Cliente, Acesso, Outro) mostra "Com impedimento", sempre com tipo e motivo: no Mapa (legenda, célula com dica e leitor de ecrã, popover), na Ficha (Resumo e Obrigações), no detalhe da obrigação (também no modo demo, só leitura) e em O meu trabalho. O contador do Painel e a coluna "Por responsável" passam a "Com impedimento". O filtro "Só com atraso ou impedimento" inclui todos os impedimentos. "Não aplicável" não mudou. O estado gravado e as migrações não mudaram. Um valor antigo `bl` mostra-se como "Com impedimento". Capturas: `screenshots/integrada/opcao-a-mapa-com-impedimento.png` e `screenshots/integrada/opcao-a-ficha-obrigacoes.png`.

Testes: `tests/rd-ux-pip-resumo.test.mjs` e `tests/rd-ux-opcao-a-impedimento.test.mjs`.

## Comparação com os mockups (2026-12-16)

Sistema real no ensaio (`scripts/ensaio-ux.mjs`, Worker com D1 em memória, administrador) contra os 24 ecrãs de `mockups/`. Desktop 1440 x 900 em tema escuro em todos os ecrãs; telemóvel 390 x 844 em tema claro no Painel, Carteira, Ficha e Mapa.

### Corrigido nesta ronda (backoffice)

1. Em atraso num só selo com a etapa: "Em atraso · trabalho: Pendente" (Mapa, popover, detalhe, Ficha e tabela do Painel quando o cliente tem uma só obrigação nesse estado).
2. Impedimento com o tipo no selo ("Com impedimento · Acesso") e a etapa ao lado ("Pendente"), na Ficha (Resumo e Obrigações), no popover e no detalhe.
3. Quem resolve e desde quando: a nota do impedimento passa a "Acesso: motivo (resolve Nome, desde 16/12)" na Ficha, na dica da célula do Mapa e no popover. O detalhe já o mostrava.
4. Ficha, Resumo: nome e prazo na primeira linha e os selos por baixo, como no mockup (antes "e-fatura" partia a meio).
5. Painel: "Com impedimento" mostra quantos são por documentos e quantos são outros; novo indicador "Prontas para submissão".
6. Carteira: nova coluna "Situação do mês" (N em atraso, N com impedimento, Em dia ou Sem obrigações). No telemóvel fica esta coluna e sai "Estado".
7. Pedidos de documentos: nova coluna "Obrigação ligada", com ligação ao detalhe e a nota "Com impedimento · Documentos" ou "Impedimento fechado".

Capturas: `screenshots/comparacao/` (depois das correções) e `screenshots/comparacao/inicial/` (os 21 ecrãs antes das correções, para pôr ao lado de `mockups/png/`).

### Fica por decidir ou por fazer (não bloqueia)

| Ecrã | Diferença para o mockup | Tipo |
|---|---|---|
| Mapa (telemóvel) | O popover abre como janela ao centro; o mockup usa uma folha que sobe do fundo | Melhoria de layout, ronda própria |
| Mapa | Cantos coloridos na célula (atraso, impedimento, prazo por validar); o sistema usa o código e a cor do estado | Melhoria visual, ronda própria |
| Detalhe | Bloco do impedimento em destaque com "Ver pedido", histórico de impedimentos resolvidos e "há N dias" no prazo | Pede dados do pedido ligado no detalhe (ERP Integration QA) |
| O meu trabalho | Indicadores "Com impedimento" e "Tarefas de hoje"; selos de estado nas prioridades | Decisão de produto |
| Configurações | Mockup tem botões Editar e interruptores (2 fatores, reautenticar no cofre); o sistema é só consulta | Pede funções no servidor; decisão |
| Pedidos, Cofre | Sem dados no ensaio, por isso só a estrutura foi comparada (Cofre agrupado por cliente fica por confirmar com dados) | Verificar com dados reais |
| Painel | Tabela do mapa com cliente e obrigação na mesma célula, paginada; o sistema usa colunas e rolagem | Mockup, sem impacto |

Testes: `tests/rd-ux-comparacao-mockups.test.mjs` (novo), `tests/rd-ux-opcao-a-impedimento.test.mjs` e `tests/rd-ux-estado-entre-telas.test.mjs` (atualizados para o selo único). `npm run check`: 271 de 271 testes, tipos e build sem erros.
