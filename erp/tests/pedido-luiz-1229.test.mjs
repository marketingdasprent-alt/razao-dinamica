// Pedido de 29/12 (relatório do João, parte 1): A1 reautenticação, A2 leads por permissão, B1 avença só no Administrador, M2 horas por dia.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, pedido, confirmar } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';
import { cronometrar, partirPorDia } from '../worker/horas.mjs';
import { acessoDe, TODAS, SO_ADMIN, INICIAIS } from '../worker/permissoes.mjs';

const st = async (p) => { try { return (await p).status; } catch (e) { return e.status; } };
const post = (env, ck, c, b) => tratar(pedido('POST', c, b, ck), env);

test('A1: criar conta, repor palavra-passe e mudar cargo exigem confirmar a palavra-passe', async () => {
  const { env, ck, ids } = await ambiente();
  const nova = { email: 'novo@t.pt', nome: 'Novo', cargo: 'administrativo', palavra: 'Palavra-Segura-123' };
  assert.equal(await st(post(env, ck.sg, '/api/utilizadores', nova)), 403);
  assert.equal(await st(post(env, ck.sg, '/api/utilizadores/repor', { id: ids.cc1 })), 403);
  assert.equal(await st(post(env, ck.sg, '/api/utilizadores/cargo', { id: ids.cc1, cargo: 'administrador' })), 403);
  assert.equal(await st(post(env, ck.sg, '/api/utilizadores/editar', { id: ids.cc1, palavra: 'Outra-Palavra-456' })), 403);
  const falhou = await post(env, ck.sg, '/api/utilizadores/repor', { id: ids.cc1 }).catch((e) => e);
  assert.equal(falhou.extra?.reautenticar, true);
  await confirmar(env, ck.sg);
  assert.equal(await st(post(env, ck.sg, '/api/utilizadores', nova)), 201);
  assert.equal(await st(post(env, ck.sg, '/api/utilizadores/repor', { id: ids.cc1 })), 200);
  assert.equal(await st(post(env, ck.sg, '/api/utilizadores/cargo', { id: ids.cc2, cargo: 'administrativo' })), 200);
  // Só o nome não pede confirmação extra a quem ainda está dentro da janela, e quem não é Administrador continua sem acesso.
  assert.equal(await st(post(env, ck.af, '/api/utilizadores/repor', { id: ids.cc1 })), 403);
});

test('A2: leads exigem a permissão leads.gerir; o Administrativo deixa de a ter por defeito', async () => {
  const { env, ck } = await ambiente();
  assert.ok(!INICIAIS.administrativo.permissoes.includes('leads.gerir'));
  const af = await (await tratar(pedido('GET', '/api/arranque', null, ck.af), env)).json();
  assert.deepEqual(af.leads || [], []);
  assert.equal(af.crm?.criar, false);
  assert.equal(await st(post(env, ck.af, '/api/leads', { acao: 'criar', lead: { nome: 'X', email: 'x@y.pt', consentimento: true } })), 403);
  assert.ok(acessoDe({ id: 'x', nome: 'X', sistema: 1, permissoes: '[]' }).permissoes.has('leads.gerir'));
  // Um cargo pode recebê-la explicitamente.
  const c = acessoDe({ id: 'x', nome: 'X', sistema: 0, ambito: 'todos', permissoes: JSON.stringify(['leads.gerir']) });
  assert.ok(c.permissoes.has('leads.gerir'));
});

test('B1: a avença só é enviada (e guardada) pelo Administrador', async () => {
  const { env, ck, mk, ids } = await ambiente();
  assert.ok(SO_ADMIN.includes('clientes.avenca'));
  assert.ok(!INICIAIS.administrativo.permissoes.includes('clientes.avenca'));
  await mk({ fee: 150 });
  const sg = await (await tratar(pedido('GET', '/api/arranque', null, ck.sg), env)).json();
  const af = await (await tratar(pedido('GET', '/api/arranque', null, ck.af), env)).json();
  assert.equal(sg.clientes[0].fee, 150);
  assert.equal(af.clientes[0].fee, undefined);
  // Quem não tem a permissão não altera o valor ao gravar.
  const antes = af.clientes[0];
  await post(env, ck.af, '/api/clientes', { cliente: { ...antes, fee: 999 } }).catch(() => null);
  const sg2 = await (await tratar(pedido('GET', '/api/arranque', null, ck.sg), env)).json();
  assert.equal(sg2.clientes[0].fee, 150);
  void ids;
});

test('M2: partirPorDia separa pela meia-noite de Lisboa (inverno e verão)', () => {
  const inv = partirPorDia(Date.UTC(2026, 11, 28, 23, 30), Date.UTC(2026, 11, 29, 1, 0));
  assert.deepEqual(inv, { '2026-12-28': 1800, '2026-12-29': 3600 });
  // Verão: 23:30 em Lisboa = 22:30 UTC.
  const ver = partirPorDia(Date.UTC(2026, 6, 14, 22, 30), Date.UTC(2026, 6, 15, 0, 30));
  assert.deepEqual(ver, { '2026-07-14': 1800, '2026-07-15': 5400 });
  assert.deepEqual(partirPorDia(Date.UTC(2026, 5, 1, 9), Date.UTC(2026, 5, 1, 10)), { '2026-06-01': 3600 });
});

test('M2: cronómetro que passa a meia-noite grava uma linha por dia, com pausa pelo meio', async () => {
  const { env, ids } = await ambiente();
  const sessao = { id: ids.cc1, permissoes: new Set(['horas.registar']) };
  const t0 = Date.UTC(2026, 11, 28, 23, 0); // 23:00 em Lisboa
  await cronometrar(env.DB, sessao, { acao: 'iniciar', activity: 'Outra' }, t0);
  let c = await cronometrar(env.DB, sessao, { acao: 'pausar' }, t0 + 30 * 60000); // 23:30
  assert.equal(c.cronometro.seconds, 1800);
  await cronometrar(env.DB, sessao, { acao: 'retomar' }, t0 + 45 * 60000); // retoma 23:45
  const r = await cronometrar(env.DB, sessao, { acao: 'finalizar', note: 'x' }, t0 + 135 * 60000); // 01:15
  const linhas = (await env.DB.prepare("SELECT dia, segundos FROM horas WHERE utilizador = ? ORDER BY dia").bind(ids.cc1).all()).results;
  // 23:00-23:30 (1800) + 23:45-24:00 (900) = 2700 no dia 28; 00:00-01:15 (4500) no dia 29.
  assert.deepEqual(linhas.map((l) => [l.dia, l.segundos]), [['2026-12-28', 2700], ['2026-12-29', 4500]]);
  assert.equal(r.registo.seconds, 4500);
  assert.equal(r.registos.length, 2);
  assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM cronometros WHERE utilizador = ?").bind(ids.cc1).first()).n, 0);
  assert.ok(TODAS.length > 0);
});

test('M2: cronómetro no mesmo dia continua a gravar uma só linha', async () => {
  const { env, ids } = await ambiente();
  const sessao = { id: ids.cc1, permissoes: new Set(['horas.registar']) };
  const t0 = Date.UTC(2026, 5, 10, 9, 0);
  await cronometrar(env.DB, sessao, { acao: 'iniciar', activity: 'Outra' }, t0);
  const r = await cronometrar(env.DB, sessao, { acao: 'finalizar' }, t0 + 3600000);
  assert.equal(r.registos, undefined);
  assert.equal(r.registo.seconds, 3600);
  assert.equal(r.registo.date, '2026-06-10');
});
