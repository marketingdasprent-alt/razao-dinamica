// Portal do cliente: contas, sessão própria e isolamento integral entre clientes (acesso cruzado).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, falha, origem, pedido } from './_helpers.mjs';
import { tratar } from '../worker/rotas.mjs';
import { periodosPortal } from '../worker/portal.mjs';
import { OBRIGACOES, versaoRegra } from '../worker/obrigacoes.mjs';

const r2 = () => { const m = new Map(); return { m, put: async (k, v) => { m.set(k, v); }, get: async (k) => (m.has(k) ? { body: m.get(k) } : null), delete: async (k) => { m.delete(k); } }; };
const PDF = (t = 'a') => new TextEncoder().encode('%PDF-1.7 ' + t);
const NOVA = 'Nova-Palavra-Cliente-42';

const enviar = (env, ck, idPedido, nome, bytes) => {
  const h = { origin: origem, 'content-type': 'application/octet-stream', 'x-nome': encodeURIComponent(nome) };
  if (ck) h.cookie = ck; if (idPedido !== undefined) h['x-pedido'] = idPedido;
  return tratar(new Request(origem + '/api/portal/entregar', { method: 'POST', headers: h, body: bytes }), env);
};
const entrarPortal = async (env, email, palavra) => {
  const r = await tratar(pedido('POST', '/api/portal/entrar', { email, palavra }), env);
  return { r, ck: r.headers.get('set-cookie').split(';')[0], corpo: await r.json() };
};
// Pedidos inseridos diretamente (a API de pedidos é do Agente B).
async function criarPedido(env, cliente, autor, estado = 'aberto', titulo = 'Extratos de novembro') {
  const id = 'p_' + Math.random().toString(16).slice(2, 10);
  await env.DB.prepare("INSERT INTO pedidos (id,cliente,titulo,descricao,prazo,estado,criado_por,criado_em,atualizado_em) VALUES (?,?,?,'','2026-12-20',?,?,?,?)")
    .bind(id, cliente, titulo, estado, autor, Date.now(), Date.now()).run();
  return id;
}

// Dois clientes (A na carteira de cc1, B na de cc2), uma conta do portal ativa em cada um.
async function cenario() {
  const amb = await ambiente(tratar); const { env, ids, ck, mk } = amb; env.DOCS = r2();
  const A = await mk({ name: 'Alfa Sintética, Lda', nif: '501442600' });
  const B = await mk({ name: 'Beta Sintética, Lda', nif: '502000007', cc: ids.cc2, tc: ids.tc2 });
  const conta = async (cliente, email) => {
    const r = await tratar(pedido('POST', '/api/portal-contas', { cliente, email, nome: 'Contacto ' + email }, ck.sg), env);
    assert.equal(r.status, 201);
    const { palavra } = await r.json();
    const e = await entrarPortal(env, email, palavra);
    await tratar(pedido('POST', '/api/portal/palavra', { atual: palavra, nova: NOVA }, e.ck), env);
    return e.ck;
  };
  return { ...amb, A, B, pa: await conta(A.id, 'a@cliente.test'), pb: await conta(B.id, 'b@cliente.test'),
    pedA: await criarPedido(env, A.id, ids.cc1), pedB: await criarPedido(env, B.id, ids.cc2, 'aberto', 'Faturas de B') };
}
const resumo = async (env, ck, extra = '') => tratar(pedido('GET', '/api/portal/resumo' + extra, null, ck), env);

test('contas do portal: só SG, AD, AF e o CC da carteira criam; palavra devolvida uma vez; auditado', async () => {
  const { env, ck, ids, mk } = await ambiente(tratar);
  const A = await mk({ name: 'Alfa Sintética, Lda' });
  const criar = (k, email) => tratar(pedido('POST', '/api/portal-contas', { cliente: A.id, email, nome: 'Contacto' }, ck[k]), env);
  assert.equal(await falha(criar('tc1', 't@cliente.test')), 403);
  assert.equal(await falha(criar('au', 'u@cliente.test')), 403);
  assert.equal(await falha(criar('cc2', 'x@cliente.test')), 404); // CC de outra carteira
  const r = await criar('cc1', 'a@cliente.test');
  assert.equal(r.status, 201);
  const { id, palavra } = await r.json();
  assert.ok(palavra.length >= 12 && /\d/.test(palavra) && /[a-z]/i.test(palavra));
  assert.equal(await falha(criar('af', 'A@cliente.test')), 409);
  const linha = await env.DB.prepare('SELECT * FROM portal_utilizadores WHERE id = ?').bind(id).first();
  assert.equal(linha.deve_mudar_pw, 1); assert.ok(!JSON.stringify(linha).includes(palavra));
  assert.ok(await env.DB.prepare("SELECT 1 FROM auditoria WHERE acao = 'portal.conta.criada' AND utilizador = ?").bind(ids.cc1).first());
  const lista = await (await tratar(pedido('GET', '/api/portal-contas?cliente=' + A.id, null, ck.ad), env)).json();
  assert.equal(lista.contas.length, 1); assert.equal(lista.contas[0].hash, undefined);
});

