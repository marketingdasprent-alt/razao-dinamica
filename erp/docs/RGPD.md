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
| Registo de ações (quem, quando, o quê) | Equipa | `auditoria` |

Não há categorias especiais nem documentos. As senhas de clientes ficam cifradas no cofre (migration 0006).

## A responder pelo gabinete
1. Finalidade e base legal por tratamento (execução de contrato, obrigação legal).
2. Prazo de conservação por tipo de dado e como se aplica (não existe apagamento automático).
3. Subcontratante: Cloudflare, Inc. (alojamento da base e do código). Verificar o DPA da Cloudflare e a região dos dados.
4. Quem acede: perfis SG, CC, TC, AF, AD, AU conforme `docs/MVP-PLANO.md`; carteira limita CC e TC.
5. Procedimento para pedidos de acesso, retificação e apagamento (hoje manual na base).
6. Registo de atividades de tratamento e, se aplicável, avaliação de impacto.
7. Incidentes: quem avisa a CNPD em 72 h e como se deteta (auditoria e Observability).

## Medidas técnicas já implementadas
Palavras-passe com PBKDF2 e pepper, sessões de 8 h, bloqueio após 5 falhas, perfis e carteira aplicados no servidor, CSRF por Origin, CSP, auditoria de ações sensíveis, cofre cifrado com chave em segredo do Worker. Segundo fator: ainda não implementado, risco aceite e pendente (ver AIPD).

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
