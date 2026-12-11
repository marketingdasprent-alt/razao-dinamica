Estado: Proposto

# ADR-005 Motor de recorrências e processamento assíncrono

Data: 2026-12-09. Autor: A06. Referência: `../TECHNOLOGY_COMPARISON.md` secção 9.

## Contexto

O mapa mensal (M05) e o motor de obrigações (M06) precisam de gerar, por período, instâncias de obrigações por cliente a partir de regras versionadas com vigência, e tarefas recorrentes (M08). Há também efeitos externos (emails, integrações).

## Decisão proposta

- Supabase Cron (pg_cron, S08) chama funções SQL que geram instâncias numa transação, com idempotência garantida por restrição única (entidade, tipo de obrigação, versão da regra, período de referência). Reexecutar não duplica.
- Efeitos externos entram em Supabase Queues (pgmq, S09) na mesma transação; um consumidor na camada HTTP (ou Edge Function) processa a fila com repetição e registo.
- Prazos legais e internos são dados das regras, nunca constantes no código; alterações de regras criam nova versão com data de início de vigência.
- Jobs curtos (menos de 10 minutos) e no máximo 8 em simultâneo, conforme recomendação (S08).

## Alternativas

- Edge Functions disparadas por cron para tudo (3,75).
- Cloudflare Cron Triggers, Queues e Workflows (3,40): segundo sistema de agendamento.
- Worker Node com Redis (3,30): mais infraestrutura.

## Consequências

- Geração auditável (`cron.job_run_details`) e testável com PGlite e pgTAP.
- Lógica em SQL exige testes de tabela de casos validados por contabilista certificado (ADR-009).
- Se o volume crescer muito, a geração pode ser particionada por lote de clientes.
