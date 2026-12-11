Estado: Proposto

# Dicionário de dados do Razão Dinâmica ERP

Agente: A11 QA & Risk Engineer (por delegação de A07). Data: 2026-12-09. Fonte única: `schema-preliminar.sql` (esboço indicativo, não é migration) e `DATABASE_ERD.md`.

## 1. Âmbito e método

- [Facto verificado] `DATABASE_ERD.md` não contém um dicionário de colunas completo: tem diagramas por domínio (colunas-chave apenas), convenções (secção 2), restrições (secção 5) e RLS (secção 9). Refere este ficheiro como complemento. Por isso este documento **não duplica o ERD**: remete para ele nas secções indicadas e acrescenta a vista tabular por coluna.
- [Facto verificado] Cobertura: 27 tabelas do esboço SQL (26 tabelas novas do MVP mais as 3 colunas que o esboço acrescenta a `perfis`, tabela do CRM), 354 colunas. O modelo-alvo do ERD tem mais tabelas, listadas na secção 3 sem colunas porque ainda não têm DDL.
- A parte tabular (secção 5) é gerada por `tools/gerar_dicionario.py` (Python 3, sem dependências), que lê só o SQL: `python -I tools/gerar_dicionario.py > tabelas.md`. Deve ser regenerada sempre que o esboço mudar; não editar a secção 5 à mão.
- Descrições: só vêm (a) dos comentários `--` do próprio SQL, (b) das convenções e restrições do ERD (colunas `id`, `organizacao_id`, `criado_*`, `atualizado_*`, `versao`, `eliminado_*`, importação, `prazo_legal_efetivo`, `origem_prazo`, `regra_versao_id`; indicado entre parêntesis com a secção do ERD). Onde não existe descrição em nenhuma das duas fontes, escreve-se «Por descrever» (271 células de coluna e de tabela). Não foram inventadas descrições.
- Restrição: PK, FK, UNIQUE, CHECK (abreviado a 90 caracteres) e DEFAULT por coluna; restrições com várias colunas (FK compostas, CHECK entre colunas, EXCLUDE) aparecem em «Restrições de tabela». Índices e políticas RLS não são repetidos aqui: ver o SQL e `DATABASE_ERD.md` secções 6 e 9.
- Nulo: «Sim» se a coluna aceita NULL; chave primária conta como não nulo. Colunas geradas são indicadas na restrição.

## 2. Colunas padrão

Descritas em `DATABASE_ERD.md` secção 2, pontos 2, 3 e 6 (e secção 5.3 para os triggers que as mantêm). Não se repete aqui; a secção 5 usa a mesma redação resumida.

## 3. Tabelas do modelo-alvo sem DDL no esboço

[Facto verificado] Constam dos diagramas do ERD mas não do esboço SQL (descrição e colunas: Por descrever até existir DDL): `acessos_eventos_externos`, `campos_perfil_permitidos`, `cliente_contactos`, `cliente_contas_bancarias`, `clientes_etiquetas`, `configuracoes_organizacao`, `custos_hora_colaborador`, `documentos`, `documentos_versoes`, `envios_email`, `etiquetas`, `eventos_saida`, `execucoes_job`, `faturas_referencias`, `fechos_mensais`, `fechos_mensais_eventos`, `fechos_mensais_itens`, `honorarios_lancamentos`, `lotes_importacao`, `notificacoes`, `pedidos_documentos`, `pedidos_documentos_envios`, `pedidos_documentos_itens`, `politicas_retencao`, `portal_convites`, `preferencias_notificacao`, `recebimentos`, `recorrencias`, `registos_horas`, `retencao_execucoes`, `tarefas`, `tarefas_dependencias`, `tipos_evento_notificacao`. As tabelas `leads`, `notas`, `whatsapp_mensagens` e `eventos_leads` são do CRM e ficam como estão (ERD secção 1).

## 4. Dado pessoal ou sensível: critério

[Proposta] A coluna «Pessoal ou sensível» foi preenchida por heurística sobre o nome da coluna, não por revisão jurídica. Critério usado:

1. «Sim» para identificadores e contactos de pessoa singular: em `clientes` (`nome`, `nif`, `id_fiscal_estrangeiro`, `email_geral`, `telefone_geral`, `municipio_fiscal`), `sigla` de colaborador, endereços IP, e `origem_importacao`.
2. «Sim» por precaução para campos de texto livre (`motivo*`, `descricao*`, `observacoes`, `notas*`, `justificacao_texto`) e para JSON de auditoria e atributos extra (`antes`, `depois`, `atributos_extra`), porque podem conter dados pessoais.
3. «Não» para nome de entidade ou catálogo noutras tabelas (papéis, serviços, tipos de obrigação, feriados, organização/gabinete), códigos, estados, datas fiscais e identificadores internos.
4. Limitação [Facto verificado]: chaves estrangeiras para `perfis` (`criado_por`, `utilizador_id`, etc.) estão marcadas «Não», embora identifiquem indiretamente um colaborador (pseudonimização). O perfil fiscal (regime, trabalhadores, retenções) descreve a situação fiscal do cliente e, quando o cliente é pessoa singular, é dado pessoal e de natureza financeira; está marcado «Não» pela heurística e deve ser revisto.
5. Dados de categoria especial, NISS, IBAN e contas bancárias não existem no esboço SQL. Segundo `ERD §14` (decisão 6), as contas bancárias entram em `cliente_contas_bancarias` (sem DDL). Ver `05_SECURITY_COMPLIANCE/GDPR_ASSESSMENT.md` secção 2 para as categorias.

## 4.1 Resumo da classificação

- Colunas marcadas «Sim»: 28 de 354. Lista completa por pesquisa de `| Sim |` na secção 5.

## 5. Dicionário por tabela (gerado)

#### Tabela `perfis`

Descrição: Tabela do CRM; só se listam as colunas acrescentadas pelo esboço.

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `organizacao_id` | uuid | Sim | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | FK organizacoes(id) | Não |
| `sigla` | text | Sim | Por descrever | CHECK sigla ~ '^[A-Z]{2,4}$' | Sim |
| `data_saida` | date | Sim | Por descrever | - | Não |

#### Tabela `organizacoes`

Descrição: Por descrever

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | uuid | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; DEFAULT gen_random_uuid() | Não |
| `nome` | text | Não | Por descrever | CHECK length(trim(nome)) > 0 | Não |
| `nif` | text | Sim | Por descrever | CHECK erp_private.nif_valido(nif) | Não |
| `estado` | text | Não | Por descrever | CHECK estado in ('ativa', 'suspensa'); DEFAULT 'ativa' | Não |
| `fuso_horario` | text | Não | Por descrever | DEFAULT 'Europe/Lisbon' | Não |
| `criado_em` | timestamptz | Não | Instante de criação, timestamptz (ERD §2.3 e §2.6). | DEFAULT now() | Não |

