Estado: Confirmado
# RD-CARGOS-01: cargos e permissões editáveis
Cargos internos editáveis pelo Administrador, verificados no Worker a cada pedido. Homologação publicada, tela aprovada pelo Luiz em 15/12 após conferir o mockup; matriz do Administrativo confirmada.

## Resumo de 5 linhas
- Os cargos substituem os perfis fixos: Administrador (sistema, imutável) e Administrativo, mais três cargos antigos que preservam o acesso das contas CC, TC e AU.
- Cada rota do Worker verifica a permissão lida do cargo a cada pedido. Uma alteração vale logo nas sessões abertas; mudar o cargo de uma conta termina as suas sessões.
- Divergência do AD corrigida: o AD é Administrador e opera obrigações, tarefas e carteira.
- Commit `38691fc`, homologação `6eafa503` (tag `cargos-38691fc`). Check 193/193, regressão remota 33/33, teste remoto de cargos 31/31.
- Por decidir: destino das contas reais antigas (só na `rd-erp-preview`), matriz inicial do Administrativo e conferência com o mockup, que não estava visível nesta sessão.

## Passos
- **Passo 1: modelo e migração.** O que é: tabela `cargos` e coluna `utilizadores.cargo`. Entrega: `migrations/0017_cargos.sql`, gerada a partir de `worker/permissoes.mjs`. Pronto quando: SG e AD passam a Administrador, AF a Administrativo, CC, TC e AU a cargos antigos, sem apagar contas nem sessões (teste `migração 0017`).
- **Passo 2: verificação no Worker.** O que é: cada módulo exige uma permissão do catálogo. Entrega: `worker/permissoes.mjs`, `worker/cargos.mjs` e os módulos em `worker/`. Pronto quando: cada rota recusa com 403 sem a permissão (testes locais e remotos).
- **Passo 3: interface.** O que é: separador Cargos e permissões no S23. Entrega: `backoffice/app.js`, `backoffice/perfis.js` e `backoffice/styles.css`. Pronto quando: há criação, edição, atribuição, estados e teclado, a 375 e a 1280 px.
- **Passo 4: homologação.** O que é: migração e publicação só em `rd-erp-homolog`. Entrega: versão `6eafa503`. Pronto quando: as regressões passam e os assets servidos coincidem com o commit.

## Regras implementadas
| Regra | Onde | Teste |
|---|---|---|
| Só o Administrador cria, edita e elimina cargos e gere contas (`cargos.gerir`, `equipa.gerir` nunca atribuíveis a outros cargos) | `permissoes.validarPermissoes`, `cargos.mjs`, `utilizadores.mjs` | `validação`, `Administrativo vê os cargos mas não gere` |
| O Administrador tem sempre todas as permissões, não é editável nem eliminável | `acessoDe`, `cargos.editar/eliminar` | `validação` |
| Ninguém muda o próprio cargo; nunca fica zero Administradores ativos (mudar cargo ou desativar) | `cargos.atribuir`, `restaAdministrador` | `o gabinete nunca fica sem Administrador` |
| Permissões lidas do cargo a cada pedido: retirar uma permissão vale logo em sessões abertas | `auth.sessaoDe` + `carregarAcesso` | `permissão retirada deixa de valer`; remoto 31/31 |
| Mudar o cargo de uma conta termina as sessões dela (menu e reautenticação do cofre recomeçam) | `cargos.atribuir` | idem |
| Âmbito por cargo: todos os clientes ou só a carteira (onde é contabilista ou técnico) | `permissoes.podeLer` | `cargo com âmbito da carteira` |
| Dependências: concluir obrigações exige editar; editar tarefas de outros exige editar as suas; portal criar ou editar exige consultar; gerir horas da equipa exige consultar | `REQUER` em `permissoes.mjs` | `validação` |
| Edição com versão (409 se outro Administrador alterou antes); nome único | `cargos.editar` | `validação` |
| Auditoria: `cargo.criado`, `cargo.permissoes_alteradas` (adicionadas e retiradas), `cargo.eliminado`, `utilizador.cargo_alterado` (com sessões terminadas) | `cargos.mjs` | remoto: auditoria regista |
| Portal do cliente separado: a sessão do portal não chega às rotas da equipa nem aos cargos | `index.mjs` (cookies distintos) | `portal isolado`; remoto |
| Falha fechada: conta sem cargo não tem permissões | `acessoDe(null)` | `Administrador cria e edita cargo` |

