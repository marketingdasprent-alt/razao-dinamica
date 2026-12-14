-- Estado: Proposto
-- RD-01, agente A07 Database Architect, 2026-12-09.
-- ESBOÇO INDICATIVO. NÃO É UMA MIGRATION DEFINITIVA. Não aplicar em nenhum ambiente.
-- Objetivo: fixar nomes, chaves, restrições e o padrão de RLS das tabelas centrais do MVP.
-- Documentação: DATABASE_ERD.md e DATA_DICTIONARY.md (mesma pasta).
--
-- Pressupostos do ambiente alvo (Supabase, Postgres 15 ou superior):
--   * existem auth.users, auth.uid(), auth.jwt() e os papéis anon, authenticated, service_role;
--   * existem as tabelas do CRM public.perfis e public.leads (não são recriadas aqui);
--   * a extensão btree_gist está disponível (restrições de exclusão com uuid e intervalos).
-- Convenções: nomes em snake_case PT-PT; ids uuid; históricos append-only com bigint identity;
-- datas fiscais em date; instantes em timestamptz; dinheiro em numeric(12,2) (EUR).

create extension if not exists btree_gist;

create schema if not exists erp_private;
revoke all on schema erp_private from public;
grant usage on schema erp_private to authenticated;

-- ---------------------------------------------------------------------------
-- 0. Validação de NIF português
-- ALGORITMO A CONFIRMAR COM FONTE OFICIAL (AT). Implementa apenas o formato
-- (9 algarismos) e o dígito de controlo módulo 11 de uso corrente. A lista de
-- primeiros algarismos admitidos fica por validar e não é verificada aqui.
-- ---------------------------------------------------------------------------
create or replace function erp_private.nif_valido(p_nif text)
returns boolean
language plpgsql immutable strict
set search_path = ''
as $$
declare
  v_soma int := 0;
  v_resto int;
  v_controlo int;
  i int;
begin
  if p_nif !~ '^[0-9]{9}$' then
    return false;
  end if;
  for i in 1..8 loop
    v_soma := v_soma + substr(p_nif, i, 1)::int * (10 - i);
  end loop;
  v_resto := v_soma % 11;
  v_controlo := case when v_resto < 2 then 0 else 11 - v_resto end;
  return v_controlo = substr(p_nif, 9, 1)::int;
end
$$;

-- ---------------------------------------------------------------------------
-- 1. Identidade e permissões
-- ---------------------------------------------------------------------------
create table public.organizacoes (
  id            uuid primary key default gen_random_uuid(),
  nome          text not null check (length(trim(nome)) > 0),
  nif           text check (erp_private.nif_valido(nif)),
  estado        text not null default 'ativa' check (estado in ('ativa', 'suspensa')),
  fuso_horario  text not null default 'Europe/Lisbon',
  criado_em     timestamptz not null default now()
);
alter table public.organizacoes enable row level security;

-- Extensão aditiva da tabela existente do CRM (expandir, migrar, contrair).
-- organizacao_id fica nulo até ao backfill; passa a not null numa migration posterior.
alter table public.perfis add column if not exists organizacao_id uuid references public.organizacoes (id);
alter table public.perfis add column if not exists sigla text check (sigla ~ '^[A-Z]{2,4}$');
alter table public.perfis add column if not exists data_saida date;
alter table public.perfis enable row level security;

create table public.papeis (
  id              uuid primary key default gen_random_uuid(),
  organizacao_id  uuid not null references public.organizacoes (id),
  codigo          text not null check (codigo in ('AD', 'SG', 'CC', 'TC', 'AF', 'AU')),
  nome            text not null,
  descricao       text,
  criado_em       timestamptz not null default now(),
  unique (organizacao_id, codigo)
);
alter table public.papeis enable row level security;

-- Catálogo global de permissões (módulo x operação), igual para todas as organizações.
create table public.permissoes (
  id         uuid primary key default gen_random_uuid(),
  modulo     text not null check (modulo ~ '^M[0-9]{2}$'),
  operacao   text not null check (operacao in ('V', 'C', 'E', 'A', 'D', 'X', 'R')),
  descricao  text,
  unique (modulo, operacao)
);
alter table public.permissoes enable row level security;

create table public.papeis_permissoes (
  papel_id        uuid not null references public.papeis (id) on delete cascade,
  permissao_id    uuid not null references public.permissoes (id),
  ambito          text not null check (ambito in ('todos', 'carteira', 'proprios', 'metadados')),
  primary key (papel_id, permissao_id)
);
alter table public.papeis_permissoes enable row level security;

create table public.utilizador_papeis (
  id              uuid primary key default gen_random_uuid(),
  organizacao_id  uuid not null references public.organizacoes (id),
  utilizador_id   uuid not null references public.perfis (id),
  papel_id        uuid not null references public.papeis (id),
  desde           timestamptz not null default now(),
  ate             timestamptz,
  motivo          text,
  atribuido_por   uuid references public.perfis (id),
  criado_em       timestamptz not null default now(),
  check (ate is null or ate > desde),
  constraint utilizador_papeis_sem_sobreposicao exclude using gist (
    utilizador_id with =, papel_id with =, tstzrange(desde, ate) with &&
  )
);
alter table public.utilizador_papeis enable row level security;
create index utilizador_papeis_utilizador_idx on public.utilizador_papeis (utilizador_id, papel_id);

