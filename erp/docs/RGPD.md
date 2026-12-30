Estado: Por validar (índice; as minutas estão em `docs/legal/`, para aprovação do responsável)

# Tratamento de dados pessoais no ERP

Aprovação: o Luiz (PO) aprovou as minutas em 2026-12-15. Continuam "Proposto" até o gabinete preencher os campos "A PREENCHER PELO GABINETE"; não houve revisão por jurista.

Resumo: lista o que o ERP guarda e as perguntas que o gabinete tem de responder antes de usar dados reais. Não é parecer jurídico.

## O que é guardado [Facto verificado, pelo esquema da base]
| Dado | Titulares | Onde |
|---|---|---|
| Nome, e-mail, perfil, último acesso, dispositivo | Equipa | `utilizadores`, `sessoes` |
| Nome ou firma, NIF, e-mail, telefone, CAE, regime, serviços | Clientes (singulares e empresas) | `clientes` |
| Estado e comentários de obrigações fiscais | Clientes | `obrigacoes`, `obrigacoes_eventos` |
| Tarefas e horas por cliente | Equipa, clientes | `tarefas`, `horas` |
| Plataforma, tipo e titular de acessos; referência ao gestor externo | Clientes | `acessos` |
| Credenciais de clientes (utilizador, senha, código), cifradas com AES-GCM; revelação com justificação e auditoria | Clientes | `segredos` |
| Registo de ações (quem, quando, o quê); imutável, só se apaga após o prazo de retenção, e pode conter nomes ou títulos nos detalhes | Equipa, clientes | `auditoria`, `tarefas_eventos` |
| Documentos dos clientes: metadados na base (nome, pasta, tamanho, quem enviou); os **ficheiros ficam no armazenamento externo (Supabase)** | Clientes | `documentos` + Supabase Storage |
| Registo de comunicação e pedidos de documentos (assunto, nota, descrição) | Clientes | `contactos`, `pedidos` |
| Contas do portal do cliente (nome, e-mail, hash da palavra-passe, sessões) | Contactos dos clientes | `portal_utilizadores`, `portal_sessoes` |
| Leads e notas comerciais (nome, e-mail, telefone, mensagem; IP só em hash) | Potenciais clientes | `leads`, `lead_notas`, `lead_registos` |
| Fila de e-mails (destinatário, assunto, corpo; o corpo com ligação de recuperação é apagado depois de processado) | Equipa, clientes | `emails_fila` |
| Pedidos de recuperação de palavra-passe (só hash do token, 30 min, uso único) e contadores de limite em hash | Equipa, contactos dos clientes | `recuperacoes`, `recuperacoes_pedidos` |
| Pedidos de privacidade (quem pediu, estado, prévia e resultado, sem dados pessoais do titular) | Clientes | `rgpd_pedidos` |

Não há categorias especiais de dados previstas, mas os documentos enviados pelos clientes podem conter dados pessoais (por exemplo extratos); ficam fora da base. As senhas de clientes ficam cifradas no cofre (migration 0006).

## A responder pelo gabinete
1. Finalidade e base legal por tratamento (execução de contrato, obrigação legal).
2. Prazo de conservação por tipo de dado e como se aplica. Hoje não existe apagamento automático: a limpeza da auditoria só corre se `AUDITORIA_RETENCAO_DIAS` estiver definido no servidor (não está), e os ficheiros no Supabase não têm prazo.
3. Subcontratantes: Cloudflare, Inc. (alojamento da base e do código) e Supabase (armazenamento dos ficheiros dos documentos e origem dos leads). Verificar os DPA e a região dos dados de cada um. Mais o fornecedor de e-mail, se for ativado.
4. Quem acede: perfis SG, CC, TC, AF, AD, AU conforme `docs/MVP-PLANO.md`; carteira limita CC e TC.
5. Procedimento para pedidos de acesso, retificação e apagamento: ver "Pedidos de privacidade do cliente" abaixo (parcial, desligado por omissão); o apagamento total do cliente não é possível porque o histórico fiscal e a auditoria têm de ficar.
6. Registo de atividades de tratamento e, se aplicável, avaliação de impacto.
7. Incidentes: quem avisa a CNPD em 72 h e como se deteta (auditoria e Observability).

