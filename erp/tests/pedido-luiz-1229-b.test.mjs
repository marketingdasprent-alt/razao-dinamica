// Pedido de 29/12 (segunda ronda): A3 registos de leads, B2 palavra repetida, M1 regime só na carteira, M3 paginação, M4 auditoria imutável.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambienteConfirmado, ambienteLeads, pedido } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';

const st = async (p) => { try { return (await p).status; } catch (e) { return e.status; } };
const post = (env, ck, c, b) => tratar(pedido('POST', c, b, ck), env);
const get = (env, ck, c) => tratar(pedido('GET', c, null, ck), env);

test('B2: a nova palavra-passe não pode ser igual à atual', async () => {
  const { env, ck } = await ambienteConfirmado();
  const atual = 'Palavra-Segura-123';
  assert.equal(await st(post(env, ck.af, '/api/auth/palavra', { atual, nova: atual })), 422);
  assert.equal(await st(post(env, ck.af, '/api/auth/palavra', { atual, nova: 'Outra-Palavra-98765' })), 200);
});

test('M1: confirmar o regime de IVA só de clientes da própria carteira', async () => {
  const { env, ck, mk, ids } = await ambienteConfirmado();
  const c = await mk({ cc: ids.cc1, tc: ids.tc1 });
  await env.DB.prepare('UPDATE clientes SET regime_por_definir = 1 WHERE id = ?').bind(c.id).run();
  await env.DB.prepare("UPDATE cargos SET permissoes = json_insert(permissoes,'$[#]','obrigacoes.regras') WHERE id = 'contabilista' AND permissoes NOT LIKE '%obrigacoes.regras%'").run();
  const fora = await st(post(env, ck.cc2, '/api/obrigacoes/regime/confirmar', { cliente: c.id }));
  assert.ok([403, 404].includes(fora), 'fora da carteira: ' + fora);
  assert.equal((await env.DB.prepare('SELECT regime_por_definir r FROM clientes WHERE id = ?').bind(c.id).first()).r, 1);
});

test('M3: listas longas vêm por páginas de 500, só da carteira, e /api/pagina devolve as seguintes', async () => {
  const { env, ck, mk, ids } = await ambienteConfirmado();
  const c = await mk({}); const agora = Date.now();
  const lote = [];
  for (let i = 0; i < 520; i++) lote.push(env.DB.prepare("INSERT INTO contactos (id,cliente,canal,tipo,categoria,assunto,nota,estado,autor,em,ver,atualizado_em) VALUES (?,?,'telefone','contacto','nota',?,'','resolvido',?,?,1,?)").bind('k' + i, c.id, 'Registo ' + i, ids.sg, agora - i, agora));
  await env.DB.batch(lote);
  const arr = await (await get(env, ck.sg, '/api/arranque')).json();
  assert.equal(arr.contactos.length, 500);
  assert.equal(arr.mais.contactos, true);
  assert.equal(arr.mais.pedidos, false);
  const p2 = await (await get(env, ck.sg, '/api/pagina?tipo=contactos&pagina=2')).json();
  assert.equal(p2.itens.length, 20); assert.equal(p2.mais, false);
  assert.equal(new Set([...arr.contactos, ...p2.itens].map((x) => x.id)).size, 520);
  assert.equal(await st(get(env, ck.sg, '/api/pagina?tipo=utilizadores&pagina=2')), 400);
});

test('M4: o registo de ações não se altera nem se apaga (só linhas com mais de 90 dias)', async () => {
  const { env } = await ambienteConfirmado();
  const db = env.DB;
  await db.prepare("INSERT INTO auditoria (em, acao) VALUES (?, 'teste.recente')").bind(Date.now()).run();
  await assert.rejects(db.prepare("UPDATE auditoria SET acao = 'x' WHERE acao = 'teste.recente'").run(), /não pode ser alterado/);
  await assert.rejects(db.prepare("DELETE FROM auditoria WHERE acao = 'teste.recente'").run(), /antes de 90 dias/);
  await db.prepare("INSERT INTO auditoria (em, acao) VALUES (?, 'teste.antigo')").bind(Date.now() - 100 * 86400000).run();
  await db.prepare("DELETE FROM auditoria WHERE acao = 'teste.antigo'").run();
});

test('A3: a lista de leads traz os registos de cada lead sem pedir um a um', async () => {
  const { env, ck } = await ambienteLeads();
  const r = await post(env, ck.sg, '/api/leads', { acao: 'criar', lead: { nome: 'Ana Teste', empresa: 'Teste, Lda', email: 'ana@teste.pt', servico: 'IRS' } });
  assert.equal(r.status, 200);
  const l = (await (await get(env, ck.sg, '/api/arranque')).json()).leads;
  assert.equal(l.length, 1); assert.ok(Array.isArray(l[0].registos));
});
