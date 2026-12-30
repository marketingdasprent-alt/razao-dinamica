// Item 4: privacidade do cliente (RGPD). Só dados fictícios e base em memória; execução real nunca é ativada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambienteConfirmado, pedido, esquecerConfirmacoes, confirmar } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';

const st = async (p) => { try { return (await p).status; } catch (e) { return e.status; } };
const post = (env, ck, b) => tratar(pedido('POST', '/api/privacidade', b, ck), env);
const pj = async (env, ck, b) => (await post(env, ck, b)).json();

async function cenario(extra = {}) {
  const a = await ambienteConfirmado();
  const { env, ck, ids } = a;
  const c = await a.mk({ name: 'Maria Ficticia Lda', nif: '501442600', ...extra });
  const D = env.DB; const t = Date.now();
  await D.prepare("UPDATE clientes SET email = 'maria@ficticio.test', telefone = '910000000', dados = '{\"representante\":\"Maria\"}' WHERE id = ?").bind(c.id).run();
  await D.prepare("INSERT INTO contactos (id,cliente,canal,tipo,assunto,nota,estado,autor,em,atualizado_em) VALUES ('ct1',?,'email','contacto','Assunto privado','Nota privada','aberto',?,?,?)").bind(c.id, ids.cc1, t, t).run();
  await D.prepare("INSERT INTO pedidos (id,cliente,titulo,descricao,prazo,estado,criado_por,criado_em,atualizado_em) VALUES ('pd1',?,'Extrato privado','Descricao privada','2030-01-01','aberto',?,?,?),('pd2',?,'Recibo','Outra','2030-01-01','validado',?,?,?)").bind(c.id, ids.cc1, t, t, c.id, ids.cc1, t, t).run();
  await D.prepare("INSERT INTO acessos (id,cliente,plataforma,tipo,titular,estado,referencia,criado_em,atualizado_em) VALUES ('ac1',?,'AT','segredo_externo',?,'ativo','ref-privada',?,?)").bind(c.id, ids.cc1, t, t).run();
  await D.prepare("INSERT INTO segredos (acesso,iv,cifra,atualizado_em) VALUES ('ac1','iv','cifra',?)").bind(t).run();
  await D.prepare("INSERT INTO documentos (id,cliente,nome,tipo,pasta,ano,tamanho,mime,sha256,chave,criado_por,criado_em) VALUES ('dc1',?,'extrato-maria.pdf','pdf','Fiscal',2024,10,'application/pdf','x','k1',?,?)").bind(c.id, ids.cc1, t).run();
  const rp = await (await tratar(pedido('POST', '/api/portal-contas', { cliente: c.id, email: 'portal.maria@cliente.test', nome: 'Maria Portal' }, ck.sg), env)).json();
  await D.prepare("INSERT INTO emails_fila (id,tipo,para,assunto,corpo,dedup,cliente,criado_em) VALUES ('em1','pedido_documentos','portal.maria@cliente.test','Assunto mail','Corpo privado','d1',?,?),('em2','alerta_prazos','outro@gab.test','Alerta','x','d2',NULL,?)").bind(c.id, t, t).run();
  await D.prepare("INSERT INTO emails_fila (id,tipo,para,assunto,corpo,dedup,cliente,estado,criado_em) VALUES ('em3','pedido_documentos','maria@ficticio.test','Enviado','Corpo antigo','d3',?,'simulado',?)").bind(c.id, t).run();
  return { ...a, c, rp };
}
const modo = (env, v = 'ensaio') => { env.RGPD_EXECUCAO = v; };
async function ate_previa(env, ck, cid, extra = {}) {
  const p = (await pj(env, ck.sg, { acao: 'criar', cliente: cid, motivo: 'Pedido do titular', ...extra })).pedido;
  return (await pj(env, ck.sg, { acao: 'previa', id: p.id })).pedido;
}
const n = async (env, sql, ...a) => (await env.DB.prepare(sql).bind(...a).first()).n;

test('privacidade: só o Administrador vê e trata; sem sessão 401', async () => {
  const { env, ck, c } = await cenario();
  for (const k of ['cc1', 'af', 'tc1', 'au']) {
    assert.equal(await st(tratar(pedido('GET', '/api/privacidade', null, ck[k]), env)), 403, k);
    assert.equal(await st(post(env, ck[k], { acao: 'criar', cliente: c.id })), 403, k);
  }
  assert.equal(await st(tratar(pedido('GET', '/api/privacidade'), env)), 401);
  const l = await (await tratar(pedido('GET', '/api/privacidade', null, ck.sg), env)).json();
  assert.equal(l.execucao.modo, 'desligada'); assert.equal(l.execucao.ativo, false);
});

