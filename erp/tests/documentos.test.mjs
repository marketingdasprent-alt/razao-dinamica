// Carregamento de documentos: separação pelo nome, formatos, duplicados, carteira e descarga auditada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, falha, origem } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';

// R2 simulado em memória.
const r2 = () => { const m = new Map(); return { m, put: async (k, v) => { m.set(k, v); }, get: async (k) => (m.has(k) ? { body: m.get(k) } : null), delete: async (k) => { m.delete(k); } }; };
const PDF = (txt = 'a') => new TextEncoder().encode('%PDF-1.7 ' + txt);
const enviar = (env, ck, nome, bytes) => tratar(new Request(origem + '/api/documentos/carregar', {
  method: 'POST', headers: { origin: origem, cookie: ck, 'content-type': 'application/octet-stream', 'x-nome': encodeURIComponent(nome) }, body: bytes,
}), env);

test('separa pelo nome, guarda no R2 e lista na carteira', async () => {
  const { env, ck, mk, api } = await ambiente(); env.DOCS = r2();
  const c = await mk({ name: 'Razão Dinâmica, Lda' });
  const prev = await api('POST', '/api/documentos/classificar', { nomes: ['razao_dinamica_iva_12_26.pdf', 'scan.pdf'] }, 'sg');
  assert.equal(prev.ficheiros[0].cliente, c.id);
  assert.ok(prev.ficheiros[1].erro);
  const r = await (await enviar(env, ck.sg, 'razao_dinamica_iva_12_26.pdf', PDF())).json();
  assert.equal(r.documento.client, c.id);
  assert.equal(r.documento.pasta, 'Fiscal');
  assert.equal(r.documento.period, '12/2026');
  assert.equal(env.DOCS.m.size, 1);
  assert.equal((await api('GET', '/api/arranque', null, 'tc1')).documentos.length, 1);
  assert.equal((await api('GET', '/api/arranque', null, 'tc2')).documentos.length, 0);
  const d = await tratar(new Request(origem + '/api/documentos/ficheiro?id=' + r.documento.id, { headers: { cookie: ck.cc1 } }), env);
  assert.match(d.headers.get('content-disposition'), /^attachment/);
  assert.equal(await falha(tratar(new Request(origem + '/api/documentos/ficheiro?id=' + r.documento.id, { headers: { cookie: ck.tc2 } }), env)), 404);
});

test('recusa formato falso, duplicado, nome fora da convenção, auditor e carteira alheia', async () => {
  const { env, ck, mk } = await ambiente(); env.DOCS = r2();
  await mk({ name: 'Razão Dinâmica, Lda' });
  assert.equal(await falha(enviar(env, ck.sg, 'razao_dinamica_iva_12_26.pdf', new TextEncoder().encode('<html>'))), 415);
  assert.equal(await falha(enviar(env, ck.sg, 'razao_dinamica_iva_12_26.exe', PDF())), 415);
  assert.equal(await falha(enviar(env, ck.sg, 'scan0001.pdf', PDF())), 422);
  assert.equal((await enviar(env, ck.sg, 'razao_dinamica_iva_12_26.pdf', PDF())).status, 200);
  assert.equal(await falha(enviar(env, ck.sg, 'razao_dinamica_iva_11_26.pdf', PDF())), 409);
  assert.equal(await falha(enviar(env, ck.au, 'razao_dinamica_iva_10_26.pdf', PDF('b'))), 403);
  assert.equal(await falha(enviar(env, ck.tc2, 'razao_dinamica_iva_10_26.pdf', PDF('c'))), 422); // cliente fora da carteira não é encontrado
  assert.equal(env.DOCS.m.size, 1);
});

test('sem R2 (env.DOCS) responde 503 com mensagem clara ao carregar e descarregar', async () => {
  const { env, ck, mk } = await ambiente(); env.DOCS = r2();
  await mk({ name: 'Razão Dinâmica, Lda' });
  const d = (await (await enviar(env, ck.sg, 'razao_dinamica_iva_12_26.pdf', PDF())).json()).documento;
  delete env.DOCS;
  const r = await (await import('../worker/index.mjs')).default.fetch(new Request(origem + '/api/documentos/carregar', {
    method: 'POST', headers: { origin: origem, cookie: ck.sg, 'content-type': 'application/octet-stream', 'x-nome': 'razao_dinamica_iva_11_26.pdf' }, body: PDF('z'),
  }), env);
  assert.equal(r.status, 503);
  assert.equal((await r.json()).erro, 'Armazenamento de documentos indisponível.');
  assert.equal(await falha(tratar(new Request(origem + '/api/documentos/ficheiro?id=' + d.id, { headers: { cookie: ck.sg } }), env)), 503);
});
