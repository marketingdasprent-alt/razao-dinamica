-- Clientes e carteira. cc/tc referem utilizadores; a carteira de cada perfil deriva destes campos.
CREATE TABLE clientes (
  id TEXT PRIMARY KEY NOT NULL,
  nome TEXT NOT NULL,
  nif TEXT NOT NULL UNIQUE CHECK (length(nif) = 9 AND nif NOT GLOB '*[^0-9]*'),
  tipo TEXT NOT NULL CHECK (tipo IN ('Coletiva','Singular','Sem fins lucrativos')),
  estado TEXT NOT NULL CHECK (estado IN ('Ativo','Em onboarding','Suspenso')),
  regime TEXT NOT NULL CHECK (regime IN ('mensal','trimestral','isento53')),
  cc TEXT NOT NULL REFERENCES utilizadores(id),
  tc TEXT NOT NULL REFERENCES utilizadores(id),
  cae TEXT NOT NULL DEFAULT '',
  cae_label TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  telefone TEXT NOT NULL DEFAULT '',
  servicos TEXT NOT NULL DEFAULT '[]',
  trabalhadores INTEGER NOT NULL DEFAULT 0,
  contab TEXT NOT NULL DEFAULT 'Por definir',
  honorario REAL NOT NULL DEFAULT 0,
  desde INTEGER NOT NULL,
  ver INTEGER NOT NULL DEFAULT 1,
  criado_em INTEGER NOT NULL,
  atualizado_em INTEGER NOT NULL
) STRICT;
CREATE INDEX clientes_cc ON clientes(cc);
CREATE INDEX clientes_tc ON clientes(tc);