#### Tabela `papeis`

Descrição: Por descrever

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | uuid | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; DEFAULT gen_random_uuid() | Não |
| `organizacao_id` | uuid | Não | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | FK organizacoes(id) | Não |
| `codigo` | text | Não | Por descrever | CHECK codigo in ('AD', 'SG', 'CC', 'TC', 'AF', 'AU') | Não |
| `nome` | text | Não | Por descrever | - | Não |
| `descricao` | text | Sim | Por descrever | - | Sim |
| `criado_em` | timestamptz | Não | Instante de criação, timestamptz (ERD §2.3 e §2.6). | DEFAULT now() | Não |

Restrições de tabela:

- `unique (organizacao_id, codigo)`

#### Tabela `permissoes`

Descrição: Catálogo global de permissões (módulo x operação), igual para todas as organizações.

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | uuid | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; DEFAULT gen_random_uuid() | Não |
| `modulo` | text | Não | Por descrever | CHECK modulo ~ '^M[0-9]{2}$' | Não |
| `operacao` | text | Não | Por descrever | CHECK operacao in ('V', 'C', 'E', 'A', 'D', 'X', 'R') | Não |
| `descricao` | text | Sim | Por descrever | - | Sim |

Restrições de tabela:

- `unique (modulo, operacao)`

#### Tabela `papeis_permissoes`

Descrição: Por descrever

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `papel_id` | uuid | Não | Por descrever | FK papeis(id) | Não |
| `permissao_id` | uuid | Não | Por descrever | FK permissoes(id) | Não |
| `ambito` | text | Não | Por descrever | CHECK ambito in ('todos', 'carteira', 'proprios', 'metadados') | Não |

Restrições de tabela:

- `primary key (papel_id, permissao_id)`

#### Tabela `utilizador_papeis`

Descrição: Por descrever

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | uuid | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; DEFAULT gen_random_uuid() | Não |
| `organizacao_id` | uuid | Não | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | FK organizacoes(id) | Não |
| `utilizador_id` | uuid | Não | Por descrever | FK perfis(id) | Não |
| `papel_id` | uuid | Não | Por descrever | FK papeis(id) | Não |
| `desde` | timestamptz | Não | Por descrever | DEFAULT now() | Não |
| `ate` | timestamptz | Sim | Por descrever | - | Não |
| `motivo` | text | Sim | Por descrever | - | Sim |
| `atribuido_por` | uuid | Sim | Por descrever | FK perfis(id) | Não |
| `criado_em` | timestamptz | Não | Instante de criação, timestamptz (ERD §2.3 e §2.6). | DEFAULT now() | Não |

Restrições de tabela:

- `check (ate is null or ate > desde)`
- `constraint utilizador_papeis_sem_sobreposicao exclude using gist ( utilizador_id with =, papel_id with =, tstzrange(desde, ate) with && )`

#### Tabela `clientes`

Descrição: Por descrever

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | uuid | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; DEFAULT gen_random_uuid() | Não |
| `organizacao_id` | uuid | Não | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | FK organizacoes(id) | Não |
| `codigo_interno` | text | Não | Por descrever | CHECK codigo_interno ~ '^[A-Z0-9-]{3,20}$' | Não |
| `nome` | text | Não | Por descrever | CHECK length(trim(nome)) > 0 | Sim |
| `tipo_pessoa` | text | Não | Por descrever | CHECK tipo_pessoa in ('singular', 'coletiva') | Não |
| `pais_fiscal` | char(2) | Não | Por descrever | DEFAULT 'PT' | Não |
| `nif` | text | Sim | Por descrever | CHECK erp_private.nif_valido(nif) | Sim |
| `id_fiscal_estrangeiro` | text | Sim | Por descrever | - | Sim |
| `estado` | text | Não | Por descrever | CHECK estado in ('onboarding', 'ativo', 'suspenso', 'inativo'); DEFAULT 'onboarding' | Não |
| `data_inicio_relacao` | date | Sim | Por descrever | - | Não |
| `data_fim_relacao` | date | Sim | Por descrever | - | Não |
| `municipio_fiscal` | text | Sim | Por descrever | - | Sim |
| `feriados_municipais_ativos` | boolean | Não | Por descrever | DEFAULT false | Não |
| `cae_principal` | text | Sim | formato e versão da CAE por validar | - | Não |
| `email_geral` | text | Sim | Por descrever | CHECK email_geral ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' | Sim |
| `telefone_geral` | text | Sim | Por descrever | - | Sim |
| `lead_origem_id` | uuid | Sim | Por descrever | FK leads(id); UNIQUE | Não |
| `lote_importacao_id` | uuid | Sim | Lote de importação de origem (ERD §2.6, MIGRATION_STRATEGY.md). | - | Não |
| `origem_importacao` | jsonb | Sim | Origem do registo importado (ERD §2.6, MIGRATION_STRATEGY.md). | - | Sim |
| `versao` | int | Não | Número de versão para bloqueio otimista; trigger faz versao + 1 (ERD §2.6, §5.3). | DEFAULT 1 | Não |
| `criado_em` | timestamptz | Não | Instante de criação, timestamptz (ERD §2.3 e §2.6). | DEFAULT now() | Não |
| `criado_por` | uuid | Sim | Perfil que criou o registo (ERD §2.6). | FK perfis(id) | Não |
| `atualizado_em` | timestamptz | Não | Instante da última atualização, mantido por trigger (ERD §2.6, §5.3). | DEFAULT now() | Não |
| `atualizado_por` | uuid | Sim | Perfil que fez a última atualização, mantido por trigger (ERD §2.6, §5.3). | FK perfis(id) | Não |
| `eliminado_em` | timestamptz | Sim | Eliminação lógica: instante em que foi arquivado (ERD §2.6). | - | Não |
| `eliminado_por` | uuid | Sim | Eliminação lógica: perfil que arquivou (ERD §2.6). | FK perfis(id) | Não |

Restrições de tabela:

- `unique (id, organizacao_id)`
- `unique (organizacao_id, codigo_interno)`
- `check (pais_fiscal <> 'PT' or nif is not null)`
- `check (nif is not null or id_fiscal_estrangeiro is not null)`
- `check (data_fim_relacao is null or data_inicio_relacao is null or data_fim_relacao >= data_inicio_relacao)`
- `check ((eliminado_em is null) = (eliminado_por is null))`

#### Tabela `cliente_equipa`

