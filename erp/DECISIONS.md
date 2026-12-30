Estado: Confirmado
# Decisões do ERP
Decisões locais de implementação e limites da primeira fatia.

- **DR-19, 2026-12-11.** O ERP fica em `erp/` no repositório existente `marketingdasprent-alt/razao-dinamica`. O operador autorizou trabalho local e pediu a preservação do site e do CRM.
- **Primeira fatia.** React, TypeScript, Vite e Tailwind v4 com prefixo `tw:`. Usar a versão de Vite compatível com o plugin Tailwind desta aplicação.
- **Dados sintéticos.** O armazenamento no navegador serve exclusivamente para o ensaio local. A primeira migration com dados reais exige identidade e políticas RLS testadas.

- **RD-UX-02, 2026-12-11.** Agrupar o backoffice em cinco áreas, conservar as rotas S01–S32 e usar Agenda como entrada da rota S10. O meu trabalho agrega as entidades existentes. [Mapa de navegação](docs/RD-UX-02/03_NAVIGATION_MAP.md)

## 2026-12-11: MVP real em Cloudflare Workers + D1
Decisão do Luiz: Workers + D1 em vez de Supabase; manter o front-end JS e trocar a camada de dados. Consequência: autenticação, sessões e permissões ficam no Worker (sem RLS), com testes obrigatórios por perfil e carteira. OVERRIDE da stack padrão (Supabase com RLS); compensado por permissões verificadas no servidor em cada pedido e auditoria só de inserção.

## 2026-12-14: Administrativo (AF) com escrita na carteira e no cofre
Decisão do Luiz: o Administrativo (AF) grava clientes em qualquer carteira e guarda credenciais no cofre, tal como o Sócio-gerente (SG). SG e AF também podem ser responsáveis (contabilista ou técnico) de um cliente. O registo do cofre continua só para SG. Coberto por `tests/clientes.test.mjs` e `tests/cofre.test.mjs`.

## 2026-12-14: Administrativo com gestão total, MFA retirado
Decisão do Luiz: o Administrativo (AF) vê e gere toda a plataforma (clientes e avença, obrigações, tarefas e horas de todos, cofre, contratos, honorários, rentabilidade, equipa, integrações, configurações). Fica de fora: criar contas da equipa, editar permissões e consultar o registo de ações. Tudo o que é gravado fica na tabela `auditoria`; o Administrador (SG) consulta em Auditoria (`GET /api/auditoria`, só leitura, últimos 500 eventos, sem campos sensíveis). O ecrã de verificação em dois passos (MFA) do protótipo e as referências a MFA em Configurações, Permissões e no pedido de acesso foram retirados. Risco aceite: sem segundo fator, uma palavra-passe roubada dá acesso total a um perfil AF; mitigado pelo bloqueio por falhas, limite de revelações por hora e auditoria. Testes em `tests/administrativo.test.mjs`.

## 2026-12-14: Cofre em consulta rápida, sem justificação
Decisão do Luiz: o cofre funciona como o Realize. Lista agrupada por plataforma com o utilizador visível e a senha mascarada, com botões ver e copiar. Deixa de haver justificação obrigatória e o ecrã intermédio "Revelar". Cada carregamento de senha fica em `auditoria` (`acesso.revelado`, com `motivo` ver ou copiar) e abrir o cofre regista `cofre.consultado` com o número de utilizadores carregados. Anula a justificação obrigatória da fase 5. O teto por utilizador passa de 20 para 300 senhas por hora, só como travão contra extração em massa (invisível no uso normal). Risco aceite: sem segundo fator nem justificação, a proteção é a palavra-passe, o teto horário e o registo consultado pelo Administrador.

## 2026-12-14: Honorários e Rentabilidade fechados ao Administrativo até decisão
Divergência: a matriz mostrada no ecrã Permissões nega Honorários e Rentabilidade ao Administrativo (AF); a entrada "Administrativo com gestão total" acima concede. Por instrução do Luiz (pedido RD-UX-03), vale a regra mais restritiva até ele decidir: ecrãs e menu fechados ao AF (`FINANCAS` em `backoffice/perfis.js`). Não há endpoint próprio destes módulos; a avença do cliente e as horas de todos continuam acessíveis ao AF pela API, como decidido antes. Reverter: `FINANCAS = GESTAO`.

