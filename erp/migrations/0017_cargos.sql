-- Cargos da equipa (DECISIONS 2026-12-15). Utilizadores mantêm perfil (histórico) e ganham cargo, que passa a decidir o acesso.
-- Sem reconstruir utilizadores: o ON DELETE CASCADE de sessoes apagaria as sessões. Os cargos antigos só nascem se houver contas desse perfil.
-- As listas de permissões espelham INICIAIS em worker/permissoes.mjs (tests/cargos.test.mjs confere).
CREATE TABLE cargos (
  id TEXT PRIMARY KEY NOT NULL,
  nome TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(nome) BETWEEN 2 AND 60),
  sistema INTEGER NOT NULL DEFAULT 0 CHECK (sistema IN (0,1)),
  legado TEXT CHECK (legado IN ('CC','TC','AU')),
  ambito TEXT NOT NULL CHECK (ambito IN ('todos','carteira')),
  permissoes TEXT NOT NULL DEFAULT '[]',
  ver INTEGER NOT NULL DEFAULT 1,
  criado_em INTEGER NOT NULL,
  atualizado_em INTEGER NOT NULL
) STRICT;
INSERT INTO cargos (id,nome,sistema,legado,ambito,permissoes,ver,criado_em,atualizado_em)
  SELECT 'administrador', 'Administrador', 1, NULL, 'todos', '["clientes.criar","clientes.editar","clientes.avenca","obrigacoes.editar","obrigacoes.concluir","obrigacoes.regras","tarefas.criar","tarefas.editar","tarefas.editar_todas","horas.registar","horas.consultar_equipa","horas.gerir_equipa","documentos.criar","pedidos.criar","pedidos.editar","comunicacao.criar","comunicacao.editar","acessos.criar","acessos.editar","cofre.revelar","cofre.registo","portal.consultar","portal.criar","portal.editar","equipa.consultar","equipa.gerir","cargos.gerir","auditoria.consultar"]', 1, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000;
INSERT INTO cargos (id,nome,sistema,legado,ambito,permissoes,ver,criado_em,atualizado_em)
  SELECT 'administrativo', 'Administrativo', 0, NULL, 'todos', '["clientes.criar","clientes.editar","clientes.avenca","obrigacoes.editar","obrigacoes.concluir","obrigacoes.regras","tarefas.criar","tarefas.editar","tarefas.editar_todas","horas.registar","horas.consultar_equipa","horas.gerir_equipa","documentos.criar","pedidos.criar","pedidos.editar","comunicacao.criar","comunicacao.editar","acessos.criar","acessos.editar","cofre.revelar","portal.consultar","portal.criar","portal.editar","equipa.consultar"]', 1, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000;
INSERT INTO cargos (id,nome,sistema,legado,ambito,permissoes,ver,criado_em,atualizado_em)
  SELECT 'legado-cc', 'Contabilista (antigo)', 0, 'CC', 'carteira', '["clientes.criar","clientes.editar","obrigacoes.editar","obrigacoes.concluir","tarefas.criar","tarefas.editar","horas.registar","horas.consultar_equipa","documentos.criar","pedidos.criar","pedidos.editar","comunicacao.criar","comunicacao.editar","portal.consultar","portal.criar","portal.editar"]', 1, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000 WHERE EXISTS (SELECT 1 FROM utilizadores WHERE perfil = 'CC');
INSERT INTO cargos (id,nome,sistema,legado,ambito,permissoes,ver,criado_em,atualizado_em)
  SELECT 'legado-tc', 'Técnico (antigo)', 0, 'TC', 'carteira', '["obrigacoes.editar","tarefas.criar","tarefas.editar","horas.registar","documentos.criar","pedidos.criar","pedidos.editar","comunicacao.criar","comunicacao.editar"]', 1, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000 WHERE EXISTS (SELECT 1 FROM utilizadores WHERE perfil = 'TC');
INSERT INTO cargos (id,nome,sistema,legado,ambito,permissoes,ver,criado_em,atualizado_em)
  SELECT 'legado-au', 'Auditor (antigo)', 0, 'AU', 'todos', '["horas.consultar_equipa"]', 1, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000 WHERE EXISTS (SELECT 1 FROM utilizadores WHERE perfil = 'AU');
ALTER TABLE utilizadores ADD COLUMN cargo TEXT REFERENCES cargos(id);
UPDATE utilizadores SET cargo = CASE perfil WHEN 'SG' THEN 'administrador' WHEN 'AD' THEN 'administrador' WHEN 'AF' THEN 'administrativo'
  WHEN 'CC' THEN 'legado-cc' WHEN 'TC' THEN 'legado-tc' WHEN 'AU' THEN 'legado-au' END;
CREATE INDEX utilizadores_cargo ON utilizadores(cargo);
