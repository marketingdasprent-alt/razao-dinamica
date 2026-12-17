-- Primeiro mês de referência a tratar por cliente (RD-FLUXOS-01, B02): antes dele não se geram obrigações.
-- Formato AAAA-MM. Vazio só em inserções diretas na base e gera como antes, para nunca esconder um prazo.
-- Clientes já existentes: mês único de arranque (decisão G8). As obrigações já geradas não são apagadas.
ALTER TABLE clientes ADD COLUMN primeiro_mes TEXT NOT NULL DEFAULT '' CHECK (primeiro_mes = '' OR primeiro_mes GLOB '[12][0-9][0-9][0-9]-[01][0-9]');
UPDATE clientes SET primeiro_mes = '2026-11';
