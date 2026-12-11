Estado: Por validar

# Estratégia de integrações (M21) do Razão Dinâmica ERP (RD-01, agente A06)

Autor: A06 Enterprise Software Architect. Data de consulta das fontes: 2026-12-09.

## 1. Regras

1. Não se assume nenhuma API pública sem fonte oficial. Quando a fonte é um resultado de pesquisa e não a página lida, isso está indicado.
2. Classificações usadas:
   - **Confirmada**: já em uso ou documentada oficialmente e acessível ao gabinete sem dependências por resolver.
   - **Tecnicamente possível por validar**: existe documentação técnica, mas falta confirmar acesso, custo, cobertura ou adequação.
   - **Dependente de autorização**: exige credenciação, adesão, consentimento do titular ou permissão de administrador.
   - **Dependente de fornecedor**: depende de qual software o gabinete usa e do que esse fornecedor disponibiliza.
   - **Indisponível**: não foi identificada via oficial para o fim pretendido.
   - **Fora do âmbito inicial**: possível, mas não entra nas fases F0 a F3 (ver `ARCHITECTURE_PROPOSAL.md`).
   Uma integração pode ter mais de uma classificação.
3. [Proposta] Toda a integração passa por um adaptador na camada HTTP (`packages/http`), regista cada execução em `execucoes_integracao` e nunca bloqueia o fluxo manual: o mapa mensal funciona sem integrações, com evidências anexadas à mão.
4. [Proposta] Credenciais de integração são segredos de máquina (ADR-004), nunca credenciais pessoais de colaboradores ou de clientes.

## 2. Mapa de integrações

| # | Integração | Finalidade no ERP | Classificação | Fonte |
|---|---|---|---|---|
| 1 | Email transacional Brevo | Notificações, convites, lembretes | **Confirmada** (em uso no CRM) | `crm/api/utilizadores.js` [Facto verificado]; S25 |
| 2 | Caixa de correio do gabinete (Microsoft Graph ou Gmail API) | Associar emails a clientes | Tecnicamente possível por validar; Dependente de autorização; Fora do âmbito inicial | Não pesquisado em detalhe; depende de decisão pendente 1 |
| 3 | Calendário: exportação ICS gerada pelo ERP | Prazos internos no calendário pessoal | Tecnicamente possível por validar; Fora do âmbito inicial | [Proposta] formato aberto, sem dependência externa |
| 4 | Calendário Microsoft 365 (Graph) | Criar e sincronizar eventos | Tecnicamente possível por validar; Dependente de autorização | I01 |
| 5 | Google Calendar API | Criar e sincronizar eventos | Tecnicamente possível por validar; Dependente de autorização | I02 |
| 6 | Supabase Storage | Documentos e evidências | **Confirmada** (componente da plataforma) | S01, S02 |
| 7 | Cloudflare R2 jurisdição `eu` | Cópia independente de documentos e dumps | **Confirmada** (documentação oficial) | S13, S14 |
| 8 | SharePoint, OneDrive ou Google Drive do gabinete | Ligação a pastas existentes | Tecnicamente possível por validar; Dependente de autorização; Fora do âmbito inicial | Não pesquisado |
| 9 | **TOConline** (requisito do responsável, 2026-12-09) | Sincronizar clientes e, se aprovado, documentos e honorários | Tecnicamente possível por validar; Dependente de autorização (credenciais API do titular da empresa) | I03, I19, I20 (via resultado de pesquisa); ver 3.4 |
| 10 | **Primavera** (requisito do responsável, 2026-12-09): ERP V10 (Web API REST) e linhas Cegid cloud | Sincronizar clientes e, se aprovado, contabilidade e documentos | Tecnicamente possível por validar; Dependente de fornecedor (versão e licenças do gabinete); ERP Evolution for Accountants: sem documentação de API encontrada | I21, I22, I23 (via resultado de pesquisa); ver 3.4 |
| 10b | Outro software contabilístico (PHC, Sage, Eticadata) | Idem | Dependente de fornecedor; Fora do âmbito inicial | Não pesquisado |
| 11 | Importação de ficheiro SAF-T (PT) de contabilidade | Indicadores por cliente sem API | Tecnicamente possível por validar; Fora do âmbito inicial | I04, I05 (via resultado de pesquisa) |
| 12 | Faturação certificada: Moloni | Referência de faturas de honorários e estado de pagamento (M11) | Dependente de fornecedor; Tecnicamente possível por validar | I06 |
| 13 | Faturação certificada: InvoiceXpress | Idem | Dependente de fornecedor; Tecnicamente possível por validar | I07 (via resultado de pesquisa) |
| 14 | Faturação certificada: TOConline | Idem | Dependente de fornecedor; Tecnicamente possível por validar | I03 |
| 15 | AT: webservice e-Fatura (comunicação e consulta de documentos de faturação) | Não aplicável ao ERP: destina-se a quem emite faturas | Fora do âmbito inicial; Dependente de autorização | I08, I09 |
| 16 | AT: submissão de declarações por webservice (ex.: Modelo 22) | Submeter a partir do ERP | Fora do âmbito inicial (função do software contabilístico); Dependente de autorização | I10 (via resultado de pesquisa) |
| 17 | AT: consulta automática do estado de obrigações ou situação fiscal dos clientes | Atualizar o mapa mensal sem intervenção | **Indisponível** (não identificada via oficial) | Pesquisa sem resultado; não assumir |
| 18 | AT: acesso do contabilista certificado em representação do cliente | Evitar guardar senhas dos clientes (M04) | Dependente de autorização; Por validar com contabilista certificado | Não pesquisado; não inventar o procedimento |
| 19 | Segurança Social: Plataforma de Serviços (PSi), webservices de Declarações de Remunerações | Submissão ou consulta a partir do ERP | Dependente de autorização; Fora do âmbito inicial | I11, I12 (via resultado de pesquisa) |
| 20 | Segurança Social Direta: consulta automática de situação contributiva | Atualizar o mapa mensal | **Indisponível** (não identificada via oficial) | Pesquisa sem resultado; não assumir |
| 21 | Bancos via PSD2 (prestador de serviço de informação sobre contas) | Movimentos para reconciliação (M09) e cobranças (M11) | Dependente de fornecedor; Dependente de autorização (consentimento do titular); Fora do âmbito inicial | I13 |
| 22 | Agregador Enable Banking | Idem | Dependente de fornecedor; preço por proposta; cobertura de bancos portugueses atual por confirmar | I14 |
| 23 | Agregador Tink | Idem | Dependente de fornecedor; cobertura e preço por confirmar | I15 (via resultado de pesquisa, data por confirmar) |
| 24 | Agregador GoCardless Bank Account Data | Idem | Dependente de fornecedor; produto legado descontinuado em 2023-12-18; disponibilidade do produto atual para novos clientes por confirmar | I16, I17 |
| 25 | Importação de extratos bancários em ficheiro | Alternativa sem PSD2 | Tecnicamente possível por validar; formatos por banco por confirmar | Não pesquisado |
| 26 | Site institucional para leads do CRM | Entrada de leads | Por validar: a raiz tem `api/meta-conversions.js`; o fluxo de criação de leads não foi analisado | [Facto verificado] ficheiro existe |
| 27 | WhatsApp (o CRM tem chat simulado) | Comunicação com leads e clientes | Fora do âmbito inicial; não avaliado | Não pesquisado |

