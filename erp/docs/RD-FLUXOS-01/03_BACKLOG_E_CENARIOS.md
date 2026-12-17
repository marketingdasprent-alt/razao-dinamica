Estado: Proposto
# RD-FLUXOS-01: backlog do MVP e cenários de validação
Resumo: 20 itens para o MVP em cinco fases e um para depois, por ordem de dependência, com critérios e testes. A fase 0 (B01, B02 e B03) está feita em local desde 2026-12-16, sem commit nem publicação; os restantes não estão implementados. Os ecrãs usam os componentes que já existem; nenhum item muda o desenho aprovado.

## 1. Ordem e dependências
| Fase | Itens | Objetivo | Depende de |
|---|---|---|---|
| 0. Parar o que engana | B01, B02, B03 | Nenhum pedido falso, nenhum atraso inventado | Nada |
| 1. Base da obrigação | B04 a B09 | Obrigações certas, com dono e motivo de paragem | B02 |
| 2. Documentos | B10 a B13 | Pedido, entrega, correção e aviso fechados | B04 |
| 3. Trabalho e entrega | B14 a B17 | Revisão, prova e retoma | B04; B15 depois de B14 |
| 4. Contagens e contas | B18 a B20 | Números iguais em todo o lado | B04, B10, B14 |
| Depois do MVP | B21 | Envio automático | B13 e decisão T2 |

Todas as alterações da base são novas migrações, testadas antes em cópia. As 227 verificações atuais têm de continuar a passar; as que descrevem o comportamento antigo são atualizadas no mesmo item.

## 2. Itens
### Fase 0 (feita em local, 2026-12-16)
Evidência: `tests/fluxos-fase0.test.mjs`, suite completa 235/235, build e percurso no ensaio local com Administrador, Administrativo e portal.

**B01. Pedido real a partir do Mapa (P0, L01, parte de L06)**
- **Problema:** o botão do Mapa simula o pedido e diz que foi enviado.
- **Comportamento esperado:** abre o formulário real com cliente, mês e obrigação preenchidos e visíveis. A ficha e o detalhe da obrigação permitem o mesmo.
- **Sistemas:** Mapa, detalhe da obrigação, Pedidos.
- **Aceitação:** o pedido existe na base e tem a obrigação certa. Nenhum texto de simulação aparece com sessão real. Mudar o cliente limpa a obrigação.
- **Como testar:** criar a partir do Mapa, recarregar e abrir o pedido. Procurar "simula" em todos os ecrãs do menu.

**B02. Primeiro mês a tratar (P0, L02)**
- **Problema:** clientes novos nascem com obrigações passadas.
- **Comportamento esperado:** campo obrigatório por cliente; nada é gerado antes dele. A importação CSV aceita a coluna e a prévia mostra-a.
- **Sistemas:** Clientes, importação, geração.
- **Aceitação:** cliente com início em dezembro de 2026 não tem obrigações de novembro. Clientes existentes só mudam pela decisão G8.
- **Como testar:** criar seis clientes com início no mês atual e confirmar zero atrasos anteriores. Abrir janeiro de 2024 e confirmar zero registos.

**B03. Documentos recebidos visíveis (P1, L07)**
- **Problema:** depois da entrega, ninguém é chamado a conferir.
- **Comportamento esperado:** "Recebido, por validar" aparece em O meu trabalho do responsável e no número de pedidos do Painel.
- **Sistemas:** Painel, O meu trabalho, Pedidos.
- **Aceitação:** a entrega no portal aumenta a lista de quem confere ao atualizar o ecrã. "A aguardar resposta" conta só pedidos abertos.
- **Como testar:** entregar no portal e comparar os três ecrãs.

### Fase 1
**B04. Etapa e impedimento separados (P1, L06, L19)**
- **Problema:** "Aguardar documentação" e "Bloqueada" apagam a etapa e não têm dono.
- **Comportamento esperado:** impedimento com tipo, motivo, quem resolve e datas. Vários por obrigação. Mesmas etiquetas.
- **Sistemas:** Obrigações, Mapa, Painel, O meu trabalho, Portal.
- **Aceitação:** abrir e fechar um impedimento não muda a etapa. Não se envia para revisão com impedimento aberto. Os registos atuais migram sem perder o motivo (T3).
- **Como testar:** dois impedimentos, fechar um, confirmar que continua presa; fechar o segundo. Comparar totais antes e depois da migração.

