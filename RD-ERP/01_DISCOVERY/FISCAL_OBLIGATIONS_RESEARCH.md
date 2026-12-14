Estado: Por validar

# Investigação de obrigações fiscais e contributivas (RD-01, agente A03)

Autor: A03 Fiscal Compliance Analyst. Data de consulta de todas as fontes: 2026-12-09.
Âmbito: obrigações declarativas e de pagamento que um gabinete de contabilidade gere para clientes em Portugal continental, como base para o motor de obrigações (M06), o mapa mensal (M05) e o calendário fiscal (M07).

## Aviso obrigatório

As regras, prazos e enquadramentos deste documento resultam de pesquisa documental e **exigem validação por contabilista certificado antes de qualquer uso em produção**. Os prazos fiscais mudam por lei do Orçamento do Estado, decreto-lei e despacho de prorrogação. Nenhuma data aqui deve ser usada para cumprir uma obrigação real sem confirmação na fonte oficial em vigor nesse momento. Regiões Autónomas (Açores, Madeira) não foram analisadas.

## Legenda

- [Facto verificado]: confirmado em fonte oficial (AT, Segurança Social, Diário da República) ou na OCC, com URL na secção "Fontes".
- [Por validar]: não confirmado em fonte oficial nesta pesquisa. Não usar sem validação.
- [Proposta]: sugestão de desenho do A03.
- Fontes indicadas como F01, F02, etc. (ver secção "Fontes").
- CD, NG, OE: áreas do Portal das Finanças (Cidadãos, Negócios, Entidades públicas/Contabilistas Certificados), como usadas no calendário fiscal da AT (F03, F04).

## 1. Regras transversais de prazos

1. **Fim de semana e feriado.** [Facto verificado] O resumo do calendário fiscal 2026 da AT indica que, nos meses que terminam em fim de semana ou feriado, a obrigação pode ser cumprida até ao dia útil seguinte (nota a), F01, F02). As datas publicadas pela AT para 2026 aplicam esta regra (ex.: DMR de maio a 11/05 e de junho a 11/06, porque 10/05 é domingo e 10/06 é feriado) (F04).
2. **Limitações do calendário AT.** [Facto verificado] O calendário AT declara que não considera feriados municipais e que as datas indicativas de último dia de prazo podem não ser aplicáveis às obrigações cumpridas por transmissão eletrónica de dados (F03, notas 2). Exemplo concreto: o art. 120.º, n.º 1 do CIRC fixa a Modelo 22 "até ao último dia do mês de Maio" (F08) e a regra do dia útil não é garantida para todas as obrigações eletrónicas. **O motor deve guardar a data oficial publicada quando existir, e não apenas calcular.**
3. **Férias fiscais (agosto).** [Facto verificado] O art. 57.º-A da LGT difere para 31 de agosto as obrigações fiscais que se cumpririam em agosto e passa para o 1.º dia útil de setembro prazos procedimentais que terminem em agosto (F15). Em 2026: retenções, DMR AT, comunicação de faturas, DMIS, recapitulativa mensal, Modelo 30 de junho e IMI com termo em agosto passam para 31/08/2026 (F15, F04).
4. **IVA de junho/julho e 2.º trimestre.** [Facto verificado] Regra própria: declarações até 20 de setembro (art. 41.º, n.º 10 CIVA, F05) e pagamento até 25 de setembro (art. 27.º, n.º 10 CIVA, F06). Em 2026 a AT publica 21/09 (declaração) e 25/09 (pagamento) (F04, F03, F15).
5. **Férias contributivas (Segurança Social, agosto).** [Facto verificado] Declaração de remunerações de julho até 25 de agosto e pagamento das contribuições de julho até ao último dia de agosto (F12, F14, F15).
6. **Prorrogações por despacho.** [Facto verificado] Em 2026 a AT anotou no calendário vários despachos da SEAF que alteraram prazos: n.º 166/2025-XXV de 22/12 (comunicação de faturas de dezembro, até 9/01), n.º 40/2026-XXV de 26/03 (comunicação de faturas, até 8/04), n.º 55/2026-XXV de 28/04 (comunicação de faturas, até 8/05), n.º 68/2026-XXV de 12/05 (linha não identificada), n.º 76/2026-XXV de 03/06 (linha não identificada) e n.º 81/2026-XXV de 17/06 (Modelo 22 e pagamento final de IRC até 30/06/2026) (F01, F02, F03). Houve também despacho com âmbito territorial limitado (Despacho SEAF n.º 7/2026-XXV, municípios em situação de calamidade) [Por validar: texto do despacho não consultado; referência obtida apenas por resultado de pesquisa]. A página oficial de despachos SEAF não carregou a lista nesta consulta (F23). **Conclusão: as prorrogações são frequentes, podem ser parciais (só submissão, só pagamento, só alguns municípios) e têm de ser modeladas como exceções datadas com fonte.**
7. **Prazo legal vs data de pagamento.** O prazo de submissão e o de pagamento são distintos em várias obrigações (ex.: IVA 20 vs 25; Modelo 22 e pagamento final coincidem; Modelo 3 e nota de cobrança diferem). O motor deve tratar cada fase como data própria.

## 2. Tabela mestre de obrigações

Colunas: Entidade (AT, SS, IRN); Sujeitos (quem está obrigado); Per. (periodicidade); Ref. (período de referência); Submissão (prazo legal); Pagamento (prazo legal); Base legal; Fonte; Verif. (C = [Facto verificado], PV = [Por validar]).