## 3. Notas por grupo

### 3.1 Serviços oficiais (AT e Segurança Social)

- [Facto verificado, fonte I08] A AT publica, para produtores de software e integradores, a especificação do webservice de comunicação de documentos de faturação e um WSDL de consulta de documentos.
- [Fonte I09, via pesquisa] O uso do webservice requer um subutilizador no Portal das Finanças com o perfil "WFA" associado ao NIF do emitente.
- [Fonte I10, via pesquisa] A AT publica especificação de webservice para declarações Modelo 22 de IRC.
- [Fonte I05, via pesquisa] A submissão do SAF-T (PT) de contabilidade é feita por contabilista certificado após identificação no Portal das Finanças (Portaria n.º 31/2019).
- [Fonte I11 e I12, via pesquisa] A Segurança Social publica especificação técnica de webservices para Declarações de Remunerações na Plataforma de Serviços; um documento de síntese de 2026-02 indica que um endpoint atual será descontinuado em breve.
- [Hipótese, fonte secundária I18] Um fornecedor de software refere a eliminação da entrega mensal da DR após adesão ao novo modelo ou a partir de 2027-01-01. Se confirmado em fonte oficial, o catálogo de obrigações do M06 muda; é exatamente o caso que justifica regras versionadas com vigência e validação por contabilista certificado.
- Conclusão: o ERP regista estado, datas e evidências (comprovativos anexados) das obrigações; a submissão continua no software contabilístico ou nos portais oficiais. Nenhuma automatização com credenciais de clientes em portais oficiais (scraping) é proposta.

### 3.2 Software contabilístico e faturação

- O software usado pelo gabinete é desconhecido (decisão pendente 2). Só depois de o identificar faz sentido avaliar a API concreta, termos de uso, custo e limites.
- O M11 não emite faturas fiscais: guarda referência ao documento emitido no software certificado (tipo, série, número, data, valor, estado de pagamento) por introdução manual na fase inicial.

