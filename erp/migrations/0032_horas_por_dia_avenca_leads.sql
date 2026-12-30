-- Cronómetro com separação por dia: guarda os segundos já contados em cada dia (JSON {"AAAA-MM-DD": segundos}).
-- Um cronómetro que passa a meia-noite (fuso de Lisboa) é gravado em horas, uma linha por dia.
-- Cronómetros antigos ficam com '{}': o tempo anterior vai para o dia em que começou, como até agora.
ALTER TABLE cronometros ADD COLUMN dias TEXT NOT NULL DEFAULT '{}';

-- B1 (29/12): a avença mensal só é vista e definida pelo Administrador (permissão clientes.avenca passa a exclusiva).
-- Tira-a dos cargos que não são do sistema (o Administrador tem todas as permissões sem as guardar).
UPDATE cargos SET permissoes = (SELECT json_group_array(value) FROM json_each(cargos.permissoes) WHERE value <> 'clientes.avenca'),
  atualizado_em = CAST(strftime('%s','now') AS INTEGER) * 1000
  WHERE sistema = 0 AND EXISTS (SELECT 1 FROM json_each(cargos.permissoes) WHERE value = 'clientes.avenca');
-- A2 (29/12): leads passam a ter permissão própria (leads.gerir). Nenhum cargo existente a recebe automaticamente;
-- o Administrador tem-na sempre e pode concedê-la a outro cargo em Configurações.