| ID | Obrigação | Entidade | Sujeitos | Per. | Ref. | Submissão | Pagamento | Base legal | Fonte | Verif. |
|---|---|---|---|---|---|---|---|---|---|---|
| OB-01 | IVA declaração periódica, regime mensal | AT | Regime normal com volume de negócios do ano anterior igual ou superior a 650 000 €, ou por opção, ou inscritos no reembolso mensal (art. 41.º, n.º 6) | Mensal | Mês M | Dia 20 do 2.º mês seguinte (M+2) | Ver OB-03 | Art. 41.º, n.º 1 a), 2 a 6, 10 CIVA (red. DL 49/2025 e Lei 65/2026 no n.º 6) | F05, F04 | C |
| OB-02 | IVA declaração periódica, regime trimestral | AT | Regime normal com volume de negócios do ano anterior inferior a 650 000 € | Trimestral | Trimestre T | Dia 20 do 2.º mês seguinte ao fim do trimestre | Ver OB-03 | Art. 41.º, n.º 1 b) CIVA | F05, F04 | C |
| OB-03 | IVA pagamento do imposto apurado | AT | Sujeitos de OB-01 e OB-02 com imposto a entregar | Mensal / trimestral | Igual à declaração | n.a. | Dia 25 do 2.º mês seguinte ao período (exceção 25/09 para junho e 2.º trim.) | Art. 27.º, n.º 1 e 10 CIVA; flexibilização: art. 16.º-C DL 125/2021 (aditado DL 85/2022) | F06, F02, F03 | C |
| OB-04 | Declaração recapitulativa (operações intracomunitárias) | AT | Regime normal com transmissões intracomunitárias de bens ou serviços localizados noutro Estado-Membro (mensal; trimestral se o limiar de 50 000 € no trimestre não for excedido) | Mensal / trimestral | Mês ou trimestre anterior | Dia 20 do mês seguinte ao período | n.a. | RITI [Por validar: artigo] | F04 | C |
| OB-05 | Regime especial dos pequenos retalhistas: classificação de faturas e confirmação da declaração provisória | AT | Retalhistas no regime do art. 60.º CIVA | Trimestral | Trimestre anterior | Dia 20 do 2.º mês seguinte ao trimestre (20/02, 20/05, 31/08, 20/11 em 2026) | Dia 25 do mesmo mês (31/08 no 2.º trim. de 2026) | Art. 60.º e seg. CIVA | F04, F03 | C |
| OB-06 | Declaração de alterações: passagem obrigatória ao regime mensal | AT | Trimestrais que atingiram 650 000 € no ano anterior | Anual (por evento) | Ano anterior | Durante janeiro (2/02 em 2026) | n.a. | Art. 41.º, n.º 5 CIVA | F05, F04 | C |
| OB-07 | Isenção art. 53.º: declaração de alterações por ultrapassagem do limiar | AT | Isentos art. 53.º que ultrapassem 15 000 € (saída imediata se excedido em mais de 25 %) | Por evento | Ano civil | Calendário AT 2026 indica dia 22 (janeiro) para quem ultrapassou o limiar sem exceder 25 %; restantes prazos [Por validar] | n.a. | Art. 53.º e 58.º CIVA (red. DL 35/2025, em vigor 01/07/2025) | F04, F07 | PV |
| OB-08 | Comunicação dos elementos das faturas ou da sua inexistência (e-fatura; SAF-T PT faturação ou webservice) | AT | Pessoas singulares ou coletivas com sede, estabelecimento estável ou domicílio em PT que pratiquem operações sujeitas a IVA (inclui isentos art. 53.º) | Mensal | Faturas emitidas no mês M | Dia 5 do mês seguinte (M+1) | n.a. | Art. 3.º DL 198/2012 (red. Lei 12/2022) | F16, F01, F04 | C |
| OB-09 | SAF-T PT relativo à contabilidade (submissão) | AT | Sujeitos passivos de IRC e IRS com contabilidade organizada [Por validar: âmbito exato na Portaria 31/2019] | Anual | Exercício | Em vigor (Lei 73-A/2025, art. 95.º, n.º 2): períodos de 2027 e seguintes, entrega em 2028. Proposta OE2027 (PL 110/XVII) adia para períodos de 2028, entrega em 2029. Não confirmada publicação da Lei do OE2027 a 2026-12-09 | n.a. | Portaria 31/2019; Lei 73-A/2025 art. 95.º | F17, F18 | PV |
| OB-10 | Comunicação do inventário | AT | Pessoas singulares ou coletivas com contabilidade organizada obrigadas a elaborar inventário | Anual | Último dia do exercício anterior | Até 31 de janeiro (2/02 em 2026, por o dia 31 ser sábado) | n.a. | DL 198/2012 [Por validar: artigo 3.º-A] | F04 | C |
| OB-11 | Declaração Mensal de Remunerações (DMR AT) | AT | Entidades devedoras de rendimentos de trabalho dependente (cat. A), mesmo isentos ou excluídos | Mensal | Mês M (pagamentos) | Dia 10 do mês seguinte | n.a. | Art. 119.º, n.º 1 c) i) CIRS | F11, F04 | C |
| OB-12 | Entrega das retenções na fonte IRS/IRC | AT | Entidades com obrigação de retenção (trabalho dependente, cat. B, capitais, prediais, não residentes, etc.) | Mensal | Retenções do mês M | Guia gerada a partir da DMR / declaração de retenções [Por validar: mecânica por tipo] | Dia 20 do mês seguinte | Art. 98.º CIRS; art. 94.º CIRC [Por validar: n.º] | F02, F03 | C |
| OB-13 | Declaração Mensal do Imposto do Selo (DMIS) e pagamento | AT | Sujeitos passivos que titulem atos, contratos, documentos ou factos sujeitos a selo, mesmo isentos | Mensal (verba 29: trimestral) | Mês anterior | Dia 20 do mês seguinte | Dia 20 do mês seguinte | CIS [Por validar: artigo] | F04, F03 | C |
| OB-14 | Declaração Modelo 10 | AT | Devedores de rendimentos não declarados na DMR (ex.: cat. B, E, F, H com retenção) | Anual | Ano anterior | Até ao final de fevereiro (2/03 em 2026) | n.a. | Art. 119.º, n.º 1 c) ii) CIRS | F11, F04 | C |
| OB-15 | Declaração Modelo 30 (rendimentos pagos a não residentes) | AT | Entidades devedoras ou pagadoras a não residentes | Mensal (por ocorrência) | Mês do pagamento | Até ao fim do 2.º mês seguinte | n.a. (retenção: OB-12) | Art. 119.º, n.º 7 CIRS | F11, F04 | C |
| OB-16 | Declaração Modelo 39 (rendimentos de capitais e retenções liberatórias) | AT | Entidades que pagaram rendimentos do art. 71.º CIRS a residentes sem isenção | Anual | Ano anterior | Até ao final de fevereiro (2/03 em 2026) | n.a. | Art. 119.º, n.º 12 b) CIRS | F11, F04 | C |
| OB-17 | Documento comprovativo de rendimentos e retenções ao titular | Entidade pagadora (não é entrega à AT) | Devedores de rendimentos com retenção | Anual | Ano anterior | Até 20 de janeiro | n.a. | Art. 119.º, n.º 1 b) CIRS | F11, F04 | C |
| OB-18 | Declaração Modelo 22 (IRC) | AT | Entidades sujeitas a IRC com período de tributação coincidente com o ano civil | Anual | Exercício N | Até ao último dia de maio de N+1. 2026: prorrogado para 30/06/2026 (Despacho 81/2026-XXV) | Ver OB-19 | Art. 120.º, n.º 1 CIRC | F08, F04, F01 | C |
| OB-19 | IRC: pagamento final (autoliquidação) | AT | Entidades de OB-18 com imposto a pagar | Anual | Exercício N | n.a. | Até ao último dia do prazo da Modelo 22 (30/06/2026 por prorrogação) | Art. 104.º, n.º 1 b) CIRC | F09, F03 | C |
| OB-20 | IRC: pagamentos por conta | AT | Residentes com atividade principal comercial, industrial ou agrícola e não residentes com estabelecimento estável [Por validar: dispensas e limiares] | 3 por ano | Exercício N | n.a. | Julho, setembro e 15 de dezembro de N (fim de julho, fim de setembro, 15/12 em 2026) | Art. 104.º, n.º 1 a) e art. 105.º CIRC | F09, F03 | C |
| OB-21 | IRC: pagamentos adicionais por conta (derrama estadual) | AT | Os de OB-20 com lucro tributável do ano anterior superior a 1 500 000 € | 3 por ano | Exercício N | n.a. | Mesmos prazos de OB-20. Nota: o PDF AT 2026 lista o "primeiro pagamento adicional" em julho e de novo em agosto [Por validar: possível prorrogação ou erro de extração] | Art. 104.º-A CIRC [Por validar] | F03 | C |
| OB-22 | IRC: pagamento especial por conta (PEC) | AT | Nenhum (revogado) | n.a. | n.a. | n.a. | n.a. | Art. 106.º CIRC revogado pela Lei 12/2022 (art. 326.º) | F10 | C |
| OB-23 | IES / Declaração Anual | AT (e registo/estatística) | Sujeitos passivos obrigados (sociedades, ENI com contabilidade organizada, outros) com período coincidente com o ano civil [Por validar: lista exata de obrigados e dispensas] | Anual | Exercício N | Até 15 de julho de N+1 | n.a. | CIRC/CIRS e DL 8/2007 [Por validar: artigos] | F04 | C |
| OB-24 | Declaração Modelo 3 de IRS e anexos | AT | Residentes com rendimentos sujeitos (cat. A, B, E, F, G, H, etc.) salvo dispensa; inclui IRS automático (confirmação) | Anual | Ano N | De 1 de abril a 30 de junho de N+1 | Ver OB-25 | Art. 60.º CIRS [Por validar: n.º]; modelos: Portarias 72-B/2025/1, 104/2026/1, 136-C/2026/1 | F04, F22 | C |
| OB-25 | IRS: pagamento da nota de cobrança | AT | Contribuintes com imposto a pagar após liquidação | Anual | Ano N | n.a. | Até 31 de agosto de N+1 (2026: 31/08) | Art. 97.º CIRS [Por validar] | F15 | C |
| OB-26 | IRS: pagamentos por conta (categoria B) | AT | Titulares de rendimentos da cat. B notificados para pagamento por conta | 3 por ano | Ano N | n.a. | Dia 20 de julho, setembro e dezembro (2026: 20/07, 21/09, 21/12) | Art. 102.º CIRS [Por validar] | F03 | C |
| OB-27 | Declaração de alterações: opção por contabilidade organizada ou regresso ao simplificado (cat. B) | AT | ENI e profissionais cat. B | Anual (opção) | Ano da opção | Até ao fim de março do ano em que se pretende a alteração | n.a. | Art. 28.º CIRS | F20 | C |
| OB-28 | Segurança Social: declaração de remunerações (DRI / DR online) | SS | Entidades empregadoras (trabalhadores por conta de outrem e membros de órgãos estatutários) | Mensal | Mês M | Do dia 1 ao dia 10 do mês seguinte (julho: até 25/08) | Ver OB-29 | Código Contributivo [Por validar: artigo] | F12, F15 | C |
| OB-29 | Segurança Social: pagamento de contribuições (entidade empregadora) | SS | Entidades empregadoras | Mensal | Mês M | n.a. | Entre os dias 10 e 20 do mês seguinte (julho: até ao último dia de agosto); serviço doméstico: dias 1 a 20 | Código Contributivo [Por validar: artigo] | F12, F13 | C |
| OB-30 | Segurança Social: declaração trimestral do trabalhador independente | SS | Trabalhadores independentes abrangidos e não isentos | Trimestral | 3 meses anteriores | Até ao último dia de janeiro, abril, julho e outubro (dia útil seguinte se terminar em sábado, domingo ou feriado) | Ver OB-31 | Código Contributivo, art. 151.º e seg. [Por validar: artigo] | F14 | C |
| OB-31 | Segurança Social: pagamento de contribuições do trabalhador independente | SS | Trabalhadores independentes com base de incidência fixada | Mensal | Mês M | n.a. | Entre os dias 10 e 20 do mês seguinte (julho: até ao último dia de agosto) | Código Contributivo [Por validar] | F14 | C |
| OB-32 | Declaração Modelo 44 (rendas sem recibo eletrónico) | AT | Titulares de rendimentos cat. F dispensados e que não optaram por recibos de renda eletrónicos; entidades do art. 78.º-E, n.º 7 CIRS | Anual | Ano anterior | Até ao final de fevereiro (2/03 em 2026) | n.a. | CIRS [Por validar: artigo] | F04 | C |
| OB-33 | Comunicação de contrato de arrendamento (Modelo 2 do Imposto do Selo) e pagamento do selo | AT | Senhorio (inquilino pode comunicar em falta do senhorio) | Por evento | Início ou alteração do contrato | Até ao fim do mês seguinte ao início ou alteração | Mesmo prazo (nota de cobrança) | CIS [Por validar: artigo] | F21 | C |
| OB-34 | Recibos de renda eletrónicos | AT | Senhorios com rendimentos cat. F não dispensados | Por pagamento | Cada renda recebida | [Por validar] | n.a. | Art. 115.º CIRS [Por validar] | n.d. | PV |
| OB-35 | RCBE: declaração inicial e atualizações | IRN | Entidades sujeitas ao RCBE | Por evento | Constituição ou alteração | [Por validar: prazo após constituição ou alteração] | n.a. | Lei 89/2017 e Portaria 233/2018 [Por validar] | F19 | PV |
| OB-36 | RCBE: confirmação anual | IRN | Entidades sujeitas ao RCBE sem atualização no ano; entidades com IES podem confirmar via IES | Anual | Ano corrente | Até 31 de dezembro | n.a. | Art. 15.º Lei 89/2017 | F19 | C |
| OB-37 | IMI: pagamento | AT | Proprietários de prédios a 31/12 do ano anterior | Anual (1 a 3 prestações) | Ano anterior | n.a. | Até 100 €: maio. Entre 100 € e 500 €: maio e novembro. Acima de 500 €: maio, agosto e novembro. 2026: 1/06, 31/08, 30/11 | CIMI [Por validar: art. 120.º] | F03 | C |
| OB-38 | AIMI: pagamento e declarações de opção | AT | Titulares a 1 de janeiro de prédios urbanos "habitação" ou "terrenos para construção" acima dos limites [Por validar: limites] | Anual | Ano corrente | Declarações de opção (tributação conjunta, bens próprios/comuns, heranças indivisas): abril a maio, até 1/06 em 2026 | Setembro (até 30/09) | Art. 135.º-A e seg. CIMI | F03, F04 | C |
| OB-39 | Declaração Modelo 25 (donativos recebidos) | AT | Entidades beneficiárias de donativos (EBF, Mecenato) | Anual | Ano anterior | Até ao final de fevereiro (2/03 em 2026) | n.a. | EBF [Por validar: artigo] | F04 | C |
| OB-40 | Regime simplificado de IRC (enquadramento e opção) | AT | Sociedades elegíveis [Por validar: limites e prazo de opção] | Anual | n.a. | [Por validar] | n.a. | Art. 86.º-A CIRC [Por validar: vigência atual] | n.d. | PV |
| OB-41 | Entidades sem fins lucrativos: obrigação ou dispensa de Modelo 22, IES e contabilidade | AT | Associações, fundações, IPSS sem atividade comercial a título principal | Anual | Exercício | [Por validar: dispensas do art. 117.º CIRC e regime de normalização ESNL] | n.a. | CIRC, SNC-ESNL [Por validar] | n.d. | PV |
| OB-42 | Fundos de compensação do trabalho (FCT/FGCT) | Fundos | Empregadores | Mensal | n.a. | [Por validar: estado atual do regime] | [Por validar] | [Por validar] | n.d. | PV |
| OB-43 | Contribuição das entidades contratantes (SS) | SS | Entidades que contratam trabalhadores independentes acima do limiar de dependência económica | Anual | Ano anterior | [Por validar] | [Por validar] | Código Contributivo [Por validar] | n.d. | PV |

