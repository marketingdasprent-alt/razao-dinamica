Estado: Proposto

# Modelo de dados do Razão Dinâmica ERP: diagramas, integridade, RLS e migração (RD-01, agente A07)

Autor: A07 Database Architect. Data: 2026-12-09.
Complementos: `DATA_DICTIONARY.md` (tabela a tabela) e `schema-preliminar.sql` (esboço indicativo do MVP, não é migration).

Base de leitura: `00_PROJECT_MANAGEMENT/RD-01_BRIEF.md`; `OBLIGATIONS_ENGINE_DESIGN.md` (A10, secções 2 a 5 e 13, citado "A10 §n"); `ARCHITECTURE_PROPOSAL.md` e `ADR/` (A06, citado "A06 §n" e "ADR-0nn"); `05_SECURITY_COMPLIANCE/ACCESS_CONTROL_MATRIX.md`, `CREDENTIAL_VAULT_DESIGN.md`, `GDPR_ASSESSMENT.md`, `SECURITY_ARCHITECTURE.md` (A08); `01_DISCOVERY/CURRENT_STATE_ANALYSIS.md` (A01); `08_DATA_MIGRATION/EXCEL_FIELD_MAPPING.md` e `MIGRATION_STRATEGY.md` (A05).

Este documento não introduz afirmações externas novas, pelo que não há entradas para `01_DISCOVERY/SOURCES.md`. Prazos fiscais e de conservação vêm dos documentos citados, onde têm fonte. O conteúdo dos três Excel continua indisponível; nenhuma coluna aqui foi deduzida deles.

## 1. Resumo

| Tema | Decisão | Marca |
|---|---|---|
| Âmbito | 75 tabelas no modelo-alvo (74 novas e `perfis` estendida) em 11 domínios, mais as 4 tabelas do CRM que ficam como estão (`leads`, `notas`, `whatsapp_mensagens`, `eventos_leads`). O esboço SQL cobre 26 tabelas novas do MVP e a extensão de `perfis` | [Proposta] |
| Chave natural da instância de obrigação | `unique (cliente_id, tipo_obrigacao_id, periodo_codigo)`; a versão da regra é a coluna `regra_versao_id` | [Decisão aprovada] (orquestração, decisão 1) |
| Estados do mapa | 9 estados persistidos; "Em atraso" derivado na vista `obrigacoes_mapa` a partir de prazos e estado | [Decisão aprovada] (orquestração, decisão 2) |
| Cofre de acessos | Só referências ao gestor externo e metadados; nenhuma coluna para senhas nem identificadores de login | [Decisão aprovada] (orquestração, decisão 3) |
| CRM atual | Evolução aditiva: `perfis` e `leads` continuam; `clientes.lead_origem_id` liga a conversão de lead em cliente | [Decisão aprovada] (orquestração, decisão 4) |
| Multi-organização | `organizacao_id` desde o início em todas as tabelas de negócio | [Proposta] (recomendação deste documento) |
| Dinheiro | `numeric(12,2)` em euros | [Proposta] |
| Domínios de valores | `text` com `CHECK` (ou tabela de catálogo) em vez de tipos `enum` | [Proposta] |
| Vigências | Colunas `desde`/`ate` com restrições de exclusão GiST (`btree_gist`) | [Proposta] |
| RLS | Ativa em todas as tabelas desde a criação; política restritiva transversal de sessão de equipa (`aal2`) mais políticas permissivas por permissão e carteira; portal isolado por cliente | [Proposta] |
| Funções de autorização | Schema privado único `erp_private` (o `crm_private` atual fica intocado) | [Proposta] |

## 2. Convenções

1. Nomes em snake_case PT-PT, tabelas no plural, ligações `a_b`. Tabelas expostas em `public` (A06 §5.2, regra 2); funções privilegiadas em `erp_private`, fora da Data API.
2. Identificadores: `uuid` com `gen_random_uuid()`. Históricos append-only de grande volume (`obrigacoes_transicoes`, `auditoria_eventos`) usam `bigint generated always as identity`, mais compacto e com ordem natural de inserção.
3. Datas: `date` para factos do calendário fiscal e contratual (períodos, prazos, vigências de perfil e de contrato); `timestamptz` para instantes (criação, transições, validações, acessos). O "hoje" de negócio é sempre `erp_private.hoje_lisboa()`, nunca `current_date` (A10 §5.4.1).
4. Dinheiro: `numeric(12,2)`, moeda EUR, `CHECK (valor >= 0)` onde não há valores negativos legítimos. Justificação: (a) aritmética decimal exata no Postgres, sem erros de arredondamento de vírgula flutuante; (b) os valores chegam e saem já com duas casas (software de faturação certificado, guias de pagamento), sem conversões; (c) agregações de rentabilidade e conta corrente fazem-se em SQL, onde `numeric` é natural; (d) o limite de 9 999 999 999,99 EUR cobre largamente honorários e impostos de um gabinete. Alternativa em cêntimos (`bigint`): útil quando o cálculo vive no JavaScript, mas obriga a converter em cada ecrã, exportação Excel e relatório, e o PostgREST devolve `numeric` sem perda de precisão para estes valores [Proposta].
5. Domínios de valores (estados, tipos) em `text` com `CHECK` ou, quando configuráveis pelo gabinete, em tabela de catálogo. Motivo: remover valores de um `enum` exige recriar o tipo, e vários domínios (regimes, estados de fase) vão mudar depois da validação pelo contabilista certificado (CC). O `enum lead_estado` do CRM mantém-se.
6. Colunas padrão (detalhe em `DATA_DICTIONARY.md` §2): base (`id`, `organizacao_id`, `criado_em`, `criado_por`), atualização (`atualizado_em`, `atualizado_por`, `versao` para bloqueio otimista, já usado no CRM), eliminação lógica (`eliminado_em`, `eliminado_por`), importação (`lote_importacao_id`, `origem_importacao`, de `MIGRATION_STRATEGY.md`).
7. FK compostas com o contexto: tabelas filhas de `clientes` referenciam `(cliente_id, organizacao_id)`, e as filhas de `obrigacoes_instancias` referenciam `(obrigacao_id, cliente_id)`. Isto impede, por restrição, que uma linha aponte para um cliente de outra organização ou que uma fase aponte para a obrigação de outro cliente, e permite desnormalizar `cliente_id` para RLS rápida.

## 3. Multi-organização

[Proposta] Recomendação: `organizacao_id uuid not null` desde a primeira migration em todas as tabelas de negócio, com uma única organização no arranque.

| Critério | Com `organizacao_id` desde o início | Sem coluna, acrescentar mais tarde |
|---|---|---|
| Custo agora | Uma coluna, um índice composto e uma condição nas políticas | Nenhum |
| Custo depois | Nenhum | Backfill em todas as tabelas, reescrever todas as políticas RLS, unicidades (`nif`, `codigo`) passam a compostas, risco de fuga entre organizações durante a transição |
| Segregação | Testável já (testes de RLS com duas organizações sintéticas) | Só quando for preciso, sob pressão |
| Casos plausíveis | Segundo gabinete, empresa do grupo, ambiente de formação com dados sintéticos no mesmo projeto [Hipótese] | |

Regras:
- `perfis.organizacao_id` define a organização do utilizador de equipa; `erp_private.organizacao_atual()` lê-a. Um utilizador pertence a uma organização (multi-organização por utilizador fica fora do âmbito).
- Catálogos do motor (`tipos_obrigacao`, `regras_obrigacao_versoes`, `feriados`, `prorrogacoes`, `servicos`) são por organização, porque a validação por CC é responsabilidade de cada gabinete. Catálogos de sistema sem dados de negócio (`permissoes`, `obrigacoes_transicoes_permitidas`, `tipos_evento_notificacao`) são globais.
- O portal herda a organização do cliente a que o membro está ligado.

## 4. Diagramas por domínio

