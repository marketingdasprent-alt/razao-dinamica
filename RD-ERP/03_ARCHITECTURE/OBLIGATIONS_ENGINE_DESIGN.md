Estado: Proposto

# Desenho do motor de obrigações, mapa mensal, calendário, tarefas, fecho mensal, pedidos de documentos e notificações (RD-01, agente A10)

Autor: A10 Workflow Automation Engineer. Data: 2026-12-09.
Módulos: M05 (lógica, não UI), M06, M07, M08, M09, M13 e notificações transversais.

## 0. Como ler este documento

- Base: `00_PROJECT_MANAGEMENT/RD-01_BRIEF.md`; `01_DISCOVERY/FISCAL_OBLIGATIONS_RESEARCH.md` (A03, secções 1 a 6, citado como "A03 §n"); `01_DISCOVERY/PROCESS_MAPPING.md` (A02, P02, P05, P07, citado como "A02 Pnn"); `01_DISCOVERY/PORTUGAL_ERP_BENCHMARK.md` (secção "Melhores referências de UX", citado como "Benchmark"); `03_ARCHITECTURE/TECHNOLOGY_COMPARISON.md` e `03_ARCHITECTURE/ARCHITECTURE_PROPOSAL.md` (A06). A pasta `ADR/` estava vazia à data da leitura; este desenho segue a linha de A06 (Supabase Cron + funções SQL idempotentes + Supabase Queues, ADR-005 referido na proposta).
- Este documento não introduz afirmações externas novas. Prazos e regras fiscais citados vêm de A03, onde têm fonte e marca de verificação; não há entradas novas para `01_DISCOVERY/SOURCES.md`.
- Todos os prazos, exemplos de regras e casos de teste são para desenho e teste do motor. **Nenhuma regra entra em produção sem validação por contabilista certificado (CC)** (brief, M06; A03 §8).
- Dados de exemplo são sintéticos e marcados como tal.
- Nomes de tabelas seguem os exemplos de A06 (`ARCHITECTURE_PROPOSAL.md` §5.1): `entidades` (clientes), `enquadramentos`, `servicos_contratados`, `tipos_obrigacao`, `regras_obrigacao`, `obrigacoes`, `estados_obrigacao`, `evidencias`, `tarefas`, `modelos_tarefa`, `recorrencias`, `fechos_mensais`, `documentos`, `pedidos_documentos`. Onde este documento precisa de tabelas novas, propõe nomes no mesmo estilo (secção 13).

## 1. Resumo das decisões propostas

| Tema | Proposta | Marca |
|---|---|---|
| Unidade de trabalho | Uma `obrigacoes` (instância) por entidade + tipo de obrigação + período de referência, com chave natural única sem a versão da regra | [Proposta] |
| Regras | Versionadas, vigência sobre o período de referência, ciclo rascunho, validada_cc, publicada, revogada | [Proposta] (alinhado com A03 §6.6) |
| Perfil fiscal | `enquadramentos` com histórico (vigente_desde, vigente_ate); o motor lê o perfil vigente numa data de avaliação definida pela regra | [Proposta] |
| Prazo legal efetivo | Prorrogação validada > data oficial publicada > data calculada | [Proposta] (A03 §1.2 e §7.1) |
| Prazo interno | Deslocamento em dias úteis antes do prazo legal efetivo, configurável por tipo, gabinete e entidade, nunca posterior ao legal | [Proposta] |
| Estados | 9 estados persistidos + "Em atraso" derivado (não persistido), fases (preparação, submissão, aceitação, pagamento) em linhas próprias | [Proposta] |
| Transições | Tabela de transições permitidas + RPC única + trigger de proteção + histórico append-only | [Proposta] (A06 §5.2.5) |
| Agendamento | pg_cron a chamar funções SQL idempotentes; email via fila pgmq consumida por Edge Function | [Proposta] (A06 §9) |
| Recorrência de tarefas | Modelo próprio orientado ao período, exportável para RRULE só no calendário iCal | [Proposta] |
| Notificações | Outbox na mesma transação, preferências por utilizador, digest diário, deduplicação por chave | [Proposta] |

Divergências face a A06, para conciliar com A06 e A07:

1. A06 (`TECHNOLOGY_COMPARISON.md` §9) refere idempotência por restrição única "(cliente, obrigação, versão da regra, período)". Este desenho recomenda **excluir a versão da chave**: com a versão na chave, publicar uma versão nova geraria uma segunda instância para o mesmo cliente e período. A versão usada fica como coluna da instância.
2. A06 (`ARCHITECTURE_PROPOSAL.md` §5.2.5) lista "Em atraso" no tipo enumerado. Este desenho recomenda que "Em atraso" seja **derivado** (secção 5.4). O enumerado persistido fica com 9 valores; o valor apresentado ao utilizador continua a ter 10.

## 2. Catálogo e regras (M06)

### 2.1 Catálogo de tipos de obrigação

`tipos_obrigacao` guarda o que não muda com a lei: código estável (ex.: `IVA_DP_MENSAL`, ligado ao ID OB-01 de A03), nome, entidade destinatária (AT, SS, IRN, Fundos, Interna), fases aplicáveis, se gera pagamento, grupo de coluna do mapa (ex.: "IVA", "Salários", "Anuais"), ordem de coluna, se está ativo no catálogo, e requisitos de evidência por fase.

[Proposta] Os tipos raros do calendário AT entram como inativos (A03 §2, nota final; decisão pendente 6 de A03).

Fases possíveis por tipo (A03 §4):

| Fase | Significado | Exemplos |
|---|---|---|
| `preparacao` | Trabalho interno até a declaração estar pronta | Fecho de lançamentos, processamento salarial |
| `submissao` | Entrega no portal (AT, SS Direta, IRN) | Declaração periódica de IVA, DMR, DRI |
| `aceitacao` | Resultado da validação central | Declaração certa ou com erros centrais |
| `pagamento` | Pagamento do imposto ou contribuição, normalmente pelo cliente | Guia de IVA, retenções, SS |

Um tipo só de pagamento (ex.: OB-20 pagamentos por conta de IRC) tem `preparacao` e `pagamento`. Um tipo só declarativo (ex.: OB-08 comunicação de faturas) tem `preparacao`, `submissao`, `aceitacao`.

### 2.2 Regras versionadas

`regras_obrigacao` (uma linha por versão) segue o modelo de A03 §6.1 e §6.2, com estes acréscimos [Proposta]:

- `periodicidade`: `mensal`, `trimestral`, `anual`, `prestacoes` (datas múltiplas no ano), `evento`.
- `momento_avaliacao`: data do período em que o perfil fiscal é lido: `fim_periodo` (defeito), `inicio_periodo`, `qualquer_dia` (aplica se o perfil cumprir a condição em algum dia do período).
- `prazos`: objeto JSON com uma entrada por fase (`submissao`, `pagamento`, `aceitacao` opcional), cada uma com um dos tipos de A03 §6.3 (`relativo_fim_periodo`, `data_fixa_ano_seguinte`, `janela`, `datas_multiplas`, `relativo_evento`).
- `excecoes`: lista de exceções da própria versão (ex.: IVA de junho e julho e 2.º trimestre a 20/09 e 25/09, A03 §1.4).
- `aplica_ferias_fiscais`: booleano; quando verdadeiro, a regra transversal de agosto (art. 57.º-A LGT, A03 §1.3) aplica-se. As férias contributivas da SS (A03 §1.5) ficam como exceções nas regras OB-28 a OB-31, porque o seu efeito é diferente.
- `politica_ajuste`: `nenhum` ou `proximo_dia_util` (A03 §6.4). Nunca antecipa.
- `prazo_interno_defeito`: dias úteis antes do prazo legal efetivo, por fase.
- `fonte_ids`, `fonte_url`, `fonte_data_consulta`, `estado_validacao`, `validado_por`, `validado_em`, `publicado_por`, `publicado_em`, `notas_cc`.

Invariantes [Proposta]:

1. Para cada tipo, as vigências das versões `publicada` não se sobrepõem (restrição de exclusão sobre `daterange(vigencia_inicio, vigencia_fim)` filtrada por estado).
2. Uma versão `publicada` é imutável. Corrigir é criar versão nova e revogar a anterior a partir de um período.
3. Publicar exige `validado_por` com papel CC e um teste de regressão verde contra as datas oficiais disponíveis (A03 §6.7; secção 12 deste documento).
4. A vigência é sobre o **período de referência**, nunca sobre a data de cálculo (A03 §6.1).

### 2.3 Perfil fiscal com histórico

`enquadramentos` (dono: contexto Clientes, A06 §5.1) guarda os campos de A03 §6.1 (tipo de entidade, regime de IVA, regime de rendimento, contabilidade organizada, trabalhadores, não residentes, operações intracomunitárias, faixa de lucro tributável, inventário, senhorio, período de tributação, CAE, município fiscal) com `vigente_desde` e `vigente_ate`.

Regras [Proposta]:

- Sem sobreposição de vigências por entidade (restrição de exclusão).
- Alterar um campo fecha a linha vigente na véspera e abre outra. Nunca `update` sobre campos fiscais de uma linha com instâncias já geradas.
- Cada alteração exige motivo e, para campos que mudam obrigações (regime de IVA, regime de rendimento, trabalhadores), validação por CC antes de produzir efeitos no motor (`estado_validacao` na linha). Enquanto não validada, o motor usa a linha anterior e o mapa mostra um aviso na entidade.
- Enquadramentos compostos por camadas (E01 a E12 de A03 §5): o perfil guarda os atributos, não o código E. O código E é calculado para leitura (filtros e relatórios) por uma função `classificar_enquadramento(perfil)`. Assim, uma sociedade que é E02 + E03 + E04 não precisa de três registos.

Exemplo de mapeamento atributos para camadas, a validar por CC:

| Camada | Condição no perfil (indicativa) |
|---|---|
| E01 | `tipo_entidade = pessoa_coletiva` e `regime_rendimento = irc_geral` e `regime_iva = normal_mensal` |
| E02 | igual a E01 com `regime_iva = normal_trimestral` |
| E03 | `tem_trabalhadores = true` |
| E04 | `paga_rendimentos_com_retencao = true` |
| E05 | `tipo_entidade in (eni, profissional_independente)` e `regime_rendimento = irs_simplificado` e `regime_iva = normal_trimestral` |
| E06 | `tipo_entidade in (eni, profissional_independente)` e `contabilidade_organizada = true` |
| E07 | `regime_iva = isento_53` |
| E08 | `regime_iva = pequenos_retalhistas` |
| E09 | `senhorio = true` |
| E10 | `tipo_entidade = esfl` |
| E11 | `lucro_tributavel_ano_anterior_faixa = acima_1500000` |
| E12 | `tipo_entidade = particular` e sem atividade |