Descrição: Carteira: quem trabalha cada cliente. Exatamente um CC responsável ativo de cada vez.

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | uuid | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; DEFAULT gen_random_uuid() | Não |
| `organizacao_id` | uuid | Não | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | - | Não |
| `cliente_id` | uuid | Não | Por descrever | - | Não |
| `utilizador_id` | uuid | Não | Por descrever | FK perfis(id) | Não |
| `funcao` | text | Não | Por descrever | CHECK funcao in ('responsavel_cc', 'tecnico', 'apoio') | Não |
| `desde` | timestamptz | Não | Por descrever | DEFAULT now() | Não |
| `ate` | timestamptz | Sim | Por descrever | - | Não |
| `aprovado_por` | uuid | Sim | Por descrever | FK perfis(id) | Não |
| `criado_em` | timestamptz | Não | Instante de criação, timestamptz (ERD §2.3 e §2.6). | DEFAULT now() | Não |

Restrições de tabela:

- `foreign key (cliente_id, organizacao_id) references public.clientes (id, organizacao_id)`
- `check (ate is null or ate > desde)`
- `constraint cliente_equipa_um_cc exclude using gist ( cliente_id with =, tstzrange(desde, ate) with && ) where (funcao = 'responsavel_cc')`
- `constraint cliente_equipa_sem_duplicados exclude using gist ( cliente_id with =, utilizador_id with =, funcao with =, tstzrange(desde, ate) with && )`

#### Tabela `acessos_temporarios`

Descrição: Acessos temporários (substituições, auditor). Expiração verificada na própria RLS.

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | uuid | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; DEFAULT gen_random_uuid() | Não |
| `organizacao_id` | uuid | Não | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | FK organizacoes(id) | Não |
| `utilizador_id` | uuid | Não | Por descrever | FK perfis(id) | Não |
| `cliente_id` | uuid | Não | Por descrever | - | Não |
| `modulos` | text[] | Não | Por descrever | CHECK cardinality(modulos) > 0 | Não |
| `operacoes` | text[] | Não | Por descrever | CHECK operacoes <@ array['V', 'C', 'E', 'A', 'D', 'X', 'R']::text[] | Não |
| `inclui_revelacao` | boolean | Não | Por descrever | DEFAULT false | Não |
| `motivo` | text | Não | Por descrever | CHECK length(trim(motivo)) >= 10 | Sim |
| `inicio` | timestamptz | Não | Por descrever | - | Não |
| `fim` | timestamptz | Não | Por descrever | - | Não |
| `aprovado_por` | uuid | Não | Por descrever | FK perfis(id) | Não |
| `revogado_em` | timestamptz | Sim | Por descrever | - | Não |
| `revogado_por` | uuid | Sim | Por descrever | FK perfis(id) | Não |
| `criado_em` | timestamptz | Não | Instante de criação, timestamptz (ERD §2.3 e §2.6). | DEFAULT now() | Não |

Restrições de tabela:

- `foreign key (cliente_id, organizacao_id) references public.clientes (id, organizacao_id)`
- `check (fim > inicio and fim <= inicio + interval '30 days')`
- `check (aprovado_por <> utilizador_id)`
- `check (inclui_revelacao = ('R' = any (operacoes)))`

#### Tabela `cliente_perfil_fiscal`

Descrição: Perfil fiscal com vigência. Booleanos sem default de propósito: nulo = "não preenchido", e o motor levanta alerta de perfil incompleto em vez de decidir "não aplica". Valores de domínio (regime_iva, tipo_entidade, ...) validados contra campos_perfil_permitidos por trigger a implementar; lista a validar por contabilista certificado.

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | uuid | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; DEFAULT gen_random_uuid() | Não |
| `organizacao_id` | uuid | Não | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | - | Não |
| `cliente_id` | uuid | Não | Por descrever | - | Não |
| `vigente_desde` | date | Não | Por descrever | - | Não |
| `vigente_ate` | date | Sim | Por descrever | - | Não |
| `tipo_entidade` | text | Não | Por descrever | - | Não |
| `regime_iva` | text | Sim | Por descrever | - | Não |
| `regime_rendimento` | text | Sim | Por descrever | - | Não |
| `contabilidade_organizada` | boolean | Sim | Por descrever | - | Não |
| `tem_trabalhadores` | boolean | Sim | Por descrever | - | Não |
| `paga_rendimentos_com_retencao` | boolean | Sim | Por descrever | - | Não |
| `paga_nao_residentes` | boolean | Sim | Por descrever | - | Não |
| `operacoes_intracomunitarias` | boolean | Sim | Por descrever | - | Não |
| `lucro_tributavel_ano_anterior_faixa` | text | Sim | Por descrever | - | Não |
| `obrigado_inventario` | boolean | Sim | Por descrever | - | Não |
| `senhorio` | boolean | Sim | Por descrever | - | Não |
| `recebe_donativos` | boolean | Sim | Por descrever | - | Não |
| `periodo_tributacao` | text | Não | Por descrever | DEFAULT 'ano_civil' | Não |
| `cae` | text | Sim | formato e versão da CAE por validar | - | Não |
| `atributos_extra` | jsonb | Não | Por descrever | DEFAULT '{}'::jsonb | Sim |
| `motivo_alteracao` | text | Não | Por descrever | CHECK length(trim(motivo_alteracao)) > 0 | Sim |
| `estado_validacao` | text | Não | Por descrever | CHECK estado_validacao in ('por_validar', 'validada', 'rejeitada'); DEFAULT 'por_validar' | Não |
| `validado_por` | uuid | Sim | Por descrever | FK perfis(id) | Não |
| `validado_em` | timestamptz | Sim | Por descrever | - | Não |
| `criado_em` | timestamptz | Não | Instante de criação, timestamptz (ERD §2.3 e §2.6). | DEFAULT now() | Não |
| `criado_por` | uuid | Sim | Perfil que criou o registo (ERD §2.6). | FK perfis(id) | Não |

Restrições de tabela:

- `foreign key (cliente_id, organizacao_id) references public.clientes (id, organizacao_id)`
- `check (vigente_ate is null or vigente_ate >= vigente_desde)`
- `check (estado_validacao = 'por_validar' or (validado_por is not null and validado_em is not null))`
- `constraint perfil_fiscal_sem_sobreposicao exclude using gist ( cliente_id with =, daterange(vigente_desde, vigente_ate, '[]') with && ) where (estado_validacao = 'validada')`

#### Tabela `servicos`