Os diagramas mostram as colunas de chave e as que definem relações ou regras; o detalhe completo está no dicionário. Tabelas de outro domínio aparecem só com a chave.

### 4.1 Identidade e permissões

```mermaid
erDiagram
  organizacoes ||--o{ perfis : "organizacao_id"
  organizacoes ||--o{ configuracoes_organizacao : "chave"
  organizacoes ||--o{ papeis : "define"
  papeis ||--o{ papeis_permissoes : "concede"
  permissoes ||--o{ papeis_permissoes : "em"
  perfis ||--o{ utilizador_papeis : "tem"
  papeis ||--o{ utilizador_papeis : "atribuido"
  perfis ||--o{ cliente_equipa : "carteira"
  clientes ||--o{ cliente_equipa : "equipa"
  perfis ||--o{ acessos_temporarios : "beneficiario"
  clientes ||--o{ acessos_temporarios : "ambito"
  organizacoes {
    uuid id PK
    text nome
    text nif "validado"
    text estado
  }
  perfis {
    uuid id PK "= auth.users.id (CRM)"
    text papel "admin | gestor (CRM, mantido)"
    bool ativo
    bool exigir_troca_senha
    uuid organizacao_id FK "novo"
    text sigla "novo"
  }
  papeis {
    uuid id PK
    uuid organizacao_id FK
    text codigo UK "AD SG CC TC AF AU"
  }
  permissoes {
    uuid id PK
    text modulo UK "M01 a M22"
    text operacao UK "V C E A D X R"
  }
  papeis_permissoes {
    uuid papel_id PK
    uuid permissao_id PK
    text ambito "todos carteira proprios metadados"
  }
  utilizador_papeis {
    uuid id PK
    uuid utilizador_id FK
    uuid papel_id FK
    timestamptz desde
    timestamptz ate "EXCLUDE sobreposicao"
  }
  cliente_equipa {
    uuid id PK
    uuid cliente_id FK
    uuid utilizador_id FK
    text funcao "responsavel_cc tecnico apoio"
    timestamptz desde
    timestamptz ate "EXCLUDE um CC ativo"
  }
  acessos_temporarios {
    uuid id PK
    uuid utilizador_id FK
    uuid cliente_id FK
    text_array modulos
    text_array operacoes
    timestamptz inicio
    timestamptz fim "max 30 dias"
    uuid aprovado_por FK
  }
  configuracoes_organizacao {
    uuid organizacao_id PK
    text chave PK
    jsonb valor
  }
```

### 4.2 Clientes e fiscal

```mermaid
erDiagram
  organizacoes ||--o{ clientes : "organizacao_id"
  leads |o--o| clientes : "lead_origem_id (conversao)"
  clientes ||--o{ cliente_perfil_fiscal : "vigencias"
  clientes ||--o{ cliente_contactos : "contactos"
  clientes ||--o{ cliente_contas_bancarias : "contas"
  clientes ||--o{ clientes_etiquetas : "etiquetado"
  etiquetas ||--o{ clientes_etiquetas : "aplicada"
  leads ||--o{ notas : "CRM"
  leads ||--o{ whatsapp_mensagens : "CRM"
  leads ||--o{ eventos_leads : "CRM"
  clientes {
    uuid id PK
    uuid organizacao_id FK
    text codigo_interno UK
    text nif "UK parcial, nif_valido()"
    text tipo_pessoa
    text estado
    uuid lead_origem_id FK "UK"
    timestamptz eliminado_em
  }
  cliente_perfil_fiscal {
    uuid id PK
    uuid cliente_id FK
    date vigente_desde
    date vigente_ate "EXCLUDE entre validadas"
    text tipo_entidade
    text regime_iva
    text regime_rendimento
    bool tem_trabalhadores "nulo = por preencher"
    text estado_validacao
    uuid validado_por FK
  }
  cliente_contactos {
    uuid id PK
    uuid cliente_id FK
    text nome
    text funcao
    text email
    bool principal
  }
  cliente_contas_bancarias {
    uuid id PK
    uuid cliente_id FK
    text iban_mascarado
    text banco
  }
  etiquetas {
    uuid id PK
    text nome UK
  }
  clientes_etiquetas {
    uuid cliente_id PK
    uuid etiqueta_id PK
  }
  leads {
    uuid id PK "CRM, inalterada"
    lead_estado estado
    uuid atribuido_a FK
  }
```

### 4.3 Contratos e honorários

```mermaid
erDiagram
  clientes ||--o{ contratos : "cliente_id"
  contratos ||--|{ contratos_servicos : "linhas"
  servicos ||--o{ contratos_servicos : "servico_id"
  contratos_servicos ||--o{ honorarios_lancamentos : "origem"
  clientes ||--o{ honorarios_lancamentos : "cliente_id"
  faturas_referencias ||--o{ honorarios_lancamentos : "faturado em"
  clientes ||--o{ faturas_referencias : "cliente_id"
  faturas_referencias ||--o{ recebimentos : "liquidada por"
  servicos {
    uuid id PK
    text codigo UK
    text nome
  }
  contratos {
    uuid id PK
    uuid cliente_id FK
    text numero UK
    text estado
    date data_inicio
    date data_fim
    numeric valor_avenca "12,2"
  }
  contratos_servicos {
    uuid id PK
    uuid contrato_id FK
    uuid cliente_id FK
    uuid servico_id FK
    date responsavel_desde
    date responsavel_ate "EXCLUDE por cliente e servico"
    numeric valor
  }
  honorarios_lancamentos {
    uuid id PK
    uuid cliente_id FK
    uuid contrato_servico_id FK
    text periodo_codigo
    numeric valor
    text estado "previsto faturado anulado"
  }
  faturas_referencias {
    uuid id PK
    uuid cliente_id FK
    text numero_documento UK "do software certificado"
    date data_documento
    numeric valor_total
    numeric valor_em_divida
  }
  recebimentos {
    uuid id PK
    uuid fatura_referencia_id FK
    date data
    numeric valor
  }
```

### 4.4 Motor de obrigações

```mermaid
erDiagram
  tipos_obrigacao ||--o{ regras_obrigacao_versoes : "versoes"
  tipos_obrigacao ||--o{ tipos_obrigacao_servicos : "coberto por"
  servicos ||--o{ tipos_obrigacao_servicos : "cobre"
  tipos_obrigacao ||--o{ prazos_oficiais : "datas oficiais"
  tipos_obrigacao ||--o{ prazos_internos_config : "prazo interno"
  prorrogacoes ||--|{ prorrogacoes_tipos_obrigacao : "abrange"
  tipos_obrigacao ||--o{ prorrogacoes_tipos_obrigacao : "abrangido"
  clientes ||--o{ obrigacoes_instancias : "cliente_id"
  tipos_obrigacao ||--o{ obrigacoes_instancias : "tipo"
  regras_obrigacao_versoes ||--o{ obrigacoes_instancias : "regra usada (coluna)"
  obrigacoes_instancias ||--|{ obrigacoes_fases : "fases"
  prorrogacoes |o--o{ obrigacoes_fases : "prazo_prorrogado"
  obrigacoes_instancias ||--o{ obrigacoes_transicoes : "historico"
  obrigacoes_instancias ||--o{ obrigacoes_evidencias : "evidencias"
  documentos_versoes ||--o{ obrigacoes_evidencias : "ficheiro"
  obrigacoes_instancias |o--o{ alertas_motor : "alertas"
  perfis ||--o{ vistas_mapa : "vistas"
  tipos_obrigacao {
    uuid id PK
    text codigo UK
    text_array fases
    text grupo_coluna
    int ordem_coluna
    bool ativo
  }
  regras_obrigacao_versoes {
    uuid id PK
    uuid tipo_obrigacao_id FK
    int versao UK
    date vigencia_inicio
    date vigencia_fim "EXCLUDE entre publicadas"
    jsonb condicoes
    jsonb prazos
    text estado_validacao
  }
  obrigacoes_instancias {
    uuid id PK
    uuid cliente_id FK "UK natural"
    uuid tipo_obrigacao_id FK "UK natural"
    text periodo_codigo "UK natural"
    uuid regra_versao_id FK "fora da chave"
    text estado "9 valores"
    date prazo_legal_proximo
    date prazo_interno_proximo
    int versao
    int ciclo
  }
  obrigacoes_fases {
    uuid id PK
    uuid obrigacao_id FK
    text fase UK
    text estado_fase
    date prazo_calculado
    date prazo_oficial
    date prazo_prorrogado
    date prazo_legal_efetivo "gerada"
    date prazo_interno
  }
  obrigacoes_transicoes {
    bigint id PK
    uuid obrigacao_id FK
    text tipo_evento
    text de
    text para
    text motivo
    timestamptz ocorrido_em
  }
  obrigacoes_transicoes_permitidas {
    text de PK
    text para PK
    text operacao
    bool requer_motivo
  }
  prorrogacoes {
    uuid id PK
    text_array periodos_codigo
    text_array fases
    date nova_data
    text estado
    uuid registado_por FK
    uuid validado_por FK
  }
  feriados {
    uuid id PK
    date data UK
    text ambito UK
    text municipio UK
  }
  campos_perfil_permitidos {
    text campo PK
    text tipo_dado
    jsonb valores_permitidos
  }
```

