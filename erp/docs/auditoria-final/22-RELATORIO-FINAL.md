# 22 · Razão Dinâmica ERP | RD-EXCELLENCE-001

**Parecer de 20/12/2026 · v10 · NO-GO para produção e homologação formal.** O candidato pode ser usado em ensaio local supervisionado com dados fictícios. O bloqueio prioritário INT-01 continua aberto.

## Avaliação independente

Notas de 0 a 10 sobre o âmbito demonstrado. Inicial corresponde à v8 e final à v10. N/V significa que falta prova suficiente para avaliar a dimensão nessa versão. Uma nota inicial sem nota final não indica regressão. As referências numéricas remetem para os documentos da pasta. As avaliações técnicas são locais. Não se calculou média sobre dimensões ausentes.

| Área | Inicial | Final | Referência | Problema | Correção | Prova | Pendente |
|---|---:|---:|---|---|---|---|---|
| 01 Arquitetura | 7 | 7 | 09 | Interface monolítica | Reutilização local | 01,09 | Separar responsabilidades |
| 02 Qualidade do código | 7 | 7 | 09 | Testes de texto não cobrem interação | Novas regressões | 15,17 | Automação em navegador |
| 03 Manutenibilidade | 6 | 6 | 09 | Ficheiros extensos e cópias | Exclusões parciais | 16 | Versionamento |
| 04 Segurança | 6 | 7 | OWASP, 11 | Sessão do portal sem inatividade | Limite por IP e inatividade | 15,21 | INT-01 e 07 |
| 05 Privacidade | 5 | 5 | 12 | Retenção indefinida | Purga opcional desligada | 11,12 | Validar política |
| 06 Base de dados | 7 | 8 | 10 | Auditoria sem índices | Migração 0027 | 15,18 | Restauro remoto |
| 07 Desempenho local | 6 | 7 | 13 | Listagem lenta | Índices | 13,15 | Paginação e carga real |
| 08 Estabilidade local | 7 | 7 | 15 | Sem teste prolongado | Regressão repetida | 21 | Concorrência |
| 09 Confiabilidade | 6 | 6 | 10 | Recuperação só local | Restauro ensaiado | 10,15 | Chaves e restauro integral |
| 10 Design | 6 | N/V | 04 | Desequilíbrio em largura grande | Limite de largura | 07,18 | 2560 real |
| 11 Identidade visual | 7 | N/V | 07 | Cobertura desigual | Identidade preservada nas amostras | 07 | Rever área interna |
| 12 Consistência | 6 | 6 | 04 | Erros distintos entre formulários | Resumo em clientes | 15 W4–5 | REV-01 |
| 13 Acessibilidade | 5 | 6 | W3C, 14 | Títulos e alvos | Correção parcial | 14,21 | Leitor e zoom real |
| 14 Responsividade | 5 | 6 | 07 | Guardar fora da janela | Barra fixa medida pelo desenvolvimento | 18,21 | Eliminar rolagem excessiva |
| 15 Experiência de utilização | 6 | N/V | 06 | Fluxos pouco medidos | Ajuda e validação | 06 | Testes humanos |
| 16 Simplicidade | N/V | N/V | 04 | Esforço sem comparação | Sem prova | 06 | Mesmas tarefas antes e depois |
| 17 Conforto visual | N/V | N/V | 07 | Sem jornada longa | Contraste pontual | 14 | Utilização prolongada |
| 18 Produtividade | N/V | N/V | 08 | Sem tempos comparáveis | Sem ganho demonstrado | 15 | Medir operações |
| 19 Fluxos operacionais | 7 | 7 | S1–S7 | Só API completa | Regressão | 08,15 | Validar uso humano |
| 20 Clientes | 6 | 6 | S2 | Formulário longo | Mês ampliado e resumo | 17,18 | Uso com perfil restrito |
| 21 Obrigações fiscais | N/V | N/V | 08 | Prazo incerto | Regra preservada | UX-003 | Validação contabilística |
| 22 Tarefas | 6 | N/V | 04 | Hierarquia de títulos | Estados vazios revistos | 14,18 | Repetir Kanban |
| 23 Gestão documental | 6 | N/V | Dext, 04 | Duplicados e rejeição | Sem alteração comprovada | 03,04 | Testar ciclo completo |
| 24 Comunicação | N/V | N/V | 06 | Pedido não prova envio | Aviso na interface | 06 | Confirmar canal real |
| 25 Portal | 5 | 6 | S5 | Sessões | Limites validados | 11,15 | Navegação autenticada |
| 26 Acessos | 7 | 7 | 11 | Cargo de ensaio ambíguo | Teste de recusa | 15,21 | TC e AU na interface |
| 27 Erros | 5 | 6 | W3C, 04 | Balões nativos | Resumo em cliente | 15,21 | Login e leitor |
| 28 Testes | 7 | 7 | 15 | Lacunas visuais | 332 para 342 no projeto | 21 | Automação de ponta a ponta |
| 29 Documentação técnica | 5 | 6 | 01 | Índice e privacidade desatualizados | README e dossiê | 16 | INT-09 |
| 30 Preparação para produção | 3 | 3 | 20 | INT-01 | Recuperação local | 19,20 | Fechar critérios externos |

