Estado: Por validar

# Benchmark de soluções para gabinetes de contabilidade em Portugal

Agente: A04 Competitive Intelligence (operação RD-01). Data de consulta de todas as fontes: 2026-12-09, salvo indicação em contrário.

## Método e legenda

- Pesquisa web com termos genéricos (sem dados da empresa nem de clientes). Leitura das páginas oficiais, páginas de preços, preçários em PDF e centros de ajuda. Não foram abertas demos com login nem descarregadas imagens.
- Legenda usada neste documento e em `COMPETITIVE_MATRIX.md`:
  - **Confirmado (fonte)**: consta de documento oficial objetivo (preçário, página de preços, tabela de planos, artigo de ajuda técnica) ou de fonte independente.
  - **Indicado pelo fornecedor**: descrito em página comercial do fornecedor, sem verificação no produto.
  - **Não encontrado**: procurado nas fontes consultadas e não referido.
  - **Desconhecido**: não foi possível consultar a fonte (bloqueio 403, PDF ilegível) ou a informação é ambígua.
- A "qualidade visual percebida" não foi avaliada para nenhuma solução: não foi aberta nenhuma demo interativa e a regra é não deduzir a partir de imagens promocionais. Fica como tarefa de validação (ver Decisões pendentes).
- Várias páginas devolveram HTTP 403 a pedidos automáticos (Sage PT, TaxDome, Cegid Primavera BSS). Nesses casos usou-se o excerto indexado pelo motor de pesquisa e a informação fica marcada como tal.
- Referências `[Fn]` apontam para a secção "Fontes".

## Resumo executivo

1. [Facto verificado] Existem pelo menos sete soluções portuguesas que oferecem, segundo os fornecedores, alguma forma de mapa ou central de obrigações por cliente: ACCGES, Quantelis, Konta, CentralGest (módulo Gestão de Tarefas e Obrigações), ARTSOFT (Automação para Empresas de Contabilidade), CRMContab e Cegid Fiscal Automation. ContaCRM e Sage (add-on Gestão de Obrigações) têm alertas ou visão de estado, com menos detalhe público.
2. [Facto verificado] A vista "uma linha por cliente, uma coluna por passo" pedida no M05 existe já como funcionalidade anunciada no ACCGES ("Fecho do mês") [F20].
3. [Facto verificado] Os preços públicos das ferramentas de gestão de gabinete são baixos face ao custo de desenvolvimento: Konta de 12,50 a 62 EUR/mês + IVA [F17], Cegid Fiscal Automation desde 150 EUR/ano para 15 empresas [F8], ContaCRM de 0 a 99 EUR/mês [F23], ACCGES de 500 a 4 800 EUR [F21].
4. [Hipótese] Nenhuma fonte pública mostra o conjunto completo pedido pela Razão Dinâmica (10 estados por célula, distinção preparação/submissão/aceitação/pagamento, motor de obrigações versionado e validado por contabilista certificado, cofre com revelação controlada, rentabilidade e integração com o CRM atual). Isto só pode ser confirmado com demos.
5. [Proposta] Recomendação: testar 2 ou 3 soluções contra os três ficheiros Excel antes de construir; construir de forma seletiva o que faltar (ver "Construir vs comprar").

## Análise por solução

### 1. TOConline (OCC)

