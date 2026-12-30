// RD-INTEGRITY-003 (Ronda 4): resíduos F1 (cargos padrão), F2 (geracao_falhas), R1 (rotina diária), R2 (reconciliação 0029)
// e a regra de ordem dos lotes (auditoria condicional nunca como primeira instrução).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { ambiente, ambienteConfirmado, origem } from './_helpers.mjs';
import worker, { tratar } from '../worker/index.mjs';
import { mesAtual, refDe } from '../worker/geracao.mjs';
import { reconciliarPendentes, presasDoArmazenamento, MAX_TENTATIVAS } from '../worker/documentos.mjs';
import { armazenamento } from '../worker/armazenamento.mjs';

// Faz falhar as instruções SQL que correspondam (dentro ou fora de um lote).
function falhar(db, re) {
  const quebrar = (s) => ({ ...s, run: async () => { throw Error('indisponivel'); }, first: async () => { throw Error('indisponivel'); }, all: async () => { throw Error('indisponivel'); }, _sql: 'INSERT INTO tabela_indisponivel VALUES (?)', _a: [1] });
  return { ...db, prepare: (sql) => { const s = db.prepare(sql); return re.test(sql) ? { ...quebrar(s), bind: (...a) => quebrar(s.bind(...a)) } : s; } };
}
async function foto(db) {
  const nomes = (await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all()).results.map((r) => r.name).filter((n) => !/sess/i.test(n));
  const out = {}; for (const n of nomes) out[n] = JSON.stringify((await db.prepare(`SELECT * FROM ${n}`).all()).results); return out;
}
const um = (db, sql, ...a) => db.prepare(sql).bind(...a).first();
const enviar0 = (env, ck, path, body) => tratar(new Request(origem + path, { method: 'POST', headers: { origin: origem, cookie: ck, 'content-type': 'application/json' }, body: JSON.stringify(body) }), env);

// Devolve sempre uma Response (erros HTTP e erros internos viram status; os internos guardam a mensagem).
const enviar = async (env, ck, path, body) => { try { return await enviar0(env, ck, path, body); } catch (e) { if (e.status) return { status: e.status, interno: false }; throw e; } };

// ---- F1: cargos padrão semeados no lote da conta ----
for (const cargo of ['proprietario']) {
  test('RD-INT3 F1 • criar conta com o cargo padrão ' + cargo + ': se a auditoria falha, nenhum cargo padrão fica gravado', async () => {
    const amb = await ambienteConfirmado(); const db = amb.env.DB;
    await db.prepare("DELETE FROM cargos WHERE id IN ('contabilista','tecnico','auditor','proprietario')").run();
    const antes = await foto(db);
    const corpo = { email: 'novo@t.pt', nome: 'Novo Utilizador', cargo, palavra: 'Palavra-Segura-123' };
    await assert.rejects(enviar({ ...amb.env, DB: falhar(db, /^\s*INSERT INTO auditoria\b/i) }, amb.ck.sg, '/api/utilizadores', corpo), /indisponivel/);
    assert.deepEqual(await foto(db), antes, 'a semente dos cargos ficou gravada sem conta nem rasto');
    const r = await enviar(amb.env, amb.ck.sg, '/api/utilizadores', corpo);
    assert.equal(r.status, 201);
    assert.equal((await um(db, 'SELECT COUNT(*) n FROM cargos WHERE id = ?', cargo)).n, 1);
    assert.equal((await um(db, "SELECT COUNT(*) n FROM auditoria WHERE acao = 'utilizador.criado'")).n, 1);
  });
}
test('RD-INT3 F1 • criar conta falhada por e-mail repetido não semeia cargos', async () => {
  const amb = await ambienteConfirmado(); const db = amb.env.DB;
  await db.prepare("DELETE FROM cargos WHERE id IN ('contabilista','tecnico','auditor','proprietario')").run();
  const antes = await foto(db);
  const r = await enviar(amb.env, amb.ck.sg, '/api/utilizadores', { email: 'cc1@t.pt', nome: 'Repetido', cargo: 'proprietario', palavra: 'Palavra-Segura-123' });
  assert.equal(r.status, 409); assert.deepEqual(await foto(db), antes);
});
test('RD-INT3 F1 • cargo inexistente ou antigo continua a ser recusado (422) sem semear nada', async () => {
  const amb = await ambienteConfirmado(); const db = amb.env.DB;
  await db.prepare("DELETE FROM cargos WHERE id IN ('contabilista','tecnico','auditor','proprietario')").run();
  const antes = await foto(db);
  for (const cargo of ['nao-existe', 'legado-cc']) {
    const r = await enviar(amb.env, amb.ck.sg, '/api/utilizadores', { email: 'x' + cargo.length + '@t.pt', nome: 'Teste', cargo, palavra: 'Palavra-Segura-123' });
    assert.equal(r.status, 422, cargo);
  }
  assert.deepEqual(await foto(db), antes);
});

