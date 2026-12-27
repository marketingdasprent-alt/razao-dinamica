// Base sintética do QA de integração (fora do repositório; não altera a aplicação).
// Migra 0001..0024, grava dados antigos fictícios, aplica 0025/0026 e compara antes/depois.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { randomBytes, createHash } from 'node:crypto';

export const ERP = 'file:///C:/dev/razao-dinamica/erp/';
const { tratar } = await import(ERP + 'worker/index.mjs');
const { criarUtilizador } = await import(ERP + 'worker/auth.mjs');
export { tratar };

const DIR = new URL('./', import.meta.url);
const SEG = new URL('../.segredos/ensaio-qa.json', import.meta.url);

// Contas fictícias. Palavras geradas uma vez e guardadas só em .segredos (fora do repositório e da pasta partilhada).
export const CONTAS = [
  ['sg', 'SG', 'Sara Gestora QA'], ['ad', 'AD', 'André Admin QA'], ['af', 'AF', 'Filipa Administrativa QA'],
  ['af2', 'AF', 'Duarte Administrativo QA'], ['cc', 'CC', 'Carla Contabilista QA'], ['tc', 'TC', 'Tiago Técnico QA'], ['au', 'AU', 'Aurora Auditora QA'],
];
export const email = (k) => k + '@qa.ensaio.test';
export function palavras() {
  if (!existsSync(SEG)) {
    mkdirSync(new URL('./', SEG), { recursive: true });
    const p = Object.fromEntries(CONTAS.map(([k]) => [k, 'Qa' + randomBytes(15).toString('base64url').replace(/[-_]/g, 'x') + '7']));
    writeFileSync(SEG, JSON.stringify(p, null, 2));
  }
  return JSON.parse(readFileSync(SEG, 'utf8'));
}

export function abrirBase() {
  const s = new DatabaseSync(':memory:'); s.exec('PRAGMA foreign_keys = ON');
  const ops = (sql, a) => ({
    first: async () => s.prepare(sql).get(...a) ?? null,
    all: async () => ({ results: s.prepare(sql).all(...a) }),
    run: async () => { const r = s.prepare(sql).run(...a); return { meta: { changes: Number(r.changes) } }; },
  });
  const db = { prepare: (sql) => ({ ...ops(sql, []), bind: (...a) => ({ ...ops(sql, a), _sql: sql, _a: a }) }),
    batch: async (l) => { s.exec('BEGIN'); try { for (const x of l) s.prepare(x._sql).run(...x._a); s.exec('COMMIT'); } catch (e) { s.exec('ROLLBACK'); throw e; } } };
  return { s, db };
}
const migracoes = () => readdirSync(new URL('migrations/', ERP)).filter((f) => f.endsWith('.sql')).sort();
export function migrar(s, { de = '', ate = '9999' }) {
  const feitas = [];
  for (const f of migracoes()) if (f.slice(0, 4) > de && f.slice(0, 4) <= ate) { s.exec(readFileSync(new URL('migrations/' + f, ERP), 'utf8')); feitas.push(f); }
  return feitas;
}
const h = (rows) => createHash('sha256').update(JSON.stringify(rows)).digest('hex').slice(0, 16);
const foto = (s) => Object.fromEntries(['utilizadores', 'clientes', 'contactos', 'notas_rapidas', 'leads', 'lead_notas'].map((t) => {
  const cols = s.prepare(`pragma table_info(${t})`).all().map((c) => c.name).filter((c) => !['categoria', 'atribuido_a', 'atribuido_em', 'dono_origem'].includes(c));
  const rows = s.prepare(`SELECT ${cols.join(',')} FROM ${t} ORDER BY 1`).all();
  return [t, { n: rows.length, hash: h(rows) }];
}));

export const SENTINELA = (k) => `NOTA-PRIVADA-ANTIGA-${k.toUpperCase()}-nao-deve-sair`;