- **Existência**: Confirmado. Plataforma cloud da Ordem dos Contabilistas Certificados; "O TOConline apenas está disponível para subscrição por contabilistas certificados" [F4].
- **Público-alvo**: contabilistas certificados e as empresas clientes (licença GA+ do contabilista, GC+ por empresa) [F2].
- **Multiempresa**: Confirmado. A licença GA+ é "registada por pack (conjunto de entidades)" e o contabilista associa as empresas de que é responsável [F2].
- **Gestão de gabinete**: Confirmado que existe um módulo "Gestão de Gabinetes" incluído na licença GA+ [F2]. A notícia da OCC de 2 de março de 2020 descreve: declarações em lote para várias empresas, controlo dos tempos e acompanhamento dos prazos das obrigações fiscais e contabilísticas [F3]. Detalhe atual do módulo (estados, vista em grelha, tarefas recorrentes): Desconhecido; o centro de ajuda não foi devolvido pela pesquisa.
- **Gestão documental**: Confirmado "Arquivo digital ilimitado" [F2].
- **Gestão de acessos**: Confirmado "Utilizadores ilimitados" [F2]. Permissões por colaborador: Indicado em resultado de pesquisa, não confirmado na fonte aberta.
- **Integrações**: Indicado pelo fornecedor: SAF-T PT e e-fatura, submissão da declaração periódica do IVA [F1]. Existe página de API pública (toconline.pt/api) [F4], conteúdo não analisado.
- **Relatórios**: Indicado pelo fornecedor: extratos, balancetes, mapas de exploração [F1].
- **Preços**: Confirmado preçário em vigor desde 15 de maio de 2026, + IVA; GC+ 9 EUR/mês, 54 EUR/semestre, 108 EUR/ano por empresa ("valor indicativo") [F2]. O valor da GA+ não foi extraído do PDF; a página comparativa da Konta (fornecedor concorrente) indica "a partir de 14,58 EUR/mês ou 175 EUR/ano (5 empresas)" em 8 de novembro de 2026 [F19].
- **Pontos fortes**: ligação institucional à OCC; tudo na web; arquivo e utilizadores ilimitados; preço baixo.
- **Limitações**: Gestão de Gabinetes pouco documentada publicamente; não foi encontrado portal do cliente dedicado (o empresário "pede acesso ao seu contabilista" [F4]); não foi encontrado registo de honorários/avenças.
- **Qualidade visual**: não avaliada.

### 2. CentralGest

- **Existência**: Confirmado (centralgest.com). Fornecedor com sede na Mealhada; o documento comercial de 2020 indica "+5100 clientes" [F6].
- **Público-alvo**: empresas e gabinetes; a página comparativa da Konta refere que se destina "sobretudo a gabinetes de grande dimensão" [F19] (fonte de concorrente).
- **Mapa de obrigações / tarefas**: Indicado pelo fornecedor: módulo "Gestão de Tarefas e Obrigações" com gestão mensal por empresa, multiempresa por mês, responsáveis por tarefa, "estados com cores intuitivas", filtros por tipo de imposto, alertas automáticos próximos da data limite, multi gabinete, "Análise simples e global sobre o estado de cumprimento de obrigações"; anexação de documentos "em desenvolvimento" [F5].
- **Calendário, tempos, recorrência configurável**: Não encontrado na página do módulo [F5].
- **Gestão documental**: Indicado pelo fornecedor: Contabilidade Digital com OCR, arquivo digital, conferência com e-fatura; Client Connect para o empresário enviar documentos [F6].
- **Preços**: Confirmado apenas num documento de 07/07/2020: Contabilidade Digital 1 EUR/empresa/mês, com Client Connect 1,5 EUR/empresa/mês, + IVA [F6]. Preço do módulo de tarefas: Não encontrado. Os valores de 2020 podem estar desatualizados.
- **Vídeos oficiais**: tutorial de contabilidade ligado a partir da página do módulo [F38].
- **Pontos fortes**: módulo de obrigações integrado na contabilidade; multi gabinete.
- **Limitações**: desktop Windows na contabilidade (a CentralGest Cloud é a linha web); anexos ainda em desenvolvimento; sem preço público atual.

### 3. Cegid Primavera (ERP Evolution for Accountants) e Cegid Fiscal Automation

- **Existência**: Confirmado. A Cegid adquiriu o grupo Primavera [F7]; a página "Escritórios de Contabilidade" apresenta dois produtos [F7].
- **ERP Evolution for Accountants**: Indicado pelo fornecedor: contabilidade, tesouraria, salários, ativos e reporting fiscal, "Automatização das comunicações com as entidades oficiais" e "Gestão interna do escritório mais eficiente" [F7]. Detalhe da gestão interna: Não encontrado. Preço: a página Primavera devolveu 403; a página da Konta indica cloud desde 52, 96 ou 105 EUR/mês e instalado desde 480 ou 660 EUR/ano + IVA com 15 empresas [F19] (fonte de concorrente, por validar).
- **Cegid Fiscal Automation**: Indicado pelo fornecedor: recolha e envio automático de SAF-T, recolha de faturas e recibos, envio de DMR, DRI, Modelo 10 e Modelo 39, recolha automática de comprovativos AT e SS (IVA, IES, Relatório Único), "lista de confirmação das obrigações mensais", resumo personalizável enviado a cada cliente, alertas de dívidas AT e SS; multiutilizador com acesso apenas aos clientes atribuídos [F8]. Um artigo da Cegid de 4 de novembro de 2026 descreve um painel por cliente com estados "entregue, pendente, em atraso, prazo a expirar", sem o atribuir expressamente ao produto [F9].
- **Preço Fiscal Automation**: Confirmado: desde 150 EUR/ano com 15 empresas; 50 EUR/ano por cada 5 empresas extra; 30 dias grátis [F8].
- **Cegid Business**: comunicado de imprensa sobre 6 meses gratuitos para escritórios de contabilidade [F10]; a página do produto não foi lida (conteúdo indisponível na página aberta). Funcionalidades: Desconhecido.
- **Pontos fortes**: automação real de recolha e submissão junto da AT e SS; preço de entrada muito baixo.
- **Limitações**: sem tarefas internas, honorários, portal ou cofre descritos; produto de automação fiscal, não ERP de gabinete.

