import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, pedido, falha } from './_helpers.mjs';
import { tratar } from '../worker/rotas.mjs';
import { auditar } from '../worker/auth.mjs';

// Decisão 2026-12-14: o Administrativo (AF) gere a plataforma, exceto contas e permissões;
// tudo fica no registo de ações, que só o Administrador consulta.
const get = (env, ck, c) => tratar(pedido('GET', c, null, ck), env);
const post = (env, ck, c, b) => tratar(pedido('POST', c, b, ck), env);

test('Administrativo altera a avença e vê a equipa, mas não cria contas', async () => {
  const { env, ck, mk } = await ambiente(tratar);
  const c = await mk({});
  const r = (await (await post(env, ck.af, '/api/clientes', { cliente: { ...c, fee: 320 } })).json()).cliente;
  assert.equal(r.fee, 320);
  assert.equal((await get(env, ck.af, '/api/utilizadores')).status, 200);
  assert.equal(await falha(post(env, ck.af, '/api/utilizadores', { email: 'novo@t.pt', nome: 'Novo', cargo: 'administrador', palavra: 'Palavra-Segura-123' })), 403);
  assert.equal(await falha(get(env, ck.tc1, '/api/utilizadores')), 403);
});

test('registo de ações: Administrador e Auditor consultam; mostra o que o Administrativo fez', async () => {
  const { env, ids, ck, mk } = await ambiente(tratar);
  const c = await mk({});
  await post(env, ck.af, '/api/clientes', { cliente: { ...c, name: 'Alterado pelo AF' } });
  for (const k of ['af', 'tc1', 'cc1']) assert.equal(await falha(get(env, ck[k], '/api/auditoria')), 403, k);
  assert.equal((await get(env, ck.au, '/api/auditoria')).status, 200); // decisão de 15/12
  const { eventos } = await (await get(env, ck.sg, '/api/auditoria')).json();
  const e = eventos.find((x) => x.acao === 'cliente.alterado');
  assert.equal(e.utilizador, 'Pessoa af'); assert.equal(e.perfil, 'AF'); assert.equal(e.cliente, 'Alterado pelo AF');
  assert.ok(e.detalhe.campos.includes('nome'));
  // filtro por tipo de ação
  const f = (await (await get(env, ck.sg, '/api/auditoria?acao=login')).json()).eventos;
  assert.ok(f.length > 0 && f.every((x) => x.acao.startsWith('login')));
  // campos com cara de segredo nunca saem, mesmo que tenham sido auditados por engano
  await auditar(env.DB, ids.af, 'teste.sensivel', null, null, { senha: 'x', palavra: 'y', ok: 1 });
  const s = (await (await get(env, ck.sg, '/api/auditoria?acao=teste')).json()).eventos[0];
  assert.deepEqual(s.detalhe, { ok: 1 });
});

test('registo do cofre continua só do Administrador', async () => {
  const { env, ck } = await ambiente(tratar);
  assert.equal(await falha(get(env, ck.af, '/api/cofre/registo')), 403);
  assert.equal((await get(env, ck.sg, '/api/cofre/registo')).status, 200);
});
