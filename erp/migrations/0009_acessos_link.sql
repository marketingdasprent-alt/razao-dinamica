-- Link de entrada da plataforma. Vazio usa o endereço por defeito da plataforma (worker/acessos.mjs).
ALTER TABLE acessos ADD COLUMN link TEXT NOT NULL DEFAULT '' CHECK (length(link) <= 300);
