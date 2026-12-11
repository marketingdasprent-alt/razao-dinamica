import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, pedido, falha } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';

const uuid = () => 'X-' + crypto.randomUUID();
const post = (env, ck, c, b) => tratar(pedido('POST', c, b, ck), env);
const base = (c, ids, extra = {}) => ({ id: uuid(), client: c.id, platform: 'Portal das Finanças', type: 'nomeacao_cc', holder: ids.cc1, valid: '2027-03-01', state: 'ativo', ref: '', ...extra });

test('acessos: só SG e CC (da carteira) gravam; TC e AU não', async () => {
  const { env, ids, ck, mk } = await ambiente(); const c = await mk();
  assert.equal((await post(env, ck.cc1, '/api/acessos', base(c, ids))).status, 200);
  assert.equal(await falha(post(env, ck.cc2, '/api/acessos', base(c, ids, { platform: 'SS' }))), 404);
  assert.equal(await falha(post(env, ck.tc1, '/api/acessos', base(c, ids, { platform: 'SS' }))), 403);
  assert.equal(await falha(post(env, ck.au, '/api/acessos', base(c, ids, { platform: 'SS' }))), 403);
});

test('acessos: validações, duplicado e nunca aceita senha na referência', async () => {
  const { env, ids, ck, mk } = await ambiente(); const c = await mk();
  await post(env, ck.sg, '/api/acessos', base(c, ids));
  assert.equal(await falha(post(env, ck.sg, '/api/acessos', base(c, ids))), 409);
  const b = (e) => post(env, ck.sg, '/api/acessos', base(c, ids, { platform: 'Outra', ...e }));
  assert.equal(await falha(b({ type: 'x' })), 422);
  assert.equal(await falha(b({ valid: '2027-02-30' })), 422);
  assert.equal(await falha(b({ holder: 'nao-existe' })), 422);
  assert.equal(await falha(b({ ref: 'password: abc123' })), 422);
  assert.equal(await falha(b({ id: 'x' })), 400);
});

test('acessos: edição com versão e visibilidade por carteira', async () => {
  const { env, ids, ck, mk } = await ambiente(); const c = await mk(); const b = base(c, ids);
  const a = (await (await post(env, ck.cc1, '/api/acessos', b)).json()).acesso;
  assert.equal(await falha(post(env, ck.cc1, '/api/acessos', { ...b, state: 'revogado', versao: 9 })), 409);
  const e = (await (await post(env, ck.cc1, '/api/acessos', { ...b, state: 'revogado', versao: a.versao })).json()).acesso;
  assert.equal(e.versao, 2);
  const n = async (k) => (await (await tratar(pedido('GET', '/api/arranque', null, ck[k]), env)).json()).acessos.length;
  assert.deepEqual([await n('sg'), await n('tc1'), await n('tc2'), await n('cc2')], [1, 1, 0, 0]);
});

test('acessos: pedido exige justificação, tipo adequado e fica auditado', async () => {
  const { env, ids, ck, mk } = await ambiente(); const c = await mk();
  const seg = (await (await post(env, ck.sg, '/api/acessos', base(c, ids, { platform: 'Banco', type: 'segredo_externo' }))).json()).acesso;
  const del = (await (await post(env, ck.sg, '/api/acessos', base(c, ids))).json()).acesso;
  assert.equal(await falha(post(env, ck.tc1, '/api/acessos/pedido', { id: seg.id, justificacao: 'curto' })), 422);
  assert.equal(await falha(post(env, ck.tc1, '/api/acessos/pedido', { id: del.id, justificacao: 'Consultar movimentos de novembro' })), 422);
  assert.equal(await falha(post(env, ck.tc2, '/api/acessos/pedido', { id: seg.id, justificacao: 'Consultar movimentos de novembro' })), 404);
  assert.equal(await falha(post(env, ck.au, '/api/acessos/pedido', { id: seg.id, justificacao: 'Consultar movimentos de novembro' })), 403);
  assert.equal((await post(env, ck.tc1, '/api/acessos/pedido', { id: seg.id, justificacao: 'Consultar movimentos de novembro' })).status, 200);
  const { results } = await env.DB.prepare("SELECT acao FROM auditoria WHERE acao = 'acesso.pedido'").all(); assert.equal(results.length, 1);
});
