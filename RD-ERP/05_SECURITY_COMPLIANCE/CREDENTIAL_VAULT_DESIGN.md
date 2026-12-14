Estado: Proposto

# RD-01 Desenho do cofre de acessos (M04)

Agente: A08 Security & Privacy Engineer. Data: 2026-12-09.
Base: `THREAT_MODEL.md` (R-01, R-03, R-05, R-06, R-07, R-08), `SECURITY_ARCHITECTURE.md`, `ACCESS_CONTROL_MATRIX.md`. Fontes externas no fim (IDs `F-xx`, consulta 2026-12-09). Afirmações jurídicas e sobre termos de portais oficiais: dependem de validação por jurista e por contabilista certificado.

## 1. Resumo da recomendação

1. [Proposta] Regra principal: o gabinete deixa de guardar senhas de clientes sempre que existir um mecanismo oficial de representação ou delegação (nomeação de contabilista certificado, subutilizadores e autorizações no Portal das Finanças, representação na Segurança Social Direta, utilizadores próprios em bancos e software de faturação).
2. [Proposta] Para os acessos residuais que não tenham alternativa, usar um gestor de segredos externo de mercado (Bitwarden ou 1Password, região UE), com uma coleção por cliente, e guardar no ERP apenas a referência e os metadados, nunca o segredo.
3. [Proposta] O ERP controla o pedido de acesso (carteira, reautenticação MFA, justificação, acessos temporários) e reconcilia os registos de visualização do gestor externo com as justificações.
4. Opção de recurso, se o gestor externo for recusado: cofre próprio com encriptação envelope e chave mestra num KMS externo. Não recomendado para a fase inicial pelo esforço e risco de implementação.

## 2. Primeiro: deve o gabinete guardar senhas de clientes?

### 2.1 O que a lei e a deontologia exigem

- [Facto verificado] O Código Deontológico dos Contabilistas Certificados obriga ao sigilo e a "adotar as medidas adequadas para a sua salvaguarda" (art. 10.º, n.º 1) [F-01]. Guardar credenciais que permitem agir em nome do cliente aumenta o que tem de ser salvaguardado.
- [Facto verificado] O RGPD exige medidas técnicas e organizativas adequadas ao risco, incluindo cifragem quando adequado (art. 32.º) [F-02].
- [Por validar] Não foi encontrado nesta pesquisa o texto dos termos de utilização do Portal das Finanças ou da Segurança Social Direta que proíba expressamente a partilha de senha com terceiros. Fontes secundárias descrevem a senha como pessoal e intransmissível. Deve ser confirmado por jurista ou junto da AT e do ISS antes de qualquer afirmação perante clientes.

### 2.2 Alternativas oficiais por plataforma

| Plataforma | Alternativa oficial | O que permite | Estado da evidência |
|---|---|---|---|
| Portal das Finanças: obrigações declarativas da empresa | Nomeação de contabilista certificado: o CC inicia a nomeação e o contribuinte confirma; o CC precisa de senha própria e perfil de contabilista no Portal [F-03] | O CC atua com as suas próprias credenciais nas funções para que está nomeado | [Facto verificado] no processo de nomeação; âmbito exato das operações disponíveis ao CC: Por validar com CC do gabinete |
| Portal das Finanças: outras operações da empresa | Gestão de Utilizadores: o contribuinte principal cria subutilizadores com perfis de operações autorizadas (ex.: Recibos Verdes Eletrónicos) e login próprio no formato `NIF/n` [F-04] | Acesso limitado por perfil, sem conhecer a senha principal | [Facto verificado]. Nota: o subutilizador tem senha definida pelo contribuinte principal; é uma credencial do cliente atribuída a um terceiro, que tem de ser tratada como segredo |
| Portal das Finanças: pessoas singulares | Gestão de Autorizações de Acessos: autorizar uma pessoa singular a usar serviços escolhidos em seu nome; a pessoa entra "com as suas credenciais"; validade por defeito de um ano e um dia, até 5 anos; alterável ou revogável a qualquer momento [F-05] | Elimina a partilha de senha para os serviços autorizados | [Facto verificado]. O gov.pt refere que as operações da pessoa autorizada ficam registadas [F-05b] |
| Segurança Social Direta | Representação por comum acordo: a entidade regista o pedido indicando representante, período e ações delegadas; o representante aceita no seu próprio acesso (Perfil, Representações); ambos têm de ser utilizadores da SS Direta [F-06] | Representação com credenciais próprias do representante | [Facto verificado, via resumo de pesquisa do documento oficial e fonte secundária]; prazo de aceitação de 30 dias segundo fonte secundária [F-06b]. Por validar a aplicação a contabilistas certificados e às ações necessárias (ex.: declarações de remunerações) |
| Bancos | Utilizadores adicionais com perfil de consulta, ou envio de extratos pelo cliente através do portal (M13) | Reconciliações sem credenciais de movimentação | [Hipótese]. Depende de cada banco; não pesquisado |
| Software de faturação do cliente | Utilizador próprio para o gabinete no software do cliente, ou exportação SAF-T enviada pelo cliente | Acesso nominativo e revogável | [Hipótese]. Depende do fornecedor |

