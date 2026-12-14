Estado: Proposto

# Guia do projeto Razão Dinâmica ERP (leitura rápida)

Data: 2026-12-10. Para o Luiz. Cada secção abre com um resumo; o detalhe vem depois.

## Resumo em 5 linhas

1. É o ERP interno do gabinete de contabilidade: clientes, obrigações fiscais, tarefas, documentos, honorários e portal do cliente num só sítio.
2. Substitui os 3 Excel (acessos, controlo de clientes, mapa mensal). O módulo prioritário é o **mapa mensal de obrigações** (M05).
3. Estado: discovery, requisitos, arquitetura, segurança e protótipo navegável (32 ecrãs, dados sintéticos) feitos. Código de produção ainda não começou.
4. Parecer independente: **GO condicional** só para RD-02 e fundações. NO-GO para código de produção de M04, M05 e M06 até haver decisões e testes do SQL.
5. Novo requisito (2026-12-10): integrar com **TOConline** e **Primavera** (decisões DR-36 a DR-38).

## 1. O que existe, por pasta

| Pasta | Serve para | Ler primeiro |
|---|---|---|
| `00_PROJECT_MANAGEMENT` | resumo executivo, roadmap, riscos, decisões | `EXECUTIVE_SUMMARY.md` |
| `01_DISCOVERY` | estado atual, Excel (bloqueado), benchmark, obrigações fiscais, fontes | `CURRENT_STATE_ANALYSIS.md` |
| `02_REQUIREMENTS` | PRD, requisitos, regras de negócio, critérios de aceitação | `PRODUCT_REQUIREMENTS_DOCUMENT.md` |
| `03_ARCHITECTURE` | arquitetura, tecnologia, modelo de dados, integrações, ADR | `ARCHITECTURE_PROPOSAL.md` |
| `04_DESIGN_SYSTEM` | design system, ecrãs, fluxos, protótipo | `SCREEN_INVENTORY.md` |
| `05_SECURITY_COMPLIANCE` | ameaças, controlo de acessos, cofre, RGPD | `THREAT_MODEL.md` |
| `07_TESTING` | estratégia de testes e revisão independente | `INDEPENDENT_REVIEW.md` |
| `08_DATA_MIGRATION` | migração dos Excel | `MIGRATION_STRATEGY.md` |
| `06`, `09`, `10` | vazias até haver desenvolvimento | só README |

## 2. Os ecrãs, página a página e campo a campo

- S01 a S16: [GUIA_PAGINAS_1.md](GUIA_PAGINAS_1.md)
- S17 a S32: [GUIA_PAGINAS_2.md](GUIA_PAGINAS_2.md)

Cada ecrã tem o mesmo molde: em 1 linha, quem usa, o que se vê, tabela de campos, ações, estados, módulo e prioridade.

## 3. Como o projeto foi construído (metodologia)

Os 10 passos estão no `AGENTS.md` global da máquina (secção «Metodologia de criação por projeto»). Resumo:

| Passo | O que é |
|---|---|
| 1 | Escolher projeto e pasta |
| 2 | Ler só o contexto (AGENTS.md e CONTEXTO.md) |
| 3 | Definir objetivo e critério de pronto |
| 4 | Mapear o que existe (reutilizar, estender, criar) |
| 5 | Plano curto com riscos |
| 6 | Especificar páginas e campos (ficha de página) |
| 7 | Implementar em fatias pequenas |
| 8 | Verificar com evidência real |
| 9 | Rever segurança, acessibilidade, desempenho |
| 10 | Documentar e passar o bastão |

## 4. Onde estamos e o que falta decidir

- Bloqueio real: os 3 Excel e os mockups preliminares não estão na máquina.
- 38 decisões pendentes, 12 bloqueantes: ver `DECISION_REGISTER.md`.
- Para a integração: que produto Primavera o gabinete usa (DR-36), acesso de titular ao TOConline (DR-37), âmbito leitura ou escrita (DR-38).
- O SQL de `03_ARCHITECTURE/schema-preliminar.sql` ainda não foi executado: é condição do parecer.

## 5. Como abrir o protótipo

Abrir `04_DESIGN_SYSTEM/PROTOTYPE/index.html` no navegador. Usar «Ver como» na barra superior para simular os 6 perfis. Todos os dados são fictícios e as ações são simuladas.
