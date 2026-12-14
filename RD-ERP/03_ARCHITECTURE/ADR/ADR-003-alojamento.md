Estado: Por validar

# ADR-003 Alojamento do frontend e da camada HTTP

Data: 2026-12-09. Autor: A06. Referência: `../TECHNOLOGY_COMPARISON.md` secção 14.

## Contexto

O CRM está na Vercel com uma função serverless `crm/api/utilizadores.js` [Facto verificado]. A stack padrão do responsável prevê Cloudflare Workers. O plano Vercel atual é desconhecido; os termos do Hobby só permitem uso pessoal ou não comercial (S18). As pontuações dos cenários Supabase + Vercel (4,00) e Supabase + Cloudflare (3,95) estão praticamente empatadas.

## Decisão proposta

Decisão condicional:
1. Se o CRM já estiver na Vercel Pro: manter a Vercel para backoffice e portal (zero migração, 20 USD por lugar de programador, S16).
2. Se estiver no Hobby: passar para Cloudflare Workers com static assets (5 USD/mês, pedidos a assets gratuitos, S12), porque a mudança é obrigatória de qualquer forma e o custo é menor.
Em ambos os casos, a camada HTTP é escrita com a API Web standard (`Request`/`Response`) para poder mudar de plataforma sem reescrita.

## Alternativas

- Postgres UE + backend NestJS próprio (3,00).
- Low-code Retool (2,55).
- Supabase Edge Functions para toda a camada HTTP: reduz fornecedores; região de execução por validar.

## Consequências

- Os dados em repouso ficam na Supabase em ambos os cenários; o alojamento serve estáticos e handlers finos.
- Migrar para Cloudflare obriga a rever a validação de origem em `crm/api/utilizadores.js` (usa `VERCEL_URL`) e o rewrite SPA de `crm/vercel.json`.
- Requer resposta do Luiz à decisão pendente 1 de `../ARCHITECTURE_PROPOSAL.md`.
