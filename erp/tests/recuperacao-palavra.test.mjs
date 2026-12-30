// Item 3 (pedido de 29/12): recuperação de palavra-passe por e-mail na equipa e no portal. Dados fictícios, sem rede.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambienteConfirmado, pedido } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';
import { sha256 } from '../worker/util.mjs';

const st = async (p) => { try { return (await p).status; } catch (e) { return e.status; } };
const post = (env, c, b, ck, ip) => { const r = pedido('POST', c, b, ck); if (ip) r.headers.set('cf-connecting-ip', ip); return tratar(r, env); };
const NOVA = 'Nova-Palavra-98765';
const caixa = (env) => { env.EMAIL_ENSAIO_CAIXA = '1'; env.URL_BASE = 'https://erp.ficticio.test'; return env; };
const tokenDe = async (env, para) => {
  const m = await env.DB.prepare("SELECT corpo FROM emails_fila WHERE tipo = 'recuperacao' AND para = ? ORDER BY criado_em DESC, rowid DESC LIMIT 1").bind(para).first();
  return m?.corpo.match(/token=([0-9a-f]{64})/)?.[1];
};
async function comPortal() {
  const a = await ambienteConfirmado(); caixa(a.env); const c = await a.mk({});
  const r = await post(a.env, '/api/portal-contas', { cliente: c.id, email: 'contacto@cliente.test', nome: 'Contacto Fictício' }, a.ck.sg);
  const { palavra } = await r.json();
  return { ...a, c, palavraPortal: palavra };
}

test('equipa: pedido devolve resposta genérica igual para conta existente, inexistente, inativa e e-mail inválido', async () => {
  const { env, ids } = await ambienteConfirmado(); caixa(env);
  await env.DB.prepare("UPDATE utilizadores SET ativo = 0 WHERE id = ?").bind(ids.au).run();
  const corpos = [];
  for (const email of ['af@t.pt', 'ninguem@t.pt', 'au@t.pt', 'isto-nao-e-email', '', undefined, 42]) {
    const r = await post(env, '/api/auth/recuperar', { email }); assert.equal(r.status, 200, String(email)); corpos.push(await r.text());
  }
  assert.equal(new Set(corpos).size, 1, 'respostas idênticas');
  const filas = await env.DB.prepare("SELECT para FROM emails_fila WHERE tipo = 'recuperacao'").all();
  assert.deepEqual(filas.results.map((x) => x.para), ['af@t.pt'], 'só a conta ativa recebe e-mail');
  assert.doesNotMatch(corpos[0], /af@t\.pt|[0-9a-f]{64}/);
});

