# Campos e cronómetro: preparação do MVP no computador

## Explicações
Catálogo com 114 explicações e aliases para os campos: identificação e enquadramento do cliente, contactos, tarefas, prazos, impedimentos, documentos, Cofre, cargos, notas e tempo. Botão ? junto do campo abre explicação em linguagem simples, também acessível por teclado. Os valores preenchidos não são lidos nem guardados pela ajuda. Formulários abertos depois da página também recebem ajuda.

Teste de cobertura: os rótulos literais de label e dos construtores input/select em app.js têm uma explicação, exceto os dois exemplos de componentes. Campos criados com rótulos inteiramente dinâmicos não têm cobertura exaustiva neste teste. As opções booleanas têm orientação de seleção quando não existe texto específico.

## Cronómetro
- API HTTP real com sessão autenticada no ensaio isolado em 8803: três clientes, pausa de 1,5 segundo sem contagem e nova sessão de login sem perda. Relógio real, dados descartáveis. Estado final pausado. Evidência em cronometro-http-real.json.
- Testes com relógio controlado: 20 interrupções de 0,25 segundo, pausas de 5 segundos, três clientes, retoma, finalização, total por cliente, duplicação e conflitos entre janelas.
- 13/13 testes específicos de ajuda e cronómetro passaram.
- Verificação completa: 322/322 testes, tipos e build passaram. Após acrescentar quatro aliases de campos, o teste de cobertura voltou a passar (2/2).
- A ajuda do campo Atividade foi aberta no navegador a 1280x720, com captura.

## Limites da validação
O teste autenticado foi feito por pedidos HTTP ao servidor, não por cliques no cronómetro autenticado. Não foi simulado reinício do servidor nem uma contagem de várias horas. Não há validação de homologação/produção nesta tarefa. Telemóvel excluído conforme pedido.

## Entrega
Novo ficheiro backoffice/campos-ajuda.js; alterações em index.html, app.js, styles.css, tests/cronometro.test.mjs; novo tests/campos-ajuda.test.mjs e scripts/testar-crono-local.mjs. Sem commit ou publicação. As páginas do ensaio 8802 leem os ficheiros novos ao recarregar com Ctrl+F5.
