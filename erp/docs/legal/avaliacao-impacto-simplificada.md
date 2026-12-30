Estado: Proposto (minuta para aprovação do responsável)

# Avaliação de impacto simplificada: cofre de credenciais e ERP

Minuta de trabalho. Nada neste texto constitui parecer jurídico. Inspirada no art. 35.º do RGPD. A necessidade formal de AIPD é decisão do jurista; o gabinete faz esta avaliação por responsabilidade proativa.

## 1. Descrição do tratamento
O ERP interno guarda dados da equipa e de clientes (ver `registo-atividades-tratamento.md`) e, agora, credenciais de clientes para portais (Autoridade Tributária, Segurança Social, ViaCTT e outros). As credenciais ficam cifradas (AES-GCM) numa base D1 da Cloudflare; a chave fica num segredo do Worker. A equipa tem dois perfis: Administrador (SG) e Administrativo (AF), cerca de cinco pessoas mais o dono do gabinete. Todos os Administrativos veem todos os clientes e podem consultar credenciais; guardar ou substituir credenciais cabe ao Administrador [A PREENCHER PELO GABINETE: confirmar se também ao Administrativo]. Não há separação por carteira. Cada leitura exige justificação de 10 a 300 caracteres e fica no registo de auditoria.

## 2. Necessidade e proporcionalidade
- Finalidade: cumprir prazos fiscais em nome do cliente. Alternativas: delegações e nomeações (por exemplo, nomeação de contabilista certificado, representação na Segurança Social, subutilizadores) que dispensam guardar a senha do cliente. O ERP já regista esses tipos de acesso.
- Proporcionalidade: guardar senhas só quando não existir delegação adequada. [A PREENCHER PELO GABINETE: critério e lista de clientes sem alternativa.]
- Minimização: só utilizador, senha e código; sem documentos.

## 3. Riscos para os titulares
Gravidade: elevada. Uma fuga permite agir em nome do cliente perante o Estado (alterar IBAN, pedir reembolsos, submeter declarações).

| # | Risco | Prob. | Impacto | Medidas atuais | Risco residual |
|---|---|---|---|---|---|
| 1 | Conta de colaborador comprometida (phishing, senha reutilizada) permite revelar credenciais | Média | Alto | Justificação e auditoria; bloqueio após 5 falhas; palavra-passe com 12 ou mais caracteres | Alto enquanto não houver segundo fator |
| 2 | Abuso por colaborador com acesso legítimo | Média | Alto | Auditoria com justificação; equipa pequena, todos identificados | Médio; sem separação por carteira, cada Administrativo alcança todos os clientes |
| 3 | Fuga da chave de cifra ou da base | Baixa | Muito alto | Chave fora da base; cifra autenticada ligada ao identificador do acesso | Médio; quem administra a conta Cloudflare pode gerir os segredos do Worker [confirmar] |
| 4 | Ex-colaborador mantém acesso | Média | Alto | Desativar conta no mesmo dia; revogação | Médio; exige procedimento (ver `termos-uso-internos.md`) |
| 5 | Credencial revelada fica no ecrã, na área de transferência ou em notas | Média | Alto | Regras de uso; revelação não deve ser guardada | Médio; depende do cumprimento |
| 6 | Sessão roubada ou computador partilhado | Baixa | Alto | Cookie HttpOnly, SameSite estrito, 8 horas | Médio |
| 7 | Justificação escrita com dados pessoais ou com a própria senha | Média | Médio | Regra de uso; justificação visível ao SG | Médio |
| 8 | Perda da chave ou da base (indisponibilidade) | Baixa | Médio | Backup e restauro (a confirmar em `docs/PRODUCAO.md`) | Médio; sem a chave os segredos ficam ilegíveis |
| 9 | Transferência de dados para fora da UE sem garantias | Baixa | Médio | Ver `subcontratantes.md` | A confirmar |

## 4. Risco aceite: lançamento sem segundo fator (MFA)
[Facto] O proprietário decidiu lançar o ERP sem segundo fator de autenticação por agora. [Facto] O desenho de segurança de referência do projeto prevê segundo fator obrigatório para o cofre. Esta lacuna está aberta e fica registada aqui.
- Consequência: o risco 1 mantém-se alto. Uma palavra-passe obtida por terceiro basta para ver credenciais de clientes a que a conta tem acesso, ou seja, de todos os clientes.
- Estado: risco aceite pelo proprietário [A PREENCHER PELO GABINETE: nome, data e forma do registo da aceitação].
- Medida pendente: ativar segundo fator à frente de todo o endereço (Cloudflare Access com código por email) ou autenticação forte na própria aplicação. [A PREENCHER PELO GABINETE: data-limite.]
- Medidas compensatórias até lá: palavras-passe longas e únicas; não importar senhas de clientes de risco elevado (por exemplo, bancos); revisão semanal da auditoria de revelações pelo SG; desativação imediata de contas sem uso; informar os clientes com verdade (ver `politica-privacidade-clientes.md`).
- Gatilho de revisão: qualquer incidente, ou o fim do prazo acima, o que ocorrer primeiro.

## 5. Medidas adicionais propostas
Segundo fator; alerta ao SG por revelação fora de horas ou em volume anormal; rotação periódica das credenciais com os clientes; plano de rotação da chave de cifra; teste de restauro; formação da equipa (ver `termos-uso-internos.md`).

## 6. Conclusão provisória
Com segundo fator e as medidas acima, o risco residual parece aceitável para o gabinete. Sem segundo fator, o risco residual do cofre é alto e só deve avançar com aceitação expressa do responsável e limite temporal fixado. Consulta prévia à CNPD (art. 36.º) só se o jurista concluir que o risco residual permanece elevado.

## Pontos que só o jurista pode fechar
1. Se a AIPD é obrigatória, sobretudo face à lista da CNPD, e se esta versão simplificada basta.
2. Se guardar senhas de portais do Estado é compatível com os termos desses portais e com as regras profissionais aplicáveis.
3. Se o risco residual sem segundo fator exige consulta prévia à CNPD ou impede a importação das senhas.
4. Valor jurídico da aceitação de risco e o dever de informar os clientes.
5. Parecer do Encarregado de Proteção de Dados, se existir.