### 4. Cegid PHC

- **Existência**: Confirmado (marca PHC passou a Cegid) [F11][F12].
- **Público-alvo**: empresas em geral; módulo de Contabilidade com "definir acessos aos documentos dos clientes" e "monitores de mapas e declarações com relatórios detalhados" [F11].
- **Gestão de gabinete**: Não encontrado nas páginas atuais. Um documento comercial antigo (v23) refere um "Monitor de Obrigações Declarativas" para gabinetes, segundo o excerto da pesquisa; não foi aberto e a disponibilidade atual é Desconhecida.
- **Preços**: Não encontrado (formulário de contacto) [F11].
- **Avaliação**: ERP generalista; não é referência para o caso de uso.

### 5. Sage (Portugal): Sage for Accountants

- **Existência**: Confirmado (sage.com/pt-pt/contabilistas). As páginas devolveram 403 ao pedido automático; dados abaixo vêm dos excertos indexados.
- **Funcionalidades**: Indicado pelo fornecedor (excerto): modelo Expert com "gestão de obrigações", "gestão de gabinetes", cópia de configurações entre empresas, comunicação com a AT, desktop ou cloud [F15]. Existe um add-on "Gestão de Obrigações Sage" com "visão 360º do estado das obrigações" e envio, submissão e extração de declarações [F16].
- **Preços**: Indicado em excerto da página oficial de preços: Expert Essentials desde 38,98 EUR/mês + IVA (pack de 20 empresas); Expert Standard desde 64,97; Expert Premium desde 104,02; Pay per Use desde 3,90 EUR/mês + IVA (1 empresa) [F14]. Estado: Desconhecido até leitura direta da página.
- **Limitações**: detalhe do add-on não público; página bloqueada a leitura automática.

### 6. Eticadata (Cegid Eticadata)

- **Existência**: Confirmado; eticadata.com redireciona para cegid.com/ib/pt/produtos/eticadata [F13].
- **Funcionalidades para gabinetes**: a página atual só refere "faturação, contabilidade, impostos e reporting" e software modular [F13]. Gestão de gabinete: Não encontrado. Multiempresa para gabinetes: referido em resultado de pesquisa (página antiga), não confirmado.
- **Preços**: Não encontrado.
- **Avaliação**: ERP empresarial; não é referência para o caso de uso.

### 7. Konta

- **Existência**: Confirmado (konta.pt). O próprio site afirma que não é programa certificado pela AT e que não substitui o programa de contabilidade [F17].
- **Público-alvo**: gabinetes de contabilidade, do Solo (até 15 clientes) ao Escritório+ (até 200) [F17].
- **Funcionalidades**: Indicado pelo fornecedor: carteira de clientes com NIF, regime de IVA, periodicidade, procurações e contratos; calendário fiscal com estado por cliente (feito, em curso, pendente) e vigilância diária do calendário da AT; obrigações mensais geradas automaticamente por cliente; tarefas recorrentes com lembrete diário por email; documentos por cliente com email dedicado por cliente; equipa com permissões por secção e por cliente e modo só de consulta; integrações com Portal das Finanças, e-Fatura, SS Direta, SAF-T, Moloni, InvoiceXpress, Vendus, TOConline; credenciais AT encriptadas (AES-256); modos manual, semiautomático e automático por cliente, "nada é entregue na AT sem ordem" do contabilista [F17][F18].
- **Não encontrado**: honorários/avenças, portal do cliente dedicado (só envio de PDF por email e WhatsApp), registo de consultas de credenciais [F17][F18].
- **Preços**: Confirmado, + IVA: Solo 12,50 EUR/mês; Início 17; Essencial 26; Gabinete (100 clientes) 35; Escritório 53; Escritório+ (200) 62 EUR/mês; todas as funcionalidades em todos os planos; 1 mês grátis; demo pública sem registo [F17].
- **Pontos fortes**: transparência de preço; demo pública; modelo de automação com consentimento explícito.
- **Limitações**: sem honorários nem rentabilidade; produto recente (risco de continuidade: Hipótese).

