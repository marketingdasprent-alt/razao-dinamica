# Cronómetro: quebra da página

Correção em backoffice/styles.css. No computador (>=1180 px), o painel flutuante não reserva altura no conteúdo. Mantém posição, arrastar, recolher e fechar. Em ecrãs menores conserva o comportamento anterior.

Reprodução em navegador, protótipo com dados fictícios, mesmos app.js e styles.css do ensaio:
- Antes, 1520x731: página 890 px com cronómetro aberto, posto 420 px; fechado, página 731 px e posto 607,2 px.
- Depois, 1520x731: página 731 px e posto 607,2 px em todos os estados: expandido, recolhido, fechado e reaberto.
- Depois, 1280x720: página 720 px, posto 596 px, cronómetro expandido dentro do ecrã.

O painel sobrepõe parte do detalhe enquanto aberto; pode ser arrastado ou recolhido. Não foi iniciada contagem nem criado registo de horas. Teste visual feito no protótipo, sem sessão autenticada no servidor. Nenhum commit ou publicação.

Verificação: npm run check (tipos, testes e build).