**B05. Geração diária com recuperação (P1, L05, L12, L25)**
- **Problema:** o mês depende de alguém o abrir.
- **Comportamento esperado:** rotina diária, por cliente, sem duplicar, com registo de falhas e "Tentar de novo". Consultar não grava. Prazos por validar contam à parte. O fecho mensal deixa de ser gerado.
- **Sistemas:** geração, Painel, Portal, Mapa.
- **Aceitação:** duas execuções seguidas criam zero registos na segunda. Uma falha num cliente não impede os outros e mostra o nome dele. Três dias sem correr recuperam na execução seguinte.
- **Como testar:** base vazia, correr, contar, repetir. Forçar erro num cliente. Entrar no portal sem a equipa ter aberto o mês.

**B06. Enquadramento com mês de início e prévia (P1, L03)**
- **Problema:** mudar o regime deixa obrigações erradas.
- **Comportamento esperado:** tabela da secção 2.1 do fluxo: prévia, confirmação e histórico.
- **Sistemas:** Clientes, Obrigações, O meu trabalho.
- **Aceitação:** submetidas e concluídas ficam iguais. Iniciadas geram uma decisão para o contabilista. A prévia bate com o resultado. Se os dados mudarem entre a prévia e a confirmação, pede nova prévia.
- **Como testar:** cenário 3.

**B07. Transferência de trabalho (P1, L04)**
- **Problema:** trabalho preso em quem saiu.
- **Comportamento esperado:** ao mudar responsável ou desativar conta, prévia e transferência de obrigações, tarefas abertas e impedimentos.
- **Sistemas:** Clientes, Permissões, Obrigações, Tarefas.
- **Aceitação:** zero trabalho aberto em contas desativadas. Editar outros campos de um cliente não é travado por um responsável inativo; nesse caso pede-se substituto. Ninguém perde autoria.
- **Como testar:** cenário 4 e desativação com trabalho aberto.

**B08. Suspender e reativar clientes (P1, L14)**
- **Problema:** suspender deixa trabalho e portal abertos.
- **Comportamento esperado:** motivo, último mês, decisão sobre o que está aberto e fecho do portal.
- **Sistemas:** Clientes, Obrigações, Pedidos, Portal.
- **Aceitação:** depois de suspender, não há pendência sem decisão. Reativar gera desde o mês de retoma e não antes.
- **Como testar:** cenário 9.

**B09. Cadastro incompleto visível (P1, L11)**
- **Problema:** cliente sem regime confirmado fica sem IVA sem ninguém saber.
- **Comportamento esperado:** pendência "Confirmar regime de IVA" na ficha e em O meu trabalho do contabilista do cliente, com ação de confirmar.
- **Sistemas:** Clientes, O meu trabalho.
- **Aceitação:** a pendência só desaparece ao confirmar ou alterar. Confirmar gera o IVA em falta desde o primeiro mês a tratar.
- **Como testar:** cliente com regime por definir; confirmar e ver as obrigações.

### Fase 2
**B10. Pedido ligado a uma ou várias obrigações (P1, L06, L16, L17)**
- **Problema:** o pedido validado não liberta a obrigação e os duplicados passam.
- **Comportamento esperado:** ligação a várias obrigações do mesmo cliente; impedimento abre e fecha sozinho; aviso de duplicado; ficheiro já existente é ligado em vez de recusado; cancelar e dispensar com motivo.
- **Sistemas:** Pedidos, Obrigações, Documentos, Portal.
- **Aceitação:** o último pedido necessário a ser validado fecha o impedimento. A etapa não muda. Um pedido de outro cliente nunca se liga.
- **Como testar:** um pedido para duas obrigações; dois pedidos para uma obrigação.

**B11. Conferência por ficheiro (P1, L08)**
- **Problema:** não há forma de devolver um documento com explicação.
- **Comportamento esperado:** Aceitar ou Pedir correção por ficheiro; texto visível ao cliente; substituição com histórico; fecho só com confirmação de completo.
- **Sistemas:** Pedidos, Documentos, Portal.
- **Aceitação:** o cliente vê o ficheiro, o motivo e o que fazer. O antigo continua consultável pela equipa. Um ficheiro por conferir impede Validar.
- **Como testar:** cenário 2, com três ficheiros e um rejeitado.

**B12. Classificação confirmada pela pessoa (P2, L15)**
- **Problema:** exige nomes de ficheiro numa forma fixa.
- **Comportamento esperado:** nome como sugestão; cliente, tipo e período editáveis antes de guardar e depois. Num pedido, vêm do pedido.
- **Sistemas:** Documentos, Pedidos, Portal.
- **Aceitação:** "scan001.pdf" entregue num pedido de novembro fica em novembro, com o tipo pedido. "fatura edp.pdf" entra depois de preencher três campos. Corrigir fica na auditoria.
- **Como testar:** carregar um lote misto com nomes livres e normalizados.

