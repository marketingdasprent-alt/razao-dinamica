Estado: Proposto
# RD-MVP-01: revisão visual (B41) e checklist de homologação

Levantamento do Agente D em 2026-12-14 no ensaio local (`node scripts/ensaio-ux.mjs --porta=8795`: Worker real, D1 em memória, dados fictícios), a 1280 px e 375 px, contas Administrador (perfil SG, menu AD) e Administrativo (AF). Perfis CC e TC não foram vistos no navegador (o ensaio só cria AF e SG).

## Como foi medido
- [Facto verificado] Cada ecrã aberto pelo endereço, com medição automática de: deslocamento horizontal da página, elementos fora da largura, alvos com menos de 24 px de altura, botões com mensagem "simulado" e texto "fictício/demonstração" visível.
- [Facto verificado] Módulos fora do âmbito (Leads, Contratos, Honorários, Rentabilidade, Equipa, Relatórios, Integrações, Mapa de navegação, Componentes, Estados, índice) não aparecem no menu e o endereço direto volta ao início com o aviso "Módulo indisponível nesta versão." (ambos os perfis, ambas as larguras).
- [Facto verificado] Erro do arranque simulado (503 em `/api/arranque` e 502 em `/api/auth/eu`): mostra "Não foi possível carregar os dados" com "Tentar novamente"; nova falha mantém o erro; com o servidor de volta, o mesmo botão carrega a aplicação.

## Problemas por ecrã

| Módulo | Ecrã | 375 px | 1280 px | Problemas | Dono | Sev. |
|---|---|---|---|---|---|---|
| Todos | Barra superior | Corrigido | OK | A 375 px a pesquisa empurrava "Terminar sessão" para fora do ecrã. Corrigido em `styles.css` (pesquisa só com ícone) | D | P2 (feito) |
| Todos | Menu lateral | OK | Corrigido | Rodapé "Razão Dinâmica ERPInformação legal" sem espaço. Corrigido em `styles.css` | D | P3 (feito) |
| Todos | Faixa de versão | OK | Corrigido | Dizia "Honorários e pedidos de documentos ainda não estão disponíveis"; passou a texto genérico | D | P3 (feito) |
| Todos | Notificações (sino) | Corrigido | Corrigido | Botão com "Sem notificações novas (simulação)" e ponto de alerta falso; escondido em modo real | D | P2 (feito) |
| 1 Painel | S03 Painel | OK | OK | Sem problemas medidos | A | |
| 1 Painel | O meu trabalho | OK | OK | Sem problemas medidos | A | |
| 2 Carteira | S04 Carteira | OK | OK | "Exportar" mostra "Exportação simulada." (`app.js:689`); 2 a 4 alvos com menos de 24 px | B | P2 |
| 2 Carteira | S06 Ficha | Elementos cortados | Deslocamento horizontal de 60 px | Cartão "Equipa responsável" não quebra a linha e alarga a página; barra de abas com barra de deslocamento visível; id interno (`c_…`) mostrado ao utilizador; aba "Financeiro" com módulos fora do âmbito | B | P2 |
| 3 Obrigações | S08 Mapa mensal | 18 alvos pequenos | 18 alvos pequenos | "Exportar Excel" simulado (`app.js:982`); controlos com menos de 24 px | A | P2 |
| 3 Obrigações | S09 Detalhe | Por ver | Por ver | Não aberto nesta ronda | A | |
| 3 Obrigações | Motor de obrigações (`#/motor`) | Aberto | Aberto | Acessível por endereço em modo real, "Regras ilustrativas" e "Nova regra" simulado (`app.js:1163`). Propor esconder (juntar `motor` a `OCULTOS_MVP`) ou ligar às regras reais | A | P2 |
| 3 Obrigações | S10 Agenda fiscal | OK | OK | Sem problemas medidos (iCal já escondido em modo real) | A | |
| 4 Tarefas | S11 e S12 | OK | OK | Sem problemas medidos; colunas sem estado real (B13) não avaliadas aqui | A | |
| 4 Tarefas | S19 Registo de horas | OK | OK | 1 alvo pequeno | A | P3 |
| 5 Documentação | S17 Documentos | OK | OK | 1 alvo pequeno | B | P3 |
| 5 Documentação | S18 Pedidos | OK | OK | Em modo real ainda mostra "Módulo ainda não disponível" (B10 em curso) | B | |
| 6 Cofre | S07 Cofre | OK | OK | Sem problemas medidos | C1 | |
| 7 Comunicação | (sem ecrã) | | | Módulo inexistente em modo real (B11) | B | P1 |
| 8 Portal | S28, S29, S32 | Navegação do portal com deslocamento e barra visível | OK | Abre para qualquer sessão da equipa com nome de cliente real e dados fictícios ("em dívida (fictício)", conversa fictícia) | C2 | P1 |
| Gestão | S23 Permissões | Abas saem da largura | OK | "Convidar utilizador" e "Pedir acesso temporário" simulados (`app.js:1689`, `app.js:1691`) | C1 | P2 |
| Gestão | S25 Auditoria | OK | OK | Sem problemas medidos | C1 | |
| Gestão | S27 Configurações | OK | OK | Passou a só consulta com valores em vigor (B34) | D | (feito) |