### 2.4 Serviços contratados e responsabilidade

O motor só gera instâncias de obrigações que o gabinete assume. `servicos_contratados` (contexto Clientes) indica, por entidade, que grupos de obrigações estão no âmbito (ex.: contabilidade e IVA, salários, IRS pessoal) com `responsavel_desde` e `responsavel_ate`. [Proposta] Tabela de ligação `tipos_obrigacao_servico` associa cada tipo a um ou mais serviços.

Uma obrigação aplica-se a uma entidade num período quando: (a) a regra vigente para o período avalia verdadeiro contra o perfil na data de avaliação; (b) existe serviço contratado que cobre o tipo; (c) o período está dentro da janela de responsabilidade do gabinete (secção 3.5).

### 2.5 Avaliação das condições

Condições em JSON declarativo (A03 §6.2): `all`, `any`, `not`, e folhas `{campo, op, valor}` com operadores `eq`, `neq`, `in`, `nin`, `gt`, `gte`, `lt`, `lte`, `is_true`, `is_false`. [Proposta] Sem expressões livres nem código: a avaliação é uma função SQL pura, testável e auditável. Campos permitidos vêm de uma lista branca (`campos_perfil_permitidos`) para que um erro de digitação falhe na validação da regra e não silenciosamente na avaliação.

```sql
-- Pseudocódigo: avaliação recursiva das condições contra o perfil (jsonb).
create function obrigacoes_private.avaliar_condicao(c jsonb, perfil jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare v jsonb; x jsonb;
begin
  if c ? 'all' then
    for x in select * from jsonb_array_elements(c->'all') loop
      if not obrigacoes_private.avaliar_condicao(x, perfil) then return false; end if;
    end loop; return true;
  elsif c ? 'any' then
    for x in select * from jsonb_array_elements(c->'any') loop
      if obrigacoes_private.avaliar_condicao(x, perfil) then return true; end if;
    end loop; return false;
  elsif c ? 'not' then
    return not obrigacoes_private.avaliar_condicao(c->'not', perfil);
  end if;
  v := perfil -> (c->>'campo');
  if v is null then
    raise exception 'campo % ausente no perfil', c->>'campo';  -- nunca assumir falso
  end if;
  return case c->>'op'
    when 'eq'  then v = c->'valor'
    when 'neq' then v <> c->'valor'
    when 'in'  then (c->'valor') @> jsonb_build_array(v)
    when 'nin' then not (c->'valor') @> jsonb_build_array(v)
    when 'gte' then (v)::numeric >= (c->>'valor')::numeric
    when 'is_true' then v = 'true'::jsonb
    -- restantes operadores análogos
  end;
end $$;
```

Um campo em falta no perfil levanta erro e gera alerta de "perfil incompleto" em vez de decidir "não aplica". Isto evita falsos negativos silenciosos (A03 §7.5).

## 3. Geração de instâncias (M06 para M05)

### 3.1 Período de referência e chave natural

| Periodicidade | `periodo_codigo` | `periodo_inicio` / `periodo_fim` |
|---|---|---|
| mensal | `2026-03` | 2026-03-01 / 2026-03-31 |
| trimestral | `2026-T1` | 2026-01-01 / 2026-03-31 |
| anual | `2026` | 2026-01-01 / 2026-12-31 (ano civil; outros períodos de tributação dependem da decisão pendente 5 de A03) |
| prestacoes | `2026-P1`, `2026-P2`, `2026-P3` | período do exercício a que respeita; cada prestação é uma instância |
| evento | `EV-<id do evento>` | data do evento / data do evento |

Chave natural: `unique (entidade_id, tipo_obrigacao_id, periodo_codigo)`. A versão da regra usada (`regra_obrigacao_id`) é coluna, não chave (secção 1, divergência 1).

### 3.2 Algoritmo de geração

[Proposta] Função `gerar_obrigacoes(p_data_referencia date, p_entidade_id uuid default null, p_tipo_id uuid default null, p_simulacao boolean default false)`:

1. Calcula o horizonte: períodos cujo prazo legal calculado cai entre `p_data_referencia - 60 dias` e `p_data_referencia + horizonte` (defeito: 3 meses para mensais e trimestrais, 14 meses para anuais e prestações). A janela para trás permite apanhar entidades criadas com atraso.
2. Para cada entidade ativa ou inativa ainda dentro da janela de responsabilidade, para cada tipo ativo, para cada período do horizonte:
   - escolhe a versão `publicada` cuja vigência contém o período; se não existir, regista alerta "sem regra vigente" e segue;
   - lê o perfil vigente na data de avaliação (`momento_avaliacao`);
   - verifica serviço contratado e janela de responsabilidade;
   - avalia as condições.
3. Se aplica: `insert ... on conflict (entidade_id, tipo_obrigacao_id, periodo_codigo) do nothing returning id`. Só para linhas efetivamente inseridas: cria as fases, calcula datas (secção 4), cria tarefas a partir dos modelos ligados (secção 7), regista evento `gerada` no histórico.
4. Se não aplica e existe instância: trata conforme secção 3.4.
5. Em simulação, devolve as diferenças (a criar, a marcar não aplicável, a recalcular) sem escrever. A simulação alimenta o ecrã de pré-visualização antes de publicar uma regra ou validar um enquadramento.

Idempotência: correr duas vezes com os mesmos dados produz o mesmo resultado; a segunda execução não cria nada. A função pega um `pg_try_advisory_xact_lock` por entidade para evitar duas gerações concorrentes da mesma entidade (job noturno + gatilho por alteração de perfil).

### 3.3 Não aplicável: ausência vs estado

[Proposta] O motor **não** cria instâncias para combinações que não aplicam (seriam entidades x 43 tipos x 12 meses). Uma célula sem instância aparece no mapa como "Não aplicável" derivado (cinzento, sem histórico). O estado persistido `nao_aplicavel` só existe quando uma instância foi criada e depois dispensada (por motor ou por CC), para manter rasto.

### 3.4 O que acontece quando algo muda

| Evento | Efeito nas instâncias | Quem decide |
|---|---|---|
| Enquadramento muda (linha nova validada) | Reavaliação da entidade desde o primeiro período afetado (`vigente_desde`). Novas aplicáveis: geradas. Deixam de aplicar e estão em `pendente` sem evidências nem tarefas concluídas: passam a `nao_aplicavel` com motivo `enquadramento_alterado` (automático, reversível). Deixam de aplicar e já têm trabalho: ficam como estão e geram alerta "rever aplicabilidade" para o CC. | Motor, com alerta ao CC |
| Mudança a meio do período | Se o perfil muda dentro do período, a instância recebe `periodo_misto = true` e alerta ao CC. O efeito fiscal exato de cada caso (ex.: saída do art. 53.º a meio do ano) é [Por validar] por CC; o motor só sinaliza | CC |
| Nova versão de regra publicada | Reavaliação de todos os períodos ≥ `vigencia_inicio` em instâncias não terminais: recálculo de datas (com histórico de data anterior e nova) e reavaliação de aplicabilidade como acima. Instâncias em `submetida` ou `concluida` nunca são alteradas (A03 §6.6) | Motor, depois da publicação pelo CC |
| Regra revogada sem substituta | Sem geração para períodos futuros; instâncias abertas recebem alerta | CC |
| Prorrogação validada | Recálculo da fase afetada nas instâncias abrangidas (secção 4.4) | Motor, depois da validação |
| Data oficial importada | Recálculo do prazo legal efetivo e alerta se divergir do calculado (secção 4.3) | Motor |
| Entidade desativada em data D | Sem geração para períodos que começam depois de D. Instâncias de períodos anteriores a D com fases por cumprir mantêm-se e ficam marcadas `entidade_inativa = true`; a decisão de as cumprir ou passar a outro gabinete é do gestor (decisão pendente 4). Instâncias de períodos posteriores em `pendente`: `nao_aplicavel` com motivo `entidade_inativa` | Gestor |
| Serviço retirado (ex.: deixa de contratar salários) | Igual à desativação, limitado aos tipos desse serviço | Gestor |
| Entidade reativada | Geração normal a partir da nova data de responsabilidade; as instâncias `nao_aplicavel` com motivo `entidade_inativa` não ressuscitam sozinhas (o CC escolhe) | Gestor e CC |

### 3.5 Entidade que entra a meio do mês

[Proposta] `servicos_contratados.responsavel_desde` define o primeiro período: por defeito, o período de referência que contém essa data. Períodos anteriores cujo prazo ainda não passou (ex.: IVA mensal de fevereiro com prazo em abril, para uma entidade que entra a 15 de março) **não** são gerados automaticamente: o onboarding (A02 P01) mostra a lista "períodos anteriores com prazo futuro" e o CC escolhe quais o gabinete assume. As escolhidas são geradas com `origem = 'onboarding'`. Decisão pendente 3.

## 4. Cálculo de datas

### 4.1 Datas por fase

Cada fase de cada instância guarda:

| Campo | Significado |
|---|---|
| `prazo_calculado` | Resultado das regras (passos a a d abaixo) |
| `prazo_oficial` | Data publicada pela AT/SS importada para esse tipo e período, se existir |
| `prazo_prorrogado` | Data de prorrogação validada aplicável, se existir |
| `prazo_legal_efetivo` | `coalesce(prazo_prorrogado, prazo_oficial, prazo_calculado)` |
| `origem_prazo` | `calculado`, `oficial`, `prorrogacao` (para mostrar no mapa e no calendário) |
| `prazo_interno` | Ver 4.5 |
| `janela_abertura` | Para regras do tipo `janela` (ex.: Modelo 3 abre a 1/04, A03 OB-24) |
| `realizada_em` | Data e hora em que a fase foi cumprida (submissão, aceitação, pagamento) |
| `realizada_por` | Utilizador ou `sistema` (ex.: integração futura) |
| `estado_fase` | Ver 5.5 |

A instância guarda ainda `concluida_em`, `submetida_fora_prazo` (boolean gravado no momento da submissão, para indicadores) e `prazo_legal_proximo` (o prazo legal efetivo da próxima fase por cumprir, mantido por trigger para indexação).

### 4.2 Ordem de cálculo

Segue A03 §6.4, com a precedência de A03 §1.2 e §7.1:

1. (a) Data base pela regra da fase.
2. (b) Exceções da própria versão (ex.: IVA junho/julho e 2.º trimestre).
3. (c) Regra de agosto, se `aplica_ferias_fiscais` e a data cair em agosto.
4. (d) Ajuste para dia útil seguinte, se `politica_ajuste = proximo_dia_util`. Fins de semana e feriados nacionais; municipais só se ativados para a entidade (decisão pendente 2 de A03).
5. Resultado: `prazo_calculado`.
6. (e) Se existe `prazo_oficial` para o tipo, período e fase: prevalece sobre o calculado. Se divergir, alerta `divergencia_prazo` ao CC com as duas datas.
7. (f) Se existe prorrogação validada que abrange a instância e a fase: prevalece sobre ambas.

