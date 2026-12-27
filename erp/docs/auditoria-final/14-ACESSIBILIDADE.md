# 14 - Acessibilidade (estado «antes»)

Responsável: UX QA · RD-EXCELLENCE-001 · 2026-12-20 · v8 em 8820. Verificação automática simples por script + teclado manual. **Não é conformidade WCAG certificada.**

## Verificado
| Verificação | Resultado |
|---|---|
| Skip link | Primeiro elemento tabulável (corrigido face à v7) |
| Um `h1` por ecrã (19 rotas) | OK |
| Campos sem rótulo | 0 em 19 rotas |
| Ordem de tabulação na Carteira | Lógica (ajuda → pesquisa → tabs → filtros → exportar → cabeçalhos → linhas) |
| Foco visível | Sim, `outline: none` com sombra de 2,4 px |
| Ctrl+K / Esc | Abre e fecha «Procurar ecrã ou cliente» |
| Overflow horizontal a 200% (emulado), 12 rotas | Nenhum; layout muda para mobile com menu |
| Nomes dos links do menu | Presentes na árvore de acessibilidade |

## Falhas
| ID | Sev. | Descrição | Reprodução |
|---|---|---|---|
| A11Y-01 | P2 | Salto de nível de título (h?→h+2) em Tarefas, Kanban, Pedidos e Cofre | Inspecionar títulos de cada ecrã |
| A11Y-02 | P3 | Alvos < 24 px: 2-11 por ecrã (critério WCAG 2.2 SC 2.5.8 nível AA) | Medir `getBoundingClientRect` |
| A11Y-03 | P3 | Botão «Editar» da Ficha só com ícone ambíguo; confirmar nome acessível | Ficha de cliente |
| A11Y-04 | P3 | Botão de pesquisa a 200% perde texto visível | Carteira 640×360@2 |

## Não verificado (N/V)
Leitor de ecrã real; contraste numérico; `prefers-reduced-motion`; mensagens de erro/estado em formulários (`role=alert`, `aria-live`; só vi toast «Cliente guardado.»); foco em modais/gavetas; portal do cliente; perfis SG, AF, CC, TC; zoom real 125/150/200%.

## Referências
Critérios usados: WCAG 2.2 (W3C) e W3C WAI Forms/Notifications, indicadas na missão; **não consultadas online nesta ronda** (N/V). Evidência: nível D (observação interna) para o inventário acima.

---

# Fase «depois» (v9, 8821)

| Verificação | Antes | Depois |
|---|---|---|
| Skip link primeiro tabulável | OK | **OK** (presente em todas as rotas varridas) |
| `h1` único | OK | OK (18 rotas) |
| Campos sem rótulo | 0 | 0 |
| Saltos de nível (A11Y-01) | 4 ecrãs | **Parcial:** 14 sem salto; persiste h1→h3 em **estados vazios** de Tarefas, Kanban, Pedidos e Cofre (1 por ecrã). O «Acesso rápido» (h2) vem antes do h1 na ordem do DOM |
| Alvos < 24 px (A11Y-02) | 2-11 | **2-11 (igual)** |
| Contraste numérico de texto | N/V | **0 falhas em 6 rotas × 2 temas**, exceto 1 par na Ficha 4,20:1 a 12 px (contador «0») |
| Overflow a 200% emulado | 0 | 0 (12 rotas) |
| Erros de formulário (A11Y-05, novo) | N/V | **Só balão nativo**, sem resumo de erros nem `role=alert` visível; foco vai ao 1.º campo inválido (bom). Aberto, P2 |
| Teclado na Carteira, Ctrl+K | OK | **não repetido** (N/V na v9) |
| Botão pesquisa a 200% (A11Y-04) | falha | **persiste** |
| Portal, entrada a 360/390/768 | N/V | Sem overflow; campos com rótulo e ajuda; alvo «Iniciar sessão no ERP» 119×18 px (< 24 px, P3) |
| `prefers-reduced-motion` | N/V | Regras no CSS; efeito N/V |

Continuam **N/V**: leitor de ecrã real, foco em modais/gavetas, portal autenticado, perfis AU/AF/AF2/CC/TC, zoom real 125/150/200%. Sem declaração de conformidade WCAG.

---

# Fase «v10» (8821, revisão independente limitada)

**Limite:** sem sessão autenticada (expirada; Vault sem login para a 8821; takeover não repetido). Só medi login e entrada do portal. O resto vem do DEV (nível D) e não está confirmado por mim. Provas: `evidencias/depois/ux-v10/`.

| Ponto | v9 | v10 | Quem mediu |
|---|---|---|---|
| Teclado no login (A11Y) | N/V | 7 paragens, ordem lógica, foco visível em todas; skip link duplicado no DOM (aparece também no fim) | UX QA |
| `h1` único, saltos | OK | OK (login, portal) | UX QA |
| Alvos < 24 px no login/portal | 2 / 1 | 2 / 1 (igual: ligações de 18 px) | UX QA |
| Erros no login | N/V | inline por campo, `aria-invalid`, foco no 1.º campo; sem resumo | UX QA |
| A11Y-05 resumo de erros (Novo cliente) | falha | **Corrigido segundo o DEV**: alerta, foco, ligações, `aria-invalid`; captura vista, não reproduzida | DEV |
| A11Y-01 saltos de título (18 rotas) | 4 estados vazios | 0 segundo o DEV | DEV |
| A11Y-02 alvos | 2-11 por rota | 3 restantes (DEV); Calendário «Ver regras fiscais» e 2 ligações na Ficha | DEV |
| A11Y-04 pesquisa 200% | falha | 44×44 só ícone (DEV, emulado) | DEV |
| Contraste Ficha | 4,20:1 | 5,5:1 (calculado pelo DEV) | DEV |

Continuam N/V: leitor de ecrã, foco em modais/gavetas, portal autenticado, perfis AU/AF/AF2/CC/TC, zoom real. Sem declaração de conformidade WCAG.

## Fase v10 autenticada (RD-EXCELLENCE-002, base de comparação)

Medição ANTES das correções sobre a v10 preservada (8820, perfil SG, dados sintéticos): ver `Shared/RD-EXCELLENCE-002/ux-v10/MEDICOES-V10.md` (12 operações, atritos F-A…F-N, Etapa 3 parcial) e `medicoes-v10.json`. Atritos novos: Carteira com overflow horizontal a 375 px; histórico do cliente sem validação de pedido nem horas; «Situação do mês» da Carteira contradiz o Mapa; valor por omissão de «Mudar estado para» diferente do estado atual. Perfis AD/AF/AF2/CC/TC/AU e portal autenticado: N/V até desbloqueio de separadores de outro agente. Sem alterações a código.