`campos_perfil_permitidos` não tem FK: é a lista branca de campos que as condições das regras podem usar e que valida os valores de `cliente_perfil_fiscal` (A10 §2.5). `obrigacoes_transicoes_permitidas` é configuração global sem FK.

### 4.5 Tarefas e fecho mensal

```mermaid
erDiagram
  modelos_tarefa ||--o{ modelos_tarefa_itens : "checklist"
  tipos_obrigacao ||--o{ tipos_obrigacao_modelos_tarefa : "gera"
  modelos_tarefa ||--o{ tipos_obrigacao_modelos_tarefa : "usado"
  modelos_tarefa ||--o{ recorrencias : "base"
  recorrencias ||--o{ tarefas : "ocorrencias"
  obrigacoes_instancias |o--o{ tarefas : "obrigacao_id"
  clientes |o--o{ tarefas : "cliente_id"
  tarefas |o--o{ tarefas : "tarefa_pai_id"
  tarefas ||--o{ tarefas_itens : "checklist"
  tarefas ||--o{ tarefas_dependencias : "depende"
  modelos_fecho ||--o{ modelos_fecho_itens : "itens"
  clientes ||--o{ fechos_mensais : "por periodo"
  modelos_fecho ||--o{ fechos_mensais : "modelo"
  fechos_mensais ||--|{ fechos_mensais_itens : "checklist"
  fechos_mensais ||--o{ fechos_mensais_eventos : "historico"
  tarefas {
    uuid id PK
    uuid cliente_id FK
    uuid obrigacao_id FK "UK com modelo"
    uuid modelo_tarefa_id FK
    uuid recorrencia_id FK "UK com ocorrencia"
    text ocorrencia_codigo
    uuid responsavel_id FK
    text estado
    date data_limite
    int versao
  }
  tarefas_dependencias {
    uuid tarefa_id PK
    uuid depende_de_id PK
    text tipo "fim_inicio"
  }
  recorrencias {
    uuid id PK
    text frequencia
    text ancora
    text origem_copia
    bool ativa
  }
  fechos_mensais {
    uuid id PK
    uuid cliente_id FK "UK com periodo"
    text periodo_codigo
    text estado
    uuid aprovado_por FK
    int numero_reaberturas
  }
  fechos_mensais_itens {
    uuid id PK
    uuid fecho_mensal_id FK
    text estado
    jsonb valor_congelado
  }
  fechos_mensais_eventos {
    bigint id PK
    uuid fecho_mensal_id FK
    text tipo
    text motivo
  }
```

### 4.6 Documentos e pedidos de documentos

```mermaid
erDiagram
  clientes ||--o{ documentos : "cliente_id"
  documentos ||--|{ documentos_versoes : "versoes imutaveis"
  politicas_retencao ||--o{ documentos : "retencao"
  modelos_pedido_documentos ||--o{ modelos_pedido_documentos_itens : "itens"
  modelos_pedido_documentos ||--o{ modelos_pedido_documentos_obrigacoes : "liga"
  tipos_obrigacao ||--o{ modelos_pedido_documentos_obrigacoes : "depende"
  modelos_pedido_documentos ||--o{ pedidos_documentos : "gera"
  clientes ||--o{ pedidos_documentos : "cliente_id"
  pedidos_documentos ||--|{ pedidos_documentos_itens : "itens"
  documentos_versoes |o--o{ pedidos_documentos_itens : "recebido"
  pedidos_documentos ||--o{ pedidos_documentos_obrigacoes : "bloqueia"
  obrigacoes_instancias ||--o{ pedidos_documentos_obrigacoes : "aguarda"
  pedidos_documentos ||--o{ pedidos_documentos_envios : "evidencia de envio"
  documentos {
    uuid id PK
    uuid cliente_id FK
    text tipo_documental
    text periodo_codigo
    text origem "equipa portal importacao"
    uuid politica_retencao_id FK
    date conservar_ate
    timestamptz eliminado_em
  }
  documentos_versoes {
    uuid id PK
    uuid documento_id FK
    int numero UK
    text caminho_storage UK
    text sha256
    bigint tamanho_bytes
  }
  politicas_retencao {
    uuid id PK
    text codigo UK
    text regra_calculo
    text estado_validacao
  }
  pedidos_documentos {
    uuid id PK
    uuid modelo_id FK "UK com cliente e periodo"
    uuid cliente_id FK
    text periodo_codigo
    text estado
    date data_limite
    int lembretes_enviados
  }
  pedidos_documentos_itens {
    uuid id PK
    uuid pedido_id FK
    text estado
    uuid documento_versao_id FK
  }
  pedidos_documentos_envios {
    bigint id PK
    uuid pedido_id FK
    text tipo "envio lembrete escalada"
    int n_lembrete
  }
```

### 4.7 Horas e rentabilidade

```mermaid
erDiagram
  perfis ||--o{ registos_horas : "colaborador"
  clientes |o--o{ registos_horas : "cliente_id"
  tarefas |o--o{ registos_horas : "tarefa_id"
  obrigacoes_instancias |o--o{ registos_horas : "obrigacao_id"
  perfis ||--o{ custos_hora_colaborador : "custo vigente"
  registos_horas {
    uuid id PK
    uuid utilizador_id FK
    uuid cliente_id FK
    uuid tarefa_id FK
    date data
    int minutos
    bool faturavel
    text estado "rascunho submetido aprovado"
  }
  custos_hora_colaborador {
    uuid id PK
    uuid utilizador_id FK
    date vigente_desde
    date vigente_ate "EXCLUDE"
    numeric custo_hora
  }
```

A rentabilidade (M16) é uma vista materializada `rentabilidade_cliente_mes` (honorários do período menos minutos x custo hora vigente), atualizada por job e lida só por quem tem M16 V. Não é tabela de escrita.

### 4.8 Portal do cliente

```mermaid
erDiagram
  auth_users ||--o{ portal_membros : "utilizador_id"
  clientes ||--o{ portal_membros : "cliente_id"
  clientes ||--o{ portal_convites : "cliente_id"
  portal_membros |o--o{ portal_convites : "convidado_por"
  portal_membros {
    uuid id PK
    uuid cliente_id FK "UK com utilizador"
    uuid utilizador_id FK
    text papel "PA PU"
    jsonb permissoes "o que o PA concede ao PU"
    bool ativo
  }
  portal_convites {
    uuid id PK
    uuid cliente_id FK
    text email
    text papel
    text token_hash UK
    timestamptz expira_em
    timestamptz aceite_em
  }
```

