Estado: Proposto

# ADR-001 Monólito modular

Data: 2026-12-09. Autor: A06. Referência: `../TECHNOLOGY_COMPARISON.md` secção 2.

## Contexto

Equipa pequena, poucas dezenas de utilizadores internos, até algumas centenas de clientes no portal. Os módulos M01 a M22 partilham entidades (cliente, obrigação, tarefa, documento) e precisam de transações que cruzam módulos (conversão de lead em cliente, obrigação que gera tarefa). O CRM atual já é uma app única sobre um projeto Supabase [Facto verificado].

## Decisão proposta

Um monólito modular: uma base Postgres, contextos com tabelas próprias e um único dono de escrita, comunicação entre contextos por funções SQL e eventos (outbox ou pgmq), frontend organizado por módulo com ponto de entrada público. Duas aplicações de frontend (backoffice e portal, ADR-007) sobre o mesmo núcleo.

## Alternativas

- Microserviços (pontuação 3,05): rede, consistência eventual e vários deploys sem ganho de escala.
- Funções serverless dispersas (3,25): lógica de domínio espalhada e difícil de testar.
- Low-code (2,55): lock-in elevado e regras fiscais fora de controlo de versões.

## Consequências

- Transações ACID entre módulos e uma única fonte de verdade.
- Disciplina necessária para manter fronteiras; revisão de código verifica escritas entre contextos.
- Extração futura de um módulo continua possível porque os contratos são explícitos.
