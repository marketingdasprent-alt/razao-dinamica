// B02: defesa contra contorno do Cloudflare Access (URL workers.dev, versões, pedidos diretos).
// Com ACCESS_AUD e ACCESS_EQUIPA definidos, cada pedido tem de trazer um JWT do Access válido (RS256).
const TTL_MS = 10 * 60 * 1000;
const MIN_RECARGA_MS = 30 * 1000; // kid desconhecido: recarrega as chaves, mas no máximo a cada 30 s
let cache = { url: '', chaves: null, em: 0 };
export const limparCacheAccess = () => { cache = { url: '', chaves: null, em: 0 }; };

const b64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const jsonDe = (s) => JSON.parse(new TextDecoder().decode(b64url(s)));

// Rotas que não passam pelo Access da equipa: formulário do site, portal do cliente e, B7, as páginas e ficheiros estáticos
// (GET/HEAD fora de /api/), sem os quais o cliente do portal nem chega ao ecrã de entrada. Os dados continuam atrás da sessão
// (equipa: Access + sessão; portal: sessão própria).
export const isento = (url, metodo) => (url.pathname === '/api/publico/lead' && ['POST', 'OPTIONS'].includes(metodo)) || url.pathname.startsWith('/api/portal/')
  || (['GET', 'HEAD'].includes(metodo) && !url.pathname.startsWith('/api/'));

export const accessAtivo = (env) => !!(env.ACCESS_AUD && env.ACCESS_EQUIPA);

function equipa(env) {
  const e = String(env.ACCESS_EQUIPA).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  if (!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(e)) throw new Error('ACCESS_EQUIPA inválida');
  return e;
}

async function chaves(url, forcar) {
  const agora = Date.now();
  if (cache.url === url && cache.chaves && (agora - cache.em < TTL_MS) && !(forcar && agora - cache.em > MIN_RECARGA_MS)) return cache.chaves;
  const r = await globalThis.fetch(url, { headers: { accept: 'application/json' } });
  if (!r.ok) throw new Error('certs ' + r.status);
  const { keys } = await r.json();
  if (!Array.isArray(keys)) throw new Error('certs sem keys');
  cache = { url, chaves: new Map(keys.filter((k) => k.kid && k.kty === 'RSA').map((k) => [k.kid, k])), em: agora };
  return cache.chaves;
}

// Devolve true só se o JWT for válido; qualquer falha (incluindo rede) é tratada como recusa.
export async function verificarAccess(req, env) {
  try {
    const token = req.headers.get('cf-access-jwt-assertion') || '';
    const partes = token.split('.');
    if (partes.length !== 3) return false;
    const cab = jsonDe(partes[0]); const p = jsonDe(partes[1]);
    if (cab.alg !== 'RS256' || typeof cab.kid !== 'string') return false;
    const eq = equipa(env); const url = `https://${eq}/cdn-cgi/access/certs`;
    let jwk = (await chaves(url, false)).get(cab.kid);
    if (!jwk) jwk = (await chaves(url, true)).get(cab.kid);
    if (!jwk) return false;
    const chave = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', chave, b64url(partes[2]), new TextEncoder().encode(partes[0] + '.' + partes[1]));
    if (!ok) return false;
    const agora = Math.floor(Date.now() / 1000);
    const aud = Array.isArray(p.aud) ? p.aud : [p.aud];
    if (!aud.includes(env.ACCESS_AUD)) return false;
    if (typeof p.exp !== 'number' || p.exp <= agora) return false;
    if (p.nbf !== undefined && (typeof p.nbf !== 'number' || p.nbf > agora)) return false;
    return p.iss === `https://${eq}`;
  } catch {
    return false;
  }
}
