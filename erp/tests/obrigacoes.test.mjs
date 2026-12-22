import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { tratar } from '../worker/index.mjs';
import { criarUtilizador } from '../worker/auth.mjs';
import { prazo, OBRIGACOES } from '../worker/obrigacoes.mjs';

function d1() {
  const s = new DatabaseSync(':memory:'); s.exec('PRAGMA foreign_keys = ON');
  for (const f of readdirSync(new URL('../migrations/', import.meta.url)).sort()) s.exec(readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8'));
  const ops = (sql, a) => ({
    first: async () => s.prepare(sql).get(...a) ?? null,
    all: async () => ({ results: s.prepare(sql).all(...a) }),
    run: async () => { const r = s.prepare(sql).run(...a); return { meta: { changes: Number(r.changes) } }; },
  });
  return { prepare: (sql) => ({ ...ops(sql, []), bind: (...a) => ({ ...ops(sql, a), _sql: sql, _a: a }) }),
    batch: async (l) => { s.exec('BEGIN'); try { for (const x of l) s.prepare(x._sql).run(...x._a); s.exec('COMMIT'); } catch (e) { s.exec('ROLLBACK'); throw e; } } };
}
const origem = 'http://x.test'; const PW = 'Palavra-Segura-123';
const pedido = (m, c, b, ck) => new Request(origem + c, { method: m, headers: { origin: origem, 'content-type': 'application/json', ...(ck ? { cookie: ck } : {}) }, body: b ? JSON.stringify(b) : undefined });
const falha = async (p) => { try { await p; } catch (e) { return e.status; } return 0; };
async function ambiente() {
  const DB = d1(); const env = { DB, PEPPER: 'p' }; const ids = {}; const ck = {};
  for (const [k, perfil] of [['sg', 'SG'], ['cc1', 'CC'], ['cc2', 'CC'], ['tc1', 'TC'], ['tc2', 'TC'], ['af', 'AF']]) ids[k] = await criarUtilizador(DB, 'p', { email: k + '@t.pt', nome: 'Pessoa ' + k, perfil, palavra: PW, deveMudar: false });
  for (const k of Object.keys(ids)) ck[k] = (await tratar(pedido('POST', '/api/auth/entrar', { email: k + '@t.pt', palavra: PW }), env)).headers.get('set-cookie').split(';')[0];
  const mk = async (extra) => (await (await tratar(pedido('POST', '/api/clientes', { cliente: { name: 'Cliente', nif: '501442600', type: 'Coletiva', status: 'Ativo', regime: 'mensal', firstMonth: '2024-01', cc: ids.cc1, tc: ids.tc1, tags: [], ...extra } }, ck.sg), env)).json()).cliente;
  return { env, ids, ck, mk };
}
const per = async (env, ck, y = 2026, m = 10) => (await tratar(pedido('GET', `/api/periodo?y=${y}&m=${m}`, null, ck), env)).json();
const alterar = (env, ck, pedidos) => tratar(pedido('POST', '/api/obrigacoes/alterar', { pedidos }, ck), env);

test('prazos legais: dia fixo e último dia do segundo mês seguinte', () => {
  const o = (id) => OBRIGACOES.find((x) => x.id === id);
  assert.equal(prazo(o('dmr'), 2026, 10), '2026-12-10');
  assert.equal(prazo(o('ivad'), 2026, 9), '2026-12-21'); // dia 20 é domingo
  assert.equal(prazo(o('m30'), 2026, 10), '2027-02-01'); // 31 jan 2027 é domingo
  assert.equal(prazo(o('ivad'), 2026, 11), '2027-02-22'); // 20 fev 2027 é sábado
});

test('geração segue o enquadramento do cliente e é idempotente', async () => {
  const { env, ck, mk } = await ambiente();
  const c = await mk({ workers: 3, contab: 'Organizada', intracom: true });
  const r = await per(env, ck.sg);
  const ob = Object.keys(r.linhas.find((l) => l.c === c.id).celulas).sort();
  assert.deepEqual(ob, ['dmr', 'efat', 'ivad', 'ivap', 'recap', 'ret', 'ssdr', 'ssp']);
  const n = async () => (await env.DB.prepare('SELECT COUNT(*) AS n FROM obrigacoes').first()).n;
  const antes = await n(); await per(env, ck.sg); assert.equal(await n(), antes);
  const cel = r.linhas[0].celulas; assert.equal(cel.dmr.due, '2026-12-10'); assert.equal(cel.dmr.st, 'pe');
});

test('trimestral só tem IVA nos meses de fecho do trimestre e suspensos não geram nada', async () => {
  const { env, ck, mk } = await ambiente();
  const t = await mk({ regime: 'trimestral' }); await mk({ name: 'Susp', nif: '502000007', status: 'Suspenso' });
  assert.ok(!('ivad' in (await per(env, ck.sg, 2026, 10)).linhas[0].celulas));
  assert.ok('ivad' in (await per(env, ck.sg, 2026, 11)).linhas[0].celulas);
  assert.equal((await per(env, ck.sg, 2026, 11)).linhas.length, 1); assert.equal(t.regime, 'trimestral');
});

test('o mapa respeita a carteira de cada perfil', async () => {
  const { env, ids, ck, mk } = await ambiente();
  await mk(); await mk({ name: 'B', nif: '502000007', cc: ids.cc2, tc: ids.tc2 });
  const q = async (k) => (await per(env, ck[k])).linhas.length;
  assert.deepEqual([await q('sg'), await q('cc1'), await q('tc2'), await q('af')], [2, 1, 1, 2]);
});

test('transições válidas, motivo obrigatório e permissões por perfil', async () => {
  const { env, ck, mk } = await ambiente();
  const c = await mk(); const p = (st, ver, extra = {}) => ({ y: 2026, m: 10, c: c.id, o: 'efat', st, ver, ...extra });
  assert.equal(await falha(alterar(env, ck.tc1, [p('su', 0)])), 403);
  assert.equal(await falha(alterar(env, ck.af, [p('na', 0)])), 422); // AF pode operar qualquer carteira; falta só o motivo
  assert.equal(await falha(alterar(env, ck.tc1, [p('rv', 0)])), 422);
  for (const antigo of ['bl', 'ad']) assert.equal(await falha(alterar(env, ck.tc1, [p(antigo, 0, { motivo: 'x' })])), 422, 'impedimento já não é etapa');
  let r = await (await alterar(env, ck.tc1, [p('ex', 0)])).json(); assert.equal(r.eventos[0].ver, 1);
  r = await (await alterar(env, ck.tc1, [p('rv', 1)])).json(); assert.equal(r.eventos[0].from, 'ex');
  assert.equal(await falha(alterar(env, ck.tc1, [p('ex', 2)])), 422, 'recuar pede motivo');
});

test('submeter exige comprovativo; conflito de versão não grava nada', async () => {
  const { env, ck, mk } = await ambiente();
  const c = await mk(); const base = { y: 2026, m: 10, c: c.id, o: 'efat' };
  for (const [st, ver, extra] of [['ex', 0], ['rv', 1], ['ps', 2]]) await alterar(env, ck.cc1, [{ ...base, st, ver, ...(extra || {}) }]);
  assert.equal(await falha(alterar(env, ck.cc1, [{ ...base, st: 'su', ver: 3 }])), 422);
  assert.equal((await alterar(env, ck.cc1, [{ ...base, st: 'su', ver: 3, evid: 'comprovativo_efat.pdf' }])).status, 200);
  // versão antiga: o lote todo é recusado e a obrigação mantém-se
  assert.equal(await falha(alterar(env, ck.cc1, [{ ...base, st: 'ok', ver: 3 }])), 409);
  const cel = (await per(env, ck.sg)).linhas[0].celulas.efat; assert.equal(cel.st, 'su'); assert.equal(cel.ver, 4);
});

test('lote é atómico: um pedido inválido desfaz todos', async () => {
  const { env, ck, mk } = await ambiente();
  const c = await mk({ workers: 1 }); const b = { y: 2026, m: 10, c: c.id };
  assert.equal(await falha(alterar(env, ck.cc1, [{ ...b, o: 'efat', st: 'ex', ver: 0 }, { ...b, o: 'dmr', st: 'su', ver: 0 }])), 422);
  assert.equal((await per(env, ck.sg)).linhas[0].celulas.efat.st, 'pe');
});

test('guarda de concorrência: evento com versão desatualizada desfaz o lote', async () => {
  const { env, ck, mk } = await ambiente();
  const c = await mk(); const o = { y: 2026, m: 10, c: c.id, o: 'efat' };
  await per(env, ck.sg);
  // Simula corrida: outro pedido avança a versão entre a leitura e a escrita.
  const orig = env.DB.batch; let uma = false;
  env.DB.batch = async (l) => { if (!uma && l.some((x) => x._sql.includes('obrigacoes_eventos'))) { uma = true; await env.DB.prepare('UPDATE obrigacoes SET ver = 5').run(); } return orig(l); };
  assert.equal(await falha(alterar(env, ck.cc1, [{ ...o, st: 'ex', ver: 0 }])), 409);
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM obrigacoes_eventos').first(); assert.equal(n, 0);
});

test('anular só a última alteração do próprio utilizador e comentários ficam no histórico', async () => {
  const { env, ck, mk } = await ambiente();
  const c = await mk(); const o = { y: 2026, m: 10, c: c.id, o: 'efat' };
  await alterar(env, ck.tc1, [{ ...o, st: 'ex', ver: 0 }]);
  assert.equal(await falha(alterar(env, ck.cc1, [{ ...o, st: 'pe', ver: 1, anular: true }])), 409);
  assert.equal((await alterar(env, ck.tc1, [{ ...o, st: 'pe', ver: 1, anular: true }])).status, 200);
  await alterar(env, ck.tc1, [{ ...o, st: 'pe', ver: 2, comentario: 'Aguardo dados' }]);
  const r = await per(env, ck.sg); assert.deepEqual(r.eventos.map((e) => e.tipo), ['estado', 'anulacao', 'comentario']);
  assert.equal(r.linhas[0].celulas.efat.st, 'pe');
});