Descrição: Por descrever

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | uuid | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; DEFAULT gen_random_uuid() | Não |
| `organizacao_id` | uuid | Não | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | FK organizacoes(id) | Não |
| `codigo` | text | Não | Por descrever | CHECK codigo ~ '^[a-z0-9_]{2,40}$' | Não |
| `nome` | text | Não | Por descrever | - | Não |
| `descricao` | text | Sim | Por descrever | - | Sim |
| `ativo` | boolean | Não | Por descrever | DEFAULT true | Não |
| `criado_em` | timestamptz | Não | Instante de criação, timestamptz (ERD §2.3 e §2.6). | DEFAULT now() | Não |

Restrições de tabela:

- `unique (organizacao_id, codigo)`

#### Tabela `contratos`

Descrição: Por descrever

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | uuid | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; DEFAULT gen_random_uuid() | Não |
| `organizacao_id` | uuid | Não | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | - | Não |
| `cliente_id` | uuid | Não | Por descrever | - | Não |
| `numero` | text | Não | Por descrever | - | Não |
| `estado` | text | Não | Por descrever | CHECK estado in ('rascunho', 'ativo', 'suspenso', 'terminado', 'cancelado'); DEFAULT 'rascunho' | Não |
| `data_inicio` | date | Não | Por descrever | - | Não |
| `data_fim` | date | Sim | Por descrever | - | Não |
| `periodicidade_faturacao` | text | Não | Por descrever | CHECK periodicidade_faturacao in ('mensal', 'trimestral', 'anual', 'pontual') | Não |
| `valor_avenca` | numeric(12,2) | Sim | Por descrever | CHECK valor_avenca >= 0 | Não |
| `moeda` | char(3) | Não | Por descrever | CHECK moeda = 'EUR'; DEFAULT 'EUR' | Não |
| `documento_id` | uuid | Sim | FK para documentos quando o contexto Documentos existir | - | Não |
| `motivo_termo` | text | Sim | Por descrever | - | Sim |
| `versao` | int | Não | Número de versão para bloqueio otimista; trigger faz versao + 1 (ERD §2.6, §5.3). | DEFAULT 1 | Não |
| `criado_em` | timestamptz | Não | Instante de criação, timestamptz (ERD §2.3 e §2.6). | DEFAULT now() | Não |
| `criado_por` | uuid | Sim | Perfil que criou o registo (ERD §2.6). | FK perfis(id) | Não |
| `atualizado_em` | timestamptz | Não | Instante da última atualização, mantido por trigger (ERD §2.6, §5.3). | DEFAULT now() | Não |
| `atualizado_por` | uuid | Sim | Perfil que fez a última atualização, mantido por trigger (ERD §2.6, §5.3). | FK perfis(id) | Não |
| `eliminado_em` | timestamptz | Sim | Eliminação lógica: instante em que foi arquivado (ERD §2.6). | - | Não |
| `eliminado_por` | uuid | Sim | Eliminação lógica: perfil que arquivou (ERD §2.6). | FK perfis(id) | Não |

Restrições de tabela:

- `foreign key (cliente_id, organizacao_id) references public.clientes (id, organizacao_id)`
- `unique (id, cliente_id)`
- `unique (organizacao_id, numero)`
- `check (data_fim is null or data_fim >= data_inicio)`
- `check (estado not in ('terminado', 'cancelado') or data_fim is not null)`

#### Tabela `contratos_servicos`

Descrição: Serviços contratados com janela de responsabilidade (entrada do motor de obrigações).

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | uuid | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; DEFAULT gen_random_uuid() | Não |
| `organizacao_id` | uuid | Não | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | FK organizacoes(id) | Não |
| `contrato_id` | uuid | Não | Por descrever | - | Não |
| `cliente_id` | uuid | Não | Por descrever | - | Não |
| `servico_id` | uuid | Não | Por descrever | FK servicos(id) | Não |
| `responsavel_desde` | date | Não | Por descrever | - | Não |
| `responsavel_ate` | date | Sim | Por descrever | - | Não |
| `valor` | numeric(12,2) | Sim | Por descrever | CHECK valor >= 0 | Não |
| `criado_em` | timestamptz | Não | Instante de criação, timestamptz (ERD §2.3 e §2.6). | DEFAULT now() | Não |

Restrições de tabela:

- `foreign key (contrato_id, cliente_id) references public.contratos (id, cliente_id)`
- `check (responsavel_ate is null or responsavel_ate >= responsavel_desde)`
- `constraint contratos_servicos_sem_sobreposicao exclude using gist ( cliente_id with =, servico_id with =, daterange(responsavel_desde, responsavel_ate, '[]') with && )`

#### Tabela `tipos_obrigacao`

