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

## Tabela para validação do CC (D07)
Extraída de `worker/obrigacoes.mjs` e das migrations 0003 e 0008 em 2026-12-14 (B15). Descreve o que o código faz hoje, não o que a lei exige: cada linha fica [Por validar] até o CC a confirmar. Prazos só os que estão no código; onde o código não tem prazo, a célula diz isso.

Notas comuns a todas as regras (valem para cada linha da tabela):
- **Feriados:** prazo em sábado, domingo ou feriado nacional passa para o dia útil seguinte (`diaUtilSeguinte`). Feriados municipais e tolerâncias de ponto não entram. [Por validar]
- **Viragem de ano:** o prazo é calculado a partir do mês de referência M, e M+1 ou M+2 passa para o ano seguinte quando M é novembro ou dezembro (por exemplo, a declaração de IVA mensal de dezembro de 2026 tem prazo base a 20 de fevereiro de 2027, um sábado, e passa para 22 de fevereiro). Os feriados usados são os do ano do prazo. A regra de agosto é fixa e igual em todos os anos; prorrogações por despacho não são aplicadas. [Por validar]
- **Suspensos:** clientes com estado `Suspenso` não geram obrigações em períodos novos; as já geradas mantêm-se. [Por validar]
- **Deixa de se aplicar:** a geração só acrescenta. Se o enquadramento mudar (por exemplo, deixa de ter trabalhadores), as obrigações já geradas não são removidas e têm de passar a "Não aplicável" à mão, com motivo. [Por validar]
- **Prazo interno:** prazo legal menos 3 dias. Responsável: técnico do cliente (`tc`), exceto `fecho`, que vai para o contabilista (`cc`). [Por validar]
- **Regime de IVA por definir** (`regime_por_definir = 1`, migration 0008): não gera e-fatura, IVA nem recapitulativa até o regime ser definido ou confirmado. [Por validar]

| Regra | Condição de aplicação | Enquadramento | Prazo | Exceções | Feriados | Viragem de ano | Suspensos | Deixa de se aplicar |
|---|---|---|---|---|---|---|---|---|
| efat e-fatura | Regime de IVA definido e diferente de `nenhum` | `regime`, `regime_por_definir` | dia 5 de M+1 | Prazo em agosto passa para 31 de agosto. O código só exclui o regime `nenhum`, que não existe na carteira: clientes `isento53` também geram e-fatura [Por validar] | Dia útil seguinte | Referência de dezembro vence em janeiro do ano seguinte | Não gera | Não removida |
| ivad Declaração periódica de IVA | Regime mensal todos os meses; trimestral só em mar, jun, set e dez | `regime`, `regime_por_definir` | dia 20 de M+2 | Prazo em agosto passa para 20 de setembro (em 2026, domingo: fica 21). `isento53` não gera | Dia útil seguinte | Referências de novembro e dezembro vencem no ano seguinte | Não gera | Não removida |
| ivap Pagamento do IVA | Igual a ivad | `regime`, `regime_por_definir` | dia 25 de M+2 | Prazo em agosto passa para 25 de setembro (não confirmado na fonte) | Dia útil seguinte | Igual a ivad | Não gera | Não removida |
| recap Declaração recapitulativa | Operações intracomunitárias e regime definido | `intracom`, `regime_por_definir` | dia 20 de M+1 | Prazo em agosto passa para 31 de agosto | Dia útil seguinte | Dezembro vence em janeiro seguinte | Não gera | Não removida |
| dmr DMR (AT) | Mais de 0 trabalhadores | `trabalhadores` | dia 10 de M+1 | Prazo em agosto passa para 31 de agosto | Dia útil seguinte | Dezembro vence em janeiro seguinte | Não gera | Não removida |
| ret Retenções IRS/IRC | Mais de 0 trabalhadores | `trabalhadores` | dia 20 de M+1 | Prazo em agosto passa para 31 de agosto. Não considera retenções sem trabalhadores (rendas, serviços) [Por validar] | Dia útil seguinte | Dezembro vence em janeiro seguinte | Não gera | Não removida |
| ssdr Declaração de remunerações (SS) | Mais de 0 trabalhadores | `trabalhadores` | dia 10 de M+1 | Prazo em agosto passa para 25 de agosto | Dia útil seguinte | Dezembro vence em janeiro seguinte | Não gera | Não removida |
| ssp Contribuições (SS) | Mais de 0 trabalhadores | `trabalhadores` | dia 20 de M+1 | Prazo em agosto passa para 31 de agosto | Dia útil seguinte | Dezembro vence em janeiro seguinte | Não gera | Não removida |
| dmis DMIS (Imposto do Selo) | Sujeito a imposto do selo | `selo` | dia 20 de M+1 | Prazo em agosto passa para 31 de agosto | Dia útil seguinte | Dezembro vence em janeiro seguinte | Não gera | Não removida |
| m30 Modelo 30 | Paga rendimentos a não residentes | `nao_res` | último dia de M+2 | Sem regra de agosto. Mês de referência a confirmar | Dia útil seguinte | Novembro e dezembro vencem no ano seguinte | Não gera | Não removida |
| fecho Fecho mensal (interno) | Contabilidade organizada | `contab` | dia 15 de M+1 (prazo interno, não legal) | Sem regra de agosto. Módulo Fecho mensal fora do MVP: não aparece na agenda, painel nem O meu trabalho em modo real | Dia útil seguinte | Dezembro vence em janeiro seguinte | Não gera | Não removida |
| pc1 IRC, 1.º pagamento por conta | Pessoa coletiva, gerada no período de julho | `tipo` | 31 de julho | Meses por validar no CIRC art. 104.º. Não verifica se há imposto a pagar | Dia útil seguinte | Não aplicável (prazo no próprio mês) | Não gera | Não removida |
| pc2 IRC, 2.º pagamento por conta | Pessoa coletiva, período de setembro | `tipo` | 30 de setembro | Igual a pc1 | Dia útil seguinte | Não aplicável | Não gera | Não removida |
| pc3 IRC, 3.º pagamento por conta | Pessoa coletiva, período de dezembro | `tipo` | 15 de dezembro | Igual a pc1 | Dia útil seguinte | Não aplicável | Não gera | Não removida |
| ies IES | Pessoa coletiva, período de julho | `tipo` | 15 de julho | Mês por validar (ilegível na fonte) | Dia útil seguinte | Não aplicável | Não gera | Não removida |
| mod22 Modelo 22 de IRC | Pessoa coletiva, período de maio | `tipo` | Sem prazo confirmado no código: não gera | Fonte não confirmada | Não aplicável | Não aplicável | Não aplicável | Não aplicável |
| mod3 Modelo 3 de IRS | Pessoa singular, período de junho | `tipo` | Sem prazo confirmado no código: não gera | Fonte não confirmada | Não aplicável | Não aplicável | Não aplicável | Não aplicável |
| rcbe RCBE | Nenhuma (regra desligada) | Nenhum | Sem prazo no código: não gera | Fontes contraditórias | Não aplicável | Não aplicável | Não aplicável | Não aplicável |

Todas as linhas: [Por validar]. A validação no sistema é por regra e por versão (`obrigacoes_regras_validacao`); mudar prazo, aplicabilidade ou fonte no código pede nova validação.