### 8. ACCGES

- **Existência**: Confirmado (accges.pt). Operado por ELIELTON SANTANA UNIPESSOAL LDA, desenvolvido por Accountech, segundo o site [F20].
- **Público-alvo**: o gabinete, cada cliente e os colaboradores do cliente; web e apps Android, iOS, Windows, macOS [F20].
- **Funcionalidades**: Indicado pelo fornecedor: Mapa Fiscal Global (IVA, DMR, SS, retenções, SAF-T por cliente e mês, com prazos, estado e recolha das Finanças); Fecho do mês com "Uma linha por cliente, uma coluna por passo" e pedido ao cliente do que falta por email ou WhatsApp; calendário de obrigações com avisos; tarefas delegadas com prazos e lembretes; cofre do gabinete com partilha de abertura única e prazo; acessos dos clientes (Finanças, SS) cifrados com registo de quem revelou e quando; área do cliente com módulos ativados por cliente; rentabilidade por cliente com sugestão de avença; equipa com permissões ver/editar, 2FA por app autenticadora, registo de atividade; relatórios PDF e folha de cálculo; integrações por credenciais com âmbito e revogação; IA local com revisão humana [F20].
- **Não encontrado**: tarefas recorrentes explícitas; lista de estados por célula [F20].
- **Preços**: Indicado na página de planos: Silver 500 EUR por 24 meses; Gold 1 200 EUR/ano (ou 350 EUR/trimestre + IVA); Platinum 3 000 EUR/ano; Diamante 4 800 EUR/ano; IVA e limites de clientes ambíguos [F21].
- **Pontos fortes**: a cobertura anunciada é a mais próxima do âmbito M01 a M22 (mapa, fecho, cofre com registo de revelação, portal, rentabilidade).
- **Limitações**: fornecedor de pequena dimensão (sociedade unipessoal); planos parecem incluir serviços de contabilidade (Contabilidade Digital até um volume de negócios), o que sugere um modelo misto produto e serviço: Hipótese a validar; afirmações como "100 funcionalidades" não verificadas.

### 9. ContaCRM

- **Existência**: Confirmado (contacrm.pt), rodapé "Uppercut Media, Lda." [F22].
- **Funcionalidades**: Indicado pelo fornecedor: ficha de cliente com dados fiscais, documentos e histórico; "Calendário fiscal automático com alertas de IVA, IRS, IES, IRC, DMR"; registo de tempos por tarefa com custo/hora por colaborador; consumos e faturação com integração TOConline; credenciais de portais com acesso num clique, cifradas; registo de acessos; dashboards de rentabilidade; integrações TOConline, PHC, Sage, Google Calendar, Outlook, Portal AT, e-Fatura; Open Banking no Enterprise; referência a "portal autónomo" sem detalhe [F22].
- **Não encontrado**: estados de obrigação, vista em mapa, permissões granulares [F22].
- **Preços**: Confirmado: Free 0 EUR (1 utilizador, 5 clientes); Pro 49 EUR/mês (1 + 5 utilizadores, 50 clientes); Enterprise 99 EUR/mês (1 + 10 utilizadores, ilimitado, API REST); IVA não indicado [F23].
- **Pontos fortes**: orientado a CRM e rentabilidade; preço baixo.
- **Limitações**: pouca profundidade pública no mapa de obrigações.

### 10. Outras soluções portuguesas encontradas