test('palavra temporária obriga a mudar antes de ver dados', async () => {
  const { env, ck, mk } = await ambiente(tratar);
  const A = await mk({ name: 'Alfa Sintética, Lda' });
  const { palavra } = await (await tratar(pedido('POST', '/api/portal-contas', { cliente: A.id, email: 'a@cliente.test', nome: 'Ana' }, ck.sg), env)).json();
  const e = await entrarPortal(env, 'a@cliente.test', palavra);
  assert.equal(e.corpo.utilizador.deveMudarPw, true);
  assert.equal(e.corpo.utilizador.cliente.nome, 'Alfa Sintética, Lda');
  assert.match(e.r.headers.get('set-cookie'), /^rd_portal=[a-f0-9]{64}; Path=\/; HttpOnly; SameSite=Strict; Max-Age=28800/);
  assert.equal(await falha(resumo(env, e.ck)), 403);
  assert.equal(await falha(enviar(env, e.ck, 'x', 'a.pdf', PDF())), 403);
  assert.equal(await falha(tratar(pedido('POST', '/api/portal/palavra', { atual: 'errada-123456', nova: NOVA }, e.ck), env)), 403);
  assert.equal(await falha(tratar(pedido('POST', '/api/portal/palavra', { atual: palavra, nova: 'curta1' }, e.ck), env)), 400);
  assert.equal((await tratar(pedido('POST', '/api/portal/palavra', { atual: palavra, nova: NOVA }, e.ck), env)).status, 200);
  assert.equal((await resumo(env, e.ck)).status, 200);
  assert.equal(await falha(entrarPortal(env, 'a@cliente.test', palavra)), 401);
});

test('acesso cruzado: cliente A não lê nem entrega em pedido do cliente B', async () => {
  const { env, A, pa, pb, pedA, pedB, ids } = await cenario();
  const ra = await (await resumo(env, pa)).json();
  assert.equal(ra.cliente.nome, 'Alfa Sintética, Lda');
  assert.deepEqual(ra.pedidos.map((p) => p.id), [pedA]);
  // Parâmetro de cliente forjado é ignorado: a sessão manda.
  const forjado = await (await resumo(env, pa, '?cliente=' + encodeURIComponent('qualquer'))).json();
  assert.deepEqual(forjado.pedidos.map((p) => p.id), [pedA]);
  assert.equal(await falha(enviar(env, pa, pedB, 'faturas.pdf', PDF())), 404);
  assert.equal(env.DOCS.m.size, 0);
  assert.equal((await env.DB.prepare('SELECT estado FROM pedidos WHERE id = ?').bind(pedB).first()).estado, 'aberto');
  // Entrega legítima: R2, documento, ligação com origem portal, pedido recebido, auditoria com o utilizador do portal.
  const r = await (await enviar(env, pa, pedA, 'extrato novembro.pdf', PDF())).json();
  assert.equal(r.pedido.estado, 'recebido');
  assert.equal(env.DOCS.m.size, 1);
  const d = await env.DB.prepare('SELECT * FROM documentos WHERE id = ?').bind(r.documento.id).first();
  assert.equal(d.cliente, A.id); assert.equal(d.criado_por, ids.cc1); assert.equal(d.pasta, 'Outros');
  assert.equal((await env.DB.prepare('SELECT origem FROM pedido_documentos WHERE documento = ?').bind(d.id).first()).origem, 'portal');
  const aud = await env.DB.prepare("SELECT * FROM auditoria WHERE acao = 'portal.documento.entregue'").first();
  assert.match(aud.utilizador, /^pu_/); assert.equal(JSON.parse(aud.detalhe).autor_tecnico, ids.cc1);
  // B não vê nada de A.
  const rb = await (await resumo(env, pb)).json();
  assert.deepEqual(rb.pedidos.map((p) => p.id), [pedB]);
  assert.equal(rb.pedidos[0].documentos.length, 0);
  assert.ok(!JSON.stringify(rb).includes('extrato novembro'));
  const ra2 = await (await resumo(env, pa)).json();
  assert.equal(ra2.pedidos[0].estado, 'recebido'); assert.equal(ra2.pedidos[0].documentos[0].nome, 'extrato novembro.pdf');
});

