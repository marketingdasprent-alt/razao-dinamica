-- Só três cargos pré-definidos: Proprietário (só o Acompanhamento), Administrador e Administrativo.
-- Contas em Contabilista, Técnico e Auditor (e nos seus antigos) passam para Administrativo; Auditor passa para Proprietário.
-- Em instalações sem esses cargos (ex.: produção só com Administrador/Administrativo) não altera nada.
INSERT OR IGNORE INTO cargos (id,nome,sistema,legado,ambito,permissoes,ver,criado_em,atualizado_em)
  VALUES ('proprietario', 'Proprietário', 0, NULL, 'todos', '["acompanhamento.consultar"]', 1, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000);
UPDATE cargos SET permissoes = '["acompanhamento.consultar"]', ambito = 'todos', atualizado_em = CAST(strftime('%s','now') AS INTEGER) * 1000 WHERE id = 'proprietario';
UPDATE utilizadores SET cargo = 'administrativo', perfil = 'AF' WHERE cargo IN ('contabilista', 'tecnico', 'legado-cc', 'legado-tc');
UPDATE utilizadores SET cargo = 'proprietario', perfil = 'AU' WHERE cargo IN ('auditor', 'legado-au');
DELETE FROM cargos WHERE id IN ('contabilista', 'tecnico', 'auditor', 'legado-cc', 'legado-tc', 'legado-au')
  AND NOT EXISTS (SELECT 1 FROM utilizadores u WHERE u.cargo = cargos.id);
-- Administrativo: só as suas horas e sem a lista da equipa (decisão do Luiz).
UPDATE cargos SET permissoes = (SELECT json_group_array(value) FROM json_each(cargos.permissoes) WHERE value NOT IN ('horas.consultar_equipa', 'horas.gerir_equipa', 'equipa.consultar')),
  atualizado_em = CAST(strftime('%s','now') AS INTEGER) * 1000 WHERE id = 'administrativo';
