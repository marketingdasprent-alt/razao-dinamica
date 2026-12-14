Estado: Proposto

# Guia página a página, parte 1 (S01 a S16)

Data: 2026-12-10. Fontes: `04_DESIGN_SYSTEM/PROTOTYPE/app.js` e `data.js` (campos e ações lidos no código), `04_DESIGN_SYSTEM/SCREEN_INVENTORY.md`, `05_SECURITY_COMPLIANCE/ACCESS_CONTROL_MATRIX.md`, `02_REQUIREMENTS/FUNCTIONAL_REQUIREMENTS.md` (FR-), `02_REQUIREMENTS/BUSINESS_RULES.md` (BR-), `03_ARCHITECTURE/schema-preliminar.sql` e `DATABASE_ERD.md`.

## Resumo

1. Cobre os 16 primeiros ecrãs: acesso (S01, S02), visão geral (S03), clientes (S04 a S06), cofre (S07), mapa e obrigações (S08 a S10), tarefas (S11 a S13), fecho (S14), contratos (S15) e honorários (S16).
2. Tudo no protótipo é simulação com dados sintéticos (NIF 999..., pessoas e valores fictícios). Nenhum botão grava dados nem autentica.
3. Os campos marcados [Facto verificado] existem no código do protótipo. Os marcados [Proposta] ou [Hipótese] vêm de FR-, BR- ou do esquema e o protótipo não os mostra.
4. S08 e S09 são o núcleo (P0, M05). S11 a S15 são P1 e S16 é P2 (propostas do inventário).
5. Há 8 divergências entre protótipo, requisitos e esquema, listadas no fim em «Dúvidas para o Luiz».

Legenda de perfis: SG sócio/gestor, CC contabilista certificado, TC técnico, AF administrativo/financeiro, AD administrador, AU auditor só leitura. Estados de sistema: 1 A carregar, 2 Vazio, 3 Erro, 4 Sem permissões, 5 Confirmação, 6 Sucesso, 7 Dados indisponíveis, 8 Sessão expirada (`DESIGN_SYSTEM.md`, secção 5). Âmbito de dados: «c» carteira, «\*» todos (matriz de acessos). Obrigatório: Sim, Não, n/a.

## Índice

