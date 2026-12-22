// Pedidos de documentos: permissões por perfil e carteira, versão, cliente cruzado, X-Pedido, portal e auditoria.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, falha, origem } from './_helpers.mjs';
import { tratar } from '../worker/rotas.mjs';
import { receberDocumento } from '../worker/pedidos.mjs';

const r2 = () => { const m = new Map(); return { m, put: async (k, v) => { m.set(k, v); }, get: async (k) => (m.has(k) ? { body: m.get(k) } : null), delete: async (k) => { m.delete(k); } }; };
const PDF = (txt = 'a') => new TextEncoder().encode('%PDF-1.7 ' + txt);
const enviar = (env, ck, nome, bytes, pedido) => tratar(new Request(origem + '/api/documentos/carregar', {
  method: 'POST', headers: { origin: origem, cookie: ck, 'content-type': 'application/octet-stream', 'x-nome': encodeURIComponent(nome), ...(pedido ? { 'x-pedido': pedido } : {}) }, body: bytes,
}), env);
const prazo = '2026-12-20';

async function preparar() {
  const a = await ambiente(tratar); a.env.DOCS = r2();
  const op = async (k, b) => { const r = await tratar(new Request(origem + '/api/pedidos', { method: 'POST', headers: { origin: origem, 'content-type': 'application/json', cookie: a.ck[k] }, body: JSON.stringify(b) }), a.env); return r; };
  const okOp = async (k, b) => (await (await op(k, b)).json()).pedido;
  const cA = await a.mk({ name: 'Razão Dinâmica, Lda' });
  const cB = await a.mk({ name: 'Outra Empresa, Lda', nif: '503504564', cc: a.ids.cc2, tc: a.ids.tc2 });
  return { ...a, op, okOp, cA, cB, st: (k, b) => falha(op(k, b)) };
}

test('cria, lista por carteira e recusa AU e fora da carteira', async () => {
  const { api, okOp, st, cA, cB } = await preparar();
  const p = await okOp('tc1', { acao: 'criar', cliente: cA.id, titulo: 'Extratos de novembro', descricao: 'Todos os bancos', prazo });
  assert.equal(p.estado, 'aberto'); assert.equal(p.versao, 1); assert.equal(p.cliente, cA.id); assert.deepEqual(p.documentos, []);
  assert.equal(await st('au', { acao: 'criar', cliente: cA.id, titulo: 'X', prazo }), 403);
  assert.equal(await st('tc2', { acao: 'criar', cliente: cA.id, titulo: 'X', prazo }), 404);
  assert.equal(await st('cc2', { acao: 'criar', cliente: cA.id, titulo: 'X', prazo }), 404);
  assert.equal(await st('cc1', { acao: 'criar', cliente: cA.id, titulo: '', prazo }), 422);
  assert.equal(await st('cc1', { acao: 'criar', cliente: cA.id, titulo: 'X', prazo: '2026-02-30' }), 422);
  assert.equal(await st('sg', { acao: 'apagar', id: p.id }), 400);
  await okOp('sg', { acao: 'criar', cliente: cB.id, titulo: 'Recibos', prazo });
  assert.equal((await api('GET', '/api/arranque', null, 'tc1')).pedidos.length, 1);
  assert.equal((await api('GET', '/api/arranque', null, 'tc2')).pedidos.length, 1);
  assert.equal((await api('GET', '/api/arranque', null, 'au')).pedidos.length, 2);
  assert.equal(await st('au', { acao: 'estado', id: p.id, estado: 'cancelado', versao: 1 }), 403);
  assert.equal(await st('tc2', { acao: 'estado', id: p.id, estado: 'cancelado', versao: 1 }), 404);
});

test('estados com versão, transições e reabertura com motivo', async () => {
  const { okOp, st, cA } = await preparar();
  const p = await okOp('cc1', { acao: 'criar', cliente: cA.id, titulo: 'Faturas', prazo });
  assert.equal(await st('cc1', { acao: 'estado', id: p.id, estado: 'validado', versao: 1 }), 422); // aberto não salta para validado
  const r = await okOp('cc1', { acao: 'estado', id: p.id, estado: 'recebido', versao: 1 });
  assert.equal(r.estado, 'recebido'); assert.equal(r.versao, 2);
  assert.equal(await st('cc1', { acao: 'estado', id: p.id, estado: 'validado', versao: 1 }), 409); // versão antiga
  assert.equal(await st('tc1', { acao: 'estado', id: p.id, estado: 'validado', versao: 2 }), 422); // D4: sem documentos não valida
  const v = await okOp('tc1', { acao: 'sem_anexo', id: p.id, versao: 2 });
  assert.equal(v.estado, 'validado'); assert.equal(v.semAnexo, true);
  assert.equal(await st('cc1', { acao: 'estado', id: p.id, estado: 'aberto', versao: 3 }), 422); // sem motivo
  const ab = await okOp('cc1', { acao: 'estado', id: p.id, estado: 'aberto', versao: 3, motivo: 'Falta o extrato do banco B' });
  assert.equal(ab.estado, 'aberto'); assert.equal(ab.versao, 4); assert.equal(ab.semAnexo, false); // reabrir limpa a marca
  const c = await okOp('cc1', { acao: 'estado', id: p.id, estado: 'cancelado', versao: 4 });
  assert.equal(await st('cc1', { acao: 'estado', id: p.id, estado: 'aberto', versao: c.versao, motivo: 'x' }), 422); // cancelado é final
});

