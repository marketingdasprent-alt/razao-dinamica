Estado: Confirmado
# Decisões do ERP
Decisões locais de implementação e limites da primeira fatia.

- **DR-19, 2026-12-11.** O ERP fica em `erp/` no repositório existente `marketingdasprent-alt/razao-dinamica`. O operador autorizou trabalho local e pediu a preservação do site e do CRM.
- **Primeira fatia.** React, TypeScript, Vite e Tailwind v4 com prefixo `tw:`. Usar a versão de Vite compatível com o plugin Tailwind desta aplicação.
- **Dados sintéticos.** O armazenamento no navegador serve exclusivamente para o ensaio local. A primeira migration com dados reais exige identidade e políticas RLS testadas.

- **RD-UX-02, 2026-12-11.** Agrupar o backoffice em cinco áreas, conservar as rotas S01–S32 e usar Agenda como entrada da rota S10. O meu trabalho agrega as entidades existentes. [Mapa de navegação](docs/RD-UX-02/03_NAVIGATION_MAP.md)

## 2026-12-11: MVP real em Cloudflare Workers + D1
Decisão do Luiz: Workers + D1 em vez de Supabase; manter o front-end JS e trocar a camada de dados. Consequência: autenticação, sessões e permissões ficam no Worker (sem RLS), com testes obrigatórios por perfil e carteira. OVERRIDE da stack padrão (Supabase com RLS); compensado por permissões verificadas no servidor em cada pedido e auditoria só de inserção.
