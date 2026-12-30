-- Remove os cargos antigos (Contabilista/Técnico/Auditor «(antigo)»): as contas passam para o cargo novo equivalente,
-- com exatamente a mesma lista de permissões e âmbito. Em instalações sem cargos antigos (ex.: produção) não faz nada.
INSERT OR IGNORE INTO cargos (id,nome,sistema,legado,ambito,permissoes,ver,criado_em,atualizado_em)
  SELECT 'contabilista', 'Contabilista', 0, NULL, ambito, permissoes, 1, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000 FROM cargos WHERE id = 'legado-cc';
INSERT OR IGNORE INTO cargos (id,nome,sistema,legado,ambito,permissoes,ver,criado_em,atualizado_em)
  SELECT 'tecnico', 'Técnico', 0, NULL, ambito, permissoes, 1, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000 FROM cargos WHERE id = 'legado-tc';
INSERT OR IGNORE INTO cargos (id,nome,sistema,legado,ambito,permissoes,ver,criado_em,atualizado_em)
  SELECT 'auditor', 'Auditor', 0, NULL, ambito, permissoes, 1, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000 FROM cargos WHERE id = 'legado-au';
UPDATE utilizadores SET cargo = 'contabilista' WHERE cargo = 'legado-cc';
UPDATE utilizadores SET cargo = 'tecnico' WHERE cargo = 'legado-tc';
UPDATE utilizadores SET cargo = 'auditor' WHERE cargo = 'legado-au';
DELETE FROM cargos WHERE legado IS NOT NULL AND id IN ('legado-cc','legado-tc','legado-au') AND NOT EXISTS (SELECT 1 FROM utilizadores u WHERE u.cargo = cargos.id);