**B13. Avisos ao cliente, envio manual (P2, L21)**
- **Problema:** nada lembra a equipa de avisar nem prova que avisou.
- **Comportamento esperado:** aviso preparado, copiar ou abrir no e-mail, "Marcar como enviado" com canal e data.
- **Sistemas:** Comunicação, Pedidos, O meu trabalho, Portal.
- **Aceitação:** nenhum registo diz "enviado" sem essa ação. Um pedido tem no máximo um aviso por enviar de cada tipo. Validar ou cancelar o pedido retira lembretes pendentes. O texto não tem credenciais.
- **Como testar:** criar, corrigir e validar um pedido e ler o histórico.

### Fase 3
**B14. Revisão por outra pessoa (P1, L10)**
- **Problema:** quem faz também aprova.
- **Comportamento esperado:** revisor por obrigação, permissão "Rever", aprovação por pessoa diferente, devolução com texto, exceção do Administrador com motivo.
- **Sistemas:** Obrigações, Cargos, O meu trabalho.
- **Aceitação:** o servidor recusa a autoaprovação, também em lote e pela API. O executor vê o texto da devolução sem abrir o histórico.
- **Como testar:** cenário 6 com duas contas.

**B15. Submissão, aceitação e ciclos (P1, L13)**
- **Problema:** "Submetida" e "Concluída" não têm significado nem prova próprios.
- **Comportamento esperado:** data real, referência e comprovativo; aceitação ou rejeição; novo ciclo em rejeição e reabertura; Submetida continua na lista do executor.
- **Sistemas:** Obrigações, Documentos, Portal, O meu trabalho.
- **Aceitação:** uma submissão nova não aceita a referência do ciclo anterior sem a escrever de novo. O histórico mostra os ciclos. Entrega dentro do prazo registada mais tarde não conta como atraso.
- **Como testar:** cenários 7 e 8.

**B16. Tarefas e cronómetro ligados ao fim do trabalho (P2, L18)**
- **Problema:** é preciso fechar a mesma coisa duas vezes e o tempo continua a contar.
- **Comportamento esperado:** tarefa "Necessária para avançar", estado Cancelada, cronómetro na obrigação que reutiliza ou propõe a tarefa ligada, e pergunta ao concluir.
- **Sistemas:** Tarefas, Horas, Obrigações.
- **Aceitação:** o total de horas do cliente é igual à soma dos registos. Com uma tarefa necessária aberta, não se envia para revisão. Concluir nunca grava tempo sem resposta.
- **Como testar:** iniciar o tempo duas vezes na mesma obrigação, confirmar uma só tarefa e comparar os totais.

**B17. Acesso em falta ligado ao cofre (P2, L19)**
- **Problema:** falta de acesso sem dono nem retoma.
- **Comportamento esperado:** assinalar em falta, incorreto ou expirado; quem resolve; fecho ao guardar a credencial.
- **Sistemas:** Cofre, Obrigações, O meu trabalho.
- **Aceitação:** resolver um acesso liberta todas as obrigações que dependiam dele. Nenhuma senha aparece em motivos, avisos, auditoria ou registos técnicos. Permissões e palavra-passe do cofre não mudam.
- **Como testar:** cenário 5.

### Fase 4
**B18. Contagens únicas (P1, L09, L23, L24)**
- **Problema:** cada ecrã conta à sua maneira.
- **Comportamento esperado:** regras da secção 2.11 do fluxo, calculadas num só sítio, sem limite de meses. O prazo interno recua para dia útil (G9).
- **Sistemas:** Painel, O meu trabalho, Mapa.
- **Aceitação:** cada número abre uma lista com o mesmo total. Uma obrigação atrasada em revisão aparece nos dois. Obrigação aberta com mais de quatro meses continua visível.
- **Como testar:** comparar número e lista em cada cartão, para os dois perfis, com muitos, poucos e nenhuns dados.

**B19. Contas e sessão do portal (P2, L20)**
- **Problema:** sessão parada fica aberta e a conta desativada perde-se.
- **Comportamento esperado:** 30 minutos de inatividade, reativação com nova palavra-passe e limite de tentativas por ligação, como na equipa.
- **Sistemas:** Portal, ficha do cliente.
- **Aceitação:** após 31 minutos parada, pede nova entrada. Reativada, a palavra-passe antiga não serve. O isolamento continua a responder 404.
- **Como testar:** relógio simulado nos testes; duas contas de clientes diferentes.

**B20. Auditoria com cliente e obrigação (P2, L22)**
- **Problema:** o registo geral não diz o que mudou.
- **Comportamento esperado:** um evento por obrigação, com cliente, mês, de e para.
- **Sistemas:** Auditoria, Obrigações.
- **Aceitação:** uma alteração em lote de cinco produz cinco linhas legíveis.
- **Como testar:** alterar em lote e consultar a Auditoria.

