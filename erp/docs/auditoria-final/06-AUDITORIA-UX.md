# 06 - Auditoria UX (estado «antes»)

Responsável: UX QA · RD-EXCELLENCE-001 · 2026-12-20 · v8 em 8820 (sintético). Sem 10/10 reivindicado.

## Nota inicial (0-10, avaliação humana parcial)
**Nota global: N/V.** Impressão parcial: Carteira, Ficha e Utilizadores estão limpos; Painel, Editar cliente (<1400 px) e permissões têm falhas abaixo. Só foram cobertos alguns ecrãs e perfis (ver 02).

## Falhas por gravidade

### P1
**UX-001 · Perfil «sem edição» consegue editar e guardar cliente**
- Ecrã: s05-novo-cliente `?id=`. Perfil: AF2 (Duarte, Administrativo sem edição).
- Reprodução: entrar como AF2 → colar `#/s05-novo-cliente?id=<id do cliente>` → «Guardar cliente».
- Esperado: formulário só de leitura ou «Sem permissão». Observado: 31 campos editáveis, 0 desativados; guardar devolveu «Cliente guardado.» (guardado sem alterar valores). A Carteira não mostra «Editar», logo o bloqueio é só visual e o servidor aceitou.
- Causa provável: falta guarda de rota e verificação de permissão no servidor para edição. Risco: alto (integridade de dados). Pedir a Integração QA confirmação por API. Estado: aberto. Reteste: AF2 deve receber recusa.

### P2
- **UX-002 · Editar cliente a 1280×720**: altura 1100 px, «Guardar cliente» em y 1048-1084 (abaixo da dobra). Falha o pedido «compactar sem scroll» abaixo de 1400 px. A 1440×900 passa. Campo «Primeiro mês» mostra «jan▢» (ano cortado).
- **UX-003 · «Obrigações em atraso 0 · 3 com prazo por validar»** no Painel com 3 obrigações de 07/12 «Pendente» (hoje 20/12); O meu trabalho (AF2) com prazos de 30/09 «por confirmar» e «Em atraso 0». Leitura ambígua/possivelmente enganadora; decisão de regra de prazos necessária.
- **UX-004 · Perfis com sufixo «(antigo)»** (Auditor, Contabilista, Técnico) sem explicação. Em «Técnico responsável» aparece um perfil administrativo.
- **UX-005 · Salto de níveis de título** em Tarefas, Kanban, Pedidos e Cofre (1 por ecrã).
- **UX-006 · Fecho mensal** acessível por rota mas fora do menu, e «Sem permissão» para Administrador.
- **UX-007 · Painel a 2560 px**: conteúdo estica a 2309 px sem largura máxima; coluna esquerda termina a y≈800 com grande vazio.

### P3
- UX-008 Ações duplicadas no Painel (cabeçalho e barra lateral: Novo cliente, Nova tarefa, Pedir documentos, Registar documento); «Criar tarefa» mais forte que as outras.
- UX-009 Ficha: nome do cliente quebra em 2 linhas por 5 botões; ícone «Editar» ambíguo; avatares da equipa sobrepõem a etiqueta; colunas de alturas desiguais.
- UX-010 Menu «Clientes» expandido a 1280×720: barra lateral com scroll próprio, «Gestão do gabinete» encostada a «Acesso rápido».
- UX-011 Carteira sem seleção em massa.
- UX-012 Ruído `401` na consola do login.
- UX-013 Alvos de clique < 24 px: 2-11 por ecrã.

## O que passou
Skip link é o primeiro elemento tabulável; um h1 por ecrã; sem inputs sem rótulo; sem overflow horizontal da página; Ctrl+K abre «Procurar ecrã ou cliente» e Esc fecha; tempo de carga ~0,8-1,0 s por rota (inclui 500 ms de espera do script); Carteira → Ficha em ~387 ms.

## Fluxos medidos
Só tempos de navegação e login foram medidos. **Cliques/etapas/tempos dos 7 cenários (início do dia, novo cliente, processo contabilístico, ausência, portal mobile, administração, erros): N/V nesta ronda.** Não há métricas inventadas.

