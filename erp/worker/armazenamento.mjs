// Armazenamento privado; a autorização por cliente ocorre no Worker antes de cada operação.
import { Falha } from './util.mjs';

export function armazenamento(env) {
  if (env.ARMAZENAMENTO === 'supabase') {
    if (!env.SUPABASE_URL || !env.SUPABASE_STORAGE_KEY || !env.SUPABASE_BUCKET) throw new Falha(503, env.HOMOLOGACAO === '1' ? 'Configuração de armazenamento incompleta.' : 'Armazenamento de documentos indisponível.');
    let base;
    try { base = new URL(env.SUPABASE_URL); } catch { throw new Falha(503, 'Armazenamento de documentos indisponível.'); }
    if (base.protocol !== 'https:' || !base.hostname.endsWith('.supabase.co') || base.pathname !== '/') throw new Falha(503, 'Armazenamento de documentos indisponível.');
    const bucket = encodeURIComponent(env.SUPABASE_BUCKET);
    const caminho = (chave) => chave.split('/').map(encodeURIComponent).join('/');
    const headers = () => ({ apikey: env.SUPABASE_STORAGE_KEY, Authorization: `Bearer ${env.SUPABASE_STORAGE_KEY}` });
    const pedir = async (url, opcoes) => {
      let r;
      try {
        r = await fetch(url, { ...opcoes, redirect: 'manual' });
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
      if (!r.ok && r.status !== 404) { const resposta = await r.clone().text(); let erro = ''; try { erro = String(JSON.parse(resposta).error || JSON.parse(resposta).code || JSON.parse(resposta).message || ''); } catch {} const tipo = /api key|jwt|token/i.test(resposta) ? 'credencial' : /bucket/i.test(resposta) ? 'bucket' : /size|large/i.test(resposta) ? 'tamanho' : /^[a-zA-Z0-9_ ,.:()'-]{1,100}$/.test(erro) && !erro.includes(env.SUPABASE_STORAGE_KEY) ? erro : 'outro'; let saude = 0; try { saude = (await fetch(base.origin + '/storage/v1/status', { redirect: 'manual' })).status; } catch {} const pistas = [...resposta.matchAll(/authorization|headers|cloudflare|1000|1042|1014|redirect|missing|invalid|bucket|mime|size|apikey/gi)].map(x => x[0]).slice(0, 8).join(','); console.error('Armazenamento recusou pedido:', r.status, tipo, pistas); throw new Falha(503, env.HOMOLOGACAO === '1' ? `Armazenamento indisponível (HTTP ${r.status}, ${tipo}, ${pistas}, tipo ${r.headers.get('content-type') || 'ausente'}, tamanho ${resposta.length}, saude ${saude}, chave ${env.SUPABASE_STORAGE_KEY.startsWith('sb_secret_') ? 'secret' : env.SUPABASE_STORAGE_KEY.startsWith('eyJ') ? 'jwt' : env.SUPABASE_STORAGE_KEY.trim().startsWith('sb_secret_') ? 'secret-com-espacos' : env.SUPABASE_STORAGE_KEY.includes('sb_secret_') ? 'secret-com-texto-extra' : env.SUPABASE_STORAGE_KEY.startsWith('sb_publishable_') ? 'publica' : 'outro'}).` : 'Armazenamento de documentos indisponível.'); }
      return r;
    };
    const origem = `https://${base.hostname.slice(0, -'.supabase.co'.length)}.storage.supabase.co/storage/v1/object/`;
    return {
      async put(chave, bytes, opcoes) {
        const r = await pedir(origem + bucket + '/' + caminho(chave), { method: 'POST', headers: { ...headers(), 'Content-Type': opcoes.httpMetadata.contentType, 'x-upsert': 'false' }, body: bytes });
        if (!r.ok) { console.error('Armazenamento recusou operação:', r.status); throw new Falha(503, env.HOMOLOGACAO === '1' ? `Armazenamento indisponível (HTTP ${r.status}).` : 'Armazenamento de documentos indisponível.'); }
      },
      async get(chave) {
        const r = await pedir(origem + 'authenticated/' + bucket + '/' + caminho(chave), { headers: headers() });
        return r.status === 404 ? null : { body: r.body };
      },
      async delete(chave) {
        const r = await pedir(origem + bucket, { method: 'DELETE', headers: { ...headers(), 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [chave] }) });
        if (!r.ok) { console.error('Armazenamento recusou operação:', r.status); throw new Falha(503, env.HOMOLOGACAO === '1' ? `Armazenamento indisponível (HTTP ${r.status}).` : 'Armazenamento de documentos indisponível.'); }
      },
    };
  }
  if (env.ARMAZENAMENTO || !env.DOCS) throw new Falha(503, 'Armazenamento de documentos indisponível.');
  return env.DOCS;
}
