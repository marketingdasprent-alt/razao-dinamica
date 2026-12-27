# Decisões menores

- 2026-12-18 (DEV): `npm run db:migrar` passa a usar `--persist-to .wrangler/state` (base cujo id corresponde ao `wrangler.jsonc`). A base com dados em `.local/d1-real` tem outro id (9ba2…) e o wrangler não a vê: migra-se com script SQL por ficheiro, com cópia de segurança em `.local/backups/`. Ambas já estão na 0026.
- 2026-12-18 (DEV): aviso «Só leitura» passa a `alert a-info` com ícone, como os restantes avisos (borda branca forte no escuro).
- 2026-12-18 (Mockups): Detalhe celular sem '|' solto (CSS mockup.css). O '�' do selo na tabela da Ficha em celular fica oculto de prop�sito (selo empilhado em 2 linhas); sem altera��o.
- 2026-12-18 (DEV): ordem do Detalhe mantida (Evidência antes de Mudar etapa), fixada por teste. «Saltar para o conteúdo» já é o primeiro elemento do documento; após mudar de página o foco vai ao título (padrão SPA) e o link alcança-se com Shift+Tab.
- 2026-12-18 · Acabamento visual: «Como funciona» sempre à direita do cabeçalho e com a mesma altura; ajuda «?» depois do campo nos filtros; equipa da ficha com função; «Ver tudo» no cabeçalho de Obrigações; coluna Estado do painel sem quebra; «Por responsável» passa a contar impedimentos.
- 2026-12-18 · Ficha sem scroll interno, cabeçalho numa linha, uma só etiqueta por obrigação com sublinha (motivo/prazo), Equipa com avatares, «Por responsável» conta impedimentos por c.imp/c.trava: simetria e leitura sem cortes (DEV).
- 2026-12-18 · Inativo = rótulo de «Suspenso» (sem migração; fluxo de motivo e último mês mantido); cliente nunca é eliminado, vista Ativos/Inativos na Carteira; contas desativadas na aba «Desativadas» de «Utilizadores e permissões»; feed de auditoria ao vivo no Painel; «Como funciona» sem listar clientes/tarefas; seleção com brilho neon (verde #19e6a0).
