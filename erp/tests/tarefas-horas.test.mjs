import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, pedido, falha } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';

const uuid = (p) => p + '-' + crypto.randomUUID();
const amanha = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
const hoje = new Date().toISOString().slice(0, 10);
const post = (env, ck, c, b) => tratar(pedido('POST', c, b, ck), env);

test('tarefas: cria só em clientes visíveis, com responsável da carteira', async () => {
  const { env, ids, ck, mk } = await ambiente(); const c = await mk();
  const base = { acao: 'criar', client: c.id, title: 'Pedir extratos', owner: ids.tc1, due: amanha, priority: 'Alta' };
  assert.equal(await falha(post(env, ck.tc2, '/api/tarefas', { ...base, id: uuid('A') })), 404);
  assert.equal(await falha(post(env, ck.au, '/api/tarefas', { ...base, id: uuid('A') })), 403);
  assert.equal(await falha(post(env, ck.tc1, '/api/tarefas', { ...base, id: uuid('A'), owner: ids.tc2 })), 400);
  assert.equal(await falha(post(env, ck.tc1, '/api/tarefas', { ...base, id: 'x' })), 400);
  assert.equal(await falha(post(env, ck.tc1, '/api/tarefas', { ...base, id: uuid('A'), due: '2026-02-30' })), 400);
  const t = await (await post(env, ck.tc1, '/api/tarefas', { ...base, id: uuid('A') })).json();
  assert.equal(t.tarefa.col, 'A fazer'); assert.equal(t.tarefa.versao, 1);
});

test('tarefas: criar é idempotente e rejeita id repetido com dados diferentes', async () => {
  const { env, ids, ck, mk } = await ambiente(); const c = await mk(); const id = uuid('A');
  const p = { acao: 'criar', id, client: c.id, title: 'T', owner: ids.tc1, due: amanha, priority: 'Normal' };
  await post(env, ck.tc1, '/api/tarefas', p); await post(env, ck.tc1, '/api/tarefas', p);
  assert.equal((await (await tratar(pedido('GET', '/api/arranque', null, ck.tc1), env)).json()).tarefas.length, 1);
  assert.equal(await falha(post(env, ck.tc1, '/api/tarefas', { ...p, title: 'Outra' })), 409);
});

test('tarefas: concluir/reabrir pelo responsável, autor, Administrador ou Administrativo, com controlo de versão', async () => {
  const { env, ids, ck, mk } = await ambiente(); const c = await mk(); const id = uuid('A');
  await post(env, ck.cc1, '/api/tarefas', { acao: 'criar', id, client: c.id, title: 'T', owner: ids.tc1, due: amanha, priority: 'Normal' });
  assert.equal(await falha(post(env, ck.cc2, '/api/tarefas', { acao: 'concluir', id, versao: 1 })), 404);
  assert.equal(await falha(post(env, ck.tc2, '/api/tarefas', { acao: 'concluir', id, versao: 1 })), 404);
  assert.equal(await falha(post(env, ck.tc1, '/api/tarefas', { acao: 'concluir', id, versao: 9 })), 409);
  const r = await (await post(env, ck.tc1, '/api/tarefas', { acao: 'concluir', id, versao: 1 })).json();
  assert.equal(r.tarefa.col, 'Concluída'); assert.equal(r.tarefa.versao, 2);
  assert.equal((await (await post(env, ck.sg, '/api/tarefas', { acao: 'reabrir', id, versao: 2 })).json()).tarefa.col, 'A fazer');
  assert.equal((await (await post(env, ck.af, '/api/tarefas', { acao: 'concluir', id, versao: 3 })).json()).tarefa.col, 'Concluída'); // Administrativo gere tarefas de todos
});

test('tarefas: cada perfil só vê as do seu âmbito', async () => {
  const { env, ids, ck, mk } = await ambiente();
  const a = await mk(); const b = await mk({ name: 'B', nif: '502000007', cc: ids.cc2, tc: ids.tc2 });
  for (const c of [a, b]) await post(env, ck.sg, '/api/tarefas', { acao: 'criar', id: uuid('A'), client: c.id, title: 'T', owner: ids.sg, due: amanha, priority: 'Baixa' });
  const n = async (k) => (await (await tratar(pedido('GET', '/api/arranque', null, ck[k]), env)).json()).tarefas.length;
  assert.deepEqual([await n('sg'), await n('tc1'), await n('cc2'), await n('af')], [2, 1, 1, 2]);
});

const hora = (extra = {}) => ({ id: uuid('H'), activity: 'IVA', seconds: 5400, date: hoje, ...extra });

