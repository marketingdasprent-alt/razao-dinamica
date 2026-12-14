-- Portal do cliente: contas e sessões próprias, separadas da equipa. Cada conta pertence a um só cliente.
CREATE TABLE portal_utilizadores (
  id TEXT PRIMARY KEY NOT NULL,
  cliente TEXT NOT NULL REFERENCES clientes(id),
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  nome TEXT NOT NULL CHECK (length(nome) BETWEEN 1 AND 120),
  sal TEXT NOT NULL,
  hash TEXT NOT NULL,
  iteracoes INTEGER NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0,1)),
  deve_mudar_pw INTEGER NOT NULL DEFAULT 1 CHECK (deve_mudar_pw IN (0,1)),
  tentativas INTEGER NOT NULL DEFAULT 0,
  bloqueado_ate INTEGER,
  criado_em INTEGER NOT NULL,
  ultimo_acesso INTEGER
) STRICT;
CREATE INDEX portal_utilizadores_cliente ON portal_utilizadores(cliente);

CREATE TABLE portal_sessoes (
  token_hash TEXT PRIMARY KEY NOT NULL,
  utilizador TEXT NOT NULL REFERENCES portal_utilizadores(id) ON DELETE CASCADE,
  criado_em INTEGER NOT NULL,
  expira_em INTEGER NOT NULL
) STRICT;
CREATE INDEX portal_sessoes_utilizador ON portal_sessoes(utilizador);
