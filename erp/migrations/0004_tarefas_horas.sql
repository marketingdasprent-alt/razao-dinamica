-- Tarefas avulsas por cliente e registo de horas (cronómetro e entradas manuais).
CREATE TABLE tarefas (
  id TEXT PRIMARY KEY NOT NULL,
  cliente TEXT NOT NULL REFERENCES clientes(id),
  titulo TEXT NOT NULL CHECK (length(titulo) BETWEEN 1 AND 120),
  responsavel TEXT NOT NULL REFERENCES utilizadores(id),
  prazo TEXT NOT NULL,
  prioridade TEXT NOT NULL CHECK (prioridade IN ('Baixa','Normal','Alta')),
  estado TEXT NOT NULL CHECK (estado IN ('A fazer','Concluída')),
  autor TEXT NOT NULL REFERENCES utilizadores(id),
  ver INTEGER NOT NULL DEFAULT 1,
  criado_em INTEGER NOT NULL,
  atualizado_em INTEGER NOT NULL
) STRICT;
CREATE INDEX tarefas_cliente ON tarefas(cliente);
CREATE INDEX tarefas_responsavel ON tarefas(responsavel);

-- cliente NULL = trabalho interno (formação, gestão). O id vem do navegador para tornar o envio idempotente.
CREATE TABLE horas (
  id TEXT PRIMARY KEY NOT NULL,
  utilizador TEXT NOT NULL REFERENCES utilizadores(id),
  cliente TEXT REFERENCES clientes(id),
  atividade TEXT NOT NULL,
  dia TEXT NOT NULL,
  segundos INTEGER NOT NULL CHECK (segundos BETWEEN 60 AND 43200),
  faturavel INTEGER NOT NULL CHECK (faturavel IN (0,1)),
  nota TEXT NOT NULL DEFAULT '',
  origem TEXT NOT NULL CHECK (origem IN ('cronometro','manual')),
  criado_em INTEGER NOT NULL
) STRICT;
CREATE INDEX horas_dia ON horas(dia);
CREATE INDEX horas_utilizador ON horas(utilizador, dia);
CREATE INDEX horas_cliente ON horas(cliente, dia);
