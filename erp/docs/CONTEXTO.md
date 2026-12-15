Estado: Confirmado
# Contexto: ERP Razão Dinâmica
Atualizado: 2026-12-15 · branch `mvp/integracao` · último commit de código `3234801` (docs no commit seguinte)

## Objetivo atual
Candidato RD-MVP-RC1 em homologação para aprovação do PO (Luiz). Escopo congelado; dados só sintéticos; produção, `rd-erp-preview` e CRM intocados.

## Feito nesta frente
- RD-QA-01 executado por cinco frentes (A, B, C1, C2, D) sobre a homologação `42906d1a`: sem P0, 1 P1 (D-3), 11 P2. Relatório e evidências em `docs/RD-QA-01/RELATORIO.md`; capturas em `docs/RD-QA-01/screenshots/` (prefixo `rc1-`/`rc1b-` para o candidato).
- 24 defeitos corrigidos em `1907bb7` e `3234801`; regressões em `tests/qa01.test.mjs`. `npm run check`: 181/181, 0 TODO, typecheck e build ok.
- RC1 publicado só em `rd-erp-homolog`: versão `2fd4fcff`, tag `rc1-3234801`. Assets servidos iguais ao commit (sha256); regressão remota `.local/qa/maestro/regressao-rc1.mjs` 33/33.
- Matriz de entregas (`docs/MVP_SCOPE.md`) e checklist de 20 passos (`docs/MVP_QA.md`) atualizadas.
- Exclusão pela aplicação não existe; `armazenamento.delete` só limpa após falha na D1. Limpeza real provocada numa corrida (pedido `p_3bafaa930878d4fa`), não confirmada no bucket.

## Em aberto / próximo passo
1. Luiz entra no painel Supabase (`RD-ERP-STORAGE`) e apaga `c_1d3ed1ac5cd90854/2026/d_59465b6ad4872bb98178.csv`; depois correr `python reconferir-exclusao.py` em `.local/qa/B` (esperado 404; 503 confirma B-6 em `worker/armazenamento.mjs`).
2. Decisões D1 a D5 no fim do relatório (AD em obrigações e tarefas, AU na Auditoria, rotas por URL, pedido validado sem documentos, aprovação do RC1).
3. P3 abertos: A-7a, C1-5, C2-4, D-7 a D-14 (lista no relatório).
4. Validação fiscal das regras por contabilista certificado: não feita; obrigatória antes de dados reais.

## Decisões recentes
- Correções do QA só de defeitos; reativação de conta do portal e descarga pelo cliente ficaram registadas como fora do âmbito.
- Cada publicação de candidato leva `--tag rc1-<commit>` e `--message` com o commit, a partir de árvore limpa.

## Armadilhas conhecidas
- Não reaplicar a semente na D1 de homologação. Credenciais fictícias em `.local/remoto/homolog-contas.txt` (fora do git); inclui `portal-qa@homolog.test`, desativada. `portal1` ainda exige troca de palavra no 1.º acesso.
- `.local/remoto/equipe-cookie.tmp` é um cookie de sessão antigo: apagar quando possível.
- Ficheiros com fins de linha mistos (`styles.css`, `app.js` CRLF, vários `worker/*.mjs` LF): editar sem converter (o `sed -i` do Git Bash converte).
- O Cloudflare devolve 403 (1010) ao User-Agent padrão do Python; os scripts de QA usam UA próprio.
- Dados [QA-A], [QA-B], [QA-C1], [QA-C2] ficaram na D1 de homologação (lista no relatório).
- Checkout `C:/dev/razao-dinamica` mantém merge interrompido; não substituir. Nunca copiar `.local` ou a D1 da preview real.

## Pendente do cliente
- Login no painel Supabase para o teste de exclusão; decisões D1 a D5; validação fiscal pelo CC.