// ---- F2: geracao_falhas no lote auditado ----
test('RD-INT3 F2 • abrir o mês: se limpar geracao_falhas falha, nada fica gravado (obrigações e rasto recuam juntos)', async () => {
  const amb = await ambienteConfirmado(); const db = amb.env.DB; const c = await amb.mk(); const r = refDe(mesAtual() + 5);
  const corpo = { acao: 'mes', y: Number(r.slice(0, 4)), m: Number(r.slice(5)) - 1 };
  await db.prepare('INSERT INTO geracao_falhas (cliente,em,causa) VALUES (?,?,?)').bind(c.id, 1, 'antiga').run();
  const n0 = (await um(db, 'SELECT COUNT(*) n FROM obrigacoes')).n, a0 = (await um(db, 'SELECT COUNT(*) n FROM auditoria')).n;
  // O lote (obrigações + rasto + limpeza) recua por inteiro; a geração degrada para "falhou, repetir" sem gravar nada.
  const res = await enviar({ ...amb.env, DB: falhar(db, /^\s*DELETE FROM geracao_falhas\b/i) }, amb.ck.sg, '/api/geracao', corpo);
  assert.equal(res.status, 200); assert.equal((await res.json()).criadas, 0);
  assert.equal((await um(db, 'SELECT COUNT(*) n FROM obrigacoes')).n, n0, 'as obrigações ficaram gravadas com o registo de falhas por limpar');
  // Só o rasto da tentativa sem criação (total 0), nunca um total de obrigações que não ficaram gravadas.
  assert.deepEqual((await db.prepare("SELECT detalhe FROM auditoria WHERE acao = 'obrigacoes.geradas'").all()).results.map((x) => JSON.parse(x.detalhe).total), [0]);
  assert.ok((await um(db, 'SELECT COUNT(*) n FROM auditoria')).n - a0 <= 1);
  assert.equal((await um(db, 'SELECT COUNT(*) n FROM geracao_falhas WHERE cliente = ?', c.id)).n, 1, 'continua marcado para repetir');
  const ok = await enviar(amb.env, amb.ck.sg, '/api/geracao', corpo); assert.equal(ok.status, 200);
  assert.equal((await um(db, 'SELECT COUNT(*) n FROM geracao_falhas WHERE cliente = ?', c.id)).n, 0);
  assert.ok((await um(db, "SELECT COUNT(*) n FROM auditoria WHERE acao = 'obrigacoes.geradas' AND CAST(json_extract(detalhe,'$.total') AS INT) > 0")).n === 1);
});
test('RD-INT3 F2 • repetir a geração: limpar geracao_falhas faz parte do lote auditado', async () => {
  const amb = await ambienteConfirmado(); const db = amb.env.DB; const c = await amb.mk();
  await db.prepare('INSERT INTO geracao_falhas (cliente,em,causa) VALUES (?,?,?)').bind(c.id, 1, 'antiga').run();
  const n0 = (await um(db, 'SELECT COUNT(*) n FROM obrigacoes')).n, a0 = (await um(db, 'SELECT COUNT(*) n FROM auditoria')).n;
  await assert.rejects(enviar({ ...amb.env, DB: falhar(db, /^\s*DELETE FROM geracao_falhas\b/i) }, amb.ck.sg, '/api/geracao', { acao: 'repetir' }), /tabela_indisponivel/);
  assert.equal((await um(db, 'SELECT COUNT(*) n FROM obrigacoes')).n, n0, 'obrigações gravadas sem a limpeza das falhas');
  assert.equal((await um(db, 'SELECT COUNT(*) n FROM auditoria')).n, a0);
});

