# 11 · Segurança: revisão defensiva (autenticação, permissões, isolamento, cofre, portal)

Auditor: ERP Integration QA · 2026-12-20 · Script: `evidencias/testes/integracao/scripts/ex-seguranca.mjs` · Resultado: `seguranca-isolamento.json`, `logs/ex-seguranca.log`.

**Âmbito e limites.** Revisão defensiva em instância isolada (SQLite em memória, Worker real, dados e contas sintéticos). Não é teste de intrusão externo nem auditoria independente certificada. Não toquei em 8802/8804/produção/dados reais, não contornei autenticação nem bloqueios do browser, e não alterei código. **Não se declara conformidade com o RGPD nem «10/10»**: só o que foi testado, com resultado, e os riscos residuais.
MFA: fica **como decidido** (DECISIONS 2026-12-14 «MFA retirado», risco aceite; segunda camada prevista = Cloudflare Access, ainda por configurar). Não o reintroduzo.

## 1. Resultado global

| Grupo | Verificações | OK | Falhas |
|---|---|---|---|
| A Autenticação obrigatória, CSRF, cabeçalhos, robustez de entrada | 17 | 17 | 0 |
| B Login, bloqueio, sessões, palavras-passe, contas | 39 | 39 | 0 |
| C Matriz de permissões e escalada de privilégio | 7 (252 sondas: 36 rotas × 7 perfis, mais 2 de UX-001) | 7 | 0 |
| D Isolamento por carteira (cofre, documentos, pedidos, tarefas, horas, obrigações, clientes) | 58 | 58 | 0 |
| E Cofre | 18 | 18 | 0 |
| F Portal do cliente (v9: F20 passa a F20–F28: inatividade, limite por IP, índices) | 28 | 28 | 0 |
| G Privacidade e fugas | 16 | 16 | 0 |
| H Purga opcional da auditoria (v9) | 6 | 6 | 0 |
| **Total (v9-dev-excelencia-001)** | **189** | **189** | **0** |

Linha de base v8 (`seguranca-isolamento-v8-inicial.json`): 173/173. Na v9, F20 (que afirmava a ausência de coluna de atividade no portal) foi substituída por F20–F28 porque a v9 a introduz de propósito (+8), C06/C07 (+2) e H01–H06 (+6): 173 − 1 + 9 + 2 + 6 = 189 (F: 20 → 28, C: 5 → 7, H novo).

Calibração: a 1.ª execução teve 19 falhas, todas **erros do meu teste** (URL de CSRF, cabeçalhos só no `fetch` principal, permissão necessária em `/api/geracao`, CC/TC sem cofre por desenho, NIF com espaços), corrigidos no script; nenhuma era defeito da aplicação. Resultado final v8: 173/173; v9: 189/189. Na corrida v9 houve ainda 1 falha da v8-F20 (asserção desatualizada, não defeito) e 3 ajustes do meu teste (regex do plano F28, campos do cliente em C06, ordem de índice). Isto mede o que o script cobre: **não prova ausência de falhas**.

## 2. Autenticação e sessões (A, B)

- Todas as 37 rotas da equipa e as do portal dão 401 sem sessão; rota desconhecida 404; corpos inválidos 400/413/415; nunca 5xx.
- CSRF: POST com `Origin` de outro site ou sem `Origin` → 403, incluindo login. GET não altera estado.
- Cabeçalhos presentes: nosniff, X-Frame-Options DENY, Referrer-Policy, HSTS, CSP, Permissions-Policy; API com `Cache-Control: no-store`. CSP sem `unsafe-eval` e com `script-src` restrito; mantém `style-src 'unsafe-inline'` (INT-06).
- Cookie `HttpOnly`, `SameSite=Strict`, `Path=/`, `Secure` em https.
- Sem enumeração de contas (mesma resposta; tempos semelhantes, tolerância 40 %, **amostra pequena**).
- Bloqueio: 5 falhas/15 min por conta (429); 20 falhas/15 min por IP (só se existir `cf-connecting-ip`); outro IP não afetado.
- Sessão: 8 h absolutas e 30 min de inatividade; revogada no servidor ao sair, ao mudar/repor palavra, ao desativar; tokens guardados só como SHA-256.
- Palavra-passe: 12–128 caracteres, letras e números; PBKDF2 com sal por utilizador e pepper fora da base; **100 000 iterações** (G10).
- Contas: não se desativa a própria nem o último Administrador; palavra temporária mostrada uma vez e obriga a mudar; permissões lidas do cargo a cada pedido (retirar permissão tem efeito imediato).