```sql
-- Pseudocódigo: próximo dia útil (só adia, nunca antecipa).
create function obrigacoes_private.proximo_dia_util(p date, p_municipio text)
returns date language sql stable set search_path = '' as $$
  with recursive d(x) as (
    select p
    union all
    select x + 1 from d
    where extract(isodow from x) in (6, 7)
       or exists (select 1 from public.feriados f
                  where f.data = x
                    and (f.ambito = 'nacional'
                         or (f.ambito = 'municipal' and f.municipio = p_municipio)))
  )
  select max(x) from d;
$$;

-- Pseudocódigo: data base para relativo_fim_periodo e data_fixa_ano_seguinte.
create function obrigacoes_private.data_base(r jsonb, p_ini date, p_fim date)
returns date language plpgsql immutable set search_path = '' as $$
declare m date;
begin
  case r->>'tipo'
  when 'relativo_fim_periodo' then
    m := (date_trunc('month', p_fim) + make_interval(months => (r->>'meses')::int))::date;
    return case when r->>'dia' = 'ultimo'
                then (m + interval '1 month - 1 day')::date
                else least(m + ((r->>'dia')::int - 1),
                           (m + interval '1 month - 1 day')::date) end;
  when 'data_fixa_ano_seguinte' then
    m := make_date(extract(year from p_fim)::int + 1, (r->>'mes')::int, 1);
    return case when r->>'dia' = 'ultimo'
                then (m + interval '1 month - 1 day')::date
                else m + ((r->>'dia')::int - 1) end;
  -- 'janela', 'datas_multiplas', 'relativo_evento': análogos
  end case;
end $$;

-- Pseudocódigo: prazo legal de uma fase.
create function obrigacoes_private.calcular_prazo_fase(p_obrigacao uuid, p_fase text)
returns table (calculado date, oficial date, prorrogado date, efetivo date, origem text)
language plpgsql stable set search_path = '' as $$
declare o record; r record; d date;
begin
  select ob.*, e.municipio_fiscal into o
    from public.obrigacoes ob join public.entidades e on e.id = ob.entidade_id
   where ob.id = p_obrigacao;
  select * into r from public.regras_obrigacao where id = o.regra_obrigacao_id;

  d := obrigacoes_private.data_base(r.prazos -> p_fase, o.periodo_inicio, o.periodo_fim);  -- (a)
  d := obrigacoes_private.aplicar_excecoes(r.excecoes, p_fase, o.periodo_codigo, d);       -- (b)
  if r.aplica_ferias_fiscais and extract(month from d) = 8 then                            -- (c)
    d := make_date(extract(year from d)::int, 8, 31);
  end if;
  if r.politica_ajuste = 'proximo_dia_util' then                                           -- (d)
    d := obrigacoes_private.proximo_dia_util(d, case when o.feriados_municipais_ativos
                                                    then o.municipio_fiscal end);
  end if;
  calculado := d;
  select data into oficial from public.prazos_oficiais                                     -- (e)
   where tipo_obrigacao_id = o.tipo_obrigacao_id and periodo_codigo = o.periodo_codigo
     and fase = p_fase and estado = 'confirmado';
  select pa.nova_data into prorrogado                                                      -- (f)
    from public.prorrogacoes pa
   where pa.estado = 'validada' and p_fase = any(pa.fases)
     and obrigacoes_private.prorrogacao_abrange(pa.id, p_obrigacao)
   order by pa.validado_em desc limit 1;
  efetivo := coalesce(prorrogado, oficial, calculado);
  origem  := case when prorrogado is not null then 'prorrogacao'
                  when oficial    is not null then 'oficial' else 'calculado' end;
  return next;
end $$;
```

Nota sobre o passo (c): a regra de agosto de A03 §1.3 tem também uma componente procedimental (1.º dia útil de setembro) que não se aplica às obrigações declarativas deste catálogo [Hipótese]; a confirmar por CC antes de codificar.

### 4.3 Datas oficiais importadas

`prazos_oficiais`: datas por tipo, período e fase extraídas do calendário fiscal oficial de cada ano, com fonte e quem confirmou. [Proposta] Importação anual manual ou semiautomática (decisão pendente 3 de A03), com revisão humana obrigatória antes de `estado = 'confirmado'` porque a extração automática de PDF já gerou erros (A03 §7.4). Uma data oficial nunca adia nem antecipa silenciosamente: cada recálculo que muda o efetivo regista evento no histórico.

### 4.4 Prorrogações (override datado)

Segue A03 §6.5. `prorrogacoes` guarda: tipo(s) de obrigação, períodos abrangidos (lista ou intervalo), fases afetadas (`submissao`, `pagamento` ou ambas), nova data, `sem_penalidade`, âmbito (`nacional`, lista de municípios, filtro de tipo de sujeito), despacho (número e data), URL da fonte, `registado_por`, `validado_por` (CC), `estado` (`rascunho`, `validada`, `revogada`).

Fluxo [Proposta]:

1. Gestor ou CC regista (frequentemente na véspera do prazo, A03 §7.3: o formulário tem de ser curto).
2. O sistema mostra a pré-visualização: instâncias afetadas, data atual e nova.
3. CC valida. Segregação: quem regista não valida, exceto se a configuração do gabinete permitir um único CC (decisão pendente 7).
4. Ao validar: recálculo das fases afetadas **ainda não realizadas**; fases realizadas só recebem nota no histórico. Notificação aos responsáveis das instâncias afetadas.
5. Revogar uma prorrogação repõe o cálculo anterior pela mesma via.

```mermaid
sequenceDiagram
  autonumber
  actor G as Gestor ou CC
  actor CC as Contabilista certificado
  participant UI as ERP (backoffice)
  participant RPC as obrigacoes_private (RPC)
  participant DB as Postgres
  participant Q as Outbox / pgmq
  G->>UI: Regista despacho (tipo, períodos, fases, nova data, fonte)
  UI->>RPC: criar_prorrogacao(...)
  RPC->>DB: insert prorrogacoes (estado = rascunho)
  UI->>RPC: simular_prorrogacao(id)
  RPC-->>UI: Lista de instâncias e datas antes/depois
  CC->>UI: Valida
  UI->>RPC: validar_prorrogacao(id)
  RPC->>DB: update estado = validada (validado_por <> registado_por)
  RPC->>DB: para cada fase afetada não realizada: recalcular prazo, insert estados_obrigacao (evento prazo_alterado)
  RPC->>Q: evento prazo_prorrogado por responsável (mesma transação)
  Q-->>G: Notificação in-app e email conforme preferências
```

### 4.5 Prazo interno

[Proposta] Deslocamento em **dias úteis** antes do `prazo_legal_efetivo`, por fase. Resolução por precedência:

1. Configuração da entidade para o tipo (`prazos_internos_config` com `entidade_id`).
2. Configuração do gabinete para o tipo (`prazos_internos_config` sem `entidade_id`).
3. `prazo_interno_defeito` da regra.

Regras: o prazo interno nunca é posterior ao legal efetivo; é recalculado sempre que o legal efetivo muda (incluindo prorrogação, com opção na prorrogação de "manter prazo interno" para não aliviar o trabalho interno); um prazo interno manual numa instância (ex.: cliente pediu antecipação) é guardado como `prazo_interno_manual` e prevalece até ser limpo. Os valores de defeito do gabinete estão por definir (decisão pendente 4 de A03).

O prazo interno da fase `preparacao` alimenta também a data limite dos pedidos de documentos (secção 9).

## 5. Máquina de estados (M05)

### 5.1 Estados

| Valor persistido | Rótulo | Terminal |
|---|---|---|
| `nao_aplicavel` | Não aplicável | Sim (reversível por CC) |
| `pendente` | Pendente | Não |
| `aguarda_documentacao` | A aguardar documentação | Não |
| `em_execucao` | Em execução | Não |
| `em_revisao` | Em revisão | Não |
| `pronta_submissao` | Pronta para submissão | Não |
| `submetida` | Submetida | Não |
| `concluida` | Concluída | Sim (reabertura controlada) |
| `bloqueada` | Bloqueada | Não |
| (derivado) | Em atraso | Ver 5.4 |

### 5.2 Diagrama

```mermaid
stateDiagram-v2
  state "Pendente" as Pendente
  state "A aguardar documentação" as Aguarda
  state "Em execução" as Execucao
  state "Em revisão" as Revisao
  state "Pronta para submissão" as Pronta
  state "Submetida" as Submetida
  state "Concluída" as Concluida
  state "Bloqueada" as Bloqueada
  state "Não aplicável" as NA

  [*] --> Pendente: motor gera
  Pendente --> Aguarda: pedido de documentos aberto (auto ou manual)
  Aguarda --> Pendente: pedidos satisfeitos (auto)
  Aguarda --> Execucao: técnico inicia
  Pendente --> Execucao: técnico inicia
  Execucao --> Aguarda: falta documentação
  Execucao --> Revisao: técnico envia para revisão
  Revisao --> Execucao: revisor devolve (motivo)
  Revisao --> Pronta: revisor aprova
  Pronta --> Execucao: correção necessária (motivo)
  Pronta --> Submetida: comprovativo de submissão anexado
  Submetida --> Execucao: rejeitada ou com erros centrais (motivo)
  Submetida --> Concluida: aceitação e pagamento resolvidos + evidências
  Concluida --> Execucao: reabertura por CC (motivo, ex. substituição)
  Pendente --> Bloqueada
  Aguarda --> Bloqueada
  Execucao --> Bloqueada
  Revisao --> Bloqueada
  Pronta --> Bloqueada
  Bloqueada --> Pendente: desbloqueio (regressa ao estado anterior)
  Bloqueada --> Execucao: desbloqueio (regressa ao estado anterior)
  Pendente --> NA: motor ou CC (motivo)
  NA --> Pendente: CC reverte (motivo)
  Concluida --> [*]
```

"Em atraso" não aparece no diagrama porque não é um estado persistido: é uma marca sobre qualquer estado não terminal (5.4). As transições com fundo de diagrama de A02 P05 mantêm-se; acrescentam-se devoluções e reabertura.

### 5.3 Transições, papéis e requisitos

Tabela `transicoes_obrigacao` (configuração; dados iniciais abaixo) [Proposta]. Papéis segundo A02 §1; a implementação usa `pode(modulo, operacao)` de A06 §5.1, com a carteira (`na_carteira(entidade)`) sempre exigida.

