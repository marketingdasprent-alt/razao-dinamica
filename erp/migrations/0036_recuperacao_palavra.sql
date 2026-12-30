-- Recuperação de palavra-passe por e-mail (equipa e portal). Só se guarda o hash do token; uso único, com validade.
CREATE TABLE recuperacoes (
  token_hash TEXT PRIMARY KEY NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('equipa','portal')),
  conta TEXT NOT NULL,
  criado_em INTEGER NOT NULL,
  expira_em INTEGER NOT NULL,
  usado_em INTEGER
) STRICT;
CREATE INDEX recuperacoes_conta ON recuperacoes(tipo, conta);
-- Limites de pedidos (por e-mail e por ligação, ambos em hash com o pepper) e de tentativas de conclusão.
CREATE TABLE recuperacoes_pedidos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chave_hash TEXT NOT NULL,
  em INTEGER NOT NULL
) STRICT;
CREATE INDEX recuperacoes_pedidos_chave ON recuperacoes_pedidos(chave_hash, em);
