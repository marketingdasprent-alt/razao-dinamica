ALTER TABLE tarefas ADD COLUMN empresas_extra TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(empresas_extra) AND json_type(empresas_extra)='array');
