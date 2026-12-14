Estado: Por validar

# Matriz comparativa de soluções para gabinetes de contabilidade

Agente: A04 Competitive Intelligence (RD-01). Consulta: 2026-12-09. Análise detalhada e lista de fontes `[Fn]` em `PORTUGAL_ERP_BENCHMARK.md`.

Legenda: **C** = Confirmado (fonte oficial objetiva: preçário, página de preços, ajuda técnica); **F** = Indicado pelo fornecedor (página comercial, não testado); **N** = Não encontrado nas fontes consultadas; **D** = Desconhecido (fonte bloqueada, ilegível ou ambígua). Nenhuma célula resulta de imagens promocionais.

## Tabela 1: âmbito e operação

| Solução | Público-alvo | Multiempresa | Gestão de clientes | Mapa de obrigações | Calendário fiscal | Gestão documental | Gestão de acessos (cofre/credenciais) |
|---|---|---|---|---|---|---|---|
| TOConline | CC e empresas clientes (C) [F2][F4] | C: pack de entidades [F2] | F: lista de empresas do CC [F2] | D: "prazos das obrigações" no módulo Gestão de Gabinetes (2020) [F3] | D [F3] | C: arquivo digital ilimitado [F2] | N |
| CentralGest | Empresas e gabinetes (F) | F: tarefas multiempresa por mês [F5] | F | F: estados com cores, por empresa e mês [F5] | N [F5] | F: OCR, arquivo, Client Connect [F6] | N |
| Cegid Primavera / Fiscal Automation | Escritórios de contabilidade (F) [F7][F8] | F: até 15 empresas + extensões [F8] | F | F: lista de confirmação mensal; estados no blog [F8][F9] | N [F8] | F: centralização documental, comprovativos [F8][F9] | N |
| Cegid PHC | Empresas em geral (F) | D | F | D: "monitores de mapas e declarações" [F11] | N | F: acessos a documentos de clientes [F11] | N |
| Sage for Accountants | Gabinetes e CC (F) [F15] | F: packs 20/50/100 empresas [F14] | D | F: add-on Gestão de Obrigações "visão 360º" [F16] | D | D | D |
| Eticadata (Cegid) | Empresas (F) [F13] | D | D | N | N | D | N |
| Konta | Gabinetes, 15 a 200+ clientes (C) [F17] | C: por n.º de clientes [F17] | F: NIF, regime IVA, periodicidade, procurações [F17] | F: obrigações mensais automáticas por cliente [F18] | F: calendário AT com estado por cliente [F17] | F: por cliente, email dedicado [F18] | F: credenciais AT cifradas AES-256 [F17] |
| ACCGES | Gabinete, clientes e colaboradores do cliente (F) [F20] | F | F: clientes e entidades [F20] | F: Mapa Fiscal Global; Fecho do mês cliente x passo [F20] | F: prazos legais e avisos [F20] | F: documentos, assinatura CMD [F20] | F: cofre, revelação registada, partilha única com prazo [F20] |
| ContaCRM | Gabinetes (F) [F22] | C: limites de clientes por plano [F23] | F: dados fiscais, documentos, histórico [F22] | N: só alertas [F22] | F: calendário automático com alertas [F22] | C: armazenamento por plano [F23] | F: credenciais cifradas, acesso num clique [F22] |
| Quantelis | Gabinetes (F) [F24] | F | F | F: Central de Obrigações com prova [F24] | D | F: QR, triagem, arquivo [F24] | F: credenciais cifradas, acessos registados [F24] |
| CRMContab | Gabinetes (F) [F25] | F | F: histórico, dados fiscais [F26] | F: "criação automática de mapa" [F25] | F: calendário de obrigações [F25] | F: anexos [F26] | F: autologin em portais [F25] |
| ARTSOFT (Automação Contabilidade) | CC e gabinetes (F) [F27] | F: base de dados única [F27] | D | F: mapas fiscais, estado entregue/atraso [F27] | F: calendário anual gráfico [F27] | N | F: credenciais do contabilista AT [F27] |
| Karbon (int.) | Firmas de contabilidade (F) | F | F [F29] | N (genérico: work) | N | F [F29] | N |
| TaxDome (int.) | Firmas de contabilidade (F) | F | F | N (pipelines genéricos) [F34] | N | F | N |
| Canopy (int.) | Firmas de contabilidade (F) | F | F: CRM [F37] | N | N | F [F37] | N |