[Facto verificado] O 2FA do Portal das Finanças está disponível para contribuintes sem atividade empresarial ou profissional e usa código por SMS [F-07]. [Hipótese] Quando um cliente singular ativa o 2FA, a senha guardada pelo gabinete deixa de bastar (o código chega ao telemóvel do cliente), o que reforça a vantagem das autorizações de acesso.

### 2.3 Conclusão da avaliação

[Proposta] Guardar senhas principais de clientes deve passar a ser exceção, aprovada caso a caso, com autorização escrita do cliente e plano de migração para uma alternativa oficial. Benefícios: menos ativos de alto valor (R-01, R-06), rastreabilidade nominativa nos portais oficiais, revogação simples no offboarding (R-08), menor exposição em caso de violação e alinhamento com o dever de sigilo.

Limite conhecido: o subutilizador da AT continua a ser uma senha que o gabinete guarda; é melhor que a senha principal (âmbito limitado, revogável), mas continua a precisar do cofre.

## 3. Comparação de opções para os segredos residuais

| Critério | A. Cofre próprio no ERP (Supabase Vault) | A2. Cofre próprio com envelope e KMS externo | B. Gestor de segredos externo (Bitwarden ou 1Password, região UE), ERP só com referência | B2. Infisical |
|---|---|---|---|---|
| Separação chave e dados | [Facto verificado] Vault usa uma chave por projeto gerida pelo Supabase fora da base de dados [F-08]. [Hipótese] Quem tem acesso SQL privilegiado ao projeto (ex.: service role ou postgres) pode ler segredos decifrados; Por validar | Chave de cifra de chaves no KMS; decifração só numa função dedicada | Segredos fora da infraestrutura do ERP; comprometimento do ERP não expõe valores | Idem B |
| Modelo de cifra | Cifra do lado do servidor | Cifra do lado do servidor, desenhada por nós | [Hipótese, por validar na documentação do fornecedor] cifra ponta a ponta no cliente | Orientado a segredos de aplicações e infraestrutura |
| Registo de visualizações | A construir | A construir | [Facto verificado] Bitwarden regista visualização de item (evento 1107) e de senha (1108), com exportação CSV e API [F-09]. [Facto verificado] 1Password regista exibição e cópia de itens em relatórios de uso (12 meses) e tem Events API [F-10] | Por validar |
| Residência UE | Região do projeto Supabase; ver `GDPR_ASSESSMENT.md` | Região do KMS escolhida | [Facto verificado] Bitwarden tem região UE separada (bitwarden.eu) [F-11]; 1Password.eu aloja dados na UE, suporte principalmente nos EUA [F-12] | [Facto verificado] Infisical tem cloud UE numa conta AWS separada; região AWS não indicada [F-13] |
| MFA e passkeys | Do ERP | Do ERP | Do fornecedor (Por validar opções por plano) | Por validar |
| Offboarding | A construir | A construir | Remover da organização ou coleção | Idem |
| Esforço de construção | Médio | Alto (L3, revisão criptográfica, testes) | Baixo a médio (integração por referência e reconciliação de eventos) | Médio |
| Risco de erro de implementação | Médio | Alto | Baixo | Médio |
| Adequação a senhas de pessoas (portais web) | Média | Média | Alta | [Hipótese] Baixa: produto pensado para segredos de máquinas |
| Custo | Incluído no Supabase | KMS com custo baixo [Hipótese] mais desenvolvimento | Licença por utilizador (preços não pesquisados; obter cotação) | Por obter |
| Dependência de fornecedor | Baixa | Média (KMS) | Média; exportação possível | Média |