## Checklist de homologação

| # | Passo | Estado |
|---|---|---|
| 1 | Login da equipa | Validado no remoto: 6 perfis da equipa (C1, Maestro) |
| 2 | Painel abre com dados reais | Validado no remoto: contagens = listas (A); leitura dos cartões corrigida no RC1 (D-1) |
| 3 | Abrir uma obrigação do mês | Validado no remoto: mapa, detalhe e id inexistente (A, D) |
| 4 | Abrir a ficha do cliente | Validado no remoto: abas e dados (B, D); rolagem a 1280 corrigida (D-2) |
| 5 | Criar tarefa para o cliente | Validado pela API remota (A); gravação pela interface não feita |
| 6 | Iniciar cronómetro na tarefa | Validado pela API remota (A) |
| 7 | Marcar documentação em falta | Coberto em `tests/jornada.test.mjs`; não percorrido no remoto |
| 8 | Criar pedido de documentos | Validado pela API remota, ligado à obrigação (B) |
| 9 | Registar comunicação com o cliente | Validado pela API remota (B) |
| 10 | Cliente entra no portal | Validado no remoto: portal-qa e portal2 (C2, D) |
| 11 | Cliente consulta o pedido | Validado no remoto com isolamento (C2, C1) |
| 12 | Cliente entrega o documento | Validado no remoto: bytes iguais pela equipa (C2) |
| 13 | Contabilista valida a entrega | Validado pela API remota com perfil AF (B); CC coberto em teste local |
| 14 | Pendência atualizada no painel | Validado nos dados (A) e no ecrã (D) |
| 15 | Consultar credencial no cofre | Validado no remoto: reautenticação e revelação auditada (C1) |
| 16 | Executar a obrigação | Validado pela API remota (A) |
| 17 | Registar comprovativo | Validado; nova submissão passa a exigir comprovativo (A-1) |
| 18 | Finalizar a sessão de tempo | Validado no remoto, sem duplicar horas (A) |
| 19 | Concluir tarefa e obrigação | Validado pela API remota (A) |
| 20 | Painel e ficha refletem estados e horas | Validado: totais de horas (A); ecrãs (D) |

Estado em 2026-12-15 após RD-QA-01 (homologação `42906d1a` e candidato `0ab86794`); detalhe em [RD-QA-01/RELATORIO.md](RD-QA-01/RELATORIO.md).

Cobertura automática ao nível da API: `tests/jornada.test.mjs` cobre a jornada completa com armazenamento em memória. Os passos acima continuam por validar no ambiente remoto e no navegador.

## Classificação dos dez testes integrados (2026-12-14)

Os dez percursos abaixo são requisitos do MVP, conforme B10, B11, B16, B21 e B43. A existência de testes separados não substitui a jornada integrada. Os dez foram implementados e passaram em `tests/jornada.test.mjs` com armazenamento em memória.

| Passo | Requisito MVP | Validação pendente |
|---|---|---|
| 6 | Iniciar e consultar cronómetro | Jornada integrada |
| 8 | Criar pedido ligado à obrigação | Jornada integrada |
| 9 | Registar comunicação na ficha | Jornada integrada |
| 10 | Sessão própria do portal | Jornada integrada |
| 11 | Consultar pedido e isolar clientes | Jornada integrada |
| 12 | Entregar e associar documento | Jornada integrada e fornecedor real |
| 13 | Validar pedido | Jornada integrada |
| 14 | Atualizar pendência no painel | Jornada integrada e navegador |
| 18 | Finalizar cronómetro no servidor | Jornada integrada |
| 20b | Refletir totais de horas | Jornada integrada e ficha |

Cobertura adicional de carga, formatos e combinações de navegador é melhoria posterior; não substitui os critérios acima.
