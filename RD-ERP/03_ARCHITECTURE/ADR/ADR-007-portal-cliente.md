Estado: Proposto

# ADR-007 Portal do cliente

Data: 2026-12-09. Autor: A06. Referência: `../ARCHITECTURE_PROPOSAL.md` secção 6.

## Contexto

M14 exige isolamento total entre clientes. Até algumas centenas de clientes acedem, cada um ligado a uma ou mais entidades.

## Decisão proposta

- App de frontend separada (`apps/portal`), domínio próprio, sem código do backoffice no bundle.
- Mesmo projeto Supabase. Utilizadores do portal marcados em `app_metadata` (só definível pelo servidor) e ligados a entidades em `utilizadores_portal`.
- Por omissão, o papel do portal não tem acesso a tabelas internas; acede apenas a vistas e funções do portal que filtram pela entidade do utilizador.
- Testes automáticos obrigatórios no CI que, com dois clientes sintéticos, tentam ler e escrever dados um do outro (tabelas, vistas, funções e Storage) e têm de falhar.
- MFA TOTP disponível e configurável como obrigatório (S06).

## Alternativas

- Mesma app com rotas por papel: expõe código interno e aumenta o risco de erro de rota.
- Projeto Supabase separado: isolamento físico, mas sincronização entre projetos, autenticação dupla e custo de computação adicional.

## Consequências

- Dois deploys e dois conjuntos de testes E2E.
- Segurança do portal depende da qualidade das políticas RLS, compensada pelos testes de isolamento.
