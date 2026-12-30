// Itens 1 e 2 (pedido de 29/12): configurações do gabinete, fila de e-mails, alertas e pedido de documentos por e-mail. Dados fictícios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambienteConfirmado, pedido } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';
import { gerarAlertas, processarFila, enfileirar } from '../worker/emails.mjs';

const st = async (p) => { try { return (await p).status; } catch (e) { return e.status; } };
const post = (env, ck, c, b) => tratar(pedido('POST', c, b, ck), env);
const get = (env, ck, c) => tratar(pedido('GET', c, null, ck), env);
const dia = (n = 0) => { const d = new Date(Date.now() + n * 86400000); return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(d); };

/* ---------- Item 1: configurações ---------- */
test('configurações: todos leem, só o Administrador grava, valores ficam persistentes e auditados', async () => {
  const { env, ck } = await ambienteConfirmado();
  const ler = await (await get(env, ck.af, '/api/configuracoes')).json();
  assert.equal(ler.configuracoes['gabinete.nome'], 'Razão Dinâmica');
  assert.equal(ler.configuracoes['alertas.prazos_dias'], 5);
  for (const k of ['cc1', 'af', 'tc1', 'au']) assert.equal(await st(post(env, ck[k], '/api/configuracoes', { valores: { 'gabinete.nome': 'Intruso' } })), 403, k);
  const r = await post(env, ck.sg, '/api/configuracoes', { valores: { 'gabinete.nome': 'Gabinete Ficticio, Lda', 'gabinete.email': 'Geral@Ficticio.TEST', 'gabinete.telefone': '+351 210 000 000', 'alertas.prazos_dias': 10, 'alertas.documentos_ativo': false } });
  assert.equal(r.status, 200);
  const d = await (await get(env, ck.cc1, '/api/configuracoes')).json();
  assert.equal(d.configuracoes['gabinete.nome'], 'Gabinete Ficticio, Lda');
  assert.equal(d.configuracoes['gabinete.email'], 'geral@ficticio.test');
  assert.equal(d.configuracoes['alertas.prazos_dias'], 10);
  assert.equal(d.configuracoes['alertas.documentos_ativo'], false);
  const a = await env.DB.prepare("SELECT detalhe FROM auditoria WHERE acao = 'configuracoes.alteradas'").first();
  assert.ok(a && JSON.parse(a.detalhe).chaves.includes('gabinete.nome'));
});

test('configurações: recusa valores inválidos e qualquer chave de segurança ou desconhecida', async () => {
  const { env, ck } = await ambienteConfirmado();
  const mau = [{ 'gabinete.nome': '' }, { 'gabinete.nome': 'x'.repeat(121) }, { 'gabinete.email': 'sem-arroba' }, { 'gabinete.telefone': 'abc' },
    { 'alertas.prazos_dias': 0 }, { 'alertas.prazos_dias': 31 }, { 'alertas.prazos_dias': '5' }, { 'alertas.prazos_ativo': 'sim' }, { 'alertas.documentos_dias': 1.5 }];
  for (const v of mau) assert.equal(await st(post(env, ck.sg, '/api/configuracoes', { valores: v })), 422, JSON.stringify(v));
  for (const k of ['seguranca.sessao_minutos', 'seguranca.max_falhas', 'palavra.minimo', 'reautenticacao.ativa', '__proto__', 'constructor', 'alertas.outra']) {
    assert.equal(await st(post(env, ck.sg, '/api/configuracoes', { valores: { [k]: 1 } })), 422, k);
  }
  assert.equal(await st(post(env, ck.sg, '/api/configuracoes', { valores: {} })), 422);
  assert.equal(await st(post(env, ck.sg, '/api/configuracoes', {})), 422);
  assert.equal((await env.DB.prepare('SELECT COUNT(*) n FROM configuracoes').first()).n, 0, 'nada gravado');
});

