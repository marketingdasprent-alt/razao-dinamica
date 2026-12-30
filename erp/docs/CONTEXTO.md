Estado: Confirmado
# Contexto: ERP Razão Dinâmica
Atualizado: 2026-12-17 · branch `mvp/ux10-ajustes` (a partir de `mvp/integracao`) em `C:/dev/razao-dinamica/erp` · último commit de código `13f305e`, publicado em homologação

## Objetivo atual
Cargos e permissões editáveis (RD-CARGOS-01) sobre o candidato RC1, em homologação para validação do PO (Luiz). Tela de cargos aprovada pelo Luiz em 15/12 e matriz do Administrativo confirmada. RC1 **não aprovado** pelo Luiz em 15/12 (D5): pediu ajustes de UI/UX e conferência de todos os fluxos, só em computador (telemóvel suspenso até ordem dele); D1 a D4 resolvidas. Dados só sintéticos; produção, `rd-erp-preview` e CRM intocados.

## Publicação atual em homologação (2026-12-17, 14:25)
- Autorização: Luiz, para incluir as alterações locais antes de validar. Código `13f305e`, tag `ux10-13f305e`, versão `be9135b2-08f8-4942-a405-13040e3895af`. Sem push para GitHub.
- Entrou: seis indicadores em O meu trabalho, sinais nos cantos do Mapa, arrastar tarefas no quadro e ajuste dos painéis. Só `backoffice/` e testes; sem alterações no Worker nem migrações.
- Check em cópia limpa do commit: tipos, 297/297 testes e build. Regressões remotas: RC1 33/33, cofre 24/24, cargos 32/32, D3/D4 12/12. Ficheiros servidos iguais ao commit.
- Versão candidata à validação do MVP pelo Luiz (issue ENG-7 no Linear). Reverter: `npx wrangler rollback 4cfe8a3b-7d82-4a4b-b09a-9edfb7acf7bd -c wrangler.homolog.jsonc`.
- Fora desta versão: o redesenho de Permissões e cargos, em curso e por gravar em `backoffice/app.js` e `backoffice/styles.css`.

## Publicação anterior em homologação (2026-12-17, 10:29)
- Autorização: Luiz, «5- sim», para commit e homologação. Código `80eec8e8a2ac47bd3a6855fd687e426a93647888`; tag local e Cloudflare `ux10-80eec8e`. Sem push para GitHub.
- Versão ativa a 100%: `4cfe8a3b-7d82-4a4b-b09a-9edfb7acf7bd`, confirmada na lista de deployments. Endereço: https://rd-erp-homolog.marketing-dasprent.workers.dev.
- D1 `rd-erp-homolog`: marcador Time Travel ANTES das migrações 0021/0022: `0000004c-00000000-00005144-5d96fe151b41c1def4c54400e85d4b9f`. Guardado antes de qualquer migração; sujeito ao prazo de retenção da D1.
- Aplicadas apenas `0021_primeiro_mes.sql` e `0022_base_obrigacao.sql`, com `wrangler -c wrangler.homolog.jsonc`, sem reaplicar semente. Conferência: 6/6 clientes com `primeiro_mes=2026-11`, 39 eventos antes e depois, `foreign_key_check` sem resultados.
- Worker publicado com o mesmo ficheiro de homologação; cron diário `0 5 * * *` (05:00 UTC) confirmado pelo deploy. A execução agendada ainda não foi observada.
- Regressões remotas executadas após o deploy, exclusivamente com dados sintéticos: RC1 **33/33**, cofre **24/24**, cargos **32/32**, D3/D4 **12/12**, zero falhas. Scripts existentes em `C:/Users/Luiz Denkil/Documents/ChatGPT/RAZAODINAMICA/projeto/erp/.local/qa/` (maestro, ux05, cargos, d3d4); código publicado a partir de `C:/dev/razao-dinamica/erp`.
- O teste de cargos repõe o cargo Administrativo e elimina o cargo temporário, deixando duas tarefas sintéticas «QA cargos». D3/D4 deixa o pedido de teste cancelado. Cofre repõe as opções de exigência de palavra-passe.
- Check local anterior do responsável pelo commit: tipos, 274/274 testes e build aprovados; não repetido nesta publicação. RD-UX-10 e RD-FLUXOS-01 fases 0 e 1 agora publicados. Fecho mensal real permanece pendente; não incluído como fluxo operacional.
- Produção, `rd-erp-preview` e CRM intocados. Nenhuma falha de migração ou passo de publicação saltado.