## Medidas técnicas já implementadas
Palavras-passe com PBKDF2 e pepper, sessões de 8 h, bloqueio temporário por conta e ligação após 5 falhas (15 min) mais limites por conta e por ligação, com botão de desbloqueio do Administrador, recuperação por e-mail com resposta idêntica exista ou não a conta e ligações que perdem validade quando a palavra-passe ou o e-mail mudam, perfis e carteira aplicados no servidor, CSRF por Origin, CSP, auditoria de ações sensíveis, cofre cifrado com chave em segredo do Worker. Segundo fator: ainda não implementado, risco aceite e pendente (ver AIPD).

## Pedidos de privacidade do cliente (migração 0040)
Só o Administrador (Configurações, painel "Privacidade do cliente"). Fluxo: pedido, prévia de impacto, confirmação da palavra-passe, frase `DESIDENTIFICAR`, execução numa só transação. Cada pedido executa uma única vez (repetir devolve o resultado já gravado) e cada passo fica na auditoria sem dados pessoais.

| O que a execução faz | Detalhe |
|---|---|
| Desidentifica | Ficha do cliente (nome, e-mail, telefone, dados do representante), registos de comunicação, títulos e descrições de pedidos (os abertos ficam cancelados), contactos do portal, leads convertidos e notas, e-mails já tratados |
| Revoga | Acessos (estado revogado), credenciais cifradas (apagadas), contas e sessões do portal, ligações de recuperação |
| Cancela | E-mails pendentes ou falhados do cliente e dos seus contactos |
| Preserva | Linha do cliente (sem ela quebram as ligações a obrigações e horas), obrigações e eventos, tarefas e eventos, horas, honorários, documentos (metadados), auditoria; o NIF, salvo se o Administrador pedir um número de substituição |

Interruptores no servidor (valores em `wrangler`/segredos; nada disto é lido do navegador):
- `RGPD_EXECUCAO` ausente ou desconhecido: **desligada** (só pedido e prévia). `ensaio`: executa, para bases fictícias. `real`: só funciona se `RGPD_POLITICA_VALIDADA` estiver preenchida (por exemplo a referência da decisão do gabinete).
- A execução real fica **desativada até a política de conservação ser validada** pelo gabinete e, idealmente, por jurista.

Limites e pendências (sempre mostrados na prévia e no resultado):
- É **desidentificação parcial, não anonimização integral nem apagamento**. O titular pode continuar identificável pelo NIF, por documentos e pelo histórico preservado.
- Os ficheiros e nomes de documentos no Supabase **não** são tocados; é preciso tratá-los à parte.
- `auditoria` e `tarefas_eventos` são imutáveis e podem conter nomes ou títulos; não foram analisados um a um.
- Cópias de segurança e e-mails já entregues a terceiros ficam fora do alcance.
- Prazos de conservação por tipo de dado por definir; a retenção da auditoria não está configurada.
- Nunca foi executado em dados reais; a migração 0040 não foi aplicada a nenhuma base real.

## Minutas legais (docs/legal/, Estado: Proposto)
| Ponto acima | Minuta |
|---|---|
| 1 e 6 | `legal/registo-atividades-tratamento.md`, `legal/avaliacao-impacto-simplificada.md` |
| 2 e 5 | `legal/conservacao-e-direitos.md` |
| 3 | `legal/subcontratantes.md` |
| 4 | `legal/termos-uso-internos.md` |
| 7 | `legal/incidentes.md` |
| Informação aos titulares | `legal/politica-privacidade-equipa.md`, `legal/politica-privacidade-clientes.md` |

As minutas aparecem na aplicação em `#/s02-legal`. Fonte única: `docs/legal/*.md`; depois de editar, correr `node scripts/gerar-legal.mjs` para atualizar `backoffice/legal-data.js`. Nada disto é parecer jurídico; cada ficheiro termina com os pontos que só o jurista pode fechar.
