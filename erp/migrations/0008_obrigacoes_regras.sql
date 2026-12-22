-- Regime de IVA ainda por definir: o cliente não gera obrigações de IVA até o CC o definir.
ALTER TABLE clientes ADD COLUMN regime_por_definir INTEGER NOT NULL DEFAULT 0 CHECK (regime_por_definir IN (0,1));

-- Mudar o regime numa ficha resolve a pendência (confirmar o mesmo valor usa confirmarRegime no worker).
CREATE TRIGGER clientes_regime_definido AFTER UPDATE OF regime ON clientes
WHEN NEW.regime <> OLD.regime AND OLD.regime_por_definir = 1
BEGIN UPDATE clientes SET regime_por_definir = 0 WHERE id = NEW.id; END;

-- Aprovação das regras pelo CC. Só INSERT. Uma regra é "validada" apenas se existir linha para a versão atual dela.
CREATE TABLE obrigacoes_regras_validacao (
  regra TEXT NOT NULL,
  versao TEXT NOT NULL,
  validado_por TEXT NOT NULL REFERENCES utilizadores(id),
  validado_em INTEGER NOT NULL,
  nota TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (regra, versao)
) STRICT;
CREATE TRIGGER regras_validacao_imutavel BEFORE UPDATE ON obrigacoes_regras_validacao BEGIN SELECT RAISE(ABORT, 'imutavel'); END;
CREATE TRIGGER regras_validacao_sem_apagar BEFORE DELETE ON obrigacoes_regras_validacao BEGIN SELECT RAISE(ABORT, 'imutavel'); END;