## Feito nesta frente
- RD-UX-10 (publicado em 2026-12-17 no commit `80eec8e`): sistema de composição único para todos os ecrãs (bloco "Sistema de composição (RD-UX-10)" no fim de `backoffice/styles.css`; `superficie()` e `vazio()` em `app.js`). Cartões da mesma linha alinhados, listas até ao fundo com contagem, estados vazios com contexto, textos e controlos maiores. Substitui a regra de altura da RD-UX-09 e retira as camadas RD-UX-06 a 09 do CSS. Sem alterações no servidor. Padrões, resumo por ecrã e limitações em `docs/RD-UX-10/README.md`.
- RD-FLUXOS-01, fase 0 (publicada com a fase 1 em 2026-12-17 no commit `80eec8e`): (1) pedir documentos no Mapa e no detalhe da obrigação cria um pedido real e ligado à obrigação; (2) cada cliente tem um primeiro mês a tratar, obrigatório, e nada é gerado antes dele (migração `0021_primeiro_mes.sql`, clientes existentes com 2026-11; `preparar-producao.mjs` passa a exigir `--primeiro-mes=AAAA-MM`; CSV com coluna `primeiro_mes`); (3) pedidos recebidos por validar contam no Painel e entram em Prioridades de O meu trabalho. Testes 235/235 e build; visto no ensaio local. Proposta completa e fases seguintes em `docs/RD-FLUXOS-01/README.md`.
- RD-UX-09 (2026-12-15, só local, sem commit nem publicação): Painel e O meu trabalho redesenhados e restantes menus com menos texto e cartões à medida do conteúdo. Check 227/227; medido a 375, 1280 e 1680 px, claro e escuro, com muitos, poucos e nenhuns dados. O Luiz avalia ecrã a ecrã. Resumo por ecrã, regras de dados e limitações em `docs/RD-UX-09/README.md`.
- Cronómetro em janela flutuante própria (Document Picture-in-Picture, Chrome e Edge): fica por cima dos outros programas, muda de ecrã, reduz e expande. Noutros navegadores abre o painel na página, agora arrastável. Usar o cronómetro deixou de apagar um formulário a meio. Check 227/227; percurso visto no Chrome, no ensaio local. A janela fecha ao recarregar ou fechar o separador do ERP (limite do navegador); o tempo continua no servidor. Homologação anterior `bccbda50` (tag `pip-c663f98`); regressões remotas 33/33, 24/24, 32/32 e 12/12.
- Horas: vista Resumo do mês por cliente e por tarefa, com CSV, e tempo em tarefas concluídas pelo formulário do Registo de horas. Check 227/227, visto em 1280 e 375 px no ensaio local. Homologação anterior `bae8d9ef` (tag `horas-1e02ec0`); regressões remotas 33/33, 24/24, 32/32 e 12/12.
- Decisões da RD-UX-06 (`efb814a`): as 5 foram tomadas pelo Luiz e aplicadas. Check 226/226, sem migrações. Homologação anterior `e3104e70` (tag `ux06d-efb814a`); regressões remotas 33/33, 24/24, 32/32 e 12/12. Detalhe em `docs/RD-UX-06/README.md`.
- Junção (`efc8232`): a RD-UX-08, que estava no clone `Documents/ChatGPT/RAZAODINAMICA/projeto`, recebeu o trabalho feito no mesmo dia em `C:/dev/razao-dinamica` (`mvp/integracao`, `07812fa`). Homologação anterior `3a5bf9f8` (tag `juncao-efc8232`), sem migrações novas. Check 225/225; regressões remotas RC1 33/33, cofre 24/24, cargos 32/32, D3/D4 12/12. Entrou:
  - `a83a3fe`: agenda, painel e O meu trabalho mostram todos os prazos do mês (`periodosComPrazos` em `perfis.js`).
  - `d19896b`: editar uma credencial já não apaga os campos deixados em branco.
  - `f82aff7`: acesso revogado não mostra a senha no cofre e a tentativa fica auditada.
  - `9a57eca`: página Regras fiscais (`#/regras-fiscais`), para confirmar cada prazo uma vez; valida quem tiver a permissão `obrigacoes.regras` no cargo.
  - `efc8232`: Regras fiscais segue os ecrãs fixos e a paginação por grupos do cofre (`pgAplicar` em `app.js`); teste de jornada integrada.
  - Na homologação há 18 regras: 15 validadas em 15/12 **só como teste** (nota em cada uma), 3 sem data confirmada. A tabela é imutável: para registar ali a validação real da mesma versão é preciso uma base nova ou repor a D1 no ponto anterior (`wrangler d1 time-travel`, marcador `0000003f-00000000-00005142-e78e72f7b9de9b8b05cf858a34525f92`, prazo limitado; apaga o que foi gravado depois).