test('horas: regista com cliente visível ou interno e valida limites', async () => {
  const { env, ck, mk } = await ambiente(); const c = await mk();
  assert.equal((await post(env, ck.tc1, '/api/horas', hora({ client: c.id }))).status, 200);
  assert.equal((await post(env, ck.tc1, '/api/horas', hora())).status, 200);
  assert.equal(await falha(post(env, ck.tc2, '/api/horas', hora({ client: c.id }))), 404);
  assert.equal(await falha(post(env, ck.au, '/api/horas', hora())), 403);
  assert.equal(await falha(post(env, ck.tc1, '/api/horas', hora({ seconds: 0 }))), 422);
  assert.equal(await falha(post(env, ck.tc1, '/api/horas', hora({ seconds: 50000 }))), 422);
  assert.equal(await falha(post(env, ck.tc1, '/api/horas', hora({ activity: 'Jogar' }))), 422);
  assert.equal(await falha(post(env, ck.tc1, '/api/horas', hora({ date: '2099-01-01' }))), 422);
  assert.equal(await falha(post(env, ck.tc1, '/api/horas', hora({ date: '2020-01-01' }))), 422);
  assert.equal(await falha(post(env, ck.tc1, '/api/horas', hora({ id: 'x' }))), 400);
});

test('horas: envio repetido não duplica; interno nunca é faturável', async () => {
  const { env, ck } = await ambiente(); const h = hora({ billable: true });
  const r1 = await (await post(env, ck.tc1, '/api/horas', h)).json(); await post(env, ck.tc1, '/api/horas', h);
  const lista = await (await tratar(pedido('GET', `/api/horas?de=${hoje}&ate=${hoje}`, null, ck.tc1), env)).json();
  assert.equal(lista.horas.length, 1); assert.equal(r1.registo.billable, false); assert.equal(r1.registo.h, 1.5);
  assert.equal(await falha(post(env, ck.tc1, '/api/horas', { ...h, seconds: 7200 })), 409);
});

test('horas: visibilidade por perfil (TC próprio, CC carteira, SG/AD/AU tudo, AF só as suas)', async () => {
  const { env, ids, ck, mk } = await ambiente();
  const a = await mk(); const b = await mk({ name: 'B', nif: '502000007', cc: ids.cc2, tc: ids.tc2 });
  await post(env, ck.tc1, '/api/horas', hora({ client: a.id })); await post(env, ck.tc2, '/api/horas', hora({ client: b.id })); await post(env, ck.tc2, '/api/horas', hora());
  await post(env, ck.af, '/api/horas', hora());
  const n = async (k) => (await (await tratar(pedido('GET', `/api/horas?de=${hoje}&ate=${hoje}`, null, ck[k]), env)).json()).horas.length;
  assert.deepEqual([await n('tc1'), await n('tc2'), await n('cc1'), await n('cc2'), await n('sg'), await n('ad'), await n('au'), await n('af')], [1, 2, 1, 1, 4, 4, 4, 1]);
  assert.equal(await falha(tratar(pedido('GET', '/api/horas?de=x&ate=y', null, ck.sg), env)), 400);
});

test('horas: só o próprio ou o Administrador apagam (o Administrativo só as suas), e tudo fica auditado', async () => {
  const { env, ck } = await ambiente(); const h = hora();
  await post(env, ck.tc1, '/api/horas', h);
  assert.equal(await falha(post(env, ck.tc2, '/api/horas/apagar', { id: h.id })), 403);
  assert.equal(await falha(post(env, ck.cc1, '/api/horas/apagar', { id: h.id })), 403);
  assert.equal((await post(env, ck.sg, '/api/horas/apagar', { id: h.id })).status, 200);
  assert.equal(await falha(post(env, ck.sg, '/api/horas/apagar', { id: h.id })), 404);
  const h2 = hora(); await post(env, ck.tc1, '/api/horas', h2);
  assert.equal(await falha(post(env, ck.af, '/api/horas/apagar', { id: h2.id })), 403); // alheia
  assert.equal((await post(env, ck.sg, '/api/horas/apagar', { id: h2.id })).status, 200);
  const h3 = hora(); await post(env, ck.af, '/api/horas', h3);
  assert.equal((await post(env, ck.af, '/api/horas/apagar', { id: h3.id })).status, 200); // a sua
  const n = async (a) => (await env.DB.prepare('SELECT COUNT(*) AS n FROM auditoria WHERE acao = ?').bind(a).first()).n;
  assert.deepEqual([await n('horas.registadas'), await n('horas.apagadas')], [3, 3]);
});