// ---- R1: a falha da geração diária não impede a reconciliação ----
test('RD-INT3 R1 • rotina diária falha, mas a reconciliação do armazenamento corre na mesma (e o erro é relançado)', async () => {
  const amb = await ambienteConfirmado(); const m = new Map([['x/2026/d_old.pdf', 1]]);
  amb.env.DOCS = { delete: async (k) => { m.delete(k); }, get: async () => null, put: async () => {} };
  await amb.env.DB.prepare('INSERT INTO armazenamento_pendente (chave, criado_em) VALUES (?,?)').bind('x/2026/d_old.pdf', Date.now() - 3600e3).run();
  const env = { ...amb.env, DB: falhar(amb.env.DB, /FROM clientes WHERE estado <> 'Suspenso'/) };
  const log = console.error; console.error = () => {};
  try { await assert.rejects(worker.scheduled({}, env), /indisponivel/); } finally { console.error = log; }
  assert.equal(m.size, 0, 'o objeto pendente não foi reconciliado');
  assert.equal((await um(amb.env.DB, 'SELECT COUNT(*) n FROM armazenamento_pendente')).n, 0);
});

// ---- R2: reconciliação 0029 ----
const R2 = () => { const m = new Map(); return { m, falha: new Set(), erro: null, put: async (k, v) => { m.set(k, v); }, get: async () => null,
  delete: async function (k) { if (this.falha.has(k)) throw (this.erro || Error('r2 indisponível')); m.delete(k); } }; };
const pend = async (db, chave, criado) => db.prepare('INSERT INTO armazenamento_pendente (chave, criado_em) VALUES (?,?)').bind(chave, criado).run();
const chaves = async (db) => (await db.prepare('SELECT chave FROM armazenamento_pendente ORDER BY chave').all()).results.map((r) => r.chave);

test('RD-INT3 R2 • as pendentes mais antigas são tratadas primeiro (ordem determinista)', async () => {
  const amb = await ambienteConfirmado(); const db = amb.env.DB; amb.env.DOCS = R2(); const t = Date.now() - 86400e3;
  await pend(db, 'c', t + 3000); await pend(db, 'a', t + 2000); await pend(db, 'b', t + 1000); await pend(db, 'd', t + 1000);
  for (const k of 'abcd') amb.env.DOCS.m.set(k, 1);
  await reconciliarPendentes(db, amb.env, { limite: 2 });
  assert.deepEqual(await chaves(db), ['a', 'c'], 'devia apagar b e d (mais antigas, desempate por chave)');
});
test('RD-INT3 R2 • objeto já inexistente (404) conta como removido e a pendência sai', async () => {
  const amb = await ambienteConfirmado(); const db = amb.env.DB; amb.env.DOCS = R2(); await pend(db, 'k1', 1); await pend(db, 'k2', 1);
  amb.env.DOCS.falha.add('k1'); amb.env.DOCS.erro = Object.assign(Error('Not found'), { status: 404 }); amb.env.DOCS.falha.add('k2');
  const r = await reconciliarPendentes(db, amb.env);
  assert.deepEqual(await chaves(db), []); assert.equal(r.mantidos, 0);
});
test('RD-INT3 R2 • Supabase: apagar um objeto inexistente (404 ou 400 com statusCode 404) não é erro', async () => {
  const f0 = globalThis.fetch;
  try {
    for (const resp of [() => new Response(null, { status: 404 }), () => new Response(JSON.stringify({ statusCode: '404' }), { status: 400 })]) {
      globalThis.fetch = async () => resp();
      const arm = armazenamento({ ARMAZENAMENTO: 'supabase', SUPABASE_URL: 'https://abc.supabase.co', SUPABASE_STORAGE_KEY: 'k', SUPABASE_BUCKET: 'b' });
      await arm.delete('c/2026/d_x.pdf');
    }
    globalThis.fetch = async () => new Response(null, { status: 403 }); const log = console.error; console.error = () => {};
    try { await assert.rejects(armazenamento({ ARMAZENAMENTO: 'supabase', SUPABASE_URL: 'https://abc.supabase.co', SUPABASE_STORAGE_KEY: 'k', SUPABASE_BUCKET: 'b' }).delete('x'), /indisponível/); } finally { console.error = log; }
  } finally { globalThis.fetch = f0; }
});
test('RD-INT3 R2 • uma presa (falha sempre) fica visível e não impede as mais novas de serem tratadas', async () => {
  const amb = await ambienteConfirmado(); const db = amb.env.DB; amb.env.DOCS = R2(); const t = Date.now() - 86400e3;
  await pend(db, 'presa', t); amb.env.DOCS.falha.add('presa'); amb.env.DOCS.m.set('presa', 1);
  const log = console.error; const avisos = []; console.error = (...a) => avisos.push(a.join(' '));
  try {
    for (let i = 0; i < MAX_TENTATIVAS; i++) await reconciliarPendentes(db, amb.env, { limite: 1 });
    assert.equal((await presasDoArmazenamento(db)).length, 1);
    await pend(db, 'nova', t + 1000); amb.env.DOCS.m.set('nova', 1);
    await reconciliarPendentes(db, amb.env, { limite: 1 });
  } finally { console.error = log; }
  assert.deepEqual(await chaves(db), ['presa'], 'a presa antiga bloqueou a nova');
  assert.ok(avisos.some((a) => /pendente/.test(a)), 'a presa devia ficar visível nos registos');
  const [p] = await presasDoArmazenamento(db); assert.equal(p.chave, 'presa'); assert.ok(p.tentativas >= MAX_TENTATIVAS); assert.match(p.ultimo_erro, /r2 indisponível/);
  // Continua a ser tentada: quando o armazenamento volta, sai.
  amb.env.DOCS.falha.clear(); await reconciliarPendentes(db, amb.env, { limite: 1 });
  assert.deepEqual(await chaves(db), []);
});