O portal não lê tabelas internas diretamente: lê vistas e funções com prefixo `portal_` (ADR-007), todas filtradas por `erp_private.portal_tem_cliente(cliente_id)`. Contas do portal não têm linha em `perfis` (contas separadas, `ACCESS_CONTROL_MATRIX.md` §2).

### 4.9 Cofre de acessos

```mermaid
erDiagram
  clientes ||--o{ acessos_referencias : "cliente_id"
  perfis |o--o{ acessos_referencias : "titular_gabinete_id"
  acessos_referencias ||--o{ acessos_pedidos_revelacao : "pedidos"
  perfis ||--o{ acessos_pedidos_revelacao : "quem pediu"
  obrigacoes_instancias |o--o{ acessos_pedidos_revelacao : "justificacao"
  acessos_temporarios |o--o{ acessos_pedidos_revelacao : "acesso temporario"
  acessos_referencias ||--o{ acessos_eventos_externos : "reconciliacao"
  acessos_referencias {
    uuid id PK
    uuid cliente_id FK
    text plataforma
    text tipo_acesso
    text gestor_externo
    text ref_externa "so identificador do item"
    date valido_ate
    date ultima_rotacao
    text estado
  }
  acessos_pedidos_revelacao {
    uuid id PK
    uuid acesso_referencia_id FK
    uuid utilizador_id FK
    text justificacao_tipo
    text sessao_aal "aal2"
    inet ip
    text resultado
  }
  acessos_eventos_externos {
    uuid id PK
    uuid acesso_referencia_id FK
    text id_evento_fornecedor UK
    text tipo_evento
    timestamptz ocorrido_em
    uuid pedido_revelacao_id FK "nulo = sem justificacao"
  }
```

Não existe coluna para senha, PIN, utilizador de login, código de recuperação ou notas livres. `ref_externa` só aceita um identificador (`CHECK` com expressão regular, sem espaços), o que impede colar uma frase com uma senha. A opção de recurso com encriptação envelope (`CREDENTIAL_VAULT_DESIGN.md` §5) não está modelada.

### 4.10 Notificações e jobs

```mermaid
erDiagram
  tipos_evento_notificacao ||--o{ preferencias_notificacao : "tipo"
  perfis ||--o{ preferencias_notificacao : "utilizador"
  tipos_evento_notificacao ||--o{ notificacoes : "tipo"
  perfis ||--o{ notificacoes : "destinatario"
  eventos_saida ||--o{ envios_email : "despacho"
  perfis ||--o{ envios_email : "destinatario"
  execucoes_job |o--o{ obrigacoes_transicoes : "execucao_job_id"
  tipos_evento_notificacao {
    text codigo PK
    bool critico
    jsonb canais_defeito
    int janela_dedup_min
  }
  preferencias_notificacao {
    uuid utilizador_id PK
    text tipo_evento PK
    text canal PK
    text modo
  }
  notificacoes {
    uuid id PK
    uuid destinatario_id FK
    text tipo_evento FK
    text chave_dedup UK
    timestamptz lida_em
  }
  eventos_saida {
    uuid id PK
    text tipo
    text chave_dedup UK
    jsonb payload
    text estado
    int tentativas
  }
  envios_email {
    uuid id PK
    uuid evento_saida_id FK
    uuid destinatario_id FK
    text estado
  }
  execucoes_job {
    uuid id PK
    text job
    text estado
    jsonb contagens
    bool simulacao
  }
```

### 4.11 Auditoria, retenção e importação

```mermaid
erDiagram
  organizacoes ||--o{ auditoria_eventos : "organizacao_id"
  organizacoes ||--o{ retencao_execucoes : "lotes de eliminacao"
  perfis ||--o{ retencao_execucoes : "aprovado_por (SG)"
  organizacoes ||--o{ lotes_importacao : "migracao Excel"
  lotes_importacao |o--o{ clientes : "lote_importacao_id"
  lotes_importacao |o--o{ obrigacoes_instancias : "lote_importacao_id"
  auditoria_eventos {
    bigint id PK
    uuid organizacao_id
    timestamptz ocorrido_em
    uuid ator_id
    text acao
    text objeto_tabela
    text objeto_id
    uuid cliente_id "sem FK"
    jsonb antes "redigido"
    jsonb depois "redigido"
  }
  retencao_execucoes {
    uuid id PK
    text classe_retencao
    int registos_previstos
    uuid aprovado_por FK
    timestamptz executado_em
  }
  lotes_importacao {
    uuid id PK
    text ficheiro_origem
    text sha256
    text estado
    bool simulacao
  }
```

`auditoria_eventos.cliente_id` não tem FK de propósito: a auditoria tem de sobreviver à eliminação definitiva do cliente no fim da retenção.

## 5. Cardinalidades e restrições de integridade

### 5.1 Cardinalidades que dependem de regra e não só de FK

| Regra | Como se garante |
|---|---|
| Um cliente tem exatamente um CC responsável ativo | "No máximo um": `EXCLUDE` em `cliente_equipa` filtrada por `funcao = 'responsavel_cc'`. "Pelo menos um": não é exprimível por restrição; verificação no RPC de ativação do cliente (`estado = 'ativo'` exige CC) e alerta diário para clientes ativos sem CC [Proposta] |
| Uma instância por cliente, tipo e período | `unique (cliente_id, tipo_obrigacao_id, periodo_codigo)` (decisão 1) |
| Uma fase de cada tipo por instância | `unique (obrigacao_id, fase)` |
| Um perfil fiscal validado vigente por dia | `EXCLUDE (cliente_id =, daterange(vigente_desde, vigente_ate, '[]') &&) WHERE estado_validacao = 'validada'` |
| Uma regra publicada por tipo e período | `EXCLUDE (tipo_obrigacao_id =, daterange(vigencia_inicio, vigencia_fim, '[]') &&) WHERE estado_validacao = 'publicada'` |
| Um serviço contratado por cliente e dia | `EXCLUDE` em `contratos_servicos` por `(cliente_id, servico_id)` |
| Uma atribuição de papel por utilizador e intervalo | `EXCLUDE` em `utilizador_papeis` |
| Um custo hora por colaborador e dia | `EXCLUDE` em `custos_hora_colaborador` |
| Um fecho por cliente e mês | `unique (cliente_id, periodo_codigo)` |
| Uma tarefa por instância e modelo; uma por ocorrência de recorrência | `unique (obrigacao_id, modelo_tarefa_id)`; `unique (recorrencia_id, ocorrencia_codigo)` |
| Um pedido por modelo, cliente e período | `unique (modelo_id, cliente_id, periodo_codigo)` |
| Um evento de atraso por instância, tipo de atraso e prazo | índice único parcial em `obrigacoes_transicoes` |
| Lead convertido em no máximo um cliente | `clientes.lead_origem_id` com `UNIQUE` |
| Dependências de tarefas sem ciclos e dentro do mesmo cliente | Trigger com CTE recursiva (A10 §7.3); `CHECK (tarefa_id <> depende_de_id)` |

As restrições de exclusão exigem a extensão `btree_gist` (igualdade sobre `uuid` e `text` dentro de um índice GiST). Intervalos com fim nulo são abertos (sem limite superior).

### 5.2 CHECK relevantes