- **Quantelis** (quantelis.pt) [F24]. Indicado pelo fornecedor: Central de Obrigações por cliente (contabilísticas, fiscais, salariais, fecho do ano, documentação) com estado e origem da prova; recolha em lote no Portal das Finanças, SS e Via CTT; verificação de DMR no último dia; portal do cliente "Desk Flow" (PT, EN, ES) com envio de documentos e visão de prazos e pagamentos; tarefas e tempos por cliente; revisão semanal de carteiras e carga da equipa; faturação de avenças e serviços extra com lembretes de avenças em atraso; credenciais cifradas, acessos registados, permissões por função, separação de dados entre gabinetes; agenda automática (Via CTT noturna, DMR a cada hora, relatório de segunda-feira). Preço: Não encontrado (demo por pedido).
- **CRMContab (Softwhere)** [F25][F26]. Indicado pelo fornecedor: calendário e painel de obrigações, plano anual por cliente, "criação automática de mapa", notificações email/SMS; rentabilidade de avenças e sugestão de avenças; tempos automáticos ou manuais; permissões, registo de alterações; autologin em portais (AT, SS, ViaCTT, RU, FCT, Certidão Permanente, IEFP). Produto existe pelo menos desde 2015 [F26]; aparenta ser desktop (download gratuito): Hipótese. Preço: Não encontrado.
- **ARTSOFT CC, módulo Automação para Empresas de Contabilidade** [F27]. Indicado pelo fornecedor: mapas fiscais mensais, trimestrais e anuais; calendário anual com estado de cada operação, dentro e fora do prazo; alertas email, SMS e internos multiempresa; integração AT e SS para entrega e obtenção de comprovativos e guias; gestão automática de credenciais do contabilista na AT (novidade 2025); possibilidade de ocultar ou acrescentar obrigações e criar tarefas próprias. Preço do módulo: Não encontrado (ARTSOFT CC desde 23 EUR/mês + IVA segundo [F19]).
- **Decimus / Robosoft**: referido em [F19] e [F28] como plataforma de robôs RPA com ligação à AT e SS; site oficial não consultado. Estado: Desconhecido.
- Nota: o artigo [F28] (Ideias e Negócios, 12 de junho de 2026) não tem divulgação de patrocínio e promove a Robosoft noutro artigo; usado só como pista.

### 11. Referências internacionais (inspiração de UX, não adequadas a PT sem adaptação)

- **Karbon** [F29][F30][F31][F32]. Confirmado: Team 59 USD/utilizador/mês (anual) ou 79 (mensal); Business 89 ou 99; Enterprise sob consulta; preços também em EUR [F29]. Indicado pelo fornecedor / ajuda técnica: Work Templates e Work Scheduler para trabalho recorrente; o trabalho recorrente copia do período anterior do cliente e não do modelo original; repetição indefinida, por número de ocorrências ou até data; pedidos ao cliente (client requests) com até 5 lembretes automáticos; "Automators" que mudam estado, data ou responsável quando tarefas terminam; quadro Kanban com vistas guardadas; biblioteca pública de mais de 350 modelos (inclui fecho mensal) [F30][F31][F32].
- **TaxDome** [F33][F34][F35][F36]. Indicado pela ajuda técnica: pipelines por etapas (modelo reutilizável) e jobs por cliente; recorrência diária a anual com calendário por cliente; o cliente não vê o pipeline, vê um estado "client-facing" no portal, atualizável em lote ou por automação [F33][F34]. Preço: a Accounting Today (4 de novembro de 2026) noticia a passagem de preço por utilizador para preço por cliente a partir de janeiro [F35]; valores novos: Desconhecido. Página de preços bloqueada (403).
- **Canopy** [F37]. Confirmado: Standard 74 USD, Plus 109, Premium 149 por utilizador/mês (faturação anual); Enterprise sob consulta. Indicado pelo fornecedor: portal com marca do gabinete, pedidos de documentos com lembretes automáticos, workflow com tarefas e subtarefas, Kanban, orçamentos de tempo, planeamento de capacidade (Plus), faturação recorrente e retainers.

## Melhores referências de UX por funcionalidade

Todas as referências abaixo são [Hipótese] de design com base em descrições oficiais, não em testes de utilização.

| Funcionalidade | Referência principal | O que aproveitar | Fonte |
|---|---|---|---|
| Mapa de obrigações (M05) | ACCGES "Fecho do mês" e "Mapa Fiscal Global" | Grelha cliente x passo por mês, com pedido direto ao cliente do que falta a partir da célula | [F20] |
| Mapa de obrigações (prova) | Quantelis "Central de Obrigações" | Cada estado acompanhado da origem da prova (comprovativo recolhido no portal) | [F24] |
| Calendário fiscal (M07) | Konta | Calendário da AT vigiado diariamente, estado por cliente (feito, em curso, pendente) no próprio dia | [F17][F18] |
| Portal do cliente (M14) | TaxDome | Separar o estado interno (pipeline) do estado visível ao cliente | [F34] |
| Portal do cliente (pedidos) | Karbon / Canopy | Pedidos de documentos com lembretes automáticos e escalada de estado após o último lembrete | [F32][F37] |
| Cofre de acessos (M04) | ACCGES | Credenciais cifradas com registo de quem revelou e quando; partilha de abertura única com prazo | [F20] |
| Automação com consentimento | Konta | Por cliente: manual, semiautomático ou automático; nada é submetido sem ordem | [F17] |
| Tarefas recorrentes (M08) | Karbon | Recorrência copia o último período do cliente (preserva ajustes); Automators por conclusão de tarefa | [F30][F31] |
| Carga da equipa (M08/M18) | Quantelis / Canopy | Revisão semanal de carteiras e carga; planeamento de capacidade | [F24][F37] |
| Rentabilidade e avenças (M10/M16) | ACCGES / CRMContab | Custo do tempo vs avença vs faturado, sugestão de avença | [F20][F25] |

