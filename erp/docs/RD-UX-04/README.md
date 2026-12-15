Estado: Confirmado
# RD-UX-04: O meu trabalho simplificado e cronómetro global
Resumo: pedido do Luiz de 15/12/2026. O meu trabalho passa a uma fila única; o cronómetro passa a ícone ao lado do tema, com painel flutuante disponível em qualquer ecrã da equipa. Commit `bfe1069`, homologação `cf3bba8d` (tag `ux04-bfe1069`).

## O que mudou
| Área | Antes | Agora |
|---|---|---|
| O meu trabalho | Indicadores, pendências, "Comece por aqui", filtros, cronómetro e tabela empilhados | Quatro indicadores que filtram, fila "A fazer" e coluna lateral com Avisos e atividade recente |
| Fila | Cinco colunas, atraso repetido | Trabalho (com cliente), Prazo (com atraso), Estado e próxima ação, ações |
| Cronómetro | Cartão no Painel, em O meu trabalho e no Registo de horas | Ícone na barra do topo e um só painel flutuante |

- O bloco "Comece por aqui" saiu: repetia a fila, que já está ordenada. O motivo de bloqueio aparece agora na coluna Estado.
- O painel abre, recolhe e fecha. Mantém-se aberto ao mudar de ecrã e ao recarregar; fechado, o tempo continua a contar e vê-se no ícone (em ecrã estreito, o tempo só se vê no painel).
- O ícone de relógio de cada linha inicia o cronómetro com o cliente e a atividade dessa linha e abre o painel.
- Escape fecha o painel e devolve o foco ao ícone. Terminar sessão limpa o estado do painel.
- As janelas de confirmação e formulários ficam por cima do painel, para não tapar a decisão pedida.
- Sem alterações no Worker nem migrações.

## Verificação (15/12/2026)
- `npm run check`: 196/196, typecheck e build sem erros.
- Ensaio local com dados fictícios, perfil Administrativo, 1280 e 375 px, temas claro e escuro: sem rolagem horizontal, foco e Escape corretos, cronómetro contínuo entre ecrãs, descarte com confirmação.
- Homologação: regressão remota 33/33; `app.js` e `styles.css` servidos iguais aos do commit. Esta regressão cobre a API; a interface foi verificada no ensaio local.
- Capturas em `screenshots/`. As do tema escuro são anteriores a um ajuste de espaçamento no painel e na fila.

## Pendente
- Validação do Luiz na homologação.
