-- Obrigações registadas à mão para controle do contabilista (fora das regras automáticas).
CREATE TABLE obrigacoes_manuais (
  id TEXT PRIMARY KEY NOT NULL,
  cliente TEXT NOT NULL REFERENCES clientes(id),
  ano INTEGER NOT NULL CHECK (ano BETWEEN 2000 AND 2099),
  mes INTEGER NOT NULL CHECK (mes BETWEEN 0 AND 11),
  nome TEXT NOT NULL CHECK (length(nome) BETWEEN 1 AND 120),
  prazo TEXT NOT NULL,
  responsavel TEXT NOT NULL REFERENCES utilizadores(id),
  nota TEXT NOT NULL DEFAULT '',
  criado_por TEXT NOT NULL REFERENCES utilizadores(id),
  criado_em INTEGER NOT NULL
) STRICT;
CREATE INDEX obrigacoes_manuais_periodo ON obrigacoes_manuais(ano, mes);
