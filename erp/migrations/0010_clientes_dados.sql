-- Dados complementares da ficha (morada, representante, empresa). JSON para não multiplicar colunas opcionais.
ALTER TABLE clientes ADD COLUMN dados TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(dados));