## Referências pesquisadas
**Nesta ronda não foi feita pesquisa web nova**; as fontes iniciais da missão ficam como **N/V (por consultar)**: help.taxdome.com, karbonhq.com, manual.toconline.pt, linear.app/docs/filters, carbondesignsystem.com (data table), design-system.service.gov.uk (check answers), w3.org/WAI/tutorials/forms/notifications. Nível de evidência atual das conclusões: **D (observação interna)**, que sozinha é insuficiente para decisões de produto. A tabela produto/URL/data/adotar-adaptar-rejeitar fica para a ronda seguinte.

## Limites
Sem portal, sem perfis SG/AF/CC/TC, sem modais/estados vazios/erro sistemáticos; ver 02.

---

# Fase «depois» · revalidação do candidato v9 (8821)

Data: 2026-12-20 · UX QA · candidato `v9-dev-excelencia-001` em http://127.0.0.1:8821 (dados sintéticos, isolado). Provas em `evidencias/depois/ux/`. Sem código alterado. Pareceres abaixo são independentes e limitados à cobertura indicada.

## Cobertura exata
- **Contas usadas na v9:** AD (André) e SG (Sara; a sessão foi aberta pelo utilizador no pedido de entrada, em vez de AU). **AU, AF, AF2, CC, TC: não testadas na v9 (N/V).** O Vault só tem logins da porta 8820; a 8821 exigiu entrada manual.
- **Rotas:** 18 rotas varridas como AD a 1280×720 escuro; 8 rotas a 1366×768, 1440×900, 1536×864 e 1920×1080; 12 a 640×360@2 (zoom 200% emulado); ecrã de entrada do portal a 360/390/768.
- **Fluxos medidos (AD, 1280, escuro):** novo cliente e pedir documentos.

## Comparação com a fase inicial
| ID | Antes (v8) | Depois (v9) | Estado |
|---|---|---|---|
| UX-001 AF2 edita cliente | UI editável, servidor aceitou | DEV/Integração: AF tem `clientes.editar` por desenho, 403 sem a permissão (API, não repetido por mim na UI) | **Reclassificado: por desenho.** Resta clareza (o perfil «Administrativo» edita clientes); reteste da UI com perfil sem edição: N/V |
| UX-002 Editar cliente 1280 | Guardar em y 1084, scroll 1100 | Igual (1100; 1085 a 1366; cabe a ≥1440 e 1536/1920) | **Aberto (P2)** |
| UX-003 «Em atraso 0 · 3 com prazo por validar» | presente | presente, igual (3 pendentes 07/12) | **Aberto (decisão do Luiz)** |
| UX-004 «(antigo)» | presente | não revalidado (perfis não abertos) | N/V |
| UX-005 saltos de título | 4 ecrãs | persiste **nos estados vazios** (h1→h3 em Tarefas, Kanban, Pedidos, Cofre); 14 ecrãs sem salto | **Parcial** |
| UX-006 Fecho mensal | «Sem permissão» | igual (AD e SG) | Por desenho (DEV) |
| UX-007 Painel 2560 | vazio e largura total | igual | **Aberto (P3/P2)** |
| UX-008…010, 013 | presentes | presentes (botões do cabeçalho do Painel encostados; ficha com nome em 2 linhas e ícone «Editar» solar; alvos < 24 px 2-11 por ecrã) | **Abertos (P3)** |
| UX-012 401 na consola | presente | presente (também `/api/portal/eu`) | Aberto (P3) |

## Mudanças observadas a favor (v9 / delta)
- Carteira com filtros na URL (`?q=&status=&owner=…`) e paginação «1 a 3 de 3» em ecrã estreito.
- Ajuda de «Primeiro mês a tratar» explica o que não é criado («Mês de referência. Não são criadas obrigações anteriores…»).
- Mapa de obrigações no Painel mostra «3 clientes».
- Gaveta «Novo pedido de documentos» com cliente pré-selecionado e aviso «Nenhuma mensagem é enviada ao cliente».

## Novos achados
- **UX-014 (P2) erros de formulário só por balão nativo:** em Novo cliente, «Guardar» sem campos mostra só «Selecione um item da lista.» sobre o cabeçalho, sem resumo de erros (W3C/GOV.UK; prioridade P1 de Mockups). Captura 12.
- **UX-015 (P3) campo «Primeiro mês a tratar»** continua com `input month` apertado (mostra «----▢» em branco ou «jan▢»). Captura 6 e 12.
- **UX-016 (P3)** o balão de validação cobre migalhas/cabeçalho fixo.

