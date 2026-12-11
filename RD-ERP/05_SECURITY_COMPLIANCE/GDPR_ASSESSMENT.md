Estado: Por validar

# RD-01 Avaliação RGPD preliminar do Razão Dinâmica ERP

Agente: A08 Security & Privacy Engineer. Data: 2026-12-09.

Aviso: este documento é uma análise técnica preliminar. Toda a afirmação jurídica (papéis RGPD, bases legais, prazos, obrigações de notificação, necessidade de AIPD e de encarregado de proteção de dados) depende de validação por jurista especializado em proteção de dados e, no que toca à deontologia, por contabilista certificado. Fontes externas no fim (IDs `F-xx`, consulta 2026-12-09), a copiar para `01_DISCOVERY/SOURCES.md` pelo coordenador.

## 1. Papéis: responsável pelo tratamento e subcontratante

[Facto verificado] O RGPD define o subcontratante como quem trata dados por conta do responsável, e exige um contrato com o conteúdo do art. 28.º, n.º 3 [F-01]. [Facto verificado] As diretrizes 07/2020 do CEPD explicam que um subcontratante que determina as suas próprias finalidades e meios passa a ser responsável por esse tratamento [F-02]. [Facto verificado, fonte secundária] Fontes da área descrevem o contabilista como, em regra, subcontratante dos clientes para os dados que trata por conta deles (ex.: trabalhadores do cliente), e responsável pelos dados próprios do gabinete [F-03].

[Proposta, por validar com jurista] Qualificação por tratamento:

| Dados | Papel provável do gabinete | Justificação |
|---|---|---|
| Dados de terceiros nos documentos de clientes empresa (trabalhadores, fornecedores e clientes pessoas singulares do cliente) | Subcontratante | Tratamento por conta e segundo instruções do cliente |
| Dados do próprio cliente pessoa singular (IRS, ENI) e dos sócios, gerentes e representantes de clientes empresa | Responsável | Prestação de serviços ao titular ou contacto com representantes; finalidades do gabinete |
| Dados tratados para cumprir deveres próprios do gabinete ou do CC (Estatuto, deveres fiscais do CC, eventuais deveres de prevenção de branqueamento) | Responsável | [Hipótese] Obrigações legais próprias; a aplicação da lei de prevenção do branqueamento a contabilistas não foi verificada nesta fase |
| Colaboradores do gabinete (contas, horas M15, rentabilidade M16, auditoria) | Responsável | Relação laboral |
| Leads e contactos comerciais (M17, CRM atual) | Responsável | Prospeção e pré-contratação |
| Utilizadores do portal (M14) | Responsável pela gestão de contas e segurança; subcontratante para os documentos do cliente | Misto |
| Registos de segurança e auditoria (M20) | Responsável | Segurança e prova |

Consequências práticas: um contrato de subcontratação (art. 28.º) com cada cliente empresa, anexo ao contrato de prestação de serviços; registo de atividades em duas partes (como responsável e como subcontratante, art. 30.º, n.os 1 e 2) [F-01].

[Facto verificado] Além do RGPD, o CC e os seus colaboradores estão sujeitos a sigilo profissional sem limite temporal (Código Deontológico, art. 10.º; Estatuto, art. 72.º, n.º 1, al. d)) [F-04]. Este dever cobre também os compromissos de confidencialidade exigidos pelo art. 28.º, n.º 3, al. b), do RGPD para as pessoas autorizadas, mas recomenda-se cláusula específica nos contratos de trabalho [Proposta].

## 2. Categorias de titulares e de dados

| Titulares | Categorias de dados | Dados de categoria especial ou sensíveis [Hipótese] |
|---|---|---|
| Clientes pessoas singulares, sócios, gerentes | Identificação, NIF, NISS, contactos, morada fiscal, dados fiscais e financeiros, IBAN, situação contributiva | Dados financeiros e fiscais são de natureza altamente pessoal (critério WP248, ver secção 5) |
| Trabalhadores dos clientes | Identificação, NIF, NISS, remunerações, faltas, IBAN, agregado familiar | Possíveis dados de saúde (baixas, incapacidade) e de filiação sindical (quotas) em recibos e mapas: art. 9.º do RGPD |
| Dependentes (IRS) | Identificação, NIF, idade | Menores |
| Fornecedores e clientes dos clientes (pessoas singulares) | Nome, NIF, valores faturados | |
| Utilizadores do portal | Email, nome, registos de acesso, fatores MFA | |
| Colaboradores do gabinete | Identificação, conta, horas, produtividade, registos de auditoria | Monitorização no trabalho |
| Leads | Nome, email, telefone, empresa, mensagens | |
| Credenciais de portais (M04) | Segredos de acesso | Não são categoria especial, mas permitem acesso a todos os dados acima |

