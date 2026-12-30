Estado: Proposto
# RD-FLUXOS-01: fluxo operacional e matriz de transições
Resumo: como o ciclo do gabinete deve funcionar, quem age em cada passo e o que muda nos outros módulos. Tudo neste ficheiro é [Proposta], salvo onde diz "hoje". Os números L e B remetem para [01_DIAGNOSTICO_E_REFERENCIAS.md](01_DIAGNOSTICO_E_REFERENCIAS.md) e [03_BACKLOG_E_CENARIOS.md](03_BACKLOG_E_CENARIOS.md); G, F e T são as decisões do [README.md](README.md).

## 1. Cinco regras que seguram o ciclo
1. **A obrigação é o trabalho.** Tarefas, pedidos, acessos e horas ligam-se a ela. Ninguém atualiza o mesmo avanço em dois sítios.
2. **Etapa e impedimento são coisas diferentes.** A etapa diz onde está o trabalho. O impedimento diz o que o trava e quem o resolve.
3. **Cada pendência aberta tem sempre uma pessoa.** O sistema recusa deixar trabalho aberto numa conta desativada.
4. **O sistema faz o que é certo e repetitivo; a pessoa decide o que exige julgamento.** Gerar, transferir, contar e fechar um impedimento são automáticos. Validar documentos, aprovar, submeter e concluir são sempre atos de alguém.
5. **Nada do que já foi feito muda em silêncio.** Submetidas e concluídas nunca são alteradas por mudanças na ficha.

### Etapa e impedimento, sem mudar o visual
Hoje "A aguardar documentação" e "Bloqueada" são estados e substituem a etapa. Na proposta:
- A etapa guardada passa a ser só: Pendente, Em execução, Em revisão, Pronta para submissão, Submetida, Concluída ou Não aplicável.
- O impedimento é um registo à parte: tipo (Documentos, Cliente, Acesso, Outro), motivo, quem resolve, data de início e de fim.
- O ecrã mostra as mesmas etiquetas de hoje. Com impedimento de documentos aparece "A aguardar documentação"; com outro tipo aparece "Bloqueada". É a técnica que "Em atraso" já usa.
- Uma obrigação pode ter vários impedimentos. Só fica livre quando o último fecha.

### Quem tem a próxima ação
| Situação | Próximo responsável |
|---|---|
| Pendente, Em execução | Executor (responsável da obrigação; por omissão o técnico do cliente) |
| Em revisão | Revisor (por omissão o contabilista do cliente) |
| Pronta para submissão | Executor, salvo decisão G3 |
| Submetida | Executor, que confirma a aceitação |
| Pedido aberto | Cliente; o executor acompanha |
| Pedido recebido | Executor, que confere |
| Impedimento de acesso ou outro | A pessoa indicada ao registar; por omissão o executor |
| Enquadramento alterado com trabalho iniciado | Contabilista do cliente, que decide se a obrigação se mantém |

## 2. Percurso completo
### 2.1 Cliente configurado
**Dados mínimos para gerar:** nome, NIF, tipo, regime de IVA confirmado, existência de trabalhadores, tipo de contabilidade, operações intracomunitárias, imposto do selo, pagamentos a não residentes, contabilista, técnico e **primeiro mês a tratar**.

- O primeiro mês a tratar é novo e obrigatório. Antes dele nada é gerado.
- Se faltar um dado, geram-se só as obrigações que não dependem dele. A falta aparece como pendência do contabilista do cliente: "Confirmar regime de IVA de [cliente]".
- Os valores "sem trabalhadores", "sem selo" e "sem operações intracomunitárias" têm de ser confirmados. Hoje são assumidos por omissão.

**Alterar o enquadramento.** Ao mudar um dado fiscal, o formulário pede "Aplica-se a partir do mês de referência" e mostra a prévia antes de gravar:

| Obrigação existente, a partir do mês indicado | O que acontece |
|---|---|
| Passa a aplicar-se e não existe | É criada |
| Deixa de se aplicar, Pendente e sem trabalho (sem pedidos, tarefas, horas ou comentários) | Passa a Não aplicável, com o motivo e a data da alteração |
| Deixa de se aplicar, com trabalho ou já iniciada | Fica como está e abre a pendência "Decidir se se mantém" para o contabilista |
| Submetida ou Concluída | Não muda. A prévia avisa que existe |
| Anterior ao mês indicado | Não muda |
| Tinha sido posta em Não aplicável por uma alteração e volta a aplicar-se | Volta a Pendente |
| Não aplicável por decisão de uma pessoa | Mantém-se; a prévia mostra-a |

Cada mudança de enquadramento fica guardada com mês de início, autor e data. O gerador usa o enquadramento em vigor em cada mês.

**Mudar responsável.** A prévia conta o trabalho aberto do cliente e propõe transferir tudo. A pessoa pode desmarcar itens. Transferem-se obrigações não concluídas, tarefas abertas e impedimentos. O histórico mantém quem fez cada passo. Horas e cronómetros nunca mudam de pessoa.

**Desativar uma conta da equipa.** Só avança depois de escolher quem recebe o trabalho aberto e os clientes.

**Suspender um cliente.** Pede motivo (pausa ou saída do gabinete) e o último mês a tratar. Depois desse mês nada é gerado. Para os meses até lá, a prévia lista o que está aberto e a pessoa escolhe: terminar ou marcar Não aplicável com motivo. Pedidos abertos sem obrigação a terminar são cancelados com motivo. As contas do portal são desativadas, salvo escolha contrária. Reativar pede o mês de retoma.

**Duplicados.** O NIF único e a chave cliente, obrigação e mês já existem e mantêm-se. A importação CSV já recusa NIF repetido.

### 2.2 Geração das obrigações
- Uma rotina diária gera do terceiro mês anterior ao mês seguinte. Esta janela cobre prazos até ao 2.º mês após a referência e recupera dias falhados.
- Corre por cliente. Um erro num cliente não trava os outros e fica registado com o nome do cliente e a causa.
- Repetir não duplica: a chave da obrigação é única.
- Guardar um cliente gera logo os meses em falta desse cliente.
- Consultar um mês deixa de gravar dados. Meses fora da janela mostram o que existe, com a ação "Gerar este mês" para o Administrador.
- Falhas aparecem ao Administrador nos avisos do Painel, com "Tentar de novo".
- **Prazos por validar:** a obrigação é gerada e vê-se, com a indicação "Prazo por validar". Conta à parte, não entra em "Em atraso" e não aparece ao cliente. Escondê-la seria pior, porque o gabinete podia falhar um prazo real. Antes de produção, as regras em uso têm de estar validadas (F1).

### 2.3 Execução
1. O executor abre a obrigação em O meu trabalho e escolhe "Iniciar".
2. Se faltar algo, regista o impedimento ou cria o pedido. A etapa não recua.
3. Quando termina, envia para revisão. Só consegue se não houver impedimentos nem tarefas obrigatórias abertas. A mensagem diz o que falta e quem o tem.

### 2.4 Pedido, entrega e conferência
1. **Criar.** A partir da obrigação, o pedido leva cliente, mês e obrigação preenchidos. Pode ligar-se a várias obrigações do mesmo cliente. Se já existir um pedido aberto para a mesma obrigação e o mesmo tipo de documento, o sistema mostra-o e pede confirmação para criar outro.
2. **Impedimento.** O pedido nasce como "necessário para avançar" e abre o impedimento Documentos. Se for só informativo, a pessoa desmarca.
3. **Avisar.** Fica criado um aviso ao cliente em estado "Por enviar" (secção 2.8).
4. **Receber.** O cliente entrega pelo portal, com um ou vários ficheiros. A equipa pode registar o que chegou por outra via e indica o canal. Com um documento por conferir, o pedido passa a "Recebido, por validar" e entra na lista do executor.
5. **Conferir.** Para cada ficheiro: "Aceitar" ou "Pedir correção". A correção exige um motivo (ilegível, incompleto, outro período, outro documento, outro) e um texto que o cliente vê.
6. **Fechar ou devolver.** Com tudo aceite, a pessoa responde "Está completo?". Se sim, o pedido fica Validado. Se não, volta a Aberto com o texto do que falta.
7. **Libertar.** Quando todos os pedidos necessários estão validados, dispensados ou cancelados, o impedimento fecha sozinho. A obrigação volta a O meu trabalho com "Documentos validados: pode continuar". A etapa não muda e nada é concluído.