test('equipa: fluxo completo, token de uso único, nova palavra funciona e a antiga deixa de funcionar', async () => {
  const { env, ck } = await ambienteConfirmado(); caixa(env);
  await post(env, '/api/auth/recuperar', { email: 'AF@t.pt ' });
  const token = await tokenDe(env, 'af@t.pt'); assert.ok(token, 'ligação na caixa de ensaio');
  const m = await env.DB.prepare("SELECT corpo, estado FROM emails_fila WHERE tipo='recuperacao'").first();
  assert.equal(m.estado, 'simulado'); assert.match(m.corpo, /^.*https:\/\/erp\.ficticio\.test\/#\/s02-redefinir-palavra\?tipo=equipa&token=/m);
  const t = await env.DB.prepare('SELECT * FROM recuperacoes').first();
  assert.equal(t.token_hash, await sha256(token)); assert.notEqual(t.token_hash, token, 'só o hash fica guardado');
  assert.equal(await st(post(env, '/api/auth/recuperar/concluir', { token, nova: NOVA })), 200);
  assert.equal(await st(post(env, '/api/auth/recuperar/concluir', { token, nova: NOVA + '1' })), 400, 'reutilização');
  assert.equal(await st(post(env, '/api/auth/entrar', { email: 'af@t.pt', palavra: 'Palavra-Segura-123' })), 401);
  assert.equal(await st(post(env, '/api/auth/entrar', { email: 'af@t.pt', palavra: NOVA })), 200);
  assert.equal(await st(tratar(pedido('GET', '/api/auth/eu', null, ck.af), env)), 401, 'sessão antiga terminada');
  assert.ok(await env.DB.prepare("SELECT 1 FROM auditoria WHERE acao = 'palavra.recuperada'").first());
  const rasto = JSON.stringify((await env.DB.prepare('SELECT * FROM auditoria').all()).results);
  assert.ok(!rasto.includes(token), 'o token nunca vai para a auditoria');
});

test('equipa: token inválido, expirado, de outro tipo, palavra fraca ou igual à atual', async () => {
  const { env } = await ambienteConfirmado(); caixa(env);
  await post(env, '/api/auth/recuperar', { email: 'sg@t.pt' });
  const token = await tokenDe(env, 'sg@t.pt');
  for (const t of ['', 'abc', 'x'.repeat(64), '0'.repeat(64), undefined, 5, { a: 1 }]) assert.equal(await st(post(env, '/api/auth/recuperar/concluir', { token: t, nova: NOVA })), 400, String(t));
  assert.equal(await st(post(env, '/api/portal/recuperar/concluir', { token, nova: NOVA })), 400, 'token da equipa não serve no portal');
  assert.equal(await st(post(env, '/api/auth/recuperar/concluir', { token, nova: 'curta1' })), 400, 'palavra fraca');
  assert.equal(await st(post(env, '/api/auth/recuperar/concluir', { token, nova: 'so-letras-sem-numeros' })), 400);
  assert.equal(await st(post(env, '/api/auth/recuperar/concluir', { token, nova: 'Palavra-Segura-123' })), 422, 'igual à atual');
  assert.equal((await env.DB.prepare('SELECT usado_em FROM recuperacoes').first()).usado_em, null, 'falhas de validação não gastam o token');
  await env.DB.prepare('UPDATE recuperacoes SET expira_em = ?').bind(Date.now() - 1).run();
  assert.equal(await st(post(env, '/api/auth/recuperar/concluir', { token, nova: NOVA })), 400, 'expirado');
  assert.equal(await st(post(env, '/api/auth/entrar', { email: 'sg@t.pt', palavra: 'Palavra-Segura-123' })), 200, 'palavra antiga intacta');
});

test('equipa: validade de 30 minutos e um pedido novo invalida o anterior', async () => {
  const { env } = await ambienteConfirmado(); caixa(env);
  await post(env, '/api/auth/recuperar', { email: 'tc1@t.pt' }); const t1 = await tokenDe(env, 'tc1@t.pt');
  const r = await env.DB.prepare('SELECT criado_em, expira_em FROM recuperacoes').first();
  assert.equal(r.expira_em - r.criado_em, 30 * 60 * 1000);
  await post(env, '/api/auth/recuperar', { email: 'tc1@t.pt' }); const t2 = await tokenDe(env, 'tc1@t.pt');
  assert.notEqual(t1, t2);
  assert.equal(await st(post(env, '/api/auth/recuperar/concluir', { token: t1, nova: NOVA })), 400, 'o anterior foi invalidado');
  assert.equal(await st(post(env, '/api/auth/recuperar/concluir', { token: t2, nova: NOVA })), 200);
});

test('equipa: concluir termina todas as sessões, repõe bloqueios e a palavra temporária deixa de ser exigida', async () => {
  const { env, ck } = await ambienteConfirmado(); caixa(env);
  await env.DB.prepare("UPDATE utilizadores SET tentativas = 4, bloqueado_ate = ?, deve_mudar_pw = 1 WHERE email = 'cc1@t.pt'").bind(Date.now() + 600000).run();
  assert.equal(await st(post(env, '/api/auth/entrar', { email: 'cc1@t.pt', palavra: 'Palavra-Segura-123' })), 401, 'bloqueada (resposta igual a credenciais erradas)');
  await post(env, '/api/auth/recuperar', { email: 'cc1@t.pt' });
  assert.equal(await st(post(env, '/api/auth/recuperar/concluir', { token: await tokenDe(env, 'cc1@t.pt'), nova: NOVA })), 200);
  const u = await env.DB.prepare("SELECT tentativas, bloqueado_ate, deve_mudar_pw FROM utilizadores WHERE email = 'cc1@t.pt'").first();
  assert.deepEqual({ ...u }, { tentativas: 0, bloqueado_ate: null, deve_mudar_pw: 0 });
  assert.equal((await env.DB.prepare("SELECT COUNT(*) n FROM sessoes WHERE utilizador = (SELECT id FROM utilizadores WHERE email='cc1@t.pt')").first()).n, 0);
  assert.equal(await st(post(env, '/api/auth/entrar', { email: 'cc1@t.pt', palavra: NOVA })), 200);
  assert.equal(await st(tratar(pedido('GET', '/api/auth/eu', null, ck.cc2), env)), 200, 'sessões de outras contas intactas');
});

test('limites: 3 pedidos por hora por e-mail (sem enviar mais) e 10 por ligação (429)', async () => {
  const { env } = await ambienteConfirmado(); caixa(env);
  for (let i = 0; i < 5; i++) assert.equal(await st(post(env, '/api/auth/recuperar', { email: 'ad@t.pt' }, null, '10.0.0.1')), 200);
  assert.equal((await env.DB.prepare("SELECT COUNT(*) n FROM emails_fila WHERE para = 'ad@t.pt'").first()).n, 3, 'só 3 e-mails');
  for (let i = 0; i < 4; i++) assert.equal(await st(post(env, '/api/auth/recuperar', { email: `x${i}@t.pt` }, null, '10.0.0.1')), 200);
  // já gastos 9 pedidos desta ligação (5 + 4): o 10.º passa, o 11.º é recusado
  assert.equal(await st(post(env, '/api/auth/recuperar', { email: 'y@t.pt' }, null, '10.0.0.1')), 200);
  assert.equal(await st(post(env, '/api/auth/recuperar', { email: 'y@t.pt' }, null, '10.0.0.1')), 429);
  assert.equal(await st(post(env, '/api/auth/recuperar', { email: 'y@t.pt' }, null, '10.0.0.2')), 200, 'outra ligação não é afetada');
});

test('limites: tentativas de conclusão por ligação (20/hora)', async () => {
  const { env } = await ambienteConfirmado();
  for (let i = 0; i < 20; i++) assert.equal(await st(post(env, '/api/auth/recuperar/concluir', { token: '1'.repeat(64), nova: NOVA }, null, '10.0.0.9')), 400);
  assert.equal(await st(post(env, '/api/auth/recuperar/concluir', { token: '1'.repeat(64), nova: NOVA }, null, '10.0.0.9')), 429);
});

test('segredos: sem caixa de ensaio o corpo com o token é apagado e nada sai para a rede', async () => {
  const { env } = await ambienteConfirmado(); delete env.EMAIL_ENSAIO_CAIXA;
  let chamadas = 0; const f = globalThis.fetch; globalThis.fetch = async () => { chamadas++; return new Response('{}'); };
  try { await post(env, '/api/auth/recuperar', { email: 'af@t.pt' }); } finally { globalThis.fetch = f; }
  const m = await env.DB.prepare("SELECT corpo, estado FROM emails_fila WHERE tipo='recuperacao'").first();
  assert.equal(m.estado, 'simulado'); assert.equal(m.corpo, ''); assert.equal(chamadas, 0);
});

test('portal: fluxo completo, genérico, sessões do portal terminadas e conta da equipa não afetada', async () => {
  const { env, ck } = await comPortal();
  const r1 = await (await post(env, '/api/portal/recuperar', { email: 'contacto@cliente.test' })).text();
  const r2 = await (await post(env, '/api/portal/recuperar', { email: 'inexistente@cliente.test' })).text();
  assert.equal(r1, r2);
  assert.equal(await st(post(env, '/api/portal/recuperar', { email: 'af@t.pt' })), 200);
  assert.equal((await env.DB.prepare("SELECT COUNT(*) n FROM emails_fila WHERE para = 'af@t.pt'").first()).n, 0, 'e-mail da equipa não recebe recuperação do portal');
  const token = await tokenDe(env, 'contacto@cliente.test');
  assert.match((await env.DB.prepare("SELECT corpo FROM emails_fila WHERE para = 'contacto@cliente.test'").first()).corpo, /tipo=portal&token=/);
  assert.equal(await st(post(env, '/api/auth/recuperar/concluir', { token, nova: NOVA })), 400, 'token do portal não serve na equipa');
  assert.equal(await st(post(env, '/api/portal/recuperar/concluir', { token, nova: NOVA })), 200);
  assert.equal(await st(post(env, '/api/portal/recuperar/concluir', { token, nova: NOVA + '2' })), 400, 'uso único');
  const e = await post(env, '/api/portal/entrar', { email: 'contacto@cliente.test', palavra: NOVA });
  assert.equal(e.status, 200);
  const u = await env.DB.prepare('SELECT deve_mudar_pw FROM portal_utilizadores').first(); assert.equal(u.deve_mudar_pw, 0);
  assert.ok(await env.DB.prepare("SELECT 1 FROM auditoria WHERE acao = 'portal.palavra.recuperada'").first());
  assert.equal(await st(tratar(pedido('GET', '/api/auth/eu', null, ck.sg), env)), 200);
});

test('portal: conta desativada não recebe e-mail e o token deixa de servir se a conta for desativada depois', async () => {
  const { env } = await comPortal();
  await post(env, '/api/portal/recuperar', { email: 'contacto@cliente.test' }); const token = await tokenDe(env, 'contacto@cliente.test');
  await env.DB.prepare('UPDATE portal_utilizadores SET ativo = 0').run();
  assert.equal(await st(post(env, '/api/portal/recuperar/concluir', { token, nova: NOVA })), 400);
  await env.DB.prepare('DELETE FROM emails_fila').run();
  await post(env, '/api/portal/recuperar', { email: 'contacto@cliente.test' });
  assert.equal((await env.DB.prepare('SELECT COUNT(*) n FROM emails_fila').first()).n, 0);
});

const pendente = (env, tipo) => env.DB.prepare('SELECT COUNT(*) n FROM recuperacoes WHERE tipo = ? AND usado_em IS NULL').bind(tipo).first().then((x) => x.n);

test('equipa: trocar a palavra, mudar o e-mail ou repor pelo administrador invalida links de recuperação pendentes', async () => {
  const { env, ck, ids } = await ambienteConfirmado(); caixa(env);
  const pedirLink = async (email) => { await post(env, '/api/auth/recuperar', { email }); return tokenDe(env, email); };
  // 1. Troca da própria palavra
  let t = await pedirLink('af@t.pt'); assert.equal(await pendente(env, 'equipa'), 1);
  assert.equal(await st(post(env, '/api/auth/palavra', { atual: 'Palavra-Segura-123', nova: 'Outra-Palavra-98765' }, ck.af)), 200);
  assert.equal(await pendente(env, 'equipa'), 0);
  assert.equal(await st(post(env, '/api/auth/recuperar/concluir', { token: t, nova: NOVA })), 400, 'link anterior à troca');
  // 2. Mudança de e-mail pelo administrador
  t = await pedirLink('ad@t.pt');
  assert.equal(await st(post(env, '/api/utilizadores/editar', { id: ids.ad, email: 'ad.novo@t.pt' }, ck.sg)), 200);
  assert.equal(await st(post(env, '/api/auth/recuperar/concluir', { token: t, nova: NOVA })), 400, 'link anterior à mudança de e-mail');
  // 3. Palavra nova definida pelo administrador na edição
  t = await pedirLink('cc1@t.pt');
  assert.equal(await st(post(env, '/api/utilizadores/editar', { id: ids.cc1, palavra: 'Definida-Pelo-Admin-1' }, ck.sg)), 200);
  assert.equal(await st(post(env, '/api/auth/recuperar/concluir', { token: t, nova: NOVA })), 400, 'link anterior à palavra definida');
  // 4. Reposição administrativa
  t = await pedirLink('tc1@t.pt');
  assert.equal(await st(post(env, '/api/utilizadores/repor', { id: ids.tc1 }, ck.sg)), 200);
  assert.equal(await st(post(env, '/api/auth/recuperar/concluir', { token: t, nova: NOVA })), 400, 'link anterior à reposição');
  assert.equal(await pendente(env, 'equipa'), 0);
  // Contraprova: sem mudança nenhuma, o link de outra conta continua válido.
  const ok = await pedirLink('cc2@t.pt');
  await post(env, '/api/auth/palavra', { atual: 'Palavra-Segura-123', nova: 'Mudada-Por-Outra-1' }, ck.tc2);
  assert.equal(await st(post(env, '/api/auth/recuperar/concluir', { token: ok, nova: NOVA })), 200, 'a troca de outra conta não invalida este link');
});

test('portal: trocar a palavra, reposição e desativação invalidam links de recuperação pendentes', async () => {
  const { env, ck, c, palavraPortal } = await comPortal();
  const conta = await env.DB.prepare('SELECT id FROM portal_utilizadores').first();
  const pedirLink = async () => { await post(env, '/api/portal/recuperar', { email: 'contacto@cliente.test' }); return tokenDe(env, 'contacto@cliente.test'); };
  // Troca da palavra pelo próprio contacto (primeiro acesso obriga a trocar)
  let t = await pedirLink(); assert.equal(await pendente(env, 'portal'), 1);
  const e = await post(env, '/api/portal/entrar', { email: 'contacto@cliente.test', palavra: palavraPortal });
  const cookie = e.headers.get('set-cookie').split(';')[0];
  assert.equal(await st(post(env, '/api/portal/palavra', { atual: palavraPortal, nova: 'Palavra-Portal-98765' }, cookie)), 200);
  assert.equal(await st(post(env, '/api/portal/recuperar/concluir', { token: t, nova: NOVA })), 400, 'link anterior à troca');
  // Reposição pela equipa
  t = await pedirLink();
  assert.equal(await st(post(env, '/api/portal-contas/repor', { id: conta.id }, ck.sg)), 200);
  assert.equal(await st(post(env, '/api/portal/recuperar/concluir', { token: t, nova: NOVA })), 400, 'link anterior à reposição');
  // Desativação
  t = await pedirLink();
  assert.equal(await st(post(env, '/api/portal-contas/desativar', { id: conta.id }, ck.sg)), 200);
  assert.equal(await pendente(env, 'portal'), 0);
  assert.equal(await st(post(env, '/api/portal/recuperar/concluir', { token: t, nova: NOVA })), 400);
});

test('uso único é transacional: duas conclusões em simultâneo, só uma vence e a auditoria regista uma só', async () => {
  const { env } = await ambienteConfirmado(); caixa(env);
  await post(env, '/api/auth/recuperar', { email: 'au@t.pt' });
  const token = await tokenDe(env, 'au@t.pt');
  const r = await Promise.all([1, 2, 3, 4].map((i) => st(post(env, '/api/auth/recuperar/concluir', { token, nova: NOVA + i }))));
  assert.equal(r.filter((x) => x === 200).length, 1, 'respostas: ' + r.join(','));
  assert.ok(r.every((x) => x === 200 || x === 400));
  assert.equal((await env.DB.prepare("SELECT COUNT(*) n FROM auditoria WHERE acao = 'palavra.recuperada'").first()).n, 1);
  // A palavra final é exatamente uma das tentadas, e só uma.
  let entradas = 0; for (const i of [1, 2, 3, 4]) if (await st(post(env, '/api/auth/entrar', { email: 'au@t.pt', palavra: NOVA + i })) === 200) entradas++;
  assert.equal(entradas, 1);
});