## Tabela 2: trabalho e equipa

| Solução | Tarefas recorrentes | Fecho mensal | Honorários / avenças | Área do cliente | Relatórios | Gestão de equipas | Automações |
|---|---|---|---|---|---|---|---|
| TOConline | D | N | N | N: empresário pede acesso [F4] | F: extratos, balancetes [F1] | C: utilizadores ilimitados [F2] | F: declarações em lote [F3] |
| CentralGest | F: "tarefas repetitivas", sem detalhe [F5] | N | N | F: Client Connect (envio docs) [F6] | F: análise de estados [F5] | F: responsáveis, multi gabinete [F5] | F: alertas, execução automática [F5] |
| Cegid Primavera / Fiscal Automation | N | N | N | F: resumo enviado ao cliente [F8] | N | F: utilizadores com clientes atribuídos [F8] | F: SAF-T, DMR, DRI, M10, M39, comprovativos [F8] |
| Cegid PHC | N | N | N | N | F: relatórios de monitores [F11] | D | D |
| Sage for Accountants | D | D | D | D | D | D | F: envio e extração de declarações [F16] |
| Eticadata (Cegid) | N | N | N | N | D | D | N |
| Konta | F: com lembrete diário [F17] | N | N | N: só envio PDF por email/WhatsApp [F17] | F [F18] | F: permissões por secção e cliente [F18] | F: manual/semi/automático por cliente [F18] |
| ACCGES | N: tarefas delegadas sem recorrência explícita [F20] | F: Fecho do mês por passos [F20] | F: rentabilidade, sugestão de avença [F20] | F: área por cliente com módulos [F20] | F: PDF e folha de cálculo [F20] | F: ver/editar, suspensão, atividade [F20] | F: recolha Finanças, pedidos ao cliente [F20] |
| ContaCRM | N | N | F: consumos e faturação via TOConline [F22] | F: "portal autónomo", sem detalhe [F22] | C: relatórios no Pro [F23] | C: 5 ou 10 utilizadores por plano [F23] | F: IA documental [F22] |
| Quantelis | D | F: obrigações de fecho do ano [F24] | F: avenças e extras, lembretes de atraso [F24] | F: Desk Flow, PT/EN/ES [F24] | F: relatório semanal à gestão [F24] | F: carga da equipa, permissões por função [F24] | F: agenda de recolhas AT/SS/Via CTT [F24] |
| CRMContab | D | N | F: rentabilidade e sugestão de avenças [F25] | N | F: produtividade, rentabilidade [F26] | F: permissões, tempos [F25] | F: notificações email/SMS [F25] |
| ARTSOFT (Automação Contabilidade) | F: tarefas próprias [F27] | F: rotinas de reabertura [F27] | N | N | F: multiempresa [F27] | D | F: alertas, recolha de guias [F27] |
| Karbon (int.) | F: Work Scheduler, cópia do período anterior [F30][F31] | F: modelos de fecho mensal [F30] | F: billing [F29] | F: client portal, requests com lembretes [F29][F32] | F | F | F: Automators [F30] |
| TaxDome (int.) | F: diária a anual [F33] | D | F | F: estado client-facing [F34] | D | F: permissão de recorrências [F33] | F: automove por etapa [F34] |
| Canopy (int.) | F: workflows recorrentes [F37] | D | F: faturação recorrente, retainers [F37] | F: portal com marca, pedidos [F37] | F: personalizados (Plus) [F37] | F: capacidade (Plus) [F37] | F [F37] |

## Tabela 3: integrações, segurança, preço e avaliação