## Matriz de permissões resultante (cargos iniciais)
Só aparecem ações que a API suporta. A coluna Eliminar da interface fica "Não disponível" em todas as áreas: apagar horas está incluído em "Registar, corrigir e apagar as suas horas" e em "Corrigir e apagar horas da equipa". Consultar é base em todas as áreas com dados de clientes, limitado pelo âmbito do cargo.

| Área | Ação | Permissão | Administrador | Administrativo | Contabilista (antigo) | Técnico (antigo) | Auditor (antigo) |
|---|---|---|---|---|---|---|---|
| Clientes e ficha | Consultar | Consultar (base) | Incluído | Incluído | Incluído | Incluído | Incluído |
| Clientes e ficha | Criar | Criar clientes e importar CSV (`clientes.criar`) | Sim | Sim | Sim | Não | Não |
| Clientes e ficha | Editar | Editar dados do cliente (`clientes.editar`) | Sim | Sim | Sim | Não | Não |
| Clientes e ficha | Específica | Definir a avença mensal (`clientes.avenca`) | Sim | Sim | Não | Não | Não |
| Obrigações fiscais | Consultar | Consultar (base) | Incluído | Incluído | Incluído | Incluído | Incluído |
| Obrigações fiscais | Editar | Alterar estado e comentar (`obrigacoes.editar`) | Sim | Sim | Sim | Sim | Não |
| Obrigações fiscais | Específica | Submeter, concluir ou marcar não aplicável (`obrigacoes.concluir`) | Sim | Sim | Sim | Não | Não |
| Obrigações fiscais | Específica | Validar regras e confirmar regime de IVA (`obrigacoes.regras`) | Sim | Sim | Não | Não | Não |
| Tarefas | Consultar | Consultar (base) | Incluído | Incluído | Incluído | Incluído | Incluído |
| Tarefas | Criar | Criar tarefas (`tarefas.criar`) | Sim | Sim | Sim | Sim | Não |
| Tarefas | Editar | Editar, concluir e reabrir as suas tarefas (`tarefas.editar`) | Sim | Sim | Sim | Sim | Não |
| Tarefas | Específica | Editar tarefas de outras pessoas (`tarefas.editar_todas`) | Sim | Sim | Não | Não | Não |
| Registo de horas | Consultar | Consultar (base: as suas horas) | Incluído | Incluído | Incluído | Incluído | Incluído |
| Registo de horas | Criar | Registar, corrigir e apagar as suas horas (`horas.registar`) | Sim | Sim | Sim | Sim | Não |
| Registo de horas | Específica | Consultar horas da equipa (`horas.consultar_equipa`) | Sim | Sim | Sim | Não | Sim |
| Registo de horas | Específica | Corrigir e apagar horas da equipa (`horas.gerir_equipa`) | Sim | Sim | Não | Não | Não |
| Documentos | Consultar | Consultar (base) | Incluído | Incluído | Incluído | Incluído | Incluído |
| Documentos | Criar | Carregar documentos (`documentos.criar`) | Sim | Sim | Sim | Sim | Não |
| Pedidos de documentos | Consultar | Consultar (base) | Incluído | Incluído | Incluído | Incluído | Incluído |
| Pedidos de documentos | Criar | Criar pedidos (`pedidos.criar`) | Sim | Sim | Sim | Sim | Não |
| Pedidos de documentos | Editar | Mudar estado e ligar documentos (`pedidos.editar`) | Sim | Sim | Sim | Sim | Não |
| Comunicação | Consultar | Consultar (base) | Incluído | Incluído | Incluído | Incluído | Incluído |
| Comunicação | Criar | Registar contactos (`comunicacao.criar`) | Sim | Sim | Sim | Sim | Não |
| Comunicação | Editar | Mudar estado dos contactos (`comunicacao.editar`) | Sim | Sim | Sim | Sim | Não |
| Cofre de acessos | Consultar | Consultar (base: lista de acessos, sem credenciais) | Incluído | Incluído | Incluído | Incluído | Incluído |
| Cofre de acessos | Criar | Registar acessos e credenciais (`acessos.criar`) | Sim | Sim | Não | Não | Não |
| Cofre de acessos | Editar | Editar acessos e credenciais (`acessos.editar`) | Sim | Sim | Não | Não | Não |
| Cofre de acessos | Específica | Revelar e copiar credenciais (com reautenticação) (`cofre.revelar`) | Sim | Sim | Não | Não | Não |
| Cofre de acessos | Específica | Consultar o registo do cofre (`cofre.registo`) | Sim | Não | Não | Não | Não |
| Contas do portal do cliente | Consultar | Ver contas do portal (`portal.consultar`) | Sim | Sim | Sim | Não | Não |
| Contas do portal do cliente | Criar | Criar contas do portal (`portal.criar`) | Sim | Sim | Sim | Não | Não |
| Contas do portal do cliente | Editar | Desativar contas e repor palavra-passe (`portal.editar`) | Sim | Sim | Sim | Não | Não |
| Equipa e cargos | Consultar | Ver a equipa e os cargos (`equipa.consultar`) | Sim | Sim | Não | Não | Não |
| Equipa e cargos | Específica | Gerir contas da equipa (`equipa.gerir`), só Administrador | Sim | Não | Não | Não | Não |
| Equipa e cargos | Específica | Criar cargos e editar permissões (`cargos.gerir`), só Administrador | Sim | Não | Não | Não | Não |
| Auditoria | Consultar | Consultar o registo de ações (`auditoria.consultar`) | Sim | Não | Não | Não | Sim (0018) |
| Todas | | Clientes visíveis | Todos | Todos | Só a carteira | Só a carteira | Todos |

