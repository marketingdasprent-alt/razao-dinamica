# RD-UX-11 · "O meu trabalho" como posto de trabalho único

Autor: UX QA · 17/12/2026 · Estado: proposta para implementação (DEV)

## Objetivo

O operador (administrativo, técnico, contabilista) faz **todo o trabalho do dia** em "O meu trabalho".
Só sai do painel para:
- **consultar** (ficha completa do cliente, mapa mensal, agenda, auditoria);
- **configurar ou criar** (novo cliente, regras fiscais, permissões, configurações).

Regra de teste: um dia normal de trabalho (abrir obrigação, mudar estado, comentar, registar impedimento,
pedir documentos, registar documento, cronometrar, concluir tarefa) não pode exigir **nenhuma** mudança de página.

## 1. Auditoria do ecrã atual (ensaio local 8799, 1520×731, perfil Administrativo)

| # | Problema | Evidência |
|---|---|---|
| A1 | Qualquer trabalho obriga a sair do painel. Clicar numa obrigação abre `s09-detalhe-obrigacao`; clicar numa tarefa abre `s13-detalhe-tarefa`. O painel só permite **cronometrar** e **marcar tarefa como concluída**. | Ações no painel: 20 botões "Cronometrar"/"Concluir". Estado, comentário, impedimento, pedidos, evidência e tempo manual estão só nas páginas de detalhe. |
| A2 | Seis cartões de contagem no topo repetem os títulos dos cartões de baixo (Prioridades, A aguardar resposta, Tempo hoje). Ocupam uma faixa inteira. | 6 KPIs + 6 cartões, 3 com o mesmo nome. |
| A3 | O trabalho está partido em listas paralelas (Prioridades, Próximos prazos, Outras tarefas, A aguardar resposta). O operador tem de olhar para 4 sítios para decidir o que fazer a seguir. | Ver captura. |
| A4 | Cartões que não são trabalho ocupam espaço nobre: "Credenciais" (vazio: "Sem acessos na sua carteira") e "Tempo de hoje" (repete o cronómetro do topo e o KPI). | Ver captura. |
| A5 | O cronómetro flutuante tapa o último cartão ("Outras tarefas" fica cortado). | Ver captura, canto inferior direito. |
| A6 | A etiqueta "Com impedimento" corta o nome do cliente ("Clínica Fictícia, …"). | Linha DMR em Prioridades. |
| A7 | "Tarefas de hoje: 0" ao lado de uma lista com tarefas com prazo; a contagem não é clara para o operador. | KPI vs. lista. |
| A8 | "Próximos prazos" com "3 clientes" é um link que volta para a mesma página sem mostrar quais clientes. | Link `#/meu-trabalho`. |

## 2. Estrutura proposta: lista + detalhe na mesma página

```
┌───────────────────────────────────────────────────────────────────────────────────┐
│ O meu trabalho · Qui 17 dez          [Atribuído a mim|Carteira]  ⏱ 2h49 hoje       │
│ [+ Tarefa] [Pedir documentos] [Registar documento]                                │
├───────────────────────────────────────────────────────────────────────────────────┤
│ Hoje 5 │ Atrasadas 12 │ Com impedimento 2 │ A aguardar 0 │ Esta semana 9 │ Tudo   │  ← separadores = filtros (substituem os 6 KPIs)
├──────────────────────────────┬────────────────────────────────────────────────────┤
│ 🔍 Procurar cliente/obrigação │  DMR · novembro · Clínica Fictícia, Lda            │
│ Ordenar: prazo ▾              │  Prazo 10 dez (7 dias de atraso) · Resp. Beatriz   │
│ ── ATRASADAS ──               │  [Estado: Em execução ▾] [Guardar]  [⏱ Cronometrar]│
│ ▣ e-fatura  Clínica…   7 dez  │  ⚠ Impedimento: falta documento X  [Resolver]      │
│ ▣ DMR ⧗     Clínica…  10 dez ◀│  ─ Comentar ───────────────────────────────────── │
│ ▣ SS decl.  Clínica…  10 dez  │  [ caixa de texto ]                    [Comentar]  │
│ ── HOJE ──                    │  ─ Documentos e pedidos ─  [Pedir] [Anexar]        │
│ ☐ Pedir extratos…     14 dez  │  ─ Tarefas ligadas ─       [+ Tarefa ligada]       │
│ ── ESTA SEMANA ──             │  ─ Tempo ─  2h49 hoje · [Registar manualmente]     │
│ ▣ IRC 3.º PPC         15 dez  │  ▸ Fases e prazos   ▸ Histórico (fechados)        │
│ …                             │  Cliente: [Ver credenciais] [Abrir ficha ↗]        │
│ (rola por dentro)             │  (rola por dentro; ações fixas no topo)            │
└──────────────────────────────┴────────────────────────────────────────────────────┘
```

