# Candidato local para a UX QA

> **Candidato atual: v10 (`v10-dev-excelencia-001-ronda2`) em http://127.0.0.1:8821.** A secção «v9» mais abaixo fica como histórico e continua válida para o Worker, as migrações e as contas.

## v10 · 2.ª regressão (2026-12-20, ERP Integration QA)

| Campo | Valor |
|---|---|
| Versão | `v10-dev-excelencia-001-ronda2` = v9 + 3 ficheiros do DEV (`backoffice/app.js`, `backoffice/styles.css`, teste novo `tests/excelencia-002.test.mjs`) |
| **URL para a UX QA** | **http://127.0.0.1:8821** (mesma porta, mesmo processo, mesmos dados) |
| Estado dos dados | **Preservado**: o servidor não foi reiniciado. Mantém 4 clientes (3 sintéticos mais «Delta Ensaio QA» criado pela UX) e as sessões e pedidos em memória |
| Como foi posto o v10 | Copiei só `app.js` e `styles.css` do `ERP-v10-candidato\delta` para a cópia congelada da 8821 (o servidor lê o front-end do disco a cada pedido, `Cache-Control: no-store`). O Worker em memória é o v9, **idêntico ao v10** (o manifesto v10 não altera Worker nem migrações). Os 2 ficheiros v9 ficaram guardados em `candidato-v9\anterior-v9\` do agente QA para reposição |
| Origem e Vault | Mantive a origem 8821 (única forma de não perder estado). **O Vault só tem logins da origem 8820**; não os copiei nem criei logins novos para a 8821 (sem manipular segredos). Quem testa na 8821 entra manualmente com as contas abaixo; as palavras-passe geram-se uma vez e estão no Vault (origem 8820) e em `.segredos` do agente QA. Pedido ao Luiz/MASTER: guardar as 7 contas também para `127.0.0.1:8821`, se quiserem |
| Manifesto DEV | `Shared\ERP-v10-candidato\MANIFESTO.json`, 75 entradas sha256; `delta\` com 3 ficheiros (docs 16, 17, 18 ainda não incluídos, segundo o DEV) |
| Contas | As mesmas 7 da v9 (`sg, ad, af, af2, cc, tc, au` @qa.ensaio.test); sugestão `ad@`. Para o reteste de UX-001 na interface: `tc@` ou `au@` |

### Verificações do v10 (nível A, executadas por mim)

| Verificação | Resultado |
|---|---|
| 75 ficheiros do manifesto vs repositório (sha256) | 75 iguais, 0 diferem, 0 em falta |
| `delta\` (3 ficheiros) vs repositório | 3 iguais |
| Manifesto v9 vs v10 | só diferem `backoffice/app.js`, `backoffice/styles.css` e o teste novo |
| Cópia usada pela 8821 vs manifesto v10 | 73/73 ficheiros (não-teste) iguais |
| 8821: página, `app.js`, `styles.css`, `ajuda.js`, `perfis.js`, `campos-ajuda.js`, `index.html` servidos vs manifesto | todos iguais |
| 8821: início de sessão com as 7 contas | 7/7 |
| `app.js` v10: sintaxe | OK |
| Dados da 8821 após a troca | 4 clientes, intactos |
| `npm run check` | 342/342, 0 falhas; tipos e build OK |
| Segurança, isolamento, permissões, privacidade | 189/189 |
| Migrações, persistência, recuperação | 36/36 |
| Fluxos | 63/63 passos |

Detalhe e comparação v8/v9/v10 em `../15-MATRIZ-DE-TESTES.md`; provas v10 em `integracao/v10/` (as v9 em `integracao/*-v9.*`, não foram sobrescritas).

### Para a UX QA retestar (não coberto por mim)
UX-002 (Guardar visível a 1280×720 e 1366×768), UX-005 (títulos dos estados vazios), UX-014/016 (resumo de erros e foco), UX-015 (campo «Primeiro mês»), contraste da Ficha, pesquisa a 200%, alvos pequenos, Painel a 2560, e perfis AU/AF/AF2/CC/TC na interface. Se o browser mostrar o visual antigo, recarregar com Ctrl+F5.

### Limites e avisos
- **8820** continua em estado misto (front-end do repositório = v10, Worker v8) e não foi reiniciada: **não usar**.
- Reiniciar a 8821 perde os dados em memória (volta a 3 clientes sintéticos) e o front-end v10 teria de ser reaplicado ao pacote.
- Pacote `Shared\ERP-v9-local` (porta 8831) continua v9; não foi reconstruído em v10.
- N/V: browser real, LCP/INP/CLS, zoom real, leitor de ecrã, portal autenticado, D1/Workers reais, homologação. Sem commit, publicação, produção ou dados reais.

---

# Histórico · candidato v9

Gerado em 2026-12-20 por ERP Integration QA. Tarefa RD-EXCELLENCE-001, fase após correções.

## Identificação

| Campo | Valor |
|---|---|
| Versão | `v9-dev-excelencia-001` (v8 `aceitacao-ux-05719ec5d35a` mais o delta do DEV, 6 ficheiros) |
| **URL para a UX QA** | **http://127.0.0.1:8821** |
| Estado | Em execução (processo `node qa/servidor.mjs --porta=8821`, PID 2776), cópia congelada em `Agents\<agente>\candidato-v9` |
| Dados | Sintéticos, em memória: 3 clientes (Alfa, Beta, Gama), isolados. Nada é gravado em disco, nenhuma base real é tocada |
| Migrações | 0001..0027 (26 ficheiros). A 0027 é nova (índices da auditoria e coluna `portal_sessoes.ultimo_uso`) |
| Pacote para abrir noutro PC | `Shared\ERP-v9-local\Abrir-ERP-v9.bat` (porta 8831, leia `LEIA-ME.txt`) |
| Manifesto do DEV | `Shared\ERP-v9-candidato\MANIFESTO.json` (74 entradas sha256) |

## Contas de ensaio (todas fictícias, domínio `@qa.ensaio.test`)

| Conta | Perfil | Notas |
|---|---|---|
| `sg@qa.ensaio.test` | cargo SG (Sara Gestora QA) | acesso global |
| `ad@qa.ensaio.test` | cargo AD (André Admin QA) | **sugestão de arranque** |
| `af@qa.ensaio.test` | cargo AF (Filipa Administrativa QA) | tem `clientes.editar` (por desenho) |
| `af2@qa.ensaio.test` | cargo AF (Duarte Administrativo QA) | idem, ver UX-001 abaixo |
| `cc@qa.ensaio.test` | cargo CC (Carla Contabilista QA) | |
| `tc@qa.ensaio.test` | cargo TC (Tiago Técnico QA) | só vê a sua carteira |
| `au@qa.ensaio.test` | cargo AU (Aurora Auditora QA) | sem permissão de edição |

As palavras-passe **não estão neste ficheiro**. Estão apenas no Vault do OpenBot (e em `.segredos\ensaio-qa.json` do agente QA). O pacote `ERP-v9-local` gera palavras-passe novas no primeiro arranque.

## O que mudou em relação à v8 (delta DEV)

| Ficheiro | Alteração |
|---|---|
| `migrations/0027_*.sql` | Índices `auditoria_em` e `auditoria_util_acao_em`; coluna `portal_sessoes.ultimo_uso` |
| `worker/auditoria.mjs` | `purgar()` opcional: só apaga com `AUDITORIA_RETENCAO_DIAS` inteiro ≥ 90; desligada por omissão |
| `worker/index.mjs` | `scheduled` chama a purga depois da rotina diária |
| `worker/portal.mjs` | Inatividade de 60 min na sessão do portal; limite de 20 falhas por IP em 15 min (HTTP 429) |
| `backoffice/app.js` | Ajustes de interface do DEV |
| `tests/excelencia-001.test.mjs` | Testes novos (não incluído no pacote) |

## Verificações feitas ao candidato (nível A, executadas por mim)

| Verificação | Resultado |
|---|---|
| 74 ficheiros do manifesto vs repositório (sha256) | 74 iguais, 0 diferem, 0 em falta |
| 6 ficheiros do `delta\` vs repositório | 6 iguais |
| Pacote `ERP-v9-local\erp` (73 ficheiros) vs manifesto | todos iguais |
| 8821: página 200; `app.js`, `styles.css`, `ajuda.js`, `perfis.js`, `campos-ajuda.js`, `index.html` servidos vs manifesto | iguais |
| 8821: início de sessão com as 7 contas | 7/7 |
| Scripts | `scripts/verificar-manifesto-v9.mjs`, `scripts/verificar-candidato.mjs` |

## Porta 8820 (estado anterior preservado)

A 8820 **não foi reiniciada** e mantém a base sintética da v8 com o estado que a UX já tinha criado. O servidor de ensaio serve o front-end diretamente da pasta `backoffice/` do repositório, mas o Worker foi carregado em memória no arranque. Por isso a 8820 está em **estado misto**: `app.js` da v9 sobre Worker da v8. Para a v9 completa a UX deve usar **8821**. Não usar a 8820 como evidência da v9.

## Como repor o estado

- Reiniciar o processo da 8821 recria os 3 clientes sintéticos (perde alterações feitas durante a revisão da UX).
- A 8821 é independente da 8820, da 8830 (pacote v8 parado), da 8831 (pacote v9, só quando aberto) e do `rd-erp-preview` (dados reais, não tocado).

## Limites

- Dados sintéticos pequenos: não representam carga real. A paginação do arranque e do período continua em falta (INT-02).
- A purga de auditoria existe mas está desligada; ativar exige decisão de retenção validada por jurista/CNPD (não verificado por mim).
- UX-001 (AF2 edita cliente): confirmado ao nível da API que sem `clientes.editar` o servidor devolve 403, e o cargo Administrativo tem essa permissão por desenho. Não é defeito do servidor; a UX deve avaliar a clareza da interface.
- Não verificado (N/V): comportamento em browsers reais, LCP/INP/CLS, D1/Workers reais, homologação `rd-erp-homolog`, concorrência.
- Sem commit, publicação ou migração em homologação. 59 ficheiros com alterações por submeter no repositório (inclui 0025, 0026, 0027 e testes não rastreados, INT-10).