test('manipulação de X-Pedido, estados fechados, formato e duplicado', async () => {
  const { env, A, pa, pedA, ids } = await cenario();
  assert.equal(await falha(enviar(env, pa, undefined, 'a.pdf', PDF())), 404);
  assert.equal(await falha(enviar(env, pa, '', 'a.pdf', PDF())), 404);
  assert.equal(await falha(enviar(env, pa, "' OR 1=1 --", 'a.pdf', PDF())), 404);
  assert.equal(await falha(enviar(env, pa, 'p_inexistente', 'a.pdf', PDF())), 404);
  const validado = await criarPedido(env, A.id, ids.cc1, 'validado');
  const cancelado = await criarPedido(env, A.id, ids.cc1, 'cancelado');
  assert.equal(await falha(enviar(env, pa, validado, 'a.pdf', PDF())), 409);
  assert.equal(await falha(enviar(env, pa, cancelado, 'a.pdf', PDF())), 409);
  assert.equal(await falha(enviar(env, pa, pedA, 'a.exe', PDF())), 415);
  assert.equal(await falha(enviar(env, pa, pedA, 'a.pdf', new TextEncoder().encode('<html>'))), 415);
  assert.equal(await falha(enviar(env, pa, pedA, '/', PDF())), 422);
  assert.equal((await enviar(env, pa, pedA, 'a.pdf', PDF())).status, 200);
  assert.equal((await enviar(env, pa, pedA, 'b.pdf', PDF('b'))).status, 200); // pedido recebido ainda aceita
  assert.equal(await falha(enviar(env, pa, pedA, 'c.pdf', PDF())), 409); // mesmo conteúdo
  assert.equal(env.DOCS.m.size, 2);
  const lista = await (await resumo(env, pa)).json();
  assert.ok(!lista.pedidos.some((p) => p.id === cancelado));
});

test('sessões separadas: cookie do portal não serve na equipa e vice-versa', async () => {
  const { env, ck, pa } = await cenario();
  for (const [m, c] of [['GET', '/api/auth/eu'], ['GET', '/api/arranque'], ['GET', '/api/portal-contas']]) assert.equal(await falha(tratar(pedido(m, c, null, pa), env)), 401);
  assert.equal(await falha(resumo(env, ck.sg)), 401);
  assert.equal(await falha(tratar(pedido('GET', '/api/portal/eu', null, ck.sg), env)), 401);
  assert.equal(await falha(enviar(env, ck.sg, 'x', 'a.pdf', PDF())), 401);
  // CSRF: escrita de outra origem recusada também no portal.
  const r = new Request(origem + '/api/portal/entrar', { method: 'POST', headers: { origin: 'https://mau.test', 'content-type': 'application/json' }, body: '{}' });
  assert.equal(await falha(tratar(r, env)), 403);
});

test('conta desativada perde a sessão e não volta a entrar; bloqueio por falhas', async () => {
  const { env, ck, pa, A } = await cenario();
  const { id } = await env.DB.prepare("SELECT id FROM portal_utilizadores WHERE email = 'a@cliente.test'").first();
  assert.equal(await falha(tratar(pedido('POST', '/api/portal-contas/desativar', { id }, ck.cc2), env)), 404);
  assert.equal(await falha(tratar(pedido('POST', '/api/portal-contas/desativar', { id }, ck.tc1), env)), 403);
  assert.equal((await tratar(pedido('POST', '/api/portal-contas/desativar', { id }, ck.cc1), env)).status, 200);
  assert.equal(await falha(resumo(env, pa)), 401);
  assert.equal(await falha(entrarPortal(env, 'a@cliente.test', NOVA)), 401);
  assert.ok(await env.DB.prepare("SELECT 1 FROM auditoria WHERE acao = 'portal.conta.desativada' AND entidade_id = ?").bind(id).first());
  for (let i = 0; i < 5; i++) assert.equal(await falha(entrarPortal(env, 'b@cliente.test', 'Errada-123456789')), 401);
  assert.equal(await falha(entrarPortal(env, 'b@cliente.test', NOVA)), 429);
  assert.ok(A.id);
});

