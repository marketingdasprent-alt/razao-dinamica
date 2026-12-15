Estado: Confirmado
# RD-UX-07: ecrãs estáticos no computador
Resumo: a pedido do PO (Luiz) em 2026-12-15, os ecrãs da equipa deixam de rolar a página a partir de 1180 px de largura. Implementado em `0597ec1`, só em homologação; aguarda validação do PO.

## Regra
- Cabeçalho, filtros e menu ficam parados. Só as listas longas rolam, dentro do próprio quadro, com os títulos das colunas fixos.
- Com a janela muito baixa, os formulários e detalhes rolam abaixo do cabeçalho do ecrã.
- Abaixo de 1180 px nada muda. Altura mínima do conteúdo: 480 px.
- Exceção: Informação legal continua a rolar, por ser texto corrido.

## Rolagem da página, em píxeis
| Ecrã | 1366 x 650 antes | 1440 x 780 antes | Depois |
|---|---|---|---|
| Painel | 445 | 301 | 0 |
| O meu trabalho | 575 | 413 | 0 |
| O meu trabalho, lista | 1087 | 957 | 0 |
| Quadro de tarefas | 311 | 162 | 0 |
| Registo de horas | 320 | 190 | 0 |
| Novo cliente | 1279 | 1149 | 0 |
| Ficha, Resumo | 430 | 318 | 0 |
| Cofre | 1347 | 1217 | 0 |
| Auditoria | 1356 | 1226 | 0 |

Medidos 27 ecrãs e separadores em 1366 x 650, 1440 x 780 e 1920 x 940: 0 em todos. Os dados são sintéticos (6 clientes).

Com 1440 x 780, só rolam por dentro: a lista e a coluna lateral de O meu trabalho, a busca de credenciais, o cofre e a auditoria. Com 1366 x 650 rolam também, entre outros, Novo cliente (132 px) e os detalhes da obrigação e da tarefa (até 77 px).

## Mudanças de disposição
- Painel: Pendências, Acessos a expirar e Por responsável na mesma linha, em baixo.
- Registo de horas: formulário à direita da lista.
- Novo cliente: quadros em duas colunas; Guardar sempre à vista.
- Cofre: uma linha por acesso; Registo do cofre recolhido, abre com um clique.
- Quadro de tarefas: três colunas a toda a largura; ações ao lado do prazo.
- Detalhe da obrigação: estado e referência do comprovativo na mesma linha.
- Menu e barra do topo mais baixos.

## Verificação
`npm run check` 205/205, typecheck e build sem erros. Homologação `6dd38dfa` (tag `ux07-0597ec1`), ficheiros iguais ao commit. Regressões remotas 33/33, 32/32, 12/12 e 24/24.
