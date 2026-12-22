-- D4 (decisão do PO, 2026-12-15): pedido concluído por ação explícita sem documento associado.
-- O estado continua 'validado'; esta marca distingue-o e volta a 0 ao reabrir.
ALTER TABLE pedidos ADD COLUMN sem_anexo INTEGER NOT NULL DEFAULT 0 CHECK (sem_anexo IN (0, 1));