- RD-UX-08 (`d222080`, `a62d14e`): listas em páginas ajustadas à altura (`paginarListas` em `app.js`) e ficha do cliente sem rolagem, a partir de 1180 px. Homologação anterior `cc0394d7` (tag `ux08-a62d14e`), check 205/205, regressões remotas ok. O Luiz confirmou as páginas em 2026-12-15 e pediu que a pesquisa procure em todas e abra na primeira. Detalhe em `docs/RD-UX-08/README.md`.
- RD-UX-07 (`0597ec1`): ecrãs estáticos a partir de 1180 px; só as listas rolam, dentro do quadro (bloco RD-UX-07 no fim de `backoffice/styles.css`, por `data-ecra` no `<main>`; `posicoesListas` em `app.js` mantém a posição ao repintar). Homologação `6dd38dfa` (substituída). Aprovado pelo Luiz em 2026-12-15, com pedido de ajustes tratado no RD-UX-08. Detalhe em `docs/RD-UX-07/README.md`.
- RD-UX-06 (`e7a1583`): conferência dos fluxos por perfil e correção dos defeitos claros. Homologação anterior `f0e4be5c` (tag `ux06-e7a1583`), check 205/205, regressões remotas 33/33, 32/32, 12/12 e 24/24. Detalhe e decisões pendentes em `docs/RD-UX-06/README.md`.
- RD-UX-05 (`a7eb5d5`): busca rápida de credenciais em O meu trabalho (`bcPainel` em `backoffice/app.js`, `procurar` em `worker/cofre.mjs`) e opção por conta `exigir_palavra_cofre` (migração 0020, ligada por omissão). Homologação anterior `e7d83220` (tag `ux05c-e6cc993`, utilizador e senha lado a lado, sem a faixa de avisos no dashboard, a pedido do Luiz; os avisos continuam na lista completa e no Painel), check 205/205, remotos 24/24, 33/33, 32/32 e 12/12. Detalhe em `docs/RD-UX-05/README.md`.
- RD-UX-04 (`bfe1069`, `c4c2fd5`): O meu trabalho é um dashboard de operação no modelo do Painel, com a fila completa em `?f=`; cronómetro global na barra do topo com painel flutuante (`cronoMontar`, `cronoSincronizar`, `aLadoTrabalho` em `backoffice/app.js`). Homologação anterior `316a6560` (tag `ux04b-c4c2fd5`), check 196/196, regressão remota 33/33. Detalhe em `docs/RD-UX-04/README.md`.
- Cargos (`38691fc`): `migrations/0017_cargos.sql`, `worker/permissoes.mjs` (catálogo, cargos iniciais, `podeLer` por âmbito), `worker/cargos.mjs` (criar, editar com versão, eliminar sem contas, atribuir). Todas as rotas verificam a permissão lida do cargo a cada pedido.
- Administrador de sistema imutável; gerir contas e cargos só por ele; ninguém muda o próprio cargo; nunca zero Administradores ativos. Mudar o cargo termina as sessões da conta.
- Divergência do AD corrigida: AD é Administrador em obrigações, tarefas e carteira.
- S23 com separadores Utilizadores e Cargos e permissões (`backoffice/app.js`, fim do ficheiro); menu e atalhos seguem as permissões (`backoffice/perfis.js`: `papelDoCargo`, `REQUER_PERM`).
- `npm run check`: 196/196, typecheck e build ok. Homologação anterior `087d61cd` (tag `d3d4-c7c2a75`, inclui cargos e 0018/0019); regressão remota 33/33; cargos `.local/qa/cargos/remoto-cargos.mjs` 32/32; D3/D4 `.local/qa/d3d4/remoto-d3d4.mjs` 12/12.
- Equipa real (decisão de 15/12): só Administrador e Administrativo; cargos antigos não se atribuem (422); contas da preview preservadas, preview não reativada; ao autorizar pessoas reais, confirmar identidade e atribuir um dos dois cargos.
- Relatório, matriz resultante e capturas: `docs/RD-CARGOS-01/RELATORIO.md`. RC1 anterior: `docs/RD-QA-01/RELATORIO.md`.

