Estado: Por validar
# RD-QA-01: relatório de QA e candidato RD-MVP-RC1

QA de homologação dos oito módulos do MVP em 15/12/2026, com dados exclusivamente sintéticos. Aprovação do PO pendente.

## Resumo de 5 linhas
1. Cinco frentes (A operacional, B clientes e documentos, C1 segurança, C2 portal, D visual) testaram a homologação viva `42906d1a`: sem P0; 1 P1 de acessibilidade (D-3), 11 P2, restantes P3.
2. Corrigidos 25 defeitos nos commits `1907bb7`, `3234801` e `be5da15`, com 11 testes de regressão novos; `npm run check` 182/182, typecheck e build aprovados.
3. Candidato publicado só em `rd-erp-homolog`: versão `0ab86794`, tag `rc1-be5da15`; os 6 assets servidos são iguais ao commit, a regressão remota da API deu 33/33 e a reverificação visual não encontrou regressões.
4. Exclusão no Supabase validada pelo painel do fornecedor (revelou e corrigiu B-6). Por validar: validação fiscal pelo contabilista certificado e as decisões listadas no fim.
5. RC1 não está aprovado pelo PO; este relatório é a base para essa decisão.

## Ambiente e versões
| Item | Valor |
|---|---|
| Homologação | https://rd-erp-homolog.marketing-dasprent.workers.dev |
| Versão testada pelas frentes | `42906d1a` (14/12 17:17 UTC, sem tag). [Facto verificado] Os 6 assets servidos são iguais a `39ce973`; o código do Worker não foi comparado |
| Candidato RC1 | versão `0ab86794`, tag `rc1-be5da15`, mensagem "RD-MVP-RC1 candidato commit be5da15", publicada 15/12 a partir de árvore limpa em `worker/` e `backoffice/`. Versões intermédias `e8b343d1` (`1907bb7`) e `2fd4fcff` (`3234801`) substituídas |
| Ligação ao commit | [Facto verificado] `app.js`, `data.js`, `index.html`, `legal-data.js`, `perfis.js`, `styles.css` servidos = `be5da15` (sha256); o Worker foi publicado da mesma árvore, sem alterações por commitar |
| Base de dados | D1 `rd-erp-homolog`, semente sintética não reaplicada |
| Armazenamento | Supabase `RD-ERP-STORAGE`, bucket privado `rd-erp-homolog-docs` |
| Contas fictícias | `erp/.local/remoto/homolog-contas.txt` (fora do git). Inclui agora `portal-qa@homolog.test` (desativada) |

## Comandos e resultados reais
| Comando | Quando | Resultado |
|---|---|---|
| `npm run check` | base, antes de alterar | 171 testes, 171 aprovados, 0 falhas, 0 TODO; typecheck e build ok |
| `npm run check` | `1907bb7` e `3234801` | 181 testes, 181 aprovados, 0 falhas, 0 TODO; typecheck e build ok (`.local/qa/check-rc1.log`, `check-rc1b.log`) |
| `npm run check` | `be5da15` (candidato) | 182 testes, 182 aprovados, 0 falhas, 0 TODO; typecheck e build ok (`.local/qa/check-rc1c.log`) |
| `npx wrangler deploy -c wrangler.homolog.jsonc --tag rc1-<commit>` | 15/12 | versões `e8b343d1`, `2fd4fcff` e `0ab86794` (atual) |
| `node .local/qa/maestro/regressao-rc1.mjs` | após cada deploy | 33 verificações, 0 falhas nas três versões (`regressao-rc1.log`, `regressao-rc1b.log`, `regressao-rc1c.log`) |

## Evidências por jornada
Logs por frente em `erp/.local/qa/<frente>/` (fora do git, sem senhas nem cookies). Capturas em [screenshots](screenshots/), nome `<nn>-<página>-<perfil>-<largura>-<ok|falha>.png`; as do candidato têm o prefixo `rc1-`.