### 3.4 TOConline e Primavera (requisito do responsável, 2026-12-09)

[Decisão aprovada] O responsável indicou em 2026-12-09 que o ERP precisa de integrar com Primavera e com TOConline. A versão exata, o âmbito e o sentido dos dados ainda não estão definidos (decisões 7 a 9 abaixo).

**TOConline** [Facto verificado via resultado de pesquisa, páginas não lidas por inteiro]
- Existe API comercial documentada em OpenAPI, com autenticação OAuth (guias «simplificada» e «detalhada») e rotas REST para clientes (GET, POST, PATCH, DELETE), morada e email [I03, I19, I20]. O mapa completo de recursos (documentos, séries, pagamentos) não foi lido: [Hipótese] a cobertura de faturação existe, a confirmar no OpenAPI.
- Uma fonte de terceiros indica que as credenciais da API (identificador, segredo, endereços de acesso e de autenticação) são obtidas pelo titular da empresa nas definições da empresa [I24]. [Hipótese] cada empresa-cliente do gabinete tem credenciais próprias e o acesso depende do titular ou do contabilista com permissão.
- O TOConline só está disponível a contabilistas certificados (fonte F4 do benchmark), o que alinha com um gabinete.

**Primavera** [Facto verificado via resultado de pesquisa]
- ERP V10: Web API REST que cobre vendas, compras, stock, contabilidade, recursos humanos e tesouraria; corre na infraestrutura do cliente e pode ficar em servidor separado do ERP; OAuth 2.0 com pedido a `/token` (utilizador, palavra-passe, código da empresa, instância, linha de produto) e token Bearer com validade por omissão de 20 minutos; pode bloquear pedidos simultâneos com o mesmo token e sessão; há Swagger por instalação [I21, I22].
- Linhas cloud da Cegid: API REST com limites de pedidos (throttling); a documentação recomenda não guardar dados extraídos em aplicações próprias e a Cegid pode negar acesso a aplicações que abusem [I23].
- ERP Evolution for Accountants e Cegid Fiscal Automation (o produto para gabinetes, ver benchmark): [Hipótese] não foi encontrada documentação pública de API. Pode ser só via ficheiros ou contacto comercial.
- A Web API do V10 exige que o gabinete exponha um servidor acessível ao ERP na nuvem (VPN, túnel ou conector local): é um risco de segurança e operação a avaliar no modelo de ameaças.

**Desenho proposto** [Proposta]
1. Fase 1, só leitura: sincronização de clientes (NIF, denominação, morada, email) do software contabilístico para o M02, com tabela de correspondência de identificadores. Nunca sobrescreve campos editados no ERP sem aprovação (conflito mostrado ao utilizador).
2. Fase 2, a validar com o contabilista certificado: ler estado de documentos e saldos de honorários para o M11. Escrever no software certificado só com decisão expressa, porque o ERP não emite faturas.
3. Adaptador por fornecedor atrás da mesma interface (secção 4); credenciais como segredos de máquina por empresa (ADR-004), nunca no cliente, com rotação e registo de uso.
4. Para o Primavera V10: conector local no servidor do gabinete que faz pedidos de saída para o ERP na nuvem (sem abrir portas de entrada), em vez de expor a Web API à Internet.
5. Plano B comum aos dois: importação de ficheiros (SAF-T e exportações Excel) quando a API não estiver disponível ou for recusada pelo titular.
6. Modo degradado: o mapa mensal e as restantes funções continuam sem integração.

### 3.3 Bancos

- [Fonte I13, via pesquisa] Prestadores de serviço de informação sobre contas acedem, com autorização do cliente, a contas em bancos diferentes e mostram a informação agregada.
- Para o ERP, isto exigiria consentimento de cada cliente titular, contrato com um agregador licenciado e tratamento de dados financeiros de terceiros. Fora do âmbito inicial; reavaliar depois do M09.

## 4. Padrão técnico dos adaptadores

[Proposta]
- Interface por integração com operações idempotentes e chave de idempotência por pedido.
- Disparo por Supabase Queues ou Cron (ADR-005); repetição com recuo exponencial; após N falhas, estado "Bloqueada" e notificação ao responsável.
- Registo de cada execução (início, fim, resultado, erro resumido sem dados pessoais).
- Webhooks recebidos validados por assinatura antes de qualquer escrita.
- Mapeamento de identificadores externos numa tabela de correspondência, nunca em colunas soltas das tabelas de domínio.

## 5. Decisões pendentes para o Luiz

