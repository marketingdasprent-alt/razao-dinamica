Estado: Por validar

# ADR-011 Backups e recuperação de desastre

Data: 2026-12-09. Autor: A06. Referência: `../TECHNOLOGY_COMPARISON.md` secção 15.

## Contexto

Supabase Pro faz backups diários com 7 dias de retenção, sem ficheiros do Storage; PITR custa 100 USD/mês por 7 dias e dá RPO de pior caso de 2 minutos; o projeto fica inacessível durante o restauro (S01, S02).

## Decisão proposta

- P0: backups diários do Pro (RPO até cerca de 24 horas) + dump lógico diário encriptado guardado em R2 jurisdição `eu`, com chave fora do bucket + cópia diária dos ficheiros do Storage.
- Ativar PITR quando o ERP substituir os Excel em produção, se o Luiz aprovar RPO de minutos.
- Objetivo inicial proposto: RTO 4 horas úteis; validar com o Luiz.
- Ensaio de restauro em staging por trimestre, com registo do tempo real.
- Se usar Supabase Vault, guardar a chave raiz fora do projeto (S03).

## Alternativas

- Só backups diários: sem proteção contra perda da conta ou do fornecedor e sem ficheiros.
- PITR desde o início: 100 USD/mês antes de haver dados críticos.

## Consequências

- Custo baixo em P0; trabalho de automatização no CI.
- Dumps contêm dados pessoais: encriptação e acesso restrito obrigatórios.
