import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { tratar } from '../worker/index.mjs';
import { criarUtilizador } from '../worker/auth.mjs';

// Adaptador mínimo com a forma da API D1.
function d1() {
  const s = new DatabaseSync(':memory:');
  s.exec(readFileSync(new URL('../migrations/0001_base.sql', import.meta.url), 'utf8'));
  s.exec(readFileSync(new URL('../migrations/0015_seguranca.sql', import.meta.url), 'utf8')); // sessões (C1)
  s.exec(readFileSync(new URL('../migrations/0017_cargos.sql', import.meta.url), 'utf8')); // cargos
  s.exec(readFileSync(new URL('../migrations/0036_recuperacao_palavra.sql', import.meta.url), 'utf8')); // ligações de recuperação (invalidadas ao mudar a palavra-passe)
  const ops = (sql, a) => ({
    first: async () => s.prepare(sql).get(...a) ?? null,
    all: async () => ({ results: s.prepare(sql).all(...a) }),
    run: async () => s.prepare(sql).run(...a),
    _sql: sql, _a: a,
  });
  // Como a D1: o lote é transacional (tudo ou nada).
  const batch = async (l) => { s.exec('BEGIN'); try { for (const x of l) s.prepare(x._sql).run(...x._a); s.exec('COMMIT'); } catch (e) { s.exec('ROLLBACK'); throw e; } };
  return { prepare: (sql) => ({ ...ops(sql, []), bind: (...a) => ops(sql, a) }), batch };
}
const PEPPER = 'pepper-de-teste';
const origem = 'http://x.test';
const pedido = (metodo, caminho, corpo, cookie) => new Request(origem + caminho, {
  method: metodo, headers: { origin: origem, 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
  body: corpo ? JSON.stringify(corpo) : undefined,
});
async function ambiente() {
  const DB = d1(); const env = { DB, PEPPER };
  await criarUtilizador(DB, PEPPER, { email: 'sg@teste.pt', nome: 'Sócia', perfil: 'SG', palavra: 'Palavra-Segura-123', deveMudar: false });
  await criarUtilizador(DB, PEPPER, { email: 'tc@teste.pt', nome: 'Técnico', perfil: 'TC', palavra: 'Palavra-Segura-456', deveMudar: false });
  await criarUtilizador(DB, PEPPER, { email: 'novo@teste.pt', nome: 'Novo', perfil: 'TC', palavra: 'Temporaria-789xx', deveMudar: true });
  return env;
}
const entrar = async (env, email, palavra) => {
  const r = await tratar(pedido('POST', '/api/auth/entrar', { email, palavra }), env);
  return { r, cookie: r.headers.get('set-cookie')?.split(';')[0] };
};
const falha = async (p) => { try { await p; } catch (e) { return e.status; } return 0; };

test('login válido devolve cookie HttpOnly e sessão', async () => {
  const env = await ambiente(); const { r, cookie } = await entrar(env, 'SG@teste.pt', 'Palavra-Segura-123');
  assert.equal(r.status, 200); assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  const eu = await (await tratar(pedido('GET', '/api/auth/eu', null, cookie), env)).json();
  assert.equal(eu.utilizador.perfil, 'SG'); assert.equal(eu.utilizador.hash, undefined);
});

test('palavra errada e e-mail inexistente dão a mesma resposta', async () => {
  const env = await ambiente();
  assert.equal(await falha(entrar(env, 'sg@teste.pt', 'errada-errada-1')), 401);
  assert.equal(await falha(entrar(env, 'ninguem@teste.pt', 'errada-errada-1')), 401);
});

test('bloqueia a conta após 5 falhas, mesmo com a palavra certa', async () => {
  const env = await ambiente();
  for (let i = 0; i < 5; i++) await falha(entrar(env, 'tc@teste.pt', 'errada-errada-1'));
  // A4: conta bloqueada responde igual a conta inexistente (401), sem revelar que existe.
  assert.equal(await falha(entrar(env, 'tc@teste.pt', 'Palavra-Segura-456')), 401);
});

test('sem sessão ou de outra origem é recusado', async () => {
  const env = await ambiente();
  assert.equal(await falha(tratar(pedido('GET', '/api/arranque'), env)), 401);
  const alheio = new Request(origem + '/api/auth/entrar', { method: 'POST', headers: { origin: 'http://mau.test', 'content-type': 'application/json' }, body: '{}' });
  assert.equal(await falha(tratar(alheio, env)), 403);
});

test('gestão de utilizadores exige sessão válida para leitura e gravação', async () => {
    for(const m of ['GET','POST']) assert.equal(await falha(tratar(pedido(m,'/api/utilizadores'),{})),401);
});

test('palavra temporária obriga a alterar antes de usar a API', async () => {
  const env = await ambiente(); const { cookie } = await entrar(env, 'novo@teste.pt', 'Temporaria-789xx');
  assert.equal(await falha(tratar(pedido('GET', '/api/arranque', null, cookie), env)), 403);
  assert.equal(await falha(tratar(pedido('POST', '/api/auth/palavra', { atual: 'Temporaria-789xx', nova: 'curta' }, cookie), env)), 400);
  assert.equal((await tratar(pedido('POST', '/api/auth/palavra', { atual: 'Temporaria-789xx', nova: 'Nova-Palavra-2026' }, cookie), env)).status, 200);
  assert.equal((await entrar(env, 'novo@teste.pt', 'Nova-Palavra-2026')).r.status, 200);
});

test('terminar sessão invalida o cookie e fica auditado', async () => {
  const env = await ambiente(); const { cookie } = await entrar(env, 'sg@teste.pt', 'Palavra-Segura-123');
  await tratar(pedido('POST', '/api/auth/sair', null, cookie), env);
  assert.equal(await falha(tratar(pedido('GET', '/api/auth/eu', null, cookie), env)), 401);
  const { results } = await env.DB.prepare('SELECT acao FROM auditoria').all();
  assert.ok(results.some((x) => x.acao === 'logout') && results.some((x) => x.acao === 'login.ok'));
});

test('a CSP autoriza o script de tema de index.html pelo hash e nenhum outro em linha', async () => {
  const { createHash } = await import('node:crypto');
  const html = readFileSync(new URL('../backoffice/index.html', import.meta.url), 'utf8');
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.equal(inline.length, 1);
  const { default: w } = await import('../worker/index.mjs');
  const r = await w.fetch(new Request(origem + '/api/auth/eu'), { DB: d1(), PEPPER });
  assert.ok(r.headers.get('content-security-policy').includes("'sha256-" + createHash('sha256').update(inline[0]).digest('base64') + "'"));
});

test('prazo da sessão não renova o uso, respeita inatividade, limite absoluto e desativação', async () => {
  const env = await ambiente();
  const { cookie } = await entrar(env, 'sg@teste.pt', 'Palavra-Segura-123');
  const prazo = () => tratar(pedido('GET','/api/auth/prazo',null,cookie),env);
  const antes = Date.now() - 29 * 60000;
  await env.DB.prepare('UPDATE sessoes SET ultimo_uso=?').bind(antes).run();
  const dados = await (await prazo()).json();
  assert.ok(dados.restante > 0 && dados.restante <= 60000);
  assert.deepEqual(Object.keys(dados).sort(), ['id','restante']);
  assert.equal((await env.DB.prepare('SELECT ultimo_uso FROM sessoes').first()).ultimo_uso, antes);
  await env.DB.prepare('UPDATE sessoes SET ultimo_uso=?').bind(antes-61000).run();
  assert.equal(await falha(prazo()),401);
  await env.DB.prepare('UPDATE sessoes SET ultimo_uso=?,expira_em=?').bind(Date.now(),Date.now()+15000).run();
  assert.ok((await (await prazo()).json()).restante<=15000);
  await env.DB.prepare('UPDATE utilizadores SET ativo=0').run();
  assert.equal(await falha(prazo()),401);
});
