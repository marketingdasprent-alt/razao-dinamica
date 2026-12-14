Estado: Por validar

# ADR-012 Estrutura de repositório

Data: 2026-12-09. Autor: A06. Referência: `../ARCHITECTURE_PROPOSAL.md` secção 8.1.

## Contexto

O repositório `marketingdasprent-alt/razao-dinamica` contém o site institucional na raiz (com `package.json` e `vercel.json` próprios) e o CRM em `crm/` [Facto verificado]. O ERP terá backoffice, portal, pacotes partilhados e pasta `supabase/`. Site e ERP têm ciclos de vida, deploys e necessidades de acesso diferentes.

## Decisão proposta

Monorepo com npm workspaces num repositório privado próprio do ERP, numa organização controlada pela Razão Dinâmica, com `apps/backoffice` (a partir de `crm/`, preservando histórico), `apps/portal`, `packages/ui`, `packages/dominio`, `packages/http`, `supabase/`, `tests/e2e/`. O site fica no repositório atual.

## Alternativas

- Monorepo no repositório atual: declarar workspaces no `package.json` da raiz afeta a instalação e o deploy do site.
- Pastas irmãs sem workspaces no repositório atual: menor mudança, mas partilha de código por cópia.
- Repositórios separados por app: duplicação de tipos e de migrations.

## Consequências

- Mudar o CRM de repositório obriga a reconfigurar o projeto de alojamento (Root Directory e integração Git), numa janela planeada.
- Controlo de acessos ao código do ERP separado do site.
- Requer decisão do Luiz (decisão pendente 4 de `../ARCHITECTURE_PROPOSAL.md`).