Total: 43 linhas. **35 [Facto verificado] (prazo e sujeitos principais confirmados; alguns artigos marcados [Por validar] dentro da linha) e 8 [Por validar] (OB-07, OB-09, OB-34, OB-35, OB-40, OB-41, OB-42, OB-43).**

Fora deste levantamento (aparecem no calendário AT mas são raros num gabinete típico): Modelos 11, 13, 18, 19, 37, 38, 42 a 47, 49, 56, 28, CESE, CSB, CEIF, IEC, CESOP, RIMG (Modelo 64), IUC (pago por aniversário da matrícula) (F03, F04). [Proposta] Incluir no catálogo como obrigações inativas por defeito.

## 3. Datas observadas no calendário AT 2026 (para testes do motor)

[Facto verificado] Datas publicadas pela AT (F01 a F04, atualização de outubro de 2026). Servem como casos de teste: o motor deve reproduzi-las a partir das regras + feriados + overrides.

| Obrigação | Jan | Fev | Mar | Abr | Mai | Jun | Jul | Ago | Set | Out | Nov | Dez |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| DMR AT (OB-11) | 12 | 10 | 10 | 10 | 11 | 11 | 10 | 31 | 10 | 12 | 10 | 10 |
| Comunicação de faturas (OB-08) | 9 (desp.) | 5 | 5 | 8 (desp.) | 8 (desp.) | 5 | 6 | 31 | 7 | 6 | 5 | 7 |
| Retenções na fonte / DMIS (OB-12, OB-13) | 20 | 20 | 20 | 20 | 20 | 22 | 20 | 31 | 21 | 20 | 20 | 21 |
| IVA mensal, declaração (OB-01) | 20 (nov) | 20 (dez) | 20 (jan) | 20 (fev) | 20 (mar) | 22 (abr) | 20 (mai) | sem prazo | 21 (jun e jul) | 20 (ago) | 20 (set) | 21 (out) |
| IVA mensal, pagamento (OB-03) | 26 (nov) | 25 (dez) | 25 (jan) | 27 (fev) | 25 (mar) | 25 (abr) | 27 (mai) | sem prazo | 25 (jun e jul) | 26 (ago) | 25 (set) | 28 (out) |
| IVA trimestral, declaração / pagamento | | 20 / 25 (4.º T) | | | 20 / 25 (1.º T) | | | | 21 / 25 (2.º T) | | 20 / 25 (3.º T) | |

