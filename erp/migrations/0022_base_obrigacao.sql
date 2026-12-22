-- RD-FLUXOS-01, fase 1 (B04 a B08): impedimentos à parte da etapa, histórico alargado, geração diária,
-- enquadramento por mês de início e suspensão de clientes.

-- Histórico: novos tipos. O CHECK não se altera com ALTER TABLE e nenhuma tabela aponta para esta, por isso recria-se.
CREATE TABLE obrigacoes_eventos_v2 (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  obrigacao TEXT NOT NULL REFERENCES obrigacoes(id),
  ver INTEGER NOT NULL,
  em INTEGER NOT NULL,
  utilizador TEXT NOT NULL REFERENCES utilizadores(id),
  perfil TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('estado','comentario','anulacao','impedimento','desimpedimento','transferencia','enquadramento','suspensao')),
  de TEXT NOT NULL,
  para TEXT NOT NULL,
  prev TEXT,
  evid TEXT NOT NULL DEFAULT '',
  motivo TEXT NOT NULL DEFAULT '',
  comentario TEXT NOT NULL DEFAULT '',
  evid_anterior TEXT NOT NULL DEFAULT '',
  prev_anterior TEXT
) STRICT;
INSERT INTO obrigacoes_eventos_v2 (id,obrigacao,ver,em,utilizador,perfil,tipo,de,para,prev,evid,motivo,comentario,evid_anterior,prev_anterior)
  SELECT id,obrigacao,ver,em,utilizador,perfil,tipo,de,para,prev,evid,motivo,comentario,evid_anterior,prev_anterior FROM obrigacoes_eventos;
DROP TABLE obrigacoes_eventos;
ALTER TABLE obrigacoes_eventos_v2 RENAME TO obrigacoes_eventos;
CREATE INDEX eventos_obrigacao ON obrigacoes_eventos(obrigacao, id);

-- O que trava a obrigação, com dono e datas. A obrigação só fica livre quando o último fecha.
CREATE TABLE impedimentos (
  id TEXT PRIMARY KEY NOT NULL,
  obrigacao TEXT NOT NULL REFERENCES obrigacoes(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('documentos','cliente','acesso','outro')),
  motivo TEXT NOT NULL CHECK (length(motivo) BETWEEN 1 AND 500),
  resolve TEXT NOT NULL REFERENCES utilizadores(id),
  aberto_em INTEGER NOT NULL,
  aberto_por TEXT NOT NULL REFERENCES utilizadores(id),
  fechado_em INTEGER,
  fechado_por TEXT REFERENCES utilizadores(id),
  nota_fecho TEXT NOT NULL DEFAULT '',
  CHECK ((fechado_em IS NULL) = (fechado_por IS NULL))
) STRICT;
CREATE INDEX impedimentos_obrigacao ON impedimentos(obrigacao, fechado_em);
CREATE INDEX impedimentos_resolve ON impedimentos(resolve, fechado_em);

-- T3: "A aguardar documentação" e "Bloqueada" passam a impedimento, com o motivo, a data e o autor do histórico.
INSERT INTO impedimentos (id,obrigacao,tipo,motivo,resolve,aberto_em,aberto_por)
  SELECT 'i_' || lower(hex(randomblob(8))), o.id, CASE x.st WHEN 'ad' THEN 'documentos' ELSE 'outro' END,
    COALESCE((SELECT e.motivo FROM obrigacoes_eventos e WHERE e.obrigacao = o.id AND e.para = x.st AND e.de <> e.para AND e.motivo <> '' ORDER BY e.id DESC LIMIT 1),
      CASE x.st WHEN 'ad' THEN 'A aguardar documentação do cliente.' ELSE 'Motivo não registado.' END),
    o.responsavel,
    COALESCE((SELECT e.em FROM obrigacoes_eventos e WHERE e.obrigacao = o.id AND e.para = x.st AND e.de <> e.para ORDER BY e.id DESC LIMIT 1), CAST(strftime('%s','now') AS INTEGER) * 1000),
    COALESCE((SELECT e.utilizador FROM obrigacoes_eventos e WHERE e.obrigacao = o.id AND e.para = x.st AND e.de <> e.para ORDER BY e.id DESC LIMIT 1), o.responsavel)
  FROM obrigacoes o JOIN (SELECT 'ad' AS st UNION ALL SELECT 'bl') x ON x.st = o.estado OR (o.estado = 'bl' AND o.prev = x.st);
