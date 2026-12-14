// Armazenamento privado; a autorização por cliente ocorre no Worker antes de cada operação.
import { Falha } from './util.mjs';

export function armazenamento(env) {
  if (env.ARMAZENAMENTO === 'supabase') {
    if (!env.SUPABASE_URL || !env.SUPABASE_STORAGE_KEY || !env.SUPABASE_BUCKET) throw new Falha(503, 'Armazenamento de documentos indisponível.');
    let base;
    try { base = new URL(env.SUPABASE_URL); } catch { throw new Falha(503, 'Armazenamento de documentos indisponível.'); }
    if (base.protocol !== 'https:' || !base.hostname.endsWith('.supabase.co') || base.pathname !== '/') throw new Falha(503, 'Armazenamento de documentos indisponível.');
    const bucket = encodeURIComponent(env.SUPABASE_BUCKET);
    const caminho = (chave) => chave.split('/').map(encodeURIComponent).join('/');
    const headers = () => ({ apikey: env.SUPABASE_STORAGE_KEY, ...(env.SUPABASE_STORAGE_KEY.startsWith('sb_secret_') ? {} : { Authorization: `Bearer ${env.SUPABASE_STORAGE_KEY}` }) });
    const pedir = async (url, opcoes) => {
      let r; try { r = await fetch(url, { ...opcoes, redirect: 'error' }); } catch { throw new Falha(503, 'Armazenamento de documentos indisponível.'); }
      if (!r.ok && r.status !== 404) throw new Falha(503, 'Armazenamento de documentos indisponível.');
      return r;
    };
    const origem = base.origin + '/storage/v1/object/';
    return {
      async put(chave, bytes, opcoes) {
        const r = await pedir(origem + bucket + '/' + caminho(chave), { method: 'POST', headers: { ...headers(), 'Content-Type': opcoes.httpMetadata.contentType, 'x-upsert': 'false' }, body: bytes });
        if (!r.ok) throw new Falha(503, 'Armazenamento de documentos indisponível.');
      },
      async get(chave) {
        const r = await pedir(origem + 'authenticated/' + bucket + '/' + caminho(chave), { headers: headers() });
        return r.status === 404 ? null : { body: r.body };
      },
      async delete(chave) {
        const r = await pedir(origem + bucket, { method: 'DELETE', headers: { ...headers(), 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [chave] }) });
        if (!r.ok) throw new Falha(503, 'Armazenamento de documentos indisponível.');
      },
    };
  }
  if (env.ARMAZENAMENTO || !env.DOCS) throw new Falha(503, 'Armazenamento de documentos indisponível.');
  return env.DOCS;
}