Notas: a linha "IVA mensal, declaração" foi extraída da página HTML resumo (F01), com alinhamento de meses inferido e confirmado no PDF (F04) para janeiro; [Por validar] para os restantes meses até leitura humana do PDF. A ausência de prazo de IVA mensal em agosto decorre do art. 41.º, n.º 10 e art. 27.º, n.º 10 CIVA.

## 4. Notas por fase (preparação, submissão, aceitação, pagamento)

[Proposta] Para o mapa mensal (M05), cada obrigação tem até quatro fases com estado próprio:

| Obrigação | Preparação (interna) | Submissão | Aceitação / validação | Pagamento |
|---|---|---|---|---|
| IVA (OB-01 a OB-03) | Fecho de lançamentos, conferência e-fatura, reconciliação de IVA | Declaração periódica no Portal | Declaração certa / com erros centrais; comprovativo | Guia com referência; possibilidade de flexibilização (OB-03) |
| Comunicação de faturas (OB-08) | Recolha do SAF-T do software de faturação do cliente ou confirmação de envio automático | Ficheiro SAF-T ou webservice; ou comunicação de inexistência | Comprovativo de receção | n.a. |
| DMR e retenções (OB-11, OB-12) | Processamento salarial | DMR AT | Validação da DMR; guia de retenções | Guia até dia 20 |
| SS (OB-28, OB-29) | Processamento salarial | DRI na SS Direta | Validação; documento de pagamento | Entre dia 10 e 20 |
| Modelo 22 e IES (OB-18, OB-19, OB-23) | Fecho de contas, apuramento | Modelo 22 e depois IES | Validação central; possíveis divergências | Pagamento final com a Modelo 22 |
| Modelo 3 (OB-24, OB-25) | Recolha de documentos do cliente, simulação | Submissão ou confirmação do IRS automático | Liquidação; divergências | Nota de cobrança até 31/08 |