Descrição: Por descrever

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | uuid | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; DEFAULT gen_random_uuid() | Não |
| `organizacao_id` | uuid | Não | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | FK organizacoes(id) | Não |
| `codigo` | text | Não | Por descrever | CHECK codigo ~ '^[A-Z0-9_]{3,40}$' | Não |
| `codigo_investigacao` | text | Sim | Por descrever | - | Não |
| `nome` | text | Não | Por descrever | - | Não |
| `entidade_destino` | text | Não | Por descrever | CHECK entidade_destino in ('at', 'ss', 'irn', 'fundos', 'interna') | Não |
| `fases` | text[] | Não | Por descrever | CHECK cardinality(fases) > 0 and fases <@ array['preparacao', 'submissao', 'aceitacao', 'paga... | Não |
| `gera_pagamento` | boolean | Não | Por descrever | DEFAULT false | Não |
| `grupo_coluna` | text | Não | Por descrever | - | Não |
| `ordem_coluna` | int | Não | Por descrever | DEFAULT 0 | Não |
| `requisitos_evidencia` | jsonb | Não | Por descrever | DEFAULT '{}'::jsonb | Não |
| `ativo` | boolean | Não | Por descrever | DEFAULT false | Não |
| `descricao` | text | Sim | Por descrever | - | Sim |
| `base_legal_resumo` | text | Sim | Por descrever | - | Não |
| `criado_em` | timestamptz | Não | Instante de criação, timestamptz (ERD §2.3 e §2.6). | DEFAULT now() | Não |

Restrições de tabela:

- `unique (organizacao_id, codigo)`
- `check (gera_pagamento = ('pagamento' = any (fases)))`

#### Tabela `tipos_obrigacao_servicos`

Descrição: Por descrever

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `tipo_obrigacao_id` | uuid | Não | Por descrever | FK tipos_obrigacao(id) | Não |
| `servico_id` | uuid | Não | Por descrever | FK servicos(id) | Não |

Restrições de tabela:

- `primary key (tipo_obrigacao_id, servico_id)`

#### Tabela `regras_obrigacao_versoes`

Descrição: Regras versionadas. A vigência é sobre o período de referência; vigencia_fim inclusiva.

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | uuid | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; DEFAULT gen_random_uuid() | Não |
| `organizacao_id` | uuid | Não | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | FK organizacoes(id) | Não |
| `tipo_obrigacao_id` | uuid | Não | Por descrever | FK tipos_obrigacao(id) | Não |
| `versao` | int | Não | Número de versão para bloqueio otimista; trigger faz versao + 1 (ERD §2.6, §5.3). | CHECK versao > 0 | Não |
| `vigencia_inicio` | date | Não | Por descrever | CHECK extract(day from vigencia_inicio) = 1 | Não |
| `vigencia_fim` | date | Sim | Por descrever | - | Não |
| `periodicidade` | text | Não | Por descrever | CHECK periodicidade in ('mensal', 'trimestral', 'anual', 'prestacoes', 'evento') | Não |
| `momento_avaliacao` | text | Não | Por descrever | CHECK momento_avaliacao in ('fim_periodo', 'inicio_periodo', 'qualquer_dia'); DEFAULT 'fim_periodo' | Não |
| `condicoes` | jsonb | Não | Por descrever | CHECK jsonb_typeof(condicoes) = 'object' | Não |
| `prazos` | jsonb | Não | Por descrever | CHECK jsonb_typeof(prazos) = 'object' | Não |
| `excecoes` | jsonb | Não | Por descrever | CHECK jsonb_typeof(excecoes) = 'array'; DEFAULT '[]'::jsonb | Não |
| `aplica_ferias_fiscais` | boolean | Não | Por descrever | DEFAULT false | Não |
| `politica_ajuste` | text | Não | Por descrever | CHECK politica_ajuste in ('nenhum', 'proximo_dia_util'); DEFAULT 'proximo_dia_util' | Não |
| `prazo_interno_defeito` | jsonb | Não | Por descrever | DEFAULT '{}'::jsonb | Não |
| `fonte_ids` | text[] | Não | Por descrever | DEFAULT '{}' | Não |
| `fonte_url` | text | Sim | Por descrever | - | Não |
| `fonte_data_consulta` | date | Sim | Por descrever | - | Não |
| `estado_validacao` | text | Não | Por descrever | CHECK estado_validacao in ('rascunho', 'validada_cc', 'publicada', 'revogada'); DEFAULT 'rascunho' | Não |
| `validado_por` | uuid | Sim | Por descrever | FK perfis(id) | Não |
| `validado_em` | timestamptz | Sim | Por descrever | - | Não |
| `publicado_por` | uuid | Sim | Por descrever | FK perfis(id) | Não |
| `publicado_em` | timestamptz | Sim | Por descrever | - | Não |
| `revogado_por` | uuid | Sim | Por descrever | FK perfis(id) | Não |
| `revogado_em` | timestamptz | Sim | Por descrever | - | Não |
| `notas_cc` | text | Sim | Por descrever | - | Sim |
| `criado_em` | timestamptz | Não | Instante de criação, timestamptz (ERD §2.3 e §2.6). | DEFAULT now() | Não |
| `criado_por` | uuid | Sim | Perfil que criou o registo (ERD §2.6). | FK perfis(id) | Não |

Restrições de tabela:

- `unique (tipo_obrigacao_id, versao)`
- `unique (id, tipo_obrigacao_id)`
- `check (vigencia_fim is null or vigencia_fim >= vigencia_inicio)`
- `check (estado_validacao = 'rascunho' or (validado_por is not null and validado_em is not null))`
- `check (estado_validacao not in ('publicada', 'revogada') or (publicado_por is not null and publicado_em is not null))`
- `check (estado_validacao <> 'revogada' or (revogado_por is not null and revogado_em is not null))`
- `constraint regras_publicadas_sem_sobreposicao exclude using gist ( tipo_obrigacao_id with =, daterange(vigencia_inicio, vigencia_fim, '[]') with && ) where (estado_validacao = 'publicada')`

#### Tabela `feriados`

Descrição: Por descrever

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | uuid | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; DEFAULT gen_random_uuid() | Não |
| `organizacao_id` | uuid | Não | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | FK organizacoes(id) | Não |
| `data` | date | Não | Por descrever | - | Não |
| `nome` | text | Não | Por descrever | - | Não |
| `ambito` | text | Não | Por descrever | CHECK ambito in ('nacional', 'municipal') | Não |
| `municipio` | text | Sim | Por descrever | - | Não |
| `fonte_url` | text | Não | Por descrever | - | Não |
| `fonte_data_consulta` | date | Não | Por descrever | - | Não |
| `confirmado_por` | uuid | Sim | Por descrever | FK perfis(id) | Não |
| `criado_em` | timestamptz | Não | Instante de criação, timestamptz (ERD §2.3 e §2.6). | DEFAULT now() | Não |

Restrições de tabela:

- `check ((ambito = 'nacional') = (municipio is null))`
- `unique nulls not distinct (organizacao_id, data, ambito, municipio)`

#### Tabela `prorrogacoes`

Descrição: Por descrever

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | uuid | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; DEFAULT gen_random_uuid() | Não |
| `organizacao_id` | uuid | Não | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | FK organizacoes(id) | Não |
| `periodos_codigo` | text[] | Não | Por descrever | CHECK cardinality(periodos_codigo) > 0 | Não |
| `fases` | text[] | Não | Por descrever | CHECK cardinality(fases) > 0 and fases <@ array['submissao', 'pagamento']::text[] | Não |
| `nova_data` | date | Não | Por descrever | - | Não |
| `sem_penalidade` | boolean | Não | Por descrever | DEFAULT true | Não |
| `ambito` | text | Não | Por descrever | CHECK ambito in ('nacional', 'municipios', 'tipo_sujeito'); DEFAULT 'nacional' | Não |
| `municipios` | text[] | Não | Por descrever | DEFAULT '{}' | Não |
| `filtro_sujeito` | jsonb | Sim | Por descrever | - | Não |
| `manter_prazo_interno` | boolean | Não | Por descrever | DEFAULT false | Não |
| `despacho_numero` | text | Não | Por descrever | - | Não |
| `despacho_data` | date | Não | Por descrever | - | Não |
| `fonte_url` | text | Não | Por descrever | - | Não |
| `fonte_data_consulta` | date | Não | Por descrever | - | Não |
| `estado` | text | Não | Por descrever | CHECK estado in ('rascunho', 'validada', 'revogada'); DEFAULT 'rascunho' | Não |
| `registado_por` | uuid | Não | Por descrever | FK perfis(id) | Não |
| `validado_por` | uuid | Sim | Por descrever | FK perfis(id) | Não |
| `validado_em` | timestamptz | Sim | Por descrever | - | Não |
| `revogado_por` | uuid | Sim | Por descrever | FK perfis(id) | Não |
| `revogado_em` | timestamptz | Sim | Por descrever | - | Não |
| `motivo_revogacao` | text | Sim | Por descrever | - | Sim |
| `criado_em` | timestamptz | Não | Instante de criação, timestamptz (ERD §2.3 e §2.6). | DEFAULT now() | Não |

Restrições de tabela:

- `check (ambito <> 'municipios' or cardinality(municipios) > 0)`
- `check (ambito <> 'tipo_sujeito' or filtro_sujeito is not null)`
- `check (estado <> 'validada' or (validado_por is not null and validado_em is not null))`
- `check (estado <> 'revogada' or (revogado_por is not null and revogado_em is not null and motivo_revogacao is not null))`

#### Tabela `prorrogacoes_tipos_obrigacao`

Descrição: Por descrever

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `prorrogacao_id` | uuid | Não | Por descrever | FK prorrogacoes(id) | Não |
| `tipo_obrigacao_id` | uuid | Não | Por descrever | FK tipos_obrigacao(id) | Não |

Restrições de tabela:

- `primary key (prorrogacao_id, tipo_obrigacao_id)`

#### Tabela `obrigacoes_instancias`

Descrição: 5. Instâncias de obrigação (mapa mensal) Chave natural: cliente + tipo + período (decisão 1). Versão da regra é coluna. 9 estados persistidos; "Em atraso" é derivado na vista obrigacoes_mapa (decisão 2).

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | uuid | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; DEFAULT gen_random_uuid() | Não |
| `organizacao_id` | uuid | Não | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | - | Não |
| `cliente_id` | uuid | Não | Por descrever | - | Não |
| `tipo_obrigacao_id` | uuid | Não | Por descrever | - | Não |
| `regra_versao_id` | uuid | Não | Versão da regra que gerou a instância; fora da chave natural (ERD §1). | - | Não |
| `periodo_codigo` | text | Não | Por descrever | CHECK periodo_codigo ~ '^([0-9]{4}(-([0-9]{2}\|T[1-4]\|P[1-9]))?\|EV-[0-9a-f-]{36})$' | Não |
| `periodo_inicio` | date | Não | Por descrever | - | Não |
| `periodo_fim` | date | Não | Por descrever | - | Não |
| `evento_origem_id` | uuid | Sim | Por descrever | - | Não |
| `estado` | text | Não | Por descrever | CHECK estado in ( 'nao_aplicavel', 'pendente', 'aguarda_documentacao', 'em_execucao', 'em_rev...; DEFAULT 'pendente' | Não |
| `estado_antes_bloqueio` | text | Sim | Por descrever | CHECK estado_antes_bloqueio in ( 'pendente', 'aguarda_documentacao', 'em_execucao', 'em_revis... | Não |
| `motivo_bloqueio_categoria` | text | Sim | Por descrever | CHECK motivo_bloqueio_categoria in ('acesso', 'informacao_cliente', 'pagamento_honorarios', '... | Não |
| `motivo_estado` | text | Sim | Por descrever | - | Sim |
| `responsavel_id` | uuid | Sim | Por descrever | FK perfis(id) | Não |
| `revisor_id` | uuid | Sim | Por descrever | FK perfis(id) | Não |
| `origem` | text | Não | Por descrever | CHECK origem in ('motor', 'onboarding', 'manual', 'migracao'); DEFAULT 'motor' | Não |
| `periodo_misto` | boolean | Não | Por descrever | DEFAULT false | Não |
| `cliente_inativo` | boolean | Não | Por descrever | DEFAULT false | Não |
| `prazo_legal_proximo` | date | Sim | Por descrever | - | Não |
| `prazo_interno_proximo` | date | Sim | Por descrever | - | Não |
| `prazo_interno_manual` | date | Sim | Por descrever | - | Não |
| `submetida_fora_prazo` | boolean | Sim | Por descrever | - | Não |
| `concluida_em` | timestamptz | Sim | Por descrever | - | Não |
| `ciclo` | int | Não | Por descrever | CHECK ciclo > 0; DEFAULT 1 | Não |
| `versao` | int | Não | Número de versão para bloqueio otimista; trigger faz versao + 1 (ERD §2.6, §5.3). | DEFAULT 1 | Não |
| `lote_importacao_id` | uuid | Sim | Lote de importação de origem (ERD §2.6, MIGRATION_STRATEGY.md). | - | Não |
| `criado_em` | timestamptz | Não | Instante de criação, timestamptz (ERD §2.3 e §2.6). | DEFAULT now() | Não |
| `atualizado_em` | timestamptz | Não | Instante da última atualização, mantido por trigger (ERD §2.6, §5.3). | DEFAULT now() | Não |
| `atualizado_por` | uuid | Sim | Perfil que fez a última atualização, mantido por trigger (ERD §2.6, §5.3). | FK perfis(id) | Não |

Restrições de tabela:

- `foreign key (cliente_id, organizacao_id) references public.clientes (id, organizacao_id)`
- `foreign key (regra_versao_id, tipo_obrigacao_id) references public.regras_obrigacao_versoes (id, tipo_obrigacao_id)`
- `unique (cliente_id, tipo_obrigacao_id, periodo_codigo)`
- `unique (id, cliente_id)`
- `check (periodo_fim >= periodo_inicio)`
- `check ((estado = 'bloqueada') = (estado_antes_bloqueio is not null))`
- `check (estado <> 'bloqueada' or motivo_bloqueio_categoria is not null)`
- `check ((estado = 'concluida') = (concluida_em is not null))`

#### Tabela `obrigacoes_fases`

Descrição: Fases como linhas. prazo_legal_efetivo e origem_prazo são colunas geradas (prorrogação > oficial > calculado), o que elimina divergências por escrita manual.

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | uuid | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; DEFAULT gen_random_uuid() | Não |
| `organizacao_id` | uuid | Não | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | FK organizacoes(id) | Não |
| `obrigacao_id` | uuid | Não | Por descrever | - | Não |
| `cliente_id` | uuid | Não | Por descrever | - | Não |
| `fase` | text | Não | Por descrever | CHECK fase in ('preparacao', 'submissao', 'aceitacao', 'pagamento') | Não |
| `estado_fase` | text | Não | Por descrever | - | Não |
| `janela_abertura` | date | Sim | Por descrever | - | Não |
| `prazo_calculado` | date | Sim | Por descrever | - | Não |
| `prazo_oficial` | date | Sim | Por descrever | - | Não |
| `prazo_prorrogado` | date | Sim | Por descrever | - | Não |
| `prazo_legal_efetivo` | date | Sim | Coluna gerada: coalesce(prazo_prorrogado, prazo_oficial, prazo_calculado) (ERD §5.2). | Coluna gerada | Não |
| `origem_prazo` | text | Não | Coluna gerada: indica qual dos três prazos foi usado no prazo legal efetivo (ERD §5.2). | Coluna gerada | Não |
| `prorrogacao_id` | uuid | Sim | Por descrever | FK prorrogacoes(id) | Não |
| `prazo_interno` | date | Sim | Por descrever | - | Não |
| `realizada_em` | timestamptz | Sim | Por descrever | - | Não |
| `realizada_por` | uuid | Sim | Por descrever | FK perfis(id) | Não |
| `valor` | numeric(12,2) | Sim | Por descrever | CHECK valor >= 0 | Não |
| `referencia_pagamento` | text | Sim | Por descrever | - | Não |
| `observacoes` | text | Sim | Por descrever | - | Sim |
| `criado_em` | timestamptz | Não | Instante de criação, timestamptz (ERD §2.3 e §2.6). | DEFAULT now() | Não |
| `atualizado_em` | timestamptz | Não | Instante da última atualização, mantido por trigger (ERD §2.6, §5.3). | DEFAULT now() | Não |

Restrições de tabela:

- `foreign key (obrigacao_id, cliente_id) references public.obrigacoes_instancias (id, cliente_id)`
- `unique (obrigacao_id, fase)`
- `check ((prazo_prorrogado is null) = (prorrogacao_id is null))`
- `check (valor is null or fase = 'pagamento')`
- `check ( (fase = 'preparacao' and estado_fase in ('por_iniciar', 'em_curso', 'concluida')) or (fase = 'submissao' and estado_fase in ('por_submeter', 'submetida', 'dispensada')) or (fase = 'aceitacao' and estado_fase i...`

#### Tabela `obrigacoes_transicoes_permitidas`

Descrição: Configuração global das transições permitidas ('*' = qualquer estado não terminal; 'anterior' = regressar a estado_antes_bloqueio).

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `de` | text | Não | Por descrever | - | Não |
| `para` | text | Não | Por descrever | - | Não |
| `operacao` | text | Não | Por descrever | CHECK operacao in ('V', 'C', 'E', 'A', 'D', 'X', 'R') | Não |
| `requer_motivo` | boolean | Não | Por descrever | DEFAULT false | Não |
| `requer_evidencia` | boolean | Não | Por descrever | DEFAULT false | Não |
| `automatica_permitida` | boolean | Não | Por descrever | DEFAULT false | Não |

Restrições de tabela:

- `primary key (de, para)`

#### Tabela `obrigacoes_transicoes`

Descrição: Histórico append-only de cada instância (transições, prazos, fases, atrasos).

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | bigint | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; Coluna gerada | Não |
| `organizacao_id` | uuid | Não | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | FK organizacoes(id) | Não |
| `obrigacao_id` | uuid | Não | Por descrever | - | Não |
| `cliente_id` | uuid | Não | Por descrever | - | Não |
| `tipo_evento` | text | Não | Por descrever | CHECK tipo_evento in ( 'gerada', 'transicao', 'prazo_alterado', 'fase_registada', 'entrou_em_... | Não |
| `de` | text | Sim | Por descrever | - | Não |
| `para` | text | Sim | Por descrever | - | Não |
| `fase` | text | Sim | Por descrever | CHECK fase in ('preparacao', 'submissao', 'aceitacao', 'pagamento') | Não |
| `prazo_anterior` | date | Sim | Por descrever | - | Não |
| `prazo_novo` | date | Sim | Por descrever | - | Não |
| `tipo_atraso` | text | Sim | Por descrever | CHECK tipo_atraso in ('legal', 'interno') | Não |
| `motivo` | text | Sim | Por descrever | - | Sim |
| `autor_id` | uuid | Sim | Por descrever | FK perfis(id) | Não |
| `execucao_job_id` | uuid | Sim | Por descrever | - | Não |
| `ciclo` | int | Não | Por descrever | DEFAULT 1 | Não |
| `ocorrido_em` | timestamptz | Não | Por descrever | DEFAULT now() | Não |

Restrições de tabela:

- `foreign key (obrigacao_id, cliente_id) references public.obrigacoes_instancias (id, cliente_id)`
- `check (tipo_evento <> 'entrou_em_atraso' or (tipo_atraso is not null and prazo_novo is not null))`

#### Tabela `acessos_referencias`

Descrição: 6. Cofre de acessos: só referências ao gestor externo e metadados (decisão 3). Nenhuma coluna guarda senha, utilizador de login ou outro segredo.

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | uuid | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; DEFAULT gen_random_uuid() | Não |
| `organizacao_id` | uuid | Não | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | - | Não |
| `cliente_id` | uuid | Não | Por descrever | - | Não |
| `plataforma` | text | Não | Por descrever | CHECK plataforma in ('at', 'ss_direta', 'faturacao', 'banco', 'outro') | Não |
| `plataforma_detalhe` | text | Sim | Por descrever | CHECK length(plataforma_detalhe) <= 80 | Não |
| `tipo_acesso` | text | Não | Por descrever | CHECK tipo_acesso in ( 'nomeacao_cc', 'representacao_ss', 'autorizacao_at', 'subutilizador_at... | Não |
| `titular_gabinete_id` | uuid | Sim | Por descrever | FK perfis(id) | Não |
| `gestor_externo` | text | Sim | Por descrever | CHECK gestor_externo in ('bitwarden', '1password', 'outro') | Não |
| `ref_externa` | text | Sim | Por descrever | CHECK ref_externa ~ '^[A-Za-z0-9:/_.#-]{1,200}$' | Não |
| `ambito` | text | Sim | Por descrever | CHECK length(ambito) <= 200 | Não |
| `valido_ate` | date | Sim | Por descrever | - | Não |
| `ultima_rotacao` | date | Sim | Por descrever | - | Não |
| `consentimento_documento_id` | uuid | Sim | FK para documentos quando o contexto Documentos existir | - | Não |
| `estado` | text | Não | Por descrever | CHECK estado in ('ativo', 'a_migrar_para_delegacao', 'revogado'); DEFAULT 'ativo' | Não |
| `revogado_em` | timestamptz | Sim | Por descrever | - | Não |
| `versao` | int | Não | Número de versão para bloqueio otimista; trigger faz versao + 1 (ERD §2.6, §5.3). | DEFAULT 1 | Não |
| `criado_em` | timestamptz | Não | Instante de criação, timestamptz (ERD §2.3 e §2.6). | DEFAULT now() | Não |
| `criado_por` | uuid | Sim | Perfil que criou o registo (ERD §2.6). | FK perfis(id) | Não |
| `atualizado_em` | timestamptz | Não | Instante da última atualização, mantido por trigger (ERD §2.6, §5.3). | DEFAULT now() | Não |
| `atualizado_por` | uuid | Sim | Perfil que fez a última atualização, mantido por trigger (ERD §2.6, §5.3). | FK perfis(id) | Não |

Restrições de tabela:

- `foreign key (cliente_id, organizacao_id) references public.clientes (id, organizacao_id)`
- `unique (id, cliente_id)`
- `check (tipo_acesso <> 'segredo_externo' or (gestor_externo is not null and ref_externa is not null))`
- `check ((estado = 'revogado') = (revogado_em is not null))`

#### Tabela `acessos_pedidos_revelacao`

Descrição: Registo append-only de cada pedido de revelação feito no ERP (a revelação acontece no gestor externo).

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | uuid | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; DEFAULT gen_random_uuid() | Não |
| `organizacao_id` | uuid | Não | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | FK organizacoes(id) | Não |
| `cliente_id` | uuid | Não | Por descrever | - | Não |
| `acesso_referencia_id` | uuid | Não | Por descrever | - | Não |
| `utilizador_id` | uuid | Não | Por descrever | FK perfis(id) | Não |
| `justificacao_tipo` | text | Não | Por descrever | CHECK justificacao_tipo in ('obrigacao', 'tarefa', 'outro') | Não |
| `obrigacao_id` | uuid | Sim | Por descrever | FK obrigacoes_instancias(id) | Não |
| `tarefa_id` | uuid | Sim | FK para tarefas quando o contexto Trabalho existir | - | Não |
| `justificacao_texto` | text | Sim | Por descrever | - | Sim |
| `sessao_aal` | text | Não | Por descrever | - | Não |
| `mfa_verificado_em` | timestamptz | Sim | Por descrever | - | Não |
| `ip` | inet | Sim | Por descrever | - | Sim |
| `resultado` | text | Não | Por descrever | CHECK resultado in ('ligacao_apresentada', 'recusado', 'aguarda_acesso_temporario') | Não |
| `acesso_temporario_id` | uuid | Sim | Por descrever | FK acessos_temporarios(id) | Não |
| `criado_em` | timestamptz | Não | Instante de criação, timestamptz (ERD §2.3 e §2.6). | DEFAULT now() | Não |

Restrições de tabela:

- `foreign key (acesso_referencia_id, cliente_id) references public.acessos_referencias (id, cliente_id)`
- `check (justificacao_tipo <> 'obrigacao' or obrigacao_id is not null)`
- `check (justificacao_tipo <> 'tarefa' or tarefa_id is not null)`
- `check (justificacao_tipo <> 'outro' or length(trim(justificacao_texto)) >= 10)`
- `check (resultado <> 'ligacao_apresentada' or sessao_aal = 'aal2')`

#### Tabela `portal_membros`

Descrição: Por descrever

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | uuid | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; DEFAULT gen_random_uuid() | Não |
| `organizacao_id` | uuid | Não | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | - | Não |
| `cliente_id` | uuid | Não | Por descrever | - | Não |
| `utilizador_id` | uuid | Não | Por descrever | FK auth.users(id) | Não |
| `papel` | text | Não | Por descrever | CHECK papel in ('PA', 'PU') | Não |
| `permissoes` | jsonb | Não | Por descrever | DEFAULT '{}'::jsonb | Não |
| `ativo` | boolean | Não | Por descrever | DEFAULT true | Não |
| `convidado_por` | uuid | Sim | Por descrever | - | Não |
| `criado_em` | timestamptz | Não | Instante de criação, timestamptz (ERD §2.3 e §2.6). | DEFAULT now() | Não |
| `desativado_em` | timestamptz | Sim | Por descrever | - | Não |

Restrições de tabela:

- `foreign key (cliente_id, organizacao_id) references public.clientes (id, organizacao_id)`
- `unique (cliente_id, utilizador_id)`
- `check (ativo = (desativado_em is null))`

#### Tabela `auditoria_eventos`

Descrição: 8. Auditoria de negócio (append-only, escrita por trigger ou RPC na mesma transação) Sem FK para clientes: o registo tem de sobreviver à eliminação definitiva do cliente.

| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |
|---|---|---|---|---|---|
| `id` | bigint | Não | Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity. | PK; Coluna gerada | Não |
| `organizacao_id` | uuid | Não | Organização (gabinete) a que o registo pertence (ERD §2.6 e §3). | - | Não |
| `ocorrido_em` | timestamptz | Não | Por descrever | DEFAULT now() | Não |
| `ator_id` | uuid | Sim | Por descrever | - | Não |
| `ator_tipo` | text | Não | Por descrever | CHECK ator_tipo in ('equipa', 'portal', 'sistema', 'job') | Não |
| `acao` | text | Não | Por descrever | CHECK acao ~ '^[a-z_]{3,40}$' | Não |
| `modulo` | text | Sim | Por descrever | CHECK modulo ~ '^M[0-9]{2}$' | Não |
| `objeto_tabela` | text | Não | Por descrever | - | Não |
| `objeto_id` | text | Sim | Por descrever | - | Não |
| `cliente_id` | uuid | Sim | Por descrever | - | Não |
| `campos_alterados` | text[] | Sim | Por descrever | - | Não |
| `antes` | jsonb | Sim | Por descrever | - | Sim |
| `depois` | jsonb | Sim | Por descrever | - | Sim |
| `motivo` | text | Sim | Por descrever | - | Sim |
| `ip` | inet | Sim | Por descrever | - | Sim |
| `pedido_id` | text | Sim | Por descrever | - | Não |
| `sessao_aal` | text | Sim | Por descrever | - | Não |
| `classe_retencao` | text | Não | Por descrever | CHECK classe_retencao in ('seguranca_2a', 'relacao_mais_2a'); DEFAULT 'seguranca_2a' | Não |

## Decisões pendentes para o Luiz

1. Aprovar a heurística de classificação da secção 4 como base provisória, ou pedir revisão por quem assegura a proteção de dados antes de usar o dicionário no registo de tratamentos.
2. Confirmar se a ligação de colaboradores via `perfis` (criado_por, utilizador_id) deve ser classificada como dado pessoal indireto no registo de tratamentos.
3. Autorizar a redação das descrições «Por descrever» pelo autor do esboço (A07) ou pela equipa técnica quando as migrations definitivas existirem, em vez de as redigir agora sem fonte.