-- ---------------------------------------------------------------------------
-- 2. Clientes e perfil fiscal
-- ---------------------------------------------------------------------------
create table public.clientes (
  id                          uuid primary key default gen_random_uuid(),
  organizacao_id              uuid not null references public.organizacoes (id),
  codigo_interno              text not null check (codigo_interno ~ '^[A-Z0-9-]{3,20}$'),
  nome                        text not null check (length(trim(nome)) > 0),
  tipo_pessoa                 text not null check (tipo_pessoa in ('singular', 'coletiva')),
  pais_fiscal                 char(2) not null default 'PT',
  nif                         text check (erp_private.nif_valido(nif)),
  id_fiscal_estrangeiro       text,
  estado                      text not null default 'onboarding'
                                check (estado in ('onboarding', 'ativo', 'suspenso', 'inativo')),
  data_inicio_relacao         date,
  data_fim_relacao            date,
  municipio_fiscal            text,
  feriados_municipais_ativos  boolean not null default false,
  cae_principal               text,   -- formato e versão da CAE por validar
  email_geral                 text check (email_geral ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  telefone_geral              text,
  lead_origem_id              uuid unique references public.leads (id) on delete set null,
  lote_importacao_id          uuid,
  origem_importacao           jsonb,
  versao                      int not null default 1,
  criado_em                   timestamptz not null default now(),
  criado_por                  uuid references public.perfis (id),
  atualizado_em               timestamptz not null default now(),
  atualizado_por              uuid references public.perfis (id),
  eliminado_em                timestamptz,
  eliminado_por               uuid references public.perfis (id),
  unique (id, organizacao_id),
  unique (organizacao_id, codigo_interno),
  check (pais_fiscal <> 'PT' or nif is not null),
  check (nif is not null or id_fiscal_estrangeiro is not null),
  check (data_fim_relacao is null or data_inicio_relacao is null or data_fim_relacao >= data_inicio_relacao),
  check ((eliminado_em is null) = (eliminado_por is null))
);
alter table public.clientes enable row level security;
create unique index clientes_nif_ativo_uq on public.clientes (organizacao_id, nif)
  where nif is not null and eliminado_em is null;
create index clientes_org_estado_idx on public.clientes (organizacao_id, estado) where eliminado_em is null;

-- Carteira: quem trabalha cada cliente. Exatamente um CC responsável ativo de cada vez.
create table public.cliente_equipa (
  id              uuid primary key default gen_random_uuid(),
  organizacao_id  uuid not null,
  cliente_id      uuid not null,
  utilizador_id   uuid not null references public.perfis (id),
  funcao          text not null check (funcao in ('responsavel_cc', 'tecnico', 'apoio')),
  desde           timestamptz not null default now(),
  ate             timestamptz,
  aprovado_por    uuid references public.perfis (id),
  criado_em       timestamptz not null default now(),
  foreign key (cliente_id, organizacao_id) references public.clientes (id, organizacao_id),
  check (ate is null or ate > desde),
  constraint cliente_equipa_um_cc exclude using gist (
    cliente_id with =, tstzrange(desde, ate) with &&
  ) where (funcao = 'responsavel_cc'),
  constraint cliente_equipa_sem_duplicados exclude using gist (
    cliente_id with =, utilizador_id with =, funcao with =, tstzrange(desde, ate) with &&
  )
);
alter table public.cliente_equipa enable row level security;
create index cliente_equipa_carteira_idx on public.cliente_equipa (utilizador_id, cliente_id, desde, ate);

-- Acessos temporários (substituições, auditor). Expiração verificada na própria RLS.
create table public.acessos_temporarios (
  id                 uuid primary key default gen_random_uuid(),
  organizacao_id     uuid not null references public.organizacoes (id),
  utilizador_id      uuid not null references public.perfis (id),
  cliente_id         uuid not null,
  modulos            text[] not null check (cardinality(modulos) > 0),
  operacoes          text[] not null check (operacoes <@ array['V', 'C', 'E', 'A', 'D', 'X', 'R']::text[]),
  inclui_revelacao   boolean not null default false,
  motivo             text not null check (length(trim(motivo)) >= 10),
  inicio             timestamptz not null,
  fim                timestamptz not null,
  aprovado_por       uuid not null references public.perfis (id),
  revogado_em        timestamptz,
  revogado_por       uuid references public.perfis (id),
  criado_em          timestamptz not null default now(),
  foreign key (cliente_id, organizacao_id) references public.clientes (id, organizacao_id),
  check (fim > inicio and fim <= inicio + interval '30 days'),
  check (aprovado_por <> utilizador_id),
  check (inclui_revelacao = ('R' = any (operacoes)))
);
alter table public.acessos_temporarios enable row level security;
create index acessos_temporarios_util_idx on public.acessos_temporarios (utilizador_id, cliente_id, fim)
  where revogado_em is null;

-- Perfil fiscal com vigência. Booleanos sem default de propósito: nulo = "não preenchido",
-- e o motor levanta alerta de perfil incompleto em vez de decidir "não aplica".
-- Valores de domínio (regime_iva, tipo_entidade, ...) validados contra campos_perfil_permitidos
-- por trigger a implementar; lista a validar por contabilista certificado.
create table public.cliente_perfil_fiscal (
  id                                   uuid primary key default gen_random_uuid(),
  organizacao_id                       uuid not null,
  cliente_id                           uuid not null,
  vigente_desde                        date not null,
  vigente_ate                          date,
  tipo_entidade                        text not null,
  regime_iva                           text,
  regime_rendimento                    text,
  contabilidade_organizada             boolean,
  tem_trabalhadores                    boolean,
  paga_rendimentos_com_retencao        boolean,
  paga_nao_residentes                  boolean,
  operacoes_intracomunitarias          boolean,
  lucro_tributavel_ano_anterior_faixa  text,
  obrigado_inventario                  boolean,
  senhorio                             boolean,
  recebe_donativos                     boolean,
  periodo_tributacao                   text not null default 'ano_civil',
  cae                                  text,   -- formato e versão da CAE por validar
  atributos_extra                      jsonb not null default '{}'::jsonb,
  motivo_alteracao                     text not null check (length(trim(motivo_alteracao)) > 0),
  estado_validacao                     text not null default 'por_validar'
                                         check (estado_validacao in ('por_validar', 'validada', 'rejeitada')),
  validado_por                         uuid references public.perfis (id),
  validado_em                          timestamptz,
  criado_em                            timestamptz not null default now(),
  criado_por                           uuid references public.perfis (id),
  foreign key (cliente_id, organizacao_id) references public.clientes (id, organizacao_id),
  check (vigente_ate is null or vigente_ate >= vigente_desde),
  check (estado_validacao = 'por_validar' or (validado_por is not null and validado_em is not null)),
  constraint perfil_fiscal_sem_sobreposicao exclude using gist (
    cliente_id with =, daterange(vigente_desde, vigente_ate, '[]') with &&
  ) where (estado_validacao = 'validada')
);
alter table public.cliente_perfil_fiscal enable row level security;
create index cliente_perfil_fiscal_cliente_idx on public.cliente_perfil_fiscal (cliente_id, vigente_desde desc);

-- ---------------------------------------------------------------------------
-- 3. Serviços e contratos
-- ---------------------------------------------------------------------------
create table public.servicos (
  id              uuid primary key default gen_random_uuid(),
  organizacao_id  uuid not null references public.organizacoes (id),
  codigo          text not null check (codigo ~ '^[a-z0-9_]{2,40}$'),
  nome            text not null,
  descricao       text,
  ativo           boolean not null default true,
  criado_em       timestamptz not null default now(),
  unique (organizacao_id, codigo)
);
alter table public.servicos enable row level security;

create table public.contratos (
  id                        uuid primary key default gen_random_uuid(),
  organizacao_id            uuid not null,
  cliente_id                uuid not null,
  numero                    text not null,
  estado                    text not null default 'rascunho'
                              check (estado in ('rascunho', 'ativo', 'suspenso', 'terminado', 'cancelado')),
  data_inicio               date not null,
  data_fim                  date,
  periodicidade_faturacao   text not null check (periodicidade_faturacao in ('mensal', 'trimestral', 'anual', 'pontual')),
  valor_avenca              numeric(12,2) check (valor_avenca >= 0),
  moeda                     char(3) not null default 'EUR' check (moeda = 'EUR'),
  documento_id              uuid,   -- FK para documentos quando o contexto Documentos existir
  motivo_termo              text,
  versao                    int not null default 1,
  criado_em                 timestamptz not null default now(),
  criado_por                uuid references public.perfis (id),
  atualizado_em             timestamptz not null default now(),
  atualizado_por            uuid references public.perfis (id),
  eliminado_em              timestamptz,
  eliminado_por             uuid references public.perfis (id),
  foreign key (cliente_id, organizacao_id) references public.clientes (id, organizacao_id),
  unique (id, cliente_id),
  unique (organizacao_id, numero),
  check (data_fim is null or data_fim >= data_inicio),
  check (estado not in ('terminado', 'cancelado') or data_fim is not null)
);
alter table public.contratos enable row level security;
create index contratos_cliente_idx on public.contratos (cliente_id) where eliminado_em is null;

-- Serviços contratados com janela de responsabilidade (entrada do motor de obrigações).
create table public.contratos_servicos (
  id                  uuid primary key default gen_random_uuid(),
  organizacao_id      uuid not null references public.organizacoes (id),
  contrato_id         uuid not null,
  cliente_id          uuid not null,
  servico_id          uuid not null references public.servicos (id),
  responsavel_desde   date not null,
  responsavel_ate     date,
  valor               numeric(12,2) check (valor >= 0),
  criado_em           timestamptz not null default now(),
  foreign key (contrato_id, cliente_id) references public.contratos (id, cliente_id),
  check (responsavel_ate is null or responsavel_ate >= responsavel_desde),
  constraint contratos_servicos_sem_sobreposicao exclude using gist (
    cliente_id with =, servico_id with =, daterange(responsavel_desde, responsavel_ate, '[]') with &&
  )
);
alter table public.contratos_servicos enable row level security;
create index contratos_servicos_contrato_idx on public.contratos_servicos (contrato_id);

-- ---------------------------------------------------------------------------
-- 4. Motor de obrigações (catálogo, regras, calendário)
-- ---------------------------------------------------------------------------
create table public.tipos_obrigacao (
  id                    uuid primary key default gen_random_uuid(),
  organizacao_id        uuid not null references public.organizacoes (id),
  codigo                text not null check (codigo ~ '^[A-Z0-9_]{3,40}$'),
  codigo_investigacao   text,
  nome                  text not null,
  entidade_destino      text not null check (entidade_destino in ('at', 'ss', 'irn', 'fundos', 'interna')),
  fases                 text[] not null check (
                          cardinality(fases) > 0
                          and fases <@ array['preparacao', 'submissao', 'aceitacao', 'pagamento']::text[]),
  gera_pagamento        boolean not null default false,
  grupo_coluna          text not null,
  ordem_coluna          int not null default 0,
  requisitos_evidencia  jsonb not null default '{}'::jsonb,
  ativo                 boolean not null default false,
  descricao             text,
  base_legal_resumo     text,
  criado_em             timestamptz not null default now(),
  unique (organizacao_id, codigo),
  check (gera_pagamento = ('pagamento' = any (fases)))
);
alter table public.tipos_obrigacao enable row level security;

create table public.tipos_obrigacao_servicos (
  tipo_obrigacao_id  uuid not null references public.tipos_obrigacao (id) on delete cascade,
  servico_id         uuid not null references public.servicos (id),
  primary key (tipo_obrigacao_id, servico_id)
);
alter table public.tipos_obrigacao_servicos enable row level security;

-- Regras versionadas. A vigência é sobre o período de referência; vigencia_fim inclusiva.
create table public.regras_obrigacao_versoes (
  id                      uuid primary key default gen_random_uuid(),
  organizacao_id          uuid not null references public.organizacoes (id),
  tipo_obrigacao_id       uuid not null references public.tipos_obrigacao (id),
  versao                  int not null check (versao > 0),
  vigencia_inicio         date not null check (extract(day from vigencia_inicio) = 1),
  vigencia_fim            date,
  periodicidade           text not null check (periodicidade in ('mensal', 'trimestral', 'anual', 'prestacoes', 'evento')),
  momento_avaliacao       text not null default 'fim_periodo'
                            check (momento_avaliacao in ('fim_periodo', 'inicio_periodo', 'qualquer_dia')),
  condicoes               jsonb not null check (jsonb_typeof(condicoes) = 'object'),
  prazos                  jsonb not null check (jsonb_typeof(prazos) = 'object'),
  excecoes                jsonb not null default '[]'::jsonb check (jsonb_typeof(excecoes) = 'array'),
  aplica_ferias_fiscais   boolean not null default false,
  politica_ajuste         text not null default 'proximo_dia_util' check (politica_ajuste in ('nenhum', 'proximo_dia_util')),
  prazo_interno_defeito   jsonb not null default '{}'::jsonb,
  fonte_ids               text[] not null default '{}',
  fonte_url               text,
  fonte_data_consulta     date,
  estado_validacao        text not null default 'rascunho'
                            check (estado_validacao in ('rascunho', 'validada_cc', 'publicada', 'revogada')),
  validado_por            uuid references public.perfis (id),
  validado_em             timestamptz,
  publicado_por           uuid references public.perfis (id),
  publicado_em            timestamptz,
  revogado_por            uuid references public.perfis (id),
  revogado_em             timestamptz,
  notas_cc                text,
  criado_em               timestamptz not null default now(),
  criado_por              uuid references public.perfis (id),
  unique (tipo_obrigacao_id, versao),
  unique (id, tipo_obrigacao_id),
  check (vigencia_fim is null or vigencia_fim >= vigencia_inicio),
  check (estado_validacao = 'rascunho' or (validado_por is not null and validado_em is not null)),
  check (estado_validacao not in ('publicada', 'revogada') or (publicado_por is not null and publicado_em is not null)),
  check (estado_validacao <> 'revogada' or (revogado_por is not null and revogado_em is not null)),
  constraint regras_publicadas_sem_sobreposicao exclude using gist (
    tipo_obrigacao_id with =, daterange(vigencia_inicio, vigencia_fim, '[]') with &&
  ) where (estado_validacao = 'publicada')
);
alter table public.regras_obrigacao_versoes enable row level security;

create table public.feriados (
  id                   uuid primary key default gen_random_uuid(),
  organizacao_id       uuid not null references public.organizacoes (id),
  data                 date not null,
  nome                 text not null,
  ambito               text not null check (ambito in ('nacional', 'municipal')),
  municipio            text,
  fonte_url            text not null,
  fonte_data_consulta  date not null,
  confirmado_por       uuid references public.perfis (id),
  criado_em            timestamptz not null default now(),
  check ((ambito = 'nacional') = (municipio is null)),
  unique nulls not distinct (organizacao_id, data, ambito, municipio)
);
alter table public.feriados enable row level security;

create table public.prorrogacoes (
  id                     uuid primary key default gen_random_uuid(),
  organizacao_id         uuid not null references public.organizacoes (id),
  periodos_codigo        text[] not null check (cardinality(periodos_codigo) > 0),
  fases                  text[] not null check (
                           cardinality(fases) > 0 and fases <@ array['submissao', 'pagamento']::text[]),
  nova_data              date not null,
  sem_penalidade         boolean not null default true,
  ambito                 text not null default 'nacional' check (ambito in ('nacional', 'municipios', 'tipo_sujeito')),
  municipios             text[] not null default '{}',
  filtro_sujeito         jsonb,
  manter_prazo_interno   boolean not null default false,
  despacho_numero        text not null,
  despacho_data          date not null,
  fonte_url              text not null,
  fonte_data_consulta    date not null,
  estado                 text not null default 'rascunho' check (estado in ('rascunho', 'validada', 'revogada')),
  registado_por          uuid not null references public.perfis (id),
  validado_por           uuid references public.perfis (id),
  validado_em            timestamptz,
  revogado_por           uuid references public.perfis (id),
  revogado_em            timestamptz,
  motivo_revogacao       text,
  criado_em              timestamptz not null default now(),
  check (ambito <> 'municipios' or cardinality(municipios) > 0),
  check (ambito <> 'tipo_sujeito' or filtro_sujeito is not null),
  check (estado <> 'validada' or (validado_por is not null and validado_em is not null)),
  check (estado <> 'revogada' or (revogado_por is not null and revogado_em is not null and motivo_revogacao is not null))
);
alter table public.prorrogacoes enable row level security;

create table public.prorrogacoes_tipos_obrigacao (
  prorrogacao_id     uuid not null references public.prorrogacoes (id) on delete cascade,
  tipo_obrigacao_id  uuid not null references public.tipos_obrigacao (id),
  primary key (prorrogacao_id, tipo_obrigacao_id)
);
alter table public.prorrogacoes_tipos_obrigacao enable row level security;

-- ---------------------------------------------------------------------------
-- 5. Instâncias de obrigação (mapa mensal)
-- Chave natural: cliente + tipo + período (decisão 1). Versão da regra é coluna.
-- 9 estados persistidos; "Em atraso" é derivado na vista obrigacoes_mapa (decisão 2).
-- ---------------------------------------------------------------------------
create table public.obrigacoes_instancias (
  id                          uuid primary key default gen_random_uuid(),
  organizacao_id              uuid not null,
  cliente_id                  uuid not null,
  tipo_obrigacao_id           uuid not null,
  regra_versao_id             uuid not null,
  periodo_codigo              text not null check (periodo_codigo ~ '^([0-9]{4}(-([0-9]{2}|T[1-4]|P[1-9]))?|EV-[0-9a-f-]{36})$'),
  periodo_inicio              date not null,
  periodo_fim                 date not null,
  evento_origem_id            uuid,
  estado                      text not null default 'pendente' check (estado in (
                                'nao_aplicavel', 'pendente', 'aguarda_documentacao', 'em_execucao', 'em_revisao',
                                'pronta_submissao', 'submetida', 'concluida', 'bloqueada')),
  estado_antes_bloqueio       text check (estado_antes_bloqueio in (
                                'pendente', 'aguarda_documentacao', 'em_execucao', 'em_revisao', 'pronta_submissao')),
  motivo_bloqueio_categoria   text check (motivo_bloqueio_categoria in ('acesso', 'informacao_cliente', 'pagamento_honorarios', 'outro')),
  motivo_estado               text,
  responsavel_id              uuid references public.perfis (id),
  revisor_id                  uuid references public.perfis (id),
  origem                      text not null default 'motor' check (origem in ('motor', 'onboarding', 'manual', 'migracao')),
  periodo_misto               boolean not null default false,
  cliente_inativo             boolean not null default false,
  prazo_legal_proximo         date,
  prazo_interno_proximo       date,
  prazo_interno_manual        date,
  submetida_fora_prazo        boolean,
  concluida_em                timestamptz,
  ciclo                       int not null default 1 check (ciclo > 0),
  versao                      int not null default 1,
  lote_importacao_id          uuid,
  criado_em                   timestamptz not null default now(),
  atualizado_em               timestamptz not null default now(),
  atualizado_por              uuid references public.perfis (id),
  foreign key (cliente_id, organizacao_id) references public.clientes (id, organizacao_id),
  foreign key (regra_versao_id, tipo_obrigacao_id) references public.regras_obrigacao_versoes (id, tipo_obrigacao_id),
  unique (cliente_id, tipo_obrigacao_id, periodo_codigo),
  unique (id, cliente_id),
  check (periodo_fim >= periodo_inicio),
  check ((estado = 'bloqueada') = (estado_antes_bloqueio is not null)),
  check (estado <> 'bloqueada' or motivo_bloqueio_categoria is not null),
  check ((estado = 'concluida') = (concluida_em is not null))
);
alter table public.obrigacoes_instancias enable row level security;
create index obrigacoes_mapa_idx on public.obrigacoes_instancias (organizacao_id, periodo_inicio, tipo_obrigacao_id);
create index obrigacoes_tipo_idx on public.obrigacoes_instancias (tipo_obrigacao_id, periodo_inicio);
create index obrigacoes_prazo_legal_abertas_idx on public.obrigacoes_instancias (organizacao_id, prazo_legal_proximo)
  where estado not in ('concluida', 'nao_aplicavel');
create index obrigacoes_prazo_interno_abertas_idx on public.obrigacoes_instancias (organizacao_id, prazo_interno_proximo)
  where estado not in ('concluida', 'nao_aplicavel');
create index obrigacoes_responsavel_abertas_idx on public.obrigacoes_instancias (responsavel_id, estado)
  where estado not in ('concluida', 'nao_aplicavel');

-- Fases como linhas. prazo_legal_efetivo e origem_prazo são colunas geradas
-- (prorrogação > oficial > calculado), o que elimina divergências por escrita manual.
create table public.obrigacoes_fases (
  id                     uuid primary key default gen_random_uuid(),
  organizacao_id         uuid not null references public.organizacoes (id),
  obrigacao_id           uuid not null,
  cliente_id             uuid not null,
  fase                   text not null check (fase in ('preparacao', 'submissao', 'aceitacao', 'pagamento')),
  estado_fase            text not null,
  janela_abertura        date,
  prazo_calculado        date,
  prazo_oficial          date,
  prazo_prorrogado       date,
  prazo_legal_efetivo    date generated always as (coalesce(prazo_prorrogado, prazo_oficial, prazo_calculado)) stored,
  origem_prazo           text generated always as (
                           case when prazo_prorrogado is not null then 'prorrogacao'
                                when prazo_oficial is not null then 'oficial'
                                when prazo_calculado is not null then 'calculado' end) stored,
  prorrogacao_id         uuid references public.prorrogacoes (id),
  prazo_interno          date,
  realizada_em           timestamptz,
  realizada_por          uuid references public.perfis (id),
  valor                  numeric(12,2) check (valor >= 0),
  referencia_pagamento   text,
  observacoes            text,
  criado_em              timestamptz not null default now(),
  atualizado_em          timestamptz not null default now(),
  foreign key (obrigacao_id, cliente_id) references public.obrigacoes_instancias (id, cliente_id),
  unique (obrigacao_id, fase),
  check ((prazo_prorrogado is null) = (prorrogacao_id is null)),
  check (valor is null or fase = 'pagamento'),
  check (
    (fase = 'preparacao' and estado_fase in ('por_iniciar', 'em_curso', 'concluida'))
    or (fase = 'submissao' and estado_fase in ('por_submeter', 'submetida', 'dispensada'))
    or (fase = 'aceitacao' and estado_fase in ('por_confirmar', 'aceite', 'aceite_com_divergencias', 'rejeitada', 'nao_aplicavel'))
    or (fase = 'pagamento' and estado_fase in ('por_apurar', 'sem_valor_a_pagar', 'guia_enviada', 'pago_confirmado',
                                               'a_cargo_do_cliente_sem_confirmacao', 'nao_aplicavel'))
  )
);
alter table public.obrigacoes_fases enable row level security;
create index obrigacoes_fases_calendario_idx on public.obrigacoes_fases (organizacao_id, prazo_legal_efetivo)
  where realizada_em is null;
create index obrigacoes_fases_cliente_idx on public.obrigacoes_fases (cliente_id);

-- Configuração global das transições permitidas ('*' = qualquer estado não terminal;
-- 'anterior' = regressar a estado_antes_bloqueio).
create table public.obrigacoes_transicoes_permitidas (
  de                     text not null,
  para                   text not null,
  operacao               text not null check (operacao in ('V', 'C', 'E', 'A', 'D', 'X', 'R')),
  requer_motivo          boolean not null default false,
  requer_evidencia       boolean not null default false,
  automatica_permitida   boolean not null default false,
  primary key (de, para)
);
alter table public.obrigacoes_transicoes_permitidas enable row level security;

-- Histórico append-only de cada instância (transições, prazos, fases, atrasos).
create table public.obrigacoes_transicoes (
  id                 bigint generated always as identity primary key,
  organizacao_id     uuid not null references public.organizacoes (id),
  obrigacao_id       uuid not null,
  cliente_id         uuid not null,
  tipo_evento        text not null check (tipo_evento in (
                       'gerada', 'transicao', 'prazo_alterado', 'fase_registada', 'entrou_em_atraso',
                       'aplicabilidade_alterada', 'reaberta')),
  de                 text,
  para               text,
  fase               text check (fase in ('preparacao', 'submissao', 'aceitacao', 'pagamento')),
  prazo_anterior     date,
  prazo_novo         date,
  tipo_atraso        text check (tipo_atraso in ('legal', 'interno')),
  motivo             text,
  autor_id           uuid references public.perfis (id),
  execucao_job_id    uuid,
  ciclo              int not null default 1,
  ocorrido_em        timestamptz not null default now(),
  foreign key (obrigacao_id, cliente_id) references public.obrigacoes_instancias (id, cliente_id),
  check (tipo_evento <> 'entrou_em_atraso' or (tipo_atraso is not null and prazo_novo is not null))
);
alter table public.obrigacoes_transicoes enable row level security;
create index obrigacoes_transicoes_obrigacao_idx on public.obrigacoes_transicoes (obrigacao_id, ocorrido_em);
create unique index obrigacoes_transicoes_atraso_uq on public.obrigacoes_transicoes (obrigacao_id, tipo_atraso, prazo_novo)
  where tipo_evento = 'entrou_em_atraso';

-- ---------------------------------------------------------------------------
-- 6. Cofre de acessos: só referências ao gestor externo e metadados (decisão 3).
-- Nenhuma coluna guarda senha, utilizador de login ou outro segredo.
-- ---------------------------------------------------------------------------
create table public.acessos_referencias (
  id                           uuid primary key default gen_random_uuid(),
  organizacao_id               uuid not null,
  cliente_id                   uuid not null,
  plataforma                   text not null check (plataforma in ('at', 'ss_direta', 'faturacao', 'banco', 'outro')),
  plataforma_detalhe           text check (length(plataforma_detalhe) <= 80),
  tipo_acesso                  text not null check (tipo_acesso in (
                                 'nomeacao_cc', 'representacao_ss', 'autorizacao_at', 'subutilizador_at',
                                 'utilizador_proprio', 'segredo_externo', 'sem_acesso')),
  titular_gabinete_id          uuid references public.perfis (id),
  gestor_externo               text check (gestor_externo in ('bitwarden', '1password', 'outro')),
  ref_externa                  text check (ref_externa ~ '^[A-Za-z0-9:/_.#-]{1,200}$'),
  ambito                       text check (length(ambito) <= 200),
  valido_ate                   date,
  ultima_rotacao               date,
  consentimento_documento_id   uuid,   -- FK para documentos quando o contexto Documentos existir
  estado                       text not null default 'ativo' check (estado in ('ativo', 'a_migrar_para_delegacao', 'revogado')),
  revogado_em                  timestamptz,
  versao                       int not null default 1,
  criado_em                    timestamptz not null default now(),
  criado_por                   uuid references public.perfis (id),
  atualizado_em                timestamptz not null default now(),
  atualizado_por               uuid references public.perfis (id),
  foreign key (cliente_id, organizacao_id) references public.clientes (id, organizacao_id),
  unique (id, cliente_id),
  check (tipo_acesso <> 'segredo_externo' or (gestor_externo is not null and ref_externa is not null)),
  check ((estado = 'revogado') = (revogado_em is not null))
);
alter table public.acessos_referencias enable row level security;
create index acessos_referencias_cliente_idx on public.acessos_referencias (cliente_id) where estado <> 'revogado';

-- Registo append-only de cada pedido de revelação feito no ERP (a revelação acontece no gestor externo).
create table public.acessos_pedidos_revelacao (
  id                      uuid primary key default gen_random_uuid(),
  organizacao_id          uuid not null references public.organizacoes (id),
  cliente_id              uuid not null,
  acesso_referencia_id    uuid not null,
  utilizador_id           uuid not null references public.perfis (id),
  justificacao_tipo       text not null check (justificacao_tipo in ('obrigacao', 'tarefa', 'outro')),
  obrigacao_id            uuid references public.obrigacoes_instancias (id),
  tarefa_id               uuid,   -- FK para tarefas quando o contexto Trabalho existir
  justificacao_texto      text,
  sessao_aal              text not null,
  mfa_verificado_em       timestamptz,
  ip                      inet,
  resultado               text not null check (resultado in ('ligacao_apresentada', 'recusado', 'aguarda_acesso_temporario')),
  acesso_temporario_id    uuid references public.acessos_temporarios (id),
  criado_em               timestamptz not null default now(),
  foreign key (acesso_referencia_id, cliente_id) references public.acessos_referencias (id, cliente_id),
  check (justificacao_tipo <> 'obrigacao' or obrigacao_id is not null),
  check (justificacao_tipo <> 'tarefa' or tarefa_id is not null),
  check (justificacao_tipo <> 'outro' or length(trim(justificacao_texto)) >= 10),
  check (resultado <> 'ligacao_apresentada' or sessao_aal = 'aal2')
);
alter table public.acessos_pedidos_revelacao enable row level security;
create index acessos_pedidos_revelacao_cliente_idx on public.acessos_pedidos_revelacao (cliente_id, criado_em desc);
create index acessos_pedidos_revelacao_util_idx on public.acessos_pedidos_revelacao (utilizador_id, criado_em desc);

-- ---------------------------------------------------------------------------
-- 7. Portal (mínimo para demonstrar o isolamento por cliente; a leitura de negócio é pela
-- vista public.portal_obrigacoes, secção 11)
-- ---------------------------------------------------------------------------
create table public.portal_membros (
  id              uuid primary key default gen_random_uuid(),
  organizacao_id  uuid not null,
  cliente_id      uuid not null,
  utilizador_id   uuid not null references auth.users (id),
  papel           text not null check (papel in ('PA', 'PU')),
  permissoes      jsonb not null default '{}'::jsonb,
  ativo           boolean not null default true,
  convidado_por   uuid,
  criado_em       timestamptz not null default now(),
  desativado_em   timestamptz,
  foreign key (cliente_id, organizacao_id) references public.clientes (id, organizacao_id),
  unique (cliente_id, utilizador_id),
  check (ativo = (desativado_em is null))
);
alter table public.portal_membros enable row level security;
create index portal_membros_utilizador_idx on public.portal_membros (utilizador_id, cliente_id) where ativo;

-- ---------------------------------------------------------------------------
-- 8. Auditoria de negócio (append-only, escrita por trigger ou RPC na mesma transação)
-- Sem FK para clientes: o registo tem de sobreviver à eliminação definitiva do cliente.
-- ---------------------------------------------------------------------------
create table public.auditoria_eventos (
  id                bigint generated always as identity primary key,
  organizacao_id    uuid not null,
  ocorrido_em       timestamptz not null default now(),
  ator_id           uuid,
  ator_tipo         text not null check (ator_tipo in ('equipa', 'portal', 'sistema', 'job')),
  acao              text not null check (acao ~ '^[a-z_]{3,40}$'),
  modulo            text check (modulo ~ '^M[0-9]{2}$'),
  objeto_tabela     text not null,
  objeto_id         text,
  cliente_id        uuid,
  campos_alterados  text[],
  antes             jsonb,
  depois            jsonb,
  motivo            text,
  ip                inet,
  pedido_id         text,
  sessao_aal        text,
  classe_retencao   text not null default 'seguranca_2a' check (classe_retencao in ('seguranca_2a', 'relacao_mais_2a'))
);
alter table public.auditoria_eventos enable row level security;
create index auditoria_org_tempo_idx on public.auditoria_eventos (organizacao_id, ocorrido_em desc);
create index auditoria_cliente_tempo_idx on public.auditoria_eventos (cliente_id, ocorrido_em desc) where cliente_id is not null;
create index auditoria_objeto_idx on public.auditoria_eventos (objeto_tabela, objeto_id);
create index auditoria_ator_idx on public.auditoria_eventos (ator_id, ocorrido_em desc);

-- ---------------------------------------------------------------------------
-- 9. Funções auxiliares de autorização (schema privado, security definer)
-- ---------------------------------------------------------------------------
create or replace function erp_private.hoje_lisboa()
returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Europe/Lisbon')::date
$$;

create or replace function erp_private.e_portal()
returns boolean language sql stable set search_path = '' as $$
  select coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'tipo_utilizador') = 'portal', false)