Pontos de atenção [Hipótese]: a "aceitação" depende de validações da AT e da SS que podem gerar divergências semanas depois. O estado "Concluída" só deve ser atingido após pagamento confirmado (quando aplicável) e evidência anexada (comprovativo).

## 5. Enquadramentos fiscais típicos e obrigações ativadas

[Proposta] Matriz inicial para o M06. Cada cliente pode ter vários enquadramentos em simultâneo (ex.: sociedade que é empregadora e senhoria). Todas as combinações exigem validação por contabilista certificado.

| Enquadramento | Condição principal | Obrigações ativadas (IDs) |
|---|---|---|
| E01 Sociedade, IRC regime geral, IVA normal mensal | Pessoa coletiva, VN ano anterior >= 650 000 € ou opção | OB-01, OB-03, OB-04 (se intracomunitárias), OB-08, OB-09 (quando vigorar), OB-10 (se obrigada a inventário), OB-18 a OB-21, OB-23, OB-36 |
| E02 Sociedade, IRC regime geral, IVA normal trimestral | Pessoa coletiva, VN < 650 000 € | Igual a E01 trocando OB-01 por OB-02; OB-06 se ultrapassar 650 000 € |
| E03 Empregador (camada adicional) | Tem trabalhadores ou membros de órgãos estatutários remunerados | OB-11, OB-12, OB-17, OB-28, OB-29, OB-42 [Por validar] |
| E04 Entidade que paga a terceiros com retenção (camada) | Paga rendimentos cat. B, E, F, H ou a não residentes | OB-12, OB-14, OB-15 (não residentes), OB-16 (capitais), OB-17 |
| E05 ENI / profissional cat. B, regime simplificado, IVA normal trimestral | Rendimentos cat. B <= 200 000 € no ano anterior, sem opção | OB-02, OB-03, OB-08, OB-24 (anexo B), OB-25, OB-26 (se notificado), OB-30, OB-31, OB-27 (opção) |
| E06 ENI / profissional cat. B, contabilidade organizada | Obrigatória (> 200 000 €) ou por opção | E05 + OB-10 (se inventário), OB-23, OB-24 (anexo C [Por validar]), OB-09 (quando vigorar) |
| E07 Trabalhador independente isento art. 53.º | VN no ano anterior <= 15 000 € e restantes requisitos | OB-08 (comunicação de faturas ou inexistência), OB-07 (vigilância do limiar), OB-24, OB-25, OB-30, OB-31; sem OB-01/02 |
| E08 Pequeno retalhista (art. 60.º CIVA) | Requisitos do regime | OB-05, OB-08, OB-24 ou OB-18 conforme forma jurídica |
| E09 Senhorio cat. F (pessoa singular) | Rendimentos prediais | OB-24 (anexo F), OB-25, OB-33, OB-34 ou OB-32 (se dispensado), OB-37, OB-38 |
| E10 Entidade sem fins lucrativos | Associação, fundação, IPSS | OB-41 [Por validar], OB-39 (se recebe donativos), OB-08 e IVA se praticar operações tributadas, camadas E03/E04 se aplicável, OB-36 |
| E11 Sociedade com lucro tributável > 1 500 000 € (camada) | Derrama estadual | OB-21 |
| E12 Particular sem atividade (só IRS) | Cat. A/H | OB-24, OB-25 |