| Exceção | Regra |
|---|---|
| Entrega parcial | O pedido continua a aceitar ficheiros enquanto não estiver validado |
| Substituição | O novo ficheiro indica qual substitui. O antigo fica no histórico como "Substituído" e não é apagado |
| Mesmo ficheiro para dois pedidos | O sistema liga o ficheiro existente ao segundo pedido. Hoje recusa com erro |
| Documento útil a várias obrigações | Um pedido, várias obrigações ligadas |
| Dispensa | "Concluir sem anexo" com motivo obrigatório (G6) |
| Cancelamento | Motivo obrigatório |

**Classificação.** O nome do ficheiro passa a ser uma sugestão. Num pedido, cliente, tipo e mês vêm do próprio pedido. No arquivo geral, a prévia mostra cliente, tipo e período em campos que a pessoa confirma ou corrige. Depois de guardado, o documento pode ser reclassificado, com registo do antes e do depois. O nome original mantém-se.

### 2.5 Revisão
- Obrigatória por omissão para todas as obrigações legais. O gabinete pode dispensar tipos simples (G1).
- O revisor não pode ser quem executou. Se não houver outra pessoa disponível, o Administrador pode aprovar com o motivo "Sem segundo revisor", que fica marcado no histórico.
- Aprovar leva a Pronta para submissão. Devolver exige dizer o que corrigir.
- A obrigação devolvida volta ao executor, no topo de O meu trabalho, com o texto da devolução à vista.
- "Pronta para submissão" significa: revista, aprovada, sem impedimentos e por entregar na entidade.

### 2.6 Submissão e conclusão
| Conceito | Declarações | Pagamentos (IVA, retenções, Segurança Social, pagamentos por conta) |
|---|---|---|
| Submetida | Entregue no portal da entidade | Guia ou referência enviada ao cliente |
| Evidência para submeter | Data e referência da entrega; ficheiro recomendado | Data de envio e referência da guia |
| Concluída | Entidade aceitou a declaração | Pagamento confirmado, ou responsabilidade entregue ao cliente (G4) |
| Evidência para concluir | Data da confirmação e comprovativo | Data e forma da confirmação |

- A data da submissão é a real e não a do registo. Permite saber se foi dentro do prazo.
- **Submetida continua em O meu trabalho** até a aceitação ser confirmada. Hoje desaparece.
- **Rejeição ou erros:** "Registar rejeição", com motivo. A obrigação volta a Em execução num novo ciclo. A referência anterior fica no histórico e deixa de ser a atual. O prazo de correção é escrito pela pessoa, porque varia por declaração (F4).
- **Retificação depois de concluída:** reabre com o motivo "Declaração de substituição", noutro ciclo. Passa outra vez pela revisão.
- **Reabertura por engano do gabinete:** igual, com o motivo "Correção interna".

**Mínimo a preservar por ciclo:** quem executou, quem reviu e quando, devoluções e motivos, data e referência da submissão, resultado, comprovativo, rejeições e motivo da reabertura.

