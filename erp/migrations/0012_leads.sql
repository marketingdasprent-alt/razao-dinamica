-- Leads do site e de contactos diretos. Substituem a tabela leads do CRM em Supabase (DECISIONS 2026-12-14).
-- Ações ficam em `auditoria` (lead.criado, lead.estado, lead.nota, lead.convertido).
CREATE TABLE leads (
  id TEXT PRIMARY KEY NOT NULL,
  nome TEXT NOT NULL CHECK (length(nome) BETWEEN 1 AND 80),
  apelido TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL COLLATE NOCASE,
  empresa TEXT NOT NULL DEFAULT '',
  ddi TEXT NOT NULL DEFAULT '+351',
  telefone TEXT NOT NULL DEFAULT '',
  servico TEXT NOT NULL DEFAULT '',
  mensagem TEXT NOT NULL DEFAULT '',
  consentimento INTEGER NOT NULL CHECK (consentimento IN (0,1)),
  origem TEXT NOT NULL,
  dispositivo TEXT CHECK (dispositivo IN ('mobile','desktop')),
  estado TEXT NOT NULL DEFAULT 'Novo' CHECK (estado IN ('Novo','Contactado','Qualificado','Proposta enviada','Ganho','Perdido')),
  -- Cliente criado na conversão; só existe em leads ganhos.
  cliente TEXT REFERENCES clientes(id),
  -- Id do lead no Supabase, para a importação ser repetível sem duplicar.
  origem_id TEXT UNIQUE,
  -- Hash do IP (com o pepper), só para o limite de envios do formulário público. Nunca o IP em claro.
  ip_hash TEXT,
  criado_por TEXT REFERENCES utilizadores(id),
  ver INTEGER NOT NULL DEFAULT 1,
  criado_em INTEGER NOT NULL,
  atualizado_em INTEGER NOT NULL,
  CHECK (cliente IS NULL OR estado = 'Ganho')
) STRICT;
CREATE INDEX leads_estado ON leads(estado, criado_em);
CREATE INDEX leads_ip ON leads(ip_hash, criado_em);
CREATE UNIQUE INDEX leads_cliente ON leads(cliente) WHERE cliente IS NOT NULL;

-- Notas internas do lead. Autor nulo só em notas importadas do CRM.
CREATE TABLE lead_notas (
  id TEXT PRIMARY KEY NOT NULL,
  lead TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  corpo TEXT NOT NULL CHECK (length(corpo) BETWEEN 1 AND 2000),
  autor TEXT REFERENCES utilizadores(id),
  criado_em INTEGER NOT NULL
) STRICT;
CREATE INDEX lead_notas_lead ON lead_notas(lead, criado_em);
