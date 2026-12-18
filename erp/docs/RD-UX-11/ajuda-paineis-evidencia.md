# Ajuda dos painéis e secções recolhíveis

- O trabalho aberto na fila mantém o Próximo passo visível. As secções com cabeçalho começam recolhidas e abrem por clique ou Enter. A escolha de abertura é conservada durante redesenhos do mesmo endereço na sessão.
- O botão Como funciona é acrescentado às páginas internas da equipa; não aparece no login nem no portal do cliente.
- A ajuda apresenta o objetivo da página, as secções e as ações com explicação disponível. Os principais comandos também têm explicação ao passar o rato. Ainda há secções com orientação genérica; não foi feita uma revisão exaustiva de todos os campos e botões especializados.
- Cronómetro: as tarefas gravadas, atribuídas à própria pessoa e não concluídas aparecem na lista. O filtro de cliente limita as opções. Uma obrigação usa cliente e atividade através de Cronometrar, sem criar uma tarefa automaticamente. Abrir o detalhe ou mudar o estado não inicia tempo.

Evidência visual no protótipo, 1280x720:
- Obrigação aberta: 5 secções recolhidas, nenhuma aberta, página com 720 px.
- Enter no primeiro cabeçalho: 1 aberta e 4 recolhidas; página manteve 720 px.
- Botão Como funciona presente em Clientes, Mapa mensal, Tarefas, Horas e Configurações.
- Modal de ajuda abriu e apresentou os principais comandos do trabalho.
- Não foram testadas alterações de dados nos formulários autenticados nesta execução.

Ficheiros: backoffice/ajuda.js (novo), backoffice/index.html, backoffice/app.js, backoffice/styles.css e tests/rd-ux-posto-simples.test.mjs.
Sem commit, publicação ou migração nesta tarefa. Recarregar o ensaio local para carregar o novo JavaScript.