## 6. Modelo de regras proposto para M06

[Proposta] Objetivo: regras configuráveis, versionadas e auditáveis, que geram instâncias de obrigação por cliente e período, com datas de cada fase, e que aceitam prorrogações sem alterar a regra base.

### 6.1 Entidades

1. **obrigacao_tipo**: catálogo (código, nome, entidade AT/SS/IRN, fases aplicáveis, descrição, base legal resumida).
2. **regra_obrigacao** (versionada): `obrigacao_tipo`, `versao`, `vigencia_periodo_inicio`, `vigencia_periodo_fim` (vigência sobre o **período de referência**, não sobre a data de cálculo), `condicoes`, `periodicidade`, `regra_prazo_submissao`, `regra_prazo_pagamento`, `regra_prazo_interno`, `politica_ajuste`, `fonte_url`, `fonte_data_consulta`, `estado_validacao` (rascunho, validada_cc, publicada, revogada), `validado_por` (contabilista certificado), `validado_em`.
3. **perfil_fiscal_cliente** (com histórico datado): `tipo_entidade` (pessoa_coletiva, eni, profissional_independente, particular, esfl), `regime_iva` (normal_mensal, normal_trimestral, isento_53, pequenos_retalhistas, isento_9, nao_sujeito), `regime_rendimento` (irc_geral, irc_simplificado, irs_simplificado, irs_contabilidade_organizada), `contabilidade_organizada` (bool), `tem_trabalhadores`, `paga_nao_residentes`, `operacoes_intracomunitarias`, `lucro_tributavel_ano_anterior_faixa`, `obrigado_inventario`, `senhorio`, `periodo_tributacao` (ano civil ou outro), `cae`, `servicos_contratados`, `vigente_desde`, `vigente_ate`.
4. **calendario_dias_uteis**: feriados nacionais por ano (fonte oficial), feriados municipais opcionais por município do cliente.
5. **prorrogacao** (override datado): `obrigacao_tipo`, `periodo_referencia` (ou intervalo), `ambito` (nacional, lista de municípios, tipo de sujeito), `fase_afetada` (submissao, pagamento, ambas), `nova_data`, `sem_penalidade` (bool), `despacho` (número, data), `fonte_url`, `registado_por`, `validado_por`, `criado_em`.
6. **data_oficial_publicada** (opcional): datas extraídas do calendário AT de cada ano para confronto automático com o cálculo.
7. **instancia_obrigacao**: cliente, regra e versão usadas, período, datas calculadas por fase, data efetiva (após overrides), estado por fase, evidências, histórico.

### 6.2 Condições

Expressão declarativa sobre o perfil fiscal vigente no período, por exemplo (JSON ilustrativo, dados sintéticos):