// ---- Ordem dos lotes: changes() transita entre instruções e até entre lotes, por isso a auditoria condicional nunca vem primeiro ----
test('RD-INT3 • registoAuditoriaSeAlterou nunca é a primeira instrução de um lote (varrimento do código do Worker)', () => {
  const dir = new URL('../worker/', import.meta.url); let achados = 0; const maus = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.mjs'))) {
    const t = readFileSync(new URL(f, dir), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    for (const m of t.matchAll(/registoAuditoriaSeAlterou\b/g)) {
      const depois = t.slice(m.index + m[0].length).trimStart(); if (!depois.startsWith('(')) continue; // importação
      const antes = t.slice(0, m.index).trimEnd();
      if (/export function\s*$/.test(antes)) continue; // definição
      achados++;
      // Instrução anterior: o caractere antes tem de ser "," (ou "?" / ":" do ternário do cofre dentro de parêntesis, que já segue a escrita).
      const c = antes.slice(-1);
      if (c === '[') maus.push(f + ': ' + t.slice(Math.max(0, m.index - 60), m.index).replace(/\s+/g, ' '));
    }
  }
  assert.ok(achados >= 15, 'o varrimento devia encontrar as chamadas existentes (' + achados + ')');
  assert.deepEqual(maus, [], 'auditoria condicional como primeira instrução do lote');
});
test('RD-INT3 • a regra de ordem é verificável: um lote com a auditoria condicional primeiro apanharia o changes() de antes', async () => {
  // Demonstração do risco: sem escrita nenhuma no lote, a auditoria condicional só falha se o changes() anterior for 0.
  const { d1 } = await import('./_helpers.mjs'); const db = d1();
  await db.prepare("INSERT INTO auditoria (em, utilizador, acao) VALUES (1, 'x', 'a')").run();
  const cond = db.prepare('INSERT INTO auditoria (em, utilizador, acao, entidade, entidade_id, detalhe) SELECT ?,?,CASE WHEN changes() > 0 THEN ? END,?,?,?').bind(2, 'x', 'b', null, null, null);
  await db.batch([cond]); // passa sem ter havido escrita neste lote: por isso é proibido como primeira instrução
  assert.equal((await um(db, "SELECT COUNT(*) n FROM auditoria WHERE acao = 'b'")).n, 1);
});

test('J03: erro genérico de auditoria preserva também o estado das novas tentativas', async () => {
  const amb = await ambienteConfirmado();
  const db = amb.env.DB;
  const c = await amb.mk();
  await db.prepare('INSERT INTO geracao_falhas (cliente,em,causa) VALUES (?,?,?)').bind(c.id, 1, 'antiga').run();
  const antes = await foto(db);
  const ref = refDe(mesAtual() + 5);
  const corpo = { acao: 'mes', y: Number(ref.slice(0, 4)), m: Number(ref.slice(5)) - 1 };
  await assert.rejects(enviar({ ...amb.env, DB: falhar(db, /^\s*INSERT INTO auditoria\b/i) }, amb.ck.sg, '/api/geracao', corpo), /indisponivel/);
  assert.deepEqual(await foto(db), antes);
});
