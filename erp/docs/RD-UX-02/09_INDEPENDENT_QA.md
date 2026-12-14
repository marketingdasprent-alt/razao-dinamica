Estado: Confirmado

# RD-UX-02 · Revisão independente

Resumo: evidência funcional, exposição no ambiente local de ensaio e limites das operações simuladas.

## Resumo em cinco linhas

1. A revisão independente executou os 12 cenários UX com dados fictícios.
2. Paginação horizontal do documento e erros JavaScript foram recolhidos nos ecrãs de chegada.
3. A linha de base expôs um resultado fora da carteira na pesquisa do técnico.
4. O ficheiro fictício do portal e a acção de carregamento interno foram ensaios de interface.
5. Os resultados da revisão constam abaixo. Os fluxos simulados continuam pendentes de validação operacional.

## Decisão por cenário

| Cenário | Antes | Depois |
|---|---|---|
| UX-01 · 1280 px | Parcial | Passou |
| UX-02 · 1280 px | Parcial | Passou |
| UX-03 · 1280 px | Parcial | Simulado |
| UX-04 · 1280 px | Simulado | Simulado |
| UX-05 · 1280 px | Passou | Passou |
| UX-06 · 1280 px | Parcial | Passou |
| UX-07 · 1280 px | Parcial | Passou na consulta |
| UX-08 · 1280 px | Parcial | Parcial |
| UX-09 · 1280 px | Passou | Passou |
| UX-10 · 1280 px | Simulado | Simulado |
| UX-11 · 1280 px | Parcial | Passou |
| UX-11 · 375 px | Parcial | Passou |
| UX-12 · 1280 px | Falhou | Passou |
| UX-12-AU · 1280 px | Ensaio complementar | Passou |

## Achados e testes de aceitação

| Gravidade | Achado de base | Condição de aceitação |
|---|---|---|
| P1 | Pesquisa do técnico mostrou uma sugestão de cliente fora da carteira. | Nome/NIF e sugestões respeitam o perfil; manter validação das operações persistidas no servidor. A autenticação real e o isolamento de produção são pré-condições para dados reais. |
| P2 | O mapa devolveu o mês e filtros, mas perdeu a posição horizontal nos dois tamanhos. | Repor scroll e foco após fechar detalhe ou regressar da ficha. |
| P2 | O painel do técnico destacou tarefas da equipa sem vista de trabalho atribuída. | Identificar tarefas e obrigações prioritárias do próprio papel sem consulta repetida de módulos. |
| P2 | O calendário abriu o mapa sem o contexto do prazo. | Relacionar a obrigação com os clientes do período e preservar o filtro. |
| P2 | A célula bloqueada mostrou a nota, sem ligação directa a pedido. | Abrir pedido pré-preenchido para o cliente e a obrigação, quando houver permissão. |
| P2 | O carregamento interno é simulado e a entrega do portal é ensaiada na interface. | Validar associação, armazenamento, histórico e isolamento após existir infraestrutura e autorização reais. |
| P3 | A consulta de cliente a partir do painel por teclado encontrou o nome, mas o NIF não devolveu a ficha. | Pesquisar por nome e NIF no mesmo campo. |

## Verificação visual e técnica

- As 32 rotas originais abriram no Chrome a 375 e 1280 px. O botão do menu móvel devolveu o foco após Escape, e a barra lateral de desktop manteve o estado recolhido após recarregar. [Resultados por rota](evidencias/rotas-depois.json)

- Antes: 13 execuções, 0 com erro JavaScript, 0 com deslocamento horizontal ao nível do documento nas capturas finais. A matriz tem deslocamento horizontal próprio.
- Depois: 14 execuções, 0 com erro JavaScript, 0 com deslocamento horizontal ao nível do documento nas capturas finais. A matriz tem deslocamento horizontal próprio.

Tempos, capturas e problemas por cenário em [Medições antes e depois](08_BEFORE_AFTER_METRICS.md). A linha de base verificou uma carteira fictícia, através da selecção de papéis do ambiente local.