$$;

create or replace function erp_private.mfa_ok()
returns boolean language sql stable set search_path = '' as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
$$;

create or replace function erp_private.equipa_ativa()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.perfis p
    where p.id = (select auth.uid())
      and p.ativo
      and not coalesce(p.exigir_troca_senha, false)
      and p.organizacao_id is not null
  )
$$;

create or replace function erp_private.sessao_equipa_valida()
returns boolean language sql stable set search_path = '' as $$
  select not erp_private.e_portal() and erp_private.mfa_ok() and erp_private.equipa_ativa()
$$;

create or replace function erp_private.organizacao_atual()
returns uuid language sql stable security definer set search_path = '' as $$
  select p.organizacao_id from public.perfis p where p.id = (select auth.uid()) and p.ativo
$$;

create or replace function erp_private.na_carteira(p_cliente uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
      select 1 from public.cliente_equipa ce
      where ce.cliente_id = p_cliente
        and ce.utilizador_id = (select auth.uid())
        and ce.desde <= now() and (ce.ate is null or ce.ate > now()))
$$;
-- Só a carteira em cliente_equipa. O acesso temporário NÃO alarga o âmbito dos papéis:
-- é avaliado apenas no segundo ramo de pode(), com módulo e operação explícitos
-- (ACCESS_CONTROL_MATRIX secção 6, BR-034). Revisão independente, achado A-01.

