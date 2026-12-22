// Impedimento "Documentos" automático: o pedido de documentos ligado a uma obrigação abre-o e a validação fecha-o.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, falha, pedido as req, origem } from './_helpers.mjs';
import { tratar } from '../worker/rotas.mjs';

const prazo = '2026-12-20';
const PDF = new TextEncoder().encode('%PDF-1.7 teste');

async function preparar() {
  const a = await ambiente(tratar);
  const m = new Map(); a.env.DOCS = { put: async (k, v) => { m.set(k, v); }, get: async (k) => (m.has(k) ? { body: m.get(k) } : null), delete: async (k) => { m.delete(k); } };
  const okOp = async (k, b) => {
    const r = await tratar(req('POST', '/api/pedidos', b, a.ck[k]), a.env);
    assert.equal(r.status, 200, JSON.stringify(await r.clone().json()));
    return (await r.json()).pedido;
  };
  const c = await a.mk({ name: 'Razão Dinâmica, Lda' });
  const per = (k = 'sg') => a.api('GET', '/api/periodo?y=2026&m=10', null, k);
  await per(); // gera as obrigações de novembro
  const obr = `2026-10-${c.id}-efat`;
  const cel = async () => (await per()).linhas.find((l) => l.c === c.id).celulas.efat;
  const alterar = (k, pedidos) => tratar(req('POST', '/api/obrigacoes/alterar', { pedidos }, a.ck[k]), a.env);
  return { ...a, okOp, c, obr, cel, alterar };
}

test('criar pedido ligado à obrigação abre o impedimento Documentos com o título como motivo', async () => {
  const { okOp, c, obr, cel, env, ids } = await preparar();
  const antes = await cel();
  const p = await okOp('tc1', { acao: 'criar', cliente: c.id, obrigacao: obr, titulo: 'Faturas de fornecedores de novembro', prazo });
  const depois = await cel();
  assert.equal(depois.st, antes.st, 'a etapa não muda');
  assert.equal(depois.ver, antes.ver + 1);
  assert.equal(depois.imp.length, 1);
  assert.equal(depois.imp[0].tipo, 'documentos');
  assert.equal(depois.imp[0].motivo, 'Faturas de fornecedores de novembro');
  assert.equal(depois.imp[0].resolve, ids.tc1, 'resolve quem é responsável pela obrigação');
  const ev = await env.DB.prepare("SELECT * FROM obrigacoes_eventos WHERE obrigacao = ? AND tipo = 'impedimento'").bind(obr).first();
  assert.match(ev.motivo, /Aberto pelo pedido de documentos/);
  const au = await env.DB.prepare("SELECT detalhe FROM auditoria WHERE acao = 'impedimento.aberto' AND entidade_id = ?").bind(obr).first();
  assert.deepEqual(JSON.parse(au.detalhe), { tipo: 'Documentos', pedido: p.id, automatico: true });
});

test('pedido sem obrigação não abre impedimento', async () => {
  const { okOp, c, cel, env } = await preparar();
  await okOp('tc1', { acao: 'criar', cliente: c.id, titulo: 'Extratos', prazo });
  assert.equal((await cel()).imp.length, 0);
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM impedimentos').first()).n, 0);
});

test('a obrigação não avança enquanto o pedido estiver por validar; validar fecha o impedimento', async () => {
  const { okOp, c, obr, cel, alterar, env, ck } = await preparar();
  const base = { y: 2026, m: 10, c: c.id, o: 'efat' };
  let p = await okOp('tc1', { acao: 'criar', cliente: c.id, obrigacao: obr, titulo: 'Extrato bancário', prazo });
  await alterar('tc1', [{ ...base, st: 'ex', ver: (await cel()).ver }]);
  assert.equal(await falha(alterar('tc1', [{ ...base, st: 'rv', ver: (await cel()).ver }])), 422, 'impedimento aberto trava o avanço');
  // Documento entregue: o pedido passa a recebido, mas o impedimento só fecha na validação.
  const r = await (await tratar(new Request(origem + '/api/documentos/carregar', { method: 'POST', headers: { origin: origem, cookie: ck.tc1, 'content-type': 'application/octet-stream', 'x-nome': encodeURIComponent('extrato.pdf'), 'x-pedido': p.id }, body: PDF }), env)).json();
  p = r.pedido; assert.equal(p.estado, 'recebido');
  assert.equal((await cel()).imp.length, 1);
  p = await okOp('cc1', { acao: 'estado', id: p.id, estado: 'validado', versao: p.versao });
  assert.equal((await cel()).imp.length, 0);
  const i = await env.DB.prepare('SELECT * FROM impedimentos WHERE obrigacao = ?').bind(obr).first();
  assert.equal(i.nota_fecho, 'Pedido de documentos validado.');
  assert.equal((await alterar('tc1', [{ ...base, st: 'rv', ver: (await cel()).ver }])).status, 200, 'já pode avançar');
});

