// Fase 1 (27/12): cargos normais para contas novas, cargo Proprietário só de leitura e auditoria com o nome da conta criada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, pedido, falha } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';

await import('../backoffice/perfis.js');
const UI = globalThis.RDUI;
const req = (env, m, c, b, ck) => tratar(pedido(m, c, b, ck), env);

async function comProprietario() {
  const a = await ambiente(); await a.mk();
  const r = await req(a.env, 'POST', '/api/utilizadores', { email: 'direcao@ensaio.test', nome: 'Direção Sintética', cargo: 'proprietario', palavra: 'Palavra-Segura-123' }, a.ck.sg);
  assert.equal(r.status, 201);
  const { id } = await r.json();
  await a.env.DB.prepare('UPDATE utilizadores SET deve_mudar_pw = 0 WHERE id = ?').bind(id).run();
  const e = await req(a.env, 'POST', '/api/auth/entrar', { email: 'direcao@ensaio.test', palavra: 'Palavra-Segura-123' }, null);
  a.ck.dono = e.headers.get('set-cookie').split(';')[0];
  return { ...a, idDono: id };
}

test('contas novas podem receber Administrativo, Contabilista, Técnico, Auditor e Proprietário, sem rótulo "antigo"', async () => {
  const a = await ambiente();
  const d = await (await req(a.env, 'GET', '/api/cargos', null, a.ck.sg)).json();
  const novos = d.cargos.filter((c) => !c.legado).map((c) => c.id).sort();
  assert.deepEqual(novos, ['administrador', 'administrativo', 'auditor', 'contabilista', 'proprietario', 'tecnico']);
  for (const c of d.cargos.filter((x) => !x.legado)) assert.ok(!/antigo/i.test(c.nome), c.nome);
  for (const id of ['contabilista', 'tecnico', 'auditor', 'proprietario']) {
    const r = await req(a.env, 'POST', '/api/utilizadores', { email: id + '@ensaio.test', nome: 'Conta ' + id, cargo: id, palavra: 'Palavra-Segura-123' }, a.ck.sg);
    assert.equal(r.status, 201, id);
  }
  // Os cargos antigos continuam recusados em contas novas.
  assert.equal(await falha(req(a.env, 'POST', '/api/utilizadores', { email: 'x@ensaio.test', nome: 'X Sintético', cargo: 'legado-cc', palavra: 'Palavra-Segura-123' }, a.ck.sg).then(async (r) => { if (!r.ok) throw Object.assign(new Error(), { status: r.status }); })), 422);
});

test('auditoria da criação de conta mostra nome, email e cargo da conta criada', async () => {
  const a = await comProprietario();
  const aud = await (await req(a.env, 'GET', '/api/auditoria?acao=utilizador.criado', null, a.ck.sg)).json();
  const ev = aud.eventos.find((e) => e.acao === 'utilizador.criado');
  assert.equal(ev.detalhe.nome, 'Direção Sintética');
  assert.equal(ev.detalhe.email, 'direcao@ensaio.test');
  assert.equal(ev.detalhe.cargoNome, 'Proprietário');
  assert.ok(!JSON.stringify(ev).includes('Palavra-Segura'));
});

test('Proprietário: vê tudo o que acompanha a produção e a auditoria, mas não altera nada', async () => {
  const a = await comProprietario();
  const arr = await (await req(a.env, 'GET', '/api/arranque', null, a.ck.dono)).json();
  assert.ok(arr.clientes.length >= 1, 'vê a carteira toda');
  assert.equal((await req(a.env, 'GET', '/api/auditoria', null, a.ck.dono)).status, 200);
  assert.equal((await req(a.env, 'GET', '/api/utilizadores', null, a.ck.dono)).status, 200);
  // Sem escrita nem segredos.
  const c = arr.clientes[0];
  for (const [m, rota, corpo] of [
    ['POST', '/api/clientes', { cliente: { name: 'Novo', nif: '501442600' } }],
    ['POST', '/api/tarefas', { acao: 'criar', id: 'A-' + crypto.randomUUID(), client: c.id, title: 'Teste', owner: a.idDono, priority: 'Normal', due: '2026-12-31' }],
    ['POST', '/api/utilizadores', { email: 'y@ensaio.test', nome: 'Y Sintético', cargo: 'administrativo', palavra: 'Palavra-Segura-123' }],
    ['POST', '/api/cargos', { nome: 'Cargo X', ambito: 'todos', permissoes: [] }],
    ['GET', '/api/cofre/utilizadores', null],
  ]) assert.equal(await falha(req(a.env, m, rota, corpo, a.ck.dono).then(async (r) => { if (!r.ok) throw Object.assign(new Error(), { status: r.status }); })), 403, m + ' ' + rota);
});

test('Proprietário: menu com Painel como entrada, auditoria e horas da equipa, sem gestão de contas', async () => {
  const a = await comProprietario();
  const eu = (await (await req(a.env, 'GET', '/api/arranque', null, a.ck.dono)).json()).eu;
  const cargo = eu.cargo, perm = new Set(eu.permissoes);
  const papel = UI.papelDoCargo(cargo);
  assert.equal(papel, 'AD'); assert.equal(UI.inicio(papel), 's03-dashboard');
  const slugs = UI.navegacao(papel, true, eu.perfil, perm).flatMap((g) => g.items.filter((i) => !i.construcao).map((i) => i.slug));
  for (const s of ['s03-dashboard', 's08-mapa-mensal', 's10-calendario-fiscal', 's11-tarefas-lista', 's04-clientes', 's25-auditoria']) assert.ok(slugs.includes(s), s);
  for (const s of ['s23-permissoes', 's07-cofre-acessos']) assert.ok(!slugs.includes(s), s);
});
