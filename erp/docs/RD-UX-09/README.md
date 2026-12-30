Estado: Por validar
# RD-UX-09: ecrãs com menos texto e cartões à medida do conteúdo
Resumo: a pedido do Luiz (2026-12-15), o Painel e O meu trabalho foram redesenhados e os restantes menus perderam texto repetido e espaço vazio. Só local: nada publicado, nada em commit. A avaliação é feita ecrã a ecrã, com as capturas de `screenshots/` (antes à esquerda, depois à direita).

## Regra comum
- Cada cartão tem a altura do seu conteúdo. A folga fica fora dos cartões.
- Quando não cabe tudo, só a lista maior encolhe e rola por dentro, sempre a acabar numa linha inteira (`acertarListas` em `backoffice/app.js`).
- Abaixo de 1180 px a página rola e cada lista dos dois painéis mostra até 8 linhas; "Ver tudo" tem o resto.
- "Ver tudo" fica no cabeçalho do cartão.
- Tipo de letra, cores e menus não mudaram.

## Por ecrã
| Ecrã | Reorganizado | Ocultado quando não há dados | Consolidado ou retirado |
|---|---|---|---|
| Painel | Mapa com três contadores (Por iniciar, Em curso, Concluídas); tarefas com prazo e prioridade só se não for Normal; linha de baixo com Acessos a expirar e Por responsável | Etiqueta "fora do prazo" | Cartão Pendências de documentos passou para o indicador Pedidos de documentos; introdução só com mês e ano |
| O meu trabalho | Quatro indicadores e quatro cartões: Prioridades, Credenciais, A aguardar resposta, Tempo de hoje | Próximos prazos e Tarefas; Credenciais sem permissão para revelar | Pedidos saíram de Prioridades para A aguardar resposta; credenciais mostram só o domínio |
| Ficha, Resumo | Três colunas independentes | Pedidos e solicitações; Documentos recentes | Alertas deixou de repetir os estados das obrigações, que estão em Obrigações do mês |
| Ficha, Dados | Três colunas, cartões à medida | | Subtítulo |
| Ficha, outros separadores | | | Subtítulos; em Comunicação fica "Registo interno: nada é enviado ao cliente." |
| Mapa mensal | Ajuda do teclado, regra dos totais e nota dos feriados no botão "?" | | Subtítulo, que indicava sempre o mês de referência mesmo com outro mês escolhido |
| Tarefas | Colunas vazias do quadro deixam de ocupar a altura toda | | Subtítulo |
| Agenda fiscal | | | Subtítulo só com mês e ano |
| Regras fiscais | Nota dos feriados no fim | | Subtítulo e aviso numa só frase |
| Pedidos de documentos | | | De quatro frases para "Nada é enviado ao cliente a partir daqui." |
| Registo de horas | Formato da duração na etiqueta do campo | | Subtítulo e ajuda do campo |
| Cofre, Permissões, Auditoria | | | Uma frase curta em cada um |
| Gestão documental, Configurações | | | Subtítulo (o nome do cliente fica quando há filtro) |
| Tabelas | Nome de cliente longo cortado com reticências, nome completo ao passar o rato | | |

## Cronómetro
- Começa no canto inferior direito, recolhido, com cliente, estado, tempo, Pausar e Finalizar. Nesse canto, a página reserva-lhe espaço.
- Arrasta-se com o rato ou com as setas e fica dentro do ecrã ao redimensionar.
- Aparece sozinho quando há tempo a contar e ninguém o fechou nesta sessão.
- O clique no relógio do topo continua a abrir a janela flutuante no Chrome e no Edge (decisão de 2026-12-15).

## Regras de dados
- **Pedidos em "Atribuído a mim":** o pedido não tem responsável próprio. Contam os que a pessoa criou e os dos clientes por que responde.
- **Atraso de um pedido:** pelo prazo do próprio pedido.
- **Tempo hoje:** registos guardados mais a sessão em curso. A sessão conta no dia em que começou, como no servidor.
- **Concluídas no Mapa:** só o estado Concluída. A percentagem "entregues" soma Submetida e Concluída.

## Correção encontrada pelo caminho
O cartão de pedidos do Painel lia uma cópia antiga dos dados (`R.pedidos`). Passou a ler os pedidos atuais (`R.requests`).

## Verificação
Ensaio local com o Worker real sobre D1 em memória e dados fictícios.
- Capturas e medições: ver `Resultado` em baixo.
- Interações: 87 ligações do Painel, indicadores contra a lista de destino, abrir pedido, concluir tarefa, mostrar e ocultar credencial com palavra-passe, registo na auditoria, filtros da ficha, cronómetro (contar, pausar, retomar, arrastar, setas, redimensionar, recarregar, fechar, finalizar) e rotas vedadas ao Administrativo.
- Cliente com 12 documentos carregados: Resumo, Documentos e pedidos e Gestão documental, a 375, 1280 e 1680 px.
- Ecrã baixo (1366 x 620): nada cortado em Painel, O meu trabalho, Ficha, Mapa e Tarefas.
- `npm run check`: 227/227, typecheck e build ok.

### Resultado
714 capturas em 24 ecrãs e separadores: 375, 1280 e 1680 px, tema claro e escuro, muitos, poucos e nenhuns dados, Administrador e Administrativo. Nenhuma com conteúdo cortado, rolagem horizontal, rolagem da página no computador ou erro de JavaScript.

## Limitações
- Não foi recebido o desenho do Painel: as duas imagens eram de O meu trabalho. O Painel segue a especificação escrita.
- A janela flutuante não foi reaberta nesta verificação: os testes usaram o painel da página.
