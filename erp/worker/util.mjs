// Utilitários partilhados: respostas JSON, erros, cripto. Sem dependências, corre no Workers e no Node.
export class Falha extends Error {
  // extra: campos públicos acrescentados à resposta (ex.: { reautenticar: true }).
  constructor(status, mensagem, extra = null) { super(mensagem); this.status = status; this.extra = extra; }
}

export const json = (estado, corpo, cabecalhos = {}) => new Response(JSON.stringify(corpo), {
  status: estado,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cabecalhos },
});

const enc = new TextEncoder();
export const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const deHex = (s) => Uint8Array.from(s.match(/../g) || [], (h) => parseInt(h, 16));
export const aleatorio = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));

// O Workers limita o PBKDF2 a 100 000 iterações; o pepper (segredo do Worker) compensa a diferença.
export const ITERACOES = 100000;
export async function derivar(palavra, sal, pepper, iteracoes = ITERACOES) {
  const chave = await crypto.subtle.importKey('raw', enc.encode(palavra + pepper), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: deHex(sal), iterations: iteracoes }, chave, 256));
}
export async function sha256(texto) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(texto))); }

export function igual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function corpo(req, limite = 65536) {
  if (!(req.headers.get('content-type') || '').startsWith('application/json')) throw new Falha(415, 'Formato inválido.');
  const texto = await req.text();
  if (texto.length > limite) throw new Falha(413, 'Pedido demasiado longo.');
  let valor; try { valor = JSON.parse(texto); } catch { throw new Falha(400, 'Pedido inválido.'); }
  // As rotas desestruturam o corpo: null ou valores soltos dariam 500 (RD-QA-01 C2-1).
  if (!valor || typeof valor !== 'object') throw new Falha(400, 'Pedido inválido.');
  return valor;
}
