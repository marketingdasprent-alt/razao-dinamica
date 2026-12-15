Estado: Confirmado
# RD-UX-06: conferência dos fluxos e ajustes de UI/UX (computador)
Resumo: o PO (Luiz) não aprovou o RC1 em 2026-12-15 e pediu a conferência de todos os fluxos. Foram percorridos Administrativo, Administrador e portal do cliente a 1280 px, com dados sintéticos. Os defeitos claros foram corrigidos em `e7a1583`; as escolhas do PO estão no fim. Telemóvel suspenso até nova ordem do PO.

## Corrigido
| Prioridade | Onde | Antes | Agora |
|---|---|---|---|
| P1 | Mapa mensal | "Exportar Excel" só simulava e dizia que ficava na auditoria | Descarrega um CSV real com os filtros e colunas do ecrã |
| P1 | Registar acesso e Novo pedido | O primeiro cliente vinha escolhido: risco de gravar no cliente errado | Começa em "Selecione o cliente" e obriga a escolher |
| P1 | Ficha do cliente | Obrigação em atraso aparecia como "Pendente" ou "Em execução" | Mostra a mesma situação do mapa |
| P1 | Ficha do cliente | Avença "0,00 €" e "Sem honorários vencidos" sem haver dados | "Por definir"; alerta retirado |
| P1 | Ficha e Painel | Prioridade calculada pelo prazo, diferente da gravada | Prioridade gravada na tarefa |
| P2 | Auditoria | Códigos internos, identificadores e JSON | Frases em português; detalhe completo na dica da célula |
| P2 | Formulários | Valores apagados como se o campo estivesse desativado; erro com cor de texto normal | Texto legível; erro a vermelho, campo marcado e com foco |
| P2 | Cofre | Botão de confirmar repetido em todas as linhas | Um só aviso no topo |
| P2 | Configurações | Sem forma visível de mudar a própria palavra-passe | "Alterar a minha palavra-passe" |
| P2 | Menu (tema claro, 1180 a 1439 px) | Nomes partidos e cortados | Mesma largura do tema escuro |
| P2 | Ficha do cliente | Separadores com barra de deslocamento; identificador interno à vista | Oito separadores visíveis; só o NIF |
| P2 | Permissões e lista de tarefas | Ações fora do ecrã | Cabem a 1280 px |
| P2 | Pesquisa global | Resultado escolhido ilegível no tema escuro | Contraste corrigido |
| P3 | Geral | Nomes diferentes entre menu, caminho e separador do navegador; "Seleccione"; avisos que desapareciam; botões colados; números fora da caixa no Painel | Corrigido |
| P3 | Motor de obrigações | Ecrã de protótipo acessível por endereço | Volta ao início, como os outros módulos ocultos |
| P3 | Portal | Mesma obrigação repetida sem distinguir o mês | Mostra o mês |

## Fluxos percorridos na interface
- Administrativo: criar cliente (NIF inválido e válido), separadores da ficha, criar, editar, iniciar, concluir e reabrir tarefa, cronómetro, registar, corrigir e apagar horas, obrigação de Pendente a Concluída com comprovativo obrigatório, comentário, pedido com documento, envio com ficheiro recusado, registar acesso, agenda, mapa com ação em lote, pesquisa global, terminar sessão.
- Administrador: entrada errada e certa, Painel, criar e desativar utilizador, janelas de configurar, mudar cargo, repor e terminar sessões, editor de cargos (aberto, sem gravar), Auditoria, conta do portal, alterar palavra-passe, ver credencial.
- Portal: entrada, três ecrãs e entrega de documento.

Não repetidos na interface nesta ronda: validar, reabrir, cancelar e concluir pedido sem anexo, gravar cargo e importar CSV. As regras de servidor dos pedidos e cargos passaram nas regressões remotas. A importação de CSV ficou só com os testes automáticos.

## Verificação
- `npm run check`: 205/205, typecheck e build sem erros.
- Homologação `f0e4be5c` (tag `ux06-e7a1583`): ficheiros servidos iguais ao commit. Regressões remotas: RC1 33/33, cargos 32/32, D3/D4 12/12, busca de credenciais 24/24.
- Capturas antes e depois em `screenshots/`.

## Decisões pendentes para o Luiz
1. **Código "AT" no mapa.** Significa "Em atraso", mas os cabeçalhos usam AT para Autoridade Tributária. [Proposta] Passar a "EA".
2. **Portal com mensagens contraditórias.** Diz "Nada em falta" quando uma obrigação está em "Precisamos de documentos", se ninguém criou o pedido. Obrigações fora de prazo aparecem como "Em preparação". [Proposta] Com documentos em falta, pedir contacto com o gabinete; o texto para atraso é escolha do PO.
3. **Depois de criar tarefa pela ficha.** Abre o detalhe da tarefa. [Proposta] Voltar à ficha.
4. **Filtros do cofre e da auditoria.** Exigem "Filtrar"; nos outros ecrãs são imediatos. [Proposta] Imediatos no cofre.
5. **Cabeçalhos.** Carteira e ficha têm título grande com ícone; os restantes são pequenos. [Proposta] Usar o modelo pequeno em todos.

## Por fazer
- Auditoria: "Alterou obrigações" só guarda o total, sem cliente nem obrigação (o detalhe existe no histórico de cada obrigação). Precisa de mudança no Worker.
- Mapa mensal com todas as colunas: 124 px de deslocamento lateral a 1280 px; a coluna do cliente fica fixa.
- Etiquetas técnicas em Novo cliente ("separe com |", "separe vários com ;").