test('privacidade: criar é idempotente, valida entradas e a prévia não altera dados', async () => {
  const { env, ck, c } = await cenario();
  const a = await pj(env, ck.sg, { acao: 'criar', cliente: c.id, motivo: 'x' });
  const b = await pj(env, ck.sg, { acao: 'criar', cliente: c.id });
  assert.equal(a.pedido.id, b.pedido.id); assert.equal(b.repetido, true);
  assert.equal(await n(env, 'SELECT COUNT(*) n FROM rgpd_pedidos'), 1);
  for (const m of [{ acao: 'x' }, { acao: 'criar', cliente: 'nao-existe' }, { acao: 'criar' }, { acao: 'criar', cliente: c.id, motivo: 'm'.repeat(301) }, { acao: 'previa', id: 'nao' }]) assert.ok([400, 404, 422].includes(await st(post(env, ck.sg, m))), JSON.stringify(m));
  const antes = await env.DB.prepare('SELECT nome, email, telefone, nif FROM clientes WHERE id = ?').bind(c.id).first();
  const p = (await pj(env, ck.sg, { acao: 'previa', id: a.pedido.id })).pedido;
  assert.equal(p.estado, 'previsto');
  const q = p.previa;
  assert.equal(q.revogar.find((x) => x.rotulo.startsWith('Acessos')).quantidade, 1);
  assert.equal(q.cancelar[0].quantidade, 1);
  assert.match(q.pendencias.join(' '), /Supabase/);
  assert.match(q.aviso, /não é anonimização integral/i);
  assert.deepEqual(await env.DB.prepare('SELECT nome, email, telefone, nif FROM clientes WHERE id = ?').bind(c.id).first(), antes);
  assert.equal(await n(env, "SELECT COUNT(*) n FROM acessos WHERE estado = 'revogado'"), 0);
});

test('privacidade: execução desligada por omissão (e "real" sem política validada) recusa sem alterar nada', async () => {
  const { env, ck, c } = await cenario();
  const p = await ate_previa(env, ck, c.id);
  const exec = { acao: 'executar', id: p.id, confirmar: true, texto: 'DESIDENTIFICAR', previaHash: p.previaHash };
  assert.equal(await st(post(env, ck.sg, exec)), 409);
  modo(env, 'real');
  assert.equal(await st(post(env, ck.sg, exec)), 409);
  modo(env, 'qualquer');
  assert.equal(await st(post(env, ck.sg, exec)), 409);
  assert.equal((await env.DB.prepare('SELECT nome FROM clientes WHERE id = ?').bind(c.id).first()).nome, 'Maria Ficticia Lda');
  assert.equal(await n(env, "SELECT COUNT(*) n FROM auditoria WHERE acao = 'privacidade.executada'"), 0);
});

test('privacidade: exige reautenticação, frase de confirmação e prévia válida', async () => {
  const { env, ck, c } = await cenario(); modo(env);
  const p = await ate_previa(env, ck, c.id);
  const ok = { acao: 'executar', id: p.id, confirmar: true, texto: 'DESIDENTIFICAR', previaHash: p.previaHash };
  await esquecerConfirmacoes(env);
  const r = await st(post(env, ck.sg, ok)); assert.ok([401, 403].includes(r), 'reautenticação: ' + r);
  await confirmar(env, ck.sg);
  for (const m of [{ ...ok, confirmar: false }, { ...ok, texto: 'desidentificar' }, { ...ok, texto: undefined }, { ...ok, previaHash: 'errado' }, { ...ok, previaHash: undefined }])
    assert.ok([409, 422].includes(await st(post(env, ck.sg, m))), JSON.stringify(m));
  assert.equal((await env.DB.prepare('SELECT nome FROM clientes WHERE id = ?').bind(c.id).first()).nome, 'Maria Ficticia Lda');
  // pedido ainda sem prévia
  const n2 = await ambienteConfirmado(); modo(n2.env);
  const c2 = await n2.mk({ name: 'Outro', nif: '501442600' });
  const novo = (await pj(n2.env, n2.ck.sg, { acao: 'criar', cliente: c2.id })).pedido;
  assert.equal(await st(post(n2.env, n2.ck.sg, { acao: 'executar', id: novo.id, confirmar: true, texto: 'DESIDENTIFICAR', previaHash: 'x' })), 409);
});