```json
{
  "obrigacao": "IVA_DP_MENSAL",
  "versao": 3,
  "vigencia_periodo_inicio": "2025-07",
  "condicoes": { "all": [
    { "campo": "regime_iva", "op": "eq", "valor": "normal_mensal" }
  ]},
  "periodicidade": "mensal",
  "prazo_submissao": { "tipo": "relativo_fim_periodo", "meses": 2, "dia": 20 },
  "prazo_pagamento":  { "tipo": "relativo_fim_periodo", "meses": 2, "dia": 25 },
  "prazo_interno":    { "tipo": "relativo_prazo_legal", "dias_uteis": -5 },
  "politica_ajuste": "proximo_dia_util",
  "excecoes": [
    { "periodos": ["*-06", "*-07"], "submissao": { "data_fixa": "MM-DD", "valor": "09-20" }, "pagamento": { "valor": "09-25" } }
  ],
  "fonte": "F05, F06",
  "estado_validacao": "rascunho"
}
```

### 6.3 Tipos de regra de prazo

1. `relativo_fim_periodo`: N meses após o fim do período, dia D ou último dia (IVA, DMR, retenções, Modelo 30, comunicação de faturas).
2. `data_fixa_ano_seguinte`: dia e mês do ano N+1 (Modelo 10 e 39 a fim de fevereiro, IES a 15/07, Modelo 22 a fim de maio).
3. `janela`: abertura e fecho (Modelo 3 de 1/04 a 30/06; declarações AIMI).
4. `datas_multiplas`: lista de prestações (pagamentos por conta, IMI por escalão de valor).
5. `relativo_evento`: N dias ou fim do mês seguinte a um evento (arrendamento, RCBE, alterações de atividade).
6. `relativo_prazo_legal`: para prazos internos do gabinete (ex.: 5 dias úteis antes do legal).

### 6.4 Ajuste para fins de semana, feriados e agosto

1. Ordem de cálculo [Proposta]: (a) data base pela regra; (b) exceções da própria versão (ex.: junho/julho de IVA); (c) regra de agosto (art. 57.º-A LGT e férias contributivas) como regra transversal versionada; (d) ajuste ao dia útil seguinte conforme `politica_ajuste` (`nenhum`, `proximo_dia_util`); (e) prorrogação, que substitui a data resultante; (f) comparação com `data_oficial_publicada` e alerta se divergir.
2. Feriados municipais: não considerados pela AT (F03, nota 2). [Hipótese] Usar apenas feriados nacionais por defeito e permitir ativar o municipal por cliente após validação.
3. Nunca antecipar prazos automaticamente; ajustes só adiam.

### 6.5 Prorrogações como override datado

- Uma prorrogação nunca altera a regra; cria registo próprio com despacho, data, URL e âmbito.
- Pode afetar só uma fase (ex.: Despacho 81/2026 afetou Modelo 22 e pagamento final).
- Recalcular instâncias abertas afetadas e registar no histórico da instância a data anterior e a nova.
- Âmbito territorial (despachos para municípios em calamidade) exige município fiscal do cliente no perfil.
- [Proposta] Fluxo: registo por gestor, validação por contabilista certificado, só então aplicado.

### 6.6 Versionamento e vigência

- Alterações legais (ex.: DL 49/2025 sobre art. 41.º, DL 35/2025 sobre art. 53.º, Lei 65/2026 sobre art. 41.º, n.º 6, Lei do OE sobre SAF-T contabilidade) criam nova versão com vigência por período de referência.
- Instâncias guardam a versão usada; nova versão não reescreve histórico já concluído.
- Mudança de enquadramento do cliente (ex.: passagem a mensal em janeiro) é datada no perfil e o motor gera a partir do período seguinte.

### 6.7 Testes mínimos sugeridos

Reproduzir as datas da secção 3 para 2026 a partir das regras, feriados nacionais 2026 e overrides dos despachos listados. Qualquer divergência bloqueia a publicação da versão.

## 7. Riscos

1. **Prazos eletrónicos e dia útil**: a AT avisa que as datas indicativas podem não se aplicar às transmissões eletrónicas (F03). Risco de o motor adiar indevidamente. Mitigação: data oficial publicada prevalece, validação por CC.
2. **SAF-T da contabilidade**: data efetiva dependente da Lei do OE2027, não publicada à data da consulta (F17, F18).
3. **Prorrogações tardias** (por vezes na véspera do prazo) e parciais: exige processo operacional para registar overrides rapidamente.
4. **Extração automática de PDFs** da AT gerou desalinhamentos (ex.: pagamento adicional por conta repetido em agosto). Exige revisão humana.
5. **Enquadramentos com dispensas** (ESFL, regime simplificado de IRC, entidades contratantes, FCT) não confirmados: risco de falsos positivos ou falsos negativos no mapa.
6. **Regiões Autónomas e feriados municipais** fora do âmbito desta pesquisa.

## 8. Decisões pendentes para o Luiz

1. Confirmar que um contabilista certificado do gabinete valida cada regra (OB-01 a OB-43) antes de produção, e quem é o responsável por essa validação.
2. Decidir se o motor usa apenas feriados nacionais ou também municipais (por cliente).
3. Decidir se a data oficial do calendário AT é importada anualmente (manual ou semiautomática) e prevalece sobre o cálculo.
4. Definir prazos internos padrão do gabinete (ex.: N dias úteis antes do prazo legal) por obrigação.
5. Confirmar se as Regiões Autónomas e os clientes com período de tributação diferente do ano civil estão no âmbito.
6. Decidir se as obrigações raras do calendário AT (Modelos 11, 13, 18, 19, 37, 38, 42 a 49, contribuições setoriais, IUC) entram no catálogo inicial como inativas.
7. Atribuir a quem registar e validar prorrogações (despachos SEAF) e com que SLA.
8. Validar as 8 obrigações [Por validar] e os artigos marcados [Por validar] dentro das linhas confirmadas.
9. Autorizar que as fontes deste documento sejam copiadas para `01_DISCOVERY/SOURCES.md` (secção A03): este agente recebeu instrução para não editar outros ficheiros.

