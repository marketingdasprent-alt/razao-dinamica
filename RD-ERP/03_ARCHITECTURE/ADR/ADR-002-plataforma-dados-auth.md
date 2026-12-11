Estado: Proposto

# ADR-002 Plataforma de dados e autenticação

Data: 2026-12-09. Autor: A06. Referência: `../TECHNOLOGY_COMPARISON.md` secções 4 e 5.

## Contexto

O CRM usa Supabase com RLS em todas as tabelas, funções em `crm_private` e testes com PGlite [Facto verificado]. O ERP precisa de MFA, possivelmente SSO, auditoria, armazenamento de ficheiros, agendamento e residência UE.

## Decisão proposta

Manter Supabase (Postgres, Auth, Storage, Cron, Queues) no plano Pro, com projeto de produção numa região de Estado-Membro da UE (Frankfurt, Paris, Irlanda ou Estocolmo, S05). MFA TOTP obrigatório para a equipa interna, imposto em RLS com políticas restritivas `aal2` (S06). SSO SAML (Pro, S07) só se o gabinete usar Microsoft Entra ID ou Google Workspace e o pedir. Não usar MFA por telefone (add-on 75 USD/mês, S01). Portal com email e palavra-passe ou link mágico.

## Alternativas

- Neon + fornecedor de autenticação separado (3,10): duas plataformas para integrar e sem experiência da equipa.
- Postgres gerido UE + Keycloak próprio (3,00): máxima portabilidade e residência, mas operação pesada para a equipa.

## Consequências

- Continuidade com o CRM e com os testes existentes.
- Acoplamento a `auth.uid()`/`auth.jwt()` e ao GoTrue; a base é Postgres standard e exportável com `pg_dump`.
- Transferências da Supabase para fora da UE cobertas por cláusulas contratuais-tipo (S11); DPA a assinar.
- Se o projeto atual não estiver numa região UE, é preciso migrar antes da F1 (decisão pendente).
