Estado: Proposto (minuta para aprovação do responsável)

# Registo das atividades de tratamento (art. 30.º RGPD)

Minuta de trabalho. Nada neste texto constitui parecer jurídico. Cobre apenas o que o ERP guarda hoje (migrations 0001 a 0006). Responsável: [A PREENCHER PELO GABINETE: denominação, NIPC, morada, contacto]. Encarregado: [A PREENCHER PELO GABINETE]. Última revisão: [A PREENCHER PELO GABINETE: data].

Comuns a todos os tratamentos: destinatário Cloudflare, Inc. (subcontratante de alojamento); transferências para fora da UE conforme `subcontratantes.md` [por confirmar]; medidas gerais no fim deste documento.

## R1. Contas e autenticação da equipa
| Campo | Conteúdo |
|---|---|
| Finalidade | Identificar utilizadores e aplicar permissões |
| Base legal [proposta] | Contrato (art. 6.º, n.º 1, al. b)); segurança (al. f)) |
| Titulares | Equipa |
| Categorias de dados | Nome, email, perfil, resumo da palavra-passe, tentativas e bloqueio, último acesso, sessões (início, fim, agente de utilizador) |
| Destinatários | Administrador (SG); Cloudflare |
| Prazo proposto | Conta enquanto durar a relação; desativar no fim; eliminar conforme `conservacao-e-direitos.md` |
| Tabelas | `utilizadores`, `sessoes` |

## R2. Registo de ações (auditoria)
| Campo | Conteúdo |
|---|---|
| Finalidade | Segurança, prova, deteção de abusos, incluindo revelações de credenciais |
| Base legal [proposta] | Interesse legítimo (art. 6.º, n.º 1, al. f)); art. 32.º |
| Titulares | Equipa; indiretamente clientes (identificador do cliente e plataforma no detalhe) |
| Categorias de dados | Quem, quando, ação, entidade, justificação escrita pelo utilizador (até 300 caracteres) |
| Destinatários | Administrador (SG); Cloudflare |
| Prazo proposto | 2 anos; revelações de credenciais: relação mais 2 anos |
| Tabela | `auditoria` (só inserções por convenção, sem apagamento automático) |

## R3. Carteira de clientes
| Campo | Conteúdo |
|---|---|
| Finalidade | Prestação de serviços contabilísticos e fiscais; gestão da carteira |
| Base legal [proposta] | Contrato (al. b)); obrigações legais (al. c)) |
| Titulares | Clientes (empresas e pessoas singulares), contactos |
| Categorias de dados | Nome ou firma, NIF, tipo, estado, regime, CAE, enquadramento, serviços, nº de trabalhadores, email, telefone, honorário, contabilista e técnico responsáveis |
| Destinatários | Administrador e Administrativos (todos veem todos os clientes); honorários só para o perfil autorizado [confirmar]; Cloudflare |
| Prazo proposto | Relação mais prazo legal de conservação [por validar] |
| Tabela | `clientes` |

## R4. Obrigações fiscais e histórico
| Campo | Conteúdo |
|---|---|
| Finalidade | Controlo de prazos, estados, evidências e comentários de entrega |
| Base legal [proposta] | Contrato; obrigações legais do cliente e do gabinete |
| Titulares | Clientes; equipa (autoria dos eventos) |
| Categorias de dados | Obrigação, período, estado, prazo, responsável, evidência, notas, histórico de alterações |
| Destinatários | Administrador e Administrativos; Cloudflare |
| Prazo proposto | Como R3 |
| Tabelas | `obrigacoes`, `obrigacoes_eventos` |

## R5. Tarefas e registo de horas
| Campo | Conteúdo |
|---|---|
| Finalidade | Organização do trabalho e tempo por cliente |
| Base legal [proposta] | Contrato; interesse legítimo (al. f)) [por validar: legislação laboral] |
| Titulares | Equipa; clientes |
| Categorias de dados | Tarefa, prazo, prioridade, estado; horas (dia, duração, atividade, faturável, nota) |
| Destinatários | Administrador; Cloudflare |
| Prazo proposto | [A PREENCHER PELO GABINETE] |
| Tabelas | `tarefas`, `horas` |

## R6. Acessos do cliente a portais (metadados)
| Campo | Conteúdo |
|---|---|
| Finalidade | Saber em que plataformas o gabinete atua por cliente, com que tipo de autorização, titular interno e validade |
| Base legal [proposta] | Contrato e autorização do cliente |
| Titulares | Clientes |
| Categorias de dados | Plataforma, tipo, titular, validade, estado, referência (até 120 caracteres) |
| Destinatários | Administrador e Administrativos; Cloudflare |
| Prazo proposto | Até revogação ou fim da relação |
| Tabela | `acessos` |

## R7. Cofre de credenciais de clientes
| Campo | Conteúdo |
|---|---|
| Finalidade | Atuar nas plataformas em nome do cliente, por sua autorização |
| Base legal [proposta] | Contrato e autorização escrita do cliente |
| Titulares | Clientes |
| Categorias de dados | Utilizador, senha e código de cada plataforma, cifrados (AES-GCM). Risco alto: permitem agir em nome do cliente perante o Estado |
| Destinatários | Leitura: Administrador e Administrativos (todos os clientes); escrita: Administrador [confirmar se também Administrativo]; Cloudflare (só cifrado) |
| Prazo proposto | Até revogação ou fim da relação, sem arquivo; eliminação imediata no fim |
| Medidas específicas | Cifra com chave guardada como segredo do Worker; justificação obrigatória e auditoria em cada revelação; ver `avaliacao-impacto-simplificada.md` |
| Tabela | `segredos` |

## Medidas técnicas e organizativas gerais [Facto verificado no código, a rever]
Palavras-passe com PBKDF2 e pepper; sessões de 8 horas; bloqueio após 5 falhas; perfis aplicados no servidor; proteção contra pedidos de origem cruzada e política de segurança de conteúdo; auditoria de ações sensíveis. Segundo fator: ainda não implementado (ver AIPD).

## Pontos que só o jurista pode fechar
1. Qualificação de cada tratamento (responsável ou subcontratante, sobretudo R3, R4 e R7).
2. Bases legais finais e prazos de conservação.
3. Se o registo é obrigatório apesar da dimensão do gabinete (art. 30.º, n.º 5), e forma de o manter.
4. Se o registo deve incluir também o CRM e o site, que ficam fora deste documento.