## 3. Permissões e escalada (C)

36 rotas × 7 perfis (SG, AD, AF, AF2, CC, TC, AU): 403 **exatamente** quando falta a permissão do cargo, sem 401/5xx. Só Administrador cria contas e cargos; CC e AF não se atribuem o cargo Administrador; cargos novos não recebem permissões só-de-administrador; `id` enviado pelo cliente não é aceite (mass-assignment).

## 4. Isolamento por carteira (D, 58/58)

TC (carteira Beta) e CC (Alfa+Beta) **nunca** acedem a Gama: cofre (404), documentos (download, listagem, upload), pedidos, tarefas (e respetivo histórico), horas e totais, obrigações, edição de clientes, contactos, arranque, período e pesquisa. AU (auditor) só consulta (403 a escritas). Notas rápidas privadas. E-mails da equipa só para quem tem `equipa.consultar`. Uploads: assinatura de ficheiro (HTML com extensão .pdf → 415), .exe 415, vazio 422, duplicado 409 (SHA-256), `../` saneado, > 15 MB 413, CSV descarregado como anexo com nosniff.

## 5. Cofre (E, 18/18)

Reautenticação 15 min (erro 403; palavra errada 403); acesso revogado bloqueia a revelação mesmo ao SG; teto por hora (300 em produção, 3 no ensaio) com 429 e auditoria; alerta de anomalia (30/10 min) auditado uma vez por janela; segredos em repouso AES-GCM com IV único por registo e **id do acesso como dado autenticado** (copiar o segredo para outro acesso não decifra); chave errada → falha fechada; sem `CHAVE_COFRE` o cofre falha fechado; referência com «senha:» e links `javascript:` ou com utilizador:senha recusados.
Por desenho: a decisão 2026-12-14 «Cofre sem justificação» retirou a justificação da revelação.

## 6. Portal (F, 20/20)

Cliente vê só o seu resumo, sem campos internos (cc/tc, notas, NIF, credenciais); não entrega no pedido de outro cliente (404); cookie do portal não serve na API da equipa e vice-versa; 5 falhas bloqueiam; repor/desativar termina sessões. Residual: sem inatividade nem limite por IP (INT-04).

## 7. Privacidade e fugas (G, 16/16)

Nenhuma resposta (114 registadas) contém hash/sal/segredos fora de «revelar»; auditoria (120 eventos) sem segredos nem palavras; filtro de auditoria remove chaves sensíveis mesmo que gravadas por engano; `LIKE` com `%`/`_` escapado; logs do Worker no ensaio sem segredos; **0 exceções não tratadas**. Ver `12-PRIVACIDADE.md`.

## 8. Problemas priorizados (formato do item 15)

Nenhum P0. Nenhum defeito de código de severidade P1 foi encontrado pelos testes. O P1 é de **processo**.
Estado de todos: **Aberto** (nenhuma correção feita por mim). Só o DEV altera código; commit só com aprovação do Luiz.

### INT-01 · P1 · Portões de produção em aberto (processo, não código)
- **Módulo/ecrã:** infraestrutura, cofre, backup · **Evidência:** P07/P08 (chave e pepper fora do backup), `docs/PRODUCAO.md`, DECISIONS 2026-12-14.
- **Reprodução:** `ex-migracoes.mjs` P07, P08; ler `PRODUCAO.md`.
- **Esperado:** antes de dados reais: Cloudflare Access (2.ª camada), chaves `CHAVE_COFRE`/`PEPPER` com custódia fora do backup, backup/restauro ensaiado na Cloudflare, RGPD validado por jurista, D1 de produção com 0008..0026.
- **Observado:** D1 `rd-erp` só em 0006 e não implantada; sem Access; sem rotina de backup comprovada; minutas RGPD «Proposto». Perder a chave ou o pepper torna acessos e cofre irrecuperáveis.
- **Causa:** trabalho ainda em fase de homologação. **Referência:** OWASP ASVS (gestão de chaves), CISA AA23-208A (B/C). **Solução:** fechar os portões de `PRODUCTION_GATE`; ensaiar restauro real. **Ficheiros:** `docs/PRODUCAO.md`, `wrangler*.jsonc`. **Risco:** perda de dados/acessos ou exposição na entrada em produção. **Reteste:** checklist `20` com todos os itens «Verificado» e um restauro real documentado.

