Estado: Proposto

# ADR-009 Estratégia de testes

Data: 2026-12-09. Autor: A06. Referência: `../TECHNOLOGY_COMPARISON.md` secção 12.

## Contexto

O CRM tem testes `node:test` com PGlite para permissões e API (`crm/tests/`) [Facto verificado]. O ERP acrescenta regras fiscais configuráveis, portal com isolamento e grelhas com edição em lote.

## Decisão proposta

| Camada | Ferramenta | Quando corre |
|---|---|---|
| SQL, RLS e funções (rápido) | node:test + PGlite (mantém os testes atuais) | Cada push |
| RLS e funções na stack real | pgTAP via `supabase test db` | Cada pull request |
| Lógica TS e componentes | Vitest + Testing Library | Cada push |
| Jornadas e isolamento do portal | Playwright contra staging com dados sintéticos | Antes de promover a produção |
| Regras de obrigações (M06) | Tabelas de casos (enquadramento, período, resultado esperado) validadas por contabilista certificado | Cada alteração de regra |

Critérios mínimos: cada política RLS tem teste positivo e negativo; cada transição de estado do M05 tem teste; nenhuma regra do M06 vai para produção sem casos validados.

## Alternativas

- Só testes E2E: lentos e frágeis.
- Só PGlite: não cobre diferenças da stack Supabase real.

## Consequências

- CI mais longo, dentro do crédito gratuito do GitHub Actions (S28) à escala prevista [Hipótese].
- Dependência de um contabilista certificado para validar casos.