## 2026-12-14: Entrada por perfil e período de trabalho
O Administrativo entra em O meu trabalho; o Administrador no Painel. O período por defeito é o mês anterior ao de hoje (Europe/Lisbon), porque os prazos do período M caem em M+1 e M+2; o ecrã diz o período e oferece Mês atual. Módulos sem dados reais (contratos, honorários, documentos, pedidos, leads, equipa, relatórios, integrações) saem do menu em modo real e mostram indisponibilidade por endereço direto. Configurações em modo real ficam só de consulta: não há gravação no servidor.

## 2026-12-14: Ficha do cliente sem comunicação nem segurança; histórico em aba própria
Decisão do Luiz: CRM e ERP devem ser uma base única de controlo (clientes ativos e leads); a comunicação com o cliente não pertence à ficha. Saíram da ficha os cartões Comunicação com o cliente, Notificações e preferências, Segurança e registos e Acessos do cliente (contas do portal, que no MVP só repetiam os emails já mostrados em Contactos). A aba passou a "Acessos" e mostra só as credenciais das plataformas oficiais (cofre). O Histórico passou a aba própria. Os links antigos `tab=acessos-e-comunicacao` e `tab=comunicacoes` abrem Acessos. Os ecrãs do portal do cliente (S28 a S32) continuam no protótipo, sem alteração.

## 2026-12-14: Dados complementares do cliente num campo JSON
Morada, sítio web, regime de IRC, representante legal e detalhes da empresa gravam-se em `clientes.dados` (JSON, `migrations/0010_clientes_dados.sql`) em vez de doze colunas opcionais. Omitidos mantêm o valor anterior (CSV e versões antigas do formulário). "Cliente desde" passou a editável (ano).

## 2026-12-14: Convenção de nomes para separação automática de documentos
Proposta: `cliente_tipo_mês_ano` (ex.: `razao_dinamica_iva_12_26.pdf`), com NIF no lugar do nome, trimestre `t4` ou ano com quatro algarismos. `worker/documentos-nome.mjs` classifica cliente, tipo, pasta e período; nomes fora da convenção são recusados com motivo. Carregamento implementado no mesmo dia (entrada seguinte).

## 2026-12-14: ERP é a base única; documentos no R2
Decisão do Luiz: o ERP (D1) é a base única de clientes e leads; o CRM em Supabase deixa de ser a fonte quando os leads forem migrados (por fazer). Autorizado o armazenamento de documentos no R2. Ficheiros em `rd-erp-docs` (binding `DOCS`), metadados em `documentos` (`migrations/0011_documentos.sql`). Regras: só PDF, imagem, Excel, Word, CSV e XML até 15 MB, assinatura do conteúdo conferida, mesmo ficheiro não entra duas vezes no mesmo cliente, descarga sempre como anexo e auditada (`documento.carregado`, `documento.descarregado`), auditor só consulta, técnico só na sua carteira. Ficheiros fora da convenção de nome são recusados (sem escolha manual de cliente nesta versão).

## 2026-12-14: Leads no ERP e formulário do site no Worker
Os leads passam para a D1 (`leads`, `lead_notas`) com os estados do CRM. O site grava por `POST /api/publico/lead`, a única rota sem sessão que escreve: só cria, nunca lê, exige consentimento, aceita só as origens do site e limita envios por IP (guardado como hash) e no total. Converter um lead cria o cliente pelas regras da carteira e liga-o ao lead. Leitura para Administrador, Administrativo, Contabilista e Auditor; o Técnico não vê leads. O Supabase só é desligado depois da segunda importação (passos em `docs/PRODUCAO.md`). WhatsApp e notificações ficam fora desta fatia.

## 2026-12-14: RD-MVP-01 sem MFA e com dados reais na pré-visualização
Parcialmente substituída por "Cloudflare Access adiado; preview fora do ar" (a preview já não está acessível).
Decisão do Luiz: o 2.º fator dos utilizadores sai do âmbito inicial do MVP (confirma "MFA retirado"). Os 40 clientes e as 105 credenciais reais ficam na pré-visualização `rd-erp-preview`, usada só pelo Luiz para testes. Risco aceite: quem obtiver o endereço e uma palavra-passe acede às credenciais; mitigado pelo bloqueio por falhas, teto de revelações por hora e auditoria. Reavaliar antes de dar contas a outras pessoas.