-- pode(modulo, operacao, cliente): com cliente nulo verifica só se a permissão existe
-- (operações de lista ou de catálogo); com cliente aplica o âmbito (todos ou carteira).
create or replace function erp_private.pode(p_modulo text, p_operacao text, p_cliente uuid default null)
returns boolean language sql stable security definer set search_path = '' as $$
  select erp_private.sessao_equipa_valida() and (
    exists (
      select 1
      from public.utilizador_papeis up
      join public.papeis_permissoes pp on pp.papel_id = up.papel_id
      join public.permissoes pe on pe.id = pp.permissao_id
      where up.utilizador_id = (select auth.uid())
        and up.desde <= now() and (up.ate is null or up.ate > now())
        and pe.modulo = p_modulo and pe.operacao = p_operacao
        and (pp.ambito = 'todos' or p_cliente is null or erp_private.na_carteira(p_cliente)))
    or (p_cliente is not null and exists (
      select 1 from public.acessos_temporarios t
      where t.utilizador_id = (select auth.uid())
        and t.cliente_id = p_cliente
        and t.revogado_em is null and now() >= t.inicio and now() < t.fim
        and p_modulo = any (t.modulos) and p_operacao = any (t.operacoes)))
  )
$$;

create or replace function erp_private.portal_tem_cliente(p_cliente uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select erp_private.e_portal() and exists (
    select 1 from public.portal_membros m
    where m.cliente_id = p_cliente and m.utilizador_id = (select auth.uid()) and m.ativo)
$$;

-- ---------------------------------------------------------------------------
-- 10. Triggers de proteção e auditoria
-- Papéis aplicacionais (anon, authenticated, service_role) nunca alteram históricos
-- nem o estado das obrigações diretamente; só funções security definer o fazem.
-- ---------------------------------------------------------------------------
create or replace function erp_private.e_papel_aplicacional()
returns boolean language sql stable set search_path = '' as $$
  select current_user in ('anon', 'authenticated', 'service_role')
$$;

create or replace function erp_private.impedir_alteracao()
returns trigger language plpgsql set search_path = '' as $$
begin
  if erp_private.e_papel_aplicacional() then
    raise exception 'registo_append_only: % em %', tg_op, tg_table_name using errcode = '42501';
  end if;
  return coalesce(new, old);
end
$$;

create or replace function erp_private.carimbar_atualizacao()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := now();
  new.atualizado_por := (select auth.uid());
  new.versao := old.versao + 1;
  return new;
end
$$;

create or replace function erp_private.proteger_estado_obrigacao()
returns trigger language plpgsql set search_path = '' as $$
begin
  if erp_private.e_papel_aplicacional() and (
       new.estado is distinct from old.estado
       or new.estado_antes_bloqueio is distinct from old.estado_antes_bloqueio
       or new.ciclo is distinct from old.ciclo
       or new.cliente_id is distinct from old.cliente_id
       or new.tipo_obrigacao_id is distinct from old.tipo_obrigacao_id
       or new.periodo_codigo is distinct from old.periodo_codigo
       or new.regra_versao_id is distinct from old.regra_versao_id) then
    raise exception 'estado_so_por_rpc' using errcode = '42501';
  end if;
  return new;
end
$$;

-- Uma versão publicada só pode encurtar a vigência ou passar a revogada.
create or replace function erp_private.proteger_regra_publicada()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.estado_validacao in ('publicada', 'revogada') then
    if old.estado_validacao = 'revogada'
       or new.condicoes is distinct from old.condicoes
       or new.prazos is distinct from old.prazos
       or new.excecoes is distinct from old.excecoes
       or new.vigencia_inicio is distinct from old.vigencia_inicio
       or new.periodicidade is distinct from old.periodicidade
       or new.momento_avaliacao is distinct from old.momento_avaliacao
       or new.aplica_ferias_fiscais is distinct from old.aplica_ferias_fiscais
       or new.politica_ajuste is distinct from old.politica_ajuste
       or new.versao is distinct from old.versao
       or (old.vigencia_fim is not null and (new.vigencia_fim is null or new.vigencia_fim > old.vigencia_fim))
       or new.estado_validacao not in ('publicada', 'revogada') then
      raise exception 'regra_publicada_imutavel' using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;

-- Mantém prazo_legal_proximo e prazo_interno_proximo da instância (alimentam o atraso derivado).
create or replace function erp_private.sincronizar_prazos_instancia()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_obrigacao uuid := coalesce(new.obrigacao_id, old.obrigacao_id);
  v_legal date;
  v_interno date;
begin
  select min(f.prazo_legal_efetivo), min(f.prazo_interno)
    into v_legal, v_interno
  from public.obrigacoes_fases f
  where f.obrigacao_id = v_obrigacao
    and not (
      (f.fase = 'preparacao' and f.estado_fase = 'concluida')
      or (f.fase = 'submissao' and f.estado_fase in ('submetida', 'dispensada'))
      or (f.fase = 'aceitacao' and f.estado_fase <> 'por_confirmar')
      or (f.fase = 'pagamento' and f.estado_fase not in ('por_apurar', 'guia_enviada')));

  update public.obrigacoes_instancias o
     set prazo_legal_proximo = v_legal,
         prazo_interno_proximo = coalesce(o.prazo_interno_manual, v_interno)
   where o.id = v_obrigacao
     and (o.prazo_legal_proximo is distinct from v_legal
          or o.prazo_interno_proximo is distinct from coalesce(o.prazo_interno_manual, v_interno));
  return null;
end
$$;

-- Auditoria genérica com redação de chaves sensíveis (C-LOG-03).
create or replace function erp_private.auditar()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_antes jsonb;
  v_depois jsonb;
  v_campos text[];
  v_cliente uuid;
  k text;
begin
  if tg_op in ('UPDATE', 'DELETE') then v_antes := to_jsonb(old); end if;
  if tg_op in ('INSERT', 'UPDATE') then v_depois := to_jsonb(new); end if;

  foreach k in array array['iban', 'password', 'senha', 'token', 'secret'] loop
    if v_antes ? k then v_antes := jsonb_set(v_antes, array[k], '"[redigido]"'::jsonb); end if;
    if v_depois ? k then v_depois := jsonb_set(v_depois, array[k], '"[redigido]"'::jsonb); end if;
  end loop;

  if tg_op = 'UPDATE' then
    select array_agg(d.key order by d.key) into v_campos
    from jsonb_each(v_depois) d
    where d.value is distinct from v_antes -> d.key;
  end if;

  v_cliente := case when tg_table_name = 'clientes'
                    then coalesce(v_depois ->> 'id', v_antes ->> 'id')::uuid
                    else coalesce(v_depois ->> 'cliente_id', v_antes ->> 'cliente_id')::uuid end;

  insert into public.auditoria_eventos (
    organizacao_id, ator_id, ator_tipo, acao, objeto_tabela, objeto_id, cliente_id,
    campos_alterados, antes, depois, sessao_aal)
  values (
    coalesce(v_depois ->> 'organizacao_id', v_antes ->> 'organizacao_id')::uuid,
    (select auth.uid()),
    case when (select auth.uid()) is null then 'sistema'
         when erp_private.e_portal() then 'portal' else 'equipa' end,
    lower(tg_op), tg_table_name, coalesce(v_depois ->> 'id', v_antes ->> 'id'), v_cliente,
    v_campos, v_antes, v_depois, (select auth.jwt()) ->> 'aal');
  return null;
end
$$;

-- Funções privadas: sem execução pública; a equipa e o portal executam-nas dentro das políticas.
revoke all on all functions in schema erp_private from public;
grant execute on all functions in schema erp_private to authenticated;

create trigger obrigacoes_transicoes_append_only before update or delete on public.obrigacoes_transicoes
  for each row execute function erp_private.impedir_alteracao();
create trigger acessos_pedidos_revelacao_append_only before update or delete on public.acessos_pedidos_revelacao
  for each row execute function erp_private.impedir_alteracao();
create trigger auditoria_eventos_append_only before update or delete on public.auditoria_eventos
  for each row execute function erp_private.impedir_alteracao();

create trigger clientes_carimbo before update on public.clientes
  for each row execute function erp_private.carimbar_atualizacao();
create trigger contratos_carimbo before update on public.contratos
  for each row execute function erp_private.carimbar_atualizacao();
create trigger acessos_referencias_carimbo before update on public.acessos_referencias
  for each row execute function erp_private.carimbar_atualizacao();
create trigger obrigacoes_instancias_carimbo before update on public.obrigacoes_instancias
  for each row execute function erp_private.carimbar_atualizacao();
create trigger obrigacoes_instancias_proteger_estado before update on public.obrigacoes_instancias
  for each row execute function erp_private.proteger_estado_obrigacao();

create trigger regras_proteger_publicada before update on public.regras_obrigacao_versoes
  for each row execute function erp_private.proteger_regra_publicada();
create trigger regras_impedir_delete before delete on public.regras_obrigacao_versoes
  for each row when (old.estado_validacao <> 'rascunho') execute function erp_private.impedir_alteracao();

create trigger obrigacoes_fases_sincronizar after insert or update or delete on public.obrigacoes_fases
  for each row execute function erp_private.sincronizar_prazos_instancia();

create trigger clientes_auditar after insert or update or delete on public.clientes
  for each row execute function erp_private.auditar();
create trigger cliente_perfil_fiscal_auditar after insert or update or delete on public.cliente_perfil_fiscal
  for each row execute function erp_private.auditar();
create trigger cliente_equipa_auditar after insert or update or delete on public.cliente_equipa
  for each row execute function erp_private.auditar();
create trigger utilizador_papeis_auditar after insert or update or delete on public.utilizador_papeis
  for each row execute function erp_private.auditar();
create trigger acessos_temporarios_auditar after insert or update or delete on public.acessos_temporarios
  for each row execute function erp_private.auditar();
create trigger contratos_auditar after insert or update or delete on public.contratos
  for each row execute function erp_private.auditar();
create trigger acessos_referencias_auditar after insert or update or delete on public.acessos_referencias
  for each row execute function erp_private.auditar();
create trigger regras_auditar after insert or update or delete on public.regras_obrigacao_versoes
  for each row execute function erp_private.auditar();
create trigger prorrogacoes_auditar after insert or update or delete on public.prorrogacoes
  for each row execute function erp_private.auditar();

-- ---------------------------------------------------------------------------
-- 11. RLS: política restritiva transversal + políticas permissivas por tabela
-- A restritiva exige sessão de equipa válida (perfil ativo, aal2, não portal).
-- Escritas de estado e de históricos só por RPC security definer (sem política de escrita).
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'organizacoes', 'papeis', 'permissoes', 'papeis_permissoes', 'utilizador_papeis',
    'clientes', 'cliente_equipa', 'acessos_temporarios', 'cliente_perfil_fiscal',
    'servicos', 'contratos', 'contratos_servicos',
    'tipos_obrigacao', 'tipos_obrigacao_servicos', 'regras_obrigacao_versoes', 'feriados',
    'prorrogacoes', 'prorrogacoes_tipos_obrigacao',
    'obrigacoes_instancias', 'obrigacoes_fases', 'obrigacoes_transicoes_permitidas', 'obrigacoes_transicoes',
    'acessos_referencias', 'acessos_pedidos_revelacao', 'auditoria_eventos']
  loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format(
      'create policy %I on public.%I as restrictive for all to authenticated using (erp_private.sessao_equipa_valida())',
      t || '_sessao_equipa', t);
  end loop;
