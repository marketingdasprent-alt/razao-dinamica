-- RD-INTEGRITY-001: objetos de armazenamento (R2/Supabase) escritos antes de a linha em `documentos` existir.
-- A linha nasce antes do upload e desaparece no mesmo lote que cria o documento; se a limpeza falhar, fica aqui
-- e a reconciliação (documentos.reconciliarPendentes) apaga o objeto órfão.
CREATE TABLE IF NOT EXISTS armazenamento_pendente (
  chave TEXT PRIMARY KEY,
  criado_em INTEGER NOT NULL
);