## Resultados e limites

- **Equipa e pesquisa.** Cinco participantes diretos, incluindo coordenação e quatro especialistas. Nove subtarefas concluídas. A matriz 05 regista 37 referências, 32 B e 5 D. Sete dos 15 temas atingiram três fontes B. Não houve demonstração externa de nível A. TaxDome não foi confirmado.
- **Cobertura.** 36 identificadores no inventário amplo, incluindo ocultos e portal. Dois ecrãs públicos revistos independentemente na v10. Desenvolvimento mediu 18 rotas em ambiente separado. Sete cenários completos por API, zero dos sete repetidos integralmente por UX na v10.
- **Testes.** 630 verificações automáticas executadas e aprovadas, 0 falhadas e 0 bloqueadas. Fora desse total, a revisão autenticada ficou bloqueada. W5–W7 dependem das evidências de desenvolvimento, W8 só tem prova da API e W9 permanece N/V.
- **Ocorrências.** 38 no documento 16 mais REV-01 no 21. Total de 39 registos históricos, 0 P0, 2 P1, 14 P2 e 23 P3. Um P1 foi reclassificado. Há 22 abertos, 6 parciais, 2 reclassificados e 9 correções declaradas, das quais 2 têm reteste independente completo. Não confundir registos históricos com defeitos ativos.
- **Desempenho.** No ensaio comparativo de integração com 41 789 eventos, a listagem passou de 62,9 para 0,75 ms, redução de 98,8%. A contagem passou de 3,28 para 0,013 ms. O filtro por ação passou de 8,9 para 6,4 ms. Medições locais da v9, cujo servidor permaneceu igual na v10. Sem previsão para produção.
- **Esforço.** Na v9 registaram-se 9 interações para novo cliente e 3 para pedir documentos. Redução de cliques, etapas e tempo humano na v10 permanece N/V.

## Dez respostas para o gabinete

1. **Uso diário?** Ainda não. Usar apenas no ensaio sintético.
2. **Autonomia?** Não demonstrada com contabilistas sem assistência.
3. **Dificuldades?** Ficha em ecrã pequeno, prazos sem confirmação, cargos antigos, erros no login e controlos pequenos.
4. **Simulações?** Clientes e dados locais são fictícios. Pedir documentos no ensaio não envia mensagem. Contratos, honorários, rentabilidade, equipa, relatórios e integrações estão ocultos. Fecho mensal não aparece no menu real.
5. **Abaixo das referências?** Tratamento uniforme de erros, operações em lote e prevenção de duplicados têm lacunas face aos padrões do documento 04.
6. **Pontos fortes?** Pesquisa por NIF, ações em lote no mapa e histórico sem apagar clientes merecem ser preservados. Não se comprovou superioridade sobre concorrentes.
7. **Bloqueios?** Proteção externa, custódia de chaves, restauro real, configuração de armazenamento, privacidade e validação dos prazos.
8. **Intervenção humana?** Rever regras fiscais e cargos, aprovar política de retenção e duração da sessão, confirmar armazenamento e autorizar separadamente qualquer publicação ou commit.
9. **Classificação?** Candidato de ensaio. Preparação para produção 3/10. Nota global N/V por falta de validação suficiente.
10. **Parecer?** Continuar testes sintéticos. Não autorizar uso com dados reais. Critérios de reabertura nos documentos 19 a 21.
