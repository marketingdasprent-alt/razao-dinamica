Estado: Proposto (minuta para aprovação do responsável)

# Procedimento de incidentes de segurança e violações de dados

Minuta de trabalho. Nada neste texto constitui parecer jurídico.

## 1. O que conta
Qualquer evento que leve a destruição, perda, alteração, divulgação ou acesso não autorizado a dados pessoais (violação de dados). Exemplos neste ERP: credencial de cliente revelada a quem não devia; conta de colaborador comprometida; chave `CHAVE_COFRE` exposta; portátil perdido com sessão aberta; apagamento indevido; exportação enviada ao destinatário errado.

## 2. Prazos
- Notificar a CNPD até 72 horas depois de o responsável ter conhecimento, salvo quando for improvável que a violação resulte em risco para os titulares (art. 33.º, n.º 1).
- Se o risco for elevado, comunicar também aos titulares sem demora injustificada (art. 34.º).
- Quando o gabinete atuar como subcontratante de um cliente, avisar o cliente sem demora injustificada (art. 33.º, n.º 2). [A PREENCHER PELO GABINETE: prazo interno, por exemplo 24 horas, a fixar nos contratos.]
- Documentar todas as violações, incluindo as não notificadas (art. 33.º, n.º 5).
- Tratar sempre como risco elevado qualquer fuga de credenciais de clientes.

## 3. Quem faz o quê
| Papel | Quem | Tarefa |
|---|---|---|
| Quem deteta | Qualquer pessoa da equipa | Avisar de imediato o responsável de incidentes; não esconder nem corrigir sozinho |
| Responsável de incidentes | [A PREENCHER PELO GABINETE: nome e substituto, com telefone] | Abrir o registo, coordenar, decidir a contenção |
| Decisão de notificar | SG [A PREENCHER PELO GABINETE: confirmar] | Notificar a CNPD, avisar clientes |
| Apoio técnico | Quem administra a conta Cloudflare e a D1 | Conter e recolher evidências |
| Encarregado de proteção de dados | [A PREENCHER PELO GABINETE, se existir] | Aconselhar |

## 4. Como se deteta
- Registo de ações do ERP: revelações fora do habitual, falhas de login e bloqueios repetidos, utilizadores criados, alterações de acessos. Revisão regular pelo SG (proposta: semanal enquanto não houver segundo fator).
- Alertas e registos da Cloudflare, se ativados [A PREENCHER PELO GABINETE: confirmar o que está ativo].
- Aviso de colaboradores ou de clientes (por exemplo, alerta da Autoridade Tributária sobre uma alteração que ninguém pediu).

## 5. Resposta
1. Conter: terminar sessões, desativar a conta suspeita, mudar a palavra-passe, rodar `CHAVE_COFRE` se houver dúvida sobre a chave.
2. Registar: hora de conhecimento, o que aconteceu, dados e titulares afetados, quantos.
3. Avaliar o risco para os titulares (usar a tabela da avaliação de impacto).
4. Decidir sobre a notificação à CNPD e a comunicação aos titulares dentro das 72 horas.
5. Credenciais afetadas: pedir aos clientes que mudem as senhas nos portais e verificar nos portais se houve alterações indevidas.
6. Corrigir a causa e atualizar as medidas e os documentos.
7. Fechar o registo com as lições aprendidas.

## 6. Modelo de registo interno
- Data e hora de deteção e de conhecimento:
- Quem detetou e como:
- Descrição do incidente:
- Sistemas, tabelas e clientes afetados (número):
- Categorias de dados:
- Consequências prováveis:
- Medidas tomadas e previstas:
- Notificação à CNPD: sim ou não, data e hora, motivo:
- Comunicação a titulares ou clientes: sim ou não, data, motivo:

## 7. Modelo de comunicação a clientes (rascunho)
Assunto: Informação sobre incidente de segurança que pode afetar os seus dados

Caro cliente, no dia [data] detetámos [descrição curta e factual]. Os dados envolvidos podem incluir [categorias]. Já tomámos as seguintes medidas: [medidas]. Recomendamos que [ações, por exemplo alterar as senhas de acesso aos portais X e Y e verificar alterações recentes]. Pode contactar-nos em [A PREENCHER PELO GABINETE: contacto] para qualquer esclarecimento. Manteremos o cliente informado.

A notificação à CNPD faz-se pelo canal que a própria CNPD indicar em cada momento [A PREENCHER PELO GABINETE: confirmar o meio e guardar o comprovativo].

## Pontos que só o jurista pode fechar
1. Critérios para considerar improvável o risco e dispensar a notificação.
2. Prazo contratual de aviso aos clientes e conteúdo mínimo da comunicação.
3. Dever de comunicar a outras entidades (por exemplo, Autoridade Tributária ou seguradora).
4. Quem decide e responde juridicamente, e o papel do Encarregado, se existir.