test('ligar documento: mesmo cliente passa a recebido; cliente cruzado recusado', async () => {
  const { env, ck, okOp, st, cA, api } = await preparar();
  const dA = (await (await enviar(env, ck.sg, 'razao_dinamica_iva_11_26.pdf', PDF('a'))).json()).documento;
  const dB = (await (await enviar(env, ck.sg, 'outra_empresa_iva_11_26.pdf', PDF('b'))).json()).documento;
  const p = await okOp('tc1', { acao: 'criar', cliente: cA.id, titulo: 'IVA de novembro', prazo });
  assert.equal(await st('tc1', { acao: 'ligar', id: p.id, documento: dB.id }), 422);
  assert.equal(await st('sg', { acao: 'ligar', id: p.id, documento: dB.id }), 422);
  assert.equal(await st('au', { acao: 'ligar', id: p.id, documento: dA.id }), 403);
  const l = await okOp('tc1', { acao: 'ligar', id: p.id, documento: dA.id });
  assert.equal(l.estado, 'recebido'); assert.equal(l.documentos.length, 1); assert.equal(l.documentos[0].origem, 'equipa');
  assert.equal(await st('tc1', { acao: 'ligar', id: p.id, documento: dA.id }), 409); // repetido
  const ped = (await api('GET', '/api/arranque', null, 'tc1')).pedidos.find((x) => x.id === p.id);
  assert.equal(ped.documentos[0].documento, dA.id);
});

test('carregar com X-Pedido liga ao pedido; nome de outro cliente recusado', async () => {
  const { env, ck, okOp, cA, api } = await preparar();
  const p = await okOp('tc1', { acao: 'criar', cliente: cA.id, titulo: 'Extratos', prazo });
  assert.equal(await falha(enviar(env, ck.sg, 'outra_empresa_extrato_11_26.pdf', PDF('x'), p.id)), 422);
  assert.equal(await falha(enviar(env, ck.tc2, 'razao_dinamica_extrato_11_26.pdf', PDF('y'), p.id)), 404);
  assert.equal(await falha(enviar(env, ck.au, 'razao_dinamica_extrato_11_26.pdf', PDF('y'), p.id)), 403);
  const r = await (await enviar(env, ck.tc1, 'razao_dinamica_extrato_11_26.pdf', PDF('z'), p.id)).json();
  assert.equal(r.documento.client, cA.id); assert.equal(r.documento.pasta, 'Financeiro');
  assert.equal(r.pedido.estado, 'recebido'); assert.equal(r.pedido.documentos[0].documento, r.documento.id);
  // Nome fora da convenção: fica em Outros, no cliente do pedido.
  const o = await (await enviar(env, ck.tc1, 'scan0001.pdf', PDF('w'), p.id)).json();
  assert.equal(o.documento.client, cA.id); assert.equal(o.documento.pasta, 'Outros');
  assert.equal((await api('GET', '/api/arranque', null, 'tc1')).pedidos[0].documentos.length, 2);
  const v = await okOp('cc1', { acao: 'estado', id: p.id, estado: 'validado', versao: o.pedido.versao });
  assert.equal(v.estado, 'validado');
  assert.equal(await falha(enviar(env, ck.tc1, 'razao_dinamica_extrato_10_26.pdf', PDF('k'), p.id)), 409); // fechado
  assert.equal(env.DOCS.m.size, 2);
});

test('receberDocumento (portal): cliente do pedido, criado_por do criador, auditado como portal', async () => {
  const { env, okOp, cA, cB, ids } = await preparar();
  const p = await okOp('tc1', { acao: 'criar', cliente: cA.id, titulo: 'Recibos', prazo });
  assert.equal(await falha(receberDocumento(env.DB, env, { cliente: cB.id, pedido: p.id, nome: 'a.pdf', corpo: PDF('1'), origem: 'portal', autor: 'pu_1' })), 404);
  const r = await receberDocumento(env.DB, env, { cliente: cA.id, pedido: p.id, nome: 'recibos.pdf', corpo: PDF('2'), origem: 'portal', autor: 'pu_1' });
  assert.equal(r.pedido.estado, 'recebido'); assert.equal(r.pedido.documentos[0].origem, 'portal');
  const d = await env.DB.prepare('SELECT * FROM documentos WHERE id = ?').bind(r.documento).first();
  assert.equal(d.criado_por, ids.tc1); assert.equal(d.cliente, cA.id);
  const a = await env.DB.prepare("SELECT * FROM auditoria WHERE acao = 'pedido.documento_ligado'").first();
  assert.equal(a.utilizador, 'portal:pu_1');
  const semR2 = { ...env, DOCS: undefined };
  assert.equal(await falha(receberDocumento(env.DB, semR2, { cliente: cA.id, pedido: p.id, nome: 'b.pdf', corpo: PDF('3'), origem: 'portal', autor: 'pu_1' })), 503);
});

