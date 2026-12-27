# 09 · Arquitetura (DEV · RD-EXCELLENCE-001)

Princípio: preservar o que funciona; só mudanças mínimas com referência. Nível de evidência: leitura de código + testes executados (observação interna, nível D); referências técnicas citadas em `11`.

## Mapa
```
Browser (backoffice/app.js, JS sem framework, hash router)
   │  fetch /api/* (cookie HttpOnly, CSRF por Origin)
Cloudflare Worker (worker/index.mjs: roteador, CSP, cabeçalhos)
   ├─ permissoes.mjs / cargos.mjs   ← autorização sempre no servidor
   ├─ clientes, obrigacoes, tarefas, horas, documentos, pedidos, contactos, leads, cofre, portal, utilizadores, auditoria
   └─ D1 (SQLite) · migrations/ · Supabase/R2 para ficheiros (armazenamento.mjs)
```

## Auditoria por tema
| Tema | Estado | Nota |
|---|---|---|
| Separação | Boa no servidor (1 módulo por domínio, ~240 linhas cada). Frontend monolítico: `app.js` 4 977 linhas | Dívida de manutenção (P3). Não refatorar sem necessidade: risco > benefício a curto prazo |
| Autorização | Server-side por permissão e âmbito (`exigir`, `podeLer`); leitura de cargo a cada pedido | Confirmado: gravar cliente sem `clientes.editar` devolve 403 |
| Validações | No servidor (`validar` em `clientes.mjs`), concorrência otimista por `ver` (409) | Boa |
| Transações | `db.batch` nas operações compostas | Boa |
| Idempotência | NIF único (409), geração diária com chaves | Aceitável |
| Índices | `auditoria` sem índice → corrigido (0027) | Ver `17` |
| Paginação | `/api/arranque` 549 KiB e `/api/periodo` 1 026 KiB a 1 000 clientes (INT-02) | **Aberto.** Exige mudar contrato cliente/servidor; documentado, não corrigido |
| Observabilidade | `registarErro`; auditoria de ações; sem métricas | Lacuna |
| Código morto/legado | `src/`, `server/`, `data.js`, backups | Não removido (preservar; decisão do Luiz) |
| Duplicação | `renderBulk` e estados partilhados já reutilizados; `stateBox` único | Sem componente duplicado novo |

## Refatorações feitas (cada uma: problema, impacto, alteração mínima, risco, regressão, reversão)
1. **Níveis de título** (`niveisTitulos`, `app.js`): problema h1→h3 em 3 ecrãs; impacto leitores de ecrã (WCAG 1.3.1); alteração: 1 função + 1 observador (≈15 linhas) que ajusta `aria-level` sem tocar nos ecrãs; risco baixo (só atributo); regressão: teste + medição em browser; reversão: remover o bloco.
2. **Portal: inatividade e IP** (`portal.mjs`): reutiliza `login_falhas_ip` e `MAX_FALHAS_IP` da equipa (sem tabela nova); risco: sessões de cliente terminam após 60 min de pausa; reversão: repor ficheiro; coluna nova ignorada.
3. **Auditoria: índices e retenção opt-in** (0027, `auditoria.purgar`).

## Não alterado, por decisão
PBKDF2 100 000 (INT-07: limite de CPU nos Workers por verificar num Worker real), CSP `unsafe-inline` (INT-06), paginação (INT-02), `cofre/utilizadores` (INT-05, comportamento de conveniência documentado), «Fecho mensal» oculto em modo real (por desenho), nomes «(antigo)» (migração 0017, dependente da decisão do Luiz sobre o cargo das contas antigas).
