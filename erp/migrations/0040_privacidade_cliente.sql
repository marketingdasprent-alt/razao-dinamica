-- Pedidos de privacidade de um cliente (RGPD): pedido, prévia de impacto, confirmação e execução.
-- A execução real fica desligada por omissão (worker/privacidade.mjs, env.RGPD_EXECUCAO). Esta tabela só guarda o fluxo e o resultado.
-- Nunca se apaga a linha do cliente: a desidentificação altera os campos autorizados e preserva o histórico protegido.
CREATE TABLE rgpd_pedidos (
  id TEXT PRIMARY KEY NOT NULL,
  cliente TEXT NOT NULL REFERENCES clientes(id),
  estado TEXT NOT NULL CHECK (estado IN ('pedido','previsto','executado','cancelado')),
  motivo TEXT NOT NULL DEFAULT '' CHECK (length(motivo) <= 300),
  substituir_nif INTEGER NOT NULL DEFAULT 0 CHECK (substituir_nif IN (0,1)),
  previa TEXT,
  previa_hash TEXT,
  modo TEXT CHECK (modo IS NULL OR modo IN ('ensaio','real')),
  resultado TEXT,
  criado_por TEXT NOT NULL REFERENCES utilizadores(id),
  criado_em INTEGER NOT NULL,
  previsto_em INTEGER,
  executado_por TEXT REFERENCES utilizadores(id),
  executado_em INTEGER,
  cancelado_em INTEGER
) STRICT;
-- Um único pedido em curso por cliente (criar de novo devolve o que já existe) e uma única execução por cliente.
CREATE UNIQUE INDEX rgpd_um_em_curso ON rgpd_pedidos(cliente) WHERE estado IN ('pedido','previsto');
CREATE UNIQUE INDEX rgpd_uma_execucao ON rgpd_pedidos(cliente) WHERE estado = 'executado';
