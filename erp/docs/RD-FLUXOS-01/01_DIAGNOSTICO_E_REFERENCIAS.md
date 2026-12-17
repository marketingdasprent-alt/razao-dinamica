Estado: Proposto
# RD-FLUXOS-01: diagnóstico e referências
Resumo: 25 lacunas confirmadas no ERP em 2026-12-16, por prioridade, e o que se aproveita de cinco produtos de referência. Foi lido o código, corrida a API sobre uma base em memória e percorrida a aplicação local, sempre com dados fictícios. Homologação, produção e telemóvel não foram tocados.

## 1. Como ler
- **[Verificada: API]** cenário executado no Worker do repositório, com base em memória.
- **[Verificada: ecrã]** percorrida no navegador, no ensaio local.
- **[Verificada: código]** lida no código, sem a executar.
- **[Relatada]** vem da documentação; não foi confirmada.
- Prioridade: P0 engana o utilizador ou cria trabalho falso; P1 deixa o ciclo aberto; P2 cria trabalho manual ou dúvida.

O código analisado é o da pasta de trabalho, que inclui alterações ainda sem commit (RD-UX-09).

## 2. Pontos do pedido
| Ponto relatado | Conclusão |
|---|---|
| Regime ou responsável não reconciliam obrigações | Verificada: API (L03, L04) |
| O mês só é gerado quando a equipa o abre ou altera | Verificada: API (L05) |
| A entrega não resolve a ligação com a obrigação | Verificada: API (L06) |
| Pedidos não avisam o cliente | Verificada: código e ecrã (L21) |
| Caminho para documentos incorretos por definir | Verificada: API (L08) |
| Prazos por validar no mapa | Verificada: API no ensaio (L12). Na homologação há 15 regras validadas só como teste e 3 sem data: Relatada |
| Comunicação é registo interno | Verificada: código |
| Portal sem expiração por inatividade e sem reativação | Verificada: API (L20) |
| 227 testes aprovados | Verificada: corridos em 2026-12-16. Não cobrem os percursos abaixo |

## 3. Lacunas
### P0
| N.º | Lacuna | Exemplo concreto | Prova |
|---|---|---|---|
| L01 | No Mapa, "Pedir documentos" abre um formulário de demonstração. Nada é gravado e o aviso diz "Pedido enviado ao cliente (simulação)" | Na Segurança Social da Padaria Ensaio, o número de pedidos era 0 antes e 0 depois | Ecrã; `openNewRequest` e `send-request` em `backoffice/app.js` |
| L02 | Um cliente novo recebe obrigações de meses anteriores à sua entrada | Seis clientes acabados de criar deram 73 itens atrasados em "Toda a carteira". Abrir janeiro de 2024 criou obrigações de 2024 num cliente de 2026 | Ecrã e API; `gerarPeriodo` em `worker/obrigacoes.mjs` |

L02 pesa no arranque: carregar a carteira real criaria de imediato muitos atrasos que não existem.

### P1
| N.º | Lacuna | Exemplo concreto | Prova |
|---|---|---|---|
| L03 | Mudar o regime não mexe no que já foi gerado nem avisa | De mensal para isento: a declaração ficou Em execução e o pagamento de IVA ficou Pendente | API |
| L04 | Mudar ou desativar o responsável deixa trabalho preso | Conta desativada com 27 obrigações abertas e 4 clientes. Depois, editar só o telefone de um desses clientes falha com "Selecione um contabilista e um técnico válidos" | API |
| L05 | A geração depende de alguém abrir o mês, e uma consulta grava dados | Cliente novo entrou no portal e viu 0 obrigações | API |
| L06 | Pedido e obrigação não se fecham. No ecrã não há forma real de os ligar: só o formulário simulado tenta | Pedido validado e obrigação ainda em "A aguardar documentação" | API; `bNovoPedido` em `backoffice/app.js` |
| L07 | Documento recebido desaparece das listas de trabalho | Depois da entrega no portal, o Painel mostrou 0 pedidos e O meu trabalho mostrou 0 a aguardar. Só o ecrã Pedidos mostra "por validar" | Ecrã |
| L08 | Não existe rejeitar um documento. Reabrir pede motivo, mas o cliente não o vê | "Falta a página 2" não aparece na resposta do portal | API |
| L09 | Contagens contraditórias | Painel: 6 em atraso. O meu trabalho, toda a carteira: 73. O Painel só olha para um mês de referência; o IVA de outubro, que vence em dezembro, não entra nos cartões | Ecrã |
| L10 | A mesma pessoa executa, revê, submete e conclui | Cinco passos seguidos pelo mesmo Administrativo, todos aceites | API |
| L11 | Regime de IVA por definir não aparece em nenhum ecrã | A API devolve a pendência e permite confirmar; a interface não usa nenhuma das duas. O cliente fica sem IVA em silêncio | Código |
| L12 | Prazo por validar é tratado como certo | Gera, conta como atraso e aparece ao cliente. A decisão D07 diz que as regras só entram depois de validadas por um contabilista certificado | API e código |
| L13 | Submetida sai de O meu trabalho e conclui-se sem prova de aceitação | Ninguém é lembrado de confirmar. Após uma rejeição, a referência antiga continua na obrigação como se fosse atual | API e código |
| L14 | Suspender só para a geração futura | As obrigações abertas continuam no mapa e o cliente continua a entrar no portal | API |