| De | Para | Quem | Motivo obrigatório | Evidência obrigatória | Outras condições |
|---|---|---|---|---|---|
| pendente | aguarda_documentacao | sistema, técnico | Não | Não | Auto quando existe pedido de documentos aberto ligado |
| aguarda_documentacao | pendente | sistema | Não | Não | Auto quando todos os pedidos ligados ficam satisfeitos ou cancelados |
| pendente, aguarda_documentacao | em_execucao | técnico responsável, CC | Não (sim se houver pedidos abertos) | Não | |
| em_execucao | aguarda_documentacao | técnico, sistema | Não | Não | |
| em_execucao | em_revisao | técnico responsável | Não | Não | Tarefas obrigatórias da fase `preparacao` concluídas |
| em_revisao | em_execucao | revisor (CC ou papel com `rever`) | Sim | Não | |
| em_revisao | pronta_submissao | revisor | Não | Não | Quatro olhos: revisor diferente do preparador, salvo configuração (decisão pendente 7) |
| pronta_submissao | em_execucao | revisor, técnico | Sim | Não | |
| pronta_submissao | submetida | quem tem `submeter` (CC por defeito) | Não | Sim: comprovativo de submissão (tipo `comprovativo_submissao`) | Grava `submissao.realizada_em`; grava `submetida_fora_prazo` |
| submetida | em_execucao | CC | Sim | Recomendado (comprovativo de erro) | Ex.: erros centrais; a fase `aceitacao` fica `rejeitada` |
| submetida | concluida | técnico responsável, CC | Não | Sim, conforme tipo (ver 5.6) | Fases `aceitacao` e `pagamento` em estado final |
| concluida | em_execucao | CC | Sim | Não | Reabertura; incrementa `ciclo`; não apaga evidências |
| qualquer não terminal | bloqueada | técnico, CC, gestor | Sim (categoria + texto: acesso, informação do cliente, pagamento de honorários, outro) | Não | Guarda `estado_antes_bloqueio` |
| bloqueada | `estado_antes_bloqueio` | quem bloqueou, CC, gestor | Não | Não | |
| pendente, aguarda_documentacao | nao_aplicavel | sistema (secção 3.4), CC | Sim | Não | |
| nao_aplicavel | pendente | CC | Sim | Não | |

Todas as transições passam por uma RPC única; um trigger `before update` rejeita alterações a `estado` fora dela (padrão de proteção por trigger já usado no CRM, brief). Bloqueio otimista por coluna `versao` (padrão do CRM).

```sql
-- Pseudocódigo: transição única, usada pela UI e pelas operações em lote.
create function obrigacoes_private.transicionar(
  p_obrigacao uuid, p_para text, p_versao int, p_motivo text default null)
returns public.obrigacoes language plpgsql security definer set search_path = '' as $$
declare o public.obrigacoes; t public.transicoes_obrigacao;
begin
  select * into o from public.obrigacoes where id = p_obrigacao for update;
  if o.versao <> p_versao then raise exception 'conflito_versao'; end if;
  if not nucleo_private.na_carteira(o.entidade_id) then raise exception 'sem_permissao'; end if;

  select * into t from public.transicoes_obrigacao
   where p_para = para and (de = o.estado or (de = '*' and o.estado not in ('concluida','nao_aplicavel')));
  if not found then raise exception 'transicao_invalida % -> %', o.estado, p_para; end if;
  if not nucleo_private.pode('obrigacoes', t.operacao) then raise exception 'sem_permissao'; end if;
  if t.requer_motivo and coalesce(length(trim(p_motivo)), 0) < 10 then raise exception 'motivo_obrigatorio'; end if;
  perform obrigacoes_private.validar_evidencias(o, p_para);          -- secção 5.6
  perform obrigacoes_private.validar_condicoes_extra(o, p_para);     -- tarefas, quatro olhos, fases

  update public.obrigacoes set
    estado = p_para,
    estado_antes_bloqueio = case when p_para = 'bloqueada' then o.estado end,
    versao = versao + 1, atualizado_em = now(), atualizado_por = auth.uid()
  where id = o.id returning * into o;

  insert into public.estados_obrigacao(obrigacao_id, de, para, motivo, autor, ocorrido_em, ciclo)
  values (o.id, t.de, p_para, p_motivo, auth.uid(), now(), o.ciclo);
  insert into public.eventos_saida(tipo, chave_dedup, payload)            -- outbox
  values ('obrigacao_estado_alterado', o.id || ':' || o.versao, jsonb_build_object('obrigacao', o.id, 'para', p_para));
  return o;
end $$;
```

Operações em lote: `transicionar_lote(ids uuid[], para text, motivo text)` chama `transicionar` por instância dentro de um `savepoint` cada e devolve sucesso ou erro por linha. Nunca tudo ou nada: o utilizador vê quais falharam e porquê.

### 5.4 "Em atraso": derivado, não persistido

[Proposta] Recomendação: derivado a partir de prazos + estado, calculado na leitura.

| Critério | Derivado (recomendado) | Persistido |
|---|---|---|
| Correção | Sempre coerente com prazos e prorrogações; uma prorrogação tira o atraso no mesmo instante | Exige job para marcar e desmarcar; entre execuções o mapa mente |
| Perda de estado | Nenhuma: o estado de trabalho mantém-se (ex.: "Em revisão" e atrasada) | Sobrepor "Em atraso" apaga em que fase do trabalho está; exige guardar estado anterior |
| Histórico | Momento em que entrou em atraso registado como evento pelo job (5.4.2), sem mexer no estado | Histórico poluído com transições do sistema |
| Desempenho | Expressão simples sobre `prazo_legal_proximo` e `prazo_interno_proximo` indexados | Leitura trivial |
| Filtros no mapa | Filtro por expressão na vista (indexável) | Filtro por igualdade |

#### 5.4.1 Regra de derivação

- `atraso_legal`: estado não terminal e não `submetida` com fase `submissao` por realizar e `hoje_lisboa() > prazo_legal_efetivo` dessa fase; ou fase `pagamento` não resolvida e `hoje_lisboa() > prazo_legal_efetivo` do pagamento.
- `atraso_interno`: estado não terminal e `hoje_lisboa() > prazo_interno` da próxima fase por cumprir.
- Estado apresentado: `Em atraso` se `atraso_legal`; caso contrário, o estado persistido com marca âmbar "Fora do prazo interno" se `atraso_interno`. A escolha entre prazo legal e interno para o rótulo "Em atraso" fica para o Luiz (decisão pendente 1). A02 P05 usou o prazo interno no seu diagrama; este desenho mantém os dois níveis.
- `hoje_lisboa()` = `(now() at time zone 'Europe/Lisbon')::date`. Nunca `current_date` (a base corre em UTC).

```sql
create view public.obrigacoes_mapa with (security_invoker = true) as
select o.*,
  (o.estado not in ('concluida','nao_aplicavel')
     and o.prazo_legal_proximo < obrigacoes_private.hoje_lisboa())        as atraso_legal,
  (o.estado not in ('concluida','nao_aplicavel')
     and o.prazo_interno_proximo < obrigacoes_private.hoje_lisboa())      as atraso_interno,
  case when o.estado not in ('concluida','nao_aplicavel')
        and o.prazo_legal_proximo < obrigacoes_private.hoje_lisboa()
       then 'em_atraso' else o.estado end                                 as estado_apresentado
from public.obrigacoes o;
```

`prazo_legal_proximo` e `prazo_interno_proximo` são mantidos por trigger nas fases (o próximo prazo de uma fase não realizada, por ordem preparação, submissão, aceitação, pagamento). Índice parcial `where estado not in ('concluida','nao_aplicavel')`.

#### 5.4.2 Eventos de atraso

O job `detetar_atrasos` (secção 10) insere em `estados_obrigacao` um evento `entrou_em_atraso` (interno ou legal) com chave única `(obrigacao_id, tipo_atraso, prazo)`. Se o prazo mudar (prorrogação), um novo atraso no novo prazo gera novo evento. Isto alimenta notificações, indicadores de cumprimento (M01, M16) e auditoria, sem tocar no estado.

### 5.5 Fases como linhas, não como sub-estados

[Proposta] Tabela `fases_obrigacao` com uma linha por fase aplicável. O estado principal descreve o trabalho do gabinete; as fases descrevem factos externos com datas próprias (A03 §1.7 e §4).

| Fase | Valores de `estado_fase` |
|---|---|
| preparacao | `por_iniciar`, `em_curso`, `concluida` (sincronizado com o estado principal: `em_execucao` e `em_revisao` correspondem a `em_curso`) |
| submissao | `por_submeter`, `submetida`, `dispensada` (ex.: comunicação feita pelo software do cliente, com evidência) |
| aceitacao | `por_confirmar`, `aceite`, `aceite_com_divergencias`, `rejeitada`, `nao_aplicavel` |
| pagamento | `por_apurar`, `sem_valor_a_pagar` (valor 0 ou reembolso), `guia_enviada`, `pago_confirmado`, `a_cargo_do_cliente_sem_confirmacao`, `nao_aplicavel` |

Campos adicionais por fase: `valor` (pagamento), `referencia_pagamento`, `data_limite_pagamento_flexibilizado` (A03 OB-03 menciona a flexibilização [Por validar mecânica]), `documento_id` da evidência, `observacoes`.

Fases são atualizadas por RPC próprias (`registar_submissao`, `registar_aceitacao`, `registar_pagamento`) que podem disparar a transição principal (ex.: `registar_submissao` com comprovativo executa `pronta_submissao` para `submetida`).

### 5.6 Evidências obrigatórias

`evidencias` liga `documentos` (M12, versões imutáveis) a uma instância e fase, com `tipo_evidencia`. Requisitos configurados em `tipos_obrigacao.requisitos_evidencia` (JSON por estado de destino):

| Destino | Requisito por defeito [Proposta] |
|---|---|
| `submetida` | Pelo menos 1 evidência `comprovativo_submissao` na fase `submissao`, ou `submissao.estado_fase = dispensada` com evidência `confirmacao_terceiro` |
| `concluida` | `aceitacao` em `aceite`, `aceite_com_divergencias` (com nota) ou `nao_aplicavel`; e `pagamento` em `pago_confirmado`, `sem_valor_a_pagar`, `nao_aplicavel` ou `a_cargo_do_cliente_sem_confirmacao` (com evidência de envio da guia ao cliente). A aceitação deste último valor depende da decisão pendente 2 |

A03 §4 propõe que "Concluída" só aconteça após pagamento confirmado. Na prática o pagamento é do cliente e o gabinete pode não ter confirmação; daí o valor `a_cargo_do_cliente_sem_confirmacao`, que fica visível como risco no mapa (decisão pendente 2).

### 5.7 Lógica do mapa mensal (M05)

