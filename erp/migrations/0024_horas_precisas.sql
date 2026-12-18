-- Conserva os registos existentes e permite segundos com precisão de milissegundos.
CREATE TABLE horas_precisas (
 id TEXT PRIMARY KEY NOT NULL,
 utilizador TEXT NOT NULL REFERENCES utilizadores(id),
 cliente TEXT REFERENCES clientes(id), atividade TEXT NOT NULL, dia TEXT NOT NULL,
 segundos REAL NOT NULL CHECK(segundos > 0 AND segundos <= 43200),
 faturavel INTEGER NOT NULL CHECK(faturavel IN (0,1)), nota TEXT NOT NULL DEFAULT '',
 origem TEXT NOT NULL CHECK(origem IN ('cronometro','manual')), criado_em INTEGER NOT NULL,
 tarefa TEXT REFERENCES tarefas(id), ver INTEGER NOT NULL DEFAULT 1
) STRICT;
INSERT INTO horas_precisas SELECT id,utilizador,cliente,atividade,dia,segundos,faturavel,nota,origem,criado_em,tarefa,ver FROM horas;
DROP TABLE horas;
ALTER TABLE horas_precisas RENAME TO horas;
CREATE INDEX horas_dia ON horas(dia);
CREATE INDEX horas_utilizador ON horas(utilizador,dia);
CREATE INDEX horas_cliente ON horas(cliente,dia);
CREATE INDEX horas_tarefa ON horas(tarefa);
