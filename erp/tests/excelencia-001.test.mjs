// RD-EXCELLENCE-001: regressões das correções INT-03 (índices e retenção), INT-04 (portal) e A11Y-01 (títulos).
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ambiente, pedido, falha } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';
import { purgar } from '../worker/auditoria.mjs';

const plano = async (db, sql) => (await db.prepare('EXPLAIN QUERY PLAN ' + sql).all()).results.map((r) => r.detail).join(' | ');

test('INT-03: o registo de ações usa índices em vez de varrer a tabela', async () => {
  const { env } = await ambiente();
  assert.match(await plano(env.DB, 'SELECT * FROM auditoria ORDER BY em DESC LIMIT 500'), /USING (COVERING )?INDEX auditoria_em/);
  assert.match(await plano(env.DB, "SELECT 1 FROM auditoria WHERE utilizador = 'x' AND acao = 'cofre.anomalia' AND em > 1"), /USING (COVERING )?INDEX auditoria_util_acao_em/);
});

test('INT-03: retenção só atua com prazo configurado (>= 90 dias) e só apaga o que passou do prazo', async () => {
  const { env } = await ambiente();
  const agora = Date.now(); const dia = 86400000;
  await env.DB.prepare('INSERT INTO auditoria (em,acao) VALUES (?,?),(?,?)').bind(agora - 800 * dia, 'velha', agora - dia, 'recente').run();
  const antes = (await env.DB.prepare('SELECT COUNT(*) n FROM auditoria').first()).n;
  assert.deepEqual(await purgar(env.DB, {}), { apagadas: 0, ativa: false });
  assert.deepEqual(await purgar(env.DB, { AUDITORIA_RETENCAO_DIAS: '7' }), { apagadas: 0, ativa: false });
  assert.equal((await env.DB.prepare('SELECT COUNT(*) n FROM auditoria').first()).n, antes);
  const r = await purgar(env.DB, { AUDITORIA_RETENCAO_DIAS: '730' }, agora);
  assert.equal(r.apagadas, 1);
  assert.equal((await env.DB.prepare("SELECT COUNT(*) n FROM auditoria WHERE acao='recente'").first()).n, 1);
});

test('INT-04: sessão do portal termina por inatividade (1 h) e continua válida em uso normal', async () => {
  const { env, ck, mk } = await ambiente();
  const c = await mk();
  const r0 = await tratar(pedido('POST', '/api/portal-contas', { cliente: c.id, nome: 'Contacto', email: 'portal@t.pt' }, ck.sg), env);
  assert.equal(r0.status, 201);
  const { palavra } = await r0.json();
  const r = await tratar(pedido('POST', '/api/portal/entrar', { email: 'portal@t.pt', palavra }), env);
  const cookie = r.headers.get('set-cookie').split(';')[0];
  await tratar(pedido('POST', '/api/portal/palavra', { atual: palavra, nova: 'Nova-Palavra-Cliente-42' }, cookie), env);
  assert.equal((await tratar(pedido('GET', '/api/portal/resumo', null, cookie), env)).status, 200);
  await env.DB.prepare('UPDATE portal_sessoes SET ultimo_uso = ?').bind(Date.now() - 30 * 60000).run();
  assert.equal((await tratar(pedido('GET', '/api/portal/resumo', null, cookie), env)).status, 200, '30 min de pausa ainda vale');
  await env.DB.prepare('UPDATE portal_sessoes SET ultimo_uso = ?').bind(Date.now() - 2 * 3600 * 1000).run();
  assert.equal(await falha(tratar(pedido('GET', '/api/portal/resumo', null, cookie), env)), 401, 'sessão inativa recusada');
});

test('INT-04: 20 falhas do mesmo IP bloqueiam novas tentativas no portal', async () => {
  const { env } = await ambiente();
  const ped = (i) => new Request('http://x.test/api/portal/entrar', { method: 'POST', headers: { origin: 'http://x.test', 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9' }, body: JSON.stringify({ email: 'n' + i + '@t.pt', palavra: 'errada' }) });
  for (let i = 0; i < 20; i++) assert.equal(await falha(tratar(ped(i), env)), 401);
  assert.equal(await falha(tratar(ped(99), env)), 429);
});

test('A11Y-01: a interface normaliza os níveis de título sem saltos', () => {
  const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');
  assert.match(app, /const niveisTitulos = \(\) =>/);
  assert.match(app, /Math\.min\(nat, ant \+ 1\)/);
  assert.match(app, /new MutationObserver\(\(\) => \{ if \(niveisPendente\)/);
});

test('UX-001 (reclassificado): sem clientes.editar o servidor recusa guardar; o Administrativo, que tem a permissão, guarda', async () => {
  const { env, ck, mk } = await ambiente(); const c = await mk();
  const guardar = (k) => tratar(pedido('POST', '/api/clientes', { cliente: { ...c, name: 'Alterado ' + k } }, ck[k]), env);
  for (const k of ['au', 'tc1']) assert.equal(await falha(guardar(k)), 403, k + ' não edita');
  assert.equal((await tratar(pedido('POST', '/api/clientes', { cliente: { ...c, ver: c.ver, name: 'Alterado af' } }, ck.af), env)).status < 300, true);
});
