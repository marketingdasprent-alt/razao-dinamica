// Regressões dos defeitos encontrados no RD-QA-01 (homologação de 15/12/2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, falha, origem, pedido } from './_helpers.mjs';
import { tratar } from '../worker/rotas.mjs';

const bruto = (c, body, ck) => new Request(origem + c, { method: 'POST', headers: { origin: origem, 'content-type': 'application/json', ...(ck ? { cookie: ck } : {}) }, body });

test('C2-1: corpo JSON que não é objeto responde 400, nunca 500', async () => {
  const { env } = await ambiente(tratar);
  for (const rota of ['/api/auth/entrar', '/api/portal/entrar']) {
    for (const body of ['null', '42', '"texto"']) assert.equal(await falha(tratar(bruto(rota, body), env)), 400, rota + ' ' + body);
  }
});

test('C2-2: entrega pelo portal devolve só id e estado do pedido', async () => {
  const { env, ck, ids, mk } = await ambiente(tratar);
  const m = new Map(); env.DOCS = { put: async (k, v) => { m.set(k, v); }, get: async (k) => (m.has(k) ? { body: m.get(k) } : null), delete: async (k) => { m.delete(k); } };
  const A = await mk({ name: 'Alfa Sintética, Lda' });
  const { palavra } = await (await tratar(pedido('POST', '/api/portal-contas', { cliente: A.id, email: 'qa@cliente.test', nome: 'QA' }, ck.sg), env)).json();
  const entrar = async (p) => { const r = await tratar(pedido('POST', '/api/portal/entrar', { email: 'qa@cliente.test', palavra: p }), env); return r.headers.get('set-cookie').split(';')[0]; };
  let pc = await entrar(palavra);
  await tratar(pedido('POST', '/api/portal/palavra', { atual: palavra, nova: 'Nova-Palavra-Cliente-42' }, pc), env);
  pc = await entrar('Nova-Palavra-Cliente-42');
  const ped = await (await tratar(pedido('POST', '/api/pedidos', { acao: 'criar', cliente: A.id, titulo: 'Extratos', prazo: '2026-12-31' }, ck.sg), env)).json();
  const idPedido = ped.pedido?.id || ped.id;
  const r = await tratar(new Request(origem + '/api/portal/entregar', { method: 'POST', headers: { origin: origem, cookie: pc, 'content-type': 'application/octet-stream', 'x-pedido': idPedido, 'x-nome': 'a.pdf' }, body: new TextEncoder().encode('%PDF-1.7 qa') }), env);
  assert.equal(r.status, 200);
  const corpo = await r.json();
  assert.deepEqual(Object.keys(corpo.pedido).sort(), ['estado', 'id']);
  assert.ok(!JSON.stringify(corpo).includes(ids.sg));
});

const alterar = (env, ck, pedidos) => tratar(pedido('POST', '/api/obrigacoes/alterar', { pedidos }, ck), env);

test('A-1: reabrir e voltar a submeter exige novo comprovativo', async () => {
  const { env, ck, mk } = await ambiente(tratar);
  const c = await mk(); const base = { y: 2026, m: 10, c: c.id, o: 'efat' };
  let ver = 0;
  const passo = async (st, extra = {}) => { const r = await alterar(env, ck.sg, [{ ...base, st, ver, ...extra }]); ver += 1; return r; };
  for (const st of ['ex', 'rv', 'ps']) await passo(st);
  await passo('su', { evid: 'comprovativo-1' });
  await passo('ok');
  await passo('ex', { motivo: 'Correção de declaração' });
  await passo('rv'); await passo('ps');
  assert.equal(await falha(alterar(env, ck.sg, [{ ...base, st: 'su', ver }])), 422);
  assert.equal((await alterar(env, ck.sg, [{ ...base, st: 'su', ver, evid: 'comprovativo-2' }])).status, 200);
});