Princípio de minimização [Proposta]: o ERP guarda metadados e estados; os documentos completos ficam em M12 com acesso restrito; NISS e IBAN mascarados por defeito; dados de categoria especial não são extraídos para campos estruturados.

## 3. Bases legais (art. 6.º e art. 9.º) [Proposta, por validar]

| Tratamento | Base provável |
|---|---|
| Prestação de serviços contabilísticos e fiscais ao cliente | Art. 6.º, n.º 1, al. b) (contrato) e al. c) (obrigações legais do CC e fiscais) |
| Tratamento por conta do cliente (subcontratante) | Base do cliente enquanto responsável; o gabinete atua por instruções documentadas |
| Dados de categoria especial em processamento salarial | [Hipótese] Art. 9.º, n.º 2, al. b) (direito do trabalho e segurança social), invocada pelo cliente empregador |
| Conservação de documentação contabilística e fiscal | Art. 6.º, n.º 1, al. c) |
| Registos de segurança e auditoria | Art. 6.º, n.º 1, al. f) (interesse legítimo em segurança) e art. 32.º |
| Gestão de colaboradores, horas e rentabilidade | Art. 6.º, n.º 1, al. b) e c); para indicadores de produtividade individual, avaliação cuidadosa de interesse legítimo e da legislação laboral (Lei n.º 58/2019 tem regras sobre relações laborais [F-05]; artigo concreto por validar) |
| Leads e marketing | Pré-contratual (al. b)) para pedidos de contacto; consentimento para comunicações de marketing |
| Guardar credenciais de clientes (M04) | Contrato e autorização escrita do cliente; ver `CREDENTIAL_VAULT_DESIGN.md` |

## 4. Registo de atividades de tratamento (RAT) preliminar

| ID | Atividade | Papel | Finalidade | Titulares | Módulos | Destinatários e subcontratantes | Prazo [Proposta] | Medidas |
|---|---|---|---|---|---|---|---|---|
| T01 | Gestão de clientes e contratos | Responsável | Prestação de serviços, faturação de honorários | Clientes, representantes | M02, M03, M10, M11 | Alojamento, email | Duração do contrato mais 10 anos (documentos com relevância fiscal) | RLS, carteira, MFA |
| T02 | Contabilidade e obrigações fiscais por conta do cliente | Subcontratante | Cumprimento de obrigações do cliente | Terceiros nos documentos | M05, M06, M07, M09, M12 | AT, alojamento | Definido pelo cliente e pela lei; ver secção 6 | RLS, auditoria, versões |
| T03 | Processamento salarial por conta do cliente (se o serviço existir) | Subcontratante | Obrigações laborais e contributivas do cliente | Trabalhadores do cliente | M12, M05 | SS, AT, alojamento | Por validar | Acesso restrito, categoria especial |
| T04 | Gestão de acessos a portais | Responsável (segurança) e subcontratante (uso por conta do cliente) | Cumprir obrigações em nome do cliente | Clientes | M04 | Gestor de segredos externo | Enquanto durar a relação; revogação no fim | Ver `CREDENTIAL_VAULT_DESIGN.md` |
| T05 | Portal do cliente | Misto | Troca de documentos e informação | Utilizadores do portal | M13, M14 | Alojamento, email | Conta: enquanto ativa mais 12 meses; documentos: ver T02 | Isolamento por cliente, MFA |
| T06 | Honorários e cobranças | Responsável | Gestão financeira do gabinete | Clientes | M11 | Software de faturação certificado | 10 anos [F-06] | Permissão AF/SG |
| T07 | Leads e prospeção | Responsável | Angariação de clientes | Leads | M17 | Alojamento, email | 24 meses após último contacto se não convertido [Proposta] | Já existe no CRM com RLS |
| T08 | Gestão da equipa, horas e rentabilidade | Responsável | Organização do trabalho, custos | Colaboradores | M15, M16, M18 | Alojamento | Por validar com legislação laboral | Acesso SG/AF, transparência aos colaboradores |
| T09 | Segurança e auditoria | Responsável | Segurança, prova, deteção de abusos | Todos os utilizadores | M20 | Alojamento | 2 anos; revelações de segredos: relação mais 2 anos [Proposta] | Append-only, sem segredos |
| T10 | Comunicações com clientes (email, mensagens) | Responsável e subcontratante | Comunicação operacional | Clientes, representantes | M03 | Fornecedor de email | Por validar | Sem dados sensíveis no corpo dos emails |