- NIF: `CHECK (erp_private.nif_valido(nif))` em `organizacoes` e `clientes`; `CHECK (pais_fiscal <> 'PT' or nif is not null)`; `CHECK (nif is not null or id_fiscal_estrangeiro is not null)`. O algoritmo (formato e dígito de controlo módulo 11) está marcado no SQL como **algoritmo a confirmar com fonte oficial**; a lista de primeiros algarismos admitidos não é verificada.
- Estados: domínios fechados por `CHECK`; coerências entre colunas, por exemplo `(estado = 'bloqueada') = (estado_antes_bloqueio is not null)`, `(estado = 'concluida') = (concluida_em is not null)`, `(eliminado_em is null) = (eliminado_por is null)`.
- Fases: `estado_fase` admissível depende de `fase` (um `CHECK` com quatro ramos).
- Regras: `vigencia_inicio` no 1.º dia do mês; publicada exige `validado_por`, `validado_em`, `publicado_por`, `publicado_em`.
- Prorrogações: `fases ⊆ {submissao, pagamento}`; âmbito `municipios` exige lista não vazia; validada exige validador.
- Acessos temporários: `fim <= inicio + 30 dias` (proposta de A08, pendente de aprovação), aprovador diferente do beneficiário, revelação só se `R` estiver nas operações.
- Cofre: `ref_externa ~ '^[A-Za-z0-9:/_.#-]{1,200}$'`; `segredo_externo` exige gestor e referência; pedido com resultado `ligacao_apresentada` exige `sessao_aal = 'aal2'`.
- Prazos: `prazo_legal_efetivo` é coluna gerada `coalesce(prazo_prorrogado, prazo_oficial, prazo_calculado)` e `origem_prazo` também, o que torna impossível gravar um efetivo incoerente.

### 5.3 Integridade por trigger (não exprimível em CHECK)

| Trigger | Tabela | Efeito |
|---|---|---|
| `proteger_estado_obrigacao` | `obrigacoes_instancias` | Papéis aplicacionais não mudam `estado`, `ciclo`, chave natural nem `regra_versao_id`; só a RPC `obrigacao_transicionar` (security definer) |
| `proteger_regra_publicada` | `regras_obrigacao_versoes` | Versão publicada imutável: só encurta a vigência ou passa a revogada |
| `impedir_alteracao` | Históricos e auditoria | Append-only para `anon`, `authenticated`, `service_role` |
| `carimbar_atualizacao` | Tabelas com `versao` | `atualizado_em`, `atualizado_por`, `versao + 1` |
| `sincronizar_prazos_instancia` | `obrigacoes_fases` | Mantém `prazo_legal_proximo` e `prazo_interno_proximo` da instância |
| `auditar` | Tabelas sensíveis | Escreve `auditoria_eventos` na mesma transação, com redação de chaves sensíveis |
| `validar_perfil_fiscal` [a implementar] | `cliente_perfil_fiscal` | Valores contra `campos_perfil_permitidos` |
| `validar_dependencia` [a implementar] | `tarefas_dependencias` | Sem ciclos, mesmo cliente |
| `bloquear_colunas_segredo` [teste de CI, não trigger] | Todas | Falha se uma migration criar colunas com nomes como `senha`, `password`, `secret`, `pin` (`CREDENTIAL_VAULT_DESIGN.md` §4.1) |

## 6. Estratégia de índices

Princípios: (1) toda a FK usada em junção ou em RLS tem índice (o Postgres não os cria sozinho); (2) as colunas das funções de RLS (`utilizador_id`, `cliente_id`) têm índices compostos na ordem da pesquisa; (3) índices parciais sobre o conjunto "aberto" (estados não terminais, fases por realizar), que é pequeno face ao histórico; (4) nada de índices especulativos: medir com dados sintéticos de volume realista antes de acrescentar (ADR-010, consequências).

| Caso de uso | Índice |
|---|---|
| Mapa mensal (grelha clientes x obrigações de um mês) | `obrigacoes_instancias (organizacao_id, periodo_inicio, tipo_obrigacao_id)`; a chave natural `(cliente_id, tipo_obrigacao_id, periodo_codigo)` serve a ficha 360 e a geração idempotente |
| Mapa, filtro "Em atraso" e vista "o que vence este mês" | Parciais `(organizacao_id, prazo_legal_proximo)` e `(organizacao_id, prazo_interno_proximo)` `WHERE estado NOT IN ('concluida','nao_aplicavel')` |
| "As minhas obrigações" | Parcial `(responsavel_id, estado)` com o mesmo filtro |
| Calendário operacional | `obrigacoes_fases (organizacao_id, prazo_legal_efetivo) WHERE realizada_em IS NULL`; `tarefas (responsavel_id, data_limite) WHERE estado NOT IN ('concluida','cancelada')`; `pedidos_documentos (organizacao_id, data_limite) WHERE estado IN ('enviado','parcial')` |
| Histórico da célula | `obrigacoes_transicoes (obrigacao_id, ocorrido_em)` |
| RLS da carteira | `cliente_equipa (utilizador_id, cliente_id, desde, ate)`; `acessos_temporarios (utilizador_id, cliente_id, fim) WHERE revogado_em IS NULL`; `utilizador_papeis (utilizador_id, papel_id)` |
| Portal | `portal_membros (utilizador_id, cliente_id) WHERE ativo`; `documentos (cliente_id, criado_em DESC) WHERE eliminado_em IS NULL`; `pedidos_documentos (cliente_id, estado)`; `faturas_referencias (cliente_id, data_documento DESC)` |
| Pesquisa global (nome, NIF, código) | `clientes (organizacao_id, nif)` único parcial; `clientes (organizacao_id, codigo_interno)` único; para pesquisa por parte do nome, índice GIN `pg_trgm` sobre `nome` [Proposta, extensão a confirmar no plano Supabase] |
| Notificações | `notificacoes (destinatario_id, criada_em DESC) WHERE lida_em IS NULL`; `envios_email (destinatario_id, enviado_em)` para tetos diários |
| Auditoria | `(organizacao_id, ocorrido_em DESC)`, `(cliente_id, ocorrido_em DESC)`, `(objeto_tabela, objeto_id)`, `(ator_id, ocorrido_em DESC)` |
| Outbox | `eventos_saida (estado, proxima_tentativa_em) WHERE estado IN ('pendente','falhado')` |

Particionamento [Proposta]: `auditoria_eventos` e `obrigacoes_transicoes` ficam simples no MVP. Quando o volume o justificar, particionar `auditoria_eventos` por mês (`RANGE (ocorrido_em)`); a chave primária passa a `(id, ocorrido_em)` e a eliminação por retenção passa a ser `DROP` de partição, registada em `retencao_execucoes`.

## 7. Histórico e versionamento

Três mecanismos, cada um para o seu caso. Não se usam tabelas `*_historico` genéricas nem extensões de tabelas temporais.

| Mecanismo | Quando | Tabelas |
|---|---|---|
| Vigência no próprio registo (tempo de validade de negócio) | O facto tem validade no tempo e o motor ou um cálculo precisa do valor "em vigor na data D" | `cliente_perfil_fiscal`, `contratos_servicos`, `utilizador_papeis`, `cliente_equipa`, `custos_hora_colaborador`, `prazos_internos_config` |
| Versões explícitas e imutáveis | Regras ou ficheiros que, uma vez usados, não podem mudar | `regras_obrigacao_versoes` (rascunho, validada_cc, publicada, revogada), `documentos_versoes` (objeto novo por versão, nunca sobrescrito, ADR-006) |
| Histórico append-only de eventos de domínio | O caminho importa (quem, quando, porquê) | `obrigacoes_transicoes`, `fechos_mensais_eventos`, `pedidos_documentos_envios`, `acessos_pedidos_revelacao`, `acessos_eventos_externos` |
| Auditoria genérica de alterações | Qualquer alteração a dados sensíveis ou de configuração, com antes e depois | `auditoria_eventos` via trigger `auditar` |

Regras:
- Nunca `update` sobre campos fiscais de uma linha de perfil validada: uma alteração cria linha nova `por_validar`; a RPC `validar_perfil_fiscal` fecha a anterior na véspera e valida a nova na mesma transação (ver divergência D7).
- Instâncias de obrigação guardam `regra_versao_id` (a versão usada na geração ou no último recálculo) e `ciclo` (reaberturas). Mudanças de prazo ficam em `obrigacoes_transicoes` com `prazo_anterior` e `prazo_novo`.
- Bloqueio otimista por `versao` em todas as tabelas editáveis em simultâneo (padrão do CRM).

## 8. Política de eliminação

