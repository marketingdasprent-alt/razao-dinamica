Estado: Confirmado
# RD-UX-03: entrada e navegação por perfil
Resumo: o Administrativo entra em O meu trabalho e o Administrador no painel de risco; estados vazios e módulos sem dados deixam de parecer "tudo em dia".

## O que mudou
| Área | Administrativo (AF) | Administrador (SG/AD) |
|---|---|---|
| Entrada | O meu trabalho | Painel |
| Menu | Trabalho (O meu trabalho, Tarefas, Agenda fiscal, Registo de horas), Clientes, Operação fiscal, Configurações | Painel e operação, Clientes, Operação fiscal, Financeiro, Gestão do gabinete |
| Honorários e Rentabilidade | Sem acesso (ecrã e menu) | Acesso; Honorários indisponível em modo real |
| Painel | Acessível por endereço, fora do menu | KPIs de atraso, bloqueio, revisão e prontas; cartão Por responsável |

- Regras em `backoffice/perfis.js` (menu, permissões, módulos sem dados, entrada, próxima ação, período), testadas em `tests/perfis-ui.test.mjs`.
- O meu trabalho: âmbito Atribuído a mim / Toda a carteira, contagens por filtro, colunas Trabalho, Cliente, Prazo, Estado, Próxima ação; linha abre o detalhe e o regresso mantém filtro e âmbito; cronómetro por linha herda cliente e atividade.
- Estados distintos: falha de carregamento, a carregar, sem clientes (ou sem carteira, para CC/TC), sem trabalho atribuído, filtro sem resultados, módulo indisponível, sem permissão.
- Período: hoje no fuso Europe/Lisbon; período de trabalho = mês anterior (prazos em M+1 e M+2); mapa com botão Mês atual.
- Cronómetro guardado por utilizador no navegador.

## O meu trabalho como entrada (iteração 2)
- Topo: âmbito, depois resumo com Vence hoje, Em atraso, A aguardar terceiros e Tarefas abertas. Cada indicador filtra a fila no âmbito escolhido; clicar de novo volta a Todas. Esta semana e Todas ficam como filtros secundários.
- Comece por aqui: até cinco itens, alternando atraso, bloqueio (com o motivo registado) e vence hoje (`UI.intercalar`), com cliente, prazo, motivo e próxima ação. Só aparece na vista Todas, para não repetir a fila filtrada.
- Atalhos: Consultar clientes; Consultar credenciais (cofre só para SG e AF no servidor); Criar tarefa (SG, CC, TC, AF e só com clientes).
- Sem indicadores financeiros nem de equipa. Sem clientes, falha ou carregamento: sem resumo nem prioridades, só o estado.

## Ensaio
`npm run dev:ensaio-ux` (porta 8791, dados descartáveis em memória) e `node scripts/ensaio-ux.mjs --porta=8792 --vazio`. Contas `administrativo@` e `administrador@ensaio.test`; palavra-passe em `scripts/ensaio-ux.mjs`.

## Prints
Pasta `prints/`, nas dimensões dos prints de análise (01, 06: 1264x888; 02: 1248x949; 03: 475x710; 04: 475x1014; 05: 475x971). Extra: 07 sem clientes, 08 acesso direto recusado.