| Solução | Integrações | Segurança | Preços públicos | Pontos fortes | Limitações | Qualidade visual |
|---|---|---|---|---|---|---|
| TOConline | F: SAF-T, e-fatura, IVA; API pública [F1][F4] | D | C: GC+ 9 EUR/mês por empresa; GA+ por pack [F2] | OCC, web, ilimitados | Gestão de Gabinetes pouco documentada | Não avaliada |
| CentralGest | F: e-fatura [F6] | D | C (2020): 1 a 1,5 EUR/empresa/mês arquivo [F6] | Obrigações integradas na contabilidade | Anexos em desenvolvimento; sem preço atual | Não avaliada |
| Cegid Primavera / Fiscal Automation | F: AT, SS [F8] | F: acesso por clientes atribuídos [F8] | C: FA 150 EUR/ano 15 empresas [F8] | Automação AT/SS barata | Sem gestão interna do gabinete | Não avaliada |
| Cegid PHC | D | D | N | ERP generalista | Sem foco em gabinetes | Não avaliada |
| Sage for Accountants | F: AT [F15] | D | D (excerto): Expert desde 38,98 EUR/mês [F14] | Base instalada, desktop e cloud | Páginas bloqueadas; add-on opaco | Não avaliada |
| Eticadata (Cegid) | D | D | N | ERP modular | Sem foco em gabinetes | Não avaliada |
| Konta | F: AT, e-Fatura, SS Direta, Moloni, InvoiceXpress, Vendus, TOConline [F17] | F: AES-256 [F17] | C: 12,50 a 62 EUR/mês + IVA [F17] | Preço claro, demo pública, consentimento | Sem honorários; sem portal | Não avaliada |
| ACCGES | F: Finanças, bancos (CAMT.053, MT940), WhatsApp, CMD [F20] | F: 2FA, cifra, registo de atividade, isolamento por licença [F20] | F: 500 a 4 800 EUR, IVA ambíguo [F21] | Cobertura mais próxima do âmbito RD | Fornecedor unipessoal; modelo misto | Não avaliada |
| ContaCRM | F: TOConline, PHC, Sage, Google, Outlook, AT [F22] | F: cifra, backups, RGPD [F22] | C: 0, 49, 99 EUR/mês [F23] | CRM e rentabilidade | Mapa de obrigações não visível | Não avaliada |
| Quantelis | F: Sage, Moloni, IfThenPay, AT, SS, Via CTT [F24] | F: cifra, registo, separação por gabinete [F24] | N | Prova por obrigação, agenda de verificações | Sem preço público | Não avaliada |
| CRMContab | F: autologin portais [F25] | F: registo de alterações [F25] | N | Avenças e tempos | Aparenta desktop; produto antigo | Não avaliada |
| ARTSOFT (Automação Contabilidade) | F: AT, SS [F27] | D | N (CC desde 23 EUR/mês segundo [F19]) | Calendário anual de estado | Ligado ao ERP ARTSOFT | Não avaliada |
| Karbon (int.) | F: ecossistema [F29] | F: segurança empresarial [F29] | C: 59 a 99 USD/utilizador/mês [F29] | Recorrência e automators | Sem regras fiscais PT | Não avaliada |
| TaxDome (int.) | D | D | D: muda para preço por cliente em janeiro [F35] | Portal e pipelines | Sem regras fiscais PT | Não avaliada |
| Canopy (int.) | D | D | C: 74 a 149 USD/utilizador/mês [F37] | Portal, capacidade | Foco EUA (IRS) | Não avaliada |

## Leitura rápida

- [Facto verificado] Com mapa ou central de obrigações anunciada: ACCGES, Quantelis, Konta, CentralGest, ARTSOFT, CRMContab, Cegid Fiscal Automation.
- [Facto verificado] Com honorários/avenças e rentabilidade anunciados: ACCGES, Quantelis, CRMContab, ContaCRM.
- [Facto verificado] Com cofre e registo de revelação anunciados: ACCGES (revelação registada), Quantelis e ContaCRM (acessos registados).
- [Hipótese] Nenhuma publica os 10 estados do M05 nem a separação preparação/submissão/aceitação/pagamento.