[Proposta] A grelha é uma leitura sobre `obrigacoes_mapa`:

- Linhas: entidades da carteira visível ao utilizador.
- Colunas: tipos de obrigação ativos agrupados por `grupo_coluna`; colunas configuráveis por utilizador (vistas guardadas em `vistas_mapa`).
- Célula para o mês M selecionado: a instância do tipo cujo período "pertence" a M. Duas lógicas possíveis (decisão pendente 5): (A) **por período de referência** (março mostra o IVA mensal de março; o trimestral aparece no último mês do trimestre com rótulo T1); (B) **por mês do prazo legal** (março mostra o que vence em março). Recomendação: A como vista principal (é como um mapa mensal de contabilidade costuma estar organizado [Hipótese], a confirmar com os Excel em falta) e B como vista "o que vence este mês", que é também a base do calendário.
- Conteúdo da célula: `estado_apresentado`, marca de atraso interno, quatro indicadores de fase, `prazo_legal_proximo` com origem (calculado, oficial, prorrogação), responsável, número de pedidos de documentos abertos.
- Progresso por linha e por coluna: concluídas / aplicáveis (instâncias não `nao_aplicavel`).
- Histórico da célula: `estados_obrigacao` + alterações de prazo, exportável.
- A grelha nunca calcula regras no browser: tudo vem de vistas e RPC (A06 §5.2).

## 6. Calendário fiscal (M07)

[Proposta] Duas leituras, sem tabelas próprias de eventos:

1. **Calendário geral** (sem entidades): função `calendario_geral(ano)` que, para cada tipo ativo e período do ano, calcula as datas de cada fase com um perfil genérico que satisfaz a regra. Serve também para conferir contra o calendário oficial (A03 §3) e para o ecrã de validação do CC.
2. **Calendário operacional**: função `calendario_operacional(de, ate, filtros)` que une, por dia, prazos legais efetivos e internos das fases não realizadas (`fases_obrigacao`), datas limite de tarefas (`tarefas`) e de pedidos de documentos (`pedidos_documentos`), restringidos pela carteira.

Exportação iCal por utilizador: [Proposta] desligada por defeito; se ativada, URL com token aleatório revogável e eventos sem nome de entidade (só código interno), porque um feed iCal sai do perímetro autenticado. A RRULE só é usada aqui, para exportar recorrências de tarefas.

Referência de UX: Konta vigia o calendário da AT e mostra estado por cliente no próprio dia (Benchmark, M07).

## 7. Tarefas internas e recorrências (M08)

### 7.1 Modelos de tarefa e checklists

- `modelos_tarefa`: nome, descrição, papel responsável por defeito, duração estimada (para carga e M15), itens de checklist (`modelos_tarefa_itens`: texto, obrigatório, ordem), regra de data (relativa a prazo interno de uma fase da obrigação, ao fim do período, ou fixa na recorrência).
- `tipos_obrigacao_modelos_tarefa`: que modelos são criados quando uma instância de um tipo é gerada, para que fase, e se bloqueiam a transição `em_execucao` para `em_revisao` (tarefas obrigatórias).

### 7.2 Tarefas

`tarefas`: entidade (opcional), obrigação (opcional), modelo de origem, `tarefa_pai_id` (subtarefas), responsável, estado (`por_fazer`, `em_curso`, `bloqueada`, `concluida`, `cancelada`), `data_limite`, `data_inicio_prevista`, estimativa, `periodo_codigo`, `recorrencia_id`, `versao`. Itens de checklist em `tarefas_itens` (copiados do modelo ou do período anterior, 7.4).

Chaves de idempotência:
- Tarefa criada por obrigação: `unique (obrigacao_id, modelo_tarefa_id)`.
- Tarefa criada por recorrência: `unique (recorrencia_id, ocorrencia_codigo)`.

### 7.3 Dependências

`tarefas_dependencias (tarefa_id, depende_de_id, tipo)` com tipo `fim_inicio` (único tipo no arranque). Regras: sem ciclos (verificação por CTE recursiva no insert); uma tarefa com dependências por concluir mostra-se "à espera" e não pode passar a `em_curso` sem confirmação explícita. Dependências entre tarefas de entidades diferentes não são permitidas [Proposta].

Automatismos limitados [Proposta] (inspiração: "Automators" do Karbon, Benchmark M08): (1) concluir a última tarefa obrigatória da preparação sugere ao técnico a transição para `em_revisao` (sugestão, não transição automática); (2) concluir uma tarefa desbloqueia as dependentes e notifica o responsável. Sem motor genérico de regras no arranque.

### 7.4 Recorrência: modelo próprio, não RRULE

[Proposta] A maior parte das tarefas recorrentes de um gabinete está presa a períodos fiscais (mês, trimestre, ano) e a prazos que já vêm do motor. Uma RRULE (RFC 5545) descreve datas de calendário e não sabe o que é "5 dias úteis antes do prazo interno do IVA do período". Recomendação:

- Tarefas ligadas a obrigações: sem recorrência própria; nascem com a instância (7.1).
- Tarefas recorrentes independentes (ex.: reunião mensal com cliente, revisão de carteira): `recorrencias` com `frequencia` (`semanal`, `mensal`, `trimestral`, `anual`), `intervalo`, `ancora` (`dia_do_mes` com `dia` ou `ultimo`; `dia_util_do_mes` com N; `dia_da_semana`), `ajuste` (`nenhum`, `proximo_dia_util`, `dia_util_anterior`), `inicio`, `fim_tipo` (`nunca`, `ate_data`, `n_ocorrencias`), `antecedencia_criacao_dias`, `origem_copia` (`modelo` ou `periodo_anterior`), `ativa`.
- Conversão para RRULE só para exportação iCal (6). O subconjunto suportado converte sem perda.

Cópia do período anterior (Benchmark: Karbon copia o último período do cliente): com `origem_copia = periodo_anterior`, a nova ocorrência copia título, descrição, itens de checklist (texto e ordem, sem estado de conclusão nem comentários), responsável e estimativa da ocorrência anterior da mesma recorrência e entidade. Se não houver anterior, usa o modelo. Alterações ao modelo não se propagam a recorrências em modo `periodo_anterior` sem ação explícita ("reaplicar modelo").

## 8. Fecho mensal (M09)

[Proposta] Segue A02 P07.

- `modelos_fecho` por tipo de entidade ou enquadramento, com `modelos_fecho_itens`: texto, tipo (`manual`, `automatico`), obrigatório, regra automática (ex.: `todas_obrigacoes_preparacao_concluidas`, `pedidos_documentos_fechados`, `reconciliacao_por_conta_bancaria` com uma linha por conta registada na ficha, A02 P04).
- `fechos_mensais`: entidade, `periodo_codigo` (mensal), estado (`aberto`, `em_fecho`, `pendente_aprovacao`, `fechado`, `reaberto`), `aprovado_por`, `aprovado_em`, `numero_reaberturas`, `versao`. Chave `unique (entidade_id, periodo_codigo)`. Criado pelo job de geração no início do mês seguinte ao período (idempotente).
- `fechos_mensais_itens`: estado (`por_fazer`, `feito`, `dispensado`), `feito_por`, `feito_em`, `motivo_dispensa`, evidência opcional. Itens automáticos recalculam-se na leitura e ficam congelados (valor gravado) no momento da aprovação.
- Aprovação: só CC; exige todos os itens obrigatórios `feito` ou `dispensado` com motivo. Quem executou a maioria dos itens pode aprovar apenas se a configuração permitir (decisão pendente 7).
- Efeito do fecho: bloqueia alterações à checklist e marca o período como fechado para relatórios. Não bloqueia obrigações com prazos posteriores (ex.: IVA trimestral, prazo dois meses depois): estas têm ciclo próprio. Se o gabinete quiser que o fecho exija obrigações submetidas, usa itens automáticos.
- Reabertura: CC ou gestor (decisão pendente 8), motivo obrigatório com mínimo de caracteres, categoria (correção de lançamento, documento tardio, declaração de substituição, outro). Efeitos: estado `reaberto`, aprovação anterior invalidada (mantida no histórico), `numero_reaberturas + 1`, notificação ao CC e ao gestor, evento em `fechos_mensais_eventos` (append-only) e em `auditoria` (M20). Novo fecho exige nova aprovação.

```mermaid
stateDiagram-v2
  state "Aberto" as Aberto
  state "Em fecho" as EmFecho
  state "Pendente de aprovação" as Pendente
  state "Fechado" as Fechado
  state "Reaberto" as Reaberto
  [*] --> Aberto: job cria no início de M+1
  Aberto --> EmFecho: primeiro item feito
  EmFecho --> Pendente: itens obrigatórios feitos ou dispensados
  Pendente --> EmFecho: CC devolve (motivo)
  Pendente --> Fechado: CC aprova
  Fechado --> Reaberto: CC ou gestor reabre (motivo, auditoria)
  Reaberto --> Pendente: itens revistos
```

## 9. Pedidos de documentos recorrentes (M13)

[Proposta] Segue A02 P02.

- `modelos_pedido_documentos`: por entidade (ou por tipo de entidade com sobreposição por entidade), lista de itens (`modelos_pedido_documentos_itens`: descrição, obrigatório, tipo documental esperado), periodicidade (mensal, trimestral), dia de envio (relativo ao fim do período, ex.: 1.º dia útil de M+1), data limite (relativa ao prazo interno da `preparacao` das obrigações ligadas, ou fixa), tipos de obrigação que dependem do pedido.
- `pedidos_documentos`: entidade, período, modelo, estado (`rascunho`, `enviado`, `parcial`, `satisfeito`, `cancelado`, `expirado`), `data_envio`, `data_limite`, `lembretes_enviados`, `proximo_lembrete_em`. Chave `unique (modelo_pedido_id, periodo_codigo)`.
- `pedidos_documentos_itens`: estado por item (`em_falta`, `recebido`, `nao_aplicavel_este_periodo`), documento recebido.
- Ligação a obrigações: `pedidos_documentos_obrigacoes`. Enquanto um pedido ligado estiver aberto, a instância em `pendente` passa automaticamente a `aguarda_documentacao` (A02 P02); quando todos ficam satisfeitos ou cancelados, regressa a `pendente`. Se a instância já estiver em `em_execucao`, não muda (o técnico decide).
- Lembretes ao cliente: no máximo 5 por pedido (referência Karbon, Benchmark), intervalo mínimo de 2 dias úteis, nunca ao fim de semana ou feriado, nunca fora das 09:00 às 19:00 de Lisboa, param ao primeiro carregamento ou resposta (e retomam se o pedido continuar `parcial` após 2 dias úteis). Depois do último: escalada interna ao responsável e ao gestor (inspiração: "escalada de estado após o último lembrete", Benchmark M14). Os valores 5, 2, 09:00 e 19:00 são propostas a confirmar (decisão pendente 9).
- Histórico de envios e lembretes guardado como evidência de que o pedido foi feito (A02 P02, risco "falta de evidência").
- Geração idempotente no job diário: cria pedidos cujo `data_envio` = hoje para modelos ativos e entidades ativas; um pedido com `rascunho` obrigatório (modo revisão manual por entidade) só sai depois de confirmado.