end
$$;

-- Portal: tabela própria com restritiva diferente (o membro vê as suas ligações).
revoke all on public.portal_membros from anon, authenticated;
grant select on public.portal_membros to authenticated;
create policy portal_membros_sessao on public.portal_membros as restrictive for all to authenticated
  using (erp_private.sessao_equipa_valida() or (erp_private.e_portal() and utilizador_id = (select auth.uid())));
create policy portal_membros_ver on public.portal_membros for select to authenticated
  using ((erp_private.e_portal() and utilizador_id = (select auth.uid()) and ativo)
         or erp_private.pode('M14', 'V', cliente_id));

-- Identidade e permissões
create policy organizacoes_ver on public.organizacoes for select to authenticated
  using (id = erp_private.organizacao_atual());
create policy papeis_ver on public.papeis for select to authenticated
  using (organizacao_id = erp_private.organizacao_atual());
create policy permissoes_ver on public.permissoes for select to authenticated using (true);
create policy papeis_permissoes_ver on public.papeis_permissoes for select to authenticated
  using (exists (select 1 from public.papeis p where p.id = papel_id and p.organizacao_id = erp_private.organizacao_atual()));
create policy utilizador_papeis_ver on public.utilizador_papeis for select to authenticated
  using (organizacao_id = erp_private.organizacao_atual()
         and (utilizador_id = (select auth.uid()) or erp_private.pode('M18', 'V')));