### 2.7 Tarefas e horas
- **Quando criar uma tarefa:** para trabalho sem obrigação, ou para uma parte entregue a outra pessoa. Uma obrigação normal não precisa de tarefa, exceto para registar tempo.
- **Tarefa ligada:** ao criar, escolhe-se "Necessária para avançar" (ligado por omissão). Só essas impedem o envio para revisão.
- **Responsável e prazo:** por omissão, os da obrigação, com o prazo interno. Um prazo posterior ao legal gera aviso.
- **Obrigação Não aplicável:** as tarefas abertas são mostradas e canceladas com o mesmo motivo. "Cancelada" aparece só na lista, sem coluna nova no quadro.
- **Obrigação reaberta:** as tarefas concluídas ficam concluídas. Se for preciso, cria-se outra.
- **Horas:** mantém-se a decisão de 15/12: o tempo de uma obrigação passa por uma tarefa ligada a ela. Ao iniciar o cronómetro na obrigação, o sistema reutiliza a tarefa ligada da própria pessoa; se não existir, propõe criá-la já preenchida, sem a marcar como necessária. O cliente e a obrigação vêm da tarefa. Os totais somam registos e não somam níveis, por isso não há duplicação.
- **Cronómetro:** ao concluir o que está a ser cronometrado, o sistema pergunta "Guardar 0 h 42 min?". As opções são guardar, continuar ou descartar. Nunca guarda sem resposta.
- **Recorrência e checklists:** não entram. A geração mensal já cobre o que se repete.

### 2.8 Comunicação
| Tipo | Significa | Quem vê |
|---|---|---|
| Nota interna | Informação para a equipa | Equipa |
| Contacto realizado | Conversa que já aconteceu | Equipa |
| Aviso ao cliente | Mensagem a enviar, com estado Por enviar ou Enviado | Equipa; o cliente recebe pelo canal |

**Eventos que criam aviso:** pedido criado, correção pedida, prazo do pedido a 3 dias, pedido fora do prazo, conta do portal criada. Mudanças internas da obrigação não geram avisos.

**Procedimento manual do MVP:**
1. O sistema prepara o texto com o que falta, o prazo e a ligação ao portal.
2. A pessoa copia ou abre no programa de e-mail, e envia.
3. Escolhe "Marcar como enviado", com canal e data. Só aí o registo diz "Enviado", com autor.
4. Avisos por enviar aparecem em O meu trabalho do autor do pedido.

O texto nunca leva credenciais, valores fiscais nem anexos. O envio automático fica para depois (T2).

### 2.9 Portal
| Situação do pedido | O que o cliente lê |
|---|---|
| Aberto | O que entregar e até quando |
| Recebido | "Recebemos. O gabinete está a conferir." |
| Aberto com correção | O ficheiro, o que corrigir e porquê |
| Validado | "Aceite. Não precisa de fazer mais nada." |
| Dispensado ou cancelado | "Já não é necessário." |

- Sessão termina após 30 minutos parada, como na equipa, e continua limitada a 8 horas.
- Reativar uma conta gera nova palavra-passe temporária.
- Cliente suspenso perde o acesso, salvo exceção escolhida ao suspender.
- O isolamento atual mantém-se: o cliente vem sempre da sessão.

### 2.10 Cofre ligado ao trabalho
1. Na obrigação, "Falta acesso" abre o impedimento Acesso. Escolhe-se a plataforma e o problema: em falta, incorreta ou expirada.
2. Indica-se quem resolve. O cofre mostra o acesso como "A atualizar".
3. Quem resolve obtém a credencial ou a delegação e guarda-a no cofre.
4. Ao guardar, o sistema pergunta "Resolve o problema assinalado?". Se sim, fecha o impedimento em todas as obrigações que dependem desse acesso.
5. Os executores veem "Acesso atualizado: pode continuar".

Permissões, palavra-passe antes de revelar, limites e auditoria ficam como estão. Os campos de motivo avisam para não escrever senhas. A palavra-passe não deve ser pedida por aviso escrito (G7).

### 2.11 Painel e O meu trabalho
Todas as contagens saem das mesmas regras, no servidor, sobre **todas as obrigações abertas**, sem limite de meses. Os nomes e cartões aprovados mantêm-se.

