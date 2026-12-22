-- Documentos dos clientes. O ficheiro fica no R2 (binding DOCS); aqui só metadados, separados pelo nome do ficheiro.
CREATE TABLE documentos (
  id TEXT PRIMARY KEY NOT NULL,
  cliente TEXT NOT NULL REFERENCES clientes(id),
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL,
  pasta TEXT NOT NULL CHECK (pasta IN ('Fiscal','Segurança Social','Financeiro','Contratos','Outros')),
  mes INTEGER CHECK (mes BETWEEN 1 AND 12),
  trimestre INTEGER CHECK (trimestre BETWEEN 1 AND 4),
  ano INTEGER NOT NULL,
  tamanho INTEGER NOT NULL,
  mime TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  chave TEXT NOT NULL UNIQUE,
  criado_por TEXT NOT NULL REFERENCES utilizadores(id),
  criado_em INTEGER NOT NULL
) STRICT;
CREATE INDEX documentos_cliente ON documentos(cliente, ano, mes);
-- O mesmo ficheiro (conteúdo) não entra duas vezes no mesmo cliente.
CREATE UNIQUE INDEX documentos_unico ON documentos(cliente, sha256);