## 10. Jobs agendados

[Proposta] pg_cron chama funções SQL; efeitos HTTP (email) saem por fila pgmq consumida por uma Edge Function (A06 §9, opções A e B). Horas em Europe/Lisbon; o agendamento em pg_cron é expresso em UTC [Hipótese a confirmar na documentação Supabase Cron via Context7 antes da implementação], pelo que cada job corre de hora a hora numa janela curta e a função decide se já é a hora local certa, ou agenda-se em UTC com dupla entrada para horário de verão e inverno protegida por idempotência.

| Job | Função | Frequência | Idempotência | Notas |
|---|---|---|---|---|
| J01 Geração de obrigações | `gerar_obrigacoes(hoje)` | Diária 02:00 | `on conflict do nothing` na chave natural; lock por entidade | Diário e não mensal, para apanhar entidades e perfis novos. Também disparado por evento (perfil validado, regra publicada, prorrogação validada) via fila `motor_reavaliacao` |
| J02 Recálculo de prazos | `recalcular_prazos(filtro)` | Por evento + reconciliação diária 02:30 | Só escreve se a data efetiva mudar; evento no histórico | Reconciliação compara uma amostra completa e corrige desvios |
| J03 Deteção de atrasos | `detetar_atrasos(hoje)` | Diária 00:15 e 08:00 | Chave única `(obrigacao_id, tipo_atraso, prazo)` | Não altera estado (5.4.2) |
| J04 Lembretes internos | `gerar_lembretes(hoje)` | Diária 07:30 (dias úteis) | Chave `(utilizador, obrigacao, regra_lembrete, data)` | D-3 e D-1 do prazo interno, D-2 e D0 do prazo legal (valores a confirmar) |
| J05 Digest diário | `gerar_digest(hoje)` | Diária 07:45 (dias úteis) | Chave `(utilizador, data)` | Ver 11.3 |
| J06 Pedidos de documentos | `gerar_pedidos(hoje)`, `agendar_lembretes_cliente(hoje)` | Diária 08:30 | Chave natural do pedido; chave `(pedido, n_lembrete)` | Respeita janela horária do cliente |
| J07 Fechos mensais | `abrir_fechos(hoje)` | Diária 02:15 | Chave `(entidade, periodo)` | Cria no 1.º dia de M+1 |
| J08 Envio de email | Edge Function lê `pgmq` | A cada minuto | `chave_dedup` no outbox; mensagem só apagada após sucesso; visibilidade 5 min | Retentativas com espera crescente (1, 5, 30 min), máximo 5; depois fila de mensagens falhadas e alerta |
| J09 Conferência de datas oficiais | `conferir_prazos_oficiais(ano)` | Ao importar + semanal | Só lê e cria alertas com chave única | Alimenta alertas de divergência ao CC |
| J10 Tarefas recorrentes | `gerar_tarefas_recorrentes(hoje)` | Diária 02:45 | `unique (recorrencia_id, ocorrencia_codigo)` | Cria com `antecedencia_criacao_dias` |
| J11 Limpeza | `arquivar_notificacoes()` | Semanal | n.a. | Notificações lidas com mais de 90 dias [Proposta] |

Regras comuns:

1. Cada função de job escreve em `execucoes_job` (início, fim, estado, parâmetros, contagens por tipo de efeito, erro). Uma execução que falha não deixa trabalho parcial: cada entidade é tratada num `savepoint`; um erro numa entidade regista-se e não trava as restantes.
2. Duração alvo inferior a 10 minutos por execução (recomendação Supabase citada por A06 §9); se crescer, a geração passa a ser enfileirada por entidade em pgmq.
3. Reprocessamento: todas as funções aceitam `p_data_referencia`, filtro por entidade ou tipo e `p_simulacao`. Ecrã de administração para correr em simulação, ver o diferencial e confirmar. Por serem idempotentes, reprocessar um dia nunca duplica.
4. Observabilidade: (a) `execucoes_job` + `cron.job_run_details`; (b) alerta se um job diário não terminar com sucesso em 26 horas (monitor de cron do Sentry, A06 §11, ou verificação feita por um job vigia); (c) métricas por execução: instâncias criadas, marcadas não aplicáveis, prazos recalculados, divergências oficiais, emails enfileirados, enviados, falhados; (d) nenhum dado de cliente em logs externos (A06 §16): logs com IDs, não com nomes ou NIF.
5. Os jobs correm com um papel de base de dados próprio (não a service role da API), com permissões só sobre as funções que executa.

```mermaid
sequenceDiagram
  autonumber
  participant Cron as pg_cron
  participant Gen as gerar_obrigacoes()
  participant DB as Postgres
  participant Tar as trabalho_private.criar_tarefas()
  participant Out as eventos_saida / pgmq
  participant EF as Edge Function email
  participant Mail as Fornecedor de email
  Cron->>Gen: 02:00 Lisboa (data_referencia = hoje)
  Gen->>DB: insert execucoes_job (iniciado)
  loop por entidade (savepoint, advisory lock)
    Gen->>DB: ler enquadramento vigente, serviços, regras publicadas
    Gen->>DB: insert obrigacoes on conflict do nothing
    alt linha nova
      Gen->>DB: insert fases_obrigacao + calcular prazos
      Gen->>Tar: criar tarefas dos modelos ligados
      Gen->>Out: evento obrigacao_gerada (agregado por responsável)
    else deixou de aplicar
      Gen->>DB: nao_aplicavel ou alerta ao CC (secção 3.4)
    end
  end
  Gen->>DB: update execucoes_job (contagens, sucesso)
  EF->>Out: ler mensagens (a cada minuto)
  EF->>Mail: enviar (respeitando preferências e limites)
  EF->>Out: apagar mensagem ou reagendar com espera
```

## 11. Notificações

### 11.1 Eventos

| Evento | Destinatários | Canal por defeito | Pode desligar |
|---|---|---|---|
| `obrigacao_gerada` (lote) | Responsável | Digest | Sim |
| `obrigacao_atribuida` | Novo responsável | In-app imediato | Sim |
| `prazo_interno_proximo` (D-3, D-1) | Responsável | In-app + digest | Sim |
| `prazo_legal_proximo` (D-2, D0) e ainda não submetida | Responsável, CC | In-app + email imediato | **Não** (crítico) |
| `entrou_em_atraso_interno` | Responsável | Digest | Sim |
| `entrou_em_atraso_legal` | Responsável, CC, gestor | In-app + email imediato | **Não** (crítico) |
| `enviada_para_revisao` | Revisor | In-app imediato | Sim |
| `devolvida` | Responsável | In-app imediato | Sim |
| `prazo_prorrogado` / `prazo_alterado` | Responsáveis das instâncias afetadas | In-app + digest | Sim |
| `divergencia_prazo_oficial` | CC | In-app + email | Não |
| `perfil_por_validar`, `rever_aplicabilidade` | CC | In-app + digest | Não |
| `documentos_recebidos` | Responsável | In-app | Sim |
| `pedido_sem_resposta_apos_ultimo_lembrete` | Responsável, gestor | In-app + digest | Sim |
| `fecho_pendente_aprovacao` | CC | In-app + digest | Sim |
| `fecho_reaberto` | CC, gestor | In-app + email | Não |
| `job_falhou` | Admin | Email imediato | Não |

Lembretes a clientes (M13) são outro fluxo, com limites próprios (secção 9), e no futuro passam pelo portal (M14).

### 11.2 Canais e preferências

- In-app: tabela `notificacoes` (destinatário, tipo, entidade relacionada, título, corpo curto sem dados sensíveis, ligação, `lida_em`). Realtime do Supabase para o contador (já usado no CRM, a confirmar por A06).
- Email: só via outbox e fila; corpo com o mínimo (tipo, código da entidade ou nome conforme decisão de privacidade, prazo, ligação para o ERP); nunca credenciais nem documentos anexos.
- `preferencias_notificacao (utilizador_id, tipo_evento, canal, modo)` com `modo` em `imediato`, `digest`, `desligado`. Eventos críticos ignoram `desligado` no canal in-app e no digest.

### 11.3 Digest diário

Um email por utilizador por dia útil às 07:45 com: prazos legais e internos de hoje e dos próximos 3 dias úteis, atrasos, itens à espera de revisão ou aprovação, pedidos sem resposta. Não é enviado se estiver vazio. As notificações incluídas no digest ficam marcadas `incluida_em_digest` para não serem repetidas.

### 11.4 Anti-spam

1. Deduplicação: `chave_dedup` única por `(destinatario, tipo_evento, objeto, janela)`; um evento repetido dentro da janela atualiza a notificação existente em vez de criar outra.
2. Agregação: eventos em lote (geração mensal, prorrogação que afeta 80 instâncias) geram uma notificação por destinatário com contagem e ligação filtrada.
3. Horário: emails não críticos só em dias úteis das 08:00 às 20:00 de Lisboa; fora disso vão para o digest seguinte.
4. Teto: máximo de emails imediatos não críticos por utilizador por dia (proposta: 10); acima disso, o resto vai para o digest.
5. Volume total: o plano Free do Brevo limita a 300 emails por dia (A06 §10); dias de prazo podem exceder. O J08 conta envios do dia e, perto do limite, adia não críticos para o digest e alerta o admin (decisão pendente 6 de A06).

## 12. Casos de teste do motor

Ambiente: testes de base de dados com PGlite (padrão `crm/tests/*.test.mjs`, brief), `hoje_lisboa()` substituível por uma data fixa nos testes. Feriados de 2026 apenas os confirmados em A03 (10/06/2026 feriado, A03 §1.1); os restantes feriados de 2026 têm de ser carregados de fonte oficial antes de correr a bateria completa. Datas esperadas de 2026 vêm de A03 §3 (que marca parte da linha de IVA mensal como [Por validar]). Entidades e valores são sintéticos.