| Contagem | Regra | Onde aparece |
|---|---|---|
| Em atraso | Prazo legal antes de hoje, etapa antes de Submetida, prazo validado | Painel, O meu trabalho, Mapa |
| Bloqueadas | Com impedimento que não seja Documentos | Painel |
| Em revisão | Etapa Em revisão, mesmo em atraso | Painel; lista do revisor |
| Pedidos de documentos | Abertos mais recebidos por conferir | Painel |
| A aguardar resposta | Pedidos abertos | O meu trabalho |
| Prioridades | O que é meu agora: atrasos, vence hoje, devoluções, documentos por conferir, revisões, prontas para submissão | O meu trabalho |
| Por responsável | Pelo próximo responsável da secção 1 | Painel |
| Sem responsável | Deve ser sempre zero; se não for, é aviso | Avisos do Painel |
| Prazos por validar | Obrigações abertas com regra por validar | Aviso que já existe |

- Uma obrigação atrasada e em revisão conta nos dois. São perguntas diferentes e o total nunca é a soma dos cartões.
- O Painel deixa de olhar só para um mês. O Mapa continua mensal e o título diz qual o mês.
- Atualização: ao abrir o ecrã, depois de cada ação da própria pessoa e ao voltar ao separador.

## 3. Matriz de transições
"Editar", "Concluir", "Rever" e "Submeter" são permissões do cargo. "Rever" e "Submeter" são novas. O Administrador tem todas. A matriz do Administrativo depende de G2 e G3. Todas as ações verificam a versão do registo e ficam no histórico com autor e data.

### 3.1 Obrigações
| Estado atual | Ação | Quem pode | Pré-condição | Estado seguinte | Efeitos relacionados |
|---|---|---|---|---|---|
| (não existe) | Gerar | Sistema | Cliente ativo, regra aplicável no mês, mês igual ou posterior ao primeiro a tratar | Pendente | Atribui executor e revisor |
| Pendente | Iniciar | Editar | Nenhuma | Em execução | Nenhum |
| Pendente, Em execução, Em revisão, Pronta | Registar impedimento | Editar | Tipo, motivo e quem resolve | Mesma etapa | Entra na lista de quem resolve; mostra Bloqueada ou A aguardar documentação |
| Com impedimento | Resolver impedimento | Quem resolve, Editar | Nota do que foi feito | Mesma etapa | Avisa o executor |
| Em execução | Enviar para revisão | Executor | Sem impedimentos nem tarefas necessárias abertas | Em revisão | Entra na lista do revisor |
| Em execução | Marcar pronta | Executor | Tipo dispensado de revisão (G1); sem impedimentos nem tarefas necessárias abertas | Pronta para submissão | Histórico regista "sem revisão" |
| Em revisão | Aprovar | Rever, diferente do executor | Sem impedimentos | Pronta para submissão | Volta ao executor |
| Em revisão | Devolver | Rever | O que corrigir | Em execução | Topo da lista do executor, com o texto |
| Em revisão | Retirar da revisão | Executor | Motivo | Em execução | Sai da lista do revisor |
| Pronta para submissão | Corrigir antes de submeter | Executor, Rever | Motivo | Em execução | Nova revisão obrigatória |
| Pronta para submissão | Registar submissão | Submeter | Data e referência; sem impedimentos | Submetida | Portal mostra Entregue |
| Submetida | Confirmar aceitação | Concluir | Data e comprovativo, ou referência da confirmação | Concluída | Sai das listas; portal mostra Concluída; propõe tratar tarefas não obrigatórias |
| Submetida | Registar rejeição | Concluir | Motivo; prazo de correção se existir | Em execução (novo ciclo) | Referência passa ao histórico; atraso volta a contar |
| Concluída | Reabrir | Rever | Motivo: substituição ou correção interna | Em execução (novo ciclo) | Evidências preservadas; tarefas não reabrem |
| Pendente, Em execução, Em revisão, Pronta | Marcar Não aplicável | Concluir | Motivo | Não aplicável | Cancela tarefas e pedidos exclusivos, após confirmação |
| Pendente sem trabalho | Deixar de se aplicar | Sistema | Alteração de enquadramento confirmada | Não aplicável | Motivo automático |
| Não aplicável | Repor | Concluir | Motivo | Pendente | Volta ao executor |
| Qualquer aberta | Transferir | Editar | Pessoa ativa com permissão | Mesma etapa | Histórico da transferência |
| Última alteração própria | Anular | Autor | Nenhuma alteração posterior | Anterior | Já existe hoje |