test('obrigações: só estado resumido, sem notas, comentários, responsáveis nem internas', async () => {
  const { env, A, B, pa, ids } = await cenario();
  const [atual, anterior] = periodosPortal();
  await env.DB.prepare('DELETE FROM obrigacoes WHERE cliente IN (?, ?)').bind(A.id, B.id).run();
  const ob = (c, def, p, estado, nota) => env.DB.prepare("INSERT INTO obrigacoes (id,cliente,def,ano,mes,estado,prazo,interno,responsavel,evid,nota) VALUES (?,?,?,?,?,?,'2099-12-20','2026-12-17',?,'COMPROVATIVO-INTERNO',?)")
    .bind(`o_${c}_${def}_${p.m}`, c, def, p.y, p.m, estado, ids.tc1, nota).run();
  for (const o of OBRIGACOES) if (o.confirmado) await env.DB.prepare('INSERT INTO obrigacoes_regras_validacao (regra,versao,validado_por,validado_em) VALUES (?,?,?,1)').bind(o.id, versaoRegra(o), ids.af).run();
  await ob(A.id, 'ivad', atual, 'pe', 'NOTA INTERNA SECRETA');
  await env.DB.prepare("INSERT INTO impedimentos (id,obrigacao,tipo,motivo,resolve,aberto_em,aberto_por) VALUES ('i1',?,'documentos','MOTIVO INTERNO',?,1,?)").bind(`o_${A.id}_ivad_${atual.m}`, ids.tc1, ids.tc1).run();
  await ob(A.id, 'efat', atual, 'rv', '');
  await ob(A.id, 'dmr', anterior, 'su', '');
  await ob(A.id, 'ret', anterior, 'ok', '');
  await ob(A.id, 'ssp', atual, 'na', '');
  await ob(A.id, 'fecho', atual, 'ex', '');
  await ob(B.id, 'ivap', atual, 'pe', 'nota de B');
  await env.DB.prepare("INSERT INTO obrigacoes_eventos (obrigacao,ver,em,utilizador,perfil,tipo,de,para,comentario) VALUES (?,1,?,?,'TC','comentario','pe','pe','COMENTARIO INTERNO')")
    .bind(`o_${A.id}_ivad_${atual.m}`, Date.now(), ids.tc1).run();
  const r = await (await resumo(env, pa)).json();
  const txt = JSON.stringify(r.obrigacoes);
  for (const proibido of ['NOTA INTERNA', 'MOTIVO INTERNO', 'COMENTARIO INTERNO', 'COMPROVATIVO', ids.tc1, '2026-12-17', 'nota de B', 'Fecho']) assert.ok(!txt.includes(proibido), proibido);
  assert.deepEqual(Object.keys(r.obrigacoes[0]).sort(), ['ano', 'estado', 'mes', 'nome', 'prazo', 'semPedido']);
  const por = Object.fromEntries(r.obrigacoes.map((o) => [o.nome, o.estado]));
  assert.equal(por['Declaração periódica de IVA'], 'Precisamos de documentos');
  assert.equal(por['Comunicação de faturas (e-fatura/SAF-T)'], 'Em preparação');
  assert.equal(por['Declaração mensal de remunerações (AT)'], 'Entregue');
  assert.equal(por['Pagamento de retenções IRS/IRC'], 'Concluída');
  assert.equal(r.obrigacoes.length, 4);
});


