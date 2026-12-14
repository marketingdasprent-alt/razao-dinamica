-- Base do MVP: identidade, sessões, auditoria. Acesso só pelo Worker (D1 não é exposta ao navegador).
CREATE TABLE utilizadores (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  nome TEXT NOT NULL,
  perfil TEXT NOT NULL CHECK (perfil IN ('SG','CC','TC','AF','AD','AU')),
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0,1)),
  sal TEXT NOT NULL,
  hash TEXT NOT NULL,
  iteracoes INTEGER NOT NULL,
  deve_mudar_pw INTEGER NOT NULL DEFAULT 0 CHECK (deve_mudar_pw IN (0,1)),
  tentativas INTEGER NOT NULL DEFAULT 0,
  bloqueado_ate INTEGER,
  ultimo_acesso INTEGER,
  criado_em INTEGER NOT NULL
) STRICT;

CREATE TABLE sessoes (
  token_hash TEXT PRIMARY KEY NOT NULL,
  utilizador TEXT NOT NULL REFERENCES utilizadores(id) ON DELETE CASCADE,
  criado_em INTEGER NOT NULL,
  expira_em INTEGER NOT NULL,
  agente TEXT
) STRICT;
CREATE INDEX sessoes_utilizador ON sessoes(utilizador);

-- Registo imutável por convenção: a aplicação só faz INSERT.
CREATE TABLE auditoria (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  em INTEGER NOT NULL,
  utilizador TEXT,
  acao TEXT NOT NULL,
  entidade TEXT,
  entidade_id TEXT,
  detalhe TEXT
) STRICT;
CREATE INDEX auditoria_entidade ON auditoria(entidade, entidade_id);