"Cancelar" uma obrigação é marcá-la Não aplicável com motivo. Não se cria outro estado. Na ação em lote, itens inválidos são identificados e os válidos avançam; submeter, concluir e aprovar em lote pedem dados por item.

### 3.2 Clientes
| Estado atual | Ação | Quem pode | Pré-condição | Estado seguinte | Efeitos relacionados |
|---|---|---|---|---|---|
| (não existe) | Criar | Criar clientes | Dados mínimos; NIF único | Em onboarding ou Ativo | Gera a partir do primeiro mês a tratar |
| Em onboarding | Ativar | Editar clientes | Enquadramento confirmado | Ativo | Gera o que faltava |
| Ativo | Alterar enquadramento | Editar clientes | Mês de início; prévia confirmada | Ativo | Tabela da secção 2.1 |
| Ativo | Mudar responsável | Editar clientes | Pessoa ativa | Ativo | Transfere o trabalho escolhido |
| Ativo, Em onboarding | Suspender | Editar clientes | Motivo, último mês, decisão sobre o trabalho aberto | Suspenso | Para a geração; fecha o portal |
| Suspenso | Reativar | Editar clientes | Mês de retoma | Ativo | Gera desde esse mês |

### 3.3 Pedidos de documentos
| Estado atual | Ação | Quem pode | Pré-condição | Estado seguinte | Efeitos relacionados |
|---|---|---|---|---|---|
| (não existe) | Criar | Criar pedidos | Cliente, tipo, prazo; aviso de duplicado | Aberto | Impedimento Documentos; aviso por enviar |
| Aberto, Recebido | Entregar ficheiro | Cliente no portal; equipa | Formato e tamanho aceites | Recebido | Entra na conferência do executor |
| Recebido | Pedir correção ou o que falta | Editar pedidos | Motivo visível ao cliente | Aberto | Aviso por enviar; impedimento mantém-se |
| Recebido | Validar | Editar pedidos | Todos os ficheiros conferidos, pelo menos um aceite, confirmação de completo | Validado | Fecha o impedimento se for o último |
| Aberto, Recebido | Concluir sem anexo | Editar pedidos | Sem documentos; motivo | Validado (sem anexo) | Igual a Validar |
| Aberto, Recebido | Cancelar | Editar pedidos | Motivo | Cancelado | Igual a Validar; portal mostra que já não é necessário |
| Validado | Reabrir | Editar pedidos | Motivo | Aberto | Reabre o impedimento só se a obrigação não estiver Submetida nem Concluída; caso contrário avisa o executor |

### 3.4 Documentos
| Estado atual | Ação | Quem pode | Pré-condição | Estado seguinte | Efeitos relacionados |
|---|---|---|---|---|---|
| (não existe) | Carregar no arquivo | Carregar documentos | Cliente, tipo e período confirmados | Aceite | Auditoria |
| (não existe) | Entregar num pedido | Cliente, equipa | Pedido Aberto ou Recebido | Por conferir | Pedido passa a Recebido |
| Por conferir | Aceitar | Editar pedidos | Nenhuma | Aceite | Nenhum |
| Por conferir | Pedir correção | Editar pedidos | Motivo e texto | A corrigir | Cliente vê o texto |
| A corrigir | Substituir | Cliente, equipa | Novo ficheiro | Substituído; o novo fica Por conferir | Os dois ficam no histórico |
| Qualquer | Corrigir classificação | Carregar documentos | Documento visível | Igual | Antes e depois na auditoria |

