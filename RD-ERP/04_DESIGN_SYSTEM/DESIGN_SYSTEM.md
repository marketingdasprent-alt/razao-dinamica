Estado: Proposto (extraído do protótipo `PROTOTYPE/styles.css` em 2026-12-09; depende de validação dos assets da marca e de revisão por utilizadores reais)

# Razão Dinâmica ERP: Design System

Âmbito: ERP interno do gabinete (backoffice) e portal do cliente, em PT-PT. Fonte dos valores: `PROTOTYPE/styles.css` (tokens em `:root`) e `PROTOTYPE/app.js` (componentes). O protótipo usa só dados sintéticos. Onde se escreve «[Facto verificado]» o valor foi lido no ficheiro indicado; os cálculos de contraste foram feitos com a fórmula de luminância relativa da WCAG 2.2 (ver secção 4).

## 1. Princípios e marca

1. [Proposta] Densidade de informação alta e legível: o mapa mensal (M05) é o ecrã de trabalho principal, por isso a base é uma grelha de 36 px por linha (30 px em modo compacto) com texto de 13 px.
2. [Proposta] O estado nunca depende só da cor: cada estado de obrigação tem cor, ícone e texto (secção 3.3).
3. [Proposta] Ações sem retorno pedem confirmação com o objeto e a consequência escritos no botão (secção 5.5).
4. [Proposta] Isolamento visual entre backoffice (shell com barra lateral navy) e portal do cliente (fundo areia, cabeçalho superior, sem barra lateral).
5. [Facto verificado] Marca oficial do briefing: navy `#0B1B2B`, gold `#CBA968`, teal `#4A8288`, sand `#F5F3EE`, IBM Plex Sans. O protótipo usa navy na barra lateral e no painel de autenticação, sand no portal e na faixa de protótipo, gold como marcador de item ativo e como anel de foco sobre o navy, e uma família derivada do teal («petrol») para ações e ligações.

## 2. Tokens

Todos os valores abaixo são [Facto verificado] em `PROTOTYPE/styles.css`, linhas 3 a 73.

### 2.1 Cores de marca e família petrol

| Token | Valor | Uso no protótipo |
|---|---|---|
| `--rd-navy` / `--ink` | `#0B1B2B` | Barra lateral, painel de login, texto principal |
| `--rd-gold` | `#CBA968` | Barra de item ativo no menu, anel de foco sobre o navy |
| `--rd-gold-700` | `#8A6A2A` | Gold escurecido para texto sobre claro (etiqueta «fictício», marcador da faixa) |
| `--rd-teal` / `--petrol-500` | `#4A8288` | Cor de marca; não é usada como fundo de texto (ver 4.1) |
| `--rd-sand` | `#F5F3EE` | Fundo do portal, faixa de protótipo, texto sobre navy |
| `--petrol-50` | `#E8F1F1` | Linha selecionada, fundos suaves |
| `--petrol-100` | `#D3E5E5` | Realces |
| `--petrol-700` | `#2C5F64` | Botão primário, ligações, anel de foco |
| `--petrol-800` | `#23504F` | Hover de ligações e do botão primário |

### 2.2 Neutros

| Token | Valor | Uso |
|---|---|---|
| `--ink-2` | `#3D4B57` | Texto secundário forte |
| `--ink-3` | `#5B6873` | Texto de apoio (`.muted`) |
| `--canvas` | `#F4F6F6` | Fundo da aplicação |
| `--surface` / `--surface-2` | `#FFFFFF` / `#F9FAFA` | Painéis, cabeçalho de tabela |
| `--line` | `#DDE3E5` | Separadores decorativos |
| `--line-strong` | `#7A878E` | Bordas de controlos (não decorativas) |
| `--nav-muted` | `#AAB4BB` | Rótulos de grupo na barra lateral |

### 2.3 Feedback

| Token | Texto | Fundo |
|---|---|---|
| Perigo | `--danger` `#B42318` | `--danger-bg` `#FCE8E6` |
| Aviso | `--warning` `#7A4A00` | `--warning-bg` `#FFF1D6` |
| Sucesso | `--success` `#1D6B3A` | `--success-bg` `#E2F2E7` |
| Informação | `--info` `#1D4E89` | `--info-bg` `#E7EEF8` |

