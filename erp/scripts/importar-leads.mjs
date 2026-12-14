// Converte um export dos leads do CRM (Supabase, CSV ou JSON) em SQL para a D1. Não acede ao Supabase nem à Cloudflare.
// Uso: node scripts/importar-leads.mjs --leads=leads.csv [--notas=notas.csv] [--saida=.local/leads.sql]
// Depois: npx wrangler d1 execute rd-erp --remote --file=.local/leads.sql (só com aprovação). Repetir é seguro (INSERT OR IGNORE).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { normalizar, ESTADOS } from '../worker/leads.mjs';

const q = (v) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : "'" + String(v).replace(/'/g, "''") + "'");
const uuid = (v) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const vazio = (v) => (v === null || v === undefined ? '' : String(v));

export function lerCsv(texto) {
  const raw = texto.replace(/^﻿/, ''); const linhas = []; let row = [], campo = '', aspas = false;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (aspas) { if (c === '"' && raw[i + 1] === '"') { campo += '"'; i++; } else if (c === '"') aspas = false; else campo += c; }
    else if (c === '"') aspas = true;
    else if (c === ',') { row.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && raw[i + 1] === '\n') i++; row.push(campo); campo = ''; if (row.some((x) => x !== '')) linhas.push(row); row = []; }
    else campo += c;
  }
  row.push(campo); if (row.some((x) => x !== '')) linhas.push(row);
  const [cab, ...resto] = linhas;
  return resto.map((r) => Object.fromEntries(cab.map((k, i) => [k.trim(), r[i] === '' ? null : r[i]])));
}

const ler = (f) => { const t = readFileSync(f, 'utf8'); return /\.json$/i.test(f) ? JSON.parse(t) : lerCsv(t); };

export function paraSql(leads, notas = []) {
  const sql = [], erros = [], ids = new Map();
  for (const [i, r] of leads.entries()) {
    const ref = `lead ${i + 1} (${vazio(r.email) || 'sem email'})`;
    try {
      if (!uuid(r.id)) throw new Error('id do Supabase inválido');
      const em = Date.parse(r.criado_em); if (!Number.isFinite(em)) throw new Error('data de criação inválida');
      const estado = r.estado || 'Novo'; if (!ESTADOS.includes(estado)) throw new Error('estado desconhecido: ' + estado);
      const l = normalizar({ ...r, nome: vazio(r.nome), apelido: vazio(r.apelido), empresa: vazio(r.empresa), servico: vazio(r.servico), mensagem: vazio(r.mensagem),
        email: vazio(r.email), ddi: vazio(r.ddi), telefone: vazio(r.telefone).replace(/[^\d ]/g, ''), consentimento: r.consentimento === true || r.consentimento === 'true' },
      { origem: vazio(r.origem).slice(0, 40) || 'home' });
      const id = 'l_' + r.id.replace(/-/g, '').toLowerCase(); ids.set(r.id.toLowerCase(), id);
      const atual = Date.parse(r.atualizado_em); const at = Number.isFinite(atual) ? atual : em;
      sql.push(`INSERT OR IGNORE INTO leads (id,nome,apelido,email,empresa,ddi,telefone,servico,mensagem,consentimento,origem,dispositivo,estado,origem_id,criado_em,atualizado_em) VALUES (${[id, l.nome, l.apelido, l.email, l.empresa, l.ddi, l.telefone, l.servico, l.mensagem, l.consentimento, l.origem, l.dispositivo, estado, r.id.toLowerCase(), em, at].map(q).join(',')})`);
    } catch (e) { erros.push(`${ref}: ${e.message}`); }
  }
  for (const [i, n] of notas.entries()) {
    const lead = ids.get(vazio(n.lead_id).toLowerCase()); const em = Date.parse(n.criado_em); const corpo = vazio(n.corpo).trim();
    if (!lead || !uuid(n.id) || !Number.isFinite(em) || !corpo || corpo.length > 2000) { erros.push(`nota ${i + 1}: lead em falta ou dados inválidos`); continue; }
    sql.push(`INSERT OR IGNORE INTO lead_notas (id,lead,corpo,autor,criado_em) VALUES (${['n_' + n.id.replace(/-/g, '').toLowerCase(), lead, corpo, null, em].map(q).join(',')})`);
  }
  return { sql: sql.join(';\n') + (sql.length ? ';\n' : ''), erros, leads: ids.size, notas: sql.length - ids.size };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').split('=').slice(1).join('=');
  if (!arg('leads')) { console.error('Indique --leads=ficheiro.csv|json (export da tabela leads do Supabase).'); process.exit(1); }
  const r = paraSql(ler(arg('leads')), arg('notas') ? ler(arg('notas')) : []);
  const saida = arg('saida') || '.local/leads.sql';
  writeFileSync(saida, r.sql);
  console.log(`${r.leads} leads e ${r.notas} notas em ${saida}.`);
  if (r.erros.length) { console.error(`${r.erros.length} registo(s) ignorado(s):\n` + r.erros.join('\n')); process.exitCode = 2; }
}
