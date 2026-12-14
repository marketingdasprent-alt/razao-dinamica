Estado: Por validar (pela Beatriz (Administrativa)) em 2026-12-14

# Regras e prazos de obrigações 2026/27

Resumo: tabela das regras que o gerador (`worker/obrigacoes.mjs`) aplica por enquadramento do cliente. Nenhuma está validada. Cada regra só passa a "validada" no ecrã e na API quando um utilizador SG ou AF (a Beatriz) a aprova (tabela `obrigacoes_regras_validacao`); alterar prazo, aplicabilidade ou fonte invalida a aprovação. Regras sem fonte confirmada estão marcadas e não geram obrigações.

Fontes consultadas em 2026-12-14 (extração automática de páginas oficiais; a validadora deve conferir no original):
- AT, Quadro resumo de declarações 2026: https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/calendario_fiscal/Pages/Quadro_res_decl_2026.aspx
- AT, Quadro resumo de pagamentos 2026: https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/calendario_fiscal/Pages/Quadro_res_Pag_2026.aspx
- Segurança Social, guias práticos de declaração de remunerações e pagamento de contribuições (seg-social.pt).

## Regras mensais (período = mês de referência M; prazo no mês indicado)
| Id | Obrigação | Aplica a | Prazo base | Fonte | Estado |
|---|---|---|---|---|---|
| efat | Comunicação de faturas (e-fatura/SAF-T) | IVA definido | dia 5 de M+1 (agosto: 31) | AT declarações: comunicação dos elementos das faturas | [por validar] |
| ivad | Declaração periódica de IVA | mensal; trimestral no fim do trimestre | dia 20 de M+2 (agosto: ver nota) | AT declarações: IVA mensal e trimestral | [por validar] |
| ivap | Pagamento do IVA | idem | dia 25 de M+2 (agosto: ver nota) | AT pagamentos: IVA | [por validar] |
| recap | Declaração recapitulativa | intracomunitário | dia 20 de M+1 (agosto: 31) | AT declarações: recapitulativa mensal | [por validar] |
| dmr | DMR (AT) | com trabalhadores | dia 10 de M+1 (agosto: 31) | AT declarações: IRS, declaração mensal de remunerações | [por validar] |
| ret | Pagamento de retenções IRS/IRC | com trabalhadores | dia 20 de M+1 (agosto: 31) | AT pagamentos: IRS-IRC retenções | [por validar] |
| ssdr | Declaração de remunerações (SS) | com trabalhadores | dia 10 de M+1 (agosto: 25) | Seg. Social | [por validar] |
| ssp | Pagamento de contribuições (SS) | com trabalhadores | dia 20 de M+1 (agosto: 31) | Seg. Social (janela 10 a 20) | [por validar] |
| dmis | DMIS (declaração e pagamento do selo) | selo | dia 20 de M+1 (agosto: 31) | AT declarações e pagamentos: Imposto do Selo | [por validar] |
| m30 | Modelo 30 | não residentes | último dia de M+2 | AT declarações: mod. 30 | [por validar] (mês/ano de referência a confirmar) |
| fecho | Fecho contabilístico (interno) | contabilidade organizada | dia 15 de M+1 | Prazo interno, não legal | [por validar] |

IVA trimestral: aplica-se nos meses de fecho do trimestre (mar, jun, set, dez). Regime `isento53`: sem IVA periódico.

## Regras anuais
| Id | Obrigação | Aplica a | Prazo | Fonte | Estado |
|---|---|---|---|---|---|
| pc1, pc2, pc3 | IRC, pagamentos por conta | coletivas | 31 jul, 30 set, 15 dez | AT pagamentos: IRC (dias confirmados; meses a conferir no CIRC art. 104.º) | [por validar] |
| ies | IES | coletivas | 15 jul | AT declarações: IES (dia 15; o mês não ficou legível na extração) | [por validar] |
| mod22 | Modelo 22 de IRC | coletivas | NÃO CONFIRMADO | Quadro 2026 indica dia 30 com prorrogação por despacho; prazo legal e mês por apurar | Não confirmado, não gera |
| mod3 | Modelo 3 de IRS | singulares | NÃO CONFIRMADO | Quadro 2026 indica dia 30, mês ilegível | Não confirmado, não gera |
| rcbe | RCBE confirmação anual | entidades abrangidas | NÃO CONFIRMADO | Fontes contraditórias (15 jul, 31 mar, 31 dez); verificar no IRN/gov.pt | Não confirmado, não gera |
| SAF-T contabilidade | Ficheiro anual | | NÃO CONFIRMADO | Não consultado; fora da tabela | Não implementado |

Pagamento final de IRC (Modelo 22), IRS (Modelo 3), derrama estadual e Modelo 10 não estão implementados (por falta de fonte confirmada hoje).

## Dias não úteis e feriados
Se o prazo cair em sábado, domingo ou feriado nacional (Ano Novo, Sexta-feira Santa, Páscoa, 25 abr, 1 mai, Corpo de Deus, 10 jun, 15 ago, 5 out, 1 nov, 1 dez, 8 dez, 25 dez), passa para o dia útil seguinte. Feriados municipais e tolerâncias de ponto não estão incluídos. Testes em `tests/obrigacoes-regras.test.mjs` comparam DMR, retenções e DMIS de 2026 com o quadro oficial.

## Agosto (por validar)
O quadro oficial de 2026 mostra prazos de agosto movidos para 31 de agosto (DMR, e-fatura, retenções, DMIS, recapitulativa) e IVA com prazo em agosto para 21 de setembro (declaração; pagamento assumido dia 25 de setembro, não confirmado). A Segurança Social indica declaração até 25 de agosto e contribuições até 31 de agosto. Implementado como regra fixa; para 2027 depende de nova disposição legal: a validadora deve confirmar.

## Prorrogações por despacho
O quadro de 2026 refere prorrogações por despachos do SEAF (e-fatura de janeiro, abril e maio; Modelo 22). O gerador aplica só os prazos base; prorrogações pontuais são ajustadas manualmente.

## Regime de IVA por definir
Clientes com `regime_por_definir = 1` (migration 0008) não geram e-fatura, IVA nem recapitulativa, e aparecem em `pendencias` na resposta de `/api/periodo` (filtrado pela carteira). A pendência fecha quando o regime é alterado na ficha (trigger) ou com `confirmarRegime` (SG ou AF, para confirmar o mesmo valor). A lista dos 7 clientes está só em `.local/iva-por-validar.txt`.

## Estado e aprovação
`/api/periodo` devolve `regras[]` (`estado`: `validada` ou `por validar`, quem validou e quando) e, em cada célula, `regra`. A aprovação é feita por `validarRegra` (só perfis SG e AF, só regras com fonte confirmada, auditada, imutável).