// Constrói tudo. Devolve env, sessões e relatório da migração.
export async function construir({ origem }) {
  const { s, db } = abrirBase(); const pw = palavras();
  const env = { DB: db, PEPPER: 'qa-integracao', CHAVE_COFRE: 'ef'.repeat(32), DOCS: memR2() };
  const rel = { inicio: new Date().toISOString(), migracoesBase: migrar(s, { ate: '0024' }) };
  const ids = {};
  for (const [k, perfil, nome] of CONTAS) ids[k] = await criarUtilizador(db, env.PEPPER, { email: email(k), nome, perfil, palavra: pw[k], deveMudar: false });
  // Igual ao servidor: erros do Worker viram resposta HTTP com o estado respetivo.
  const chamar = async (m, c, b, ck) => {
    try { return await tratar(new Request(origem + c, { method: m, headers: { origin: origem, 'content-type': 'application/json', ...(ck ? { cookie: ck } : {}) }, body: b ? JSON.stringify(b) : undefined }), env); }
    catch (e) { if (!e.status) throw e; return Response.json({ erro: e.message }, { status: e.status }); }
  };
  const entrar = async (k) => (await chamar('POST', '/api/auth/entrar', { email: email(k), palavra: pw[k] })).headers.get('set-cookie')?.split(';')[0];
  const ck = {}; for (const [k] of CONTAS) ck[k] = await entrar(k);
  const api = async (m, c, b, k) => { const r = await chamar(m, c, b, ck[k]); const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { status: r.status, j }; };

  // Dados "antigos" (antes de 0025): clientes pela API real, restantes tabelas como existiam no esquema 0024.
  const cli = [];
  const nomes = [['Alfa Ensaio QA, Lda', 'cc', 'af'], ['Beta Teste QA, Lda', 'cc', 'tc'], ['Gama Fictícia QA, SA', 'sg', 'af2']];
  for (const [i, [name, cc, tc]] of nomes.entries()) {
    const r = await api('POST', '/api/clientes', { cliente: { name, nif: nif(2000 + i * 41), type: 'Coletiva', status: 'Ativo', regime: 'mensal', cc: ids[cc], tc: ids[tc], workers: 0, contab: 'Organizada', firstMonth: '2026-01', tags: [] } }, 'sg');
    if (r.status !== 200) throw new Error('cliente antigo: ' + r.status + ' ' + JSON.stringify(r.j));
    cli.push(r.j.cliente);
  }
  const t0 = Date.now() - 86400000 * 30;
  s.prepare("INSERT INTO contactos (id,cliente,canal,tipo,assunto,nota,estado,pedido,autor,em,ver,atualizado_em) VALUES ('k_antigo1',?,'telefone','contacto','Contacto antigo QA','',  'resolvido',NULL,?,?,1,?)").run(cli[0].id, ids.af, t0, t0);
  s.prepare("INSERT INTO contactos (id,cliente,canal,tipo,assunto,nota,estado,pedido,autor,em,ver,atualizado_em) VALUES ('k_antigo2',?,'email','solicitacao','Solicitação antiga QA','Pedido sintético','aberto',NULL,?,?,1,?)").run(cli[1].id, ids.cc, t0 + 1000, t0 + 1000);
  for (const k of ['af', 'cc', 'tc']) s.prepare('INSERT INTO notas_rapidas (utilizador,texto,ver) VALUES (?,?,3)').run(ids[k], SENTINELA(k));
  const leadAntigo = (id, nome, estado, cliente) => s.prepare(`INSERT INTO leads (id,nome,apelido,email,empresa,ddi,telefone,servico,mensagem,consentimento,origem,dispositivo,estado,cliente,origem_id,ip_hash,criado_por,ver,criado_em,atualizado_em)
    VALUES (?,?,'','${id}@qa.ensaio.test','Empresa ${nome}','+351','','Contabilidade','Mensagem sintética',1,'home',NULL,?,?,NULL,NULL,NULL,1,?,?)`).run(id, nome, estado, cliente, t0, t0);
  leadAntigo('l_antigo_novo', 'Lead Antigo Novo', 'Novo', null);
  leadAntigo('l_antigo_qual', 'Lead Antigo Qualificado', 'Qualificado', null);
  leadAntigo('l_antigo_ganho', 'Lead Antigo Ganho', 'Ganho', cli[2].id);
  s.prepare("INSERT INTO lead_notas (id,lead,corpo,autor,criado_em) VALUES ('n_antiga1','l_antigo_qual','Nota antiga do CRM (sintética)',NULL,?)").run(t0);
  s.prepare("INSERT INTO lead_notas (id,lead,corpo,autor,criado_em) VALUES ('n_antiga2','l_antigo_ganho','Nota antiga do lead convertido (sintética)',NULL,?)").run(t0);

  const antes = foto(s);
  rel.migracoesNovas = migrar(s, { de: '0024' });
  const depois = foto(s);
  rel.migracao = {
    antes, depois, iguais: JSON.stringify(antes) === JSON.stringify(depois),
    contactosCategoria: s.prepare('SELECT categoria, count(*) n FROM contactos GROUP BY categoria').all(),
    leadsNovasColunas: s.prepare('SELECT id, atribuido_a, atribuido_em, dono_origem FROM leads ORDER BY id').all(),
    notasRapidasIntactas: s.prepare('SELECT count(*) n FROM notas_rapidas WHERE texto LIKE ?').get('NOTA-PRIVADA-ANTIGA-%').n,
    lead_registos: s.prepare('SELECT count(*) n FROM lead_registos').get().n,
    crm_permissoes: s.prepare('SELECT count(*) n FROM crm_permissoes').get().n,
    integridade: s.prepare('PRAGMA foreign_key_check').all().length === 0 ? 'ok' : 'falhas',
  };
  return { s, db, env, ids, ck, api, chamar, entrar, cli, rel };
}

