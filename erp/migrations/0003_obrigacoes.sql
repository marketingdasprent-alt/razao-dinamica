-- Enquadramento do cliente que decide que obrigações se aplicam.
ALTER TABLE clientes ADD COLUMN intracom INTEGER NOT NULL DEFAULT 0 CHECK (intracom IN (0,1));
ALTER TABLE clientes ADD COLUMN selo INTEGER NOT NULL DEFAULT 0 CHECK (selo IN (0,1));
ALTER TABLE clientes ADD COLUMN nao_res INTEGER NOT NULL DEFAULT 0 CHECK (nao_res IN (0,1));

-- Uma linha por cliente, obrigação e mês de referência (mes 0 a 11). O id é determinístico: geração idempotente.
CREATE TABLE obrigacoes (
  id TEXT PRIMARY KEY NOT NULL,
  cliente TEXT NOT NULL REFERENCES clientes(id),
  def TEXT NOT NULL,
  ano INTEGER NOT NULL CHECK (ano BETWEEN 2000 AND 2099),
  mes INTEGER NOT NULL CHECK (mes BETWEEN 0 AND 11),
  estado TEXT NOT NULL CHECK (estado IN ('na','pe','ad','ex','rv','ps','su','ok','bl')),
  prev TEXT,
  prazo TEXT NOT NULL,
  interno TEXT NOT NULL,
  responsavel TEXT NOT NULL REFERENCES utilizadores(id),
  evid TEXT NOT NULL DEFAULT '',
  nota TEXT NOT NULL DEFAULT '',
  ver INTEGER NOT NULL DEFAULT 0,
  UNIQUE (cliente, def, ano, mes)
) STRICT;
CREATE INDEX obrigacoes_periodo ON obrigacoes(ano, mes);

-- Histórico só com INSERT. "obrigacao" é NOT NULL de propósito: serve de guarda de concorrência (ver worker/obrigacoes.mjs).
CREATE TABLE obrigacoes_eventos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  obrigacao TEXT NOT NULL REFERENCES obrigacoes(id),
  ver INTEGER NOT NULL,
  em INTEGER NOT NULL,
  utilizador TEXT NOT NULL REFERENCES utilizadores(id),
  perfil TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('estado','comentario','anulacao')),
  de TEXT NOT NULL,
  para TEXT NOT NULL,
  prev TEXT,
  evid TEXT NOT NULL DEFAULT '',
  motivo TEXT NOT NULL DEFAULT '',
  comentario TEXT NOT NULL DEFAULT '',
  evid_anterior TEXT NOT NULL DEFAULT '',
  prev_anterior TEXT
) STRICT;
CREATE INDEX eventos_obrigacao ON obrigacoes_eventos(obrigacao, id);
