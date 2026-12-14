import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, pedido, falha } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';
import { cifrar, decifrar } from '../worker/cofre.mjs';

const post = (env, ck, c, b) => tratar(pedido('POST', c, b, ck), env);
const JUST = 'Submeter o IVA de novembro';
async function montar() {
  const a = await ambiente(); const c = await a.mk();
  const acesso = (await (await post(a.env, a.ck.sg, '/api/acessos', { id: 'X-' + crypto.randomUUID(), client: c.id, platform: 'Portal das Finanças', type: 'segredo_externo', holder: a.ids.af, valid: null, state: 'ativo', ref: '' })).json()).acesso;
  return { ...a, c, acesso };
}

test('cifra: ida e volta, chave errada e acesso diferente falham', async () => {
  const env = { CHAVE_COFRE: 'ab'.repeat(32) };
  const x = await cifrar(env, 'X-1', { u: 'a', p: 'senha-secreta' });
  assert.ok(!x.cifra.includes('senha'));
  assert.deepEqual(await decifrar(env, 'X-1', x), { u: 'a', p: 'senha-secreta' });
  await assert.rejects(decifrar({ CHAVE_COFRE: 'cd'.repeat(32) }, 'X-1', x));
  await assert.rejects(decifrar(env, 'X-2', x));
  await assert.rejects(cifrar({ CHAVE_COFRE: 'curta' }, 'X-1', { p: 'x' }));
});

test('cofre: guardar só por SG/AF; nunca aparece nas listagens', async () => {
  const { env, ck, acesso } = await montar();
  const g = { id: acesso.id, utilizador: '500000000', senha: 'Segredo#123' };
  for (const k of ['tc1', 'cc1', 'ad', 'au']) assert.equal(await falha(post(env, ck[k], '/api/cofre/guardar', g)), 403);
  assert.equal(await falha(post(env, ck.sg, '/api/cofre/guardar', { id: acesso.id })), 422);
  assert.equal((await post(env, ck.af, '/api/cofre/guardar', g)).status, 200);
  const arr = await (await tratar(pedido('GET', '/api/arranque', null, ck.af), env)).text();
  assert.ok(!arr.includes('Segredo#123')); assert.ok(arr.includes('"segredo":1') || arr.includes('"segredo":true'));
  const { results } = await env.DB.prepare('SELECT iv,cifra FROM segredos').all();
  assert.ok(!JSON.stringify(results).includes('Segredo#123'));
});

test('cofre: revelar exige perfil SG/AF, justificação e deixa auditoria', async () => {
  const { env, ck, acesso } = await montar();
  await post(env, ck.sg, '/api/cofre/guardar', { id: acesso.id, utilizador: 'u1', senha: 'Segredo#123' });
  const r = (b, k) => post(env, ck[k], '/api/cofre/revelar', { id: acesso.id, ...b });
  for (const k of ['au', 'ad', 'cc1', 'tc1']) assert.equal(await falha(r({ justificacao: JUST }, k)), 403);
  assert.equal(await falha(r({ justificacao: 'curto' }, 'af')), 422);
  const ok = await r({ justificacao: JUST }, 'af');
  assert.deepEqual(await ok.json(), { u: 'u1', p: 'Segredo#123', c: '' });
  assert.match(ok.headers.get('cache-control'), /no-store/);
  const { results } = await env.DB.prepare("SELECT utilizador,detalhe FROM auditoria WHERE acao='acesso.revelado'").all();
  assert.equal(results.length, 1); assert.ok(results[0].detalhe.includes(JUST)); assert.ok(!results[0].detalhe.includes('Segredo#123'));
});

test('cofre: sem credenciais guardadas devolve 404 e chave errada devolve 500 sem expor dados', async () => {
  const { env, ck, acesso } = await montar();
  assert.equal(await falha(post(env, ck.sg, '/api/cofre/revelar', { id: acesso.id, justificacao: JUST })), 404);
  await post(env, ck.sg, '/api/cofre/guardar', { id: acesso.id, senha: 'Segredo#123' });
  env.CHAVE_COFRE = 'cd'.repeat(32);
  assert.equal(await falha(post(env, ck.sg, '/api/cofre/revelar', { id: acesso.id, justificacao: JUST })), 500);
});