## 5. Avaliação de impacto (AIPD/DPIA)

[Facto verificado] O art. 35.º do RGPD exige AIPD quando o tratamento for suscetível de resultar em elevado risco [F-01]. [Facto verificado] A CNPD aprovou a lista de tratamentos sujeitos a AIPD (Regulamento n.º 1/2018, publicado como Regulamento n.º 798/2018) que complementa o art. 35.º, n.º 3 [F-07]. [Facto verificado, fonte secundária] A lista inclui, entre outros: tratamentos que permitam acompanhar a localização ou o comportamento de pessoas (ex.: trabalhadores) com efeito de avaliação ou classificação; e tratamentos de dados do art. 9.º, n.º 1, do art. 10.º ou de natureza altamente pessoal (segundo o WP248) quando haja, entre outros, interconexão de dados [F-07b]. Por validar no texto oficial.

[Hipótese] Critérios do WP248 rev.01 [F-08] que se verificam (a confirmar no texto integral):
- Dados sensíveis ou de natureza altamente pessoal: dados financeiros e fiscais de clientes; possíveis dados de saúde e sindicais de trabalhadores de clientes.
- Combinação ou interconexão de conjuntos de dados: ERP, portal, cofre, horas e rentabilidade.
- Titulares vulneráveis: colaboradores do gabinete (relação de subordinação) no caso de M15 e M16; dependentes menores.
- Monitorização sistemática: registo de horas e indicadores individuais de rentabilidade, se usados para avaliar pessoas.
- Utilização inovadora: não aplicável na forma proposta.
- Grande escala: depende do número de clientes e trabalhadores dos clientes (desconhecido).

[Proposta] Conclusão: AIPD provavelmente necessária, pelo menos para (a) o cofre e a gestão de acessos (M04), (b) o portal do cliente com documentos (M12 a M14) e (c) a monitorização de colaboradores (M15, M16). Mesmo que o jurista conclua que não é obrigatória, o custo é baixo face ao risco e documenta a responsabilidade proativa (art. 5.º, n.º 2). Para o tratamento como subcontratante, a AIPD cabe ao cliente responsável; o gabinete deve apoiar (art. 28.º, n.º 3, al. f)) e pode disponibilizar um modelo [F-01].

Estrutura proposta da AIPD: descrição sistemática (este documento e `THREAT_MODEL.md`), necessidade e proporcionalidade, riscos para titulares (matriz R-xx traduzida em impacto para pessoas), medidas (`SECURITY_ARCHITECTURE.md`), parecer do encarregado se existir, decisão.

## 6. Conservação e eliminação

[Facto verificado] CIRC, art. 123.º, n.º 4: livros, registos contabilísticos e documentos de suporte conservados em boa ordem durante 10 anos [F-06]. [Facto verificado] CIVA, art. 52.º: arquivo e conservação dos livros, registos e documentos de suporte durante os 10 anos civis seguintes, com redação alterada pelo DL n.º 49/2025 [F-06b]. [Facto verificado, fonte OCC] A obrigação pode prolongar-se até ao termo do prazo de caducidade da liquidação dos impostos correspondentes, e o prazo abrange o arquivo eletrónico [F-06c]. O art. 40.º do Código Comercial (frequentemente citado com o mesmo prazo) não foi verificado nesta fase.

Ponto a validar: estes prazos obrigam o sujeito passivo (o cliente). [Hipótese] O gabinete, enquanto subcontratante, guarda cópias por instrução do cliente e, eventualmente, por interesse próprio na defesa em caso de responsabilidade profissional. A política de retenção tem de distinguir o original do cliente da cópia de trabalho do gabinete.

| Dados | Prazo [Proposta, por validar] | Ação no fim |
|---|---|---|
| Documentos contabilísticos e fiscais do cliente | 10 anos civis após o exercício a que respeitam, ou até à caducidade se posterior, salvo instrução diferente do cliente; no fim do contrato: devolução ao cliente e eliminação ou conservação justificada (art. 28.º, n.º 3, al. g)) | Eliminação registada |
| Declarações e comprovativos de submissão | Igual ao anterior | Igual |
| Contratos e honorários do gabinete | 10 anos | Eliminação |
| Credenciais (M04) | Até revogação ou fim da relação; nunca em arquivo | Eliminação imediata e pedido de rotação ao cliente |
| Contas do portal | Enquanto ativas; desativação no fim do contrato; eliminação 12 meses depois | Eliminação |
| Auditoria e segurança | 2 anos; revelações de segredos e acessos a documentos: duração da relação mais 2 anos | Eliminação |
| Leads não convertidos | 24 meses após último contacto | Eliminação ou anonimização |
| Horas e indicadores de colaboradores | Por validar (legislação laboral) | |
| Backups | Ciclo de rotação curto (ex.: 30 a 90 dias), de forma a que a eliminação nos sistemas ativos se propague | Expiração automática |

