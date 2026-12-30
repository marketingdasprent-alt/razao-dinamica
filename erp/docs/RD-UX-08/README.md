Estado: Confirmado
# RD-UX-08: listas em páginas e ficha do cliente sem rolagem
Resumo: o PO aprovou o RD-UX-07 em 2026-12-15 e mostrou que a ficha ainda rolava com clientes cheios de dados. As listas longas passam a páginas ajustadas à altura da janela. Implementado em `d222080`, só em homologação. O PO confirmou as páginas em 2026-12-15 e pediu o ajuste da pesquisa, feito em `a62d14e`.

## Falha do RD-UX-07
A medição usou clientes com poucos dados e só olhou para a rolagem da página. Com 17 tarefas, a ficha rolava por dentro em cinco separadores. A Comunicação chegava a rolar a página (558 a 816 px).

## Regra
- A partir de 1180 px, cada lista mostra as linhas que cabem e o resto fica em páginas (`paginarListas` em `backoffice/app.js`).
- A página mantém-se ao repintar e ao voltar de uma ficha. Filtrar ou pesquisar volta à primeira.
- No mapa, as setas do teclado mudam de página quando é preciso.
- Se nem duas linhas couberem, a lista volta a rolar por dentro, para nada ficar escondido.
- Abaixo de 1180 px nada muda. A Informação legal continua a rolar.
- Os cartões do topo de O meu trabalho mostram as linhas que cabem; a ligação do rodapé abre a lista completa.

## Medição
28 ecrãs e separadores, com dados locais fictícios: 30 clientes e um cliente com 17 tarefas, 12 documentos, 9 pedidos, 9 contactos e 11 acessos. Rolagem vertical da página e dos quadros: 0 a 1366 x 650, 1440 x 780 e 1920 x 863.

| Lista, linhas por página | 1366 x 650 | 1440 x 780 | 1920 x 863 |
|---|---|---|---|
| Carteira | 8 | 10 | 12 |
| Mapa mensal | 6 | 10 | 14 |
| Tarefas | 10 | 13 | 15 |
| Cofre | 5 | 8 | 10 |
| Ficha, tarefas no Resumo | 4 | 5 | 7 |

## Verificação
`npm run check` 205/205, tipos e build sem erros. Homologação `25f8ef5b` (tag `ux08-d222080`), ficheiros iguais ao commit. Regressões remotas 33/33, 32/32, 12/12 e 24/24. Sem teste automático próprio para a paginação: foi verificada no navegador local, em tema escuro.

## Pesquisa e filtros (`a62d14e`)
Pesquisas e filtros percorrem a lista completa, em todas as páginas, e mostram o resultado desde a primeira. Antes, repetir uma pesquisa podia abrir na página onde tinha ficado. Verificado no navegador local, partindo da última página: carteira, mapa, cofre, auditoria, tarefas, documentos da ficha e busca de credenciais. A auditoria abrange só os últimos 500 eventos. Homologação `cc0394d7` (tag `ux08-a62d14e`).