/* ---------- Item 2: fila, adaptador, alertas ---------- */
test('fila: modo de ensaio não envia para fora (estado simulado) e a deduplicação impede repetidos', async () => {
  const { env } = await ambienteConfirmado();
  let chamadas = 0; const f = globalThis.fetch; globalThis.fetch = async () => { chamadas++; return new Response('{}'); };
  try {
    const a = await enfileirar(env.DB, { tipo: 'alerta_prazos', para: 'pessoa@ficticio.test', assunto: 'x', corpo: 'y', dedup: 'k1' });
    const b = await enfileirar(env.DB, { tipo: 'alerta_prazos', para: 'pessoa@ficticio.test', assunto: 'x', corpo: 'y', dedup: 'k1' });
    assert.equal(a.criado, true); assert.equal(b.criado, false); assert.equal(b.motivo, 'duplicado');
    assert.equal((await enfileirar(env.DB, { tipo: 'alerta_prazos', para: 'invalido', assunto: 'x', corpo: 'y', dedup: 'k2' })).criado, false);
    assert.deepEqual(await processarFila(env.DB, env), { simulado: 1 });
    assert.equal(chamadas, 0, 'nenhum pedido de rede');
    assert.equal((await env.DB.prepare('SELECT estado FROM emails_fila').first()).estado, 'simulado');
    env.EMAIL_MODO = 'qualquer-coisa'; // modo desconhecido falha fechado
    await enfileirar(env.DB, { tipo: 'alerta_prazos', para: 'pessoa@ficticio.test', assunto: 'x', corpo: 'y', dedup: 'k3' });
    await processarFila(env.DB, env); assert.equal(chamadas, 0);
  } finally { globalThis.fetch = f; }
});

test('fila: modo http sem configuração falha de forma honesta após 3 tentativas; com configuração marca enviado', async () => {
  const { env } = await ambienteConfirmado();
  env.EMAIL_MODO = 'http';
  const f = globalThis.fetch; const vistos = [];
  globalThis.fetch = async (u, o) => { vistos.push({ u, o }); return new Response('{}', { status: 200 }); };
  try {
    await enfileirar(env.DB, { tipo: 'alerta_prazos', para: 'pessoa@ficticio.test', assunto: 'x', corpo: 'y', dedup: 'h1' });
    for (let i = 0; i < 3; i++) { await processarFila(env.DB, env); await env.DB.prepare('UPDATE emails_fila SET proxima_em = 0').run(); }
    const m = await env.DB.prepare('SELECT estado, tentativas, erro FROM emails_fila').first();
    assert.equal(m.estado, 'falhou'); assert.equal(m.tentativas, 3); assert.match(m.erro, /não configurado/); assert.equal(vistos.length, 0);
    Object.assign(env, { EMAIL_URL: 'https://fornecedor.invalido.test/enviar', EMAIL_CHAVE: 'chave-ficticia', EMAIL_REMETENTE: 'gabinete@ficticio.test' });
    await enfileirar(env.DB, { tipo: 'alerta_prazos', para: 'outra@ficticio.test', assunto: 'x', corpo: 'y', dedup: 'h2' });
    assert.deepEqual(await processarFila(env.DB, env), { enviado: 1 });
    assert.equal(vistos.length, 1);
  } finally { globalThis.fetch = f; }
});

test('alertas automáticos: um resumo por pessoa e dia, respeitam configurações e não repetem', async () => {
  const { env, ids, mk, ck } = await ambienteConfirmado();
  const c = await mk({ name: 'Alfa Sintética, Lda' });
  await env.DB.batch([env.DB.prepare('DELETE FROM obrigacoes_eventos').bind(), env.DB.prepare('DELETE FROM obrigacoes').bind()]); // só as do cenário
  const ins = (id, def, estado, prazo) => env.DB.prepare('INSERT INTO obrigacoes (id,cliente,def,ano,mes,estado,prazo,interno,responsavel) VALUES (?,?,?,?,?,?,?,?,?)').bind(id, c.id, def, 2030, 1, estado, prazo, prazo, ids.cc1).run();
  await ins('o1', 'ivad', 'pe', dia(2)); await ins('o2', 'efat', 'pe', dia(-3)); await ins('o3', 'ivap', 'ok', dia(1)); await ins('o4', 'ssoc', 'pe', dia(40));
  const r1 = await gerarAlertas(env.DB, env);
  assert.equal(r1.prazos, 1);
  const m = await env.DB.prepare("SELECT para, corpo FROM emails_fila WHERE tipo = 'alerta_prazos'").first();
  assert.equal(m.para, 'cc1@t.pt'); assert.match(m.corpo, /em atraso/); assert.match(m.corpo, /Alfa Sintética/);
  assert.doesNotMatch(m.corpo, new RegExp(dia(40)), 'prazo distante não entra'); assert.doesNotMatch(m.corpo, new RegExp(dia(1)), 'concluída não entra');
  assert.deepEqual(await gerarAlertas(env.DB, env), { prazos: 0, documentos: 0 }, 'segunda execução no mesmo dia não repete');
  assert.equal((await env.DB.prepare('SELECT COUNT(*) n FROM emails_fila').first()).n, 1);
  // Desligar o alerta nas configurações
  await post(env, ck.sg, '/api/configuracoes', { valores: { 'alertas.prazos_ativo': false } });
  await env.DB.prepare('DELETE FROM emails_fila').run();
  assert.equal((await gerarAlertas(env.DB, env)).prazos, 0);
});