Regra geral: eliminação lógica por defeito (`ACCESS_CONTROL_MATRIX.md` nota 2); eliminação definitiva só por processo de retenção aprovado por SG ou por pedido de apagamento validado (`GDPR_ASSESSMENT.md` §6), executado por função privilegiada e registado em `retencao_execucoes` e `auditoria_eventos`. Prazos marcados [Proposta, por validar] vêm de `GDPR_ASSESSMENT.md` §6 e continuam por validar com jurista.

| Entidade | Eliminação aplicacional | Eliminação definitiva | Ligação à retenção |
|---|---|---|---|
| `clientes`, `cliente_contactos`, `cliente_contas_bancarias` | Lógica (`eliminado_em`) | Só no fim da retenção do último documento ou contrato do cliente | 10 anos após o fim do contrato (T01) [Proposta, por validar] |
| `cliente_perfil_fiscal` | Nunca (linhas fechadas por vigência) | Com o cliente | Igual a T02 |
| `contratos`, `contratos_servicos`, `honorarios_lancamentos`, `faturas_referencias`, `recebimentos` | Lógica em `contratos`; restantes anulam-se por estado | Fim da retenção | 10 anos (T01, T06) |
| `obrigacoes_instancias`, `obrigacoes_fases`, `obrigacoes_evidencias`, `obrigacoes_transicoes` | Nunca (passa a `nao_aplicavel`) | Fim da retenção | Prova de cumprimento: 10 anos civis após o exercício, ou até à caducidade (T02) [Proposta, por validar] |
| `documentos`, `documentos_versoes` | Lógica; o portal só apaga antes de validado (matriz M12) | Job mensal lista o que expira, SG aprova, função apaga objeto e linha | `politicas_retencao` por tipo documental e exercício (`GDPR_ASSESSMENT.md` §6) |
| `tarefas`, `fechos_mensais*`, `pedidos_documentos*` | Cancelamento por estado | Fim da retenção | Igual às obrigações do período [Proposta] |
| `registos_horas`, `custos_hora_colaborador` | Correção por estado, sem apagar após aprovação | Por definir | Por validar com legislação laboral (T08) |
| `acessos_referencias` | Estado `revogado` | Relação com o cliente + 2 anos [Proposta] | Credenciais nunca estão no ERP; os itens no gestor externo apagam-se no fim da relação (`CREDENTIAL_VAULT_DESIGN.md` §4.6) |
| `acessos_pedidos_revelacao`, `acessos_eventos_externos` | Nunca | Relação + 2 anos | T09, C-LOG-07 [Proposta] |
| `portal_membros`, `portal_convites` | Desativação | 12 meses após desativação; convites expirados após 30 dias [Proposta] | T05 |
| `perfis` (equipa) | Desativação (padrão `ativo` do CRM) | Nunca enquanto houver auditoria que os refira; anonimização do nome após o prazo | T08, T09 |
| `leads`, `notas`, `whatsapp_mensagens` (CRM) | Comportamento atual mantido | 24 meses após último contacto se não convertido | T07 [Proposta] |
| `auditoria_eventos` | Nunca | 2 anos (`seguranca_2a`) ou relação + 2 anos (`relacao_mais_2a`) | T09 |
| `notificacoes`, `eventos_saida`, `envios_email` | Arquivo | Lidas: 90 dias (A10 J11); outbox enviado e envios: 12 meses [Proposta] | Sem retenção legal |
| Configuração e catálogos (`tipos_obrigacao`, `regras_*` em rascunho, `modelos_*`, `etiquetas`) | Desativação (`ativo = false`); rascunhos podem ser apagados | Rascunhos sem uso: hard delete permitido | Versões publicadas nunca se apagam enquanto houver instâncias que as refiram |
| `lotes_importacao` e schema `staging` | Rollback de lote antes do cutover (`MIGRATION_STRATEGY.md`) | Staging limpo após aceitação do lote | Valores originais do Excel não ficam em produção além do necessário |

A eliminação definitiva de um cliente apaga primeiro os objetos do Storage e a cópia R2 (ADR-006), depois as linhas, e regista contagens em `retencao_execucoes`. Os backups expiram pelo seu próprio ciclo (`GDPR_ASSESSMENT.md` §6).

## 9. Estratégia de RLS

### 9.1 Camadas

1. **RLS ativa em todas as tabelas na migration que as cria**, com `revoke all ... from anon, authenticated` e `grant` mínimo a seguir (padrão do CRM).
2. **Política restritiva transversal** em todas as tabelas internas: `erp_private.sessao_equipa_valida()` = não é portal, `aal = 'aal2'` (C-AUTH-04) e perfil ativo sem troca de senha pendente (padrão `crm_private.ativo()`). Uma política restritiva combina-se com AND com as permissivas, logo nenhuma permissiva mal escrita abre a tabela a quem não cumpre a sessão.
3. **Políticas permissivas por operação** com `erp_private.pode(modulo, operacao, cliente_id)` e filtro `organizacao_id = erp_private.organizacao_atual()`.
4. **Escritas de estado e de históricos sem política de escrita**: só RPC `security definer` do contexto dono (A06 §5.2). Triggers recusam alterações vindas de papéis aplicacionais.
5. **Portal**: nenhuma política sobre tabelas internas o deixa passar (falha na restritiva); lê vistas e funções `portal_*` que filtram por `erp_private.portal_tem_cliente(cliente_id)`.

### 9.2 Funções helper (`erp_private`, `stable`, `set search_path = ''`)

| Função | Devolve | Notas |
|---|---|---|
| `hoje_lisboa()` | `date` | Data local de Lisboa |
| `e_portal()` | `boolean` | `app_metadata.tipo_utilizador = 'portal'`, definido só pelo servidor (ADR-007) |
| `mfa_ok()` | `boolean` | `auth.jwt()->>'aal' = 'aal2'` |
| `equipa_ativa()` | `boolean` | Security definer; perfil ativo, sem troca de senha pendente, com organização |
| `sessao_equipa_valida()` | `boolean` | Combinação das três anteriores |
| `organizacao_atual()` | `uuid` | Security definer; organização do perfil |
| `na_carteira(cliente)` | `boolean` | Security definer; `cliente_equipa` vigente ou acesso temporário vigente (expiração verificada na própria RLS, matriz §6) |
| `pode(modulo, operacao, cliente default null)` | `boolean` | Security definer; atribuições de papel vigentes x `papeis_permissoes`; âmbito `todos` ignora a carteira; outros âmbitos exigem `na_carteira`; com cliente nulo só verifica se a permissão existe (listas e catálogos); acessos temporários concedem módulos e operações explícitos |
| `portal_tem_cliente(cliente)` | `boolean` | Security definer; `portal_membros` ativo do utilizador |
| `e_papel_aplicacional()` | `boolean` | `current_user` em `anon`, `authenticated`, `service_role`; usado pelos triggers de proteção |

Notas de desempenho: as chamadas a `auth.uid()` e `auth.jwt()` vão dentro de `(select ...)` para serem avaliadas uma vez por consulta; as funções são `stable`; as tabelas lidas pelas funções têm índices na ordem da pesquisa (secção 6). Não usar `FORCE ROW LEVEL SECURITY` nas tabelas lidas pelas funções security definer, para não criar recursão.

### 9.3 Política por tabela (resumo)

