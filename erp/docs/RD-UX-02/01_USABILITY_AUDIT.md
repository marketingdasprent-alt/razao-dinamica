Estado: Confirmado
# Auditoria de usabilidade
Inventário funcional e riscos de partida do backoffice local RD-UX-02, observado em 11/12/2026.

## Resumo em cinco linhas

1. A implementação contém as 32 rotas S01 a S32 e vistas auxiliares de demonstração.
2. O fluxo Painel, Mapa, Obrigação e Ficha já usa SQLite local para alterações fiscais de ensaio.
3. A navegação tem quatro grupos e atalhos, com expansão recalculada a cada render.
4. A pesquisa, as listas e alguns indicadores precisam de aplicar o mesmo recorte por perfil.
5. Autenticação, portal, carregamento documental e várias gravações fora do fluxo fiscal continuam simulados.

## Passo 1: Levantar o inventário
**O que é:** Inspecção estática da implementação existente antes da reorganização.  
**Entrega:** Rotas, controlos, relações e lacunas inventariadas nas tabelas seguintes.  
**Pronto quando:** Cada rota original tem propósito, destino conhecido e classificação da persistência.

O código de referência é `erp/backoffice/app.js`. A leitura abrangeu as definições de rotas e os manipuladores centrais de eventos. A cobertura dinâmica e as medições pertencem aos documentos 08 e 09. Rótulos e papéis descritos aqui correspondem à baseline encontrada, que inclui o redesign Obsidian Emerald & Champagne Gold.

## Inventário das 32 rotas

| Rota | Área e intenção | Elementos e relações observados | Dados e efeitos |
|---|---|---|---|
| S01 Login | Entrada da equipa | Email, palavra-passe, recuperação, acesso ao portal, variante MFA | Validação de demonstração, sem identidade real |
| S02 Recuperação | Recuperar acesso | Email, envio e retorno ao login | Confirmação simulada |
| S03 Painel | Triar trabalho | Indicadores, prazos, riscos, capacidade, atividade, ligações a Mapa, documentos, financeiro e Equipa | Mapa deriva do período local; vários cartões usam amostras |
| S04 Clientes | Encontrar e gerir carteira | Pesquisa, estado, responsável, paginação, ordenação, ficha, criar, importar e exportar | Clientes sintéticos; importação e exportação simuladas |
| S05 Novo cliente | Conduzir ingresso | Assistente, identidade, enquadramento fiscal, serviços, responsáveis e validação | Pré-visualização e confirmação de demonstração |
| S06 Ficha do cliente | Reunir informação do cliente | Resumo, obrigações, documentos, tarefas, dados gerais, fiscal, contactos, contratos, acessos, honorários, horas, comunicações e histórico | Estados fiscais e atividade local persistem; edição cadastral simulada |
| S07 Cofre de acessos | Consultar acessos e representação | Pesquisa de referências e pedido contextual de revelação | Amostras, sem credenciais reais |
| S08 Mapa mensal | Trabalhar obrigações por período | Pesquisa por cliente/NIF, responsável, regime, risco, estados, colunas, densidade, lote, seleção e popover | Alterações fiscais persistem; exportação simulada |
| S09 Detalhe da obrigação | Consultar e alterar obrigação | Cliente, período, prazos, responsável, fases, referência, estado, motivo, comentário e histórico | Gravação local, elegibilidade e verificação de versão no servidor |
| S10 Calendário fiscal | Consultar prazos | Calendário e ligações ao Mapa | Regras e datas de demonstração |
| S11 Tarefas em lista | Triar e consultar tarefas | Seletor Lista/Quadro, nova tarefa, detalhe | Criação simulada |
| S12 Tarefas em quadro | Acompanhar tarefas por fase | Seletor Lista/Quadro, cartões e detalhe | Quadro de demonstração |
| S13 Detalhe de tarefa | Consultar contexto do trabalho | Cliente, responsável, prazo e estado | Amostras |
| S14 Fecho mensal | Rever e aprovar fecho | Checklist, cliente, aprovação, reabertura e motivo | Estado de ensaio na sessão |
| S15 Contratos e avenças | Consultar contratos | Tabela por cliente, ação de novo contrato | Amostras; formulário simulado |
| S16 Honorários e cobranças | Acompanhar dívidas e recebimentos | Filtro de vencidos, tabela, recibo, lembrete, ficha | Recebimento em memória; lembrete simulado |
| S17 Gestão documental | Consultar arquivo | Filtro contextual por cliente, versões e ação de carregamento | Amostras; carregamento simulado |
| S18 Pedidos de documentos | Acompanhar solicitações | Lista, filtros contextuais, cliente, prazo e ação de pedido | Amostras e envio simulado |
| S19 Registo de horas | Consultar folha de horas | Tabela por cliente/atividade e entradas por dia | Entradas de ensaio |
| S20 Rentabilidade | Analisar margem | Indicadores e tabela por cliente | Valores fictícios |
| S21 Leads | Acompanhar oportunidades | Tabela, onboarding, atalho para novo cliente | Amostras; conversão demonstrativa |
| S22 Equipa | Consultar capacidade e carteira | Carga, equipa, carteiras e tarefas | Amostras; redistribuição global por validar |
| S23 Permissões | Consultar papéis e utilizadores | Separadores, pedidos e autorizações | Dados sintéticos |
| S24 Relatórios | Consultar modelos | Fichas e ações Excel/PDF | Exportação de demonstração |
| S25 Auditoria | Consultar eventos | Tabela por utilizador, cliente e tipo, exportação | Vista global de amostras; histórico fiscal local reside em S06/S09 |
| S26 Integrações | Consultar disponibilidade | Serviços e estados previstos | Conectores simulados |
| S27 Configurações | Consultar preferências e regras | Definições, papel editorial e variante motor fiscal | Configuração de ensaio; regras por validar |
| S28 Portal, início | Triar trabalho externo | Resumo, pedidos, obrigações, honorários e mensagens | Portal demonstrativo |
| S29 Portal, documentos | Atender pedidos | Seleção de pedido, ficheiros, envio e estado | Entrega simulada em sessão |
| S30 Portal, obrigações | Consultar calendário e estado | Lista de obrigações do contexto de demonstração | Amostras |
| S31 Portal, honorários | Consultar situação financeira | Lançamentos, estados e ações auxiliares | Amostras |
| S32 Portal, mensagens | Consultar comunicação | Histórico e composição | Demonstração |

