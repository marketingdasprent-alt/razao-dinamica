Estado: Proposto
# RD-FLUXOS-01: fechar o ciclo operacional do gabinete
Resumo em 5 linhas (2026-12-16):
1. A base técnica é sólida, mas o ciclo parte-se entre módulos. Foram confirmadas 25 lacunas.
2. Duas são urgentes: o pedido de documentos feito no Mapa é falso, e clientes novos nascem com atrasos que não existem.
3. A proposta separa a etapa do trabalho do que o impede, dá sempre um dono à próxima ação e nunca mexe no que já foi entregue.
4. São 20 itens em cinco fases, mais um para depois do MVP. O visual aprovado não muda.
5. A fase 0 está feita em local (2026-12-16), sem commit nem publicação. As fases 1 a 4 esperam pelas decisões abaixo.

## Entregáveis
| Pedido | Onde está |
|---|---|
| 1. Diagnóstico | [01, secções 2 e 3](01_DIAGNOSTICO_E_REFERENCIAS.md) |
| 2. Referências | [01, secções 4 e 5](01_DIAGNOSTICO_E_REFERENCIAS.md) |
| 3. Fluxo operacional fechado | [02, secções 1 e 2](02_FLUXO_E_TRANSICOES.md) |
| 4. Matriz de transições | [02, secção 3](02_FLUXO_E_TRANSICOES.md) |
| 5. Decisões pendentes | Neste ficheiro |
| 6. Backlog | [03, secções 1 e 2](03_BACKLOG_E_CENARIOS.md) |
| 7. Cenários | [03, secção 3](03_BACKLOG_E_CENARIOS.md) |

## Decisões pendentes
Cada uma tem um padrão simples. A coluna "Trava" diz que item espera por ela; G8 já foi decidida.

### Do gabinete (Luiz)
| N.º | Pergunta | Padrão proposto | Trava |
|---|---|---|---|
| G1 | Que obrigações dispensam revisão? | Nenhuma no arranque. Dispensar por tipo mais tarde | B14 |
| G2 | Quem pode rever? | Administrador. O Administrativo só por cargo próprio | B14 |
| G3 | Quem regista a submissão? | O executor, depois de aprovada | B14, B15 |
| G4 | Quando se conclui um pagamento? | Quando o pagamento é confirmado. Se o cliente paga e não confirma, conclui-se com "Guia entregue ao cliente" | B15 |
| G5 | O cliente suspenso mantém o portal? | Não, salvo exceção ao suspender | B08 |
| G6 | "Concluir sem anexo" passa a exigir motivo? | Sim. Altera a decisão D4 de 15/12, onde a nota é opcional | B10 |
| G7 | Como recebe o gabinete uma senha nova do cliente? | Por telefone ou presencialmente, e só para o cofre. Preferir nomeação ou autorização oficial | B17 |
| G8 | Qual o primeiro mês a tratar dos clientes atuais? | **Decidido em 2026-12-16:** mês único para toda a carteira, com exceções por cliente. Falta confirmar qual; está novembro de 2026 | Produção |
| G9 | Como se conta o prazo interno? | Três dias úteis antes do prazo legal. Hoje são três dias de calendário | B18 |

### Validações fiscais (contabilista certificado)
| N.º | O que confirmar | Padrão até lá |
|---|---|---|
| F1 | As regras em uso, uma a uma. A validação da homologação é só de teste. A documentação indica uma validadora administrativa, mas a decisão D07 (`DECISIONS.md`) exige um contabilista certificado | Mostrar "Prazo por validar" e contar à parte. Não ir para produção sem isto |
| F2 | Mês de efeito de cada mudança: regime de IVA, trabalhadores, selo, intracomunitárias, não residentes | A pessoa indica o mês; o sistema não sugere a lei |
| F3 | Se as condições são suficientes. Exemplos: retenções só com trabalhadores, pagamentos por conta para todas as coletivas, comunicação de faturas em isentos | Manter como está, marcado por validar |
| F4 | Prazo para corrigir uma rejeição, por declaração | Data escrita pela pessoa |
| F5 | Datas do Modelo 22, Modelo 3 e RCBE, e que obrigações faltam no catálogo | Não gerar; avisar que não são controladas pelo ERP |
| F6 | Dúvidas já assinaladas no ERP: IES, pagamentos por conta, Modelo 30 e pagamento do IVA em agosto | Por validar |

### Técnicas
| N.º | Decisão | Padrão proposto |
|---|---|---|
| T1 | Como correr a geração diária | Agendamento do próprio Cloudflare Workers, sem serviço novo. Confirmar limites do plano antes de B05 |
| T2 | Envio de e-mail | Manual no MVP. Há preparação de Brevo no CRM, mas o documento diz que a autenticação do domínio não estava concluída. Estado atual por verificar |
| T3 | Migrar "A aguardar documentação" e "Bloqueada" | Passam a impedimento. A etapa vem do histórico; sem histórico, fica Pendente |
| T4 | Ordem com a RD-UX-09 | Fechar e gravar primeiro a RD-UX-09, que está sem commit e mexe em `backoffice/app.js` |
| T5 | Publicação | Cada fase em homologação e validada antes da seguinte. Produção só com as fases 0 a 4 e F1 |

## O que não entra
Leads, Contratos, Honorários, Rentabilidade, Equipa, Relatórios, Integrações e Fecho mensal. Também ficam fora: recorrência de tarefas, checklists, itens dentro do pedido, recolha automática de comprovativos, SMS e editor de automatismos.

## O que não foi verificado
- Homologação publicada, produção e telemóvel.
- TaxDome na fonte: o site recusou a leitura automática.
- Nomes dos estados do IVA no Portal das Finanças e o prazo para corrigir erros nessa declaração.
- Os percursos novos: são proposta e ainda não existem.