1. O gabinete usa Microsoft 365 ou Google Workspace (email, calendário, armazenamento)?
2. Que software contabilístico e que software de faturação certificado usa o gabinete?
3. Confirmar com o contabilista certificado o procedimento oficial de acesso em representação dos clientes na AT e na Segurança Social, para reduzir o que o M04 tem de guardar.
4. Confirmar em fonte oficial as alterações ao ciclo contributivo da Segurança Social referidas na secção 3.1.
5. Aprovar que integrações bancárias ficam fora do âmbito inicial.
6. Como entram hoje os leads do site no CRM?
7. Primavera: que produto e versão o gabinete usa (ERP V10 no próprio servidor, linha cloud da Cegid ou ERP Evolution for Accountants) e quem administra o servidor? A escolha define se há API utilizável.
8. TOConline: o gabinete tem conta de contabilista certificado e acesso de titular para obter as credenciais da API de cada empresa-cliente? Quantas empresas estão no TOConline e quantas no Primavera?
9. Âmbito e sentido da integração: só leitura de clientes (fase 1) ou também leitura de documentos e honorários e escrita no software certificado (fase 2)?

## 6. Fontes (consultadas em 2026-12-09)

Fontes S01 a S30 em `TECHNOLOGY_COMPARISON.md`, secção 19. Por instrução da tarefa, este agente não editou `01_DISCOVERY/SOURCES.md`; estas fontes devem ser copiadas para a secção A06 desse ficheiro.

| Id | URL | Nota |
|---|---|---|
| I01 | https://learn.microsoft.com/en-us/graph/outlook-calendar-concept-overview | Página lida |
| I02 | https://developers.google.com/workspace/calendar/api/guides/overview | Página lida |
| I03 | https://api-docs.toconline.pt/ | Via resultado de pesquisa |
| I04 | https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/questoes_frequentes/pages/faqs-00082.aspx | Via resultado de pesquisa (SAF-T questões técnicas) |
| I05 | https://diariodarepublica.pt/dr/detalhe/portaria/31-2019-118406929 | Via resultado de pesquisa |
| I06 | https://www.moloni.pt/dev/ | Página lida |
| I07 | https://docs.invoicexpress.com/ | Via resultado de pesquisa |
| I08 | https://info.portaldasfinancas.gov.pt/pt/apoio_ao_contribuinte/Outras_entidades/Suporte_tecnologico/Webservice/e_Fatura | Página lida |
| I09 | https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/questoes_frequentes/Pages/faqs-00996.aspx | Via resultado de pesquisa |
| I10 | https://info.portaldasfinancas.gov.pt/pt/apoio_ao_contribuinte/Outras_entidades/Suporte_tecnologico/Webservice/IRC/Documents/Comunicacao_Declaracoes_Modelo_22_IRC_a_AT.pdf | Via resultado de pesquisa |
| I11 | https://www.plataformaservicos.seg-social.pt/psi/assets/docs/servicos-declaracoes-de-remuneracoes/PSi_especifi_tec_Declaracoes%20de%20remuneracoes.pdf | Via resultado de pesquisa |
| I12 | https://www.plataformaservicos.seg-social.pt/psi/assets/docs/documento_sintese_2026_02.pdf | Via resultado de pesquisa |
| I13 | https://www.santander.pt/psd2 | Via resultado de pesquisa |
| I14 | https://enablebanking.com/docs/faq | Via resultado de pesquisa |
| I15 | https://www.tink.com/blog/product/platform-live-portugal/ | Via resultado de pesquisa |
| I16 | https://gocardless.com/bank-account-data/announcement | Página lida |
| I17 | https://developer.gocardless.com/bank-account-data/overview | Via resultado de pesquisa |
| I18 | https://www.cegid.com/ib/pt/simplificacao-ciclo-contributivo/ | Fonte secundária de fornecedor, via resultado de pesquisa |
| I19 | https://api-docs.toconline.pt/autenticacao-simplificada | Via resultado de pesquisa |
| I20 | https://api-docs.toconline.pt/apis/empresa/clientes-morada-e-email | Via resultado de pesquisa |
| I21 | https://developers.ila.cegid.com/en/v10/resources/web-api-en/article/web-api-concepts-and-architecture/ | Via resultado de pesquisa |
| I22 | https://developers.ila.cegid.com/en/v10/resources/web-api-en/article/web-api-features/ | Via resultado de pesquisa |
| I23 | https://developers.ila.cegid.com/en/cloud/jasmin/development/guides/article/best-integration-practices/ | Via resultado de pesquisa |
| I24 | https://ilinkdocs.github.io/en/docs/guides/toconline | Fonte de terceiros, via resultado de pesquisa |