## Oportunidades de diferenciação para a Razão Dinâmica

[Proposta] Pontos onde nenhuma fonte pública consultada mostra cobertura explícita:

1. **Estados granulares e fases separadas**: nenhum fornecedor publica a distinção entre preparação, submissão, aceitação e pagamento, nem os 10 estados do M05. Konta publica três estados; Cegid descreve quatro.
2. **Motor de obrigações versionado e validado**: nenhuma fonte descreve regras versionadas por vigência com aprovação de contabilista certificado (M06). ARTSOFT permite ocultar ou acrescentar obrigações [F27], sem versionamento descrito.
3. **Continuidade com o CRM atual**: conversão lead em cliente e onboarding dentro do mesmo sistema (M17), com a marca da Razão Dinâmica. Soluções compradas exigiriam integração ou duplicação de dados.
4. **Representação delegada antes de segredos**: o brief pede preferir a representação delegada oficial. As soluções PT anunciam cofres de credenciais; a Razão Dinâmica pode reduzir o risco guardando menos segredos.
5. **Prazo legal vs prazo interno**: não encontrado em nenhum fornecedor.
6. **Evidências e histórico por célula**: Quantelis refere origem da prova; nenhum descreve histórico completo de transições exportável.

## Construir vs comprar

[Facto verificado] Já existem soluções que anunciam mapa ou central de obrigações para gabinetes portugueses (ACCGES, Quantelis, Konta, CentralGest, ARTSOFT, CRMContab, Cegid Fiscal Automation). A automação de recolha e submissão junto da AT e SS, que é a parte tecnicamente mais arriscada (não há API pública confirmada para esses portais), está coberta por produtos com preço baixo.

Custo indicativo publicado (sem IVA salvo indicação; por validar com os fornecedores):

| Solução | Custo indicativo | Cobertura principal |
|---|---|---|
| Konta | 35 EUR/mês (até 100 clientes); 62 EUR/mês (até 200) | Calendário, obrigações, automação AT/SS, tarefas |
| Cegid Fiscal Automation | 150 EUR/ano (15 empresas) + 50 EUR/ano por 5 extra | Recolha e submissão AT/SS, comprovativos |
| ContaCRM | 49 a 99 EUR/mês | CRM, alertas fiscais, tempos, rentabilidade |
| ACCGES | 1 200 a 4 800 EUR/ano (IVA ambíguo) | Mapa, fecho, cofre, portal, rentabilidade |
| Sage Expert | desde 38,98 EUR/mês (20 empresas), add-on de obrigações sem preço público | Contabilidade + gestão de gabinete |
| TOConline GA+ | indicado por terceiro: 175 EUR/ano (5 empresas) | Contabilidade + Gestão de Gabinetes |
| Quantelis, CentralGest, ARTSOFT, CRMContab | sob consulta | Central de obrigações, tarefas |

Avaliação honesta:

- [Hipótese] Para um gabinete com até 200 clientes, comprar uma ferramenta de obrigações custa entre algumas centenas e alguns milhares de euros por ano. Construir e manter o M05 e o M06 com qualidade (incluindo atualizações legais anuais) custa claramente mais do que isso em horas de desenvolvimento e validação.
- [Hipótese] O valor de construir está na integração (CRM, ficha 360, honorários, rentabilidade, marca) e nas regras próprias do gabinete, não na recolha automática nos portais do Estado.
- [Proposta] Recomendação: **comprar ou testar primeiro, construir de forma seletiva**.
  1. Testar com dados sintéticos as demos públicas da Konta e da ACCGES e pedir demo à Quantelis, usando como guião os três processos Excel (acessos, controlo de clientes, mapa mensal).
  2. Se uma solução cobrir pelo menos o mapa mensal e o cofre com os requisitos de segurança do M04, adotar e integrar via exportação/API em vez de construir o M05.
  3. Construir no ERP próprio o que nenhuma cobrir: ficha 360 ligada ao CRM, motor de obrigações versionado (se necessário), rentabilidade, honorários, relatórios de gestão.
  4. Para automação AT/SS, avaliar compra (Cegid Fiscal Automation ou Konta) em vez de robôs próprios (classificação M21: Dependente de fornecedor).
