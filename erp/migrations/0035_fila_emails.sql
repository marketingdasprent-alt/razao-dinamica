-- Fila de e-mails. Nada é enviado dentro do pedido do utilizador: o pedido grava na fila e o processamento (cron ou ação do Administrador)
-- entrega pelo adaptador configurado (worker/emails.mjs). Estados reais: pendente, enviado, simulado (modo de ensaio, NÃO enviado), falhou, cancelado.
CREATE TABLE emails_fila (
  id TEXT PRIMARY KEY NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('alerta_prazos','alerta_documentos','pedido_documentos','recuperacao')),
  para TEXT NOT NULL CHECK (length(para) BETWEEN 3 AND 200),
  assunto TEXT NOT NULL CHECK (length(assunto) BETWEEN 1 AND 200),
  corpo TEXT NOT NULL,
  -- Corpo com segredo (ligação de recuperação): apagado depois de processado.
  sensivel INTEGER NOT NULL DEFAULT 0 CHECK (sensivel IN (0,1)),
  estado TEXT NOT NULL DEFAULT 'pendente' CHECK (estado IN ('pendente','enviado','simulado','falhou','cancelado')),
  dedup TEXT NOT NULL UNIQUE,
  cliente TEXT REFERENCES clientes(id),
  pedido TEXT REFERENCES pedidos(id),
  criado_por TEXT,
  tentativas INTEGER NOT NULL DEFAULT 0,
  proxima_em INTEGER NOT NULL DEFAULT 0,
  erro TEXT NOT NULL DEFAULT '',
  criado_em INTEGER NOT NULL,
  processado_em INTEGER
) STRICT;
CREATE INDEX emails_fila_estado ON emails_fila(estado, proxima_em);
CREATE INDEX emails_fila_pedido ON emails_fila(pedido);
