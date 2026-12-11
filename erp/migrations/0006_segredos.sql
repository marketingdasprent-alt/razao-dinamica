-- Credenciais cifradas (AES-GCM). A chave vive só no segredo CHAVE_COFRE do Worker, nunca na base.
CREATE TABLE segredos (
  acesso TEXT PRIMARY KEY NOT NULL REFERENCES acessos(id),
  iv TEXT NOT NULL,
  cifra TEXT NOT NULL,
  atualizado_em INTEGER NOT NULL
) STRICT;