### 2.4 Estados do mapa mensal (M05)

Dez estados (nove de trabalho mais «Em atraso», que é derivado e nunca é destino de transição, conforme comentário em `data.js`, linhas 23 e 24). Cada estado tem texto, fundo, borda e ícone.

| Código | Estado | Texto | Fundo | Borda |
|---|---|---|---|---|
| NA | Não aplicável | `#4B5560` | `#F1F3F4` | `#C9D1D5` |
| PE | Pendente | `#3D4B57` | `#FFFFFF` | `#7A878E` |
| AD | A aguardar documentação | `#7A4A00` | `#FFF1D6` | `#B07A12` |
| EX | Em execução | `#1D4E89` | `#E7EEF8` | `#1D4E89` |
| RV | Em revisão | `#5B3A8C` | `#F1EBF8` | `#5B3A8C` |
| PS | Pronta para submissão | `#1F5F63` | `#DFF0EE` | `#1F5F63` |
| SU | Submetida | `#FFFFFF` | `#2C5F64` | `#2C5F64` |
| OK | Concluída | `#1D6B3A` | `#E2F2E7` | `#1D6B3A` |
| AT | Em atraso (derivado) | `#A3201B` | `#FCE8E6` | `#A3201B` (canto assinalado) |
| BL | Bloqueada | `#FFFFFF` | `#26323C` | `#26323C` (padrão listado) |

Transições permitidas [Facto verificado, `data.js`]: PE vai para AD, EX, BL, NA; AD para PE, EX, BL, NA; EX para AD, RV, BL; RV para EX, PS, BL; PS para EX, SU, BL; SU para EX, OK; OK para EX; BL regressa ao estado anterior; NA para PE. Exigem motivo: entrar em BL ou NA, sair de NA, e recuar para EX a partir de RV, PS, SU ou OK. A fonte normativa é `03_ARCHITECTURE/OBLIGATIONS_ENGINE_DESIGN.md`; este documento só reflete o protótipo.

### 2.5 Tipografia

[Facto verificado] `--font`: «IBM Plex Sans», «Segoe UI», system-ui, -apple-system, «Helvetica Neue», Arial, sans-serif. O protótipo não carrega o ficheiro da fonte (sem `@font-face` nem ligação externa); usa Plex só se estiver instalada. [Proposta] Em produção, alojar IBM Plex Sans localmente (subconjunto latino, pesos 400, 500, 600) por privacidade e desempenho.

| Token | rem | px | Uso |
|---|---|---|---|
| `--fs-11` | 0.6875 | 11 | Contadores, `kbd`, etiqueta «fictício» |
| `--fs-12` | 0.75 | 12 | Cabeçalhos de tabela, badges, notas |
| `--fs-13` | 0.8125 | 13 | Tabelas, botões, menu |
| `--fs-14` | 0.875 | 14 | Corpo (base), h3 |
| `--fs-16` | 1 | 16 | h2 |
| `--fs-20` | 1.25 | 20 | h1 de página |
| `--fs-24` | 1.5 | 24 | Valores de KPI e saldo do portal |
| `--fs-30` | 1.875 | 30 | Reservado |

Corpo com `line-height: 1.45`; títulos com peso 600 e `letter-spacing: -0.005em`; números com `font-variant-numeric: tabular-nums` globalmente, para alinhar colunas de valores.

### 2.6 Espaçamento, raios, sombras, densidade