| Tabela ou grupo | Ler | Escrever |
|---|---|---|
| `organizacoes`, `papeis`, `papeis_permissoes`, `configuracoes_organizacao` | Equipa da organização | RPC de administração (M18 E, M22 E) |
| `permissoes`, `obrigacoes_transicoes_permitidas`, `tipos_evento_notificacao` | Equipa | Migration |
| `utilizador_papeis`, `acessos_temporarios` | O próprio ou `pode('M18','V')` | RPC (aprovação SG, auditoria) |
| `cliente_equipa` | O próprio, a carteira ou M18 V | RPC (aprovação SG) |
| `clientes`, `cliente_contactos`, `clientes_etiquetas` | `pode('M02','V',id)` | Insert `pode('M02','C')`; update `pode('M02','E',id)`; eliminação lógica exige `pode('M02','D',id)` |
| `cliente_perfil_fiscal` | `pode('M02','V',cliente)` | Insert só `por_validar` com M02 E; validação por RPC (CC) |
| `cliente_contas_bancarias` | M03 V com IBAN mascarado; IBAN completo só por RPC com M03 R e `aal2` recente (C-SES-03) | M02 E |
| `servicos`, `etiquetas`, `tipos_obrigacao`, `feriados`, `prazos_oficiais`, `campos_perfil_permitidos` | Equipa da organização | M06 E ou M22 E, por RPC quando há validação |
| `regras_obrigacao_versoes` | Equipa da organização | Insert e update só em `rascunho` com M06 C/E; validar e publicar por RPC (CC, regras de segregação) |
| `prorrogacoes` | Equipa da organização | Insert `rascunho` pelo próprio registador; validação por RPC |
| `contratos`, `contratos_servicos`, `honorarios_lancamentos`, `faturas_referencias`, `recebimentos` | M10 V ou M11 V com carteira (CC vê só a carteira; AF e SG todos) | M10 C/E, M11 C/E; aprovações por RPC |
| `obrigacoes_instancias`, `obrigacoes_fases`, `obrigacoes_transicoes`, `obrigacoes_evidencias` | `pode('M05','V',cliente)` | Só colunas não protegidas por update direto (responsável, revisor, prazo interno manual); estado, fases e evidências por RPC |
| `alertas_motor` | M06 V ou M05 V com carteira | Motor; resolução por RPC (CC) |
| `vistas_mapa` | Próprias e partilhadas da organização | Próprias |
| `tarefas`, `tarefas_itens`, `tarefas_dependencias` | M08 V com carteira, ou responsável | M08 C/E com carteira ou próprias |
| `fechos_mensais*` | M09 V com carteira | Itens M09 E; aprovação e reabertura por RPC (CC, SG) |
| `documentos`, `documentos_versoes` | M12 V com carteira; AD só metadados | M12 C/E; versões só por RPC de upload |
| `pedidos_documentos*` | M13 V com carteira | M13 C/E; envios pelo job |
| `registos_horas` | Próprios; M15 V com carteira para CC; SG e AF todos | Próprios em `rascunho`; aprovação M15 A |
| `custos_hora_colaborador`, `rentabilidade_cliente_mes` | M16 V (SG, AF; CC pendente de decisão de A08) | SG |
| `portal_membros`, `portal_convites` | Membro vê as suas ligações; equipa com M14 V | RPC (PA gere utilizadores do seu cliente; CC convida PA) |
| `acessos_referencias` | `pode('M04','V',cliente)` (só metadados) | M04 C/E com carteira |
| `acessos_pedidos_revelacao` | O próprio ou M20 V com carteira | RPC `pedir_revelacao` (carteira ou acesso temporário, `aal2` recente, justificação) |
| `acessos_eventos_externos` | M20 V | Job de reconciliação |
| `notificacoes`, `preferencias_notificacao` | Próprias | Próprias (preferências); notificações pelo sistema |
| `eventos_saida`, `envios_email`, `execucoes_job` | AD | Sistema |
| `auditoria_eventos` | `pode('M20','V',cliente)` | Nenhuma escrita direta; triggers e RPC |
| `retencao_execucoes`, `lotes_importacao` | SG, AD | RPC privilegiada |

### 9.4 Portal isolado por cliente

- Identificação: `app_metadata.tipo_utilizador = 'portal'` definido só pela camada HTTP com service role; contas do portal sem `perfis`.
- Acesso: vistas `portal_*` com `security_invoker = false` não servem (correriam como dono); usar funções `security definer` `portal_listar_documentos()`, `portal_pedidos()`, `portal_obrigacoes_resumo()`, `portal_conta_corrente()`, cada uma com `where erp_private.portal_tem_cliente(cliente_id)` e colunas escolhidas uma a uma (nunca `select *`). PU vê o que `portal_membros.permissoes` do PA permitir.
- Storage: caminho `<organizacao_id>/<cliente_id>/<documento_id>/<numero_versao>`; políticas em `storage.objects` que verificam `storage.foldername(name)` contra `portal_tem_cliente` (portal) ou `pode('M12', ...)` (equipa). Uploads do portal só para a pasta do próprio cliente e só criação (nunca substituição).
- Testes obrigatórios no CI (ADR-007): dois clientes sintéticos, cada utilizador do portal tenta ler e escrever dados, vistas, funções e objetos do outro; todos têm de falhar.

## 10. Estratégia de migração do schema atual (CRM)

Princípio: expandir, migrar, contrair (A06 §2 e §8.3). Nenhuma tabela, coluna, função ou política usada pelo CRM é removida ou alterada de forma incompatível sem aprovação do Luiz.

| Passo | Conteúdo | Garantia |
|---|---|---|
| M0 Linha de base | `supabase db pull` do projeto de produção para obter a migration de base, comparada com os ficheiros SQL soltos de `crm/` (A06 F0) | Testes PGlite atuais de `crm/tests` passam sem alterações |
| M1 Fundações | `btree_gist`; schema `erp_private`; `organizacoes`; uma organização inicial; colunas novas em `perfis` (`organizacao_id` nulo, `sigla`, `data_saida`) | Só colunas novas e anuláveis; `crm_private` intocado |
| M2 Backfill | `perfis.organizacao_id` preenchido para todos; papéis e permissões semeados; mapeamento dos papéis do CRM para a matriz (decisão pendente 3) | `perfis.papel` e `pode_editar_leads` continuam a ter o mesmo efeito no CRM |
| M3 Contração parcial | `perfis.organizacao_id` passa a `not null`; `leads` ganha `organizacao_id` (aditivo, com default da organização inicial) quando o módulo Comercial entrar na matriz | Políticas do CRM reescritas só nessa altura, com testes de não regressão |
| M4 Clientes | `clientes`, `cliente_perfil_fiscal`, `cliente_equipa`, contratos e serviços; RPC `converter_lead_em_cliente(lead_id)` | O lead fica como está; o cliente guarda `lead_origem_id`; `eventos_leads` regista a conversão |
| M5 Motor e mapa | Catálogo, regras (rascunho até validação por CC), instâncias, fases, transições, vista `obrigacoes_mapa` | Regras só publicadas após validação |
| M6 Restantes domínios | Cofre (metadados), tarefas, documentos, portal, horas, notificações, por fases A06 F3 a F5 | Testes de isolamento do portal obrigatórios |

Conversão de lead em cliente (RPC, [Proposta]): só com o lead em `Ganho`; cria `clientes` em `onboarding` com nome e email do lead e `lead_origem_id`; exige NIF válido; cria o CC responsável em `cliente_equipa`; regista em `eventos_leads` e `auditoria_eventos`; não apaga nem altera o lead (o kanban do CRM continua a funcionar). Os estados do lead não mudam.

Importação dos Excel: tabelas de staging no schema `staging` com RLS (`MIGRATION_STRATEGY.md` fase 2), `lotes_importacao` com hash do ficheiro, e `lote_importacao_id` nas tabelas de destino (`clientes`, `obrigacoes_instancias`, etc.), o que permite o rollback por lote antes do cutover. Instâncias migradas do mapa mensal entram com `origem = 'migracao'` e a versão da regra vigente (decisão pendente 3 de `EXCEL_FIELD_MAPPING.md` sobre estados históricos). As senhas do `Acessos Clientes.xlsx` nunca passam pelo pipeline: só os metadados entram em `acessos_referencias`.

## 11. Divergências resolvidas