| ID | Caso | Dado | Esperado |
|---|---|---|---|
| T01 | Idempotência | Correr `gerar_obrigacoes('2026-03-01')` duas vezes | Mesmo número de instâncias, fases e tarefas; 2.ª execução cria 0 |
| T02 | Fim de semana | DMR (OB-11) período 2026-04; 10/05/2026 é domingo | `prazo_calculado` 11/05/2026 (A03 §3) |
| T03 | Feriado | DMR período 2026-05; 10/06/2026 feriado | 11/06/2026 (A03 §1.1) |
| T04 | Sábado | Retenções (OB-12) período 2026-05; 20/06/2026 é sábado | 22/06/2026 (A03 §3) |
| T05 | Agosto | Retenções período 2026-07; base 20/08 | 31/08/2026 por `aplica_ferias_fiscais` (A03 §1.3) |
| T06 | IVA mensal junho | OB-01 período 2026-06 | Base 20/08, exceção para 20/09, domingo, 21/09/2026; pagamento 25/09/2026 (A03 §1.4, §3) |
| T07 | IVA trimestral 2.º T | OB-02 período 2026-T2 | Submissão 21/09/2026, pagamento 25/09/2026; regra de agosto não chega a aplicar porque a exceção já moveu a data |
| T08 | IVA trimestral 1.º T | OB-02 período 2026-T1 | Submissão 20/05/2026, pagamento 25/05/2026 (A03 §3) |
| T09 | IVA trimestral sem instâncias mensais | Entidade com `regime_iva = normal_trimestral` todo o ano | 4 instâncias OB-02 (T1 a T4), 0 de OB-01 |
| T10 | Mudança de regime em janeiro | Perfil trimestral até 31/12/2026, mensal desde 01/01/2027 (OB-06) | Existe 2026-T4 (OB-02, prazo em fevereiro de 2027) e 2027-01 (OB-01); não existe 2027-T1 |
| T11 | Mudança a meio do período | Perfil `isento_53` até 09/08/2026, `normal_trimestral` desde 10/08/2026, `momento_avaliacao = fim_periodo` | Gera 2026-T3 com `periodo_misto = true` e alerta ao CC; não gera 2026-T2 |
| T12 | Deixa de aplicar sem trabalho | Perfil passa de `tem_trabalhadores = true` a `false` desde 2026-09; DMR 2026-09 em `pendente` sem evidências | DMR 2026-09 passa a `nao_aplicavel`, motivo `enquadramento_alterado` |
| T13 | Deixa de aplicar com trabalho | Igual a T12 mas DMR 2026-09 em `em_execucao` | Estado mantém-se; alerta `rever_aplicabilidade` |
| T14 | Prorrogação total | Prorrogação sintética espelhando o Despacho 81/2026-XXV (A03 §1.6): OB-18 e OB-19, período 2025, fases submissão e pagamento, até 30/06/2026 | Efetivo 30/06/2026 em ambas; `origem_prazo = prorrogacao`; histórico com data anterior |
| T15 | Prorrogação parcial (só submissão) | Prorrogação sintética: OB-01 período 2026-03, só `submissao`, nova data 27/05/2026 | Submissão 27/05/2026; pagamento mantém 25/05/2026 |
| T16 | Prorrogação parcial territorial | Prorrogação sintética com âmbito município X; entidades A (município X) e B (município Y) | Só A é alterada; entidade sem município fiscal gera alerta "perfil incompleto" |
| T17 | Prorrogação sobre fase já realizada | T15 com submissão já registada a 19/05 | Data realizada intacta; só nota no histórico |
| T18 | Prorrogação não validada | Prorrogação em `rascunho` | Nenhuma alteração |
| T19 | Data oficial diverge | Comunicação de faturas (OB-08) período 2026-03: calculado 06/04/2026 (5/04 domingo); data oficial importada 08/04/2026 (A03 §3, despacho 40/2026) | Efetivo 08/04/2026, origem `oficial`; alerta `divergencia_prazo_oficial` se não existir prorrogação registada |
| T20 | Nova versão de regra | Versão 2 publicada com vigência desde 2027-01 e outro dia de prazo | Instâncias de 2026 intactas; 2027-01 `pendente` recalculada com histórico; 2027-01 `submetida` não muda |
| T21 | Sobreposição de vigências | Publicar versão com vigência sobreposta a outra publicada | Rejeitado pela restrição de exclusão |
| T22 | Entidade entra a meio do mês | `responsavel_desde = 2026-03-15`, IVA mensal, DMR | Gera 2026-03 de IVA e DMR; não gera 2026-02; onboarding lista IVA 2026-02 (prazo em abril) como "período anterior com prazo futuro" |
| T23 | Entidade desativada | Desativada a 2026-10-15 | Sem instâncias a partir de 2026-11; 2026-10 e anteriores abertas ficam com `entidade_inativa = true`; posteriores `pendente` passam a `nao_aplicavel` |
| T24 | Em atraso derivado | `hoje = prazo_legal_efetivo + 1`, estado `em_revisao` | `estado_apresentado = em_atraso`, `estado` continua `em_revisao`; após prorrogação para data futura, deixa de estar em atraso sem escrita no estado |
| T25 | Evento de atraso único | J03 corre 2 vezes no mesmo dia | 1 evento `entrou_em_atraso` |
| T26 | Evidência obrigatória | `pronta_submissao` para `submetida` sem comprovativo | Erro `evidencia_em_falta` |
| T27 | Concluída sem pagamento resolvido | `pagamento.estado_fase = guia_enviada` | Erro; com `pago_confirmado` passa |
| T28 | Quatro olhos | Preparador tenta aprovar a própria revisão | Erro, salvo configuração de exceção |
| T29 | Conflito de versão | Duas transições com a mesma `versao` | A segunda falha com `conflito_versao` |
| T30 | Lote parcial | Lote de 10 com 2 transições inválidas | 8 aplicadas, 2 erros devolvidos por linha |
| T31 | Campo de perfil em falta | Regra usa `operacoes_intracomunitarias`, perfil sem o campo | Sem decisão silenciosa; alerta "perfil incompleto" |
| T32 | Pedido de documentos e estado | Pedido aberto ligado à instância `pendente`; depois satisfeito | `aguarda_documentacao`, depois `pendente` |
| T33 | Lembretes ao cliente | Pedido sem resposta durante 3 semanas | Máximo 5 lembretes, nenhum ao fim de semana ou feriado, escalada interna após o 5.º |
| T34 | Recorrência com cópia | `origem_copia = periodo_anterior`, item acrescentado na ocorrência de março | Ocorrência de abril tem o item, sem estado de conclusão |
| T35 | Fecho e reabertura | Aprovar fecho, reabrir com motivo curto, reabrir com motivo válido | Motivo curto rejeitado; reabertura cria evento, invalida aprovação, `numero_reaberturas = 1` |
| T36 | Hora de Lisboa | `now()` = 2026-03-31 23:30 UTC, com Lisboa em hora de verão (UTC+1) [Hipótese: confirmar a data de mudança de hora na base de fusos do ambiente] | `hoje_lisboa()` = 2026-04-01; atrasos calculados com a data local e não com `current_date` |
| T37 | Reprodução do calendário 2026 | Todas as linhas da tabela A03 §3 com regras, feriados e prorrogações carregados | 100 % de coincidência; qualquer divergência bloqueia a publicação (A03 §6.7) |

## 13. Tabelas necessárias (para A07 integrar no modelo de dados)

[Proposta] Nomes em snake_case português; tabelas já previstas por A06 mantêm o nome de A06. Todas com `id uuid`, `criado_em`, `criado_por`, RLS desde a primeira migration, escrita só via RPC do contexto dono (A06 §5.2). Tipos indicativos.

### 13.1 Contexto Obrigações (M05, M06, M07)

| Tabela | Colunas propostas |
|---|---|
| `tipos_obrigacao` | id, codigo (único), codigo_investigacao (ex.: OB-01), nome, entidade_destino (enum: at, ss, irn, fundos, interna), fases (text[]), gera_pagamento (bool), grupo_coluna, ordem_coluna, requisitos_evidencia (jsonb), ativo (bool), descricao, base_legal_resumo |
| `regras_obrigacao` | id, tipo_obrigacao_id, versao (int), vigencia_inicio (date, 1.º dia do período), vigencia_fim (date, nulo = aberta), periodicidade (enum), momento_avaliacao (enum), condicoes (jsonb), prazos (jsonb), excecoes (jsonb), aplica_ferias_fiscais (bool), politica_ajuste (enum), prazo_interno_defeito (jsonb por fase), fonte_ids (text[]), fonte_url, fonte_data_consulta, estado_validacao (enum: rascunho, validada_cc, publicada, revogada), validado_por, validado_em, publicado_por, publicado_em, revogado_em, notas_cc; unique (tipo_obrigacao_id, versao); exclusão de sobreposição de vigência entre publicadas |
| `campos_perfil_permitidos` | campo (pk), tipo_dado, descricao, valores_permitidos (jsonb) |
| `tipos_obrigacao_servico` | tipo_obrigacao_id, servico_codigo; pk composta |
| `feriados` | id, data, nome, ambito (enum: nacional, municipal), municipio, fonte_url, fonte_data_consulta, confirmado_por; unique (data, ambito, municipio) |
| `prazos_oficiais` | id, tipo_obrigacao_id, periodo_codigo, fase, data, fonte_url, fonte_data_consulta, importado_por, confirmado_por, estado (enum: importado, confirmado, descartado); unique (tipo_obrigacao_id, periodo_codigo, fase) where estado = 'confirmado' |
| `prorrogacoes` | id, tipos_obrigacao_ids (uuid[]), periodos_codigo (text[]), fases (text[]), nova_data, sem_penalidade (bool), ambito (enum: nacional, municipios, tipo_sujeito), municipios (text[]), filtro_sujeito (jsonb), manter_prazo_interno (bool), despacho_numero, despacho_data, fonte_url, fonte_data_consulta, estado (enum: rascunho, validada, revogada), registado_por, validado_por, validado_em, revogado_por, revogado_em, motivo_revogacao |
| `prazos_internos_config` | id, tipo_obrigacao_id, entidade_id (nulo = gabinete), fase, dias_uteis_antes (int), vigente_desde; unique (tipo_obrigacao_id, entidade_id, fase, vigente_desde) |
| `obrigacoes` | id, entidade_id, tipo_obrigacao_id, regra_obrigacao_id, periodo_codigo, periodo_inicio, periodo_fim, evento_origem_id (nulo), estado (enum de 9 valores), estado_antes_bloqueio, motivo_bloqueio_categoria, responsavel_id, revisor_id, origem (enum: motor, onboarding, manual), periodo_misto (bool), entidade_inativa (bool), feriados_municipais_ativos (bool), prazo_legal_proximo, prazo_interno_proximo, prazo_interno_manual, submetida_fora_prazo (bool), concluida_em, ciclo (int), versao (int), atualizado_em, atualizado_por; unique (entidade_id, tipo_obrigacao_id, periodo_codigo) |
| `fases_obrigacao` | id, obrigacao_id, fase (enum), estado_fase (enum), janela_abertura, prazo_calculado, prazo_oficial, prazo_prorrogado, prazo_legal_efetivo, origem_prazo (enum), prorrogacao_id, prazo_interno, realizada_em, realizada_por, valor (numeric), referencia_pagamento, observacoes; unique (obrigacao_id, fase) |
| `estados_obrigacao` (histórico, append-only) | id, obrigacao_id, tipo_evento (enum: gerada, transicao, prazo_alterado, fase_registada, entrou_em_atraso, aplicabilidade_alterada, reaberta), de, para, fase, prazo_anterior, prazo_novo, tipo_atraso, motivo, autor (nulo = sistema), execucao_job_id, ciclo, ocorrido_em; unique parcial (obrigacao_id, tipo_atraso, prazo_novo) where tipo_evento = 'entrou_em_atraso' |
| `transicoes_obrigacao` | de (ou '*'), para, operacao (para `pode()`), requer_motivo (bool), requer_evidencia (bool), automatica_permitida (bool); pk (de, para) |
| `evidencias` | id, obrigacao_id, fase, documento_id (M12), tipo_evidencia (enum: comprovativo_submissao, comprovativo_aceitacao, comprovativo_pagamento, guia_enviada_cliente, confirmacao_terceiro, outro), nota, registada_por, registada_em; sem update nem delete aplicacional |
| `alertas_motor` | id, tipo (enum: sem_regra_vigente, perfil_incompleto, rever_aplicabilidade, divergencia_prazo_oficial, periodo_misto), entidade_id, obrigacao_id, tipo_obrigacao_id, periodo_codigo, detalhe (jsonb), estado (enum: aberto, resolvido, ignorado), resolvido_por, resolvido_em, motivo; unique parcial (tipo, entidade_id, tipo_obrigacao_id, periodo_codigo) where estado = 'aberto' |
| `vistas_mapa` | id, utilizador_id, nome, colunas (jsonb), filtros (jsonb), ordenacao, partilhada (bool) |

