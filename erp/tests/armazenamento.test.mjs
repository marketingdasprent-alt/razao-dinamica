import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armazenamento } from '../worker/armazenamento.mjs';

test('adaptador privado encaminha gravação, leitura e limpeza ao bucket configurado', async () => {
  const original = globalThis.fetch; const chamadas = [];
  globalThis.fetch = async (url, opts) => { if (url.endsWith('/bucket/homolog')) return Response.json({id:'homolog',public:false}); chamadas.push({ url, ...opts }); return new Response('ficticio', { status: 200 }); };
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

test('nenhum documento é enviado se o destino é público, errado ou indisponível', async () => {
  const original = globalThis.fetch;
  try {
    const storage = armazenamento({ARMAZENAMENTO:'supabase',SUPABASE_URL:'https://projeto.supabase.co',SUPABASE_STORAGE_KEY:'teste',SUPABASE_BUCKET:'privado'});
    for (const resposta of [Response.json({id:'privado',public:true}),Response.json({id:'outro',public:false}),new Response(null,{status:429})]) {
      const chamadas = [];
      globalThis.fetch = async (url, opts) => { chamadas.push(opts.method || 'GET'); return resposta; };
      await assert.rejects(storage.put('a.pdf',new Uint8Array([1]),{httpMetadata:{contentType:'application/pdf'}}),{status:503});
      // 429 tem uma repetição; nunca chega a enviar o documento.
      assert.deepEqual(chamadas, resposta.status === 429 ? ['GET','GET'] : ['GET']);
    }
  } finally { globalThis.fetch = original; }
});

test('429 ou 544 transitório do Supabase: repete uma vez e o envio segue', async () => {
  const original = globalThis.fetch;
  try {
    const storage = armazenamento({ARMAZENAMENTO:'supabase',SUPABASE_URL:'https://projeto.supabase.co',SUPABASE_STORAGE_KEY:'teste',SUPABASE_BUCKET:'privado'});
    const chamadas = []; let falhou = false;
    globalThis.fetch = async (url, opts) => {
      chamadas.push(opts.method || 'GET');
      if (!opts.method) return Response.json({id:'privado',public:false});
      if (!falhou) { falhou = true; return new Response(null,{status:544}); }
      return new Response('{}',{status:200});
    };
    await storage.put('a.pdf',new Uint8Array([1]),{httpMetadata:{contentType:'application/pdf'}});
    assert.deepEqual(chamadas,['GET','POST','POST']);
  } finally { globalThis.fetch = original; }
});