| Grupo | Tokens |
|---|---|
| Espaçamento (base 4 px) | `--s-1` 4, `--s-2` 8, `--s-3` 12, `--s-4` 16, `--s-5` 20, `--s-6` 24, `--s-8` 32, `--s-10` 40 |
| Raios (hierarquia, não uniformidade) | `--r-cell` 2 (células do mapa), `--r-ctl` 4 (controlos, badges), `--r-panel` 6 (painéis, tabelas), `--r-overlay` 8 (modais, balões), `--r-pill` 999 |
| Sombras (só camadas sobrepostas) | `--sh-pop` `0 4px 16px rgba(11,27,43,.14), 0 1px 2px rgba(11,27,43,.08)`; `--sh-modal` `0 16px 48px rgba(11,27,43,.24)` |
| Densidade | Normal: linha 36 px, controlo 32 px. Compacta (`[data-density="compact"]`): linha 30 px, controlo 28 px |
| Layout | Barra lateral 232 px (264 px em ecrã estreito), barra superior 52 px, faixa de protótipo 28 px, conteúdo máx. 1440 px (o mapa mensal usa largura total) |
| Foco | `--focus`: anel duplo, 2 px de fundo branco e 2 px `--petrol-700` |

### 2.7 Pontos de rutura

[Facto verificado] `@media (max-width: 1100px)`: barra lateral passa a gaveta com botão de menu, grelhas de 4 passam a 2 colunas. `@media (max-width: 640px)`: uma coluna, primeira coluna do mapa a 150 px, fases e prazos das células ocultos, calendário em lista, Kanban com colunas de 80 vw. `prefers-reduced-motion: reduce` anula animações e transições.

## 3. Componentes

Todos [Facto verificado] em `styles.css` e `app.js`, exceto onde se indica.

### 3.1 Estrutura

| Componente | Descrição | Classe/função |
|---|---|---|
| Faixa de protótipo | Barra fixa a lembrar que os dados são sintéticos | `.proto-banner` |
| Shell do backoffice | Barra lateral navy, barra superior, conteúdo | `.shell`, `shell()` |
| Menu lateral | Grupos Operação, Clientes, Financeiro, Gestão, Sistema; itens filtrados pelo papel; contadores (atrasos, pedidos abertos) | `.nav-group`, `.nav-link` |
| Pesquisa global | Atalho Ctrl K, procura ecrãs e clientes | `.nav-search`, `.cmdk` |
| Barra superior | Migalhas, seletor «Ver como» (só protótipo), avatar | `.topbar`, `.crumbs` |
| Cabeçalho de página | Título h1, subtítulo, ações | `.page-head` |
| Portal | Cabeçalho superior e navegação horizontal, fundo areia | `.portal`, `.portal-top`, `.portal-nav` |

### 3.2 Entrada e ação

- Botão: padrão, primário (`--petrol-700`), perigo, fantasma, pequeno (26 px), só ícone, bloco (40 px). Altura segue `--ctl-h`.
- Campo, seleção, área de texto, caixa de seleção, campo de pesquisa, código OTP de 6 caixas, zona de largar ficheiros (`.dropzone`), assistente por passos (`.stepper`, usado no novo cliente e no pedido de acesso).
- Separadores (`role="tablist"`, ficha 360 com 13 separadores).

### 3.3 Dados

- Tabela de dados `.dt`: cabeçalho fixo, primeira coluna fixa (`.sticky-col`), linha com `aria-selected`, ordenação por botão, paginação (`nav.pager`).
- Mapa mensal `.map`: células `.cellbtn` de 32 px com estado (texto + ícone + cor), quatro marcas de fase (preparação, submissão, aceitação, pagamento), triângulo no canto para «Em atraso», barra de seleção múltipla `.bulkbar`, legenda `.legend`, seletor de mês, barra de progresso, popover de célula com ações permitidas pela máquina de estados.
- Badge (`.badge`, 22 px) em tons neutro, sucesso, aviso, perigo, informação e nos 10 estados; chip; etiqueta tracejada «fictício» (`.tag-fict`) em todos os dados sintéticos.
- KPI (`.kpis`, `.kpi`), barra de progresso, barras horizontais (`.hbar`), calendário mensal (`.cal`), Kanban (`.kanban`, quatro colunas), linha do tempo (`.timeline`), lista de verificação (`.checklist`), lista de definições (`.dl`), avatar com iniciais.

### 3.4 Camadas e feedback