create policy acessos_temporarios_ver on public.acessos_temporarios for select to authenticated
  using (organizacao_id = erp_private.organizacao_atual()
         and (utilizador_id = (select auth.uid()) or erp_private.pode('M18', 'V')));

-- Clientes
grant insert, update on public.clientes to authenticated;
create policy clientes_ver on public.clientes for select to authenticated
  using (organizacao_id = erp_private.organizacao_atual() and erp_private.pode('M02', 'V', id));
create policy clientes_criar on public.clientes for insert to authenticated
  with check (organizacao_id = erp_private.organizacao_atual() and erp_private.pode('M02', 'C'));
create policy clientes_editar on public.clientes for update to authenticated
  using (organizacao_id = erp_private.organizacao_atual() and erp_private.pode('M02', 'E', id))
  with check (organizacao_id = erp_private.organizacao_atual()
              and (eliminado_em is null or erp_private.pode('M02', 'D', id)));

create policy cliente_equipa_ver on public.cliente_equipa for select to authenticated
  using (organizacao_id = erp_private.organizacao_atual()
         and (utilizador_id = (select auth.uid()) or erp_private.pode('M18', 'V') or erp_private.na_carteira(cliente_id)));

grant insert on public.cliente_perfil_fiscal to authenticated;
create policy cliente_perfil_fiscal_ver on public.cliente_perfil_fiscal for select to authenticated
  using (erp_private.pode('M02', 'V', cliente_id));