Implementação: M12 com etiqueta de retenção por documento (exercício, tipo), tarefa mensal que lista o que expira e exige aprovação SG antes da eliminação; apagamento lógico seguido de eliminação definitiva registada.

## 7. Direitos dos titulares

- Como responsável (T01, T05 a T09): procedimento interno para acesso, retificação, apagamento, limitação, portabilidade e oposição, com resposta em um mês (art. 12.º, n.º 3) [F-01]; exportação por titular a partir do ERP [Proposta].
- Como subcontratante (T02, T03): reencaminhar pedidos ao cliente e prestar assistência (art. 28.º, n.º 3, al. e)) [F-01].
- Apagamento limitado quando o tratamento for necessário para cumprir obrigação legal (art. 17.º, n.º 3, al. b)) [F-01]: ex.: documentação dentro do prazo de conservação.
- Informação aos titulares: política de privacidade do gabinete e do portal; aviso aos colaboradores sobre M15, M16 e M20.

## 8. Subcontratantes e transferências fora da UE

[Proposta] Todos os fornecedores com acesso a dados pessoais precisam de DPA, registo no RAT e, para clientes onde o gabinete é subcontratante, autorização prévia geral por escrito do cliente para recorrer a subcontratantes ulteriores (art. 28.º, n.º 2) [F-01].

| Fornecedor candidato | Função | Situação conhecida | Pontos a validar |
|---|---|---|---|
| Supabase | Base de dados, Auth, Storage | [Facto verificado] Recomenda escolher região específica da UE (Frankfurt, Irlanda ou Paris); a base de dados e os backups ficam na região, mas há tratamento fora da região em categorias limitadas; transferências para os EUA e Singapura assentam em cláusulas contratuais-tipo incorporadas no DPA [F-09] | Lista de subcontratantes atual [F-09b]; Edge Functions podem correr globalmente e devem ser fixadas em região [F-09]; registos e suporte |
| Vercel (alojamento atual do CRM) | Alojamento e funções servidor | [Facto verificado] Certificada no EU-U.S. Data Privacy Framework; DPA com cláusulas contratuais-tipo [F-10] | Região de execução das funções; logs com dados pessoais |
| Cloudflare (alternativa preferida pelo responsável) | Alojamento e Workers | Não pesquisado nesta fase | DPA, região, registos |
| Brevo (email atual do CRM) | Email transacional | [Facto verificado] Usado em `crm/api/utilizadores.js`; termos não pesquisados nesta fase | DPA, localização; evitar dados sensíveis e senhas no corpo dos emails |
| Bitwarden (candidato M04) | Gestor de segredos | [Facto verificado] Região UE separada [F-11] | DPA, subcontratantes |
| 1Password (candidato M04) | Gestor de segredos | [Facto verificado] 1Password.eu aloja dados na UE; suporte e email principalmente nos EUA [F-12] | DPA, transferências do suporte |
| Infisical (candidato para segredos técnicos) | Gestor de segredos de aplicação | [Facto verificado] Cloud UE em conta AWS separada; região não indicada [F-13] | Região, DPA |
| Software de faturação certificado e integrações M21 | Integração | Por identificar | Classificação por A0x de integrações |

## 9. Violações de dados pessoais

- [Facto verificado] Responsável: notificar a autoridade de controlo (CNPD) até 72 horas após ter conhecimento, salvo improbabilidade de risco (art. 33.º, n.º 1); comunicar aos titulares quando houver elevado risco (art. 34.º); documentar todas as violações (art. 33.º, n.º 5) [F-01].
- [Facto verificado] Subcontratante: notificar o responsável sem demora injustificada (art. 33.º, n.º 2) [F-01].
- [Proposta] Compromisso contratual com os clientes: notificação ao cliente em até 24 horas após confirmação, com a informação do art. 33.º, n.º 3, disponível no momento.
- [Proposta] Uma fuga do cofre ou do Excel de acessos é tratada como violação de elevado risco para todos os clientes afetados.
- NIS2: [Hipótese] não aplicável diretamente ao gabinete (ver `SECURITY_ARCHITECTURE.md`, secção 15); por validar.