[Facto verificado] O Supabase desaconselha o pgsodium, que será descontinuado, e indica o Vault como alternativa; o Vault não será afetado na interface [F-08]. Qualquer desenho próprio não deve depender de pgsodium.

[Proposta] Recomendação: opção B (Bitwarden ou 1Password, região UE). Escolha entre os dois após teste com a equipa e cotação. Infisical fica reservado para segredos técnicos do próprio ERP (chaves de API, service role), se for necessário um gestor para isso.

## 4. Desenho detalhado da opção recomendada

### 4.1 Modelo de dados no ERP (sem segredos)

Tabela `acessos_cliente` [Proposta]:

| Campo | Descrição |
|---|---|
| `id`, `cliente_id` | Identificação |
| `plataforma` | AT, SS Direta, banco, software de faturação, outro |
| `tipo_acesso` | `nomeacao_cc`, `representacao_ss`, `autorizacao_at`, `subutilizador_at`, `utilizador_proprio`, `segredo_externo`, `sem_acesso` |
| `titular_gabinete` | Pessoa do gabinete nomeada ou representante (quando a delegação é pessoal) |
| `ref_externa` | Identificador do item ou coleção no gestor externo (nunca o valor) |
| `ambito` | Operações cobertas (ex.: "Recibos Verdes Eletrónicos") |
| `valido_ate` | Fim da autorização ou representação |
| `ultima_rotacao` | Data da última alteração de senha conhecida |
| `consentimento_ref` | Referência ao documento de autorização do cliente (M12) |
| `estado` | ativo, a migrar para delegação, revogado |

Regras: nenhum campo de texto livre destinado a senhas; [Proposta] aviso na interface quando notas ou comentários contêm padrões típicos de senha ("senha:", "password", "pwd") para evitar que regressem ao ERP; teste automático que falha se alguma migration criar colunas com nomes como `senha`, `password`, `secret` fora do esquema permitido.

### 4.2 Organização no gestor externo

- Uma coleção por cliente, nomeada pelo identificador interno do cliente (não pelo NIF nem pelo nome, para reduzir exposição em registos) [Proposta].
- Grupos por carteira, sincronizados a partir de `cliente_equipa` (via API do fornecedor ou reconciliação manual semanal na fase 1).
- Sem cofres pessoais para segredos de clientes; políticas do fornecedor para impedir exportação por utilizadores não administradores (Por validar disponibilidade por plano).
- MFA obrigatório no gestor, preferencialmente passkey ou chave de segurança.
- Administração do gestor separada da administração técnica do ERP (segregação de funções).

### 4.3 Fluxo de revelação

1. O colaborador abre a ficha do cliente (M03, separador Acessos) e vê os metadados (`tipo_acesso`, âmbito, validade). Nunca vê valores no ERP.
2. Clica em "Pedir acesso". O ERP verifica a carteira ou um acesso temporário ativo (`ACCESS_CONTROL_MATRIX.md`, secções 5 e 6).
3. O ERP exige reautenticação MFA recente (nos últimos 5 minutos, `aal2`) [Proposta].
4. O colaborador indica a justificação: escolhe a obrigação ou tarefa (M05, M08) e pode acrescentar texto.
5. O ERP regista o evento em M20 (utilizador, cliente, item de referência, justificação, data e hora, IP) e só depois apresenta a ligação direta para o item no gestor externo.
6. O gestor externo pede a sua própria autenticação e regista a visualização ou cópia.
7. Se o colaborador não estiver na carteira, o pedido gera um pedido de acesso temporário para aprovação do SG; após aprovação, o ERP adiciona o colaborador à coleção do cliente por tempo limitado (proposta: 4 h) e remove-o no fim. Na fase 1, sem automação por API, este passo é manual e registado.
8. Reconciliação diária: o ERP importa os eventos de visualização do gestor (Bitwarden event logs ou 1Password Events API) e cruza-os com as justificações; visualizações sem justificação correspondente geram alerta para o SG.

Regras complementares: área de transferência limpa automaticamente pelo gestor (configurar); proibido colar segredos em email, chat, notas do ERP ou documentos; uso preferencial do preenchimento automático da extensão do gestor no portal oficial.

### 4.4 Nada de segredos em registos

