-- Cofre: só metadados e uma referência ao gestor externo. Nunca guarda senhas.
CREATE TABLE acessos (
  id TEXT PRIMARY KEY NOT NULL,
  cliente TEXT NOT NULL REFERENCES clientes(id),
  plataforma TEXT NOT NULL CHECK (length(plataforma) BETWEEN 1 AND 80),
  tipo TEXT NOT NULL CHECK (tipo IN ('nomeacao_cc','representacao_ss','autorizacao_at','subutilizador_at','utilizador_proprio','segredo_externo','sem_acesso')),
  titular TEXT NOT NULL REFERENCES utilizadores(id),
  validade TEXT,
  estado TEXT NOT NULL CHECK (estado IN ('ativo','a migrar para delegação','revogado')),
  referencia TEXT NOT NULL DEFAULT '' CHECK (length(referencia) <= 120),
  ver INTEGER NOT NULL DEFAULT 1,
  criado_em INTEGER NOT NULL,
  atualizado_em INTEGER NOT NULL,
  UNIQUE (cliente, plataforma)
) STRICT;
CREATE INDEX acessos_validade ON acessos(validade);