| Jornada | Frente | Perfis | Resultado |
|---|---|---|---|
| Painel e O meu trabalho: contagens batem com as listas | A | todos | OK nos dados; link de atrasados e leitura dos cartões corrigidos (A-3, D-1) |
| Obrigações: transições, motivo, comprovativo, versão 409, lote atómico, persistência | A | SG, AF, CC, TC, AD, AU | OK; nova submissão sem comprovativo corrigida (A-1) |
| Tarefas: criar, concluir, reabrir, versão, carteira | A | SG, CC, AF, TC, AU, AD | OK; responsáveis na interface corrigidos (A-2) |
| Cronómetro: iniciar, duplicado, pausa, finalizar em paralelo sem duplicar horas | A | CC, TC, AU | OK |
| Horas manuais: limites, janela, apagar alheio 403, totais | A | CC, TC, AD, AU, SG | OK; dia futuro corrigido (A-4) |
| Carteira por perfil, edição com versão, NIF, CSV com prévia e recusa | B | SG, AF, CC, TC, AD, AU | OK; TC vê 3 de 6 clientes |
| Comunicação na ficha: criar, estados, validações | B | AF, TC, AU | OK |
| Pedidos de documentos: ligados a obrigação, estados, motivo, cancelamento | B | AF, TC, AU | OK |
| Upload e download: formatos, 15 MB, duplicado, nomes perigosos, bytes íntegros | B | AF, CC, AU, TC | OK; sha256 igual ao enviado; caracteres de controlo corrigidos (B-2) |
| Autenticação, cookies, CSRF, logout, 401 em 50 rotas | C1 | todos | OK |
| Matriz rota × perfil, isolamento TC e portal, cofre com reautenticação de 15 min, auditoria | C1 | todos | OK; ver decisões C1-2 e C1-6 |
| Segredos: repositório, histórico, cliente, respostas, logs | C1 | n/a | Nenhum segredo real encontrado; chave do Storage só em `worker/armazenamento.mjs` |
| Portal: criação pela ficha, primeiro acesso, troca obrigatória, resumo, entrega, isolamento, desativação, reposição | C2 | SG, TC, AU, CC, portal-qa, portal1, portal2 | OK; sessões invalidadas na hora; 0 misturas em 60 pedidos paralelos |
| Visual: todos os ecrãs do MVP a 1280 e 375 (SG), outros perfis a 1280, portal | D | todos | 101 capturas; achados D-1 a D-15 |
| Regressão remota do candidato | Maestro | 6 perfis e portal2 | 33/33 |
| Reverificação visual do candidato | D | SG (1280 e 375), AF, CC, TC, AD, AU, portal2 | D-1 a D-6, D-15, D-16, A-2, A-3 OK; sem regressões nem erros de consola novos (capturas `rc1-*`, `rc1b-*`) |

## Achados e tratamento
Sev.: P0 bloqueia, P1 grave, P2 relevante, P3 menor. "Corrigido" = alterado em `1907bb7` com teste ou verificação indicada.