- Gaveta lateral (`.drawer`, 480 px), modal (`.modal`), popover (`.popover`), toast com «Anular» (`.toast`, 5 s; 9 s com anulação), alerta em linha (`.alert` a-info, a-warn, a-success), esqueleto de carregamento (`.skel`), caixa de estado (`.state-box`, secção 5).
- Comportamento das camadas [Facto verificado]: foco entra no primeiro campo ou ação primária; Tab fica preso dentro do diálogo (`trap()`); Escape fecha; o foco regressa ao elemento que abriu.

### 3.5 Padrões de interação específicos

- Mapa mensal: transição de estado só pelas opções válidas; transições com motivo pedem texto; ação em lote por seleção múltipla com «Anular» no toast; filtros, pesquisa, colunas configuráveis, densidade, exportação.
- Cofre de acessos (M04): o ERP guarda só metadados e referências; a revelação passa por um pedido em 4 passos (verificação de carteira, reautenticação, justificação, acesso registado). Nenhum campo aceita senhas. Ver `05_SECURITY_COMPLIANCE/CREDENTIAL_VAULT_DESIGN.md`.

## 4. Acessibilidade (WCAG 2.2 AA)

Método: contraste = (L1 + 0,05) / (L2 + 0,05), com L a luminância relativa sRGB; todos os valores abaixo foram calculados em 2026-12-09 a partir dos hex do `styles.css`. Limiares: 4,5:1 para texto normal, 3:1 para texto grande e para componentes de interface e objetos gráficos (critérios 1.4.3 e 1.4.11).

### 4.1 Contrastes calculados

| Par | Rácio | Resultado |
|---|---|---|
| Texto `#0B1B2B` sobre `#FFFFFF` | 17,41 | Passa |
| Texto `#0B1B2B` sobre canvas `#F4F6F6` | 16,05 | Passa |
| `--ink-2` `#3D4B57` sobre branco | 8,96 | Passa |
| `--ink-3` `#5B6873` sobre branco / canvas / surface-2 | 5,72 / 5,27 / 5,47 | Passa |
| Branco sobre `--petrol-700` (botão primário, estado Submetida) | 7,17 | Passa |
| `--petrol-700` sobre branco (ligações) | 7,17 | Passa |
| `--petrol-700` sobre `--petrol-50` | 6,24 | Passa |
| Sand `#F5F3EE` sobre navy | 15,70 | Passa |
| `#DCE2E6` (itens do menu) sobre navy | 13,32 | Passa |
| `--nav-muted` `#AAB4BB` sobre navy | 8,26 | Passa |
| Gold `#CBA968` sobre navy | 7,81 | Passa (anel de foco e marcador de item ativo) |
| `--rd-gold-700` `#8A6A2A` sobre branco / sand | 5,03 / 4,54 | Passa |
| Perigo `#B42318` sobre branco / sobre `--danger-bg` | 6,57 / 5,58 | Passa |
| Aviso `#7A4A00` sobre `--warning-bg` | 6,70 | Passa |
| Sucesso `#1D6B3A` sobre `--success-bg` | 5,62 | Passa |
| Informação `#1D4E89` sobre `--info-bg` | 7,18 | Passa |

Texto dos 10 estados do mapa sobre o respetivo fundo: NA 6,82; PE 8,96; AD 6,70; EX 7,18; RV 7,40; PS 6,20; SU 7,17; OK 5,62; AT 6,41; BL 13,09. Todos passam 4,5:1.

Componentes não textuais (1.4.11, mínimo 3:1):
- `--line-strong` `#7A878E` sobre branco: 3,69. Passa; por isso é a borda dos controlos e da célula Pendente.
- Borda AD `#B07A12` sobre branco: 3,72. Passa.
- Bordas AT 7,55 e EX 8,39 sobre branco. Passam.
- `--line` `#DDE3E5` sobre branco: 1,30. Não passa; [Facto verificado] só é usada como separador decorativo, nunca como única indicação do limite de um controlo.
- Borda NA `#C9D1D5` sobre o seu fundo: 1,39. Não passa como indicador de limite. Mitigação: a célula NA tem texto, ícone e fundo distintos, e o estado não depende da borda. [Proposta] aceitável por ser um estado inativo (exceção de componente inativo, 1.4.11); confirmar em teste.

