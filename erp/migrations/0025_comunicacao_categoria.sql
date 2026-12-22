-- Não move nem partilha notas_rapidas. Os contactos antigos mantêm o significado original.
ALTER TABLE contactos ADD COLUMN categoria TEXT NOT NULL DEFAULT 'legado'
 CHECK(categoria IN ('legado','nota','conversa'));