## Fluxos medidos (v9, AD, 1280×720, automático por script; tempos incluem esperas de 400-1200 ms)
| Fluxo | Cliques/interações | Ecrãs | Erros | Tempo | Resultado |
|---|---|---|---|---|---|
| Novo cliente (Painel → ficha) | 1 clique + 2 textos + 4 listas + 1 mês + 1 guardar = **9**; 9 campos obrigatórios (2 pré-preenchidos) | 2 | 1 (validação nativa, 1.º «Guardar» vazio) | form em 0,86 s; preenchimento+guardar ≈ 3,3 s por script | «Cliente guardado.» e abre a ficha |
| Pedir documentos (Ficha) | 1 clique + 1 título + 1 criar = **3** | 1 (gaveta) | 0 | ≈ 1,6 s | «Pedido criado.» |
Tempo humano real: **N/V**. Cenários 1, 3, 4, 5 (portal autenticado), 6, 7 completos: **N/V**.

## Parecer independente (UX/funcional, v9)
A v9 mantém identidade e fluxos e os dois fluxos testados funcionam sem erro funcional. As melhorias visíveis são pequenas (filtros na URL, paginação, ajuda do mês). **Os achados visuais e de layout da fase inicial praticamente não mudaram** (UX-002, 003, 007…010 abertos). Não há P0 nem P1 de UX confirmado na v9; o P1 inicial foi reclassificado por desenho. **Nota global: N/V; não atribuo nota nem afirmo 10/10.** Impressão (humana, parcial): produto coerente e limpo nos ecrãs vistos, ainda abaixo de «produto caro» no Painel, na Ficha e no formulário de cliente.

## Limites da fase «depois»
Sem perfis AU/AF/AF2/CC/TC; sem portal autenticado (sem conta de portal); zoom real e testes humanos N/V; larguras reais ≈ solicitadas menos a barra (1280 exato em 1280×720; 1424, 1520, 1904, 2544 nos outros); porta 8820 não usada.

---

# Fase «v10» (8821, revisão independente limitada)

**Limite:** sem sessão autenticada (expirada; Vault só tem origem 8820; takeover não repetido). Fluxos Novo cliente (9 interações) e Pedir documentos (3) **não foram remedidos na v10**; valem os números da v9. A v10 declara só alterações de `app.js`/`styles.css` (Worker idêntico à v9), e a Integração QA confirma 63/63 passos S1–S7 e 342/342 testes, sem tempos de interface.

| ID | Estado declarado v10 | Verificação UX QA |
|---|---|---|
| UX-005 | Corrigido (h2 nos vazios e Kanban) | N/V na interface |
| UX-014 | Corrigido (resumo, foco, `aria-invalid`) | Captura do DEV vista (7 erros listados, Guardar visível); fluxo não reproduzido. Login mantém validação inline sem resumo |
| UX-015, UX-016, CON-01, UX-008 | Corrigidos | N/V |
| UX-002, UX-007, UX-009, UX-013 | Parciais | N/V |
| UX-001 | Reclassificado | Reteste com `tc@`/`au@` por fazer |
| UX-003, UX-004, UX-012 | Abertos (decisões do Luiz) | — |

**Parecer independente:** não consigo confirmar a v10 além do ecrã de login e da entrada do portal (sem regressões). Sem nota nem 10/10. Para fechar: guardar no Vault os logins de `127.0.0.1:8821` (ou nova sessão) e repetir V1–V8 na v10.

## Fase v10 autenticada (RD-EXCELLENCE-002, base de comparação)

Medição ANTES das correções sobre a v10 preservada (8820, perfil SG, dados sintéticos): ver `Shared/RD-EXCELLENCE-002/ux-v10/MEDICOES-V10.md` (12 operações, atritos F-A…F-N, Etapa 3 parcial) e `medicoes-v10.json`. Atritos novos: Carteira com overflow horizontal a 375 px; histórico do cliente sem validação de pedido nem horas; «Situação do mês» da Carteira contradiz o Mapa; valor por omissão de «Mudar estado para» diferente do estado atual. Perfis AD/AF/AF2/CC/TC/AU e portal autenticado: N/V até desbloqueio de separadores de outro agente. Sem alterações a código.
