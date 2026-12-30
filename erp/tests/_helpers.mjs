// Ambiente de teste partilhado: D1 simulada sobre node:sqlite e utilizadores de cada perfil.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { tratar } from '../worker/index.mjs';
import { criarUtilizador } from '../worker/auth.mjs';

export function d1() {
  const s = new DatabaseSync(':memory:'); s.exec('PRAGMA foreign_keys = ON');
  for (const f of readdirSync(new URL('../migrations/', import.meta.url)).sort()) s.exec(readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8'));
  const ops = (sql, a) => ({
    first: async () => s.prepare(sql).get(...a) ?? null,
    all: async () => ({ results: s.prepare(sql).all(...a) }),
    run: async () => { const r = s.prepare(sql).run(...a); return { meta: { changes: Number(r.changes) } }; },
  });
  return { prepare: (sql) => ({ ...ops(sql, []), bind: (...a) => ({ ...ops(sql, a), _sql: sql, _a: a }) }),
    batch: async (l) => { s.exec('BEGIN'); try { for (const x of l) s.prepare(x._sql).run(...x._a); s.exec('COMMIT'); } catch (e) { s.exec('ROLLBACK'); throw e; } } };
}
export const origem = 'http://x.test';
export const pedido = (m, c, b, ck) => new Request(origem + c, { method: m, headers: { origin: origem, 'content-type': 'application/json', ...(ck ? { cookie: ck } : {}) }, body: b ? JSON.stringify(b) : undefined });
export const falha = async (p) => { try { await p; } catch (e) { return e.status; } return 0; };
export async function ambiente() {
  const DB = d1(); const env = { DB, PEPPER: 'p', CHAVE_COFRE: 'ab'.repeat(32) }; const ids = {}; const ck = {};
  for (const [k, perfil] of [['sg', 'SG'], ['cc1', 'CC'], ['cc2', 'CC'], ['tc1', 'TC'], ['tc2', 'TC'], ['af', 'AF'], ['ad', 'AD'], ['au', 'AU']]) ids[k] = await criarUtilizador(DB, 'p', { email: k + '@t.pt', nome: 'Pessoa ' + k, perfil, palavra: 'Palavra-Segura-123', deveMudar: false });
  for (const k of Object.keys(ids)) ck[k] = (await tratar(pedido('POST', '/api/auth/entrar', { email: k + '@t.pt', palavra: 'Palavra-Segura-123' }), env)).headers.get('set-cookie').split(';')[0];
  const mk = async (extra) => (await (await tratar(pedido('POST', '/api/clientes', { cliente: { name: 'Cliente', nif: '501442600', type: 'Coletiva', status: 'Ativo', regime: 'mensal', firstMonth: '2024-01', cc: ids.cc1, tc: ids.tc1, tags: [], ...extra } }, ck.sg), env)).json()).cliente;
  const api = async (m, c, b, k) => (await tratar(pedido(m, c, b, ck[k]), env)).json();
  return { env, ids, ck, mk, api };
}
// C1: reautenticação da sessão (B03), exigida antes de revelar credenciais do cofre.
export const confirmar = (env, ck, palavra = 'Palavra-Segura-123') => tratar(pedido('POST', '/api/auth/confirmar', { palavra }, ck), env);
// Ações sensíveis da equipa (criar conta, repor palavra, mudar cargo) pedem confirmação da palavra-passe (A1).
// Os testes confirmam antes de montar o cenário e esquecem a confirmação depois, para não mascarar os testes de reautenticação.
export const confirmarTodos = async (env, ck) => { for (const k of Object.keys(ck)) await confirmar(env, ck[k]); };
export const esquecerConfirmacoes = (env) => env.DB.prepare('UPDATE sessoes SET reautenticada_ate = NULL').run();
export async function ambienteConfirmado() { const a = await ambiente(); await confirmarTodos(a.env, a.ck); return a; }
// A2: leads exigem leads.gerir. Os testes dos leads concedem-na ao cargo Administrativo (o Administrador tem-na sempre).
export async function ambienteLeads() {
  const a = await ambienteConfirmado();
  await a.env.DB.prepare("UPDATE cargos SET permissoes = json_insert(permissoes, '$[#]', 'leads.gerir') WHERE id IN ('administrativo', 'legado-cc')").run();
  return a;
}
