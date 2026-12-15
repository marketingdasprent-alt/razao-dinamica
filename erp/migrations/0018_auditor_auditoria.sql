-- Decisão do Luiz (2026-12-15): o Auditor antigo consulta o registo de ações. Só acrescenta a permissão se o cargo existir e ainda não a tiver.
INSERT INTO auditoria (em, utilizador, acao, entidade, entidade_id, detalhe)
  SELECT CAST(strftime('%s','now') AS INTEGER) * 1000, NULL, 'cargo.permissoes_alteradas', 'cargo', 'legado-au', '{"adicionadas":["auditoria.consultar"],"origem":"migração 0018"}'
  FROM cargos WHERE id = 'legado-au' AND permissoes NOT LIKE '%"auditoria.consultar"%';
UPDATE cargos SET permissoes = json_insert(permissoes, '$[#]', 'auditoria.consultar'), ver = ver + 1, atualizado_em = CAST(strftime('%s','now') AS INTEGER) * 1000
  WHERE id = 'legado-au' AND permissoes NOT LIKE '%"auditoria.consultar"%';