Não conformes ou a evitar:
- Teal de marca `#4A8288` com branco: 4,34. Não passa 4,5:1 para texto normal. Por isso o protótipo usa `--petrol-700` (7,17) para botões e ligações e não usa o teal como fundo de texto. Regra [Proposta]: teal só para elementos decorativos e gráficos de 3:1 ou mais (4,34 sobre branco passa 3:1).
- Gold `#CBA968` sobre branco: 2,23. Não usar como texto nem como único indicador sobre fundos claros; sobre navy passa (7,81).

[Hipótese] Contrastes de estados de foco, hover e desativado não foram calculados um a um; o hover do botão primário usa `--petrol-800` (mais escuro), pelo que se espera rácio superior ao do estado normal, a confirmar na auditoria de acessibilidade.

### 4.2 Requisitos WCAG 2.2 AA e estado no protótipo

| Critério | Estado |
|---|---|
| 1.4.1 Cor não é o único meio | [Facto verificado] Estados com texto e ícone; «Em atraso» com triângulo; «Bloqueada» com padrão |
| 2.1.1 Teclado, 2.1.2 Sem armadilha | [Facto verificado] Camadas com foco preso e saída por Escape; popover do mapa fecha com Escape |
| 2.4.1 Saltar blocos | [Facto verificado] Existe `.skip-link` e `#conteudo` |
| 2.4.7 Foco visível, 2.4.11 Foco não oculto | [Facto verificado] `:focus-visible` com anel duplo; células do mapa com `z-index` no foco. [Hipótese] a barra de seleção fixa não tapa o foco; testar |
| 2.5.8 Dimensão do alvo (24×24 px) | [Facto verificado] Controlos 28 a 32 px, botão pequeno 26 px; passa |
| 3.3.1 a 3.3.3 Erros e sugestões | [Proposta] Mensagem de erro por campo com texto e `aria-describedby`; validado só parcialmente no protótipo (OTP tem `#otp-err`) |
| 3.3.7 Entrada redundante, 3.3.8 Autenticação acessível | [Proposta] Permitir colar o código OTP; sem teste de capacidade cognitiva; recuperação por ligação |
| 4.1.2 Nome, função, valor | [Facto verificado] `role="tablist"`, `aria-current`, `aria-selected`, `aria-busy`, `role="alert"` e `role="status"` nas caixas de estado, `aria-label` nos botões só de ícone |
| 1.4.10 Reflow | [Facto verificado] Pontos de rutura a 1100 e 640 px; tabelas largas rolam dentro do seu contentor. [Hipótese] o mapa mensal a 320 px exige rolagem em dois eixos (exceção para tabelas); validar |
| 2.3.3 / movimento | [Facto verificado] `prefers-reduced-motion` respeitado |

Regras adicionais [Proposta]: idioma `pt-PT` no elemento raiz; títulos hierárquicos (um h1 por página, foco colocado no h1 após navegação, como faz `#ptitle` no protótipo); alterações de estado anunciadas por região viva; nunca bloquear a colagem em campos.

## 5. Estados de sistema

O protótipo mostra os 8 padrões em `index.html#/estados` e refere esta secção. Todos usam a mesma `state-box` (ícone, título, texto, ação), exceto o carregamento (esqueleto). Os textos abaixo são os do protótipo [Facto verificado] salvo indicação.