### 2.1 Fila de trabalho (coluna esquerda, ~38%)
- **Uma só lista** com obrigações e tarefas, agrupada por urgência: Atrasadas → Com impedimento → Hoje → Esta semana → Mais tarde. Grupos com cabeçalho fixo e contagem.
- Cada linha: ícone do tipo (obrigação/tarefa), nome curto, cliente (nunca cortado pela etiqueta: a etiqueta vai para a 2.ª linha ou vira só ícone com texto acessível), prazo, estado.
- Ações rápidas na linha, ao passar o rato ou com foco: Cronometrar, Concluir (tarefas), menu "⋯" com Mudar estado.
- Procura e ordenação (prazo, cliente, estado) no topo da lista.
- A lista rola por dentro; o resto da página não rola em ecrãs ≥1180 px.
- "Próximos prazos" deixa de ser cartão: é o grupo "Mais tarde" da mesma lista (resolve A3 e A8).

### 2.2 Detalhe (coluna direita, ~62%)
Abre o item selecionado **sem mudar de página**, com tudo o que hoje está em `s09` e `s13`:
- **Obrigação:** estado + Guardar (com o pop-up de dados obrigatórios que já existe), impedimento (registar/resolver), comentário, evidência, pedidos de documentos, tarefas ligadas, fases e prazos e histórico (estes dois recolhidos por omissão).
- **Tarefa:** Passar a Em curso, Concluir, responsável, obrigação ligada, tempo (cronómetro + registo manual), histórico.
- Barra de ações fixa no topo do detalhe; o conteúdo rola por dentro.
- Contexto do cliente no fim: **Ver credenciais** (abre o cofre do cliente num painel lateral, com registo da consulta) e **Abrir ficha ↗** (consulta, sai do painel). Resolve A4: o cartão "Credenciais" sai do painel.
- "Abrir página completa ↗" mantém-se para quem quer o ecrã antigo.
- Reutilizar os componentes de `s09`/`s13`, não duplicar lógica.

### 2.3 Topo
- Os 6 KPIs saem. As contagens passam para os **separadores-filtro** (resolve A2 e A7). Os separadores mantêm o comportamento atual de `?f=atraso`.
- "Tempo de hoje" passa a um indicador compacto no cabeçalho ("⏱ 2h49 hoje", liga ao Registo de horas). O cartão sai (A4).
- Ações de criação no cabeçalho: Tarefa, Pedir documentos, Registar documento, em modal, sem sair.
- "A aguardar resposta" passa a separador ("A aguardar"), não a cartão.

### 2.4 Cronómetro
- Com um item selecionado, o cronómetro aparece **dentro do detalhe**. O flutuante só aparece quando o item cronometrado não está aberto, e a lista/detalhe reservam o espaço dele (resolve A5).

### 2.5 Estado na URL
- `#/meu-trabalho?f=atraso&item=ob:<id>` ou `item=tk:<id>`: recarregar, Voltar do navegador e partilhar o link reabrem o mesmo item e filtro.
- Primeiro item da lista selecionado por omissão em ecrãs largos.

## 3. Responsivo
| Largura | Comportamento |
|---|---|
| ≥1400 px | Lista 38% + detalhe 62%; página sem rolagem; listas e detalhe rolam por dentro. |
| 1180–1399 px | Lista 42% + detalhe 58%; secções do detalhe recolhidas por omissão, exceto Estado e Comentar. |
| <1180 px | Só a lista; o detalhe abre como painel por cima (ecrã inteiro), com "← Voltar à lista". |
| 390 px | Igual ao anterior; separadores-filtro roláveis na horizontal; ações rápidas no menu "⋯". |

## 4. Acessibilidade
- Lista com navegação por setas (↑/↓) e Enter para abrir; item ativo com `aria-current="true"`.
- Detalhe como região com título (`aria-labelledby`); ao abrir, o foco vai para o título do detalhe; Esc (em <1180 px) fecha e devolve o foco à linha.
- Separadores com `role="tablist"`, contagem no nome acessível ("Atrasadas, 12").
- Estados nunca só por cor (texto ou ícone com texto oculto).
- Zoom a 200% sem perder ações (comportamento igual a <1180 px).

## 5. Critérios de aceitação (UX QA vai verificar)
1. Fluxo completo sem mudar de URL base `#/meu-trabalho`: selecionar obrigação → mudar estado → comentar → registar e resolver impedimento → pedir documentos → cronometrar → concluir uma tarefa → criar tarefa ligada.
2. Página sem rolagem a 1680×920, 1520×731, 1440×900 e 1280×720; só a lista e o detalhe rolam por dentro.
3. Nenhum texto cortado na lista (cliente, estado, prazo) a 1280 px.
4. Cronómetro flutuante não tapa conteúdo.
5. Recarregar a página mantém filtro e item selecionado.
6. A 390 px e a 200% de zoom todas as ações continuam acessíveis.
7. Teclado: chegar a qualquer item e a qualquer ação do detalhe sem rato.
8. Perfis: Administrativo, Técnico e Contabilista só veem o que o cargo permite (ações sem permissão não aparecem ou aparecem desativadas com motivo).

## 6. Fora deste pedido / a confirmar
- O servidor já suporta todas as ações do detalhe (são as mesmas de `s09`/`s13`); o DEV confirma se alguma depende de rota que hoje só a página de detalhe chama.
- O Painel (`s03-dashboard`) do Administrador mantém-se como visão de gestão; "O meu trabalho" é o ecrã de entrada do operador.