// Semente pós-migração para o ensaio visual: responsável, autorização de edição e conversas sintéticas.
export async function semearCrm(b) {
  const { api, ids, s } = b; const out = [];
  const passo = async (nome, ...a) => { const r = await api(...a); out.push([nome, r.status]); return r; };
  await passo('permitir AF', 'POST', '/api/leads', { acao: 'permissao', utilizador: ids.af, permitir: true }, 'sg');
  const v = (id) => s.prepare('SELECT ver FROM leads WHERE id = ?').get(id).ver;
  await passo('atribuir antigo qualificado a AF', 'POST', '/api/leads', { acao: 'atribuir', id: 'l_antigo_qual', versao: v('l_antigo_qual'), utilizador: ids.af }, 'sg');
  await passo('conversa AF', 'POST', '/api/leads', { acao: 'conversa', id: 'l_antigo_qual', corpo: 'Conversa sintética de QA (sem envio).' }, 'af');
  const c = await passo('criar lead AF2', 'POST', '/api/leads', { acao: 'criar', lead: { nome: 'Lead Sem Permissão QA', empresa: 'Delta QA, Lda', email: 'delta@qa.ensaio.test', servico: 'IRS' } }, 'af2');
  out.push(['lead af2', c.j?.lead?.id]);
  if (c.status === 403) { // versão em que criar exige autorização: a administração cria e atribui ao AF2
    const l = (await passo('criar lead para AF2 (SG)', 'POST', '/api/leads', { acao: 'criar', lead: { nome: 'Lead Sem Permissão QA', empresa: 'Delta QA, Lda', email: 'delta@qa.ensaio.test', servico: 'IRS' } }, 'sg')).j.lead;
    await passo('atribuir a AF2 (SG)', 'POST', '/api/leads', { acao: 'atribuir', id: l.id, versao: l.versao, utilizador: ids.af2 }, 'sg');
  }
  await passo('lead para conversão (SG)', 'POST', '/api/leads', { acao: 'criar', lead: { nome: 'Lead Para Converter QA', empresa: 'Épsilon QA, Lda', email: 'epsilon@qa.ensaio.test', servico: 'Contabilidade organizada' } }, 'sg');
  return out;
}

function memR2() { const m = new Map(); return { put: async (k, v) => { m.set(k, v); }, get: async (k) => (m.has(k) ? { body: m.get(k) } : null), delete: async (k) => { m.delete(k); } }; }
export function nif(n) { const b = '5' + String(n).padStart(7, '0'); const s = [...b].reduce((t, d, i) => t + Number(d) * (9 - i), 0); const r = 11 - (s % 11); return b + (r >= 10 ? 0 : r); }
export const guardar = (nome, dados) => { const d = new URL('../evidencias/', DIR); mkdirSync(d, { recursive: true }); writeFileSync(new URL(nome, d), JSON.stringify(dados, null, 2)); return new URL(nome, d); };