| N.º | Divergência | Resolução | Marca |
|---|---|---|---|
| D1 | ADR-005 e `TECHNOLOGY_COMPARISON.md` §9 incluem a versão da regra na restrição única; A10 exclui-a | Chave `(cliente_id, tipo_obrigacao_id, periodo_codigo)`; `regra_versao_id` é coluna com FK composta que garante que a versão pertence ao mesmo tipo. ADR-005 deve ser atualizado por A06 (não editado aqui) | [Decisão aprovada] |
| D2 | A06 §5.2.5 lista "Em atraso" no enumerado; A10 deriva-o | 9 estados persistidos com `CHECK`; `atraso_legal`, `atraso_interno` e `estado_apresentado` na vista `obrigacoes_mapa` (`security_invoker`) | [Decisão aprovada] |
| D3 | ADR-004 e A08 admitem uma opção de recurso com segredos cifrados; `EXCEL_FIELD_MAPPING.md` prevê `identificador_login` como campo de acesso | Base só com referências e metadados; sem `identificador_login` (o login fica no gestor externo); opção de recurso não modelada | [Decisão aprovada] |
| D4 | Nomes diferentes entre documentos | `entidades` → `clientes`; `enquadramentos` → `cliente_perfil_fiscal`; `servicos_contratados` → `contratos_servicos`; `regras_obrigacao` → `regras_obrigacao_versoes`; `obrigacoes` → `obrigacoes_instancias`; `fases_obrigacao` → `obrigacoes_fases`; `estados_obrigacao` → `obrigacoes_transicoes` (histórico); `transicoes_obrigacao` → `obrigacoes_transicoes_permitidas` (configuração); `evidencias` → `obrigacoes_evidencias`; `acessos` (A06) e `acessos_cliente` (A08) → `acessos_referencias`; `pedidos_acesso` → `acessos_pedidos_revelacao` + `acessos_temporarios`; `auditoria` → `auditoria_eventos`; `utilizadores_portal` (ADR-007) → `portal_membros` (A08); `versoes_documento` → `documentos_versoes`; `referencias_faturas` → `faturas_referencias`; `avencas` → `contratos.valor_avenca` + `contratos_servicos.valor`; `entidade_inativa` → `cliente_inativo` | [Proposta] |
| D5 | Schemas privados: um por contexto (A06, A10: `obrigacoes_private`, `nucleo_private`), `crm_private.pode` (A08), `erp_private` (A01) | Um schema `erp_private` para helpers de autorização e RPC internas no MVP; `crm_private` fica intocado; separar por contexto mais tarde não muda as tabelas | [Proposta] |
| D6 | Assinatura de `pode`: `pode(modulo, operacao)` + `na_carteira(entidade)` (A06) vs `pode(modulo, operacao, cliente_id)` (A08) | `pode(modulo, operacao, cliente default null)` que usa `na_carteira` internamente; ambas expostas a políticas | [Proposta] |
| D7 | A10 §2.3: alterar o perfil "fecha a linha vigente na véspera e abre outra", mas "enquanto não validada, o motor usa a linha anterior" | Linha nova nasce `por_validar` sem fechar a anterior; a exclusão só compara linhas validadas; a RPC de validação fecha a anterior e valida a nova na mesma transação | [Proposta] |
| D8 | A10 propõe `tipos_obrigacao_servico (servico_codigo)` sem catálogo | `servicos` como tabela (os 5 serviços atuais do lead são candidatos iniciais) e `tipos_obrigacao_servicos` com FK | [Proposta] |
| D9 | A10 usa `prorrogacoes.tipos_obrigacao_ids uuid[]` | Tabela de ligação `prorrogacoes_tipos_obrigacao` com FK (arrays de uuid não têm integridade referencial); períodos e fases ficam em arrays de texto com `CHECK` | [Proposta] |
| D10 | A10 e A06 falam em enumerados | `text` com `CHECK` para domínios novos (secção 2, ponto 5); `lead_estado` mantém-se | [Proposta] |
| D11 | ADR-006: caminho `entidade/<id>/...` | `<organizacao_id>/<cliente_id>/<documento_id>/<numero_versao>` por causa da multi-organização | [Proposta] |
| D12 | A10 §5.3 "quatro olhos" e A08 §8 segregação | Não imposta por restrição (depende da decisão pendente 7 de A10); verificada na RPC com configuração por organização | [Proposta] |
| D13 | `MIGRATION_STRATEGY.md` usa `lote_importacao_id` sem tabela definida | `lotes_importacao` com hash, estado e simulação; coluna nas tabelas de destino | [Proposta] |
| D14 | `prazo_legal_efetivo` gravado por função em A10 §4.2 | Coluna gerada a partir das três fontes de prazo, com `origem_prazo` também gerada | [Proposta] |

## 12. Validação do esboço SQL

- Verificação estática executada a 2026-12-09 com um script próprio em Node (scratchpad, fora do repositório): 182 instruções, 26 tabelas, 18 funções; parêntesis, strings e blocos `$$` equilibrados; todas as tabelas com RLS ativada e política restritiva; nenhuma FK para tabela ainda não criada; nenhuma função `erp_private` usada antes de definida. Dois avisos do verificador foram falsos positivos (o `revoke` sobre a função `public.obrigacao_transicionar`).
- **Validação com Postgres real não executada.** O PGlite instalado em `crm/node_modules` está fora das permissões desta sessão. Ficou preparado um harness (`validar_pglite.mjs`, no scratchpad da sessão do A07) que carrega o esboço com `btree_gist`, cria stubs de `auth` e das tabelas do CRM com dados sintéticos e testa: NIF, chave natural, sobreposição de regras publicadas, sincronização de prazos e atraso derivado, RLS com e sem `aal2`, proteção do estado, RPC de transição, append-only e auditoria. Correr antes de usar o esboço como base de migration.

## 13. Riscos do modelo

1. Funções de RLS em todas as consultas do mapa: custo a medir com volume sintético realista (centenas de clientes x dezenas de tipos x 12 meses) antes da F2.
2. Restrição `aal2` nas tabelas do ERP bloqueia quem ainda não ativou MFA; o CRM não é afetado porque as suas tabelas não mudam.
3. `pode()` com cliente nulo devolve verdadeiro para quem tem a permissão em qualquer âmbito; as políticas de tabelas com cliente têm de passar sempre o `cliente_id` (revisão obrigatória nos testes por célula da matriz de A08).
4. Domínios do perfil fiscal sem `CHECK` fechado até a lista ser validada por CC: até lá, a validação depende do trigger contra `campos_perfil_permitidos`.
5. Conteúdo real dos Excel desconhecido: colunas do mapa e do controlo de clientes podem obrigar a campos novos (aditivos).

## 14. Decisões pendentes para o Luiz

1. Aprovar `organizacao_id` desde a primeira migration, com catálogos do motor por organização.
2. Aprovar `numeric(12,2)` em euros para todos os valores monetários.
3. Mapear os papéis atuais do CRM para a matriz: `admin` passa a AD, a SG ou a ambos? `gestor` (gestão de leads) corresponde a que papel do ERP, dado que a matriz de A08 não tem papel comercial?
4. Clientes sem NIF português (não residentes): aceitar só identificador fiscal estrangeiro, como no esboço?
5. Ativar a exigência de MFA (`aal2`) nas tabelas do ERP desde a F1, o que obriga todos os utilizadores do ERP a configurar MFA antes do primeiro acesso.
6. Contas bancárias dos clientes (necessárias para a reconciliação do fecho mensal): guardar o IBAN completo com revelação controlada, ou só a versão mascarada e o banco?
7. Confirmar com fonte oficial o algoritmo de validação do NIF (dígito de controlo e prefixos admitidos) antes de o tornar restrição definitiva.
8. Validar com jurista os prazos de retenção por entidade (secção 8), incluindo as cópias de trabalho após o fim do contrato e os 2 anos de auditoria.
9. Aprovar um schema privado único `erp_private` no MVP (em vez de um por contexto).
10. Conversão de lead em cliente: manual por RPC a partir de `Ganho` (proposta) ou automática ao mudar o lead para `Ganho`?