### P2
| N.º | Lacuna | Exemplo concreto | Prova |
|---|---|---|---|
| L15 | O arquivo depende do nome do ficheiro | "fatura edp.pdf" é recusado à equipa. Pelo portal, "scan001.pdf" fica em Outros, só com o ano, mesmo com pedido ligado a um mês. Não se corrige depois | API |
| L16 | O cliente não pode usar o mesmo ficheiro em dois pedidos | Erro "Este ficheiro já foi carregado para o cliente" | API |
| L17 | Pedidos iguais são aceites e cancela-se sem motivo | Dois pedidos com o mesmo título, prazo e obrigação | API |
| L18 | Tarefas, obrigação e cronómetro não se conhecem no fim | Obrigação concluída com tarefa ligada em "A fazer". Tarefa concluída com o cronómetro a contar | API |
| L19 | O cofre não se liga ao trabalho | Falta de acesso é texto livre no motivo do bloqueio, sem responsável | Código |
| L20 | Portal: sessão parada 1 hora continua válida; conta desativada não volta e o e-mail fica ocupado | "Já existe uma conta do portal com este e-mail" | API |
| L21 | Nenhum aviso ao cliente, nem registo de que falta avisar | O pedido é criado e nada lembra a equipa de contactar o cliente | Código |
| L22 | A auditoria de obrigações só diz quantas mudaram | `{"total":1}`, sem cliente nem obrigação. O detalhe existe no histórico da obrigação | API |
| L23 | O prazo interno conta dias de calendário | Prazo legal 20/01/2027, interno 17/01/2027, um domingo | API |
| L24 | O meu trabalho só vê quatro meses de referência | Uma obrigação aberta mais antiga deixa de aparecer, sem ser concluída | Código |
| L25 | O fecho mensal, fora do âmbito, continua a ser gerado | Não aparece no Painel nem em O meu trabalho, mas fica Pendente na base | Código |

**O que já funciona e se mantém:** geração repetida sem duplicar (8 e 8), referência obrigatória ao submeter, motivo ao recuar, deteção de edições simultâneas, histórico só de inserção, isolamento do portal (404 noutro cliente) e, no cofre, a palavra-passe antes de revelar.

## 4. Referências
**Grau de leitura.** Karbon, Financial Cents, TOConline, Cegid e fontes oficiais: páginas lidas, algumas através de um extrator automático. **TaxDome: só resumos do motor de busca**, porque o site recusou a leitura automática. As linhas TaxDome têm de ser confirmadas antes de se usarem como facto. Não foram vistas demonstrações em vídeo.

A coluna "Observado" é [Facto verificado], exceto nas linhas TaxDome. A coluna "Aplicação" é sempre [Proposta].