As listas do Administrativo e dos cargos antigos reproduzem o acesso que cada perfil tinha antes (teste B05 em `tests/seguranca.test.mjs` continua a passar). Mudança efetiva: o AD (Administrador) ganha obrigações, tarefas, validação de regras e lugar de responsável. Os lugares de responsável mantêm-se: contabilista antigo só como contabilista, técnico antigo só como técnico, Administrador e Administrativo em ambos; cargos novos com `obrigacoes.editar` em ambos.

## Evidências
- `npm run check` (2026-12-15): typecheck sem erros, **193/193 testes**, build ok. Novos: `tests/cargos.test.mjs` (11 testes).
- Homologação: `npx wrangler d1 migrations apply` aplicou só `0017_cargos.sql`; 6 contas sintéticas mapeadas, nenhuma sem cargo. Marcador Time Travel anterior: `0000001a-00000000-00005142-61fe7084c4af7db694e6b63dc38257f2`.
- Regressão remota do RC1 (`.local/qa/maestro/regressao-rc1.mjs`): **33/33**.
- Teste remoto de cargos (`.local/qa/cargos/remoto-cargos.mjs`, log ao lado): **31/31**. Cria um cargo sintético, atribui-o ao auditor sintético, retira permissão com a sessão aberta, repõe o cargo antigo e elimina o cargo. Deixou duas tarefas sintéticas "QA cargos: ..." no primeiro cliente.
- Assets servidos iguais ao commit `38691fc` (sha256 de `app.js`, `perfis.js`, `styles.css`).
- Visual no ensaio local (Worker real sobre D1 em memória, contas `@ensaio.test`), capturas em `screenshots/`:

| Captura | O que mostra |
|---|---|
| `cargos-1280-cargos-lista.jpg` | Lista: Administrador (Sistema, Todas, 2 contas), Administrativo 24 de 28, Contabilista (antigo) 16 de 28 |
| `cargos-1280-editor-antes-ajuste-largura.jpg` | Defeito encontrado: matriz transbordava a 1280 px (corrigido com larguras fixas) |
| `cargos-1280-novo-cargo-erro-nome.jpg` | Adicionar cargo: matriz completa, erro de nome com foco e `aria-invalid` |
| `cargos-1280-utilizadores-cargo-alterado.jpg` | Coluna Cargo e aviso "Cargo alterado" após atribuir |
| `cargos-375-editor-antes-correcao-lista.jpg` | Defeito encontrado: segunda ação específica caía na coluna do rótulo (corrigido) |
| `cargos-375-matriz-acoes-especificas.jpg` | 375 px: cada área em bloco, rótulo da ação à esquerda |
| `cargos-800-utilizadores-coluna-cargo.jpg` | Separador Utilizadores com o AD como Administrador |

