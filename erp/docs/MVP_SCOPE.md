Estado: Confirmado
# RD-MVP-01: âmbito e matriz funcional

Diagnóstico dos oito módulos do MVP em 2026-12-14, aprovado pelo Luiz com as decisões D01 a D09 (DECISIONS.md). Prazo de entrega: 18/12/2026.

## Como foi verificado
- Código: `worker/` (API e permissões), `migrations/` (esquema D1), `backoffice/app.js` e `backoffice/perfis.js` (ecrãs e menu).
- Testes: `npm run check` em `erp/` passou (99 testes, 0 falhas, build ok).
- Aplicação: ensaio local `scripts/ensaio-ux.mjs` (Worker real, D1 em memória, dados fictícios), sessão como Administrador, ecrãs Painel, Fecho mensal, Tarefas (quadro), Pedidos de documentos e Portal.
- Não verificado nesta auditoria: pré-visualização publicada, produção, 375 px, perfis CC e TC no navegador.
- Relatório independente do Eduardo: **não encontrado** no repositório nem nas pastas do utilizador. Os bloqueadores de segurança abaixo vêm desta auditoria. A revisão `RD-ERP/07_TESTING/INDEPENDENT_REVIEW.md` é de um agente (A12), cobre só documentação e não é o relatório do Eduardo.

Legenda: **Real** = API + D1 + ecrã a funcionar. **Parcial** = parte real, parte em falta. **Visual** = só demonstração no navegador. **Ausente** = não existe.

## Matriz funcional

| # | Módulo | Real | Parcial | Só visual | Ausente e indispensável | Fora do âmbito ou redundante | Integrações em falta | Impede uso real |
|---|---|---|---|---|---|---|---|---|
| 1 | Painel operacional | Painel (AD) e O meu trabalho (AF) leem obrigações e tarefas reais; contagens por estado, por responsável, agenda de prazos | Agenda inclui o prazo interno "Fecho", cujo módulo é demonstração | Cartão financeiro do protótipo (não aparece em modo real) | Pendências de documentos e credenciais a expirar no painel | Cronómetro de horas no painel (serve Rentabilidade) | Documentos e pedidos não entram nas contagens | Não |
| 2 | Carteira e ficha do cliente | Lista, filtros no URL, criar e editar com versão, NIF com dígito de controlo, carteira por perfil, CSV com prévia e importação atómica, dados complementares (0010), histórico | Ficha: abas de obrigações, documentos, acessos e histórico reais; tarefas do cliente [Por verificar] | Botão "Exportar" da carteira (mensagem "Exportação simulada") | Comunicação na ficha (retirada por decisão de 14/12) | Conversão de leads em cliente | Comunicação e pedidos de documentos não aparecem na ficha | Não |
| 3 | Obrigações fiscais | Geração por enquadramento, idempotente; máquina de estados com motivo, comprovativo, comentários e histórico só de inserção; concorrência por versão; feriados; mapa mensal e detalhe | Regras e prazos [Por validar pelo gabinete]; obrigações que deixam de se aplicar não são removidas | Fecho mensal (aprovar e reabrir só nesta sessão); exportação do mapa e iCal; editor de regras | Validação formal das regras por um CC | Nenhum | Estado "Aguardar docs" não cria nem liga um pedido de documentos | Sim, até o gabinete validar as regras (prazos errados = risco fiscal) |
| 4 | Gestão de tarefas | Criar, concluir e reabrir com versão, só em clientes da carteira, auditado; lista | Só dois estados na base (`A fazer`, `Concluída`) | Colunas "Em curso" e "Em revisão" do quadro; checklist e recorrência no detalhe | Ligação tarefa ↔ obrigação; editar prazo, responsável e título | Registo de horas e Rentabilidade | Obrigações e tarefas só se juntam em O meu trabalho | Não, mas o quadro engana (colunas que não gravam) |
| 5 | Documentação | Carregamento múltiplo para R2, classificação pelo nome, prévia, arquivo com filtros, descarga como anexo, sem duplicados (sha256), aba na ficha | Produção bloqueada: R2 não ativado na conta (erro 10042) | Pedidos de documentos (fora do menu em modo real) | **Pedidos de documentos e controlo de pendências** (módulo exige "controlo de pendências") | Nenhum | Sem ligação a obrigações nem ao portal | Sim em produção (R2); pendências inexistentes |
| 6 | Cofre de acessos | Metadados, link oficial, credenciais AES-GCM (id como dados autenticados), ver e copiar, máscara após 30 s, auditoria de consulta e revelação, teto 300/h, registo para o SG | Sem 2.º fator, sem reautenticação ao revelar | Fluxo "Pedir acesso" (conclusão demonstrativa) | Ver bloqueadores S1 a S4 | Nenhum | Alertas de validade de acessos no painel | **Sim**: ver secção de segurança |
| 7 | Comunicação | Nada em modo real | Nenhum | Mensagens do portal (S32, conversa fictícia) | Registo de contactos e solicitações por cliente | Leads (CRM comercial) ocupam este espaço no menu | Ficha do cliente sem histórico de contactos | Sim: módulo inexistente |
| 8 | Portal do cliente | Nada | Nenhum | S28 a S32 inteiros: pedidos, entrega, obrigações, honorários e mensagens fictícios; em modo real abre para qualquer sessão da equipa e mostra o nome de um cliente real com dados inventados | Identidade do cliente, isolamento por cliente, entrega de documentos a pedido | Honorários no portal (gestão financeira) | Pedidos, documentos e obrigações | Sim: o link "Entrar no portal do cliente" no login volta ao login |

