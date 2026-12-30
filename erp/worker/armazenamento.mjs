// Armazenamento privado; a autorização por cliente ocorre no Worker antes de cada operação.
import { Falha } from './util.mjs';

// Uma repetição única quando o Supabase está a acordar ou limita (429, 5xx, 544); só para pedidos repetíveis.
async function fetchComRepeticao(url, opcoes) {
  const r = await fetch(url, opcoes);
  if (!(r.status === 429 || r.status >= 500)) return r;
  await new Promise((f) => setTimeout(f, 800));
  return fetch(url, opcoes);
}

export function armazenamento(env) {
  if (env.ARMAZENAMENTO === 'supabase') {
    if (!env.SUPABASE_URL || !env.SUPABASE_STORAGE_KEY || !env.SUPABASE_BUCKET) throw new Falha(503, 'Armazenamento de documentos indisponível.');
    let base;
    try { base = new URL(env.SUPABASE_URL); } catch { throw new Falha(503, 'Armazenamento de documentos indisponível.'); }
    if (base.protocol !== 'https:' || !base.hostname.endsWith('.supabase.co') || base.pathname !== '/') throw new Falha(503, 'Armazenamento de documentos indisponível.');
    const bucket = encodeURIComponent(env.SUPABASE_BUCKET);
    const caminho = (chave) => chave.split('/').map(encodeURIComponent).join('/');
    const headers = () => ({ apikey: env.SUPABASE_STORAGE_KEY, Authorization: `Bearer ${env.SUPABASE_STORAGE_KEY}` });
    const pedir = async (url, opcoes) => {
      let r;
      try {
        r = await fetchComRepeticao(url, { ...opcoes, redirect: 'manual' });
        if ([307, 308].includes(r.status)) {
          const alvo = new URL(r.headers.get('location') || '', url);
          const ref = base.hostname.slice(0, -'.supabase.co'.length);
          const permitido = alvo.protocol === 'https:' && alvo.hostname === `${ref}.storage.supabase.co` && alvo.pathname === new URL(url).pathname && !alvo.search;
          if (!permitido) throw new Falha(503, 'Redirecionamento de armazenamento recusado.');
          r = await fetch(alvo.href, { ...opcoes, redirect: 'error' });
        }
      } catch (e) {
        if (e instanceof Falha) throw e;
        console.error('Falha de ligação ao armazenamento:', e?.name || 'Error');
        throw new Falha(503, 'Armazenamento de documentos indisponível.');
      }
      // O Supabase responde 400 com statusCode "404" no corpo quando o objeto não existe (RD-QA-01 B-6).
      if (r.status === 400) {
        const erro = await r.clone().json().catch(() => null);
        if (String(erro?.statusCode) === '404') return new Response(null, { status: 404 });
      }
      if (!r.ok && r.status !== 404) { console.error('Armazenamento recusou pedido:', r.status); throw new Falha(503, 'Armazenamento de documentos indisponível.'); }
      return r;
    };
    const origem = `https://${base.hostname.slice(0, -'.supabase.co'.length)}.storage.supabase.co/storage/v1/object/`;
    return {
      async put(chave, bytes, opcoes) {
        const info = await pedir(origem.replace('/object/', '/bucket/') + bucket, { headers: headers() });
        const destino = info.ok && await info.json().catch(() => null);
        if (destino?.id !== env.SUPABASE_BUCKET || destino.public !== false)
          throw new Falha(503, 'Não foi possível confirmar o armazenamento privado.');
        const r = await pedir(origem + bucket + '/' + caminho(chave), { method: 'POST', headers: { ...headers(), 'Content-Type': opcoes.httpMetadata.contentType, 'x-upsert': 'false' }, body: bytes });
        if (!r.ok) { console.error('Armazenamento recusou operação:', r.status); throw new Falha(503, 'Armazenamento de documentos indisponível.'); }
      },
      async get(chave) {
        const r = await pedir(origem + 'authenticated/' + bucket + '/' + caminho(chave), { headers: headers() });
        return r.status === 404 ? null : { body: r.body };
      },
      async delete(chave) {
        const r = await pedir(origem + bucket, { method: 'DELETE', headers: { ...headers(), 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [chave] }) });
        // Objeto já inexistente: o resultado pretendido (não existir) está cumprido (404 também vem como 400 com statusCode 404, ver pedir).
        if (!r.ok && r.status !== 404) { console.error('Armazenamento recusou operação:', r.status); throw new Falha(503, 'Armazenamento de documentos indisponível.'); }
      },
    };
  }
  if (env.ARMAZENAMENTO || !env.DOCS) throw new Falha(503, 'Armazenamento de documentos indisponível.');
  return env.DOCS;
}