- Riscos de comprar: fornecedores pequenos ou recentes (ACCGES, Konta, ContaCRM) com risco de continuidade; dados de clientes e credenciais num terceiro (exige contrato de subcontratação RGPD e avaliação de segurança); dependência de formatos de exportação.

## Referências visuais

Apenas ligações oficiais públicas. Nenhuma imagem foi descarregada.

- Konta, demonstração pública só de consulta com dados fictícios: https://konta.pt/login?demo=1 [F40]
- ACCGES, demonstração com dados de exemplo: https://accges.pt/demo [F41]
- ACCGES, páginas de funcionalidade "Fecho do mês" e "Mapa Fiscal Global": https://accges.pt/funcionalidades/fiscal-e-conformidade/fecho-do-mes e https://accges.pt/funcionalidades/fiscal-e-conformidade/mapa-fiscal-global [F20]
- CentralGest, vídeo tutorial de contabilidade (ligado na página do módulo de tarefas): https://www.centralgest.com/videos/tutorial/?id=28 [F38]
- Cegid Primavera, pedido de webdemo: https://www.cegid.com/ib/pt/lp/finance-erp-cegid-primavera-webdemo-erp-cegid-primavera/ [F39]
- Cegid Fiscal Automation, teste de 30 dias a partir de [F8]
- Quantelis, pedido de demo em https://www.quantelis.pt [F24]
- Karbon, biblioteca pública de modelos de workflow (inclui fecho mensal), referida em [F30]
- TaxDome, artigos de ajuda com capturas de pipelines e recorrências: [F33][F34]

## Decisões pendentes para o Luiz

1. Autorizar sessões de demo (Konta, ACCGES, Quantelis) com dados sintéticos para avaliar qualidade visual e cobertura real. Sem isso, a coluna "qualidade visual" fica por avaliar.
2. Decidir se a Razão Dinâmica aceita guardar credenciais e dados de clientes num fornecedor externo (impacto RGPD e M04).
3. As fontes deste documento devem ser copiadas para `01_DISCOVERY/SOURCES.md` (secção A04). Este agente recebeu instrução para não editar outros ficheiros, por isso essa cópia fica pendente.
4. Confirmar se as listas de nomes do pedido (Konta, ACCGES, ContaCRM) correspondem aos produtos encontrados (konta.pt, accges.pt, contacrm.pt).

## Fontes

Consulta em 2026-12-09. "Excerto" significa que a página bloqueou a leitura automática e se usou o texto indexado pelo motor de pesquisa.

