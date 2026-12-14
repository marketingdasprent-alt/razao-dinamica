import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, pedido, falha, confirmar } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';

const post = (env, ck, c, b) => tratar(pedido('POST', c, b, ck), env);
const get = (env, ck, c) => tratar(pedido('GET', c, null, ck), env);
const JUST = 'Submeter o IVA de novembro';
const SENHA = 'Sintetica#Senha-987';
async function montar() {
  const a = await ambiente(); const c = await a.mk();
  const acesso = (await (await post(a.env, a.ck.sg, '/api/acessos', { id: 'X-' + crypto.randomUUID(), client: c.id, platform: 'Portal das Finanças', type: 'segredo_externo', holder: a.ids.af, valid: null, state: 'ativo', ref: '' })).json()).acesso;
  await post(a.env, a.ck.sg, '/api/cofre/guardar', { id: acesso.id, utilizador: 'u-sintetico', senha: SENHA });
  for (const k of ['sg', 'af']) await confirmar(a.env, a.ck[k]); // B03: revelar exige reautenticação
  return { ...a, c, acesso };
}

test('cofre: limite de revelações por utilizador e hora, com bloqueio auditado', async () => {
  const { env, ck, acesso } = await montar(); env.LIMITE_REVELACOES_HORA = '3';
  const r = (k) => post(env, ck[k], '/api/cofre/revelar', { id: acesso.id, justificacao: JUST });
  for (let i = 0; i < 3; i++) assert.equal((await r('af')).status, 200);
  assert.equal(await falha(r('af')), 429);
  assert.equal((await r('sg')).status, 200); // o limite é por utilizador
  const { results } = await env.DB.prepare("SELECT acao FROM auditoria WHERE acao='acesso.revelacao_bloqueada'").all(); assert.equal(results.length, 1);
});

test('cofre: revelações com mais de uma hora não contam para o limite', async () => {
  const { env, ck, acesso, ids } = await montar(); env.LIMITE_REVELACOES_HORA = '1';
  await env.DB.prepare("INSERT INTO auditoria (em,utilizador,acao) VALUES (?,?,'acesso.revelado')").bind(Date.now() - 2 * 3600000, ids.af).run();
  assert.equal((await post(env, ck.af, '/api/cofre/revelar', { id: acesso.id, justificacao: JUST })).status, 200);
});

test('cofre: revelação nunca é guardada em cache', async () => {
  const { env, ck, acesso } = await montar();
  const r = await post(env, ck.af, '/api/cofre/revelar', { id: acesso.id, justificacao: JUST });
  assert.match(r.headers.get('cache-control'), /no-store/); assert.equal(r.headers.get('pragma'), 'no-cache');
});

test('cofre: registo só para o Administrador (SG/AD) e sem cifra nem senha; listagens também limpas', async () => {
  const { env, ck, acesso } = await montar();
  await post(env, ck.af, '/api/cofre/revelar', { id: acesso.id, justificacao: JUST });
  for (const k of ['cc1', 'af', 'tc1', 'au']) assert.equal(await falha(get(env, ck[k], '/api/cofre/registo')), 403);
  assert.equal((await get(env, ck.ad, '/api/cofre/registo')).status, 200);
  const t = await (await get(env, ck.sg, '/api/cofre/registo')).text();
  const ev = JSON.parse(t).eventos; assert.ok(ev.some((e) => e.acao === 'acesso.revelado' && e.justificacao === JUST && e.utilizador === 'Pessoa af'));
  const { results } = await env.DB.prepare('SELECT iv,cifra FROM segredos').all();
  const lixo = [SENHA, 'u-sintetico', results[0].cifra, results[0].iv];
  const corpos = [t];
  for (const k of ['sg', 'af', 'cc1', 'ad']) corpos.push(await (await get(env, ck[k], '/api/arranque')).text());
  for (const c of corpos) for (const x of lixo) assert.ok(!c.includes(x), 'vazou ' + x.slice(0, 4));
});

test('cofre: GET não revela e perfis sem permissão não decifram; AF revela qualquer cliente', async () => {
  const { env, ck, acesso } = await montar();
  assert.equal(await falha(get(env, ck.sg, '/api/cofre/revelar')), 404);
  for (const k of ['au', 'cc1', 'cc2', 'tc1', 'tc2']) assert.equal(await falha(post(env, ck[k], '/api/cofre/revelar', { id: acesso.id, justificacao: JUST })), 403);
  assert.equal((await post(env, ck.af, '/api/cofre/revelar', { id: acesso.id, justificacao: JUST })).status, 200);
});