create policy cliente_perfil_fiscal_propor on public.cliente_perfil_fiscal for insert to authenticated
  with check (organizacao_id = erp_private.organizacao_atual()
              and estado_validacao = 'por_validar'
              and erp_private.pode('M02', 'E', cliente_id));

-- Serviços e contratos
create policy servicos_ver on public.servicos for select to authenticated
  using (organizacao_id = erp_private.organizacao_atual());
grant insert, update on public.contratos to authenticated;
create policy contratos_ver on public.contratos for select to authenticated
  using (erp_private.pode('M10', 'V', cliente_id));
create policy contratos_criar on public.contratos for insert to authenticated
  with check (organizacao_id = erp_private.organizacao_atual() and erp_private.pode('M10', 'C', cliente_id));
create policy contratos_editar on public.contratos for update to authenticated
  using (erp_private.pode('M10', 'E', cliente_id))
  with check (organizacao_id = erp_private.organizacao_atual());
create policy contratos_servicos_ver on public.contratos_servicos for select to authenticated
  using (erp_private.pode('M10', 'V', cliente_id) or erp_private.pode('M05', 'V', cliente_id));

-- Motor de obrigações (catálogo legível pela equipa da organização; escrita de regras só em rascunho)
create policy tipos_obrigacao_ver on public.tipos_obrigacao for select to authenticated
  using (organizacao_id = erp_private.organizacao_atual());
create policy tipos_obrigacao_servicos_ver on public.tipos_obrigacao_servicos for select to authenticated
  using (exists (select 1 from public.tipos_obrigacao t
                 where t.id = tipo_obrigacao_id and t.organizacao_id = erp_private.organizacao_atual()));
grant insert, update, delete on public.regras_obrigacao_versoes to authenticated;
create policy regras_ver on public.regras_obrigacao_versoes for select to authenticated
  using (organizacao_id = erp_private.organizacao_atual());
create policy regras_criar on public.regras_obrigacao_versoes for insert to authenticated
  with check (organizacao_id = erp_private.organizacao_atual()
              and estado_validacao = 'rascunho' and erp_private.pode('M06', 'C'));
create policy regras_editar_rascunho on public.regras_obrigacao_versoes for update to authenticated
  using (organizacao_id = erp_private.organizacao_atual()
         and estado_validacao = 'rascunho' and erp_private.pode('M06', 'E'))
  with check (estado_validacao = 'rascunho');
create policy regras_apagar_rascunho on public.regras_obrigacao_versoes for delete to authenticated
  using (organizacao_id = erp_private.organizacao_atual()
         and estado_validacao = 'rascunho' and erp_private.pode('M06', 'E'));
create policy feriados_ver on public.feriados for select to authenticated
  using (organizacao_id = erp_private.organizacao_atual());
grant insert on public.prorrogacoes, public.prorrogacoes_tipos_obrigacao to authenticated;
create policy prorrogacoes_ver on public.prorrogacoes for select to authenticated
  using (organizacao_id = erp_private.organizacao_atual());
create policy prorrogacoes_registar on public.prorrogacoes for insert to authenticated
  with check (organizacao_id = erp_private.organizacao_atual()
              and estado = 'rascunho' and registado_por = (select auth.uid())
              and erp_private.pode('M06', 'C'));
create policy prorrogacoes_tipos_ver on public.prorrogacoes_tipos_obrigacao for select to authenticated
  using (exists (select 1 from public.prorrogacoes p
                 where p.id = prorrogacao_id and p.organizacao_id = erp_private.organizacao_atual()));
create policy prorrogacoes_tipos_registar on public.prorrogacoes_tipos_obrigacao for insert to authenticated
  with check (exists (select 1 from public.prorrogacoes p
                      where p.id = prorrogacao_id and p.estado = 'rascunho'
                        and p.registado_por = (select auth.uid())));

-- Instâncias: leitura por carteira; edição só de colunas não protegidas (responsável, prazo manual).
grant update (responsavel_id, revisor_id, prazo_interno_manual) on public.obrigacoes_instancias to authenticated;
create policy obrigacoes_ver on public.obrigacoes_instancias for select to authenticated
  using (organizacao_id = erp_private.organizacao_atual() and erp_private.pode('M05', 'V', cliente_id));
create policy obrigacoes_editar on public.obrigacoes_instancias for update to authenticated
  using (erp_private.pode('M05', 'E', cliente_id))
  with check (organizacao_id = erp_private.organizacao_atual());

-- Portal (achado A-02): o membro do portal nunca lê a tabela base (a restritiva
-- sessao_equipa_valida() exclui-o). Lê esta vista, que pertence ao dono do esquema,
-- filtra por portal_tem_cliente() e só expõe colunas e um estado simplificado.
-- [Proposta] O mapeamento do estado para o cliente depende de decisão do Luiz.
create view public.portal_obrigacoes with (security_invoker = false) as
  select o.id, o.cliente_id, o.tipo_obrigacao_id, o.periodo_codigo, o.periodo_inicio, o.periodo_fim,
         case o.estado
           when 'nao_aplicavel' then 'nao_aplicavel'
           when 'aguarda_documentacao' then 'aguarda_documentacao'
           when 'submetida' then 'submetida'
           when 'concluida' then 'concluida'
           else 'em_curso' end as estado_cliente
  from public.obrigacoes_instancias o
  where erp_private.portal_tem_cliente(o.cliente_id);