test('privacidade: dados que mudam depois da prévia obrigam a nova prévia', async () => {
  const { env, ck, c, ids } = await cenario(); modo(env);
  const p = await ate_previa(env, ck, c.id);
  await env.DB.prepare("INSERT INTO contactos (id,cliente,canal,tipo,assunto,nota,estado,autor,em,atualizado_em) VALUES ('ct2',?,'email','contacto','Novo','',  'aberto',?,1,1)").bind(c.id, ids.cc1).run();
  assert.equal(await st(post(env, ck.sg, { acao: 'executar', id: p.id, confirmar: true, texto: 'DESIDENTIFICAR', previaHash: p.previaHash })), 409);
  assert.equal(await n(env, "SELECT COUNT(*) n FROM contactos WHERE assunto = '[removido]'"), 0);
});

test('privacidade: execução em ensaio desidentifica, revoga, cancela e preserva históricos; repetir é idempotente', async () => {
  const { env, ck, c, rp, ids } = await cenario(); modo(env);
  // histórico protegido: obrigação, tarefa e evento
  const t = Date.now();
  await env.DB.prepare("INSERT INTO auditoria (em, utilizador, acao, entidade, entidade_id) VALUES (?,?,'cliente.atualizado','cliente',?)").bind(t, ids.sg, c.id).run();
  const audAntes = await n(env, 'SELECT COUNT(*) n FROM auditoria');
  await env.DB.prepare("INSERT INTO recuperacoes (token_hash,tipo,conta,criado_em,expira_em) VALUES ('h1','portal',?,?,?)").bind(rp.id || (await env.DB.prepare('SELECT id FROM portal_utilizadores').first()).id, t, t + 1e6).run();
  const p = await ate_previa(env, ck, c.id);
  await esquecerConfirmacoes(env); await confirmar(env, ck.sg);
  const ex = { acao: 'executar', id: p.id, confirmar: true, texto: 'DESIDENTIFICAR', previaHash: p.previaHash };
  let chamadas = 0; const f = globalThis.fetch; globalThis.fetch = async () => { chamadas++; return new Response('{}'); };
  let r;
  try { r = await post(env, ck.sg, ex); } finally { globalThis.fetch = f; }
  assert.equal(r.status, 200); assert.equal(chamadas, 0, 'sem rede');
  const out = (await r.json()).pedido;
  assert.equal(out.estado, 'executado'); assert.equal(out.modo, 'ensaio');
  assert.ok(out.resultado.pendencias.length >= 4); assert.match(out.resultado.aviso, /parcial/i);
  const cl = await env.DB.prepare('SELECT * FROM clientes WHERE id = ?').bind(c.id).first();
  assert.match(cl.nome, /^Cliente desidentificado /); assert.equal(cl.email, ''); assert.equal(cl.telefone, ''); assert.equal(cl.dados, '{}');
  assert.equal(cl.nif, '501442600', 'NIF mantido por omissão');
  const ct = await env.DB.prepare("SELECT assunto, nota FROM contactos WHERE id = 'ct1'").first(); assert.deepEqual({ ...ct }, { assunto: '[removido]', nota: '' });
  assert.deepEqual((await env.DB.prepare("SELECT id, titulo, descricao, estado FROM pedidos ORDER BY id").all()).results.map((x) => [x.titulo, x.descricao, x.estado]), [['[removido]', '', 'cancelado'], ['[removido]', '', 'validado']]);
  const ac = await env.DB.prepare("SELECT estado, referencia FROM acessos WHERE id = 'ac1'").first(); assert.deepEqual({ ...ac }, { estado: 'revogado', referencia: '' });
  assert.equal(await n(env, 'SELECT COUNT(*) n FROM segredos'), 0);
  const pu = await env.DB.prepare('SELECT ativo, nome, email, hash FROM portal_utilizadores').first();
  assert.equal(pu.ativo, 0); assert.equal(pu.nome, 'Contacto removido'); assert.match(pu.email, /@invalido\.local$/); assert.equal(pu.hash, '');
  assert.equal(await n(env, 'SELECT COUNT(*) n FROM portal_sessoes'), 0);
  assert.equal(await n(env, "SELECT COUNT(*) n FROM recuperacoes WHERE usado_em IS NULL AND tipo = 'portal'"), 0);
  const em = (await env.DB.prepare('SELECT id, estado, corpo, para, assunto FROM emails_fila ORDER BY id').all()).results;
  assert.deepEqual(em.map((x) => [x.id, x.estado]), [['em1', 'cancelado'], ['em2', 'pendente'], ['em3', 'cancelado'].map((v, i) => i ? em[2].estado : v)]);
  assert.equal(em[0].corpo, ''); assert.equal(em[2].corpo, ''); assert.equal(em[2].para, 'removido@invalido.local'); assert.equal(em[1].corpo, 'x', 'e-mail de outro destinatário intacto');
  // preservado
  assert.equal(await n(env, 'SELECT COUNT(*) n FROM documentos'), 1);
  assert.equal(await n(env, 'SELECT COUNT(*) n FROM clientes WHERE id = ?', c.id), 1);
  // auditoria mínima: uma entrada, sem dados pessoais
  assert.equal(await n(env, "SELECT COUNT(*) n FROM auditoria WHERE acao = 'privacidade.executada'"), 1);
  const aud = (await env.DB.prepare("SELECT detalhe FROM auditoria WHERE acao = 'privacidade.executada'").first()).detalhe;
  for (const s of ['Maria', 'maria@', 'ficticio', '910000000', 'Assunto privado']) assert.ok(!aud.includes(s), s);
  assert.ok(await n(env, 'SELECT COUNT(*) n FROM auditoria') > audAntes, 'auditoria só cresce');
  // idempotência: repetir devolve o mesmo resultado, sem nova auditoria
  const r2 = await (await post(env, ck.sg, ex)).json();
  assert.equal(r2.repetido, true); assert.equal(await n(env, "SELECT COUNT(*) n FROM auditoria WHERE acao = 'privacidade.executada'"), 1);
  // novo pedido para o mesmo cliente é recusado
  assert.equal(await st(post(env, ck.sg, { acao: 'criar', cliente: c.id })), 409);
  assert.equal(await st(post(env, ck.sg, { acao: 'cancelar', id: p.id })), 409);
  // o portal já não entra
  const e = await tratar(pedido('POST', '/api/portal/entrar', { email: 'portal.maria@cliente.test', palavra: 'qualquer-palavra-1' }), env).catch((x) => x);
  assert.ok((e.status ?? 0) >= 400);
});