## 10. Encarregado de proteção de dados

[Hipótese] A designação obrigatória (art. 37.º) depende de as atividades principais consistirem em operações que exijam controlo regular e sistemático em grande escala, ou tratamento em grande escala de categorias especiais [F-01]. Para um gabinete de contabilidade de dimensão desconhecida, provavelmente não obrigatório. Por validar com jurista. [Proposta] Designar, no mínimo, um responsável interno pela proteção de dados e segurança.

## 11. Decisões pendentes para o Luiz

1. Contratar ou consultar jurista de proteção de dados para validar papéis, bases legais, prazos e necessidade de AIPD e de encarregado.
2. Confirmar se o gabinete faz processamento salarial (muda T03 e as categorias especiais).
3. Aprovar a realização de AIPD para M04, M12 a M14 e M15/M16 antes do desenvolvimento destes módulos.
4. Aprovar o modelo de contrato de subcontratação (art. 28.º) a anexar aos contratos de clientes, incluindo a autorização geral de subcontratantes ulteriores.
5. Decidir a política sobre cópias de trabalho do gabinete após o fim do contrato com um cliente (devolver e apagar, ou conservar com fundamento a validar).
6. Confirmar região UE para Supabase e para as funções servidor e escolher entre Vercel e Cloudflare.
7. Decidir sobre indicadores individuais de produtividade em M15 e M16 (impacto na AIPD e na informação aos colaboradores).

## Fontes (consulta 2026-12-09)

- F-01: Regulamento (UE) 2016/679 (RGPD): https://eur-lex.europa.eu/eli/reg/2016/679/oj
- F-02: CEPD, Diretrizes 07/2020 sobre os conceitos de responsável pelo tratamento e subcontratante (PT): https://edpb.europa.eu/system/files/2023-10/edpb_guidelines_202007_controllerprocessor_final_pt.pdf
- F-03: Legiscope, RGPD e contabilistas certificados (secundária): https://www.legiscope.com/blog/rgpd-contabilistas-certificados.html
- F-04: OCC, Estatuto e Código Deontológico (2024): https://occ.pt/sites/default/files/public/2024-09/Estatuto_2024.pdf
- F-05: Lei n.º 58/2019: https://diariodarepublica.pt/dr/detalhe/lei/58-2019-123815982
- F-06: CIRC, art. 123.º: https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/circ_rep/Pages/irc123.aspx
- F-06b: CIVA, art. 52.º: https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/civa/Pages/iva52.aspx
- F-06c: OCC, IVA: arquivo de faturas e outros documentos: https://occ.pt/pt-pt/noticias/iva-arquivo-de-faturas-e-outros-documentos
- F-07: CEPD, parecer sobre a lista portuguesa de AIPD (cópia alojada pela Universidade de Coimbra): https://www.uc.pt/site/assets/files/475840/20180925_parecer_18_comite_art_64.pdf ; lista CNPD (cópia Abreu Advogados): https://abreuadvogados.com/wp-content/uploads/2021/03/lista_de_tratamentos_de_dp_sujeitos_a_avaliacao.pdf
- F-07b: Abreu Advogados, resumo da lista (secundária): https://abreuadvogados.com/en/knowledge/publications/articles-en/list-of-personal-data-processing-activities-subject-to-a-data/
- F-08: Grupo do Artigo 29.º, WP248 rev.01 (página do documento; critérios citados a confirmar no PDF integral): https://ec.europa.eu/newsroom/article29/items/611236
- F-09: Supabase, Data Residency and Transfers FAQ: https://supabase.com/legal/privacy-resources/data-residency-and-transfers-faq ; GDPR: https://supabase.com/docs/guides/security/gdpr-compliance
- F-09b: Supabase, lista de subcontratantes: https://supabase.com/legal/subprocessors
- F-10: Vercel, certificação DPF: https://vercel.com/kb/guide/is-vercel-certified-under-dpf ; DPA: https://vercel.com/legal/dpa
- F-11: Bitwarden, regiões: https://bitwarden.com/help/server-geographies/
- F-12: 1Password, regiões: https://support.1password.com/regions
- F-13: Infisical, arquitetura cloud: https://infisical.com/docs/internals/architecture/cloud
- Repositório interno: `crm/api/utilizadores.js` (uso de Brevo).