-- A etapa é a que tinha antes de parar; sem histórico, Pendente.
UPDATE obrigacoes SET estado = COALESCE(
    (SELECT e.de FROM obrigacoes_eventos e WHERE e.obrigacao = obrigacoes.id AND e.para IN ('ad','bl') AND e.de NOT IN ('ad','bl') ORDER BY e.id DESC LIMIT 1),
    CASE WHEN prev NOT IN ('ad','bl') THEN prev END, 'pe'), prev = NULL
  WHERE estado IN ('ad','bl');
-- O CHECK antigo ainda aceita 'ad' e 'bl'; recriar a tabela partiria as chaves que apontam para ela.
CREATE TRIGGER obrigacoes_etapa_nova BEFORE INSERT ON obrigacoes WHEN NEW.estado IN ('ad','bl') BEGIN SELECT RAISE(ABORT, 'etapa invalida'); END;
CREATE TRIGGER obrigacoes_etapa_muda BEFORE UPDATE OF estado ON obrigacoes WHEN NEW.estado IN ('ad','bl') BEGIN SELECT RAISE(ABORT, 'etapa invalida'); END;

-- Enquadramento mudou com trabalho iniciado: o contabilista decide se a obrigação se mantém (vazio = nada por decidir).
ALTER TABLE obrigacoes ADD COLUMN decidir TEXT NOT NULL DEFAULT '';

-- Enquadramento por mês de início. Vale a última linha gravada cujo "desde" não seja posterior ao mês. '' = desde sempre.
CREATE TABLE clientes_enquadramento (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente TEXT NOT NULL REFERENCES clientes(id),
  desde TEXT NOT NULL DEFAULT '' CHECK (desde = '' OR desde GLOB '[12][0-9][0-9][0-9]-[01][0-9]'),
  tipo TEXT NOT NULL,
  regime TEXT NOT NULL,
  trabalhadores INTEGER NOT NULL,
  contab TEXT NOT NULL,
  intracom INTEGER NOT NULL,
  selo INTEGER NOT NULL,
  nao_res INTEGER NOT NULL,
  autor TEXT REFERENCES utilizadores(id),
  em INTEGER NOT NULL
) STRICT;
CREATE INDEX enquadramento_cliente ON clientes_enquadramento(cliente, id);
INSERT INTO clientes_enquadramento (cliente,desde,tipo,regime,trabalhadores,contab,intracom,selo,nao_res,autor,em)
  SELECT id,'',tipo,regime,trabalhadores,contab,intracom,selo,nao_res,NULL,CAST(strftime('%s','now') AS INTEGER) * 1000 FROM clientes;

-- Suspensão: último mês a tratar e motivo. Vazio nos clientes já suspensos: não geram nada, como antes.
ALTER TABLE clientes ADD COLUMN ultimo_mes TEXT NOT NULL DEFAULT '' CHECK (ultimo_mes = '' OR ultimo_mes GLOB '[12][0-9][0-9][0-9]-[01][0-9]');
ALTER TABLE clientes ADD COLUMN suspenso_motivo TEXT NOT NULL DEFAULT '';
-- Distingue as contas fechadas pela suspensão das desativadas à mão, para a reativação não abrir estas.
ALTER TABLE portal_utilizadores ADD COLUMN fechada_suspensao INTEGER NOT NULL DEFAULT 0 CHECK (fechada_suspensao IN (0,1));

-- Geração diária: última execução e falhas por resolver, uma por cliente.
CREATE TABLE geracao_execucao (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  em INTEGER NOT NULL,
  criadas INTEGER NOT NULL,
  falhas INTEGER NOT NULL
) STRICT;
CREATE TABLE geracao_falhas (
  cliente TEXT PRIMARY KEY NOT NULL REFERENCES clientes(id),
  em INTEGER NOT NULL,
  causa TEXT NOT NULL
) STRICT;