### INT-02 · P2 · `/api/arranque` e `/api/periodo` sem paginação
- **Evidência:** `fluxos-desempenho.json`; **Reprodução:** `ex-fluxos.mjs`, N=1 000. **Esperado:** resposta limitada. **Observado:** 549 KiB e 1 026 KiB (Admin); 517 KiB (CC) a 1 000 clientes, crescimento linear. **Causa:** a API devolve tudo e o cliente filtra. **Referência:** web.dev CWV (B). **Solução:** paginar/janela por período e carteira, ou compactar (compressão HTTP é provavelmente aplicada pela Cloudflare: N/V). **Ficheiros:** `worker/clientes.mjs`, `worker/obrigacoes.mjs`, `backoffice/app.js`. **Risco:** lentidão em carteiras grandes; impacto no browser N/V. **Reteste:** repetir com N=1 000; bytes limitados e INP/LCP medidos no browser.

### INT-03 · P2 · Auditoria sem índice e sem purga · **estado v9: corrigido e verificado (índice); purga opcional, desligada por omissão**
- **Reteste v9 (nível A):** migração 0027 cria `auditoria_em` e `auditoria_util_acao_em`. F27/F28: o plano passa a `SCAN auditoria USING INDEX auditoria_em` sem `TEMP B-TREE` e o contador usa `COVERING INDEX auditoria_util_acao_em`. M11: 0 de 17 consultas com varrimento total. A/B com 41 789 linhas: listagem de 500 p50 62,9 → 0,75 ms; contador de revelações 3,28 → 0,013 ms; filtro por ação com `LIKE` 8,9 → 6,4 ms (ganho pequeno). Purga H01–H06: só apaga com `AUDITORIA_RETENCAO_DIAS` inteiro ≥ 90, valores inválidos ignorados, não toca noutras tabelas. **Fica aberto:** a política de retenção não está ativa (decisão e validação legal do prazo: N/V) e a D1 real não foi medida.
- Ficha original (v8): · **estado v9: corrigido e verificado (índice); purga opcional, desligada por omissão**
- **Reteste v9 (nível A):** migração 0027 cria `auditoria_em` e `auditoria_util_acao_em`. F27/F28: o plano passa a `SCAN auditoria USING INDEX auditoria_em` sem `TEMP B-TREE` e o contador usa `COVERING INDEX auditoria_util_acao_em`. M11: 0 de 17 consultas com varrimento total. A/B com 41 789 linhas: listagem de 500 p50 62,9 → 0,75 ms; contador de revelações 3,28 → 0,013 ms; filtro por ação com `LIKE` 8,9 → 6,4 ms (ganho pequeno). Purga H01–H06: só apaga com `AUDITORIA_RETENCAO_DIAS` inteiro ≥ 90, valores inválidos ignorados, não toca noutras tabelas. **Fica aberto:** a política de retenção não está ativa (decisão e validação legal do prazo: N/V) e a D1 real não foi medida.
- Ficha original (v8):
- **Evidência:** M11 (`SCAN`, `TEMP B-TREE`), `scheduled` só corre `geracao.rotinaDiaria`. **Reprodução:** `EXPLAIN QUERY PLAN SELECT * FROM auditoria ORDER BY em DESC LIMIT 500`. **Esperado:** `SEARCH` com índice; retenção aplicada (docs/legal propõem 2 anos). **Observado:** varrimento; a tabela só cresce (41 789 linhas a N=1 000). **Causa:** migração 0001 sem índice. **Referência:** RGPD art. 5.º(1)(e) (limitação da conservação; prazos legais **não verificados**). **Solução:** migração com índices `(em)` e `(utilizador,acao,em)` + purga agendada. **Ficheiros:** `migrations/`, `worker/auditoria.mjs`, `worker/cofre.mjs`, `worker/geracao.mjs`. **Risco:** degradação gradual e retenção excessiva. **Reteste:** M11 sem varrimento; teste de purga em cópia.