- O ERP nunca recebe nem transmite valores de segredos, por desenho.
- Os eventos importados do gestor guardam apenas identificador do item, tipo de evento, utilizador e data.
- Ferramentas de monitorização de erros e analytics no ERP: lista branca de campos (`SECURITY_ARCHITECTURE.md`, C-LOG-03).

### 4.5 Rotação

- Rotação obrigatória: saída de colaborador que revelou o segredo nos últimos 12 meses; suspeita de comprometimento; fim do contrato com o cliente (o cliente deve alterar as senhas); alteração de responsável.
- Rotação periódica [Proposta]: anual para segredos residuais, com tarefa recorrente em M08.
- [Facto verificado] A recuperação ou nova senha principal do Portal das Finanças envolve envio por correio ou recuperação com Cartão de Cidadão ou Chave Móvel Digital [F-07]. [Hipótese] Por isso a rotação da senha principal depende sempre do cliente, o que reforça a preferência por subutilizadores e autorizações, que o cliente consegue revogar e recriar sozinho.

### 4.6 Revogação e fim de relação com o cliente

1. Retirar nomeação, representações e autorizações em nome do gabinete ou dos seus colaboradores (pelo cliente ou pelo CC, conforme o mecanismo).
2. Apagar os itens da coleção do cliente no gestor externo e registar.
3. Comunicar ao cliente, por escrito, que deve alterar senhas que tenham estado na posse do gabinete.
4. Marcar `acessos_cliente.estado = revogado` com data.

### 4.7 Offboarding de colaborador

Ver `ACCESS_CONTROL_MATRIX.md`, secção 9. Pontos específicos do cofre: remoção imediata do gestor externo; lista de segredos revelados nos últimos 12 meses a partir do registo de reconciliação; rotação ou confirmação com os clientes; retirada de representações e autorizações em nome pessoal do colaborador.

### 4.8 Contingência

Se o gestor externo estiver indisponível numa data limite: [Proposta] dois SG mantêm acesso de emergência ao gestor (kit de emergência guardado em local físico seguro, segundo as instruções do fornecedor); uso registado e revisto.

## 5. Opção de recurso: cofre próprio com encriptação envelope

Usar apenas se o gestor externo for recusado. Requisitos mínimos (ASVS V6, alvo L3):

- Chave de dados (DEK) por segredo, gerada com gerador criptográfico, cifra autenticada (AES-256-GCM ou XChaCha20-Poly1305 via libsodium ou WebCrypto).
- DEK cifrada por uma chave de cifra de chaves (KEK) num KMS gerido fora do Supabase (região UE), com permissão de decifra concedida apenas à identidade da função servidor do cofre.
- Texto cifrado num schema não exposto pela API; leitura apenas através de uma função servidor dedicada que verifica carteira, `aal2` recente, justificação, regista o evento na mesma transação e devolve o valor uma vez com `Cache-Control: no-store`.
- Associated data com `cliente_id` e `id` do segredo para impedir troca de textos cifrados entre clientes.
- Rotação da KEK anual e recifra das DEK; rotação da DEK quando o segredo muda.
- Não guardar a chave de decifra em variáveis acessíveis a outras funções; não usar pgsodium [F-08].
- Revisão criptográfica e teste de intrusão específicos antes de produção.

## 6. Riscos do Excel atual de acessos

[Facto verificado] O ficheiro `Acessos Clientes.xlsx` é referido no briefing e não está disponível; o seu conteúdo não foi visto. Os riscos abaixo são [Hipótese] típicos deste tipo de ficheiro e devem ser confirmados.

| Risco | Descrição | Ligação |
|---|---|---|
| Senhas em claro | Qualquer pessoa com o ficheiro vê todas as senhas de todos os clientes | R-01 |
| Proteção fraca | Proteção por senha de folha ou de abertura pode ser fraca ou partilhada com toda a equipa | R-01 |
| Cópias não controladas | Anexos de email, sincronização cloud, histórico de versões, portáteis pessoais, pens USB, impressões | R-01 |
| Sem registo | Não se sabe quem consultou que senha e quando | R-15 |
| Sem carteira | Todos veem todos os clientes | R-05 |
| Offboarding impossível | Um ex-colaborador pode ter cópia integral | R-08 |
| Desatualização | Senhas antigas misturadas com atuais, erros de transcrição | R-24 |

## 7. Plano de saída do Excel (proposta)