revoke all on public.portal_obrigacoes from anon, authenticated;
grant select on public.portal_obrigacoes to authenticated;

-- Testes negativos obrigatórios antes da F3 (T-DB, ver 07_TESTING/TEST_MATRIX.md):
--  1. Membro do portal do cliente A: select na vista devolve só linhas de A; zero linhas de B.
--  2. Membro do portal: select direto em obrigacoes_instancias e noutras tabelas de negócio devolve zero linhas ou erro.
--  3. Beneficiário de acesso temporário (M05, V) sem papel no cliente: lê M05; não edita M05; não revela M04.
--  4. Utilizador com papel de carteira: sem linha em cliente_equipa, não vê o cliente.
--  5. Equipa sem aal2 ou com perfil inativo: zero linhas em todas as tabelas.
create policy obrigacoes_fases_ver on public.obrigacoes_fases for select to authenticated
  using (organizacao_id = erp_private.organizacao_atual() and erp_private.pode('M05', 'V', cliente_id));
create policy transicoes_permitidas_ver on public.obrigacoes_transicoes_permitidas for select to authenticated
  using (true);
create policy obrigacoes_transicoes_ver on public.obrigacoes_transicoes for select to authenticated
  using (organizacao_id = erp_private.organizacao_atual() and erp_private.pode('M05', 'V', cliente_id));

-- Cofre: metadados por carteira; pedidos de revelação só via RPC.
grant insert, update on public.acessos_referencias to authenticated;
create policy acessos_referencias_ver on public.acessos_referencias for select to authenticated
  using (organizacao_id = erp_private.organizacao_atual() and erp_private.pode('M04', 'V', cliente_id));
create policy acessos_referencias_criar on public.acessos_referencias for insert to authenticated
  with check (organizacao_id = erp_private.organizacao_atual() and erp_private.pode('M04', 'C', cliente_id));
create policy acessos_referencias_editar on public.acessos_referencias for update to authenticated
  using (erp_private.pode('M04', 'E', cliente_id))
  with check (organizacao_id = erp_private.organizacao_atual());
create policy acessos_pedidos_revelacao_ver on public.acessos_pedidos_revelacao for select to authenticated
  using (organizacao_id = erp_private.organizacao_atual()
         and (utilizador_id = (select auth.uid()) or erp_private.pode('M20', 'V', cliente_id)));

-- Auditoria: leitura por permissão M20 (com cliente, respeita a carteira).
create policy auditoria_ver on public.auditoria_eventos for select to authenticated
  using (organizacao_id = erp_private.organizacao_atual() and erp_private.pode('M20', 'V', cliente_id));

-- ---------------------------------------------------------------------------
-- 12. Vista do mapa mensal: "Em atraso" derivado na leitura (nunca persistido)
-- ---------------------------------------------------------------------------
create view public.obrigacoes_mapa with (security_invoker = true) as
select
  o.*,
  (o.estado not in ('concluida', 'nao_aplicavel')
     and o.prazo_legal_proximo < erp_private.hoje_lisboa())   as atraso_legal,
  (o.estado not in ('concluida', 'nao_aplicavel')
     and o.prazo_interno_proximo < erp_private.hoje_lisboa()) as atraso_interno,
  case when o.estado not in ('concluida', 'nao_aplicavel')
            and o.prazo_legal_proximo < erp_private.hoje_lisboa()
       then 'em_atraso' else o.estado end                     as estado_apresentado
from public.obrigacoes_instancias o;
revoke all on public.obrigacoes_mapa from anon, authenticated;
grant select on public.obrigacoes_mapa to authenticated;

-- ---------------------------------------------------------------------------
-- 13. RPC única de transição (esqueleto). Validações de evidências, tarefas e
-- quatro olhos ficam por implementar (OBLIGATIONS_ENGINE_DESIGN.md 5.3 e 5.6).
-- ---------------------------------------------------------------------------
create or replace function public.obrigacao_transicionar(
  p_obrigacao uuid, p_para text, p_versao int, p_motivo text default null, p_categoria_bloqueio text default null)
returns public.obrigacoes_instancias
language plpgsql security definer set search_path = '' as $$
declare
  o public.obrigacoes_instancias;
  t public.obrigacoes_transicoes_permitidas;
  v_de text;
begin
  select * into o from public.obrigacoes_instancias where id = p_obrigacao for update;
  if not found then
    raise exception 'nao_encontrada' using errcode = 'P0002';
  end if;
  if o.versao <> p_versao then
    raise exception 'conflito_versao' using errcode = '40001';
  end if;
  v_de := o.estado;

  select tp.* into t
  from public.obrigacoes_transicoes_permitidas tp
  where (tp.de = o.estado and tp.para = p_para)
     or (o.estado = 'bloqueada' and tp.de = 'bloqueada' and tp.para = 'anterior' and p_para = o.estado_antes_bloqueio)
     or (tp.de = '*' and tp.para = p_para and o.estado not in ('concluida', 'nao_aplicavel', 'bloqueada'))
  order by (tp.de = '*')
  limit 1;
  if not found then
    raise exception 'transicao_invalida: % -> %', o.estado, p_para using errcode = '22023';
  end if;
  if not erp_private.pode('M05', t.operacao, o.cliente_id) then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
  if t.requer_motivo and coalesce(length(trim(p_motivo)), 0) < 10 then
    raise exception 'motivo_obrigatorio' using errcode = '22023';
  end if;

  update public.obrigacoes_instancias
     set estado = p_para,
         estado_antes_bloqueio = case when p_para = 'bloqueada' then o.estado end,
         motivo_bloqueio_categoria = case when p_para = 'bloqueada' then p_categoria_bloqueio end,
         motivo_estado = p_motivo,
         ciclo = case when o.estado = 'concluida' then o.ciclo + 1 else o.ciclo end,
         concluida_em = case when p_para = 'concluida' then now() end
   where id = o.id
  returning * into o;

  insert into public.obrigacoes_transicoes (organizacao_id, obrigacao_id, cliente_id, tipo_evento, de, para, motivo, autor_id, ciclo)
  values (o.organizacao_id, o.id, o.cliente_id,
          case when v_de = 'concluida' then 'reaberta' else 'transicao' end,
          v_de, p_para, p_motivo, (select auth.uid()), o.ciclo);
  return o;
end
$$;
revoke all on function public.obrigacao_transicionar(uuid, text, int, text, text) from public, anon;
grant execute on function public.obrigacao_transicionar(uuid, text, int, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 14. Dados de configuração do desenho (não são dados da empresa)
-- ---------------------------------------------------------------------------
insert into public.permissoes (modulo, operacao)
select 'M' || lpad(m::text, 2, '0'), op
from generate_series(1, 22) as m
cross join unnest(array['V', 'C', 'E', 'A', 'D', 'X', 'R']) as op;

-- Transições de OBLIGATIONS_ENGINE_DESIGN.md 5.3. Operação: E executar, A aprovar.
insert into public.obrigacoes_transicoes_permitidas (de, para, operacao, requer_motivo, requer_evidencia, automatica_permitida) values
  ('pendente',             'aguarda_documentacao', 'E', false, false, true),
  ('aguarda_documentacao', 'pendente',             'E', false, false, true),
  ('pendente',             'em_execucao',          'E', false, false, false),
  ('aguarda_documentacao', 'em_execucao',          'E', false, false, false),
  ('em_execucao',          'aguarda_documentacao', 'E', false, false, true),
  ('em_execucao',          'em_revisao',           'E', false, false, false),
  ('em_revisao',           'em_execucao',          'A', true,  false, false),
  ('em_revisao',           'pronta_submissao',     'A', false, false, false),
  ('pronta_submissao',     'em_execucao',          'E', true,  false, false),
  ('pronta_submissao',     'submetida',            'A', false, true,  false),
  ('submetida',            'em_execucao',          'A', true,  false, false),
  ('submetida',            'concluida',            'E', false, true,  false),
  ('concluida',            'em_execucao',          'A', true,  false, false),
  ('*',                    'bloqueada',            'E', true,  false, false),
  ('bloqueada',            'anterior',             'E', false, false, false),
  ('pendente',             'nao_aplicavel',        'A', true,  false, true),
  ('aguarda_documentacao', 'nao_aplicavel',        'A', true,  false, true),
  ('nao_aplicavel',        'pendente',             'A', true,  false, false);