## Fontes

Todas consultadas em 2026-12-09.

- F01: AT, Calendário fiscal 2026, resumo das obrigações declarativas. https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/calendario_fiscal/Pages/Quadro_res_Decl_2026.aspx
- F02: AT, Calendário fiscal 2026, resumo das obrigações de pagamento. https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/calendario_fiscal/Pages/Quadro_res_Pag_2026.aspx
- F03: AT, Obrigações de pagamento 2026 (PDF, última atualização outubro 2026). https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/calendario_fiscal/documents/obrigacoes_pagamento.pdf
- F04: AT, Obrigações declarativas 2026 (PDF, última atualização outubro 2026). https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/calendario_fiscal/documents/obrigacoes_declarativas.pdf
- F05: AT, CIVA art. 41.º (texto em vigor, inclui Lei 65/2026). https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/civa_rep/Pages/iva41.aspx
- F06: AT, CIVA art. 27.º. https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/CIVA_REP/Pages/iva27.aspx
- F07: AT, CIVA art. 53.º (limiar 15 000 €; red. DL 35/2025). https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/civa_rep/Pages/artigo-53-o-do-civa.aspx (conteúdo obtido via resultados de pesquisa, página não aberta diretamente)
- F08: AT, CIRC art. 120.º. https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/CIRC_2R/Pages/irc120.aspx
- F09: AT, CIRC art. 104.º. https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/CIRC_2R/Pages/irc104.aspx
- F10: AT, CIRC art. 106.º (Revogado) https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/CIRC_2R/Pages/irc106.aspx e OCC, Pagamento especial por conta https://www.occ.pt/pt-pt/noticias/pagamento-especial-por-conta-2 (via resultados de pesquisa)
- F11: AT, CIRS art. 119.º. https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/cirs_rep/Pages/irs119.aspx
- F12: Segurança Social, Guia Prático Declaração de Remunerações. https://www.seg-social.pt/ptss/pssd/documento/cmc1yaetf00dlkl2yu3m5xwqf
- F13: Segurança Social, Guia Prático Pagamento de Contribuições. https://www.seg-social.pt/ptss/pssd/documento/cmc1y95ap00dkkl2yk3g4tdla
- F14: Segurança Social, Guia Prático Novo Regime dos Trabalhadores Independentes https://www.seg-social.pt/ptss/pssd/documento/cmc1xyfxz00dekl2ynxz676sw e notícia sobre a declaração trimestral https://www.seg-social.pt/noticias/-/asset_publisher/kBZtOMZgstp3/content/trabalhadores-independentes-entrega-da-declaracao-trimestral (via resultados de pesquisa)
- F15: OCC, Calendário das férias fiscais e contributivas 2026 (PDF, julho 2026). https://www.occ.pt/sites/default/files/public/2026-07/FeriasFiscais2026.pdf
- F16: AT, Decreto-Lei n.º 198/2012 (PDF consolidado). https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/legislacao/diplomas_legislativos/Documents/Decreto-Lei%20n%20_198_2012_24_08.pdf (conteúdo do art. 3.º obtido via resultados de pesquisa)
- F17: Diário da República, Lei n.º 73-A/2025 (OE2026), art. 95.º. https://diariodarepublica.pt/dr/detalhe/lei/73-a-2025-993270096 (conteúdo obtido via resultados de pesquisa)
- F18: OCC, "Governo adia novamente obrigação do SAF-T da contabilidade". https://occ.pt/pt-pt/noticias/governo-adia-novamente-obrigacao-do-saf-t-da-contabilidade (via resultados de pesquisa)
- F19: gov.pt, Preencher a declaração do RCBE. https://www.gov.pt/servicos/preencher-a-declaracao-do-registo-central-do-beneficiario-efetivo-rcbe (via resultados de pesquisa)
- F20: OCC, IRS regime simplificado https://www.occ.pt/pt-pt/noticias/irs-regime-simplificado-2 e IRS opção por contabilidade organizada por parte de ENI https://www.occ.pt/pt-pt/noticias/irs-opcao-por-contabilidade-organizada-por-parte-de-eni (via resultados de pesquisa)
- F21: AT, Arrendamento, contrato urbano. https://info.portaldasfinancas.gov.pt/pt/apoio_ao_contribuinte/Cidadaos/Casa_e_propriedades/Arrendamento/Contrato%20urbano (via resultados de pesquisa)
- F22: AT, Portaria n.º 136-C/2026/1 (modelos IRS). https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/legislacao/diplomas_legislativos/Documents/portaria-136-c-2026-1.pdf (via resultados de pesquisa)
- F23: AT, Despachos SEAF (lista não carregada na consulta). https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/legislacao/Despachos_SEAF/Pages/despachos-do-seaf.aspx

Nota de método: F01 a F06, F08, F09, F11 e F15 foram lidas diretamente (páginas ou PDF). As restantes foram confirmadas a partir de excertos devolvidos pelo motor de pesquisa e devem ser abertas por um humano antes da validação final.