### 13.2 Contexto Clientes (acréscimos pedidos ao dono)

| Tabela | Colunas necessárias ao motor |
|---|---|
| `enquadramentos` | entidade_id, vigente_desde, vigente_ate, tipo_entidade, regime_iva, regime_rendimento, contabilidade_organizada, tem_trabalhadores, paga_rendimentos_com_retencao, paga_nao_residentes, operacoes_intracomunitarias, lucro_tributavel_ano_anterior_faixa, obrigado_inventario, senhorio, recebe_donativos, periodo_tributacao, cae, motivo_alteracao, estado_validacao, validado_por, validado_em; exclusão de sobreposição por entidade |
| `entidades` | municipio_fiscal, feriados_municipais_ativos (bool), estado, data_desativacao |
| `servicos_contratados` | entidade_id, servico_codigo, responsavel_desde, responsavel_ate |

### 13.3 Contexto Trabalho (M08, M09)

| Tabela | Colunas propostas |
|---|---|
| `modelos_tarefa` | id, nome, descricao, papel_defeito, duracao_estimada_min, regra_data (jsonb), ativo |
| `modelos_tarefa_itens` | id, modelo_tarefa_id, ordem, texto, obrigatorio |
| `tipos_obrigacao_modelos_tarefa` | tipo_obrigacao_id, modelo_tarefa_id, fase, bloqueia_revisao (bool); pk composta |
| `recorrencias` | id, modelo_tarefa_id, entidade_id (nulo = interna), frequencia (enum), intervalo, ancora (enum), dia, ajuste (enum), inicio, fim_tipo (enum), fim_data, n_ocorrencias, antecedencia_criacao_dias, origem_copia (enum: modelo, periodo_anterior), responsavel_id, ativa |
| `tarefas` | id, entidade_id, obrigacao_id, modelo_tarefa_id, recorrencia_id, ocorrencia_codigo, tarefa_pai_id, titulo, descricao, responsavel_id, estado (enum), data_inicio_prevista, data_limite, estimativa_min, periodo_codigo, concluida_em, concluida_por, versao; unique (obrigacao_id, modelo_tarefa_id); unique (recorrencia_id, ocorrencia_codigo) |
| `tarefas_itens` | id, tarefa_id, ordem, texto, obrigatorio, feito (bool), feito_por, feito_em |
| `tarefas_dependencias` | tarefa_id, depende_de_id, tipo (enum: fim_inicio); pk composta; check sem ciclos por trigger |
| `modelos_fecho` | id, nome, criterio_aplicacao (jsonb sobre o enquadramento), ativo |
| `modelos_fecho_itens` | id, modelo_fecho_id, ordem, texto, tipo (enum: manual, automatico), regra_automatica, obrigatorio |
| `fechos_mensais` | id, entidade_id, periodo_codigo, modelo_fecho_id, estado (enum), aprovado_por, aprovado_em, numero_reaberturas, versao; unique (entidade_id, periodo_codigo) |
| `fechos_mensais_itens` | id, fecho_mensal_id, modelo_item_id, texto, estado (enum: por_fazer, feito, dispensado), valor_congelado (jsonb), feito_por, feito_em, motivo_dispensa, documento_id |
| `fechos_mensais_eventos` (append-only) | id, fecho_mensal_id, tipo (enum: criado, enviado_aprovacao, devolvido, aprovado, reaberto), motivo, categoria_reabertura, autor, ocorrido_em |

### 13.4 Contexto Documentos (M13)

| Tabela | Colunas propostas |
|---|---|
| `modelos_pedido_documentos` | id, entidade_id (nulo = por tipo), criterio_aplicacao (jsonb), periodicidade, regra_envio (jsonb), regra_data_limite (jsonb), requer_confirmacao_manual (bool), max_lembretes, intervalo_lembretes_dias_uteis, ativo |
| `modelos_pedido_documentos_itens` | id, modelo_id, ordem, descricao, obrigatorio, tipo_documental |
| `modelos_pedido_documentos_obrigacoes` | modelo_id, tipo_obrigacao_id |
| `pedidos_documentos` | id, entidade_id, modelo_id, periodo_codigo, estado (enum), data_envio, data_limite, lembretes_enviados, proximo_lembrete_em, escalado_em, versao; unique (modelo_id, entidade_id, periodo_codigo) |
| `pedidos_documentos_itens` | id, pedido_id, descricao, obrigatorio, estado (enum: em_falta, recebido, nao_aplicavel_este_periodo), documento_id, recebido_em |
| `pedidos_documentos_obrigacoes` | pedido_id, obrigacao_id; pk composta |
| `pedidos_documentos_envios` (append-only, evidência) | id, pedido_id, tipo (enum: envio, lembrete, escalada), canal, n_lembrete, enviado_em, mensagem_id_fornecedor, estado_entrega; unique (pedido_id, tipo, n_lembrete) |

### 13.5 Contexto Núcleo (notificações e jobs)

| Tabela | Colunas propostas |
|---|---|
| `tipos_evento_notificacao` | codigo (pk), descricao, critico (bool), canais_defeito (jsonb), janela_dedup_min |
| `preferencias_notificacao` | utilizador_id, tipo_evento, canal (enum: in_app, email), modo (enum: imediato, digest, desligado); pk composta |
| `notificacoes` | id, destinatario_id, tipo_evento, entidade_id, objeto_tipo, objeto_id, titulo, corpo, ligacao, contagem_agregada, chave_dedup, lida_em, incluida_em_digest (date), criada_em; unique (chave_dedup) |
| `eventos_saida` (outbox) | id, tipo, chave_dedup (única), payload (jsonb), estado (enum: pendente, enfileirado, enviado, falhado), tentativas, proxima_tentativa_em, ultimo_erro, criado_em |
| `envios_email` | id, evento_saida_id, destinatario_id, tipo_evento, enviado_em, mensagem_id_fornecedor, estado; índice por (destinatario_id, data) para tetos diários |
| `execucoes_job` | id, job, iniciado_em, terminado_em, estado (enum: em_curso, sucesso, sucesso_com_erros, falhou), parametros (jsonb), simulacao (bool), contagens (jsonb), erros (jsonb), executado_por (nulo = cron) |

## 14. Riscos específicos do desenho

1. Regras mal validadas geram falsos negativos silenciosos (obrigação esquecida). Mitigação: campos em lista branca, erro em vez de "não aplica", simulação antes de publicar, T37.
2. Prorrogação registada tarde: o mapa mostra atraso falso. Mitigação: formulário curto, notificação, derivação imediata do atraso (5.4).
3. Volume de email em dias de prazo acima do plano (A06 §10). Mitigação: digest, tetos, contagem diária.
4. Fuso horário: `current_date` em UTC dá atrasos errados entre 23:00 e 00:00 de Lisboa. Mitigação: `hoje_lisboa()` e T36.
5. Jobs longos com crescimento de entidades: enfileirar por entidade antes de passar 10 minutos.
6. Ausência dos Excel atuais: o mapa por período de referência pode não corresponder ao hábito da equipa (decisão pendente 5).

## 15. Decisões pendentes para o Luiz

1. "Em atraso" (vermelho) conta a partir do prazo legal ou do prazo interno? Proposta: legal para "Em atraso", interno como marca âmbar.
2. Uma obrigação com pagamento a cargo do cliente pode ficar "Concluída" sem confirmação de pagamento, só com prova de envio da guia? Proposta: sim, com o valor `a_cargo_do_cliente_sem_confirmacao` visível como risco.
3. Entidade que entra a meio do mês: o gabinete assume por defeito o período que contém a data de início (proposta), e os períodos anteriores com prazo futuro só por escolha do CC?
4. Entidade desativada: as obrigações de períodos anteriores à saída ainda por cumprir ficam a cargo do gabinete até serem entregues ou transferidas? Quem decide?
5. Mapa mensal organizado por período de referência (proposta) ou por mês de prazo? Depende de ver o `mapa_mensal_conta...xlsx`.
6. Declaração de substituição: reabrir a instância concluída (proposta, com `ciclo`) ou criar instância nova ligada?
7. Segregação de funções: exigir quatro olhos (revisor diferente do preparador, validador de prorrogação diferente de quem a regista, aprovador do fecho diferente de quem o executou)? Se o gabinete tiver um só CC, permitir exceção registada?
8. Quem pode reabrir um fecho mensal: só CC, ou também gestor?
9. Limites de lembretes ao cliente (proposta: 5 lembretes, 2 dias úteis de intervalo, 09:00 a 19:00) e de email interno (10 imediatos não críticos por dia).
10. Prazos internos padrão por obrigação (retoma a decisão 4 de A03) e lembretes internos (proposta: D-3 e D-1 do interno, D-2 e D0 do legal).
11. Os emails de notificação podem conter o nome da entidade cliente, ou só um código interno?
12. Confirmar com A07 a remoção da versão da regra da chave natural da instância e "Em atraso" derivado (divergências com A06, secção 1).
