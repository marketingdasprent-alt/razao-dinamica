-- Configurações do gabinete editáveis pelo Administrador (nome, contacto, preferências de alertas).
-- Só chaves da lista branca de worker/configuracoes.mjs; políticas de segurança (sessão, bloqueios, palavras-passe) não passam por aqui.
CREATE TABLE configuracoes (
  chave TEXT PRIMARY KEY NOT NULL,
  valor TEXT NOT NULL,
  atualizado_em INTEGER NOT NULL,
  atualizado_por TEXT REFERENCES utilizadores(id)
) STRICT;