## Fora do âmbito do MVP (existem hoje)
Leads (S21 e `POST /api/publico/lead`), Contratos (S15), Honorários (S16), Registo de horas (S19), Rentabilidade (S20), Equipa e carga (S22), Relatórios (S24), Integrações (S26), ecrãs de referência (Mapa de navegação, Guia de estilo, Estados). [Proposta] esconder do menu em vez de apagar; remover exige aprovação (decisão 3).

## Segurança: bloqueadores para dados reais
[Facto verificado] em código e em `docs/CONTEXTO.md`.

| Id | Sev. | Achado | Evidência |
|---|---|---|---|
| S0 | P0 aberto | Dados reais (40 clientes, 105 credenciais) na pré-visualização `rd-erp-preview`, usada só pelo Luiz para testes. Proteção externa (Cloudflare Access) adiada pelo PO: S0 fica aberto até Access validado em workers.dev, URLs de versão e endpoints diretos; entretanto a preview está fora do ar. | DECISIONS 2026-12-14 "RD-MVP-01 sem MFA" |
| S1 | P1 | Sem reautenticação para revelar: uma palavra-passe roubada de um AF ou SG revela as 106 credenciais em menos de uma hora (teto 300/h). O 2.º fator saiu do âmbito inicial por decisão do Luiz (risco aceite). | `worker/cofre.mjs:9`, DECISIONS "MFA retirado" |
| S2 | P0 | Chave do cofre (`CHAVE_COFRE`) e dados na mesma conta Cloudflare; cópia em `.local/preview.chave` no portátil; conta ligada é `marketing.dasprent`, talvez não a do gabinete. | `docs/CONTEXTO.md`, `docs/PRODUCAO.md` |
| S3 | P1 | Não há desativar utilizador, repor palavra-passe nem terminar sessões de outro utilizador pela aplicação (só criar). Saída de um colaborador exige SQL manual. | `worker/index.mjs`, sem `SET ativo` em `worker/` |
| S4 | P1 | Portal acessível a qualquer sessão da equipa, sem identidade de cliente nem isolamento. | `backoffice/perfis.js:69` (ecrãs fora do menu ficam abertos) |
| S5 | P1 | RGPD em rascunho; restauro de backup só testado em local; produção sem migrations 0008 a 0012. | `docs/RGPD.md`, `docs/PRODUCAO.md` |
| S6 | P2 | Bloqueio de login só por conta (sem limite por IP): permite bloquear contas alheias e tentativas distribuídas. | `worker/auth.mjs:43` |
| S7 | P2 | Sessão de 8 h fixa, sem expiração por inatividade. | `worker/auth.mjs:3` |
| S8 | P2 | Perfis inconsistentes: Worker usa SG, CC, TC, AF, AD, AU; o menu só conhece AD e AF; o cofre aceita SG e AF mas não AD. | `worker/cofre.mjs:8`, `backoffice/perfis.js:5` |
| S9 | P3 | PBKDF2 com 100 000 iterações (limite do Workers), abaixo da recomendação atual para SHA-256. | `docs/MVP-PLANO.md` |

## Estado de publicação
Produção `rd-erp`: vazia, sem deploy, migrations só até 0006. R2 por ativar. Domínio e Cloudflare Access por decidir. Ver `docs/PRODUCAO.md`.

## Fase 0: pré-visualização (2026-12-14)
[Facto verificado] Auditoria da D1 `rd-erp-preview` (só leitura): 5 eventos no total; 1 login com sucesso e 1 falhado (`socio.preview@exemplo.invalid`, 11/12 17:08 a 17:09 UTC), 0 revelações, 0 consultas ao cofre; 8 utilizadores, só 1 alguma vez entrou; 0 sessões ativas. Sem indícios de acesso indevido. Logs do Worker não estão ativos (`observability` ausente em `wrangler.preview.jsonc`), por isso não há registo por pedido HTTP antes de hoje.
[Facto verificado] Sem proteção: `/` e o URL de versão `5f3ed400-rd-erp-preview…workers.dev` respondem 200; a API sem sessão responde 401.
Limitação: não foram encontrados indícios de acesso indevido nos registos disponíveis (tabela `auditoria`), mas a ausência de logs HTTP históricos limita esta conclusão (tentativas com emails inexistentes e pedidos a ficheiros estáticos não ficam registados).

[Facto verificado] 2026-12-14, com autorização do PO:
- 7 contas provisórias nunca usadas (1 CC, 6 TC) desativadas (`ativo = 0`, reversível), sem sessões a revogar; 7 eventos `utilizador.desativado` na auditoria. Conta de testes do Luiz (SG) ativa. 40 clientes, 105 acessos e 105 credenciais intactos.
- Exposição pública desligada sem publicar código novo (`wrangler triggers deploy` com `workers_dev: false` e `preview_urls: false`). Versão ativa continua `5f3ed400` de 11/12. `curl` a `/`, `/api/auth/eu`, `/api/publico/lead` e aos URLs das versões `5f3ed400` e `d4c5e059`: todos 404. Para um período de teste: pôr `workers_dev: true` e repetir o comando; voltar a desligar no fim.
- Palavras-passe temporárias só em `erp/.local/preview-equipa.csv`, ignorado pelo git (`erp/.gitignore:2`) e ausente do histórico; ficaram inúteis com as contas desativadas. Reativar uma conta exige nova palavra temporária (B04).
