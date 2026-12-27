# 07 - Auditoria visual (estado «antes»)

Responsável: UX QA · RD-EXCELLENCE-001 · 2026-12-20 · v8 em 8820. Capturas em `evidencias/antes/ux/` (inspecionadas visualmente).

## Cobertura
| Dimensão | Estado |
|---|---|
| 1280×720 (real 1264) escuro | V (Painel, Mapa, Carteira, Ficha, Editar) |
| 1440×900 | V (claro e escuro) |
| 2560×1440 | V (Painel, claro) |
| 1366×768, 1536×864, 1920×1080 | **N/V** |
| Zoom 200% | V **emulado** (640×360 @2) |
| Zoom 125/150% | emulado por varrimento de métricas, sem captura |
| Portal 360/390/430/768 | **N/V** |
| Tema claro e escuro | parcial (Painel, Utilizadores, Carteira) |

## Achados visuais
| ID | Sev. | Observação | Captura |
|---|---|---|---|
| VIS-01 | P2 | Painel 2560: sem largura máxima, vazio sob coluna esquerda | 10 |
| VIS-02 | P3 | Botões do cabeçalho do Painel encostados, sem espaço entre eles | 02, 07 |
| VIS-03 | P3 | KPIs com etiquetas a 2-4 linhas e valores desalinhados («Obrigações em atraso») | 02, 07 |
| VIS-04 | P3 | Caixa «Concluídas 0» a verde mesmo a zero | 02 |
| VIS-05 | P3 | Brilho neon forte no item de menu ativo e no toggle «Equipa» (cansativo; pedido do dono era LEDs, rever intensidade) | 02 |
| VIS-06 | P3 | Cabeçalho «Atividade do gabinete»: «Ao vivo» flutua a meio | 02 |
| VIS-07 | P3 | Ficha: nome em 2 linhas, avatares sobre etiqueta, colunas desiguais, ícone «Editar» parecido com sol | 05 |
| VIS-08 | P3 | Barra lateral com scroll próprio e sem espaço entre secções com Clientes aberto (1280×720) | 04 |
| VIS-09 | P3 | Zoom 200%: botão de pesquisa renderizado como pílula partida só com «Ctrl K» | 09 |
| VIS-10 | P2 | Editar cliente 1280: «Guardar» fora da dobra; mês «jan▢» cortado | 06 |
| VIS-11 | P3 | Rótulos «(antigo)» nos cargos | 08 |

## O que passou
Sem overflow horizontal da página em nenhuma das rotas testadas (1280, 1440, 200%); sem scroll duplo exceto a barra lateral citada; tabela da Carteira e Utilizadores alinhada; Editar cliente a 1440×900 cabe sem scroll; foco visível por sombra de 2,4 px.

## Contraste
Cálculo numérico de contraste **N/V** (só inspeção visual). Pendente medir pares de cor de texto secundário, estados desativados e cantos «Prazo por validar» nos dois temas.

## Animações
Não foi testado `prefers-reduced-motion`: **N/V**.

---

# Fase «depois» (v9, 8821)

## Cobertura exata (AD; SG só em verificação funcional)
| Dimensão | Estado |
|---|---|
| 1280×720 (exato) | V: 8 rotas + 18 rotas (métricas) |
| 1366×768 (real 1366) | V métricas (8 rotas) |
| 1440×900 (real 1424/1440) | V métricas (8 rotas), captura painel claro |
| 1536×864 (real 1520/1536) | V métricas |
| 1920×1080 (real 1904/1920) | V métricas |
| 2560×1440 (real 2544) | V captura painel claro |
| 200% emulado (640×360@2) | V 12 rotas + captura |
| 125/150% | **N/V** nesta fase |
| Portal 360/390/768 | V só a página de entrada (sem overflow); 430 e ecrãs autenticados **N/V** |
| Escuro e claro | V (métricas e contraste nos dois; capturas escuro 1280, claro 1440/2560) |

