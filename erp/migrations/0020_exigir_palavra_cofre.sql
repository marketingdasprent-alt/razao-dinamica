-- Opção por utilizador (decisão do PO, 2026-12-15): exigir a palavra-passe antes de consultar credenciais do cofre.
-- Valor inicial 1 para todas as contas, atuais e novas: mantém a reautenticação que já existia. Não dá acesso ao cofre; o cargo continua a decidir.
ALTER TABLE utilizadores ADD COLUMN exigir_palavra_cofre INTEGER NOT NULL DEFAULT 1 CHECK (exigir_palavra_cofre IN (0, 1));
