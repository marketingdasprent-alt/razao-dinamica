# Mockups de referência · RD-UX-10

Telas de referência do ERP Razão Dinâmica para a validação de UX (relatório RD-UX-10).
O QA compara cada tela da aplicação com o PNG correspondente.

- HTML/CSS estático, sem JavaScript da aplicação. Abra qualquer `*.html` no navegador.
- Tema escuro: acrescente `?tema=escuro` ao endereço (ex.: `painel.html?tema=escuro`).
- Vista de telemóvel: largura ≤ 640 px (as capturas usam 390 px).
- Só dados fictícios (NIF da série 999…, emails `.invalid`). Texto em português de Portugal.

## Telas

| Tela | HTML | Notas |
|---|---|---|
| Painel | `painel.html` | KPIs, obrigações em risco, carga por responsável |
| O meu trabalho | `meu-trabalho.html` | Fila pessoal com cronómetro |
| Carteira de clientes | `carteira.html` | Situação do mês por cliente |
| Ficha · Resumo | `ficha-resumo.html` | Obrigações do mês com o estado completo |
| Ficha · Dados | `ficha-dados.html` | Dados da empresa e contactos |
| Ficha · Obrigações | `ficha-obrigacoes.html` | Lista de obrigações do cliente |
| Mapa mensal | `mapa.html` | Grelha cliente × obrigação |
| Mapa mensal com popover | `mapa-popover.html` | Popover de uma célula com impedimento |
| Detalhe da obrigação | `detalhe-obrigacao.html` | Etapas, impedimento, pedido ligado, histórico |
| Tarefas · lista | `tarefas-lista.html` | |
| Tarefas · quadro | `tarefas-quadro.html` | Colunas por estado |
| Agenda fiscal | `agenda.html` | Dezembro de 2026, hoje = 16 |
| Pedidos de documentos | `pedidos.html` | Ligação a obrigações e impedimento automático |
| Gestão documental | `gestao-documental.html` | |
| Cofre de acessos | `cofre.html` | Agrupado por cliente |
| Registo de horas | `registo-horas.html` | Vista diária e formulário |
| Permissões | `permissoes.html` | Menu de ações aberto numa pessoa |
| Auditoria | `auditoria.html` | |
| Configurações | `configuracoes.html` | Regras fiscais só de consulta |
| Novo cliente | `novo-cliente.html` | Formulário com rodapé fixo |
| Cronómetro · painel | `cronometro-painel.html` | Painel na página |
| Cronómetro · janela flutuante | `cronometro-flutuante.html` | 320 × 240 |
| Cronómetro · janela reduzida | `cronometro-flutuante-reduzido.html` | 266 × 70 |
| Portal do cliente | `portal-cliente.html` | Vista do cliente (Marta Ribeiro, Padaria Lumivale) |

`index.html` liga a todas as telas.

## PNG

Pasta `png/`, 92 ficheiros. Nome: `<tela>-<vista>-<tema>.png`.

- `desktop`: 1440 × 900, escala 1, página inteira.
- `celular`: 390 × 844, escala 2 (ficheiro com 780 px de largura), página inteira.
- `janela`: só para a janela flutuante do cronómetro (320 × 240 e 266 × 70).
- `claro` / `escuro`.

## Como regenerar

A partir de `docs/RD-UX-10/mockups/`:

```sh
node _fonte/gerar.mjs        # escreve os 24 HTML a partir de _fonte/
node _fonte/capturar.mjs     # todos os PNG; ou: node _fonte/capturar.mjs painel,mapa
```

`capturar.mjs` precisa de `puppeteer-core` disponível e de um Edge ou Chrome sem interface aberto com:

```sh
msedge --headless=new --disable-gpu --hide-scrollbars --force-color-profile=srgb --user-data-dir=C:\Temp\edgemock --remote-debugging-port=9333
```

Fontes: `_fonte/base.mjs` (moldura, ícones, componentes), `_fonte/telas-1.mjs` (telas principais), `_fonte/telas-2.mjs` (restantes), `assets/mockup.css` (tokens copiados de `backoffice/styles.css` + componentes).

## Decisões de design

### Estados de uma obrigação

Códigos: NA, PE, CI, EX, RV, PS, SU, OK, EA (derivado). "Bloqueada" deixou de existir (decisão do usuário, opção A, 16/12/2026).

1. **Em atraso tem um só selo**, igual na Ficha, no Mapa e no Detalhe: `Em atraso · trabalho: <etapa>`. O atraso não esconde a etapa em que o trabalho está.
2. **Prioridade de exibição**: Em atraso > Com impedimento > etapa. Quando há atraso e impedimento, o selo principal é o de atraso e o impedimento aparece como selo extra.
3. **Prazo por validar** é sempre um selo extra (ícone de relógio), nunca substitui o estado.
4. **Com impedimento** mostra sempre três dados: tipo (Documentos, Cliente, Acesso ou Outro), motivo e quem resolve. No Detalhe e no popover mostra também desde quando.
5. **Com impedimento cobre tudo o que impede a conclusão** (Documentos, Cliente, Acesso, Outro). Quando a obrigação não se aplica ao cliente, o estado é **Não aplicável**, com motivo. Não há estado "Bloqueada"; o contador do Painel é "Com impedimento".
6. **Pedido ligado a obrigação**: ao criar um pedido de documentos ligado a uma obrigação abre-se sozinho o impedimento "Documentos", com motivo = assunto do pedido e quem resolve = responsável pela obrigação. O impedimento fecha quando o pedido é validado ou cancelado, e reabre se o pedido for reaberto. Isto aparece no Detalhe (bloco do impedimento com ligação ao pedido), no popover do Mapa, na lista de Pedidos (coluna "Obrigação ligada") e em Configurações.

### Mapa mensal

- Cada célula mostra a etapa. Marcas nos cantos: canto vermelho = em atraso; canto âmbar em baixo à esquerda = impedimento; relógio = prazo por validar.
- O popover repete o selo completo e o bloco do impedimento, com ações.
- No telemóvel o popover passa a painel inferior (bottom sheet) e a grelha rola na horizontal.

### Telemóvel

- Menu lateral escondido atrás do botão de menu; procura num botão de ícone.
- Nas tabelas, colunas secundárias escondem-se e a informação vai para a segunda linha da primeira coluna.
- Os selos de estado quebram linha: o estado em cima, `trabalho: <etapa>` por baixo.
- A Agenda lista só os dias com eventos (mais o dia de hoje).
- A janela flutuante do cronómetro não tem variante de telemóvel (é uma janela de computador).

### Outras

- Cofre: uma só superfície, agrupada por cliente; a senha aparece mascarada.
- Configurações: as regras fiscais são só de consulta (alterações pelo suporte).
- Tipo de letra: o da aplicação; se não estiver instalado, Segoe UI.
- Data de referência dos mockups: quarta-feira, 16 de dezembro de 2026.