| Id | Sev. | Achado | Tratamento | Evidência da correção |
|---|---|---|---|---|
| D-3 | P1 | Gaveta "Novo pedido" não recebe o foco | Corrigido | Ensaio local: Enter abre, foco em `bp-c`, Tab fica no diálogo |
| A-1 | P2 | Reabrir e submeter reaproveita o comprovativo antigo | Corrigido | `tests/qa01.test.mjs` A-1 |
| A-2 | P2 | Interface oferece AD como responsável e omite SG | Corrigido | Reverificação D |
| A-3 | P2 | "Com prazo ultrapassado" abre a lista sem filtro | Corrigido | Ensaio local: href `?e=aberto&at=1` |
| C1-1 | P2 | Troca de palavra sem contagem de falhas (contorna a reautenticação do cofre) | Corrigido, equipa e portal | `qa01` C1-1 |
| C2-1 | P2 | Corpo JSON `null` devolve 500 | Corrigido em `corpo()` | `qa01` C2-1; remoto 400 |
| D-1 | P2 | Cartões do Painel mostram "E…" e escondem contagens em 375 | Corrigido | Ensaio local 1280 e 375; reverificação D |
| D-2 | P2 | Ficha com rolagem horizontal de 30 px a 1280 | Corrigido | Ensaio local: scrollWidth 1265 ≤ 1280 |
| D-4 | P2 | Cofre fica preso em "(confirme a palavra-passe)" após cancelar | Corrigido em `3234801` (a 1.ª correção, em `1907bb7`, só funcionava depois de mudar de ecrã) | Reverificação D |
| D-5 | P2 | Abas com barras de rolagem em 375 | Corrigido | Ensaio local: overflow-y hidden |
| B-6 | P2 | [Facto verificado] Objeto ausente no Supabase devolvia 503 "indisponível" em vez de 404 (o fornecedor responde 400 com `statusCode` "404") | Corrigido em `be5da15` | `qa01` B-6; remoto: 503 antes, 404 depois |
| C1-2 | P2 | AD recusado em tarefas e obrigações | Decisão do Luiz (D1 abaixo) | `PRODUCTION_GATE.md` diz "ficam como estão" |
| A-4 | P3 | Horas aceites para amanhã | Corrigido (dia de Lisboa) | revisão de código |
| A-6 | P3 | `/api/periodo` sem mês devolve janeiro | Corrigido | `qa01` A-6; remoto 400 |
| A-7b | P3 | Título de tarefa longo com mensagem genérica | Corrigido | `qa01` A-7b |
| B-1 | P3 | Etiquetas não texto gravadas como "[object Object]" | Corrigido | `qa01` B-1 |
| B-2 | P3 | Nome de ficheiro aceita CR/LF | Corrigido, equipa e portal | `qa01` B-2 |
| B-7 | P3 | Limpeza falhada não regista a chave | Corrigido | revisão de código |
| C1-3 | P3 | Arranque expõe e-mails da equipa a TC e AU | Corrigido | `qa01` C1-3; remoto |
| C1-4 | P3 | Acesso sem titular devolve 500 | Corrigido | `qa01` C1-4 |
| C1-7 | P3 | 403 contra 404 permite enumerar obrigações | Corrigido | remoto 404 |
| C2-2 | P3 | Entrega do portal devolve campos internos do pedido | Corrigido | `qa01` C2-2 |
| C2-3 | P3 | Troca de palavra do portal sem limite | Corrigido com C1-1 | `qa01` |
| D-6, D-15 | P3 | Título partido; migalhas quebram linha | Corrigido | reverificação D |
| D-16 | P3 | Linha de pedido na ficha sai do cartão (1 px de rolagem) | Corrigido em `3234801` | reverificação D |
| A-5 | P3 | Mensagens a um Administrador "só de leitura" | Depende de D1 | |
| A-7a | P3 | Finalizar cronómetro em paralelo duplica o evento de auditoria (horas não duplicam) | Aberto | |
| B-3 | P3 | Pedido validado sem documentos | Decisão de negócio (D4) | Corrigido em `c7c2a75`: validar exige documentos; sem eles, ação "Concluir sem anexo" auditada |
| B-4 | P3 | Pedido "recebido" sai das pendências do painel | Mantido: coincide com o passo 14 da checklist | |
| B-5 | P3 | Indicador "Documentos válidos" sempre 0 | Falta de funcionalidade, registado | |
| C1-5 | P3 | Portal sem expiração por inatividade nem limite por IP | Aberto, comportamento novo | |
| C1-6 | P3 | AU não lê a Auditoria | Decisão (D2) | |
| C2-4 | P3 | Auditoria mostra id cru do utilizador do portal | Aberto | |
| D-7 | P3 | Erros de formulário sem `aria-invalid` nem foco no campo | Aberto | |
| D-8, D-10 a D-14 | P3 | Aba ativa fora de vista, Permissões largas, título de rota inexistente, filtro persistido, período no resumo do portal, botão de ficheiro sem estilo | Abertos | capturas D |
| D-9 | P3 | Painel e Fecho mensal abrem por URL fora do menu | Decisão (D3) | Corrigido em `c7c2a75`: ecrã fora do menu do cargo mostra "Sem permissão" |
| Falta | n/a | Reativar conta do portal; e-mail desativado fica preso; cliente não descarrega os seus documentos | Fora do âmbito congelado, registado | C2 |

## Exclusão no Supabase Storage
| Pergunta | Resposta |
|---|---|
| Exclusão pela aplicação | [Facto verificado] Não existe rota. `armazenamento(env).delete` só corre como limpeza quando a gravação na D1 falha após o upload (`worker/documentos.mjs`) |
| Limpeza real provocada | [Facto verificado] Corrida upload × cancelamento do pedido `p_3bafaa930878d4fa` (13,67 MB): 409, nenhum documento na D1, e no bucket a pasta `c_1d3ed1ac5cd90854/2026/` só tinha os 6 documentos legítimos, sem objeto de 14 336 051 nem de 6 144 051 bytes. Com a diferença de 1,1 s face ao controlo, indica que o objeto subiu e foi apagado pelo adaptador |
| Risco de `prefixes` | Baixo: a API trata `prefixes` como caminhos exatos e a chave tem 80 bits aleatórios |
| Exclusão pelo fornecedor | [Facto verificado] 15/12: `c_1d3ed1ac5cd90854/2026/d_59465b6ad4872bb98178.csv` (45 bytes, sintético) apagado no painel Supabase com a sessão do Luiz; deixou de aparecer e os outros 5 ficaram intactos. O download pela aplicação deu 503 (B-6) e, após `be5da15`, 404 "Ficheiro indisponível." O registo do documento continua na D1, porque a aplicação não tem exclusão |

