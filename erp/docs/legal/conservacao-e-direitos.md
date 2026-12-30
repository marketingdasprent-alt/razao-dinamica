Estado: Proposto (minuta para aprovação do responsável)

# Conservação de dados e exercício de direitos

Minuta de trabalho. Nada neste texto constitui parecer jurídico. Os prazos abaixo são propostas ainda por validar. Hoje o ERP não apaga nada automaticamente.

## 1. Prazos de conservação propostos
| Dados | Prazo proposto | Ação no fim |
|---|---|---|
| Conta de utilizador da equipa | Relação de trabalho; desativar no dia da saída; eliminar após [A PREENCHER PELO GABINETE] | Desativar, depois eliminar (manter o identificador para a auditoria) |
| Sessões | 8 horas de validade; limpar as expiradas | Eliminar |
| Registo de ações | 2 anos | Eliminar |
| Revelações de credenciais (no registo) | Relação com o cliente mais 2 anos | Eliminar |
| Clientes, obrigações e histórico | Relação mais o prazo legal de conservação contabilística e fiscal [A PREENCHER PELO GABINETE: prazo validado pelo jurista] | Eliminação registada, ou devolução ao cliente |
| Tarefas e horas | [A PREENCHER PELO GABINETE: validar com a legislação laboral] | Eliminar ou anonimizar |
| Metadados de acessos | Até revogação ou fim da relação | Eliminar |
| Credenciais cifradas | Até revogação ou fim da relação; sem arquivo | Eliminar de imediato e pedir ao cliente que mude as senhas |
| Cópias de segurança | [A PREENCHER PELO GABINETE: ciclo definido em `docs/PRODUCAO.md`] | Expiram pelo ciclo |

Procedimento manual até existir automatismo: o SG revê estes prazos pelo menos uma vez por ano, e regista o que eliminou e quando.

## 2. Procedimento para pedidos de titulares
Prazo de resposta: um mês a contar da receção, prorrogável nos termos do art. 12.º, n.º 3. [A PREENCHER PELO GABINETE: canal de receção e responsável pelo tratamento dos pedidos.]

1. Receber o pedido e registar data, titular e direito invocado.
2. Verificar a identidade (por canal já conhecido; não pedir mais dados do que o necessário).
3. Se o tratamento for feito por conta de um cliente, reencaminhar ao cliente e apoiar (art. 28.º, n.º 3, al. e)).
4. Executar:
   - Acesso: extrair da base os dados do titular (equipa: utilizadores, sessões, auditoria, horas, tarefas; cliente: clientes, obrigações, acessos). Nunca incluir o valor das credenciais cifradas; indicar apenas que existem e para que plataformas.
   - Retificação: corrigir nos ecrãs do ERP; a alteração fica no registo de ações.
   - Apagamento: eliminar, exceto quando exista obrigação legal de conservar (art. 17.º, n.º 3, al. b)). Credenciais: eliminar sempre que o cliente o peça.
   - Limitação e oposição: marcar o cliente como suspenso e não tratar para além da conservação, até decisão.
   - Portabilidade: exportação em formato estruturado (CSV ou JSON) dos dados fornecidos pelo titular, se o tratamento assentar em contrato ou consentimento.
5. Responder por escrito, com o que foi feito ou o fundamento da recusa e a indicação do direito de queixa à CNPD.
6. Registar a resposta e o prazo cumprido.

Apagar uma linha na base é manual e por script supervisionado por quem tiver acesso à D1 [A PREENCHER PELO GABINETE: quem]. Testar primeiro numa cópia.

## Pontos que só o jurista pode fechar
1. Prazos finais de conservação, em especial fiscais e contabilísticos, e a sua contagem.
2. Prazos para dados da equipa, horas e registo de ações.
3. Tratamento das cópias de trabalho após o fim do contrato com o cliente.
4. Quando o apagamento pode ser recusado e quando a portabilidade se aplica.
5. Formulário e meio de receção dos pedidos.