## 2026-12-14: RD-MVP-01, escopo definitivo (D01 a D09)
Aprovado pelo Luiz: oito módulos (painel, carteira, obrigações, tarefas e horas, documentação, cofre, comunicação na ficha, portal mínimo). D01: dados reais mantêm-se na pré-visualização (40 clientes, 105 credenciais); a restrição por Cloudflare Access foi depois adiada e a preview desligada (entrada seguinte). D02: portal mínimo (identidade, isolamento, pedidos, entrega, estado das obrigações). D03: esconder Leads, Contratos, Honorários, Rentabilidade, equipa avançada, relatórios, integrações e ecrãs de referência, sem apagar código; Horas ficam. D04: Fecho mensal sai do menu e da agenda. D05: Comunicação volta à ficha. D07: regras fiscais só depois de validadas por um CC. D08: registo de horas obrigatório. D09: sem MFA nativo; proteção na infraestrutura. Contratos e migrations reservadas em `docs/MVP_BACKLOG.md`.

## 2026-12-14: Cloudflare Access adiado; preview fora do ar
Decisão do PO: adiar Zero Trust e Access. A proteção externa fica como bloqueador pendente (S0, `PRODUCTION_GATE.md`), sem travar o desenvolvimento local. A preview `rd-erp-preview` foi desligada da internet (workers.dev e URLs de versão) e só volta a ligar em períodos de teste combinados com o Luiz. Sete contas provisórias nunca usadas desativadas de forma reversível. Produção não é publicada com bloqueadores críticos pendentes.

## 2026-12-14: Leads do site preservados; reautenticação do cofre mantida
Decisão do PO: o ecrã Leads fica escondido nesta sprint (D03), mas a integração com o site institucional (`POST /api/publico/lead`) continua ativa e a gravar. A reautenticação com a palavra-passe antes da revelação de credenciais (B03) faz parte do MVP e não é afetada pela retirada do MFA nativo (D09). A preview só volta a estar pública com proteção adequada; testes remotos usam um ambiente separado com dados sintéticos (B09).

## 2026-12-14: Supabase Storage para documentos do MVP
Decisão definitiva do PO: Workers e D1 continuam como núcleo, com autenticação, sessões, autorização e auditoria no Worker. Supabase é usado exclusivamente para objetos documentais, por adaptador substituível (`worker/armazenamento.mjs`). Substitui a escolha de R2 para esta entrega. Homologação usa projeto e bucket privados separados e dados sintéticos; produção e preview não são alteradas. Chave de backend nunca no browser. O acesso pelo segredo do servidor contorna RLS: o Worker verifica a carteira antes de servir cada documento; bucket privado e ausência de políticas públicas recusam acesso direto. Segredos, sessão e cofre são independentes por ambiente. Não contratar plano pago sem autorização.

## 2026-12-15: Cargos e permissões editáveis (exceção ao congelamento do RD-MVP-01)
Pedido do Luiz: o acesso da equipa passa a depender de cargos editáveis pelo Administrador, em vez dos perfis fixos SG, CC, TC, AF, AD e AU. Cargos iniciais: Administrador (de sistema, com todas as permissões, imutável) e Administrativo; as contas CC, TC e AU ficam em cargos antigos que preservam o acesso anterior até o Luiz decidir o seu destino. O Worker verifica a permissão do cargo em cada pedido (`worker/permissoes.mjs`); gerir contas e cargos é exclusivo do Administrador; nunca fica zero Administradores ativos. A coluna `perfil` fica para o histórico. Corrige a divergência do AD. Detalhe e decisões pendentes em `docs/RD-CARGOS-01/RELATORIO.md`.

## 2026-12-15: Equipa real só com Administrador e Administrativo
Decisão do Luiz: a equipa real começa só com os cargos Administrador e Administrativo; o gabinete cria outros cargos e ajusta permissões depois, pelo painel. Gerir cargos e permissões continua exclusivo do Administrador. As contas antigas da `rd-erp-preview` ficam preservadas: a preview não é reativada e nenhuma conta é convertida ou ativada automaticamente. Quando a entrada de pessoas reais for autorizada, confirma-se a identidade e atribui-se um dos dois cargos, sem presumir quem será Administrador. O Worker recusa atribuir cargos antigos a contas novas ou a outras contas (`8bed2cb`).

