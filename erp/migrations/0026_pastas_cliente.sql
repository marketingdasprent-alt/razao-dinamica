-- As categorias originais continuam a classificar os novos envios.
CREATE TABLE pastas_cliente (
  cliente TEXT PRIMARY KEY REFERENCES clientes(id),
  pastas TEXT NOT NULL CHECK(json_valid(pastas)),
  versao INTEGER NOT NULL
);
ALTER TABLE documentos ADD COLUMN diretorio TEXT;
