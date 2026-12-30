# Notas por empresa e cronómetro sobreposto

18/12/2026. Primeira entrega desta ronda, sem commit, push ou publicação.

## Implementado

- O botão Notas abre Registo rápido por empresa: seleção obrigatória e vazia de empresa, tipo Nota ou Conversa, assunto e texto. Nota desativa o canal; Conversa permite escolher o canal.
- O registo é guardado no histórico de comunicação existente, com empresa, categoria, autor e data do servidor. Reutiliza a permissão comunicacao.criar e o filtro de carteira do ERP. Não há CRM novo nem envio de mensagens.
- O Registo rápido na ficha também distingue Nota e Conversa. Os contactos e solicitações antigos continuam identificados como tal.
- Migração aditiva 0025: apenas acrescenta categoria a contactos; os registos anteriores recebem legado. Não altera nem migra notas_rapidas. As notas privadas antigas continuam acessíveis numa área explicitamente chamada Notas privadas antigas (sem empresa), privadas por utilizador. Não há atribuição automática de empresa.
- Removida a reserva lateral do cronómetro e a escrita da variável de reserva de altura, incluindo a chamada de recálculo de listas. O painel continua arrastável, recolhível e posicionável por setas.
- Ajuda da pesquisa da Fila alinhada no cabeçalho, sem linha solta. Corrigida a apresentação de frações de minutos em Tempo de hoje, achado comunicado pelo UX QA.

## Verificação

- Teste novo notas-empresa.test.mjs: Nota/Conversa persistidas, autor/data, recusa de outra carteira e de auditor, empresa obrigatória e notas privadas preservadas fora do histórico.
- Testes de contactos e cronómetro: permissões existentes, conflitos, troca A→B→A, pausas, persistência e tempos curtos continuam a passar.
- Medição da interface em pré-visualização: 1280×720 e 1680×920, claro e escuro. Abrir/recolher/fechar e mover por teclado mantiveram os mesmos retângulos de conteúdo/fila e scroll (0,0). Arrasto por ponteiro também moveu apenas o painel. Capturas anexadas.
- A captura do formulário é uma pré-visualização. A gravação e autorização foram testadas por pedidos autenticados ao Worker nos testes, não por um percurso completo de cliques autenticados nesta execução. Não houve alteração de dados ou processos dos ensaios do Luiz.

## Dependências

A descoberta do CRM real e a auditoria visual completa estão em tarefas separadas ainda em curso. Esta entrega reutiliza apenas o histórico já existente no ERP. Importação de dados ou código do CRM aguarda o mapa da origem; os restantes achados de UX serão incorporados depois da auditoria. A migração 0025 não foi aplicada em homologação.

Resultado final: npm run check passou, 325/325 testes, tipos e build. Sem commit ou publicacao. Novo ensaio isolado em http://127.0.0.1:8807 (base descartavel nova); 8802 e 8804 nao foram reiniciados.
