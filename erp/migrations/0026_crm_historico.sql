ALTER TABLE leads ADD COLUMN atribuido_a TEXT REFERENCES utilizadores(id);
ALTER TABLE leads ADD COLUMN atribuido_em INTEGER;
ALTER TABLE leads ADD COLUMN dono_origem TEXT;
CREATE TABLE crm_permissoes (utilizador TEXT PRIMARY KEY REFERENCES utilizadores(id), pode_editar_leads INTEGER NOT NULL DEFAULT 0 CHECK(pode_editar_leads IN (0,1)));
CREATE TABLE lead_registos (id TEXT PRIMARY KEY, lead TEXT NOT NULL REFERENCES leads(id), tipo TEXT NOT NULL CHECK(tipo IN ('conversa','evento')), corpo TEXT NOT NULL CHECK(length(corpo) BETWEEN 1 AND 4000), autor TEXT REFERENCES utilizadores(id), criado_em INTEGER NOT NULL, origem_json TEXT, simulado INTEGER NOT NULL DEFAULT 1 CHECK(simulado IN (0,1)));