### INT-04 · P2 · Portal sem inatividade nem limite por IP · **estado v9: corrigido e verificado (ensaio sintético)**
- **Reteste v9 (nível A):** F20 coluna `ultimo_uso`; F22 sessão com 30 min de inatividade continua válida; F23 com 2 h → 401 (limite 60 min); F24 20 falhas do mesmo IP → 429; F25 IP bloqueado recebe 429 mesmo com credenciais corretas; F26 outro IP → 200. Limitação: o IP vem de `cf-connecting-ip` (em produção depende da Cloudflare, N/V).
- Ficha original (v8): · **estado v9: corrigido e verificado (ensaio sintético)**
- **Reteste v9 (nível A):** F20 coluna `ultimo_uso`; F22 sessão com 30 min de inatividade continua válida; F23 com 2 h → 401 (limite 60 min); F24 20 falhas do mesmo IP → 429; F25 IP bloqueado recebe 429 mesmo com credenciais corretas; F26 outro IP → 200. Limitação: o IP vem de `cf-connecting-ip` (em produção depende da Cloudflare, N/V).
- Ficha original (v8):
- **Evidência:** F19, F20. **Reprodução:** inspecionar `portal_sessoes` (sem coluna de atividade); falhar logins de várias contas a partir do mesmo IP. **Esperado:** inatividade (ex.: 30 min como na equipa) e limite por IP. **Observado:** só 8 h absolutas e bloqueio por conta. **Referência:** OWASP Session Management Cheat Sheet (B). **Solução:** coluna de atividade + `login_falhas_ip` também no portal. **Ficheiros:** `worker/portal.mjs`, nova migração. **Risco:** sessão esquecida em PC partilhado; pulverização de palavras. **Reteste:** F19/F20 passam a exigir 401 após inatividade.

### INT-05 · P3 · `cofre/utilizadores` devolve todos os nomes de utilizador decifrados numa chamada
- **Evidência:** D10. **Esperado:** nomes só por revelação individual contada pelo teto/anomalia. **Observado:** uma chamada devolve todos os visíveis, auditada uma vez com total, fora do teto de 300/h. Palavras-passe nunca. **Causa:** decisão de conveniência (pesquisa). **Referência:** OWASP Authorization/IDOR (B). **Solução:** contar cada nome para o teto/anomalia, ou limitar por pedido. **Ficheiros:** `worker/cofre.mjs`. **Risco:** exfiltração em massa de nomes por sessão comprometida. **Reteste:** D10 e E09 com o novo limite.

### INT-06 · P3 · CSP com `style-src 'unsafe-inline'`
- **Evidência:** A15n. **Solução:** nonces/hashes ou mover estilos inline para CSS (esforço no `backoffice/`). **Risco:** baixo (scripts restritos). **Reteste:** A15 sem `unsafe-inline` e interface sem regressões visuais (UX QA). **Ficheiros:** `worker/index.mjs`, `backoffice/*`. **Referência:** OWASP CSP (**não consultada**: lacuna).

### INT-07 · P2 · PBKDF2 a 100 000 iterações (OWASP recomenda 600 000 ou Argon2id)
- **Evidência:** G10; OWASP Password Storage Cheat Sheet (B; valor 600 000 confirmado por fontes secundárias). **Observado:** o teto de 100 000 nos Workers só foi encontrado em blog (nível C, lord.technology 2024); **sem confirmação oficial**. **Mitigações existentes:** pepper externo, bloqueio por conta e IP, palavra ≥ 12. **Solução:** verificar num Worker real se mais iterações cabem no limite de CPU; senão documentar o risco aceite ou migrar para um KDF suportado. **Ficheiros:** `worker/auth.mjs`. **Risco:** brute-force offline se a base e o pepper vazarem. **Reteste:** G10 com o valor decidido e medição de CPU em Worker real.