### Depois do MVP
**B21. Envio automático de avisos**
- **Problema:** o envio manual custa tempo com muitos clientes.
- **Comportamento esperado:** os mesmos avisos de B13 seguem por e-mail, com limite de lembretes e alerta interno no fim.
- **Sistemas:** Comunicação, Portal.
- **Aceitação:** sem envios repetidos; falha de entrega volta a "Por enviar"; em homologação nada sai para endereços reais.
- **Como testar:** fornecedor em modo de teste.

## 3. Cenários de validação
Perfis: E executor, R revisor, C cliente, A Administrador. "Hoje" é o comportamento verificado em 2026-12-16.

| N.º | Cenário | Passos | Resultado esperado | Hoje | Itens |
|---|---|---|---|---|---|
| 1 | Ciclo completo | Rotina gera. E inicia e cria pedido. C entrega. E confere e envia. R aprova. E submete e confirma aceitação | Em cada passo há uma só próxima ação e uma pessoa. Concluída com prova e histórico | Possível, com passos manuais; a mesma pessoa pode fazer tudo | B01, B04, B05, B10 a B15 |
| 2 | Documento incompleto e nova entrega | C entrega 2 ficheiros. E aceita 1 e pede correção do outro. C substitui. E valida | C lê o motivo. O ficheiro antigo fica no histórico. O impedimento só fecha no fim | C não vê o motivo; a obrigação continua presa | B10, B11 |
| 3 | Mudança de regime com obrigações geradas | Cliente mensal com IVA Pendente, outro Em execução e outro Submetido. Passar a trimestral desde janeiro | Meses anteriores iguais. Desde janeiro: Pendente passa a Não aplicável, iniciada pede decisão, submetida intacta | Nada muda e nada avisa | B06 |
| 4 | Troca de responsável com trabalho aberto | Mudar o técnico com obrigações, tarefas e impedimentos abertos, e cronómetro de outra pessoa a contar | Trabalho escolhido muda de mãos. Autoria e cronómetro mantêm-se | Obrigações ficam no antigo | B07 |
| 5 | Falta de acesso ao portal fiscal | E assinala credencial incorreta e indica A. A guarda a nova | As duas obrigações dependentes ficam livres. E vê que pode continuar. Nenhuma senha nos registos | Motivo em texto livre, sem retoma | B04, B17 |
| 6 | Devolução pela revisão | R devolve com texto. E corrige e reenvia. E tenta aprovar | E vê o texto no topo. A autoaprovação é recusada | Autoaprovação aceite | B14 |
| 7 | Rejeição após submissão | E submete, regista rejeição, corrige, passa por R e submete de novo | Dois ciclos visíveis. Só a segunda referência é atual | Referência antiga continua como atual | B15 |
| 8 | Reabertura de concluída | R reabre por substituição | Novo ciclo, prova anterior preservada, tarefas antigas fechadas, portal volta a "Em preparação" | Reabre com motivo, sem ciclos | B15 |
| 9 | Cliente inativado com pendências | Suspender com 1 obrigação iniciada, 1 Pendente, 1 pedido aberto e conta no portal | Cada pendência tem decisão. Portal fechado. Nada gerado depois | Tudo continua aberto | B08 |
| 10 | Geração executada duas vezes | Correr, repetir e correr em simultâneo | Mesmo total. Nenhum estado alterado | Já não duplica ao abrir o mês duas vezes; execução simultânea não testada | B05 |
| 11 | Falha parcial da geração | Um cliente com dados inválidos | Os outros são gerados. O Painel mostra o nome e permite repetir | Não existe registo de falhas | B05 |
| 12 | Colaborador que sai | Desativar conta com trabalho | Só avança com destino definido | Deixa trabalho órfão | B07 |
| 13 | Isolamento do portal | C1 tenta abrir e entregar num pedido de C2 | 404, sem revelar que existe | Entregar já responde 404 | B19 |
| 14 | Arranque com carteira real | Importar clientes com primeiro mês definido | Zero atrasos anteriores ao início | Cria atrasos falsos | B02, B05 |
| 15 | Duas pessoas na mesma obrigação | Alterar em simultâneo | A segunda recebe aviso e vê o estado atual | Coberto pelos testes atuais | Todos |

**Fecho da validação:** percorrer 1 a 15 na interface, com Administrador, Administrativo e cliente, a 1280 px. O telemóvel está suspenso até ordem do Luiz (`docs/CONTEXTO.md`).