- [F1] OCC, página TOConline: https://www.occ.pt/tocoline_landing_page/toconline-lp.html
- [F2] TOConline, Preçário em vigor a 15 de maio de 2026 (PDF): https://www.occ.pt/sites/default/files/public/2026-05/TOConline-Precario.pdf
- [F3] OCC, "Novos módulos do TOConline: arquivo digital e gestão de gabinetes", 2 de março de 2020: https://occ.pt/en/node/12107
- [F4] TOConline, página inicial: https://toconline.pt
- [F5] CentralGest, Gestão de Tarefas e Obrigações: https://www.centralgest.com/software/contabilidade/gestao-tarefas-e-obrigacoes
- [F6] CentralGest, Proposta Software Contabilidade Digital e Client Connect, 07/07/2020 (PDF): https://www.centralgest.com/documentos/CentralGest_Proposta_Software_Contabilidade_Digital_&_Client_Connect.pdf
- [F7] Cegid, Escritórios de Contabilidade: https://www.cegid.com/ib/pt/solucoes/software-contabilidade/
- [F8] Cegid Fiscal Automation: https://www.cegid.com/ib/pt/produtos/software-gestao-obrigacoes-fiscais-fiscal-automation/
- [F9] Cegid, blog "Obrigações fiscais: como simplificar a gestão", 4 de novembro de 2026: https://www.cegid.com/ib/pt/blog/obrigacoes-fiscais-como-simplificar-gestao/
- [F10] Cegid, comunicado "seis meses gratuitos Cegid Business" (só resultado de pesquisa): https://www.cegid.com/ib/pt/imprensa/seis-meses-gratuitos-cegid-business-digitalizacao-escritorios-contabilidade/
- [F11] Cegid PHC, módulo Contabilidade: https://www.cegid.com/ib/pt/produtos/cegid-phc-software-gestao/modulo-contabilidade/
- [F12] Cegid PHC GO (só resultado de pesquisa): https://www.cegid.com/ib/pt/produtos/cegid-phc-software-gestao/cegid-phc-go/
- [F13] Cegid Eticadata: https://www.cegid.com/ib/pt/produtos/eticadata/
- [F14] Sage for Accountants, Preço (excerto): https://www.sage.com/pt-pt/contabilistas/sage-for-accountants/preco/
- [F15] Sage for Accountants Expert (excerto): https://www.sage.com/pt-pt/contabilistas/sage-for-accountants/sage-for-accountants-expert/
- [F16] Sage Community Hub, "Gestão de Obrigações Sage: Mais tempo, menos stress!": https://communityhub.sage.com/pt/sage-accountants-solution/f/novidades/259884/gestao-de-obrigacoes-sage-mais-tempo-menos-stress
- [F17] Konta, página inicial e preços: https://konta.pt/
- [F18] Konta, Funcionalidades: https://konta.pt/funcionalidades
- [F19] Konta, "Melhor software para gabinetes de contabilidade em 2026" (página de fornecedor concorrente, dados de 8 e 9 de novembro de 2026): https://konta.pt/melhor-software-gabinetes-contabilidade
- [F20] ACCGES, página inicial e ligações de funcionalidades: https://accges.pt
- [F21] ACCGES, Planos: https://accges.pt/planos
- [F22] ContaCRM, página inicial: https://contacrm.pt
- [F23] ContaCRM, Preços: https://contacrm.pt/precos
- [F24] Quantelis, página inicial: https://www.quantelis.pt
- [F25] Softwhere, CRMContab Gestão de Gabinetes: https://www.softwhere.com.pt/software-gestao-gabinetes.html
- [F26] Pplware, "CRMContab: Gestão de Gabinetes para contabilistas", 11 de junho de 2015: https://pplware.sapo.pt/?p=312619
- [F27] ARTSOFT, Automação para Empresas de Contabilidade: https://www.artsoft.pt/modulo/automacao-empresas-contabilidade/
- [F28] Ideias e Negócios, "Os Melhores Softwares de Gestão de Obrigações Fiscais em Portugal (2026)", 12 de junho de 2026 (terceiro, sem divulgação de patrocínio): https://ideiasenegocios.pt/os-melhores-softwares-de-gestao-de-obrigacoes-fiscais-em-portugal-2026-guia-completo/
- [F29] Karbon, Pricing: https://karbonhq.com/pricing/
- [F30] Karbon, Workflow automation (resultado de pesquisa): https://karbonhq.com/solution/workflow-automation/
- [F31] Karbon Help, "Create work for your clients in bulk": https://help.karbonhq.com/en/s/articles/8238754-self-service-create-work-in-bulk-for-your-clients
- [F32] Karbon Help, "How do I keep track of Client Requests?": https://help.karbonhq.com/en/s/articles/4837165-can-i-be-notified-if-a-client-isn-t-responding-to-client-request
- [F33] TaxDome Help, "Add job recurrences" (resultado de pesquisa): https://help.taxdome.com/article/290-adding-recurring-jobs
- [F34] TaxDome Help, "Pipelines explained" (resultado de pesquisa): https://help.taxdome.com/article/1826-pipelines-overview
- [F35] Accounting Today, "TaxDome switches from per-seat to per-client pricing", 4 de novembro de 2026: https://www.accountingtoday.com/news/taxdome-switches-from-per-seat-to-per-client-pricing
- [F36] TaxDome Help, pricing plans US/CA (excerto): https://help.taxdome.com/article/1800-taxdome-pricing-plans-us-ca
- [F37] Canopy, Pricing: https://www.getcanopy.com/pricing
- [F38] CentralGest, vídeo tutorial: https://www.centralgest.com/videos/tutorial/?id=28
- [F39] Cegid Primavera, webdemo (resultado de pesquisa): https://www.cegid.com/ib/pt/lp/finance-erp-cegid-primavera-webdemo-erp-cegid-primavera/
- [F40] Konta, demo: https://konta.pt/login?demo=1
- [F41] ACCGES, demo: https://accges.pt/demo