### INT-08 · P2 · `wrangler.jsonc` de produção ainda tem R2 `DOCS` e não define `ARMAZENAMENTO=supabase`
- **Evidência:** `worker/armazenamento.mjs` só usa Supabase com `env.ARMAZENAMENTO === 'supabase'`; `wrangler.homolog.jsonc` define-o. **Esperado:** configuração de produção alinhada com a decisão do Supabase. **Observado:** divergência. **Solução:** decisão do Luiz e alinhar a configuração. **Ficheiros:** `wrangler.jsonc`. **Risco:** documentos reais em armazenamento não previsto. **Reteste:** ler a configuração de produção e o teste de armazenamento.

### INT-09 · P3 · Documentação desatualizada · **estado v9: parcial (README alterado (338 testes); `AGENTS.md` continua inexistente; RGPD.md não reverificado)**
- README (1.ª fatia local, porta 8791); `docs/RGPD.md` linha 17 «revelação com justificação» (decisão posterior retirou-a) e «Não há categorias especiais nem documentos» (o módulo de documentos existe); `INDICE.md` incompleto; sem `AGENTS.md`. **Risco:** decisões sobre premissas erradas. **Reteste:** revisão cruzada com DECISIONS.

### INT-10 · P2 · Ficheiros necessários sem versionamento e higiene do repositório
- **v9: parcial** (DEV tratou `.gitignore`/README em parte; continuam por rastrear `migrations/0025`, `0026`, `0027` e os testes novos). Original: `migrations/0025`, `0026` e 5 testes CRM não versionados; 6 `app.backup-pre-*.js`, `styles.backup-*.css`, `*.log` e capturas no diretório; salto 0007; legado `src/`, `server/`, `backoffice/data.js`. **Risco:** clone ou implantação sem 0025/0026; ruído. **Solução:** o DEV decide e o Luiz aprova o commit; ignorar logs/backups. **Reteste:** `git status` limpo de ficheiros necessários; `git ls-files migrations` completo.

### INT-11 · P3 · Reativar utilizador não devolve a carteira transferida
- **Evidência:** S4. **Esperado/observado:** o utilizador volta a entrar, mas a carteira fica no destino (reatribuir à mão). **Risco:** surpresa operacional. **Solução:** informar claramente na interface ou oferecer devolução. **Ficheiros:** `worker/utilizadores.mjs`. **Reteste:** S4.

### INT-12 · P3 · Sem rota de apagamento/anonimização
- **Evidência:** D55; `docs/RGPD.md` («hoje manual na base»). **Risco:** pedidos de apagamento exigem intervenção direta na base. **Solução:** procedimento documentado e ensaiado, e/ou rota com auditoria (depende de validação jurídica sobre prazos de conservação legais). **Reteste:** ensaio de procedimento em cópia sintética.

## 9. Informativo (não é defeito)

CC/TC legados sem cofre (desenho; confirmar com o Luiz se querem cofre por carteira: o ensaio cobre-o com cargo personalizado); `auditoria` sem FK; 6 colunas de ligação sem índice (v9: `auditoria.utilizador` resolvida pela 0027); migrações não idempotentes (a D1 protege); o export de backup inclui hashes de sessão.

## 10. Fontes (consultadas em 2026-12-20; A observada, B oficial, C estudo/blog, D comercial)

- OWASP ASVS (4.0.3 V2/V3; ASVS 5.0 existe, **IDs exatos da 5.0 não confirmados**) (B)
- OWASP Cheat Sheets: Session Management, Password Storage, CSRF Prevention, Authorization, IDOR (B)
- OWASP Top 10 A01:2025 Broken Access Control (B)
- CISA AA23-208A (B/C)
- Cloudflare Web Crypto / Workers (B para a API; limite de iterações **só C**)
- Bitwarden event logs e 1Password activity log: referência de auditoria de cofre de produto (B/D, comparação de funcionalidade, não justifica alterações por si)
- Lacunas: OWASP CSP Cheat Sheet, ASVS 5.0 IDs, limite oficial de CPU/PBKDF2 dos Workers, pentest externo, fontes oficiais da AT.

## 11. Condições de reteste geral

Após cada correção do DEV: repetir `node scripts/ex-seguranca.mjs` (esperado 189/189, sem queda) e `ex-migracoes.mjs` (36/36); `npm run check` (338 testes, 0 falhas). Adicionar sondas novas para cada correção (INT-03, INT-04, INT-05).
