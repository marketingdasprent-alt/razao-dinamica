-- RD-INTEGRITY-003 (R2): contagem de tentativas e último erro das chaves pendentes, para as presas ficarem visíveis
-- e não bloquearem as mais novas na reconciliação.
ALTER TABLE armazenamento_pendente ADD COLUMN tentativas INTEGER NOT NULL DEFAULT 0;
ALTER TABLE armazenamento_pendente ADD COLUMN ultimo_erro TEXT;