## 2026-12-15: Matriz inicial do Administrativo confirmada
Decisão do Luiz: as permissões iniciais do Administrativo ficam como implementadas (`INICIAIS.administrativo` em `worker/permissoes.mjs`, tabela em `docs/RD-CARGOS-01/RELATORIO.md`), incluindo revelar credenciais, validar regras fiscais, avença e contas do portal. Ajustes futuros fazem-se pelo painel, pelo Administrador.

## 2026-12-15: Tela Cargos e permissões aprovada
O Luiz conferiu a tela com o mockup aprovado e aprovou-a (homologação `3ecbcb1f`, commit `8bed2cb`). A aprovação cobre os cargos e permissões; a aprovação do RC1 (D5 do RD-QA-01) continua pendente.

## 2026-12-15: Auditor consulta o registo de ações; S23 fica só para quem gere
Decisões do Luiz sobre as opções 3 e 4 do RD-CARGOS-01: (3) sim, o cargo Auditor (antigo) passa a consultar o registo de ações, pela migração `0018_auditor_auditoria.sql`, auditada como `cargo.permissoes_alteradas` (`4b46649`); (4) não, o Administrativo continua sem o ecrã Cargos e permissões no menu. Resolve a D2 do RD-QA-01.

## 2026-12-15: D3 rotas por URL e D4 pedido concluído sem anexo
Decisões do PO sobre o RD-QA-01. D3: em modo real, um ecrã fora do menu do cargo não abre por URL (mostra "Sem permissão" com volta ao início); a autorização continua no Worker em cada operação. D4: validar um pedido exige documentos ligados; sem documentos, só pela ação explícita "Concluir sem anexo", que deixa o pedido como "Concluído sem anexo" (estado `validado` com `sem_anexo = 1`, migração 0019), aceita uma nota opcional e fica na auditoria como `pedido.concluido_sem_anexo`. Reabrir limpa a marca. Commit `c7c2a75`, homologação `087d61cd`.

## 2026-12-15: O meu trabalho simplificado e cronómetro global
Pedido do Luiz: O meu trabalho deixa de empilhar cartões e passa a indicadores, uma fila única e avisos ao lado. O cronómetro sai dos ecrãs e passa a um ícone junto do tema, com painel flutuante disponível em qualquer ecrã da equipa. Sai o bloco "Comece por aqui" do RD-UX-03, por repetir a fila. Commit `bfe1069`, homologação `cf3bba8d`. Detalhe em `docs/RD-UX-04/README.md`.

## 2026-12-15: O meu trabalho segue o modelo do Painel
Pedido do Luiz, depois de não aprovar a fila única: O meu trabalho usa os blocos do Painel com conteúdo de operação (o que fazer hoje), sem dados de gestão. A fila completa fica em segundo nível. Commit `c4c2fd5`, homologação `316a6560`. Aprovado pelo Luiz em 2026-12-15 (homologação `e7d83220`); não abrange o RC1.

## 2026-12-15: Palavra-passe do cofre por utilizador, ligada por omissão
Decisão do Luiz: cada conta tem a opção "Exigir palavra-passe para consultar credenciais", alterada só por quem gere contas. Valor inicial ligado (1) para contas atuais e novas, para manter a reautenticação já existente (validade de 15 minutos, bloqueio após 5 falhas). Desligar dispensa só a palavra-passe; permissão, carteira, limite e auditoria mantêm-se. Salvaguarda de implementação: desligar pede a palavra-passe do Administrador. A pesquisa é auditada sem o termo, para não guardar uma senha colada por engano. Coberto por `tests/cofre-busca.test.mjs`. Reverter: ligar a opção em todas as contas. Aprovado pelo Luiz em 2026-12-15, após a publicação em homologação; não abrange o RC1.

## 2026-12-15: Cinco decisões da RD-UX-06
Decisões do Luiz: código do mapa "EA" em vez de "AT"; no portal, documentos em falta sem pedido pedem contacto com o gabinete e prazos passados aparecem como "Prazo ultrapassado"; criar tarefa mantém o ecrã de origem; filtros imediatos no cofre (auditoria mantém o botão); Carteira e ficha sem ícone no cabeçalho. Consequência: o portal passa a depender de a equipa manter os estados em dia, porque uma obrigação entregue mas não atualizada aparece ao cliente como atrasada. Commit `efb814a`. Detalhe em `docs/RD-UX-06/README.md`.