test('auditoria de criar, estado e ligar', async () => {
  const { env, ck, okOp, cA, ids } = await preparar();
  const p = await okOp('cc1', { acao: 'criar', cliente: cA.id, titulo: 'Mapa de férias', prazo });
  await okOp('cc1', { acao: 'estado', id: p.id, estado: 'cancelado', versao: 1 });
  const p2 = await okOp('cc1', { acao: 'criar', cliente: cA.id, titulo: 'Extrato', prazo });
  const d = (await (await enviar(env, ck.sg, 'razao_dinamica_extrato_09_26.pdf', PDF('q'))).json()).documento;
  await okOp('cc1', { acao: 'ligar', id: p2.id, documento: d.id });
  const { results } = await env.DB.prepare("SELECT utilizador, acao, entidade_id, detalhe FROM auditoria WHERE entidade = 'pedido' ORDER BY id").all();
  assert.deepEqual(results.map((r) => r.acao), ['pedido.criado', 'pedido.estado', 'pedido.criado', 'pedido.documento_ligado']);
  assert.ok(results.every((r) => r.utilizador === ids.cc1));
  assert.equal(JSON.parse(results[1].detalhe).para, 'cancelado');
});


test('receção concorrente: fechar pedido durante upload faz rollback e remove o ficheiro', async () => {
  const { env, okOp, cA } = await preparar();
  let p = await okOp('cc1', { acao: 'criar', cliente: cA.id, titulo: 'Documentos', prazo });
  p = await okOp('cc1', { acao: 'estado', id: p.id, estado: 'recebido', versao: p.versao });
  const ficheiros = new Map();
  env.DOCS = {
    put: async (k, v) => { ficheiros.set(k, v); await okOp('cc1', { acao: 'estado', id: p.id, estado: 'cancelado', versao: p.versao }); }, // D4: validar exige documentos
    delete: async (k) => ficheiros.delete(k),
  };
  assert.equal(await falha(receberDocumento(env.DB, env, { cliente: cA.id, pedido: p.id, nome: 'teste.pdf', corpo: PDF('concorrente'), origem: 'portal', autor: 'pu_teste' })), 409);
  assert.equal(ficheiros.size, 0);
  assert.equal((await env.DB.prepare('SELECT estado FROM pedidos WHERE id = ?').bind(p.id).first()).estado, 'cancelado');
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM pedido_documentos WHERE pedido = ?').bind(p.id).first()).n, 0);
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM documentos WHERE cliente = ?').bind(cA.id).first()).n, 0);
});

test('D4: concluir sem anexo é explícito, auditado e não substitui a validação com documentos', async () => {
  const { env, ck, okOp, st, cA, api } = await preparar();
  const p = await okOp('cc1', { acao: 'criar', cliente: cA.id, titulo: 'Declaração anual', prazo });
  assert.equal(p.semAnexo, false);
  assert.equal(await st('au', { acao: 'sem_anexo', id: p.id, versao: 1 }), 403);
  assert.equal(await st('tc2', { acao: 'sem_anexo', id: p.id, versao: 1 }), 404);
  assert.equal(await st('cc1', { acao: 'sem_anexo', id: p.id, versao: 9 }), 409);
  assert.equal(await st('cc1', { acao: 'sem_anexo', id: p.id, versao: 1, motivo: 'x'.repeat(501) }), 422);
  const s = await okOp('cc1', { acao: 'sem_anexo', id: p.id, versao: 1, motivo: 'Cliente entregou em papel' });
  assert.equal(s.estado, 'validado'); assert.equal(s.semAnexo, true); assert.equal(s.versao, 2);
  assert.equal(await st('cc1', { acao: 'sem_anexo', id: p.id, versao: 2 }), 422); // já concluído
  const ev = await env.DB.prepare("SELECT utilizador, detalhe FROM auditoria WHERE acao = 'pedido.concluido_sem_anexo' AND entidade_id = ?").bind(p.id).first();
  assert.ok(ev); assert.deepEqual(JSON.parse(ev.detalhe), { cliente: cA.id, de: 'aberto', motivo: 'Cliente entregou em papel' });
  // Com documento ligado: valida-se normalmente e o atalho sem anexo é recusado.
  const q = await okOp('cc1', { acao: 'criar', cliente: cA.id, titulo: 'Extratos', prazo });
  const dA = (await (await enviar(env, ck.sg, 'razao_dinamica_iva_11_26.pdf', PDF('d4'))).json()).documento;
  const l = await okOp('cc1', { acao: 'ligar', id: q.id, documento: dA.id, versao: 1 });
  assert.equal(await st('cc1', { acao: 'sem_anexo', id: q.id, versao: l.versao }), 422);
  const v = await okOp('cc1', { acao: 'estado', id: q.id, estado: 'validado', versao: l.versao });
  assert.equal(v.estado, 'validado'); assert.equal(v.semAnexo, false);
  const lista = (await api('GET', '/api/arranque', null, 'sg')).pedidos;
  assert.equal(lista.find((x) => x.id === p.id).semAnexo, true);
});
