-- RD-EXCELLENCE-001 (INT-03, INT-04): índices para o registo de ações e atividade das sessões do portal.
-- Só acrescenta; não altera nem apaga dados. Reversão: DROP INDEX auditoria_em; DROP INDEX auditoria_util_acao_em;
-- (a coluna ultimo_uso é opcional e ignorada se o código anterior for reposto).
CREATE INDEX IF NOT EXISTS auditoria_em ON auditoria(em);
CREATE INDEX IF NOT EXISTS auditoria_util_acao_em ON auditoria(utilizador, acao, em);
ALTER TABLE portal_sessoes ADD COLUMN ultimo_uso INTEGER;