test('alertas de documentos: pedidos em aberto atrasados vão para o contabilista do cliente', async () => {
  const { env, ids, mk } = await ambienteConfirmado();
  const c = await mk({});
  await env.DB.prepare("INSERT INTO pedidos (id,cliente,titulo,descricao,prazo,estado,criado_por,ver,criado_em,atualizado_em) VALUES ('p1',?,'Faturas de janeiro','', ?, 'aberto', ?, 1, ?, ?)").bind(c.id, dia(-1), ids.cc1, Date.now(), Date.now()).run();
  await env.DB.prepare("INSERT INTO pedidos (id,cliente,titulo,descricao,prazo,estado,criado_por,ver,criado_em,atualizado_em) VALUES ('p2',?,'Recebido','', ?, 'recebido', ?, 1, ?, ?)").bind(c.id, dia(-9), ids.cc1, Date.now(), Date.now()).run();
  assert.equal((await gerarAlertas(env.DB, env)).documentos, 1);
  const m = await env.DB.prepare("SELECT para, corpo FROM emails_fila WHERE tipo = 'alerta_documentos'").first();
  assert.equal(m.para, 'cc1@t.pt'); assert.match(m.corpo, /Faturas de janeiro/); assert.doesNotMatch(m.corpo, /Recebido/);
});

/* ---------- Item 2: pedido de documentos por e-mail ---------- */
async function cenarioPedido() {
  const a = await ambienteConfirmado(); const { env, ids, mk } = a;
  const c = await mk({}); await env.DB.prepare("UPDATE clientes SET email = 'cliente@ficticio.test' WHERE id = ?").bind(c.id).run();
  await env.DB.prepare("INSERT INTO pedidos (id,cliente,titulo,descricao,prazo,estado,criado_por,ver,criado_em,atualizado_em) VALUES ('pd1',?,'Extratos bancários','Março e abril', ?, 'aberto', ?, 1, ?, ?)").bind(c.id, dia(5), ids.cc1, Date.now(), Date.now()).run();
  return { ...a, c };
}

test('pedido por e-mail: prévia sem anexos, confirmação obrigatória, estado real e deduplicação diária', async () => {
  const { env, ck } = await cenarioPedido();
  const pv = await (await post(env, ck.cc1, '/api/pedidos/email-previa', { pedido: 'pd1' })).json();
  assert.equal(pv.para, 'cliente@ficticio.test'); assert.deepEqual(pv.anexos, []); assert.match(pv.assunto, /Extratos bancários/); assert.match(pv.corpo, /Março e abril/);
  assert.doesNotMatch(pv.corpo, /http|token|palavra-passe:/i); assert.equal(pv.modo, 'ensaio');
  assert.equal((await env.DB.prepare('SELECT COUNT(*) n FROM emails_fila').first()).n, 0, 'a prévia não grava nada');
  assert.equal(await st(post(env, ck.cc1, '/api/pedidos/email-enviar', { pedido: 'pd1' })), 422, 'sem confirmação');
  assert.equal(await st(post(env, ck.cc1, '/api/pedidos/email-enviar', { pedido: 'pd1', confirmar: 'true' })), 422, 'confirmação tem de ser booleana');
  const ok = await post(env, ck.cc1, '/api/pedidos/email-enviar', { pedido: 'pd1', confirmar: true });
  assert.equal(ok.status, 200); const j = await ok.json();
  assert.equal(j.estado, 'simulado', 'no ensaio o estado real é simulado, nunca "enviado"');
  assert.equal(await st(post(env, ck.cc1, '/api/pedidos/email-enviar', { pedido: 'pd1', confirmar: true })), 409, 'duplicado no mesmo dia');
  assert.equal((await env.DB.prepare("SELECT COUNT(*) n FROM emails_fila WHERE tipo='pedido_documentos'").first()).n, 1);
  assert.ok(await env.DB.prepare("SELECT 1 FROM auditoria WHERE acao = 'email.pedido_documentos' AND entidade_id = 'pd1'").first());
  const h = await (await post(env, ck.cc1, '/api/pedidos/email-previa', { pedido: 'pd1' })).json();
  assert.equal(h.historico.length, 1); assert.equal(h.historico[0].estado, 'simulado');
});