1. Inventário de cópias conhecidas do ficheiro (locais, cloud, email) e de quem lhe teve acesso nos últimos 2 anos [Proposta].
2. Classificação de cada linha por plataforma e por alternativa oficial possível (secção 2.2), sem copiar as senhas para outro ficheiro.
3. Contacto com cada cliente para configurar nomeação, subutilizadores, autorizações ou representação; recolher autorização escrita para os casos residuais.
4. Introdução dos segredos residuais diretamente no gestor externo, por pessoas autorizadas, sem passar pelo pipeline de importação do ERP.
5. Registo no ERP apenas dos metadados (`acessos_cliente`).
6. Pedido aos clientes para alterarem as senhas que estiveram no Excel (os valores antigos devem considerar-se expostos).
7. Eliminação segura de todas as cópias, incluindo histórico de versões e lixo, com registo e confirmação pelo SG.
8. Verificação 30 dias depois (pesquisa por cópias remanescentes).

## 8. Decisões pendentes para o Luiz

1. Aprovar a regra "delegação oficial primeiro; senhas só como exceção com autorização escrita do cliente".
2. Escolher o gestor externo (Bitwarden ou 1Password, região UE) após teste e cotação; ou rejeitar a opção B e aprovar o esforço da opção de recurso.
3. Confirmar com um CC do gabinete que operações de cada cliente ficam cobertas pela nomeação de CC, subutilizadores, autorizações e representação na SS Direta, e quais exigem mesmo a senha principal.
4. Validar com jurista a questão dos termos de utilização dos portais oficiais e o texto da autorização escrita do cliente.
5. Aprovar o plano de saída do Excel e a data limite para a sua eliminação.
6. Decidir se a reconciliação de eventos do gestor com as justificações do ERP é automática (API, custo de plano superior possível) ou manual na fase 1.

## Fontes (consulta 2026-12-09)

- F-01: OCC, Estatuto e Código Deontológico (2024): https://occ.pt/sites/default/files/public/2024-09/Estatuto_2024.pdf
- F-02: RGPD: https://eur-lex.europa.eu/eli/reg/2016/679/oj
- F-03: Portal das Finanças, FAQ Gestão de Contabilistas Certificados (conteúdo obtido via resultado de pesquisa; a página devolveu 404 na consulta direta): https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/questoes_frequentes/Pages/faqs-00323.aspx
- F-04: Portal das Finanças, folheto Gestão de Utilizadores: https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/Folhetos_informativos/Documents/Folheto_Gestao_utilizadores.pdf
- F-05: Portal das Finanças, Gestão de Autorizações de Acessos: https://info.portaldasfinancas.gov.pt/pt/apoio_ao_contribuinte/Cidadaos/Dados_pessoais_familia/Dados_pessoais/autorizacoes-de-acessos/Paginas/default.aspx
- F-05b: gov.pt, notícia sobre autorizações no Portal das Finanças: https://www.gov.pt/noticias/nova-funcionalidade-permite-autorizar-outra-pessoa-a-tratar-de-assuntos-no-portal-das-financas
- F-06: Segurança Social, Representação por comum acordo, passo a passo: https://www.seg-social.pt/documents/10152/17603605/Representa%C3%A7%C3%A3o+Por+comum+Acordo%2C+sem+estabelecimento-+Passo+a+Passo.pdf/589cb194-60ec-404d-a327-8fdbb280e6b7
- F-06b: CGD Saldo Positivo (secundária): https://www.cgd.pt/Site/Saldo-Positivo/protecao/Pages/representacao-seguranca-social.aspx
- F-07: Portal das Finanças, folheto Autenticação e Senhas: https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/Folhetos_informativos/Documents/senhas.pdf
- F-08: Supabase Vault: https://supabase.com/docs/guides/database/vault ; pgsodium (descontinuação prevista): https://supabase.com/docs/guides/database/extensions/pgsodium
- F-09: Bitwarden, Event Logs: https://bitwarden.com/help/event-logs/
- F-10: 1Password, ações de uso de itens: https://support.1password.com/item-usage-actions/ ; relatórios: https://support.1password.com/reports/
- F-11: Bitwarden, regiões de servidor: https://bitwarden.com/help/server-geographies/
- F-12: 1Password, escolher região: https://support.1password.com/regions
- F-13: Infisical, arquitetura cloud: https://infisical.com/docs/internals/architecture/cloud