## Resultados
- **Sem overflow horizontal** em nenhuma rota/largura testada. Scroll de página: Painel (1154-1234), Editar cliente (1100 a 1280; 1109 a 1366), O meu trabalho a 1536 (1042).
- **Editar cliente:** cabe sem scroll a 1440×900, 1536×864 e 1920×1080; **não cabe a 1280×720 nem 1366×768** (Guardar em y 1084/1085). Igual à fase inicial.
- **Comparação visual antes/depois (capturas 02, 04, 05, 06, 07, 10):** sem diferença visível nos achados VIS-01 a VIS-11. Painel: botões do cabeçalho encostados, KPIs com quebras desiguais, brilho nos controlos ativos; Painel 2560: vazio sob a coluna esquerda; Ficha: nome em 2 linhas; zoom 200%: botão de pesquisa partido. **Todos continuam abertos.**
- **Contraste numérico (texto, WCAG 2.x, script):** 6 rotas × 2 temas (Painel, Carteira, Mapa, Editar, Ficha, Permissões): 0 falhas, exceto **1 par por rota na Ficha (4,20:1, 12 px, número «0»)** nos dois temas. Limites: só texto simples; excluídos gradientes, brilhos, bordas, placeholders e estados desativados.
- **Animação:** `prefers-reduced-motion` existe no CSS (5 ocorrências, confirmado por pesquisa); efeito em execução **N/V**.

## Novos
- VIS-12 (P3): balão nativo de validação sobrepõe a barra superior (captura 12).
- VIS-13 (P3): campo mês «----▢» em branco no Novo cliente.

---

# Fase «v10» (8821, revisão independente limitada)

**Limite:** sem sessão autenticada na v10 (sessão expirada, Vault sem login para a 8821, takeover não repetido). Capturas minhas: só login a 390 (`evidencias/depois/ux-v10/01-login-390-claro.png`: sem overflow, hierarquia clara, ligações sublinhadas). Não revi visualmente Painel, Ficha, Editar cliente nem 2560 na v10.

| Item | Estado declarado (DEV, nível D) | Confirmado por mim |
|---|---|---|
| UX-002 Editar cliente: Guardar visível (y 712 a 1280×720; 760 a 1366×768), scroll mantém-se (≈1094 px) | Parcial | N/V |
| UX-007 Painel 2560: máx. 1840 px centrado a ≥2000 px | Parcial; 2560 real N/V | N/V |
| UX-008 8 px entre atalhos do Painel | Corrigido | N/V |
| UX-009 nome da Ficha numa linha (90→30 px) | Parcial | N/V |
| UX-015 «Primeiro mês» 161/175 px | Corrigido | N/V |
| UX-016 balão nativo removido; resumo de erros | Corrigido | Só vi a captura do DEV (iframe, resumo legível, Guardar visível) |
| Abertos sem tentativa: UX-003, UX-004, ícone «Editar», avatares, colunas desiguais do Painel | Abertos | — |

Observação sobre a captura do DEV: é um iframe sobre uma página mais larga (barra e cabeçalho duplicados à direita), logo serve de prova do resumo de erros, não de layout final.

## Fase v10 autenticada (RD-EXCELLENCE-002, base de comparação)

Medição ANTES das correções sobre a v10 preservada (8820, perfil SG, dados sintéticos): ver `Shared/RD-EXCELLENCE-002/ux-v10/MEDICOES-V10.md` (12 operações, atritos F-A…F-N, Etapa 3 parcial) e `medicoes-v10.json`. Atritos novos: Carteira com overflow horizontal a 375 px; histórico do cliente sem validação de pedido nem horas; «Situação do mês» da Carteira contradiz o Mapa; valor por omissão de «Mudar estado para» diferente do estado atual. Perfis AD/AF/AF2/CC/TC/AU e portal autenticado: N/V até desbloqueio de separadores de outro agente. Sem alterações a código.
