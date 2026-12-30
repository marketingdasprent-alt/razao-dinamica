-- Pedido do Luiz (29/12), A4.1: falhas de entrada por conta E ligação (IP em hash), para um atacante não bloquear
-- a conta de outra pessoa a partir de outro IP. O bloqueio manual é feito pelo Administrador no painel de utilizadores.
CREATE TABLE login_falhas_conta (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  conta TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  em INTEGER NOT NULL
) STRICT;
CREATE INDEX login_falhas_conta_idx ON login_falhas_conta(conta, ip_hash, em);

-- M4: o registo de ações não se altera nem se apaga. A única exceção é a retenção (worker/auditoria.mjs purgar),
-- que só apaga linhas com mais de 90 dias.
CREATE TRIGGER auditoria_sem_alterar BEFORE UPDATE ON auditoria
BEGIN SELECT RAISE(ABORT, 'O registo de ações não pode ser alterado.'); END;
CREATE TRIGGER auditoria_sem_apagar BEFORE DELETE ON auditoria
WHEN OLD.em > (CAST(strftime('%s','now') AS INTEGER) * 1000 - 90 * 86400000)
BEGIN SELECT RAISE(ABORT, 'O registo de ações não pode ser apagado antes de 90 dias.'); END;
