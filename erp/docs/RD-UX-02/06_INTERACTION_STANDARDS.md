Estado: Proposto
# Padrões de interacção
Critérios para rever componentes do backoffice sem alterar o tema aprovado.

**Referência visual.** O tema Obsidian Emerald & Champagne Gold está documentado em `erp/docs/CONTEXTO.md:11`; os tokens estão no fim de `erp/backoffice/styles.css`. Aproveitar a estrutura, ícones, botões e componentes de estado existentes. Rever a página em 375 e 1280 px após cada mudança de layout.

| Elemento | Padrão | Verificação |
|---|---|---|
| Cabeçalho | Título, contexto de cliente e período quando aplicável, acção principal e secundárias agrupadas. | O título recebe foco após navegação. O texto do botão indica o efeito. |
| Grupos de menu | Até dois níveis onde possível, expansão preservada, grupo activo visível, recolha por controlo explícito. | O link activo tem `aria-current`. Operar com teclado e manter o portal na sua navegação própria. |
| Trilho de navegação | Mostrar a posição e um retorno compreensível com o filtro original. | Voltar ao mapa devolve mês, pesquisa, critérios e foco quando a linha continua disponível. |
| Pesquisa | Usar Ctrl+K, categorizar resultados, permitir seta e Enter, e isolar a consulta por perfil. | Nome/NIF normalizados, pesquisa sem resultados, fecho com Escape e retorno do foco. |
| Tabela | Cabeçalhos associados, acções por linha, selecção explícita, contagem, estados e paginação quando já suportada. | Navegação por teclado, largura fluida e scroll horizontal limitado à grelha quando necessário. |
| Filtros | Mostrar valores aplicados e limpeza numa acção. Serializar critérios partilháveis; guardar posição como preferência de sessão quando pertinente. | Recarregar, abrir detalhe e regressar. Limpeza repõe o mesmo âmbito escolhido para a vista. |
| Formulário | Espaçar grupos, associar rótulos, pré-preencher cliente e período do contexto, devolver erro ao campo. | Verificar obrigatório, envio duplicado, erro do servidor e manutenção de valores até correcção. |
| Modal | Acção curta, título e foco inicial, fechar com Escape em operações reversíveis. | O foco regressa à origem. Se a operação tiver consequências sensíveis, indicar objecto e efeito. |
| Painel contextual | Consulta ou edição de uma obrigação sem perder a matriz; usar os campos existentes e o histórico relacionado. | Gravação actualiza a célula e preserva posição e filtros. Se a célula sair dos resultados, devolver foco a um destino previsível. |
| Notificação | Indicador breve e texto accionável. Usar confirmação junto da acção em caso de erro que peça correcção. | Leitura com tecnologia assistiva; a notificação não bloqueia a próxima acção na versão móvel. |
| Estado | Carregamento, vazio filtrado, erro, falta de permissão e sucesso com texto claro. | Distinguir um conjunto vazio de uma indisponibilidade da API. |
| Vocabulário | PT-PT no produto. «Ficha do cliente», «Pedido de documentos», «Mapa mensal» e «Obrigação» consistentes. | Rótulos visíveis e nomes acessíveis usam os mesmos termos. |

## Passo 1: Validar a implementação
**O que é:** Exercitar componentes na jornada, nas duas larguras e por perfil.
**Entrega:** Evidência antes e depois com cenário, ficheiro, largura, foco e resultado.
**Pronto quando:** Os controlos continuam acessíveis por teclado e a jornada preserva o contexto nos pontos de retorno.
