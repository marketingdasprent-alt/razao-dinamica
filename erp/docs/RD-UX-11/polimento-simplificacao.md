# RD-UX-11: polimento para utilizadores pouco experientes

Princípio: **mesma identidade, mesma estrutura, menos esforço de leitura.** Nenhum painel muda de lugar; cada um passa a responder a **uma só pergunta**.

## 1. Papel de cada painel (para serem complementares)

| Ecrã | Pergunta a que responde | Não deve fazer |
|---|---|---|
| O meu trabalho | "O que faço agora?" | Mostrar o mês inteiro ou configurar |
| Mapa mensal | "Como está o mês, cliente a cliente?" | Editar detalhe; só leva ao item |
| Tarefas | "O que está solto e quem trata?" | Repetir obrigações fiscais |
| Agenda fiscal | "O que vence e quando?" | Ter ações de trabalho |
| Clientes / Ficha | "Quem é e o que tem?" | Servir de fila de trabalho |
| Configurações / Regras | "Como o ERP funciona?" | Aparecer ao operador no dia a dia |

Regra de ligação: cada painel termina com **um único "Ver no <painel>"** para o seguinte, nunca duplica a lista do outro.

## 2. Polimento transversal (ordem de impacto)

1. **Linguagem do dia a dia.** Substituir jargão no ecrã por frases curtas: "Por validar" → "Falta conferir"; "Prioridades" → "Para fazer primeiro"; "Referência do comprovativo" → "Número do comprovativo"; "PPC", "DMR", "SS" com o nome por extenso na 1.ª linha e a sigla em segundo plano.
2. **Uma ação principal por ecrã.** Um só botão cheio (cor de destaque); o resto secundário. Em "O meu trabalho": hoje "Criar tarefa" e "Pedir documentos" têm o mesmo peso.
3. **Menos itens à vista.** A fila mostra 32 linhas de uma vez. Mostrar primeiro "Em atraso" e "Hoje" (colapsar "Por prazo" com "Ver mais 20").
4. **Cada filtro explica-se.** Tooltip/linha curta em "Vence hoje", "A aguardar resposta", "Com impedimento" (o que significa e o que fazer).
5. **Estados com ícone + texto + cor** (nunca só cor). Uma legenda de 1 linha fixa no Mapa mensal.
6. **Detalhe em camadas.** No painel direito: bloco "O que fazer agora" (estado, cronómetro, comentar) aberto; Histórico, Evidência, Tarefas e Pedidos ligados recolhidos por defeito.
7. **Estados vazios que orientam.** "Sem acessos na sua carteira" → "Ainda não há acessos. Peça ao administrador ou crie no Cofre" com botão.
8. **Confirmações e erros em português claro**, com a solução ("Falta indicar o motivo. Escreva uma frase curta.").
9. **Apoio sempre à mão:** link "?" em cada ecrã com 3 linhas do que faz; primeira visita com guia de 3 passos (O meu trabalho › item › estado).
10. **Atalhos escondidos, caminho óbvio visível.** Ctrl K e setas ficam como extra, não como única via.

## 3. Defeitos concretos vistos ao vivo (1520×731, perfil Administrativo)

- **Rota inválida mostra "Ecrã não encontrado"** sem menu nem explicação; o botão "Ir para o início" é o único apoio. Deveria manter a navegação lateral.
- **Etiquetas duplicadas na linha** ("Com impedimento" junto do prazo "Em atraso, 10 dez"): dois estados na mesma linha confundem; mostrar o mais grave e o outro no detalhe.
- **Detalhe da obrigação** com cabeçalho em linha única separada por "|" (referência, estado, trabalho); pouco legível para quem não conhece "OB-11". Trocar por 3 pares rótulo/valor.
- **"Em atraso · trabalho: Pendente"**: dois conceitos (prazo e trabalho) em uma frase. Separar em "Prazo: em atraso" e "Trabalho: por começar".
- **Painel de apoio** (Credenciais, Tempo de hoje) repete o que o topo e o menu já oferecem; manter só em ecrãs largos (já feito).
- **Menu lateral** com "Gestão do gabinete" aberto para o Administrativo: agrupar o que o operador não usa sob "Mais" para reduzir ruído.

## 4. Ordem de execução sugerida (sem mexer na estrutura)

1. Textos e rótulos (item 1, 4, 7, 8): só conteúdo, baixo risco.
2. Hierarquia de botões e linhas da fila (2, 3, 5).
3. Camadas no detalhe e ajuda (6, 9).
4. Menu e rota inválida (secção 3).

## 5. Como validar

- Teste com 3 pessoas sem contacto com o projeto: completar "mudar estado e comentar" em ≤ 2 min sem ajuda.
- 1680, 1520, 1440, 1280, 390 px; zoom 200%; só teclado; temas claro e escuro.
- Nenhuma alteração a rotas, dados ou regras; testes existentes (310) continuam a passar.

Nada foi alterado no código, commitado ou publicado.

