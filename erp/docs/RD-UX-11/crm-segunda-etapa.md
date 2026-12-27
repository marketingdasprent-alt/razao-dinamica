# Segunda etapa CRM e polimento, 18/12/2026

## Entregue
- Modulo de leads existente reativado; notas, conversas e eventos ligados ao lead. Migracao aditiva 0026.
- Responsavel, permissao de edicao e regras de leitura restritas. Administradores atribuem pela ficha; permissao de edicao tem API administrativa separada (`acao:permissao`, utilizador, permitir booleano). Nenhuma permissao remota inferida ou importada automaticamente.
- Ficha da empresa mostra historico do lead convertido que o utilizador tem direito a consultar. Sem copiar para contactos, sem mover notas_rapidas. Tipo, autor e data apresentados. Registos remotos sem autor local identificados como CRM anterior.
- Importador dos quatro exports, CSV/JSON; --simular nao escreve ficheiro e erros bloqueiam geracao pela CLI. SQL repetivel, sem executar/importar dados reais. Conversas identificadas como simuladas, sem envio; metadados originais preservados em origem_json.
- CSS para campos empilhados em areas estreitas, ajuda de Credenciais junto da busca, nome do cliente e mes completos, area dos ? de 28px. Ajuda especifica So em atraso, foco de detalhe tarefa apos renderizacao, Criar tarefa no acesso rapido reutilizando new-task.

## Ensaios
http://127.0.0.1:8811 e o ensaio sintetico desta etapa, com migracoes 0025/0026. Base temporaria; nao usar para trabalho real. Criado processo novo, sem reiniciar 8802/8804/8807 ou alterar os seus dados. 8810 foi ensaio preliminar e permanece intacto.

## Verificacao
- 30/30 testes dirigidos: CRM, leads, perfis, notas privadas e cronometro.
- Bateria completa: 327 testes, 325 passaram; os dois falhados eram o teste antigo de leads ocultos (agora reativados) e a ajuda do novo campo de conversa. Corrigidos o contrato do teste e o catalogo; repeticao desses ficheiros: 13/13 passaram. Build passou.
- Ultima verificacao de sintaxe app.js e testes CRM/campos: passou.
- Captura de pre-visualizacao da ficha, 1280x720, claro: nome e Novembro 2026 completos, sem excesso horizontal (scrollWidth-innerWidth=-15).

## Limites exatos para QA final
- Nao houve login guardado disponivel para o novo endereco no navegador deste agente. APIs testadas com contas sinteticas; falta percurso visual autenticado de CRM/atribuicao/conversao e historico. Captura e de pre-visualizacao, nao evidencia de gravacao.
- CSS de formulario estreito, Credenciais, foco e atalhos implementado; falta revalidacao visual autenticada de todos esses controlos, temas e zoom real 200%. Nao declarar auditoria 10/10.
- IDs de donos remotos ficam bloqueados em dono_origem ate reconciliacao explicita. Nao ha importacao automatica de perfis/permissoes Supabase. Dados reais e eventos de leads apagados exigem revisao antes de importacao.
- Sem importacao real, corte do Supabase, commit, push ou publicacao.

## Ficheiros desta etapa
worker/leads.mjs, worker/index.mjs; migrations/0026_crm_historico.sql; scripts/importar-leads.mjs, scripts/ensaio-ux.mjs; backoffice/app.js, perfis.js, styles.css, campos-ajuda.js; tests/crm-acesso.test.mjs, leads.test.mjs, perfis-ui.test.mjs, seguranca.test.mjs; docs/RD-UX-11/decisoes.md. As alteracoes da etapa anterior permanecem no mesmo diff, sem commit.
