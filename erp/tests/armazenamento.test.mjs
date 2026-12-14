import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armazenamento } from '../worker/armazenamento.mjs';

test('adaptador privado encaminha gravação, leitura e limpeza ao bucket configurado', async () => {
  const original = globalThis.fetch; const chamadas = [];
  globalThis.fetch = async (url, opts) => { chamadas.push({ url, ...opts }); return new Response('ficticio', { status: 200 }); };
  try {
    const a = armazenamento({ ARMAZENAMENTO: 'supabase', SUPABASE_URL: 'https://projeto.supabase.co', SUPABASE_STORAGE_KEY: 'sb_secret_teste', SUPABASE_BUCKET: 'homolog' });
    await a.put('cliente/2026/a.pdf', new Uint8Array([1]), { httpMetadata: { contentType: 'application/pdf' } });
    assert.equal(await (await a.get('cliente/2026/a.pdf')).body.getReader().read().then(x => new TextDecoder().decode(x.value)), 'ficticio');
    await a.delete('cliente/2026/a.pdf');
    assert.deepEqual(chamadas.map(x => x.method || 'GET'), ['POST', 'GET', 'DELETE']);
    assert.match(chamadas[1].url, /object\/authenticated\/homolog\/cliente\/2026\/a.pdf$/);
    assert.equal(chamadas[0].headers.Authorization, 'Bearer sb_secret_teste');
    assert.ok(chamadas.every(x => x.redirect === 'manual'));
    assert.deepEqual(JSON.parse(chamadas[2].body), { prefixes: ['cliente/2026/a.pdf'] });
  } finally { globalThis.fetch = original; }
});
test('configuração incompleta ou origem insegura falha fechada', () => {
  assert.throws(() => armazenamento({ ARMAZENAMENTO: 'supabase' }), { status: 503 });
  assert.throws(() => armazenamento({ ARMAZENAMENTO: 'supabase', SUPABASE_URL: 'https://malicioso.example', SUPABASE_STORAGE_KEY: 'x', SUPABASE_BUCKET: 'x' }), { status: 503 });
});

test('não encaminha chave para redirecionamento de outro domínio', async () => {
  const original = globalThis.fetch; let chamadas = 0;
  globalThis.fetch = async () => { chamadas++; return new Response(null, { status: 307, headers: { location: 'https://externo.invalid/storage/v1/object/homolog/a' } }); };
  try {
    const a = armazenamento({ ARMAZENAMENTO: 'supabase', SUPABASE_URL: 'https://projeto.supabase.co', SUPABASE_STORAGE_KEY: 'sb_secret_teste', SUPABASE_BUCKET: 'homolog' });
    await assert.rejects(a.get('a'), { status: 503 });
    assert.equal(chamadas, 1);
  } finally { globalThis.fetch = original; }
});