Auxiliares observadas: `index`, `navegacao`, `guia-estilo`, `estados` e `motor`; o MFA é uma variante da rota S01. Estas vistas devem continuar acessíveis conforme a sua finalidade.

## Controlos transversais da baseline

| Família | Controlos e estados inventariados | Ponto de atenção |
|---|---|---|
| Navegação | Logo/início, grupos e subitens, breadcrumbs, menu móvel, atalhos, selector de perfil, índices, Ctrl+K e menu do portal. | Agrupamento e preservação do contexto; seleccionar papel de ensaio altera os destinos disponíveis. |
| Filtros e tabelas | Carteira por pesquisa, estado e responsável; navegação por páginas; Mapa por mês, pesquisa, estado, regime, responsável, risco e prazos; selecção de linhas; colunas e densidade. | A fonte e o âmbito dos contadores precisam de coincidir com a lista filtrada. |
| Formulários | Credenciais, MFA, recuperação, assistente de cliente, estado, motivo, referência e comentário fiscal, pedido de acesso, tarefa, pedido documental, recebimento, ficheiros e mensagens do portal. | Identificar gravações reais do servidor de ensaio, alterações em memória e simulações de forma consistente. |
| Modais de confirmação | Lote maior, aprovação e reabertura de fecho, conversão de lead e lembrete de pagamento. | O contexto da operação deve indicar cliente, período, quantidade e consequência conforme o caso. |
| Outros modais | Configuração de colunas, pré-visualização de importação e registo de recebimento. | Manter confirmação e validação no local em que surgem os campos. |
| Painéis contextuais | Célula do mapa, nova tarefa, pedido documental, versões de documento e de regra. | O cliente e período conhecidos devem seguir para o painel e para os destinos. |
| Estados da interface | Carregamento, vazio, erro, sem permissão, indisponível, sessão expirada, confirmação e sucesso na referência de componentes. | A existência de um componente não comprova que todas as rotas o apresentem no momento adequado. |

## Achados da baseline

| ID | Prioridade | Facto verificado | Efeito e acção |
|---|---|---|---|
| UXA-01 | P1 | Paleta Ctrl+K lê `SCREENS` e todos os clientes; o campo principal anuncia NIF, documentos e tarefas, mas o filtro só usa o texto do rótulo. | Aplicar `allowed` e `podeVer` antes de indexar resultados, incluir NIF normalizado e só incluir entidades com contexto e autorização. |
| UXA-02 | P1 | Sidebar adapta ligações principais ao papel, mas os atalhos são estáticos. Pedidos, honorários e contagem do menu têm fontes globais que podem divergir do recorte de obrigações. | Usar uma função de visibilidade em cada entidade e caminho operacional. A autorização SQLite pertence ao servidor; fixtures embarcadas só servem o ensaio local. |
| UXA-03 | P2 | Um novo render reconstrói `details` a partir do módulo activo. Atalhos «Nova tarefa» e «Registar documento» abrem listas. | Preservar expansão, manter um caminho principal por função e ligar atalhos a acções existentes com contexto. |
| UXA-04 | P2 | Ficha concentra 13 separadores planos e várias ligações devolvem apenas o identificador do cliente. | Agrupar secções, conservar ligação profunda e carregar cliente, período e origem quando aplicável. |
| UXA-05 | P2 | Mapa guarda filtros no URL; a matriz é reconstruída após operações e o detalhe volta sem um contrato explícito de scroll vertical/horizontal. | Guardar âncora ou posição da matriz, restaurar foco e verificar os dois tamanhos de ecrã. |
| UXA-06 | P2 | Calendário liga ao mapa de forma ampla; pedidos e documentos ainda não têm relação persistida com o identificador da obrigação. | Usar filtros contextuais disponíveis e ligar apenas por identificadores confirmados. Associações reais dependem do modelo de dados. |
| UXA-07 | P2 | Recebimentos, tarefas, pedidos, uploads e autenticação têm interfaces que simulam execução. | Preservar o comportamento e identificar simulações, sem contar a demonstração como execução de produção. |
| UXA-08 | P3 | Índice e documentação de componentes misturam-se com a navegação de trabalho. | Manter as rotas e dar-lhes localização secundária. |

## Relações a preservar

- Cliente → obrigações, documentos, pedidos, tarefas, contactos, contratos, horas, acessos e histórico.
- Período + cliente + tipo de obrigação → célula e detalhe da obrigação; obrigação → eventos fiscais.
- Cliente + responsável → carteira, tarefas, risco e visibilidade.
- Calendário → obrigação e prazo; fecho → cliente, período e checklist.
- Pedidos → cliente e entrega no portal; ligação entre documento e obrigação carece de chave persistida.
- Honorários → cliente e ficha financeira; o portal possui navegação própria.
