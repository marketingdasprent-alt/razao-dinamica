Estado: Proposto

# ADR-010 Permissões: RLS e matriz RBAC

Data: 2026-12-09. Autor: A06. Referência: `../TECHNOLOGY_COMPARISON.md` secção 6.

## Contexto

O CRM tem papéis `admin` e `gestor`, flag `pode_editar_leads`, contas desativáveis e funções `admin()`, `ativo()`, `ver_lead()`, `editar_lead()` em `crm_private` [Facto verificado]. M18 pede funções, grupos, carteiras, permissões por módulo e operação e acessos temporários.

## Decisão proposta

- RLS é a fonte de verdade da autorização. A UI só esconde o que o utilizador não pode fazer.
- Matriz RBAC em dados: papéis, permissões (módulo x operação: ver, criar, editar, aprovar, exportar, revelar), atribuições com data de fim opcional (acessos temporários), carteiras (conjunto de entidades atribuídas).
- Funções SQL `security definer` em schema privado (`pode(modulo, operacao)`, `na_carteira(entidade)`) usadas nas políticas, com índices adequados.
- Políticas restritivas `aal2` para a equipa interna (S06).
- Papéis e flag atuais mapeados para a matriz sem mudar o seu efeito (compatibilidade com o CRM).

## Alternativas

- Só camada de aplicação com service role (3,85): um único ponto de falha.
- RLS sem matriz (4,30): políticas multiplicam-se à mão.

## Consequências

- Defesa em profundidade e coerência entre Data API, Storage e funções.
- Custo de desempenho das funções nas políticas, a medir com dados sintéticos de volume realista.
