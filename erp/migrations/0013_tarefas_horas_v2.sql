-- Tarefas com estado "Em curso" e obrigação opcional; histórico só de inserção; cronómetro no servidor; horas por tarefa.
-- O CHECK do estado não se altera com ALTER TABLE: recria-se a tabela (criar nova, copiar, apagar, renomear).
CREATE TABLE tarefas_v2 (
  id TEXT PRIMARY KEY NOT NULL,
  cliente TEXT NOT NULL REFERENCES clientes(id),
  obrigacao TEXT REFERENCES obrigacoes(id),
  titulo TEXT NOT NULL CHECK (length(titulo) BETWEEN 1 AND 120),
  responsavel TEXT NOT NULL REFERENCES utilizadores(id),
  prazo TEXT NOT NULL,
  prioridade TEXT NOT NULL CHECK (prioridade IN ('Baixa','Normal','Alta')),
  estado TEXT NOT NULL CHECK (estado IN ('A fazer','Em curso','Concluída')),
  autor TEXT NOT NULL REFERENCES utilizadores(id),
  ver INTEGER NOT NULL DEFAULT 1,
  criado_em INTEGER NOT NULL,
  atualizado_em INTEGER NOT NULL
) STRICT;
INSERT INTO tarefas_v2 (id,cliente,obrigacao,titulo,responsavel,prazo,prioridade,estado,autor,ver,criado_em,atualizado_em)
  SELECT id,cliente,NULL,titulo,responsavel,prazo,prioridade,estado,autor,ver,criado_em,atualizado_em FROM tarefas;
DROP TABLE tarefas;
ALTER TABLE tarefas_v2 RENAME TO tarefas;
CREATE INDEX tarefas_cliente ON tarefas(cliente);
CREATE INDEX tarefas_responsavel ON tarefas(responsavel);
CREATE INDEX tarefas_obrigacao ON tarefas(obrigacao);

-- Histórico da tarefa: antes e depois em JSON. "tarefa" NOT NULL serve de guarda de versão (ver worker/tarefas.mjs).
CREATE TABLE tarefas_eventos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tarefa TEXT NOT NULL REFERENCES tarefas(id),
  ver INTEGER NOT NULL,
  em INTEGER NOT NULL,
  utilizador TEXT NOT NULL REFERENCES utilizadores(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('criada','editada','estado')),
  antes TEXT NOT NULL DEFAULT '{}',
  depois TEXT NOT NULL DEFAULT '{}'
) STRICT;
CREATE INDEX tarefas_eventos_tarefa ON tarefas_eventos(tarefa, id);
CREATE TRIGGER tarefas_eventos_imutavel BEFORE UPDATE ON tarefas_eventos BEGIN SELECT RAISE(ABORT, 'imutavel'); END;
CREATE TRIGGER tarefas_eventos_sem_apagar BEFORE DELETE ON tarefas_eventos BEGIN SELECT RAISE(ABORT, 'imutavel'); END;

-- Horas ligadas à tarefa (NULL nos registos antigos e no trabalho sem tarefa); ver protege a correção.
ALTER TABLE horas ADD COLUMN tarefa TEXT REFERENCES tarefas(id);
ALTER TABLE horas ADD COLUMN ver INTEGER NOT NULL DEFAULT 1;
CREATE INDEX horas_tarefa ON horas(tarefa);

-- Um cronómetro por utilizador (a chave primária impede o segundo). Tempos em ms do servidor.
-- iniciado_em: início do troço a contar (NULL quando pausado); acumulado_s: troços já fechados; registo: id da linha em horas.
CREATE TABLE cronometros (
  utilizador TEXT PRIMARY KEY NOT NULL REFERENCES utilizadores(id),
  tarefa TEXT REFERENCES tarefas(id),
  cliente TEXT REFERENCES clientes(id),
  atividade TEXT NOT NULL,
  criado_em INTEGER NOT NULL,
  iniciado_em INTEGER,
  acumulado_s INTEGER NOT NULL DEFAULT 0 CHECK (acumulado_s >= 0),
  pausado_em INTEGER,
  registo TEXT NOT NULL UNIQUE,
  ver INTEGER NOT NULL DEFAULT 1,
  CHECK ((iniciado_em IS NULL) <> (pausado_em IS NULL))
) STRICT;
