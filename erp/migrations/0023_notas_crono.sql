CREATE TABLE notas_rapidas (utilizador TEXT PRIMARY KEY REFERENCES utilizadores(id), texto TEXT NOT NULL DEFAULT '', ver INTEGER NOT NULL DEFAULT 1);
CREATE TABLE crono_pausados (utilizador TEXT NOT NULL REFERENCES utilizadores(id), contexto TEXT NOT NULL, dados TEXT NOT NULL CHECK(json_valid(dados)), PRIMARY KEY(utilizador,contexto));
ALTER TABLE cronometros ADD COLUMN acumulado_ms INTEGER NOT NULL DEFAULT 0 CHECK(acumulado_ms BETWEEN 0 AND 999);
