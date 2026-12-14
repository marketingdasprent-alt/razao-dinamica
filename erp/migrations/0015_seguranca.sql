-- Agente C1 (RD-MVP-01): reautenticação, inatividade da sessão e limite de entradas por IP.
-- Até quando a sessão pode revelar credenciais sem pedir de novo a palavra-passe (15 min).
ALTER TABLE sessoes ADD COLUMN reautenticada_ate INTEGER;
-- Último pedido da sessão (atualizado no máximo uma vez por minuto); 30 min sem uso terminam a sessão.
ALTER TABLE sessoes ADD COLUMN ultimo_uso INTEGER;

-- Falhas de entrada por IP (hash com PEPPER, nunca o IP em claro). Só a janela recente interessa.
CREATE TABLE login_falhas_ip (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip_hash TEXT NOT NULL,
  em INTEGER NOT NULL
) STRICT;
CREATE INDEX login_falhas_ip_hash ON login_falhas_ip(ip_hash, em);