---

## 6. Validação da 1.ª ronda (DEV, 316 testes), 17/12, ao vivo a 1536×731, perfil Administrativo

| # | Item da lista | Estado |
|---|---|---|
| 4 | Cada filtro explica-se | ✓ Feito: 8/8 filtros com frase ao passar o rato e frase por baixo da fila |
| 6 | Detalhe em camadas | ✓ Parcial: "Próximo passo" no topo e ações antes do histórico; nada está recolhido |
| 9 | Apoio à mão | ✓ Feito: "Como funciona" em 3 passos + 3 termos, linguagem clara |
| 3.3 | Cabeçalho com "OB-11 \|" | ✓ Feito no posto ("Cliente · Referente a novembro de 2026") |
| 3.2 | Dois estados na mesma linha | ✓ Feito: "Com impedimento" passou a texto só para leitor de ecrã (cadeado + cor) |
| 1 | Linguagem do dia a dia | ✗ Aberto: "Por validar", "Prioridades", "Referência do comprovativo", siglas |
| 2 | Uma ação principal | ✗ Aberto: 3 botões cheios no mesmo ecrã (Criar tarefa, Guardar estado, Comentar) |
| 3 | Menos linhas à vista | ✗ Aberto: fila mostra 32 itens, "Por prazo" não recolhe |
| 3.4 | "Em atraso · trabalho: Pendente" | ✗ Aberto: continua a misturar prazo e trabalho |
| 7 | Estados vazios que orientam | ✗ Aberto ("Sem acessos na sua carteira") |
| 3.1 | Endereço inválido sem menu | ✗ Aberto |
| 3.6 | Menu do Administrativo | ✗ Aberto ("Gestão do gabinete" visível) |

## 7. Achados novos (fora do posto)

1. **Títulos cortados na fila a 1536 px.** Em linhas com selo "Por validar", o título fica com 122 px numa linha de 302 px ("e-fatura de novembro" 140>122, "IRC 3.º PPC de dezembro" 159>122). O selo come o espaço do nome. Proposta: passar o selo para a 2.ª linha, junto do cliente.
2. **Três números diferentes para tarefas.** Menu "Tarefas 3 urgentes", filtro "Tarefas 4" (minhas) e lista de Tarefas "5 de 5" (todas). Para quem começa, parece erro. Proposta: o menu diz o mesmo que o posto ou o rótulo explica ("3 urgentes").
3. **"Em atraso" diferente entre painéis.** Posto "5", Mapa "6" (equipa toda). Proposta: no Mapa, subtítulo "da equipa toda" junto do número; o filtro "Toda a carteira" já existe.
4. **Mapa mensal com siglas.** Células "PE", "PS", "NA" e cabeçalhos "OB-08 | AT". O leitor de ecrã lê por extenso, mas quem vê não. Proposta: legenda com as siglas (PE = Pendente, PS = Pronta para submissão) e cabeçalho só com o nome da obrigação; o código OB fica na dica.
5. **Agenda fiscal mostra "8 regras fiscais por validar" ao Administrativo**, que não pode validar. Proposta: só para quem gere regras.
6. **Carteira: "Sem obrigações"** em Têxteis Exemplo, quando a causa é o regime por confirmar. Proposta: "Regime de IVA por confirmar" com link para a ficha.

## 8. Papéis complementares: verificação

| Painel | Pergunta | Cumpre? | Ligação ao seguinte |
|---|---|---|---|
| O meu trabalho | O que faço agora? | ✓ | Ficha do cliente / Abrir página |
| Mapa mensal | Como está o mês? | ✓ (siglas a rever) | Célula abre a obrigação |
| Tarefas | O que está solto e quem trata? | ✓ (números a alinhar) | Cronometrar na linha |
| Agenda fiscal | O que vence e quando? | ✓ (sem ações, como devido) | Falta: dia → filtro no Mapa |
| Carteira | Quem é e o que tem? | ✓ | Ficha |

## 9. Próximos passos (ordem)

1. DEV, ronda 2 (só textos e CSS, baixo risco): itens 1, 2, 3.4, 7 da tabela 6 e achados 1, 5, 6.
2. DEV, ronda 3: achados 2, 3, 4 (números e siglas entre painéis), menu do Administrativo, endereço inválido com menu, recolher "Por prazo".
3. UX QA: revalidar a 1680/1440/1280/390 px, zoom 200%, só teclado, temas claro e escuro; capturas em `docs/RD-UX-11/screenshots/`.
4. Luiz e contabilista: ler os textos de "Próximo passo" e os rótulos novos (`backoffice/perfis.js`).
5. Teste com 3 pessoas sem contacto com o projeto (critério da secção 5).
6. Luiz decide commit e publicação em homologação.

**Não validado nesta ronda:** larguras além de 1536 px (o navegador do teste não muda de tamanho), 390 px, perfis Administrador/Contabilista, vista de pedido (sem pedidos no ensaio).
