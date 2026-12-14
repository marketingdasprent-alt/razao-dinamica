Estado: Proposto
# RD-MVP-01: backlog priorizado

Backlog derivado de [MVP_SCOPE.md](MVP_SCOPE.md), por ordem da instrução: segurança, essencial incompleto, integração, bugs, acabamento. Tamanho: P (até meio dia), M (um dia), G (dois dias ou mais). Nada começa antes da aprovação do Luiz.

## Prioridade 1: segurança (Agente C)
| Id | Item | Tam. | Pronto quando |
|---|---|---|---|
| B03 | Reautenticação com palavra-passe antes da primeira revelação de cada sessão; teto horário revisto | M | Testes: revelar sem reautenticar devolve 403 |
| B04 | Desativar utilizador, repor palavra-passe temporária e terminar sessões, só Administrador, auditado | M | Testes de API e ecrã Permissões a gravar |
| B05 | Unificar perfis (SG, AD, AF, CC, TC, AU) entre Worker, menu e cofre | P | Matriz única em código e testes por perfil |
| B06 | Limite de tentativas por IP e expiração por inatividade | P | Testes cobrem os dois casos |
| B07 | Chave do cofre: conta Cloudflare do gabinete, guarda da chave fora do portátil, ensaio de rotação | P | Procedimento em `PRODUCTION_GATE.md` testado |
| B08 | Backup e restauro em produção (Time Travel + exportação), RGPD aprovado | P | Restauro feito e registado |

Fora do âmbito inicial (D09): MFA nativo (TOTP, QR, códigos de recuperação, dispositivos). Passa para o pós-MVP.
| B01 | Pré-visualização: manter os dados (D01), restringir com Cloudflare Access ao Luiz, fechar o URL de versão, rever logs | P | `curl` sem Access recebe 302/403 em todos os endereços |
| B02 | Proteção na infraestrutura em vez de MFA nativo: o Worker valida o JWT do Access (`Cf-Access-Jwt-Assertion`) quando `ACCESS_AUD` existe | P | Pedido sem JWT válido devolve 403 |

## Prioridade 2: essencial incompleto
| Id | Item | Agente | Tam. | Pronto quando |
|---|---|---|---|---|
| B10 | Pedidos de documentos reais: criar pedido por cliente e período, estado (pedido, recebido, em falta), prazo, ligação ao documento carregado | B | G | Pedido criado, documento ligado, pendência some do painel |
| B11 | Comunicação: registo de contactos e solicitações por cliente (canal, assunto, nota, autor, data, estado) na ficha | B | M | Contacto gravado aparece na ficha e no histórico |
| B12 | Portal do cliente mínimo: conta do cliente isolada por cliente, ver pedidos e entregar documentos, estado das obrigações; sem honorários nem mensagens (decisão 2) | C | G | Teste cruzado: cliente A não vê nada do cliente B |
| B13 | Tarefas: editar título, prazo e responsável; estados reais (A fazer, Em curso, Concluída) ou retirar colunas falsas do quadro | A | M | Cada coluna visível grava na D1 |
| B14 | Fecho mensal: tornar real (checklist e aprovação gravados) ou retirar do menu e da agenda (decisão 4) | A | M ou P | Nada demonstrativo em modo real |
| B15 | Tabela de validação fiscal (regras, condições, enquadramentos, prazos, exceções, feriados, viragem de ano, suspensos, obrigações que deixam de se aplicar) para o CC validar (D07) | A | P | Tabela pronta; validação pelo gabinete |
| B16 | Registo de horas por tarefa: cronómetro no servidor (iniciar, pausar, retomar, finalizar), um ativo por colaborador, manual, correção auditada, totais na tarefa e na ficha, vista diária e mensal (D08) | A | G | Critérios da secção 9 da instrução em testes |

## Prioridade 3: integração entre módulos
| Id | Item | Agente | Tam. |
|---|---|---|---|
| B20 | Obrigação em "Aguardar docs" cria ou liga um pedido de documentos | A + B | M |
| B21 | Painel e O meu trabalho com pendências de documentos e acessos a expirar | A | P |
| B22 | Tarefa ligada opcionalmente a uma obrigação | A | P |
| B23 | Ficha do cliente com pedidos, comunicação e tarefas na mesma vista | B | M |

## Prioridade 4: bugs e coisas que enganam
| Id | Item | Agente | Tam. |
|---|---|---|---|
| B30 | Link "Entrar no portal do cliente" no login volta ao login | C | P |
| B31 | Portal mostra nome de cliente real com dados fictícios a qualquer sessão da equipa | C | P |
| B32 | Botões com mensagem "simulado" em modo real (exportar carteira e mapa, iCal, carregar, convite, editor de regra, feriados) | D | P |
| B33 | "Pedir acesso" do cofre termina em pedido demonstrativo | C | P |
| B34 | Configurações em modo real só de consulta, sem aviso claro | D | P |

## Prioridade 5: usabilidade e acabamento (Agente D)
| Id | Item | Tam. |
|---|---|---|
| B40 | Esconder do menu os módulos fora do âmbito (decisão 3) | P |
| B41 | Revisão visual dos oito módulos a 375 e 1280 px, perfis AD, AF, CC e TC | M |
| B42 | Estados de carregamento, vazio e erro reais em cada módulo (o erro de carga só existe em código) | M |
| B43 | Testes de percurso integrados (login → painel → obrigação → pedido → documento → ficha) | M |
| B44 | Limpar ficheiros `app.backup-*.js`, `styles.backup-*.css` e `RD-ERP.zip` do checkout | P |