| Ecrã | Rota | Módulo | Prio. |
|---|---|---|---|
| [S01 Login](#s01-login-s01-login) | `s01-login` | M18, M22 | P0 |
| [S02 Recuperação de acesso](#s02-recuperação-de-acesso-s02-recuperacao-acesso) | `s02-recuperacao-acesso` | M18 | P0 |
| [S03 Dashboard](#s03-dashboard-s03-dashboard) | `s03-dashboard` | M01 | P0 |
| [S04 Lista de clientes](#s04-lista-de-clientes-s04-clientes) | `s04-clientes` | M02 | P0 |
| [S05 Novo cliente](#s05-novo-cliente-s05-novo-cliente) | `s05-novo-cliente` | M02, M17 | P0 |
| [S06 Ficha individual](#s06-ficha-individual-s06-ficha-cliente) | `s06-ficha-cliente` | M03 | P0 |
| [S07 Cofre de acessos](#s07-cofre-de-acessos-s07-cofre-acessos) | `s07-cofre-acessos` | M04 | P0 |
| [S08 Mapa mensal](#s08-mapa-mensal-de-obrigações-s08-mapa-mensal) | `s08-mapa-mensal` | M05 | P0 |
| [S09 Detalhe de obrigação](#s09-detalhe-de-obrigação-s09-detalhe-obrigacao) | `s09-detalhe-obrigacao` | M05 | P0 |
| [S10 Calendário fiscal](#s10-calendário-fiscal-s10-calendario-fiscal) | `s10-calendario-fiscal` | M07 | P0 |
| [S11 Tarefas em lista](#s11-tarefas-em-lista-s11-tarefas-lista) | `s11-tarefas-lista` | M08 | P1 |
| [S12 Tarefas em Kanban](#s12-tarefas-em-kanban-s12-tarefas-kanban) | `s12-tarefas-kanban` | M08 | P1 |
| [S13 Detalhe de tarefa](#s13-detalhe-de-tarefa-s13-detalhe-tarefa) | `s13-detalhe-tarefa` | M08 | P1 |
| [S14 Fecho mensal](#s14-fecho-mensal-s14-fecho-mensal) | `s14-fecho-mensal` | M09 | P1 |
| [S15 Contratos e avenças](#s15-contratos-e-avenças-s15-contratos) | `s15-contratos` | M10 | P1 |
| [S16 Honorários e cobranças](#s16-honorários-e-cobranças-s16-honorarios) | `s16-honorarios` | M11 | P2 |

---

### S01 Login (s01-login)

**Em 1 linha:** entrada da equipa com email, palavra-passe e segundo fator (MFA) de 6 dígitos.

**Quem usa:** todos os perfis internos (SG, CC, TC, AF, AD, AU). Ecrã público antes da sessão. Clientes entram pelo portal (S28), com ligação no próprio ecrã.

**O que se vê (blocos):**
1. Painel lateral de marca com frase e nota «área reservada à equipa».
2. Passo 1 «Iniciar sessão»: email, palavra-passe, «Manter sessão», «Esqueci-me da palavra-passe».
3. Passo 2 `?passo=mfa` «Verificação em dois passos»: indicador de passos, 6 caixas de código, aviso de protótipo, ligação «Usar código de recuperação».
4. Ligação «Entrar no portal do cliente».

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Email | email | Sim | Formato de email; erro «Indique um email válido.» [Facto verificado] | Digitado; conta na autenticação da plataforma (ADR-002) |
| Palavra-passe | senha | Sim | Erro «Indique a palavra-passe.» [Facto verificado]; política de complexidade [Hipótese: não definida nos documentos lidos] | Digitado |
| Manter sessão neste dispositivo | caixa | Não | [Facto verificado] no protótipo; conflito possível com o fim de sessão por inatividade de 30 min (S27) [Hipótese] | Digitado |
| Código MFA | 6 dígitos | Sim | TOTP obrigatório para a equipa antes de qualquer acesso a dados (FR-M18-005); o protótipo aceita qualquer código de 6 dígitos [Facto verificado] | Aplicação de autenticação do utilizador |

**Ações:** «Continuar» (passa ao MFA), «Verificar e entrar» (entra no painel), ligações de recuperação e de portal. No protótipo é simulação: nenhuma credencial é validada. Bloqueio após tentativas falhadas [Proposta: não desenhado no protótipo; ver `SECURITY_ARCHITECTURE.md`].

**Estados:** 1 A carregar, 3 Erro, 8 Sessão expirada (regressa aqui com o destino guardado, `DESIGN_SYSTEM.md`).

**Módulo e prioridade:** M18 (autenticação), M22; P0.

---

### S02 Recuperação de acesso (s02-recuperacao-acesso)

**Em 1 linha:** pedir ligação de redefinição da palavra-passe por email.

**Quem usa:** qualquer membro da equipa sem sessão. Perda do dispositivo MFA é tratada pelo AD, fora do ecrã.

**O que se vê (blocos):**
1. Título «Recuperar acesso» e texto «ligação válida por 30 minutos» [Proposta].
2. Campo de email e botão «Enviar ligação».
3. Mensagem de sucesso neutra (oculta até enviar).
4. Ligação «Voltar a iniciar sessão» e nota sobre recuperação do segundo fator por administrador, com verificação de identidade presencial ou por videochamada [Proposta].

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Email | email | Sim | Resposta igual exista ou não a conta, para não revelar contas [Facto verificado no texto do protótipo] | Digitado |
| Validade da ligação | 30 min | n/a | [Proposta] | Parâmetro de segurança (M22, FR-M22-005) [Hipótese] |

**Ações:** «Enviar ligação» (mostra sempre a mesma mensagem). Simulação: não envia email. Convite por ligação com validade curta em vez de senha temporária por email: FR-M18-008 (Por validar).

**Estados:** 1 A carregar, 3 Erro, 6 Sucesso (mensagem neutra).

**Módulo e prioridade:** M18; P0.

---

### S03 Dashboard (s03-dashboard)

**Em 1 linha:** resumo do mês com atrasos, prontas para submissão, pedidos abertos, honorários vencidos e carga da equipa.

**Quem usa:** todos os perfis internos. Valores financeiros dependem do perfil [Proposta]; AF vê a parte financeira (matriz M01), TC e CC só a carteira (c).

**O que se vê (blocos):**
1. Título «Painel» com subtítulo do mês de referência (novembro de 2026, visto a 09/12/2026) e botão «Abrir mapa mensal».
2. 4 KPIs clicáveis: Obrigações em atraso (mais bloqueadas), Prontas para submissão, Pedidos de documentos abertos, Honorários vencidos.
3. Tabela «Riscos de incumprimento» (8 linhas, «Ver todos»).
4. Lista «Próximos prazos legais» (nota sobre fins de semana).
5. «Carga da equipa esta semana» (barras de horas contra capacidade).

**Campos (indicadores e colunas):**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Obrigações em atraso | contagem | n/a | «Em atraso» derivado na leitura (BR-020); cada KPI abre o mapa filtrado (FR-M01-010) | `obrigacoes_instancias` via vista do mapa |
| Prontas para submissão | contagem | n/a | Estado Pronta para submissão (FR-M01-001) | `obrigacoes_instancias.estado` |
| Pedidos de documentos abertos | contagem | n/a | Estado do pedido diferente de Respondido [Facto verificado]; P2 em FR-M01-008 | Pedidos (M13); tabela não existe no esquema lido [Hipótese] |
| Honorários vencidos | euros | n/a | Soma das dívidas; P2 (FR-M01-006); só com perfil autorizado [Proposta] | Honorários (M11) |
| Cliente, Obrigação, Estado, Prazo legal, Responsável | colunas | n/a | Só estados Em atraso ou Bloqueada, 8 primeiras [Facto verificado]; lista de atrasos e a vencer em N dias úteis (FR-M01-002) | `obrigacoes_instancias`, `obrigacoes_fases.prazo_legal_efetivo` |
| Próximos prazos legais | lista | n/a | Datas de `FISCAL_OBLIGATIONS_RESEARCH.md`; no produto vêm do motor, não escritas à mão (FR-M06-007) | Motor M06 |
| Carga por pessoa | horas | n/a | Barra acima da capacidade assinalada com ícone; P1 (FR-M01-005) | Tarefas e obrigações abertas por responsável |
| Filtros por carteira, responsável, escritório | seleção | Não | Exigidos por FR-M01-003 (P0); o protótipo não os mostra [Proposta] | Carteira (`cliente_equipa`) |
| Alerta de clientes sem CC, sem perfil validado ou sem instâncias | lista | n/a | FR-M01-004 (P1); não mostrado no protótipo [Proposta] | `cliente_equipa`, `cliente_perfil_fiscal` |

**Ações:** abrir mapa, abrir cada KPI, «Abrir» por risco, «Ver todos», «Detalhe» da carga (S22). Só navegação, sem escrita.

**Estados:** 1 A carregar, 2 Vazio (sem riscos), 3 Erro, 4 Sem permissões, 7 Dados indisponíveis.

**Módulo e prioridade:** M01; P0 (indicadores financeiros e carga P1 e P2).

---

### S04 Lista de clientes (s04-clientes)

**Em 1 linha:** lista pesquisável de todos os clientes, que substitui o `controloClientes.xlsx` (ficheiro indisponível, conteúdo por confirmar).

**Quem usa:** todos os perfis internos. SG e AU veem todos, CC e TC só a carteira (c), AF vê faturação [Proposta: o protótipo mostra todos os clientes a todos os perfis].

**O que se vê (blocos):**
1. Título «Clientes» com contagem, botões «Importar Excel», «Exportar», «Novo cliente».
2. Barra de filtros: pesquisa (nome ou NIF), estado, contabilista responsável, contagem de resultados.
3. Tabela com cabeçalho fixo e paginação (15 por página).

**Campos (colunas e filtros):**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Cliente (nome, código, tipo) | texto | n/a | Código `C001`...; tipo Singular, Coletiva ou Sem fins lucrativos [Facto verificado]; no esquema `tipo_pessoa` só singular ou coletiva | `clientes.nome`, `codigo_interno`, `tipo_pessoa` |
| NIF | texto 9 dígitos | n/a | Dígito de controlo e unicidade entre não arquivados (BR-001, BR-002); algoritmo Por validar | `clientes.nif` |
| CAE | texto | n/a | Formato e versão da CAE por validar (comentário no esquema) | `clientes.cae_principal` |
| Regime IVA | lista | n/a | Normal mensal, Normal trimestral, Isento art. 53.º [Facto verificado] | `cliente_perfil_fiscal.regime_iva` |
| Trab. | número | n/a | Nº de trabalhadores por conta de outrem | `cliente_perfil_fiscal.tem_trabalhadores` guarda só sim ou não; a contagem não existe no esquema [Hipótese] |
| Responsável CC e Técnico | pessoa | n/a | Um CC ativo por cliente (BR-009) | `cliente_equipa` (`responsavel_cc`, `tecnico`) |
| Estado | etiqueta | n/a | Protótipo: Ativo, Em onboarding, Suspenso; BR-004: 6 estados; esquema: 4 (ver dúvida 1) | `clientes.estado` |
| Etiquetas | chips | n/a | Etiquetas livres, P1 (FR-M02-010) | Etiquetas; tabela não existe no esquema lido [Hipótese] |
| Avença | euros | n/a | Valor mensal sem IVA | `contratos.valor_avenca` |
| Filtro serviço, regime IVA, etiqueta | seleção | Não | Exigidos por FR-M02-007; o protótipo só filtra por estado e responsável [Proposta] | `contratos_servicos`, perfil fiscal |
| Filtro Arquivado | seleção | Não | Arquivados só com filtro explícito (BR-007) [Proposta] | `clientes.eliminado_em` |

**Ações:**
- «Importar Excel»: abre modal com 3 passos (modelo, carregar e validar NIF, CAE e duplicados, rever relatório). Simulação («0 erros»). Reimportação idempotente por NIF (BR-038); FR-M02-008 Bloqueado (Excel indisponível).
- «Exportar»: simulada; no produto exige permissão X e é registada (BR-036, FR-M02-009).
- «Novo cliente»: abre S05. Clicar no nome abre S06.

**Estados:** 1 A carregar, 2 Vazio (filtros sem resultado, «Limpar filtros»), 3 Erro, 5 Confirmação (importação), 6 Sucesso.

**Módulo e prioridade:** M02; P0.

---

### S05 Novo cliente (s05-novo-cliente)

**Em 1 linha:** assistente de 6 passos que cria um cliente (muitas vezes a partir de uma lead ganha) e mostra as obrigações que o motor vai gerar.

**Quem usa:** SG, CC, AD (`EXTRA_PERM`). Matriz M02: AD e SG criam; CC propõe («C (proposta)»), logo o CC cria só como proposta [Hipótese: o protótipo deixa o CC criar].

**O que se vê (blocos):**
1. Indicador de 6 passos: Dados gerais, Enquadramento fiscal, Serviços e avença, Equipa, Acessos e consentimentos, Revisão.
2. Conteúdo do passo atual (no passo 2 com painel «Obrigações que o motor vai gerar»).
3. Rodapé: «Anterior» ou «Cancelar» (volta a S21), «Seguinte», «Criar cliente».

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Denominação | texto | Sim | Não vazio (`clientes.nome`); pré-preenchida da lead convertida (BR-008, FR-M17-002) | Lead L3 (fictícia) |
| NIF | texto | Sim | 9 dígitos com dígito de controlo e sem duplicado (BR-001, BR-002); o protótipo diz que a validação «está ativa no produto» e o NIF fictício não a passa | Digitado |
| Tipo de entidade | lista | Sim | Sociedade por quotas, Sociedade anónima, Empresário em nome individual, Trabalhador independente (cat. B), Entidade sem fins lucrativos; sugestão pelo prefixo do NIF só com tabela oficial (BR-003) | `cliente_perfil_fiscal.tipo_entidade` |
| CAE principal | texto | Sim [Proposta] | Formato por validar; secundários e morada fiscal exigidos por FR-M02-003, não mostrados [Proposta] | `clientes.cae_principal` |
| Regime de IVA | lista | Sim | Normal mensal, trimestral, Isento art. 53.º; muda a pré-visualização [Facto verificado] | `cliente_perfil_fiscal.regime_iva` |
| Trabalhadores por conta de outrem | número ≥ 0 | Sim | Se > 0 gera DMR, retenções e SS | `cliente_perfil_fiscal.tem_trabalhadores` |
| Operações intracomunitárias | caixa | Não | Gera declaração recapitulativa | `cliente_perfil_fiscal.operacoes_intracomunitarias` |
| Contabilidade | lista | Sim | Organizada ou Regime simplificado | `cliente_perfil_fiscal.contabilidade_organizada` |
| Regime de rendimento, vigente desde, motivo da alteração | vários | Sim | Perfil datado e validado por CC antes de gerar obrigações (FR-M03-003, FR-M03-004, BR-028); o protótipo não os pede [Proposta] | `cliente_perfil_fiscal` |
| Serviços contratados | caixas | Sim (≥ 1) | Pelo menos um serviço para passar a Ativo (BR-005); protótipo: Contabilidade, Fiscalidade, Processamento salarial, Consultoria de gestão, Planeamento financeiro | `servicos`, `contratos_servicos` |
| Avença mensal (sem IVA) | euros | Sim [Proposta] | ≥ 0, em EUR | `contratos.valor_avenca` |
| Início | data | Sim | Primeiro período assumido (BR-041, Por validar) | `contratos.data_inicio`, `responsavel_desde` |
| CC responsável | lista | Sim | Exatamente um CC ativo (BR-009) | `cliente_equipa` |
| Técnico | lista | Não | Zero ou mais (BR-009) | `cliente_equipa` |
| Checklist de acessos e consentimentos | 4 itens | Não | Nomeação de CC na AT, representação SS Direta, autorização RGPD, convite ao administrador do portal; preferir representação delegada | `acessos_referencias`, consentimento [Hipótese: documentos ainda sem tabela] |
| Escritório | lista | Por decidir | FR-M02-003 e decisão pendente 4 de `FUNCTIONAL_REQUIREMENTS.md`; não existe no protótipo | Configuração (M22) |

**Ações:** «Seguinte», «Anterior», «Registar» (cada item do passo 5, simulado), «Criar cliente». Simulação: mostra aviso «criado em onboarding» e abre a ficha C039. No produto: cliente entra em Em onboarding, obrigações aparecem no mapa e cria-se a tarefa recorrente de recolha documental (texto do passo 6); a conversão da lead é idempotente e auditada (BR-008).

**Estados:** 1 A carregar, 3 Erro (por exemplo NIF duplicado [Proposta]), 5 Confirmação, 6 Sucesso.

**Módulo e prioridade:** M02, M17; P0 (conversão de lead FR-M17-002 é P1).

---

### S06 Ficha individual (s06-ficha-cliente)

**Em 1 linha:** ficha 360 de um cliente com 13 separadores.

**Quem usa:** todos os perfis internos. Matriz M03: SG, CC e AU veem tudo no seu âmbito, AF só contratos e honorários, AD lê para suporte (cada abertura por AD é registada, FR-M20-008). Separadores financeiros condicionados ao perfil [Proposta].

**O que se vê (blocos):**
1. Cabeçalho: nome, código, NIF, tipo, estado; botões «Editar», «Pedir documentos», «Mapa mensal».
2. Tira de 13 separadores (teclado e `aria-selected`).
3. Painel do separador ativo.

**Campos por separador:**

| Separador | Campo | Tipo | Obrig. | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|---|
| Resumo | Obrigações do mês (estado por obrigação) | lista | n/a | Só obrigações aplicáveis; abre S09 (FR-M03-001) | `obrigacoes_instancias` |
| Resumo | Alertas (honorários vencidos, atrasos, bloqueios, acessos a expirar) | alerta | n/a | Protótipo só mostra honorários; restantes [Proposta] (FR-M03-001) | Honorários, mapa, `acessos_referencias.valido_ate` |
| Resumo | CC responsável, Técnico | pessoa | n/a | | `cliente_equipa` |
| Dados gerais | Denominação, NIF, Tipo, CAE, Cliente desde, Etiquetas | vários | Sim (nome, NIF) | Edição conforme permissão; histórico de cada campo (FR-M02-011) | `clientes` |
| Dados gerais | Morada fiscal, município fiscal, escritório, email e telefone gerais | vários | Município Não | Não mostrados no protótipo [Proposta] (FR-M02-003) | `clientes.municipio_fiscal`, `email_geral`, `telefone_geral` |
| Fiscal | Regime IVA, Contabilidade, Trabalhadores, Intracomunitário | vários | Sim | Datados (vigente desde e até); perfis não validados não geram obrigações (FR-M03-003, FR-M03-004, BR-028) | `cliente_perfil_fiscal` |
| Fiscal | Versão do enquadramento e validação por CC | texto | Sim | «v3, desde 01/01/2026, Validado por CC» [Facto verificado] | `estado_validacao`, `validado_por`, `validado_em` |
| Contactos | Nome, Função, Email, Portal (Administrador ou Utilizador) | tabela | Nome e email Sim | Telefone e preferências de contacto exigidos por FR-M03-005 [Proposta] | `cliente_contactos` (ERD) |
| Contratos | Avença, versão, ligação a S15 | resumo | n/a | P2 (FR-M03-010) | `contratos` |
| Obrigações | Ligação ao mapa filtrado por cliente | ligação | n/a | O protótipo não mostra a lista por período (FR-M03-006) [Proposta] | `obrigacoes_instancias` |
| Tarefas | Tarefa, Responsável, Prazo, Estado | tabela | n/a | Vazio: «Sem tarefas abertas» | `tarefas` (ERD) |
| Documentos | Ligação ao arquivo (S17) | ligação | n/a | | Documentos (M12) |
| Acessos | Plataforma, Tipo, Titular, Válido até, Estado, «Pedir acesso» | tabela | n/a | Só metadados; «Pedir acesso» só em segredo externo e subutilizador AT; AF sem acesso ao M04 na matriz [Proposta: esconder separador] | `acessos_referencias` |
| Honorários | Conta corrente | resumo | n/a | AF, SG, AU; CC só carteira | `honorarios_lancamentos` (ERD) |
| Horas | Horas do mês | resumo | n/a | | Horas (M15) |
| Comunicações | Conversa do portal | ligação | n/a | Registo com data, canal, resumo e anexos (FR-M03-012) [Proposta] | Comunicações (M14) |
| Histórico | Evento, autor, data | linha do tempo | n/a | Protótipo mostra 3 eventos fictícios; deve vir da auditoria (FR-M03-008) | `auditoria_eventos` |
| (vários) | Dados mascarados (NISS, IBAN, documento) | texto | n/a | Revelar só com permissão R, MFA recente e motivo, registado (FR-M03-013, BR-040); não no protótipo [Proposta] | Ficha |
| (vários) | Notas internas | texto | Não | Aviso se parecer senha (FR-M03-014, BR-035) [Proposta] | Ficha |

**Ações:** «Editar» (simulada), «Pedir documentos» (abre o drawer de S18 com o cliente), «Mapa mensal», mudar de separador, «Pedir acesso» (abre o pedido em 4 passos do S07), ligações para S09, S15, S16, S17, S19, S32. Simulação.

**Estados:** 1 A carregar, 2 Vazio (separador sem dados), 3 Erro, 4 Sem permissões (separador ou ecrã), 7 Dados indisponíveis (comunicações ou cofre).

**Módulo e prioridade:** M03; P0 (Resumo, Dados, Fiscal, Contactos, Obrigações, Acessos, Histórico), P2 nos restantes (FR-M03-009 a 012).

---

### S07 Cofre de acessos (s07-cofre-acessos)

**Em 1 linha:** lista de acessos que o gabinete detém por cliente, só metadados e referências, com pedido de revelação em 4 passos. Substitui `Acessos Clientes.xlsx` (indisponível).

**Quem usa:** SG, CC, TC, AD, AU. AF sem acesso. Matriz M04: SG, CC e TC veem metadados (m) e revelam na carteira (R c), AD só metadados e break-glass, AU só registos de revelação.

**O que se vê (blocos):**
1. Título com botão «Registar acesso».
2. 3 KPIs: Por representação delegada, Segredos no gestor externo, Revelações sem justificação.
3. Tabela de acessos (45 linhas no protótipo).
4. Sub-ecrã `?pedido=1&c=<cliente>&p=<plataforma>`: indicador de 4 passos (Verificação de carteira, Reautenticação, Justificação, Acesso registado).

**Campos (registo do acesso):**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Cliente | ligação | Sim | Dentro da carteira ou acesso temporário | `acessos_referencias.cliente_id` |
| Plataforma | lista | Sim | AT, SS Direta, faturação, banco, outro (+ detalhe até 80 caracteres) | `plataforma`, `plataforma_detalhe` |
| Tipo de acesso | lista | Sim | Nomeação de CC (AT), Representação SS Direta, Autorização de acesso (AT), Subutilizador AT, Utilizador próprio, Segredo no gestor externo, Sem acesso; verde se delegação, âmbar se segredo | `tipo_acesso` |
| Titular no gabinete | pessoa | Sim [Proposta] | | `titular_gabinete_id` |
| Gestor externo e referência | texto | Sim se «segredo externo» | Bitwarden, 1Password ou outro; referência só `[A-Za-z0-9:/_.#-]` até 200; nenhum campo de senha (BR-035, FR-M04-002) | `gestor_externo`, `ref_externa` |
| Âmbito | texto ≤ 200 | Não | FR-M04-001 | `ambito` |
| Válido até | data | Não | «Sem data» se vazio; alerta a expirar (FR-M04-007, P1) | `valido_ate` |
| Última rotação | data | Não | Rotação anual (FR-M04-007) | `ultima_rotacao` |
| Consentimento | documento | Sim [Proposta] | FR-M04-001 | `consentimento_documento_id` |
| Estado | lista | Sim | ativo, a migrar para delegação, revogado (FR-M04-011) | `estado` |
| Passo 1 Verificação de carteira | automático | n/a | Fora da carteira gera pedido de acesso temporário ao SG (4 h, proposta) (FR-M04-005) | `cliente_equipa`, `acessos_temporarios` |
| Passo 2 Reautenticação | 6 dígitos | Sim | MFA nos últimos 5 min [Proposta] (BR-034) | Autenticação |
| Passo 3 Obrigação ou tarefa | lista | Sim | Justificação ligada a obrigação ou tarefa (BR-034) | `obrigacoes_instancias`, `tarefas` |
| Passo 3 Detalhe | texto | Não (≥ 10 caracteres se «outro») | Não escrever senhas; fica na auditoria | `justificacao_texto` |
| Passo 4 Resultado | automático | n/a | Ligação ao gestor externo; o ERP nunca mostra o segredo; registo antes da ligação | `acessos_pedidos_revelacao.resultado` |

**Ações:** «Registar acesso» (simulada: «nenhum campo aceita senhas»), «Pedir acesso» por linha, «Continuar», «Anterior», «Pedir aprovação ao sócio-gestor» (abre S23 em Acessos temporários), «Abrir no gestor externo» (simulada), «Concluir». Tudo simulação.

**Estados:** 1 A carregar, 2 Vazio, 3 Erro, 4 Sem permissões (AF), 5 Confirmação, 7 Dados indisponíveis (gestor externo em falha, metadados visíveis), 8 Sessão expirada (reautenticação).

**Módulo e prioridade:** M04; P0.

---

### S08 Mapa mensal de obrigações (s08-mapa-mensal)

**Em 1 linha:** grelha prioritária: clientes em linhas, obrigações em colunas e o estado de cada célula, para o mês escolhido. Substitui `mapa_mensal_conta...xlsx` (indisponível).

**Quem usa:** todos. Matriz M05: SG, CC (c) e AU com V, E, A, X; TC com V, E, X até «Pronta para submissão» (no protótipo bloqueia Submetida e Concluída); AF, AD e AU só leitura.

**O que se vê (blocos):**
1. Título e botões «Colunas», «Densidade», «Exportar Excel».
2. Navegador de mês e barra de progresso (concluídas sobre aplicáveis).
3. Filtros: pesquisa (cliente ou NIF), responsável, regime IVA, «Só com atraso ou bloqueio».
4. Legenda dos 10 estados como botões de filtro, com contagens.
5. Grelha com 1.ª coluna e cabeçalho fixos; cada célula mostra ícone, código, prazo e 4 marcas de fase.
6. Barra de ação em lote (aparece com seleção).
7. Pop-up por célula.

**Campos (grelha, filtros e pop-up):**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Mês de referência | mês | Sim | Navegação por setas; vista principal por período de referência e vista «o que vence este mês» (FR-M05-001, decisão pendente 5 do motor) | `obrigacoes_instancias.periodo_inicio` |
| Colunas de obrigação | 11 no protótipo | n/a | e-fatura, IVA decl., IVA pag., Recapitulativa, DMR, Retenções, SS decl., SS contrib., DMIS, Modelo 30, Fecho; mostrar, ocultar, reordenar; guardado por utilizador [Proposta] (FR-M05-008, FR-M05-024) | `tipos_obrigacao` |
| Estado da célula | 10 estados | n/a | 9 persistidos + «Em atraso» derivado (FR-M05-003, BR-020): Não aplicável, Pendente, A aguardar documentação, Em execução, Em revisão, Pronta para submissão, Submetida, Concluída, Em atraso, Bloqueada | `estado` + vista `obrigacoes_mapa` |
| Prazo legal e prazo interno | data | n/a | Legal efetivo = prorrogação, oficial, calculado (BR-026); interno = legal menos 3 dias no protótipo [Proposta] (BR-027) | `obrigacoes_fases.prazo_legal_efetivo`, `prazo_interno` |
| Fases | 4 marcas | n/a | Preparação, Submissão, Aceitação, Pagamento (FR-M05-005) | `obrigacoes_fases` |
| Responsável | pessoa | n/a | | `obrigacoes_instancias.responsavel_id` |
| Pesquisa, Responsável, Regime IVA, Só atraso | filtros | Não | Também por carteira, etiqueta, obrigação, escritório (FR-M05-007) [Proposta] | `clientes`, `cliente_equipa` |
| Mudar estado para | lista | Sim | Só transições da tabela 5.1 do `BUSINESS_RULES.md` (BR-013); opções sem permissão ficam desativadas | `obrigacoes_transicoes_permitidas` |
| Evidência | texto ou ficheiro | Sim se Submetida | Comprovativo de submissão, ou fase dispensada com confirmação de terceiro (BR-016, FR-M05-012) | Documentos (M12) |
| Motivo | texto | Sim em Bloqueada, Não aplicável, regressões a Em execução | Categoria de bloqueio: acesso, informação do cliente, pagamento de honorários, outro (BR-018, BR-019); o protótipo não pede motivo no pop-up [Proposta] | `motivo_estado`, `motivo_bloqueio_categoria` |
| Selecionar | caixa | Não | Seleção por linha ou todas as visíveis | Interface |
| Lote: obrigação, novo estado, evidência | lista, lista, texto | Sim | Cada célula passa pela mesma função de transição; válidas aplicam-se e recusadas são listadas com motivo; confirmação a partir de 5 células; anular (BR-021) | Função de lote |
| Versão da célula | número | n/a | Gravação recusada se a versão mudou (BR-022); não visível no protótipo | `versao` |

**Ações:** mudar de mês, filtrar por estado (legenda), «Limpar filtros», abrir o pop-up de uma célula (alterar estado, evidência, «Histórico e detalhe» abre S09), aplicar em lote e «Limpar seleção», «Colunas», «Densidade compacta», «Exportar Excel» (simulada; regista auditoria, X separado de V, BR-036). Atualização em tempo real P1 (FR-M05-015), vistas guardadas P1. Alterações ao estado são simulação com «anular» de 9 s.

**Estados:** 1 A carregar, 2 Vazio (filtros sem resultado), 3 Erro, 4 Sem permissões, 5 Confirmação (lote), 6 Sucesso (com anular), 7 Dados indisponíveis [Hipótese: não visto neste ecrã].

**Módulo e prioridade:** M05 (colunas ligadas a M06); P0.

---

### S09 Detalhe de obrigação (s09-detalhe-obrigacao)

**Em 1 linha:** tudo sobre uma obrigação de um cliente num período: fases, prazos, evidências, histórico e comentários.

**Quem usa:** todos (`EXTRA_PERM`). Escrita segundo a matriz M05, como em S08.

**O que se vê (blocos):**
1. Título com nome da obrigação, cliente, código, referência do período e estado; «Voltar ao mapa», «Anexar evidência».
2. Painel «Fases» e datas.
3. Painel «Evidências».
4. «Histórico de transições» e «Comentários».
5. Se «Não aplicável»: estado vazio explicativo.

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Estado | etiqueta | n/a | 10 estados; transições com motivo quando exigido (BR-013) | `obrigacoes_instancias.estado` |
| Fases (Preparação, Submissão, Aceitação, Pagamento) | lista | n/a | Estado de fase: por iniciar, em curso, concluída; por submeter, submetida, dispensada; por confirmar, aceite, aceite com divergências, rejeitada, não aplicável; por apurar, sem valor, guia enviada, pago confirmado, a cargo do cliente sem confirmação | `obrigacoes_fases.estado_fase` |
| Prazo legal (com entidade AT ou SS) | data | n/a | Origem: calculado, oficial ou prorrogação (FR-M05-006) | `prazo_legal_efetivo`, `origem_prazo` |
| Prazo interno | data | n/a | Nunca posterior ao legal; manual prevalece (BR-027) | `prazo_interno`, `prazo_interno_manual` |
| Data de submissão | data | Sim ao submeter | Marca «submetida fora de prazo» (BR-016) | `realizada_em`, `submetida_fora_prazo` |
| Aceitação | texto, data | Sim para Concluída | Aceite, aceite com divergências (com nota) ou não aplicável (BR-017) | Fase aceitação |
| Pagamento | texto, valor, referência | Sim se a obrigação tem fase de pagamento | Pago confirmado, sem valor, ou guia enviada (BR-017) | `valor`, `referencia_pagamento` |
| Evidências | ficheiros | Sim para Submetida | Versionadas e não editáveis (BR-029); mostra ficheiro, autor e data | Documentos (M12) |
| Histórico | linha do tempo | n/a | Só acréscimo: autor, data, estado anterior e novo, motivo, ciclo; exportável (FR-M05-011); protótipo mostra 4 eventos fictícios | `obrigacoes_transicoes` |
| Novo comentário | texto | Não | Menção a colegas P1 (FR-M05-020) | Comentários [Hipótese: tabela não vista] |
| Regra e versão | texto | n/a | «regra OB-.. v2» no histórico; versão fora da chave (BR-012) | `regra_versao_id` |

**Ações:** «Anexar evidência» (simulada: «em produção vai para o arquivo do período»), «Comentar» (simulada), «Voltar ao mapa». Alterar estado e prazos não está neste ecrã no protótipo (só no pop-up do S08) [Proposta: permitir aqui].

**Estados:** 1 A carregar, 2 Vazio (Não aplicável; sem evidências), 3 Erro, 4 Sem permissões, 5 Confirmação (transições com motivo).

**Módulo e prioridade:** M05; P0.

---

### S10 Calendário fiscal (s10-calendario-fiscal)

**Em 1 linha:** calendário mensal dos prazos legais agregados por obrigação, com número de clientes.

**Quem usa:** todos os perfis internos (matriz M07: AD, SG, CC, TC, AF, AU). Restringido pela carteira [Proposta, FR-M07-001].

**O que se vê (blocos):**
1. Título «Calendário fiscal», mês de dezembro de 2026, botão «Exportar iCal».
2. Legenda: Declaração e Pagamento.
3. Grelha mensal segunda a domingo com «hoje» destacado e, por dia, ligações «obrigação: n clientes» para o mapa. Em ecrã estreito passa a lista.

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Dia | data | n/a | Agrega prazos de outubro e novembro com vencimento em dezembro [Facto verificado] | `obrigacoes_fases.prazo_legal_efetivo` |
| Evento (obrigação, n clientes) | ligação | n/a | Distingue declaração e pagamento (FR-M07-003); prazo interno e datas de tarefas e pedidos exigidos em FR-M07-001, não mostrados [Proposta] | Fases, tarefas, pedidos |
| Fins de semana e feriados | regra | n/a | Protótipo não ajusta; o produto ajusta só para adiar, com feriados do M22 (BR-026, FR-M22-004) | `feriados` |
| Filtros carteira, responsável, cliente | seleção | Não | FR-M07-002 (P0); ausentes no protótipo [Proposta] | `cliente_equipa` |
| Vista semanal e «próximos prazos» | vista | n/a | FR-M07-001, FR-M07-004 [Proposta] | Motor M06 |
| Prorrogações com despacho | marca | n/a | P1 (FR-M07-005) | `prorrogacoes` |

**Ações:** clicar num evento abre o mapa; «Exportar iCal» simulada (P3, FR-M07-006: desligada por defeito, token revogável, sem nome de cliente).

**Estados:** 1 A carregar, 2 Vazio (dia ou mês sem prazos), 3 Erro.

**Módulo e prioridade:** M07; P0 (iCal e portal P3).

---

### S11 Tarefas em lista (s11-tarefas-lista)

**Em 1 linha:** todas as tarefas em tabela, com alternância para o quadro.

**Quem usa:** todos os perfis internos. Matriz M08: TC cria e edita as suas (p) e da carteira; AF as administrativas; AU só lê.

**O que se vê (blocos):**
1. Título «Tarefas», separador Quadro e Lista, botão «Nova tarefa».
2. Tabela: Tarefa (com selo Recorrente), Cliente, Responsável, Prazo, Estimativa, Checklist x/y, Estado.

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Título | texto | Sim | «Indique o título da tarefa.» [Facto verificado no drawer] | `tarefas` |
| Cliente | lista | Sim [Proposta] | Dentro da carteira; interna sem cliente possível [Hipótese] | `tarefas.cliente_id` (opcional no ERD) |
| Responsável | pessoa | Sim | FR-M08-001 | `tarefas.responsavel_id` |
| Prazo | data | Sim | FR-M08-001 | `tarefas.data_limite` |
| Estado | lista | Sim | Protótipo: A fazer, Em curso, Em revisão, Concluída; o ERD só diz «estado» [Hipótese] | `tarefas.estado` |
| Prioridade | lista | Sim | Exigida por FR-M08-001; não mostrada no protótipo [Proposta] | A definir |
| Estimativa (h) | número | Não | Horas | Tarefa [Hipótese: sem coluna no ERD] |
| Checklist | n/total | n/a | FR-M08-003 | `tarefas_itens` |
| Recorrência | lista | Não | Sem recorrência, mensal (copia o último período), trimestral; idempotente por ocorrência (FR-M08-002) | `recorrencias` |
| Depende de | lista | Não | Fim-início, mesmo cliente, sem ciclos (FR-M08-004, P2) | `tarefas_dependencias` |

**Ações:** «Nova tarefa» (drawer, «Criar tarefa» simulada com aviso de sucesso), alternar Lista e Quadro, abrir tarefa (S13). Filtros por responsável, cliente ou estado não existem no protótipo [Proposta].

**Estados:** 1 A carregar, 2 Vazio, 3 Erro, 4 Sem permissões.

**Módulo e prioridade:** M08; P1.

---

### S12 Tarefas em Kanban (s12-tarefas-kanban)

**Em 1 linha:** as mesmas tarefas em 4 colunas por estado.

**Quem usa:** igual a S11.

**O que se vê (blocos):**
1. Mesmo cabeçalho e botão «Nova tarefa».
2. 4 colunas A fazer, Em curso, Em revisão, Concluída, com contagem; no máximo 7 cartões por coluna e «Mais n».
3. Cartão: título (ligação), cliente, iniciais do responsável, prazo, checklist x/y, ícone de recorrente. No telemóvel colunas de 80 % com rolagem.

**Campos:** os de S11 (título, cliente, responsável, prazo, checklist, recorrência). A coluna é o estado.

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Coluna (estado) | lista | Sim | Mudar de coluna arrastando; alternativa sem arrastar exigida por acessibilidade (FR-M08-005, P2); o protótipo é estático | `tarefas.estado` |
| Tarefas com dependências por concluir | marca | n/a | Ficam «à espera» (FR-M08-004) [Proposta: sem coluna própria no protótipo] | `tarefas_dependencias` |

**Ações:** abrir tarefa, «Nova tarefa», alternar para Lista. Arrastar entre colunas é só do produto final.

**Estados:** 1 A carregar, 2 Vazio (coluna sem cartões), 3 Erro, 4 Sem permissões.

**Módulo e prioridade:** M08; P1 (kanban sem arrastar P2).

---

### S13 Detalhe de tarefa (s13-detalhe-tarefa)

**Em 1 linha:** uma tarefa com checklist, dados e ligação a obrigações.

**Quem usa:** todos. Edição segundo a matriz M08.

**O que se vê (blocos):**
1. Título «Tarefa T1000...» com o assunto e «Voltar às tarefas».
2. «Checklist» de 4 passos (Reunir documentos do cliente, Preparar o trabalho, Rever internamente, Registar evidência).
3. «Dados»: Cliente, Responsável, Prazo, Estimativa, Estado, Recorrência.

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Código | texto | n/a | `T1000`... | `tarefas.id` |
| Título, Cliente, Responsável, Prazo, Estado | vários | Sim | Como S11 | `tarefas` |
| Estimativa | número | Não | Horas | [Hipótese] |
| Recorrência | texto | Não | Mensal ou Pontual | `recorrencias` |
| Itens da checklist | lista | Não | Feito ou Por fazer; os 4 itens do protótipo são ilustrativos | `tarefas_itens` |
| Subtarefas | lista | Não | FR-M08-003; não mostradas [Proposta] | `tarefas.tarefa_pai_id` |
| Dependências | lista | Não | FR-M08-004 [Proposta] | `tarefas_dependencias` |
| Obrigação ligada | ligação | Não | Tarefas obrigatórias da preparação bloqueiam Em revisão (FR-M08-007) [Proposta] | `tarefas.obrigacao_id` |

**Ações:** só «Voltar às tarefas». Editar, marcar itens, concluir e comentar não existem no protótipo [Proposta]. Simulação.

**Estados:** 1 A carregar, 3 Erro, 4 Sem permissões, 5 Confirmação, 6 Sucesso.

**Módulo e prioridade:** M08; P1.

---

### S14 Fecho mensal (s14-fecho-mensal)

**Em 1 linha:** checklist de fecho do mês por cliente, com aprovação e reabertura controlada.

**Quem usa:** todos veem. Aprovar: SG e CC no protótipo (matriz: SG A\*, CC A c). Reabrir com motivo (ver dúvida 3).

**O que se vê (blocos):**
1. Título «Fecho mensal» (novembro de 2026).
2. Tabela de clientes com organização: Cliente, Responsável, Checklist x/6, Estado (14 clientes com contabilidade organizada e ativos).
3. Painel do cliente selecionado: estado, 6 itens, botão «Aprovar fecho» ou «Reabrir período» e notas de permissão.

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Estado do fecho | etiqueta | n/a | Protótipo: Em curso, Pronto para aprovação, Aprovado, Reaberto; FR-M09-003: Aberto, Em fecho, Pendente de aprovação, Fechado, Reaberto (ver dúvida 4) | `fechos_mensais.estado` |
| Itens da checklist (6) | caixas | Sim (os obrigatórios) | Lançamentos fechados, Reconciliação bancária, Reconciliação de clientes e fornecedores, Salários, Apuramento de IVA, Evidências; dispensa com motivo; automáticos congelam na aprovação (FR-M09-001, FR-M09-003) | `fechos_mensais_itens` |
| Aprovação | ação | Sim | Só com checklist completa; quem preparou não aprova o próprio trabalho [Facto verificado no texto] | `fechos_mensais.aprovado_por` |
| Motivo da reabertura | texto | Sim | «Indique o motivo da reabertura.»; categoria também obrigatória (correção de lançamento, documento tardio, declaração de substituição, outro) e invalida a aprovação anterior (BR-033); o protótipo não pede categoria [Proposta] | `fechos_mensais_eventos.motivo`, `tipo` |
| Número de reaberturas | número | n/a | Incrementa em cada reabertura (BR-033) | `fechos_mensais.numero_reaberturas` |
| Responsável | pessoa | n/a | CC do cliente | `cliente_equipa` |

**Ações:** escolher cliente, marcar itens (visual no protótipo), «Aprovar fecho» (confirmação: «o período fica bloqueado»), «Reabrir período» (modal com motivo e botão de perigo). Simulação: altera só o estado em memória. Itens de reconciliação por conta bancária P2 (FR-M09-002).

**Estados:** 1 A carregar, 2 Vazio (sem clientes), 3 Erro, 4 Sem permissões (aprovar), 5 Confirmação, 6 Sucesso.

**Módulo e prioridade:** M09; P1.

---

### S15 Contratos e avenças (s15-contratos)

**Em 1 linha:** contratos e avenças por cliente, versionados. Valores sintéticos.

**Quem usa:** SG, CC, AF, AD, AU. Matriz M10: SG e AF criam e editam; CC só lê a carteira; TC sem acesso.

**O que se vê (blocos):**
1. Título com botão «Novo contrato».
2. Tabela fixa: Cliente, Serviços, Avença mensal, Versão, Início, Renovação, Estado.

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Cliente | ligação | Sim | | `contratos.cliente_id` |
| Número | texto | Sim | Único por organização (esquema); não mostrado no protótipo [Proposta] | `contratos.numero` |
| Serviços | lista | Sim | Do catálogo (M22); janela de responsabilidade desde e até alimenta o motor | `contratos_servicos`, `servicos` |
| Avença mensal | euros | Sim [Proposta] | ≥ 0, só EUR; valores datados e versionados (FR-M10-002) | `contratos.valor_avenca`, `contratos_servicos.valor` |
| Periodicidade de faturação | lista | Sim | mensal, trimestral, anual, pontual; não mostrada no protótipo [Proposta] | `periodicidade_faturacao` |
| Versão | número | n/a | v1, v2... | `contratos.versao` |
| Início, Fim | data | Início Sim | Fim ≥ início; fim obrigatório se terminado ou cancelado | `data_inicio`, `data_fim` |
| Renovação | data | n/a | Alertas de revisão da avença P2 (FR-M10-004); sem coluna no esquema [Hipótese] | A definir |
| Estado | etiqueta | Sim | Protótipo: Em vigor, Por assinar, Suspenso; esquema: rascunho, ativo, suspenso, terminado, cancelado (ver dúvida 5) | `contratos.estado` |
| Motivo do termo | texto | Sim ao terminar | Fim de contrato cria a checklist de revogação de acessos e propõe «Em saída» (FR-M10-006) | `motivo_termo` |
| Documento do contrato | ficheiro | Não | FR-M10-005 (P2) | `documento_id` |

**Ações:** «Novo contrato» (simulada), abrir cliente. Sem edição nem nova versão no protótipo [Proposta].

**Estados:** 1 A carregar, 2 Vazio, 3 Erro, 4 Sem permissões (TC), 5 Confirmação (terminar).

**Módulo e prioridade:** M10; P1.

---

### S16 Honorários e cobranças (s16-honorarios)

**Em 1 linha:** conta corrente de honorários por cliente. O ERP não emite faturas: só referencia o documento emitido no software certificado (BR-030).

**Quem usa:** SG, CC, AF, AD, AU. Matriz M11: SG e AF criam, editam e exportam; CC lê a carteira; TC sem acesso.

**O que se vê (blocos):**
1. Título, botão «Exportar conta corrente».
2. 3 KPIs: Honorários de novembro, Em dívida (vencidos), Recebido em dezembro.
3. Tabela: Cliente, Período, Documento (software certificado), Valor, Vencimento, Dívida anterior, Estado, Ações.

**Campos:**

| Campo | Tipo | Obrigatório | Regra ou validação | De onde vem o dado |
|---|---|---|---|---|
| Cliente e Período | ligação, texto | Sim | | `honorarios_lancamentos.cliente_id`, `periodo_codigo` |
| Documento (software certificado) | texto | Sim | Só referência: tipo, série, número, data, valor (FR-M11-002); nunca gerar documento com aparência de fatura ou recibo (FR-M11-005, BR-030); o protótipo mostra «FT 2026/...» fictício | `faturas_referencias.numero_documento` |
| Valor | euros | Sim | A partir da avença em vigor (FR-M11-001) | `honorarios_lancamentos.valor` |
| Vencimento | data | Sim | | [Hipótese: sem coluna no ERD] |
| Dívida anterior | euros | n/a | Vermelho se > 0 | Conta corrente |
| Estado | etiqueta | n/a | Protótipo: Pago, Vencido com n lembretes, Por vencer; ERD: previsto, faturado, anulado (ver dúvida 6) | `honorarios_lancamentos.estado` |
| Registar recebimento: valor, data, referência do recibo | euros, data, texto | Valor e data Sim | Referência a recibo do software certificado, não emitido aqui | Recebimentos [Hipótese: tabela não vista] |
| Notas de crédito e abates | valor | Não | Aprovação do SG acima de limite por definir (FR-M11-006, P3) | A definir |

**Ações:** «Registar recebimento» (modal; marca como pago na sessão), «Enviar lembrete» (confirmação; email ao contacto financeiro, simulado), «Exportar conta corrente» (simulada; X registada). Alertar dívida na ficha e no mapa (FR-M11-004, FR-M05-023). Simulação.

**Estados:** 1 A carregar, 2 Vazio, 3 Erro, 4 Sem permissões (TC), 5 Confirmação (lembrete), 6 Sucesso (recebimento).

**Módulo e prioridade:** M11; P2 (P2 no inventário e nos FR M11).

---

## Dúvidas para o Luiz

1. Estados do cliente: o protótipo usa 3 (Ativo, Em onboarding, Suspenso), BR-004 propõe 6 (com Em saída, Inativo, Arquivado) e o esquema SQL só aceita 4 (onboarding, ativo, suspenso, inativo). Qual é a lista oficial? Depende do `controloClientes.xlsx`.
2. Âmbito por carteira: a equipa trabalha por carteira (c) ou todos tratam de todos? O protótipo mostra todos os clientes a todos os perfis; muda S04, S06, S08 e S10.
3. Fecho mensal e quem aprova: a matriz dá aprovação a SG e CC (reabertura do CC com o SG); BR-033 deixa reabrir a CC ou gestor; o protótipo diz «aprovação do sócio-gestor». Quem aprova e quem reabre?
4. Estados do fecho: o protótipo (Em curso, Pronto para aprovação, Aprovado, Reaberto) difere de FR-M09-003 (Aberto, Em fecho, Pendente de aprovação, Fechado, Reaberto). Qual adotar?
5. Contratos: estados «Em vigor» e «Por assinar» do protótipo contra rascunho, ativo, suspenso, terminado, cancelado do esquema. Confirmar a lista e se «Renovação» é campo próprio.
6. Honorários: confirmar o ciclo de estados (Por vencer, Vencido, Pago do protótipo contra previsto, faturado, anulado do ERD) e se se regista a data de vencimento no ERP.
7. Técnico de contabilidade na submissão: matriz limita o TC até «Pronta para submissão» (S08 bloqueia Submetida e Concluída) e BR-014 admite que conclua; é preciso confirmar, tal como a exceção aos quatro olhos num gabinete com um só CC (BR-015).
8. Visibilidade do AF: a matriz dá-lhe só contratos e honorários na ficha e nada de cofre, mas o protótipo mostra-lhe todos os separadores (incluindo Acessos e Fiscal). Esconder separadores por perfil? E o CC pode criar clientes ou só propor (S05)?
