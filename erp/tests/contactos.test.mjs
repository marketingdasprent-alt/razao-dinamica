// Comunicação na ficha: permissões por perfil e carteira, versão, pedido do mesmo cliente e auditoria.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, falha, pedido } from './_helpers.mjs';
import { tratar } from '../worker/rotas.mjs';

async function preparar() {
  const a = await ambiente(tratar);
  const op = (k, rota, b) => tratar(pedido('POST', rota, b, a.ck[k]), a.env);
  const cA = await a.mk({ name: 'Cliente A' });
  const cB = await a.mk({ name: 'Cliente B', nif: '503504564', cc: a.ids.cc2, tc: a.ids.tc2 });
  return { ...a, op, cA, cB, ok: async (k, b) => (await (await op(k, '/api/contactos', b)).json()).contacto, st: (k, b) => falha(op(k, '/api/contactos', b)) };
}

test('regista contacto e solicitação; lista só na carteira', async () => {
  const { ok, st, cA, cB, api, ids } = await preparar();
  const c = await ok('tc1', { acao: 'criar', cliente: cA.id, canal: 'telefone', tipo: 'contacto', assunto: 'Dúvida sobre IVA', nota: 'Explicado o prazo.' });
  assert.equal(c.estado, 'resolvido'); assert.equal(c.autor, ids.tc1); assert.equal(c.versao, 1);
  const s = await ok('cc1', { acao: 'criar', cliente: cA.id, canal: 'email', tipo: 'solicitacao', assunto: 'Pede declaração de não dívida' });
  assert.equal(s.estado, 'aberto');
  await ok('sg', { acao: 'criar', cliente: cB.id, canal: 'presencial', tipo: 'contacto', assunto: 'Reunião' });
  assert.equal((await api('GET', '/api/arranque', null, 'tc1')).contactos.length, 2);
  assert.equal((await api('GET', '/api/arranque', null, 'tc2')).contactos.length, 1);
  assert.equal((await api('GET', '/api/arranque', null, 'au')).contactos.length, 3);
  assert.equal(await st('au', { acao: 'criar', cliente: cA.id, canal: 'telefone', tipo: 'contacto', assunto: 'X' }), 403);
  assert.equal(await st('tc2', { acao: 'criar', cliente: cA.id, canal: 'telefone', tipo: 'contacto', assunto: 'X' }), 404);
  assert.equal(await st('cc2', { acao: 'criar', cliente: cA.id, canal: 'telefone', tipo: 'contacto', assunto: 'X' }), 404);
  assert.equal(await st('cc1', { acao: 'criar', cliente: cA.id, canal: 'fax', tipo: 'contacto', assunto: 'X' }), 422);
  assert.equal(await st('cc1', { acao: 'criar', cliente: cA.id, canal: 'email', tipo: 'chat', assunto: 'X' }), 422);
  assert.equal(await st('cc1', { acao: 'criar', cliente: cA.id, canal: 'email', tipo: 'contacto', assunto: '' }), 422);
  assert.equal(await st('cc1', { acao: 'criar', cliente: cA.id, canal: 'email', tipo: 'contacto', assunto: 'X', nota: 'n'.repeat(4001) }), 422);
});

test('estado com versão; AU e fora da carteira recusados', async () => {
  const { ok, st, cA } = await preparar();
  const s = await ok('tc1', { acao: 'criar', cliente: cA.id, canal: 'portal', tipo: 'solicitacao', assunto: 'Segunda via' });
  const e = await ok('cc1', { acao: 'estado', id: s.id, estado: 'em curso', versao: 1 });
  assert.equal(e.estado, 'em curso'); assert.equal(e.versao, 2);
  assert.equal(await st('tc1', { acao: 'estado', id: s.id, estado: 'resolvido', versao: 1 }), 409);
  assert.equal(await st('tc1', { acao: 'estado', id: s.id, estado: 'em curso', versao: 2 }), 422); // igual ao atual
  assert.equal(await st('au', { acao: 'estado', id: s.id, estado: 'resolvido', versao: 2 }), 403);
  assert.equal(await st('tc2', { acao: 'estado', id: s.id, estado: 'resolvido', versao: 2 }), 404);
  assert.equal((await ok('tc1', { acao: 'estado', id: s.id, estado: 'resolvido', versao: 2 })).estado, 'resolvido');
});

test('pedido ligado tem de ser do mesmo cliente; auditoria', async () => {
  const { ok, st, op, cA, cB, env, ids } = await preparar();
  const pB = (await (await op('sg', '/api/pedidos', { acao: 'criar', cliente: cB.id, titulo: 'Extratos', prazo: '2026-12-20' })).json()).pedido;
  const pA = (await (await op('sg', '/api/pedidos', { acao: 'criar', cliente: cA.id, titulo: 'Extratos', prazo: '2026-12-20' })).json()).pedido;
  assert.equal(await st('cc1', { acao: 'criar', cliente: cA.id, canal: 'telefone', tipo: 'solicitacao', assunto: 'X', pedido: pB.id }), 422);
  const c = await ok('cc1', { acao: 'criar', cliente: cA.id, canal: 'telefone', tipo: 'solicitacao', assunto: 'Envia amanhã', pedido: pA.id });
  assert.equal(c.pedido, pA.id);
  await ok('cc1', { acao: 'estado', id: c.id, estado: 'resolvido', versao: 1 });
  const { results } = await env.DB.prepare("SELECT utilizador, acao, detalhe FROM auditoria WHERE entidade = 'contacto' ORDER BY id").all();
  assert.deepEqual(results.map((r) => r.acao), ['contacto.criado', 'contacto.estado']);
  assert.ok(results.every((r) => r.utilizador === ids.cc1));
  assert.equal(JSON.parse(results[0].detalhe).cliente, cA.id);
});