## Propriedade de ficheiros (Maestro)
| Agente | Ficheiros |
|---|---|
| A | `worker/obrigacoes.mjs`, `worker/tarefas.mjs`, ecrãs S03, S08 a S14 em `backoffice/app.js` |
| B | `worker/clientes.mjs`, `worker/documentos*.mjs`, novos `worker/pedidos.mjs` e `worker/comunicacao.mjs`, ecrãs S04 a S06, S17, S18 |
| C | `worker/auth.mjs`, `worker/cofre.mjs`, `worker/acessos.mjs`, `worker/index.mjs` (rotas), novo `worker/portal.mjs`, S01, S02, S07, S23, S28 a S32 |
| D | `backoffice/styles.css`, `backoffice/perfis.js`, `tests/` de percurso |

`backoffice/app.js` tem 2627 linhas e é tocado por todos: cada agente só edita o bloco dos seus ecrãs; migrations numeradas por ordem de integração (0013 em diante) atribuídas pelo Maestro.

## Riscos de prazo
- 18/12 deixa quatro dias úteis. B10, B12 e a segurança (B03 e B04) são o caminho crítico.
- O portal completo não cabe no prazo com qualidade; o mínimo de B12 cabe se a decisão 2 sair hoje.
- Dados reais só depois de `PRODUCTION_GATE.md` aprovado, independentemente do prazo.

## Contratos entre agentes (Maestro, 2026-12-14)
Todas as rotas seguem `worker/index.mjs`: JSON, sessão por cookie, erros `{erro}` com 4xx, escrita com `versao` onde há edição.

Migrations reservadas: **0013** Agente A (tarefas e horas), **0014** Agente B (pedidos e comunicação), **0015** Agente C1 (sessões e utilizadores), **0016** Agente C2 (portal). Nenhum agente altera migrations já existentes.

| Recurso | Dono | Contrato |
|---|---|---|
| Tarefa | A | `tarefas` ganha `obrigacao TEXT NULL REFERENCES obrigacoes(id)`, estado `A fazer`, `Em curso`, `Concluída`; `tarefas_eventos` só de inserção. `POST /api/tarefas` com `acao`: `criar`, `editar` (titulo, prazo, responsavel, obrigacao), `estado`. |
| Sessão de tempo | A | `horas` mantém-se; nova `cronometros (utilizador PK, tarefa, cliente, iniciado_em, acumulado_s, pausado_em, ver)`. `POST /api/cronometro` `acao`: `iniciar`, `pausar`, `retomar`, `finalizar` (grava em `horas` com `tarefa`). `GET /api/cronometro` devolve o ativo. Duração calculada no servidor. |
| Totais de horas | A | `GET /api/horas/totais?cliente=` e `?tarefa=` → `{segundos}`; `GET /api/horas?de&ate&utilizador` para a vista diária e mensal. B consome na ficha. |
| Pedido de documentos | B | `pedidos (id, cliente, obrigacao NULL, titulo, descricao, prazo, estado 'aberto','recebido','validado','cancelado', criado_por, ver, ...)`; `pedido_documentos (pedido, documento)`. `POST /api/pedidos` `acao`: `criar`, `estado`, `ligar` (documento). `/api/arranque` devolve `pedidos`. Documento carregado com `X-Pedido` liga-se ao pedido e passa-o a `recebido`. |
| Comunicação | B | `contactos (id, cliente, canal 'telefone','email','presencial','portal','outro', assunto, nota, tipo 'contacto','solicitacao', estado 'aberto','em curso','resolvido', autor, em, ver)`. `POST /api/contactos` `acao`: `criar`, `estado`. Lista por cliente em `/api/arranque`. |
| Pendências | B para A | Painel conta `pedidos` com estado `aberto` (atrasados se `prazo < hoje`). Obrigação em `ad` mostra o pedido ligado (`pedidos.obrigacao`). |
| Utilizadores e sessões | C1 | `POST /api/utilizadores/desativar`, `/repor` (palavra temporária, `deve_mudar_pw=1`), `/sessoes/terminar`; `POST /api/auth/confirmar` (palavra atual) marca a sessão como reautenticada por 15 min; `cofre.revelar` exige isso. Perfis unificados em `worker/perfis.mjs`. |
| Portal | C2 | Tabela própria `portal_utilizadores (id, cliente, email, ...)` e `portal_sessoes`; cookie `rd_portal` separado do da equipa. Rotas só em `/api/portal/*`; cada consulta filtra por `cliente` da sessão do portal, nunca por id recebido. Usa `pedidos` e `documentos` de B e `obrigacoes` (só estado resumido). Entrega grava via a mesma função de B (`documentos.carregar` com pedido). |
| Menu e rotas fora do âmbito | D (ecrã) e C1 (API) | D esconde no menu e bloqueia rotas diretas em `backoffice/perfis.js`; C1 devolve 404 nas APIs de leads e equipamento fora do âmbito, exceto `POST /api/publico/lead` (decisão do Luiz pendente sobre o site). |

Coordenação de `backoffice/app.js`: cada agente edita só os blocos dos seus ecrãs; funções partilhadas novas ficam no fim do ficheiro com prefixo do agente. O Maestro resolve conflitos na integração.
