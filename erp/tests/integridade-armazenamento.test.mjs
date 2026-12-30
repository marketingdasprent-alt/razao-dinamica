// RD-INTEGRITY-001: objetos órfãos no armazenamento e conflitos de concorrência sem rasto fantasma.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './_helpers.mjs';
import { guardar, validarFicheiro, reconciliarPendentes } from '../worker/documentos.mjs';
import { tratar } from '../worker/index.mjs';
import { origem } from './_helpers.mjs';

const r2 = () => { const m = new Map(); return { m, falhaApagar: false, put: async (k, v) => { m.set(k, v); }, get: async (k) => (m.has(k) ? { body: m.get(k) } : null),
  delete: async function (k) { if (this.falhaApagar) throw Error('r2 indisponível'); m.delete(k); } }; };
const PDF = (t) => new TextEncoder().encode('%PDF-1.7 ' + t);
const quebrarLote = (db) => ({ ...db, batch: async () => { throw Error('d1 indisponível'); } });

async function cena() {
  const a = await ambiente(); a.env.DOCS = r2(); const c = await a.mk();
  const f = validarFicheiro('razao_dinamica_iva_12_26.pdf', PDF('x' + Math.random()));
  const r = { cliente: c.id, ano: 2026, rotulo: 'IVA', pasta: 'Fiscal', mes: 12, trimestre: null };
  return { ...a, f, r, c };
}
const pendentes = async (db) => (await db.prepare('SELECT chave FROM armazenamento_pendente').all()).results;

test('falha da base com limpeza do armazenamento a funcionar: sem objeto e sem pendência', async () => {
  const { env, f, r } = await cena();
  await assert.rejects(guardar(quebrarLote(env.DB), env, { f, r, criadoPor: 'x' }), /d1 indisponível/);
  assert.equal(env.DOCS.m.size, 0); assert.deepEqual(await pendentes(env.DB), []);
});

test('falha da base e da limpeza: fica pendente e a reconciliação apaga o objeto órfão', async () => {
  const { env, f, r } = await cena();
  env.DOCS.falhaApagar = true;
  await assert.rejects(guardar(quebrarLote(env.DB), env, { f, r, criadoPor: 'x' }), /d1 indisponível/);
  assert.equal(env.DOCS.m.size, 1); assert.equal((await pendentes(env.DB)).length, 1);
  // Ainda recente: não mexe (pode ser um upload a decorrer).
  assert.deepEqual(await reconciliarPendentes(env.DB, env), { apagados: 0, mantidos: 0, analisados: 0 });
  // Armazenamento ainda em baixo: mantém a pendência.
  const depois = Date.now() + 3600e3;
  assert.equal((await reconciliarPendentes(env.DB, env, { agora: depois })).mantidos, 1); assert.equal((await pendentes(env.DB)).length, 1);
  env.DOCS.falhaApagar = false;
  assert.equal((await reconciliarPendentes(env.DB, env, { agora: depois })).apagados, 1);
  assert.equal(env.DOCS.m.size, 0); assert.deepEqual(await pendentes(env.DB), []);
});

test('sucesso: documento criado, pendência retirada no mesmo lote', async () => {
  const { env, f, r } = await cena();
  const u = await env.DB.prepare('SELECT id FROM utilizadores LIMIT 1').first();
  const id = await guardar(env.DB, env, { f, r, criadoPor: u.id });
  assert.ok(id); assert.equal(env.DOCS.m.size, 1); assert.deepEqual(await pendentes(env.DB), []);
});

test('reconciliação nunca apaga um objeto que já tem documento', async () => {
  const { env, f, r } = await cena();
  const id = await guardar(env.DB, env, { f, r, criadoPor: (await env.DB.prepare('SELECT id FROM utilizadores LIMIT 1').first()).id });
  const d = await env.DB.prepare('SELECT chave FROM documentos WHERE id = ?').bind(id).first();
  await env.DB.prepare('INSERT INTO armazenamento_pendente (chave, criado_em) VALUES (?,?)').bind(d.chave, 1).run();
  const rr = await reconciliarPendentes(env.DB, env);
  assert.equal(rr.apagados, 0); assert.equal(env.DOCS.m.size, 1); assert.deepEqual(await pendentes(env.DB), []);
});

test('concorrência: duas edições da mesma versão, só uma passa e a perdedora não deixa auditoria', async () => {
  const { env, ck, c } = await cena();
  const enviar = (cliente) => tratar(new Request(origem + '/api/clientes', { method: 'POST', headers: { origin: origem, cookie: ck.sg, 'content-type': 'application/json' }, body: JSON.stringify({ cliente }) }), env);
  const n0 = (await env.DB.prepare("SELECT COUNT(*) n FROM auditoria WHERE acao = 'cliente.alterado'").first()).n;
  const [a, b] = await Promise.all([enviar({ ...c, phone: '911111111' }), enviar({ ...c, phone: '922222222' })].map((p) => p.catch((e) => ({ status: e.status }))));
  const estados = [a.status, b.status].sort();
  assert.deepEqual(estados, [200, 409]);
  const n1 = (await env.DB.prepare("SELECT COUNT(*) n FROM auditoria WHERE acao = 'cliente.alterado'").first()).n;
  assert.equal(n1 - n0, 1);
});

test('F3: envio gravado sem confirmação e limpeza indisponível preservam a chave para reconciliação', async () => {
  const { env, f, r } = await cena();
  const gravar = env.DOCS.put;
  env.DOCS.put = async (...args) => { await gravar(...args); throw Error('sem confirmação'); };
  env.DOCS.falhaApagar = true;
  await assert.rejects(guardar(env.DB, env, { f, r, criadoPor: 'x' }), /sem confirmação/);
  assert.equal(env.DOCS.m.size, 1);
  assert.deepEqual((await pendentes(env.DB)).map(p => p.chave), [...env.DOCS.m.keys()]);
  env.DOCS.falhaApagar = false;
  await reconciliarPendentes(env.DB, env, { agora: Date.now() + 3600e3 });
  assert.equal(env.DOCS.m.size, 0);
  assert.deepEqual(await pendentes(env.DB), []);
});