test('A-6: período sem mês ou ano responde 400', async () => {
  const { env, ck } = await ambiente(tratar);
  for (const q of ['?y=2026', '?m=3', '?y=2026&m=']) assert.equal(await falha(tratar(pedido('GET', '/api/periodo' + q, null, ck.sg), env)), 400, q);
});

test('A-7b: título de tarefa longo tem mensagem própria', async () => {
  const { env, ck, ids, mk } = await ambiente(tratar);
  const c = await mk();
  try {
    await tratar(pedido('POST', '/api/tarefas', { acao: 'criar', id: 'A-' + crypto.randomUUID(), client: c.id, title: 'x'.repeat(121), owner: ids.cc1, priority: 'Normal', due: '2026-12-31' }, ck.sg), env);
    assert.fail('devia recusar');
  } catch (e) { assert.equal(e.status, 400); assert.match(e.message, /título/i); assert.match(e.message, /120/); }
});

test('B-1: etiquetas que não são texto são ignoradas', async () => {
  const { mk } = await ambiente(tratar);
  const c = await mk({ tags: [{ a: 1 }, 'IVA', 3] });
  assert.ok(!JSON.stringify(c).includes('[object Object]'));
});

test('B-2: nome de ficheiro perde caracteres de controlo', async () => {
  const { validarFicheiro } = await import('../worker/documentos.mjs');
  const f = validarFicheiro('fatura\r\nX-Injetado: 1.pdf', new TextEncoder().encode('%PDF-1.7 a').buffer);
  assert.ok(!/[\x00-\x1f\x7f]/.test(f.nome));
});

test('C1-1: falhas na troca de palavra contam e bloqueiam (equipa)', async () => {
  const { env, ck } = await ambiente(tratar);
  for (let i = 0; i < 5; i++) assert.equal(await falha(tratar(pedido('POST', '/api/auth/palavra', { atual: 'errada-' + i, nova: 'Outra-Palavra-Segura-9' }, ck.sg), env)), 403);
  assert.equal(await falha(tratar(pedido('POST', '/api/auth/confirmar', { palavra: 'Palavra-Segura-123' }, ck.sg), env)), 429);
});

test('C1-4: acesso sem titular responde 422', async () => {
  const { env, ck, mk } = await ambiente(tratar);
  const c = await mk();
  assert.equal(await falha(tratar(pedido('POST', '/api/acessos', { id: 'X-' + crypto.randomUUID(), client: c.id, platform: 'AT', type: 'Portal', state: 'ativo' }, ck.af), env)), 422);
});

test('C1-3: arranque só mostra e-mails da equipa a quem vê a equipa', async () => {
  const { env, ck } = await ambiente(tratar);
  const ver = async (k) => (await (await tratar(pedido('GET', '/api/arranque', null, ck[k]), env)).json()).utilizadores;
  assert.ok((await ver('tc1')).every((u) => u.email === undefined));
  assert.ok((await ver('au')).every((u) => u.email === undefined));
  assert.ok((await ver('sg')).some((u) => u.email));
});

test('B-6: objeto ausente no Supabase (400 com statusCode 404) devolve null, não 503', async () => {
  const { armazenamento } = await import('../worker/armazenamento.mjs');
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ statusCode: '404', error: 'not_found', message: 'Object not found' }), { status: 400, headers: { 'content-type': 'application/json' } });
  try {
    const a = armazenamento({ ARMAZENAMENTO: 'supabase', SUPABASE_URL: 'https://projeto.supabase.co', SUPABASE_STORAGE_KEY: 'sb_secret_teste', SUPABASE_BUCKET: 'homolog' });
    assert.equal(await a.get('c/2026/d.csv'), null);
    globalThis.fetch = async () => new Response(JSON.stringify({ statusCode: '403', error: 'Unauthorized' }), { status: 400 });
    await assert.rejects(a.get('c/2026/d.csv'), { status: 503 });
  } finally { globalThis.fetch = original; }
});
