Estado: Por validar (rascunho de estrutura; o conteúdo jurídico é do gabinete)

# Tratamento de dados pessoais no ERP

Resumo: lista o que o ERP guarda e as perguntas que o gabinete tem de responder antes de usar dados reais. Não é parecer jurídico.

## O que é guardado [Facto verificado, pelo esquema da base]
| Dado | Titulares | Onde |
|---|---|---|
| Nome, e-mail, perfil, último acesso, dispositivo | Equipa | `utilizadores`, `sessoes` |
| Nome ou firma, NIF, e-mail, telefone, CAE, regime, serviços | Clientes (singulares e empresas) | `clientes` |
| Estado e comentários de obrigações fiscais | Clientes | `obrigacoes`, `obrigacoes_eventos` |
| Tarefas e horas por cliente | Equipa, clientes | `tarefas`, `horas` |
| Plataforma, tipo e titular de acessos; referência ao gestor externo (nunca senhas) | Clientes | `acessos` |
| Registo de ações (quem, quando, o quê) | Equipa | `auditoria` |

Não há categorias especiais, documentos nem senhas de clientes.

## A responder pelo gabinete
1. Finalidade e base legal por tratamento (execução de contrato, obrigação legal).
2. Prazo de conservação por tipo de dado e como se aplica (não existe apagamento automático).
3. Subcontratante: Cloudflare, Inc. (alojamento da base e do código). Verificar o DPA da Cloudflare e a região dos dados.
4. Quem acede: perfis SG, CC, TC, AF, AD, AU conforme `docs/MVP-PLANO.md`; carteira limita CC e TC.
5. Procedimento para pedidos de acesso, retificação e apagamento (hoje manual na base).
6. Registo de atividades de tratamento e, se aplicável, avaliação de impacto.
7. Incidentes: quem avisa a CNPD em 72 h e como se deteta (auditoria e Observability).

## Medidas técnicas já implementadas
Palavras-passe com PBKDF2 e pepper, sessões de 8 h, bloqueio após 5 falhas, perfis e carteira aplicados no servidor, CSRF por Origin, CSP, auditoria de ações sensíveis, cofre sem senhas.
