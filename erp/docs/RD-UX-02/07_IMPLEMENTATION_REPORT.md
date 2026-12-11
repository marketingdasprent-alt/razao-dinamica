Estado: Confirmado
# RD-UX-02 | Relatório de implementação
Alterações incrementais no backoffice existente, testadas apenas em ambiente local.

| Onda | Implementação | Verificação |
|---|---|---|
| 0. Discovery | Inventário S01–S32 e controlos, limites de persistência e autorização. | [Auditoria](01_USABILITY_AUDIT.md) e [linha de base](08_BEFORE_AFTER_METRICS.md). |
| 1. Arquitectura | Cinco grupos operacionais, Agenda fiscal na rota existente S10 e portal com navegação própria. | [Mapa de navegação](03_NAVIGATION_MAP.md). |
| 2. Workspace | O meu trabalho agrega tarefas, obrigações e pedidos. Navegação lateral recolhível, atalhos compatíveis com o perfil e pesquisa por entidades, nome e NIF. | UX-01, UX-02 e UX-12. |
| 3. Fluxos contextuais | Ficha em seis grupos. O painel da matriz liga à obrigação, histórico e pedido pré-preenchido. Agenda liga ao mapa com obrigação, prazo e período. | UX-03, UX-05, UX-06, UX-11. |
| 4. Interacções | Filtros rápidos, posição da matriz restaurada, pesquisa e painel por teclado, estados vazios e acções contextualizadas. | [Padrões](06_INTERACTION_STANDARDS.md). A normalização integral dos formulários existentes fica aberta. |
| 5. Integração | Rotas antigas preservadas. Ficha, mapa e calendário partilham o contexto principal; nenhum esquema de dados novo. | SQLite local conserva as alterações e os papéis de ensaio. |
| 6. QA | Comparação local em Chrome, antes e depois. Verificação de alterações e regressões na operação fiscal. | [QA independente](09_INDEPENDENT_QA.md). |

O ERP mantém os tokens, tipografia e componentes Obsidian Emerald & Champagne Gold da versão em execução. As mudanças de estilo são circunscritas ao painel contextual, agrupamento da ficha e recolha da navegação. O build Vite pertence à fatia React original; o backoffice é servido por `npm run dev:backoffice` e revisto no Chrome separadamente.

Os fluxos de recepção documental e portal continuam demonstrativos. O painel reaproveita a referência de comprovativo existente; não faz upload. Os pedidos abrem com cliente e obrigação preenchidos, sem envio externo. O fecho tem filtro de pendentes sobre o estado de demonstração e a distribuição de trabalho continua por implementar. A autorização real e o isolamento por cliente no portal exigem identidade e armazenamento com políticas no servidor.