test('concluir sem anexo e cancelar também fecham; reabrir volta a abrir', async () => {
  const { okOp, c, obr, cel, env } = await preparar();
  let p = await okOp('tc1', { acao: 'criar', cliente: c.id, obrigacao: obr, titulo: 'Mapa de férias', prazo });
  p = await okOp('tc1', { acao: 'sem_anexo', id: p.id, versao: p.versao, motivo: 'Entregue em papel' });
  assert.equal((await cel()).imp.length, 0);
  p = await okOp('tc1', { acao: 'estado', id: p.id, estado: 'aberto', versao: p.versao, motivo: 'Falta a folha de dezembro' });
  const imp = (await cel()).imp; assert.equal(imp.length, 1); assert.equal(imp[0].motivo, 'Mapa de férias');
  p = await okOp('tc1', { acao: 'estado', id: p.id, estado: 'cancelado', versao: p.versao });
  assert.equal((await cel()).imp.length, 0);
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM impedimentos WHERE obrigacao = ?').bind(obr).first()).n, 1, 'reabrir reutiliza o mesmo impedimento');
  assert.equal((await env.DB.prepare('SELECT nota_fecho FROM impedimentos WHERE obrigacao = ?').bind(obr).first()).nota_fecho, 'Pedido de documentos cancelado.');
});

test('outros impedimentos ficam manuais e não são fechados pelo pedido', async () => {
  const { okOp, c, obr, cel, api, ids } = await preparar();
  const ver = (await cel()).ver;
  const r = await api('POST', '/api/obrigacoes/impedimento', { acao: 'abrir', pedidos: [{ y: 2026, m: 10, c: c.id, o: 'efat', ver }], tipo: 'acesso', motivo: 'Senha do portal expirou', resolve: ids.tc1 }, 'tc1');
  assert.equal(r.ok, true);
  let p = await okOp('tc1', { acao: 'criar', cliente: c.id, obrigacao: obr, titulo: 'Recibos', prazo });
  assert.deepEqual((await cel()).imp.map((i) => i.tipo).sort(), ['acesso', 'documentos']);
  p = await okOp('tc1', { acao: 'sem_anexo', id: p.id, versao: p.versao });
  assert.deepEqual((await cel()).imp.map((i) => i.tipo), ['acesso']);
});

test('obrigação já submetida ou não aplicável não recebe impedimento automático', async () => {
  const { okOp, c, obr, cel, alterar } = await preparar();
  await alterar('sg', [{ y: 2026, m: 10, c: c.id, o: 'efat', st: 'na', ver: (await cel()).ver, motivo: 'Sem faturação' }]);
  await okOp('tc1', { acao: 'criar', cliente: c.id, obrigacao: obr, titulo: 'Faturas', prazo });
  const cl = await cel(); assert.equal(cl.st, 'na'); assert.equal(cl.imp.length, 0);
});

test('resolver à mão o impedimento automático não impede a validação do pedido', async () => {
  const { okOp, c, obr, cel, api } = await preparar();
  let p = await okOp('tc1', { acao: 'criar', cliente: c.id, obrigacao: obr, titulo: 'Faturas', prazo });
  const id = (await cel()).imp[0].id;
  assert.equal((await api('POST', '/api/obrigacoes/impedimento', { acao: 'fechar', id, nota: 'Cliente enviou por email' }, 'tc1')).ok, true);
  p = await okOp('tc1', { acao: 'sem_anexo', id: p.id, versao: p.versao });
  assert.equal(p.estado, 'validado'); assert.equal((await cel()).imp.length, 0);
});