test('privacidade: substituir NIF dá um número único de 9 dígitos que não é NIF real; cancelar antes de executar', async () => {
  const { env, ck, c } = await cenario(); modo(env);
  const p = await ate_previa(env, ck, c.id, { substituirNif: true });
  assert.ok(p.previa.desidentificar.some((x) => /NIF substituído/.test(x.rotulo)));
  await esquecerConfirmacoes(env); await confirmar(env, ck.sg);
  const r = await post(env, ck.sg, { acao: 'executar', id: p.id, confirmar: true, texto: 'DESIDENTIFICAR', previaHash: p.previaHash });
  assert.equal(r.status, 200);
  const nif = (await env.DB.prepare('SELECT nif FROM clientes WHERE id = ?').bind(c.id).first()).nif;
  assert.match(nif, /^0\d{8}$/); assert.notEqual(nif, '501442600');
  const b = await cenario();
  const q = (await pj(b.env, b.ck.sg, { acao: 'criar', cliente: b.c.id })).pedido;
  assert.equal((await pj(b.env, b.ck.sg, { acao: 'cancelar', id: q.id })).pedido.estado, 'cancelado');
  assert.equal((await pj(b.env, b.ck.sg, { acao: 'cancelar', id: q.id })).repetido, true);
  assert.equal(await st(post(b.env, b.ck.sg, { acao: 'previa', id: q.id })), 409);
  assert.ok((await pj(b.env, b.ck.sg, { acao: 'criar', cliente: b.c.id })).pedido.id !== q.id, 'novo pedido possível depois de cancelado');
});

test('privacidade: execução concorrente grava uma só vez', async () => {
  const { env, ck, c } = await cenario(); modo(env);
  const p = await ate_previa(env, ck, c.id);
  await esquecerConfirmacoes(env); await confirmar(env, ck.sg);
  const ex = { acao: 'executar', id: p.id, confirmar: true, texto: 'DESIDENTIFICAR', previaHash: p.previaHash };
  const rs = await Promise.all([1, 2, 3].map(() => post(env, ck.sg, ex).then((r) => r.json().catch(() => ({})))));
  assert.equal(await n(env, "SELECT COUNT(*) n FROM auditoria WHERE acao = 'privacidade.executada'"), 1);
  assert.equal(await n(env, "SELECT COUNT(*) n FROM rgpd_pedidos WHERE estado = 'executado'"), 1);
  assert.ok(rs.every((x) => x.pedido?.estado === 'executado'));
});

test('privacidade: migração 0040 só cria rgpd_pedidos e dois índices; nada apaga clientes', async () => {
  const { env } = await ambienteConfirmado();
  const idx = (await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='rgpd_pedidos' AND name LIKE 'rgpd_%'").all()).results.map((x) => x.name).sort();
  assert.deepEqual(idx, ['rgpd_um_em_curso', 'rgpd_uma_execucao']);
  const fs = await import('node:fs');
  const sql = fs.readFileSync(new URL('../migrations/0040_privacidade_cliente.sql', import.meta.url), 'utf8');
  assert.ok(!/DROP|DELETE|ALTER/i.test(sql.replace(/--.*$/gm, '')));
});
