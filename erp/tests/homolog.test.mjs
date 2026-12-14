import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/index.mjs';

test('homologação não aceita formulário público e impede indexação', async () => {
  const env = { HOMOLOGACAO: '1', ASSETS: { fetch: async () => new Response('login') } };
  const r = await worker.fetch(new Request('https://homolog.test/api/publico/lead', { method: 'POST' }), env);
  assert.equal(r.status, 404);
  assert.match(r.headers.get('x-robots-tag'), /noindex/);
  const pagina = await worker.fetch(new Request('https://homolog.test/'), env);
  assert.equal(pagina.status, 200);
  assert.match(pagina.headers.get('x-robots-tag'), /noindex/);
});
