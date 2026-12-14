-- Pedidos de documentos ao cliente (gabinete e portal) e registo de comunicação por cliente.
CREATE TABLE pedidos (
  id TEXT PRIMARY KEY NOT NULL,
  cliente TEXT NOT NULL REFERENCES clientes(id),
  obrigacao TEXT REFERENCES obrigacoes(id),
  titulo TEXT NOT NULL CHECK (length(titulo) BETWEEN 1 AND 160),
  descricao TEXT NOT NULL DEFAULT '' CHECK (length(descricao) <= 2000),
  prazo TEXT NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('aberto','recebido','validado','cancelado')),
  criado_por TEXT NOT NULL REFERENCES utilizadores(id),
  ver INTEGER NOT NULL DEFAULT 1,
  criado_em INTEGER NOT NULL,
  atualizado_em INTEGER NOT NULL
) STRICT;
CREATE INDEX pedidos_cliente ON pedidos(cliente, estado);
CREATE INDEX pedidos_obrigacao ON pedidos(obrigacao);
-- Documentos recebidos para um pedido (pela equipa ou pelo portal).
CREATE TABLE pedido_documentos (
  pedido TEXT NOT NULL REFERENCES pedidos(id),
  documento TEXT NOT NULL REFERENCES documentos(id),
  origem TEXT NOT NULL CHECK (origem IN ('equipa','portal')),
  em INTEGER NOT NULL,
  PRIMARY KEY (pedido, documento)
) STRICT;
CREATE TABLE contactos (
  id TEXT PRIMARY KEY NOT NULL,
  cliente TEXT NOT NULL REFERENCES clientes(id),
  canal TEXT NOT NULL CHECK (canal IN ('telefone','email','presencial','portal','outro')),
  tipo TEXT NOT NULL CHECK (tipo IN ('contacto','solicitacao')),
  assunto TEXT NOT NULL CHECK (length(assunto) BETWEEN 1 AND 160),
  nota TEXT NOT NULL DEFAULT '' CHECK (length(nota) <= 4000),
  estado TEXT NOT NULL CHECK (estado IN ('aberto','em curso','resolvido')),
  pedido TEXT REFERENCES pedidos(id),
  autor TEXT NOT NULL REFERENCES utilizadores(id),
  em INTEGER NOT NULL,
  ver INTEGER NOT NULL DEFAULT 1,
  atualizado_em INTEGER NOT NULL
) STRICT;
CREATE INDEX contactos_cliente ON contactos(cliente, em);