## Em aberto / próximo passo
- RD-UX-10: publicada com autorização do Luiz; aguarda validação da versão em homologação.
- RD-UX-09: avaliação do Luiz por ecrã, depois commit e homologação quando ele pedir. O desenho aprovado do Painel não chegou (vieram duas imagens iguais de O meu trabalho); foi feito pela especificação escrita.
0. RD-UX-04 (dashboard O meu trabalho) e RD-UX-05 (busca de credenciais) aprovados pelo Luiz em 15/12.
1. D5 do RD-QA-01: RC1 não aprovado em 15/12. As 5 decisões da RD-UX-06 estão aplicadas e publicadas; falta a nova validação do PO.
2. P3 abertos do RD-QA-01: A-7a, C1-5, C2-4, D-7 a D-14.
3. Validação fiscal das regras por contabilista certificado: não feita (a da homologação é de teste); obrigatória antes de produção.
4. Plano do Luiz (15/12): testar na homologação com dados reais e depois subir para produção. Antes de carregar dados reais: base limpa, proteção de acesso e campos do RGPD preenchidos.
5. RGPD: minutas aprovadas pelo Luiz em 15/12; faltam os campos "A PREENCHER PELO GABINETE" (`docs/legal/`).
6. Conta, domínio e local da chave do cofre: o Luiz diz já ter; por indicar. A chave nunca vai por chat.

## Decisões recentes
- 2026-12-15: palavra-passe do cofre por utilizador, ligada por omissão (DECISIONS.md).
- 2026-12-15: O meu trabalho simplificado e cronómetro só na barra do topo (DECISIONS.md).
- 2026-12-15: D3 (ecrã fora do menu do cargo não abre por URL) e D4 ("Concluir sem anexo" auditado; validar exige documentos), `c7c2a75`, homologação `087d61cd` (DECISIONS.md, `docs/RD-QA-01/RELATORIO.md`).
- 2026-12-15: Auditor (antigo) consulta a Auditoria (migração 0018); S23 continua só para quem gere (DECISIONS.md).
- 2026-12-15: tela Cargos e permissões aprovada após conferência com o mockup (DECISIONS.md).
- 2026-12-15: matriz inicial do Administrativo confirmada (DECISIONS.md).
- 2026-12-15: cargos editáveis como exceção ao congelamento (DECISIONS.md). Equipa real só com Administrador e Administrativo; cargos antigos ficam só com as contas que já os tinham.
- Cada publicação leva `--tag` e `--message` com o commit, a partir de árvore limpa.

## Armadilhas conhecidas
- Portal: antes de abrir contas a clientes reais, atualizar os estados dos dois últimos meses de referência; o que estiver Pendente com prazo passado aparece ao cliente como "Prazo ultrapassado".
- `scripts/ensaio-ux.mjs` descarta os campos extra dos erros (`reautenticar`), por isso o modal da palavra-passe não abre nesse ensaio; o Worker real devolve-os.
- `migrations/0017_cargos.sql` é gerada a partir de `INICIAIS` em `worker/permissoes.mjs`; o teste `migração 0017` falha se divergirem. Mudar a matriz inicial exige nova migração, não editar a 0017.
- Conta sem cargo não tem permissões (falha fechada). Sessões montadas à mão em testes precisam de `acessoDe` (ver `tests/obrigacoes-regras.test.mjs`).
- `POST /api/utilizadores` exige `cargo`; o perfil antigo só é aceite por `criarUtilizador` (sementes e testes).
- Leads (oculto) ainda decide pelo perfil antigo.
- Marcadores Time Travel da D1 de homologação: antes da 0020 `00000028-00000000-00005142-7cd667471e11b92891d6dd469b1c32d0`; antes da 0019 `0000001d-00000000-00005142-6a4d6068d8035a2ace9bce6877d53f6e`; antes da 0018 `0000001c-00000000-00005142-6552e8cd6dc2022f118ed2feca9dc463`; antes da 0017: `0000001a-00000000-00005142-61fe7084c4af7db694e6b63dc38257f2`.
- Não reaplicar a semente na D1 de homologação. Credenciais fictícias em `.local/remoto/homolog-contas.txt` (fora do git). O teste remoto de cargos deixou duas tarefas "QA cargos: ..." no primeiro cliente.
- Fins de linha mistos (`app.js`, `styles.css`, vários `worker/*.mjs`): editar sem converter (o `sed -i` do Git Bash converte).
- O Cloudflare devolve 403 (1010) ao User-Agent padrão do Python; os scripts de QA usam UA próprio.
- Há dois clones com um ramo `mvp/integracao`. Só o de `C:/dev/razao-dinamica` tem a junção: trabalhar e publicar a partir dele. O de `Documents/ChatGPT/RAZAODINAMICA/projeto` parou em `6879d3e`, mas guarda em `.local` as contas e os scripts de regressão remota. O ramo anterior à junção está em `backup/integracao-antes-juncao-2026-12-15`. Nunca copiar `.local` ou a D1 da preview real.

## Pendente do cliente
- Decisões do RD-CARGOS-01 e do RD-QA-01; validação fiscal pelo CC.