| Tema | Produto e fonte | Observado | Aplicação ao Razão Dinâmica |
|---|---|---|---|
| Geração | [Karbon](https://help.karbonhq.com/s/articles/6096234-setup-repeating-work-on-a-schedule) | Cria trabalho com antecedência configurável. Depois de criado é independente do modelo. Separa data interna de prazo legal | Rotina diária com um mês de avanço. O que já existe só muda com decisão (B05, B06) |
| Geração | [Financial Cents](https://help.financial-cents.com/en/articles/5043865-recurring-projects-how-they-work) | O projeto seguinte nasce ao fechar o atual, ou quando este se atrasa | Não copiar: a obrigação fiscal existe no mês, mesmo que a anterior esteja aberta |
| Obrigações | [TOConline](https://manual.toconline.pt/support/solutions/articles/3000111551-quadro-de-tarefas-da-empresa) | Quadro por empresa; cada tarefa tem período de ativação, periodicidade e limite. Atraso pede justificação | Primeiro mês a tratar e enquadramento com data de início (B02, B06) |
| Responsáveis | [Financial Cents](https://help.financial-cents.com/en/articles/6244549-how-to-bulk-edit-projects) | Substituir uma pessoa em massa passa também as tarefas dela | Transferência com prévia, obrigatória ao desativar uma conta (B07) |
| Visibilidade | [Cegid Fiscal Automation](https://www.cegid.com/ib/pt/produtos/software-gestao-obrigacoes-fiscais-fiscal-automation/) | Lista mensal por empresa, recolha automática de comprovativos, cada um vê o que lhe foi atribuído | Comprovativo ligado à obrigação. A recolha automática fica fora: é integração |
| Pedidos | [Karbon](https://help.karbonhq.com/en/s/articles/10561869-uploading-and-submitting-documents) | O cliente carrega vários ficheiros e só depois dá o pedido por completo | Aceitar vários ficheiros. Quem confirma que está completo é a equipa (B11) |
| Pedidos | TaxDome, [checklist](https://client-help.taxdome.com/article/document-checklist) [só resumo] | O cliente associa ficheiros a itens ou diz porque faltam | Sem itens no MVP: um pedido por tipo de documento é mais simples |
| Lembretes | [Karbon](https://help.karbonhq.com/en/s/articles/4837165-can-i-be-notified-if-a-client-isn-t-responding-to-client-request) | Envia 5 lembretes e pode mudar o estado quando se esgotam | No MVP, o lembrete é um aviso por enviar (B13). O automático fica para B21 |
| Correção | [Karbon](https://help.karbonhq.com/s/articles/6117930-use-automators) | O gabinete desmarca a tarefa do cliente e comenta o que falta | "Pedir correção" com motivo que o cliente lê (B11) |
| Correção | [Financial Cents](https://help.financial-cents.com/en/articles/17749397-create-and-send-client-organizers) | O cliente edita até o gabinete marcar como verificado | Pedido fecha a novas entregas só depois de Validado (B11) |
| Dependências | [Financial Cents](https://help.financial-cents.com/en/articles/6390461-tag-automators-automate-the-status-of-work) | A etiqueta de espera entra com o pedido e sai quando fica completo | O impedimento abre e fecha sozinho (B04, B10) |
| Dependências | TaxDome, [estados](https://help.taxdome.com/article/1704-job-statuses-overview) [só resumo] | Um estado próprio pausa o avanço automático | Apoia separar etapa e impedimento; não é prova por si só |
| Revisão | [Karbon](https://karbonhq.com/resources/6-essential-recipes-to-automate-your-workflows-in-karbon/) | Secção própria e estado "In review", que o revisor filtra | Lista do revisor (B14, B18) |
| Revisão | [Financial Cents](https://help.financial-cents.com/en/articles/17713340-connect-your-ai-assistant-to-financial-cents) | Com revisor atribuído, o projeto não fecha sozinho | Nenhuma obrigação conclui sozinha (B14, B15) |
| Submissão | [TOConline](https://manual.toconline.pt/support/solutions/articles/3000110851-declarac%C3%B5es-dmr-dri) | Na declaração à Segurança Social, o relatório de envio não garante aceitação. Há substituição | Submetida e Concluída são passos distintos, com prova própria (B15) |
| Senhas | [TOConline](https://manual.toconline.pt/support/solutions/articles/3000109720-gravar-senhas-da-empresa) | Senhas cifradas; há permissão para as usar sem as consultar | Preferir delegação oficial e registar quem resolve um acesso em falta (B17) |
| Avisos | [Financial Cents](https://help.financial-cents.com/en/articles/5563761-how-can-my-clients-access-the-client-task-portal) | Avisar a cada marcação gera ruído, segundo a própria ajuda | Só cinco eventos criam aviso (B13) |

**Inferências.** Nas páginas consultadas não apareceu, em nenhum dos três produtos internacionais, uma rejeição por ficheiro com motivo e histórico, nem uma devolução formal do revisor ao executor. Não prova que não existam. A proposta nestes dois pontos vem das necessidades descritas no pedido.

## 5. Factos oficiais que condicionam o fluxo
Servem para desenhar o processo e não substituem a validação por um contabilista certificado.

| Facto lido | Fonte | Consequência |
|---|---|---|
| A declaração de IVA conta como apresentada quando submetida sem anomalias | [AT, instruções da declaração periódica](https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/modelos_formularios/iva/Documents/declaracao_periodica_IVA.pdf) | Submetida não é o fim |
| No Modelo 22, erros centrais corrigem-se em 30 dias e o comprovativo só existe com a declaração certa centralmente (manual de 2022) | [AT, manual](https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/Manuais/Documents/Manual_correcao_erros_centrais_modelo_22.pdf) | O prazo de correção é por tipo. Não aplicar os 30 dias ao IVA sem confirmação |
| A declaração de substituição existe e tem regras próprias | [CPPT, art. 59.º](https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/cppt/Pages/cppt59.aspx) | Rejeição e retificação são percursos diferentes |
| A mudança de periodicidade do IVA produz efeitos a partir de 1 de janeiro, com regras próprias no início de atividade | [CIVA, art. 41.º](https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/CIVA_REP/Pages/iva41.aspx) | O enquadramento precisa de mês de início |
| A nomeação com plenos poderes dispensa a senha do cliente na entrega das declarações | [OCC, guia prático](https://portal.occ.pt/sites/default/files/public/2023-10/Guia_Pratico10_inicioD.pdf) | Um acesso em falta pode resolver-se sem guardar a senha |
| Assumir a regularidade técnica, incluindo assinar declarações fiscais com base contabilística, é ato do contabilista certificado | [OCC, Estatuto](https://occ.pt/sites/default/files/public/2024-09/Estatuto_2024.pdf) | Quem aprova e quem submete é decisão do gabinete com o contabilista (G2, G3) |