test('pedido por e-mail: carteira, permissão, estado do pedido e e-mail do cliente', async () => {
  const { env, ck, c } = await cenarioPedido();
  assert.equal(await st(post(env, ck.cc2, '/api/pedidos/email-enviar', { pedido: 'pd1', confirmar: true })), 404, 'fora da carteira');
  assert.equal(await st(post(env, ck.cc2, '/api/pedidos/email-previa', { pedido: 'pd1' })), 404);
  assert.equal(await st(post(env, ck.au, '/api/pedidos/email-previa', { pedido: 'pd1' })), 403, 'sem permissão de criar pedidos');
  assert.equal(await st(post(env, ck.cc1, '/api/pedidos/email-previa', { pedido: 'nao-existe' })), 404);
  assert.equal(await st(post(env, ck.cc1, '/api/pedidos/email-previa', {})), 404);
  await env.DB.prepare("UPDATE clientes SET email = '' WHERE id = ?").bind(c.id).run();
  assert.equal(await st(post(env, ck.cc1, '/api/pedidos/email-previa', { pedido: 'pd1' })), 422, 'cliente sem e-mail');
  await env.DB.prepare("UPDATE clientes SET email = 'cliente@ficticio.test' WHERE id = ?").bind(c.id).run();
  await env.DB.prepare("UPDATE pedidos SET estado = 'cancelado' WHERE id = 'pd1'").run();
  assert.equal(await st(post(env, ck.cc1, '/api/pedidos/email-previa', { pedido: 'pd1' })), 409, 'pedido não aberto');
  assert.equal((await env.DB.prepare('SELECT COUNT(*) n FROM emails_fila').first()).n, 0);
});

test('fila (admin): só o Administrador vê e gere; lista sem corpo; cancelar só pendentes', async () => {
  const { env, ck } = await cenarioPedido();
  await post(env, ck.cc1, '/api/pedidos/email-enviar', { pedido: 'pd1', confirmar: true });
  await enfileirar(env.DB, { tipo: 'alerta_prazos', para: 'p@ficticio.test', assunto: 'x', corpo: 'segredo-do-corpo', dedup: 'pend' });
  for (const k of ['cc1', 'af', 'au']) { assert.equal(await st(get(env, ck[k], '/api/emails')), 403, k); assert.equal(await st(post(env, ck[k], '/api/emails', { acao: 'processar' })), 403, k); }
  const l = await get(env, ck.sg, '/api/emails'); const t = await l.text();
  assert.doesNotMatch(t, /segredo-do-corpo/); const j = JSON.parse(t);
  assert.equal(j.resumo.simulado, 1); assert.equal(j.resumo.pendente, 1); assert.equal(j.modo, 'ensaio');
  const pend = j.emails.find((e) => e.estado === 'pendente'); const sim = j.emails.find((e) => e.estado === 'simulado');
  assert.equal(await st(post(env, ck.sg, '/api/emails', { acao: 'cancelar', id: sim.id })), 409);
  assert.equal(await st(post(env, ck.sg, '/api/emails', { acao: 'cancelar', id: pend.id })), 200);
  assert.equal(await st(post(env, ck.sg, '/api/emails', { acao: 'xpto' })), 422);
});

test('cron: a rotina agendada gera os alertas e processa a fila sem enviar nada em modo de ensaio', async () => {
  const { env, ids, mk } = await ambienteConfirmado();
  const c = await mk({});
  await env.DB.prepare("INSERT INTO pedidos (id,cliente,titulo,descricao,prazo,estado,criado_por,ver,criado_em,atualizado_em) VALUES ('p9',?,'Faturas','', ?, 'aberto', ?, 1, ?, ?)").bind(c.id, dia(-2), ids.cc1, Date.now(), Date.now()).run();
  const { default: app } = await import('../worker/index.mjs');
  await app.scheduled({}, env);
  const m = await env.DB.prepare("SELECT estado FROM emails_fila WHERE tipo='alerta_documentos'").first();
  assert.equal(m.estado, 'simulado');
});
