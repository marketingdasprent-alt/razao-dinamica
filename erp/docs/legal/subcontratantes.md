Estado: Proposto (minuta para aprovação do responsável)

# Subcontratantes e transferências

Minuta de trabalho. Nada neste texto constitui parecer jurídico. Nada aqui foi confirmado junto da Cloudflare: o que depende do contrato ou da documentação do fornecedor está marcado "a confirmar".

## 1. Cloudflare, Inc.
| Tema | Situação |
|---|---|
| Função | Alojamento do código (Workers), da base de dados (D1) e dos ficheiros do backoffice [Facto verificado: `erp/wrangler.jsonc`]. Previsto: Cloudflare Access para segundo fator [Facto verificado: `docs/PRODUCAO.md`] |
| Dados tratados | Todos os do registo de atividades, incluindo credenciais cifradas. Metadados de rede (por exemplo, endereço IP de quem acede) passam pela rede do fornecedor |
| Papel | Subcontratante do gabinete (art. 28.º). Se o fornecedor tratar certos dados para fins próprios (por exemplo, métricas de rede), a qualificação nesse caso é a confirmar |
| Acordo de tratamento de dados (DPA) | A confirmar: aceitar o DPA publicado pelo fornecedor na conta do gabinete e guardar cópia datada [A PREENCHER PELO GABINETE: data de aceitação e versão] |
| Região dos dados | A confirmar. A D1 pode ser criada com indicação de localização ou jurisdição; verificar se a base `rd-erp` foi criada com jurisdição UE e registar o valor. Os Workers executam em vários pontos da rede, por isso nem tudo fica numa região [A PREENCHER PELO GABINETE: resultado] |
| Transferências para fora da UE | Fornecedor sediado nos Estados Unidos. Fundamento possível: cláusulas contratuais-tipo e/ou certificação no quadro UE-EUA de privacidade de dados. A confirmar no DPA e na lista pública de certificados [A PREENCHER PELO GABINETE] |
| Subcontratantes ulteriores | A confirmar na lista publicada pelo fornecedor e no mecanismo de aviso de alterações |
| Registos (logs) | Observability não está ativada em `wrangler.jsonc`. Confirmar o que a Cloudflare retém por defeito e por quanto tempo |
| Cifra | Credenciais cifradas pela aplicação antes de chegarem à base. A chave está no segredo `CHAVE_COFRE` do Worker; quem administrar a conta Cloudflare pode, em princípio, gerir segredos. Restringir administradores e registar [A PREENCHER PELO GABINETE] |
| Auditoria e devolução | Confirmar direitos de auditoria, eliminação e devolução de dados no fim do contrato |
| Conta | A conta Cloudflare usada deve ser do gabinete e não pessoal [Facto: decisão D1 do plano de lançamento]. Titular da conta: [A PREENCHER PELO GABINETE] |

## 2. Outros possíveis destinatários
Fornecedor de email (se for usado para alertas ou Access): [A PREENCHER PELO GABINETE]. Software de faturação: fora do âmbito deste ERP.

## 3. Lista de verificação para o responsável
1. Aceitar e arquivar o DPA da Cloudflare.
2. Confirmar jurisdição e localização da base D1.
3. Confirmar o mecanismo de transferência para os EUA.
4. Limitar quem tem acesso de administrador à conta e aos segredos.
5. Informar os clientes, se o contrato exigir autorização para subcontratantes ulteriores (art. 28.º, n.º 2).
6. Rever esta página sempre que se mude de fornecedor.

## Pontos que só o jurista pode fechar
1. Texto e suficiência do DPA e do mecanismo de transferência.
2. Qualificação da Cloudflare quando trata dados para fins próprios.
3. Necessidade de autorização do cliente para subcontratantes ulteriores nos contratos existentes.
4. Avaliação do risco de acesso por autoridades de países terceiros.
