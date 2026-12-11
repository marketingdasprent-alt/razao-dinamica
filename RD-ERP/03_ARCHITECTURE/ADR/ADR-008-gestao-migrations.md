Estado: Proposto

# ADR-008 Gestão de migrations

Data: 2026-12-09. Autor: A06. Referência: `../ARCHITECTURE_PROPOSAL.md` secção 8.3.

## Contexto

As migrations do CRM são ficheiros SQL soltos em `crm/` (`supabase-migration-*.sql`, `supabase-bootstrap-admin.sql`) sem histórico de aplicação controlado; não há CI [Facto verificado].

## Decisão proposta

- Adotar a Supabase CLI: pasta `supabase/migrations`, `supabase migration new`, `supabase db reset` local, `supabase db push` remoto (S10).
- Baseline: obter o esquema atual de produção com `supabase db pull`, comparar com os ficheiros SQL soltos e registar a diferença antes de qualquer migration nova. Os ficheiros antigos ficam arquivados, não apagados.
- Aplicação só por CI: staging em merge para o ramo principal; produção por workflow manual com aprovação, precedido de `supabase migration list` para detetar divergência.
- Migrations aplicadas nunca são editadas. Alterações incompatíveis seguem expandir, migrar, contrair.
- Toda a tabela nova nasce com RLS ativa e políticas na mesma migration.
- Seed só com dados sintéticos marcados.

## Alternativas

- Continuar com SQL manual no editor: sem rastreabilidade nem reprodutibilidade.
- Ferramentas genéricas (Flyway, Sqitch, migrations de ORM): funcionam com Postgres mas não integram com stack local, tipos gerados e branching da Supabase.
- Supabase Branching por pull request: 0,01344 USD por ramo por hora (S01); opcional mais tarde.

## Consequências

- Ambientes reprodutíveis e testes sobre o esquema real.
- Requer Docker para a stack local.
- A baseline é o passo de maior risco e deve ser revista com cuidado.