test('reposição da palavra do portal restringe carteira, revoga sessões e obriga mudança', async () => {
  const { env, ck, mk, ids } = await ambiente(tratar);
  const c = await mk({ name: 'Cliente Ensaio, Lda' });
  const criacao = await tratar(pedido('POST', '/api/portal-contas', { cliente: c.id, email: 'repor@cliente.test', nome: 'Ana Ensaio' }, ck.sg), env);
  assert.match(criacao.headers.get('cache-control'), /no-store/);
  const { id, palavra: antiga } = await criacao.json();
  const sessao = await entrarPortal(env, 'repor@cliente.test', antiga);
  const repor = (perfil) => tratar(pedido('POST', '/api/portal-contas/repor', { id }, ck[perfil]), env);
  assert.equal(await falha(repor('tc1')), 403);
  assert.equal(await falha(repor('cc2')), 404);
  const resposta = await repor('cc1'); assert.equal(resposta.status, 200);
  assert.match(resposta.headers.get('cache-control'), /no-store/);
  const { palavra } = await resposta.json(); assert.notEqual(palavra, antiga);
  assert.equal(await falha(resumo(env, sessao.ck)), 401);
  assert.equal(await falha(entrarPortal(env, 'repor@cliente.test', antiga)), 401);
  const nova = await entrarPortal(env, 'repor@cliente.test', palavra);
  assert.equal(nova.corpo.utilizador.deveMudarPw, true);
  assert.equal(await falha(resumo(env, nova.ck)), 403);
  assert.ok(await env.DB.prepare("SELECT 1 FROM auditoria WHERE acao = 'portal.conta.palavra_reposta' AND utilizador = ?").bind(ids.cc1).first());
  await tratar(pedido('POST', '/api/portal-contas/desativar', { id }, ck.sg), env);
  assert.equal(await falha(repor('sg')), 409);
});

test('obrigações no portal: prazo ultrapassado e documentos em falta sem pedido', async () => {
  const { env, A, pa, ids } = await cenario();
  const [p] = periodosPortal();
  await env.DB.prepare('DELETE FROM pedidos WHERE cliente = ?').bind(A.id).run();
  await env.DB.prepare('DELETE FROM obrigacoes WHERE cliente = ?').bind(A.id).run();
  const ob = (def, estado, prazo) => env.DB.prepare("INSERT INTO obrigacoes (id,cliente,def,ano,mes,estado,prazo,interno,responsavel) VALUES (?,?,?,?,?,?,?,'2020-01-01',?)")
    .bind('o_' + def, A.id, def, p.y, p.m, estado, prazo, ids.tc1).run();
  await ob('efat', 'pe', '2020-01-05'); await ob('dmr', 'su', '2020-01-10'); await ob('ret', 'ex', '2099-01-20'); await ob('ivad', 'pe', '2020-01-20');
  await env.DB.prepare("INSERT INTO impedimentos (id,obrigacao,tipo,motivo,resolve,aberto_em,aberto_por) VALUES ('i1','o_ivad','documentos','Faltam extratos',?,1,?)").bind(ids.tc1, ids.tc1).run();
  assert.deepEqual((await (await resumo(env, pa)).json()).obrigacoes, [], 'prazos por validar não chegam ao cliente');
  for (const o of OBRIGACOES) if (o.confirmado) await env.DB.prepare('INSERT INTO obrigacoes_regras_validacao (regra,versao,validado_por,validado_em) VALUES (?,?,?,1)').bind(o.id, versaoRegra(o), ids.af).run();
  const ver = async () => Object.fromEntries((await (await resumo(env, pa)).json()).obrigacoes.map((o) => [o.nome.split(' ').slice(0, 2).join(' '), [o.estado, o.semPedido]]));
  let v = await ver();
  assert.deepEqual(v['Comunicação de'], ['Prazo ultrapassado', false]);
  assert.deepEqual(v['Declaração mensal'], ['Entregue', false], 'entregue não passa a atrasada');
  assert.deepEqual(v['Pagamento de'], ['Em preparação', false]);
  assert.deepEqual(v['Declaração periódica'], ['Precisamos de documentos', true]);
  const agora = Date.now();
  await env.DB.prepare("INSERT INTO pedidos (id,cliente,obrigacao,titulo,descricao,prazo,estado,criado_por,ver,criado_em,atualizado_em) VALUES ('pd1',?,'o_ivad','Extratos','','2099-01-01','aberto',?,1,?,?)").bind(A.id, ids.cc1, agora, agora).run();
  assert.deepEqual((await ver())['Declaração periódica'], ['Precisamos de documentos', false], 'com pedido aberto há onde entregar');
  await env.DB.prepare("UPDATE pedidos SET estado = 'recebido' WHERE id = 'pd1'").run();
  assert.deepEqual((await ver())['Declaração periódica'], ['Prazo ultrapassado', false], 'documentos entregues: já está com o gabinete');
  const r = await (await resumo(env, pa)).json();
  assert.ok(!JSON.stringify(r).includes('o_ivad'), 'o id interno da obrigação não sai');
});