## Dados sintéticos criados no QA
Todos com prefixo `[QA-A]`, `[QA-B]`, `[QA-C1]`, `[QA-C2]`: 6 tarefas concluídas (C1, C2); eventos de obrigações em nov/2026 (estados repostos em "pe"; `efat` de C1 mantém `evid` "[QA-A] REF-123"); 10 pedidos, 3 contactos e 9 documentos em C3, C4, C5 e C6; conta `portal-qa` desativada. Horas e cronómetros sem resíduos. A versão do cliente C3 passou de 1 para 4 (dados iguais à semente).

## Não validado
- Validação das regras fiscais por contabilista certificado: não feita, continua obrigatória antes de dados reais.
- Isolamento do CC no remoto: a semente atribui os 6 clientes ao mesmo CC (coberto só por teste local).
- Bloqueio por falhas e limite por IP no remoto, expiração de 8 h e 30 min, teto de 300 revelações/h: validados por código e testes, não no remoto.
- Portal com `portal1`: exige troca de palavra no primeiro acesso; não foi trocada para preservar a conta.
- Revelar e copiar senha no cofre pela interface; tema claro; perfis além do SG a 375 px.

## D3 e D4: implementação e resultados (15/12/2026)
- **D3:** `backoffice/perfis.js` (`noMenu`): em modo real, `permitido` exige que o ecrã esteja no menu do papel do cargo, além das permissões. O ecrã negado oferece "Voltar ao início" (antes apontava para Permissões, também vedada). Protótipo sem alteração.
- **D4:** migração `0019_pedido_sem_anexo.sql`; `worker/pedidos.mjs` (ação `sem_anexo`, validar exige documentos, `UPDATE` com `NOT EXISTS` contra corrida com um documento ligado entretanto); estado "Concluído sem anexo" na equipa (lista, filtro, detalhe) e no portal (`worker/portal.mjs`).
- Testes locais: `npm run check` 196/196, typecheck e build ok. Novos: `D3: em modo real, ecrã fora do menu...` (`tests/perfis-ui.test.mjs`) e `D4: concluir sem anexo...` (`tests/pedidos.test.mjs`). O teste de corrida do upload passou a fechar o pedido por cancelamento, porque validar sem documentos deixou de ser possível.
- Homologação: migração 0019 aplicada só em `rd-erp-homolog` (marcador antes: `0000001d-00000000-00005142-6a4d6068d8035a2ace9bce6877d53f6e`); versão `087d61cd` (tag `d3d4-c7c2a75`); assets servidos iguais ao commit.
- Remoto: regressão do RC1 33/33; cargos 32/32; `.local/qa/d3d4/remoto-d3d4.mjs` 12/12 (Worker recusa Auditoria ao Administrativo e cargos ao Auditor; validar sem documentos 422; Auditor 403; versão antiga 409; concluir sem anexo 200 e auditado; reabrir limpa a marca). O pedido sintético "QA D4: pedido sem anexo" ficou cancelado na homologação.
- Visual no ensaio local (dados `@ensaio.test`), capturas `screenshots/d3d4-*`: Painel por URL negado ao Administrativo a 1280 e 375 px; detalhe do pedido sem documentos com "Concluir sem anexo" e sem "Validar documentos" a 1280 e 375 px; filtro "Concluído sem anexo"; registo na Auditoria. Defeito encontrado e corrigido no ensaio: o filtro de estado não encontrava os pedidos concluídos sem anexo.

## Decisões pendentes para o Luiz
1. ~~D1~~ Resolvida em 15/12 pelos cargos (RD-CARGOS-01): AD é Administrador.
2. ~~D2~~ Resolvida em 15/12: o Auditor consulta a Auditoria (migração 0018).
3. ~~D3~~ Resolvida em 15/12: ecrãs fora do menu do cargo não abrem por URL; Worker mantém a autorização.
4. ~~D4~~ Resolvida em 15/12: "Concluir sem anexo" explícito e auditado; validar continua a exigir documentos.
5. **D5** Aprovar ou recusar o RC1. **Não aprovado pelo Luiz em 2026-12-15:** pediu ajustes de UI/UX e conferência de todos os fluxos. Seguimento em `docs/RD-UX-06/README.md`.