| N.º | Estado | Quando | Texto-tipo | Ação | Semântica |
|---|---|---|---|---|---|
| 1 | A carregar | Pedido em curso | «A carregar» (texto só para leitores de ecrã); esqueleto com a forma da tabela, estrutura da página visível | Nenhuma | `aria-busy="true"`, `aria-live="polite"` |
| 2 | Vazio | Sem registos ou filtros sem resultado | «Sem resultados. Nenhum registo corresponde aos filtros.» | «Limpar filtros» ou criar registo | `role="status"` |
| 3 | Erro | Falha do servidor ou rede | «Não foi possível carregar os dados», com código de referência | «Tentar novamente» (primária) | `role="alert"`, cor de perigo |
| 4 | Sem permissões | Papel sem acesso ao módulo | «Sem permissão para este ecrã»; indica o papel e o caminho de resolução | «Pedir acesso temporário» (liga a S23) | `role="status"`, cor de aviso; o item também some do menu |
| 5 | Confirmação | Ação irreversível ou com efeito em terceiros | «Confirmar ação»; objeto e consequência escritos no botão (ex.: «Reabrir novembro de Padaria Lumivale») | «Cancelar» e botão de perigo ou primário | Modal com foco preso; o foco inicial vai para a ação segura quando a ação é destrutiva [Proposta] |
| 6 | Sucesso | Operação concluída | «Fecho de novembro aprovado. O período ficou bloqueado para edição.» Para ações leves, toast de 5 s; com anulação, 9 s | «Ver fecho mensal» | `role="status"` |
| 7 | Dados indisponíveis | Dependência externa em falha (ex.: gestor de segredos) | «Dados indisponíveis»: os metadados continuam visíveis, a revelação fica suspensa | «Verificar ligação» | Cor de aviso; degradação parcial em vez de bloqueio total |
| 8 | Sessão expirada | Inatividade | «A sessão terminou. Por segurança, termina após 30 minutos sem atividade [Proposta]. As alterações não guardadas ficaram neste dispositivo.» | «Iniciar sessão novamente» | Regressa a S01 com o destino original guardado [Proposta] |

Regras comuns [Proposta]:
- Um estado por região: um erro numa tabela não derruba a página; o cabeçalho e a navegação mantêm-se.
- Texto sem culpabilização, com o que aconteceu, o efeito e o passo seguinte. Sem códigos técnicos sem explicação (o código de referência é só para o suporte).
- Vazio com duas variantes: «sem dados ainda» (convida a criar ou importar) e «filtros sem resultado» (convida a limpar).
- Dados indisponíveis distingue-se do erro: o erro é uma falha do ERP, o indisponível é uma dependência externa; a página continua utilizável.
- O texto «ficaram neste dispositivo» só deve aparecer se existir mesmo um rascunho local e sem dados sensíveis (ver decisão 4).

## 6. Divergências face ao briefing e ao prompt original

1. [Facto verificado] O briefing indica o teal `#4A8288` e o prompt original pedia «verde-petróleo». O protótipo deriva uma família petrol cuja base é o teal (`--petrol-500 = #4A8288`) e usa `--petrol-700 #2C5F64` e `--petrol-800 #23504F` para ações. Não é um verde-petróleo independente nem usa valores medidos nos assets oficiais. [Hipótese] o `#2C5F64` é uma escolha de contraste, não uma cor da marca. Ver decisão 1.
2. [Facto verificado] IBM Plex Sans não é carregada pelo protótipo (usa-a se instalada).
3. [Facto verificado] Os logos do protótipo estão em `PROTOTYPE/assets/` (`logo-razao-dinamica-branca.png` e `logo-razao-dinamica-colorida.png`); a conformidade com o manual de marca não foi verificada, por não haver manual na máquina.
4. [Facto verificado] O protótipo inclui um seletor «Ver como» para simular os seis papéis; não faz parte do produto.

## Decisões pendentes para o Luiz

1. Validação da paleta: aceitar o petrol-700 `#2C5F64` como cor de ação (derivada do teal, com contraste 7,17), ou fornecer os assets e o manual de marca para fixar uma cor de ação oficial. Teal puro não passa 4,5:1 com texto branco (4,34).
2. Carregamento da IBM Plex Sans: alojar localmente (proposta) ou usar a fonte de sistema como fallback permanente.
3. Densidade por defeito do mapa mensal: normal (36 px) ou compacta (30 px). Depende de teste com a equipa.
4. Sessão expirada: manter 30 minutos de inatividade (proposta) e permitir ou não guardar rascunho no dispositivo (risco RGPD, por analisar em `05_SECURITY_COMPLIANCE/GDPR_ASSESSMENT.md`).
5. Alvo de conformidade: WCAG 2.2 AA como critério de aceitação formal do portal do cliente, ou só do backoffice na primeira fase.
6. Modo escuro: fora do âmbito inicial (proposta) ou incluir.