- Teclado e foco (verificado no navegador): setas, Home e End mudam de separador e mantêm o foco; abrir o editor foca o título; guardar devolve o foco ao botão do cargo; erro foca o campo; as permissões exclusivas aparecem desativadas com "Só Administrador".
- Com o cargo novo sem permissões de gestão: menu sem Cofre, Permissões nem Auditoria; atalhos de criação ocultos; `/#/s23-permissoes` mostra "O seu cargo (...) não tem acesso"; API 403 em cargos, equipa, auditoria e criar cliente.

## Estratégia para cargos e contas antigos
- **Homologação (feito):** contas sintéticas CC, TC e AU ficaram nos cargos antigos, com o mesmo acesso. SG e AD no Administrador; AF no Administrativo.
- **Produção:** vazia; a migração cria só Administrador e Administrativo (os cargos antigos só nascem se existirem contas desse perfil).
- **`rd-erp-preview` (dados reais, fora do ar):** não foi tocada. Tem 1 SG ativo e 7 CC/TC desativados. Se um dia receber a 0017, o SG fica Administrador e os 7 ficam nos cargos antigos, desativados, sem perder histórico.
- A coluna `utilizadores.perfil` fica para o histórico; ao mudar de cargo recebe o código equivalente (AD, AF, CC, TC, ou AU para cargos novos, que não dá acesso por si). O registo das obrigações mantém o código nos cargos iniciais e passa a guardar o nome nos cargos novos.

## Decisão do Luiz sobre a equipa real (2026-12-15)
- Só Administrador e Administrativo no início; outros cargos e ajustes de permissões depois, pelo painel. Gestão de cargos exclusiva do Administrador.
- Contas antigas da preview preservadas; preview não reativada; nada convertido ou ativado automaticamente.
- Entrada de pessoas reais: confirmar identidade e atribuir um dos dois cargos, sem presumir quem é Administrador.
- Aplicado no Worker (`8bed2cb`, homologação `3ecbcb1f`): cargos antigos não se atribuem a contas novas nem a outras contas (422). Check 194/194, regressão remota 33/33, teste remoto de cargos 32/32.

## Decisões pendentes para o Luiz
1. ~~Matriz inicial do Administrativo~~: **confirmada pelo Luiz em 15/12** (DECISIONS.md).
2. ~~Conferência com o mockup aprovado~~: **feita pelo Luiz em 15/12; tela aprovada.** Nota original: não estava visível nesta sessão; a interface segue a descrição do pedido. Confirmar a disposição.
3. ~~Auditor e Auditoria (antiga D2)~~: **sim, decidido em 15/12.** Migração `0018` acrescenta `auditoria.consultar` ao Auditor (antigo), auditada; `4b46649`, homologação `d7a532f6`.
4. ~~Administrativo e o ecrã de cargos~~: **não, decidido em 15/12; fica como está.** Nota original: a API deixa o Administrativo ver cargos, mas o menu só mostra o S23 a quem gere.

## Bloqueadores e riscos restantes
- Nenhum para os cargos; todas as decisões tomadas.
- Evidência da 0018: check 194/194; homologação `d7a532f6` (tag `cargos-4b46649`), marcador Time Travel antes da 0018 `0000001c-00000000-00005142-6552e8cd6dc2022f118ed2feca9dc463`; regressão remota 33/33 (expectativa do Auditor na Auditoria passou de 403 a 200); teste remoto de cargos 32/32; assets servidos iguais ao commit.
- Módulo de leads (oculto no MVP) ainda decide pelo perfil antigo; volta a precisar de permissões se for reativado.
- Validação fiscal por contabilista certificado continua por fazer (herdada do RC1).