### 3.5 Tarefas e cronómetro
| Estado atual | Ação | Quem pode | Pré-condição | Estado seguinte | Efeitos relacionados |
|---|---|---|---|---|---|
| (não existe) | Criar | Criar tarefas | Título, responsável ativo, prazo | A fazer | Se necessária, impede o envio para revisão |
| A fazer | Iniciar | Responsável, autor, Editar todas | Nenhuma | Em curso | Nenhum |
| A fazer, Em curso | Concluir | Responsável, autor, Editar todas | Nenhuma | Concluída | Pergunta pelo cronómetro; avisa o executor se era a última necessária |
| A fazer, Em curso | Cancelar | Responsável, autor, Editar todas | Motivo | Cancelada | Deixa de impedir |
| Concluída | Reabrir | Responsável, autor, Editar todas | Motivo se a obrigação já foi submetida | A fazer | Não muda a obrigação |
| Cronómetro a contar | Guardar | O próprio | Entre 1 minuto e 12 horas | Fechado | Um registo de horas |

### 3.6 Comunicação
| Estado atual | Ação | Quem pode | Pré-condição | Estado seguinte | Efeitos relacionados |
|---|---|---|---|---|---|
| (não existe) | Registar nota ou contacto | Registar contactos | Assunto | Registado | Nunca diz "enviado" |
| (não existe) | Preparar aviso | Sistema | Evento da secção 2.8 | Por enviar | Entra na lista do autor do pedido |
| Por enviar | Marcar como enviado | Registar contactos | Canal e data | Enviado | Histórico do pedido |
| Por enviar | Dispensar | Registar contactos | Motivo | Dispensado | Sai da lista |
| Solicitação aberta | Resolver | Mudar contactos | Nenhuma | Resolvido | Já existe hoje |

### 3.7 Contas do portal e da equipa
| Estado atual | Ação | Quem pode | Pré-condição | Estado seguinte | Efeitos relacionados |
|---|---|---|---|---|---|
| (não existe) | Criar conta do portal | Criar contas do portal | Cliente não suspenso; e-mail livre | Ativa, palavra-passe por mudar | Aviso por enviar, sem a palavra-passe |
| Ativa | Desativar conta do portal | Editar contas do portal | Nenhuma | Desativada | Termina sessões |
| Desativada | Reativar conta do portal | Editar contas do portal | Cliente não suspenso | Ativa, palavra-passe por mudar | Nova palavra-passe temporária |
| Sessão do portal | Expirar | Sistema | 30 minutos parada ou 8 horas | Terminada | Pede nova entrada |
| Conta da equipa ativa | Desativar | Administrador | Destino do trabalho aberto e dos clientes | Desativada | Transfere e termina sessões |

### 3.8 Cofre
| Estado atual | Ação | Quem pode | Pré-condição | Estado seguinte | Efeitos relacionados |
|---|---|---|---|---|---|
| (não existe) | Assinalar acesso em falta | Editar obrigações | Plataforma e quem resolve | Sem acesso, a atualizar | Impedimento Acesso |
| Ativo | Assinalar problema | Editar obrigações | Incorreta ou expirada; quem resolve | Ativo, a atualizar | Impedimento Acesso |
| A atualizar | Guardar credencial | Editar acessos | Confirmar que resolve | Ativo | Fecha impedimentos dependentes |
| Ativo | Passar a validade | Sistema | Data de validade ultrapassada | Ativo, a atualizar | Pendência do titular; não bloqueia obrigações sozinho |
| Ativo | Revogar | Editar acessos | Mostra obrigações abertas que o usam | Revogado | A credencial deixa de se ver (já existe) |