## 2026-12-15: horas por cliente e tarefa, regras de teste e RGPD
Decisões do Luiz: (1) resumo mensal de horas por cliente e por tarefa, com CSV; (2) tarefas concluídas aceitam tempo; (3) as 15 regras fiscais com fonte ficam validadas só como teste na homologação, com a validação real a seguir, antes de produção; (4) minutas do RGPD aprovadas, com campos do gabinete por preencher; (5) RC1 ainda não aprovado. O tempo por obrigação continua a passar por uma tarefa ligada a ela.

## 2026-12-15: cronómetro em janela flutuante
Pedido do Luiz: o relógio da barra do topo abre uma janela própria, por cima dos outros programas. Usa Document Picture-in-Picture, sem dependências nem instalação. Consequências: só Chrome e Edge no computador; os navegadores não dão botão de minimizar a esta janela, por isso há "Reduzir"; sem suporte, abre o painel arrastável na página.

## 2026-12-15: estrutura do Painel e de O meu trabalho (RD-UX-09)
Pedido do Luiz: menos texto e menos espaço vazio. O Painel perde o cartão Pendências de documentos, cujos pedidos fora do prazo passam para o indicador Pedidos de documentos. O meu trabalho fica com quatro cartões: Prioridades, Credenciais, A aguardar resposta e Tempo de hoje; Próximos prazos e Tarefas só aparecem com itens que não estejam em Prioridades. Cada cartão tem a altura do conteúdo. O cronómetro da página começa no canto inferior direito; no Chrome e no Edge o relógio do topo continua a abrir a janela flutuante. Escolha de implementação, por validar: como o pedido não tem responsável, "Atribuído a mim" inclui os que a pessoa criou e os dos clientes por que responde.

## 2026-12-16: primeiro mês a tratar por cliente (RD-FLUXOS-01, fase 0)
Aprovado pelo Luiz: a fase 0 e um mês único de arranque para toda a carteira. Cada cliente guarda o primeiro mês de referência a tratar e o gerador ignora os anteriores. É obrigatório ao criar e não tem valor sugerido, porque um mês tardio esconde prazos reais (o IVA de outubro vence em dezembro). Adiar o mês não apaga obrigações existentes. Consequências: migração `0021`, com novembro de 2026 nos clientes já existentes, a confirmar pelo Luiz; a importação de produção recebe o mês por parâmetro.

## 2026-12-16: composição dos ecrãs (RD-UX-10)
Pedido do Luiz: os cartões deixam de encolher até à altura do conteúdo. A área principal ocupa o espaço útil, os cartões da mesma linha partilham topo e fundo e a ficha e os painéis deixam de usar colunas independentes. Substitui a regra "cada cartão tem a altura do conteúdo" da RD-UX-09; o conteúdo e os critérios dos cartões mantêm-se. Consequências: cartões com poucos dados têm folga por dentro, com estado vazio quando não há registos; ecrãs novos usam `superficie()`, `vazio()`, `.painel-grelha` ou `.fc-grelha` em vez de regras próprias.

## 2026-12-17: critério do MVP de 18/12
Decisão do Luiz: o prazo de 18/12/2026 mantém-se e o MVP é a homologação validada por ele, com dados sintéticos. A produção com dados reais fica fora deste marco e mantém os bloqueios de `docs/PRODUCTION_GATE.md`.

## 2026-12-20: correções da auditoria final RD-EXCELLENCE-001 (propostas do DEV, a confirmar pelo Luiz)
Alterações seguras e reversíveis, sem dados reais: (1) migração 0027 com índices no registo de ações e coluna de atividade nas sessões do portal; (2) o portal passa a terminar a sessão após 60 min sem atividade (a equipa mantém 30 min) e a limitar falhas por IP como a equipa (20 em 15 min); o valor de 60 min é uma proposta, ajustável em `worker/portal.mjs`; (3) retenção do registo de ações só atua se existir `AUDITORIA_RETENCAO_DIAS` (mínimo 90); sem a variável nada é apagado, porque os prazos legais aguardam validação jurídica; (4) títulos sem saltos de nível para leitores de ecrã. Reversão: repor `worker/portal.mjs`, `worker/auditoria.mjs`, `backoffice/app.js` e os índices (`DROP INDEX auditoria_em, auditoria_util_acao_em`).
