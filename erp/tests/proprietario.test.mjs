// Fase 1 (27/12): cargos normais para contas novas, cargo Proprietário só de leitura e auditoria com o nome da conta criada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, ambienteConfirmado, pedido, falha } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';

await import('../backoffice/perfis.js');
const UI = globalThis.RDUI;
const req = (env, m, c, b, ck) => tratar(pedido(m, c, b, ck), env);

async function comProprietario() {
  const a = await ambienteConfirmado(); await a.mk();
  const r = await req(a.env, 'POST', '/api/utilizadores', { email: 'direcao@ensaio.test', nome: 'Direção Sintética', cargo: 'proprietario', palavra: 'Palavra-Segura-123' }, a.ck.sg);
  assert.equal(r.status, 201);
  const { id } = await r.json();
  await a.env.DB.prepare('UPDATE utilizadores SET deve_mudar_pw = 0 WHERE id = ?').bind(id).run();
  const e = await req(a.env, 'POST', '/api/auth/entrar', { email: 'direcao@ensaio.test', palavra: 'Palavra-Segura-123' }, null);
  a.ck.dono = e.headers.get('set-cookie').split(';')[0];
  return { ...a, idDono: id };
}

test('contas novas só podem receber os 3 cargos pré-definidos (Administrador, Administrativo, Proprietário), sem rótulo "antigo"', async () => {
  const a = await ambienteConfirmado();
  const d = await (await req(a.env, 'GET', '/api/cargos', null, a.ck.sg)).json();
  const novos = d.cargos.filter((c) => !c.legado).map((c) => c.id).sort();
  assert.deepEqual(novos, ['administrador', 'administrativo', 'proprietario']);
  for (const c of d.cargos.filter((x) => !x.legado)) assert.ok(!/antigo/i.test(c.nome), c.nome);
  for (const id of ['administrativo', 'proprietario']) {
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
  // Falha de segurança corrigida: o arranque não envia dados de clientes a quem só tem o Acompanhamento.
  for (const k of ['clientes', 'tarefas', 'acessos', 'documentos', 'pastas', 'pedidos', 'contactos', 'leads']) assert.deepEqual(arr[k] ?? [], [], k + ' tem de vir vazio');
  assert.ok(!JSON.stringify(arr).includes('nif'), 'sem NIF no arranque');
  const sg = await (await req(a.env, 'GET', '/api/arranque', null, a.ck.sg)).json();
  assert.ok(sg.clientes.length >= 1, 'o Administrador continua a ver a carteira');
  assert.equal((await req(a.env, 'GET', '/api/acompanhamento', null, a.ck.dono)).status, 200);
  // Só o Acompanhamento: o registo de ações e a equipa ficam fechados.
  assert.equal(await falha(req(a.env, 'GET', '/api/auditoria', null, a.ck.dono).then(async (r) => { if (!r.ok) throw Object.assign(new Error(), { status: r.status }); })), 403);
  // Sem escrita nem segredos.
  const c = sg.clientes[0];
  for (const [m, rota, corpo] of [
    ['POST', '/api/clientes', { cliente: { name: 'Novo', nif: '501442600' } }],
    ['POST', '/api/tarefas', { acao: 'criar', id: 'A-' + crypto.randomUUID(), client: c.id, title: 'Teste', owner: a.idDono, priority: 'Normal', due: '2026-12-31' }],
    ['POST', '/api/utilizadores', { email: 'y@ensaio.test', nome: 'Y Sintético', cargo: 'administrativo', palavra: 'Palavra-Segura-123' }],
    ['POST', '/api/cargos', { nome: 'Cargo X', ambito: 'todos', permissoes: [] }],
    ['GET', '/api/cofre/utilizadores', null],
  ]) assert.equal(await falha(req(a.env, m, rota, corpo, a.ck.dono).then(async (r) => { if (!r.ok) throw Object.assign(new Error(), { status: r.status }); })), 403, m + ' ' + rota);
});

test('Proprietário: o menu tem só o Acompanhamento da produção', async () => {
  const a = await comProprietario();
  const eu = (await (await req(a.env, 'GET', '/api/arranque', null, a.ck.dono)).json()).eu;
  const cargo = eu.cargo, perm = new Set(eu.permissoes);
  const papel = UI.papelDoCargo(cargo);
  assert.equal(papel, 'PR'); assert.equal(UI.inicio(papel), 'acompanhamento-producao');
  const slugs = UI.navegacao(papel, true, eu.perfil, perm).flatMap((g) => g.items.filter((i) => !i.construcao).map((i) => i.slug));
  assert.deepEqual(slugs, ['acompanhamento-producao']);
});

test('Proprietário: só os endereços do Acompanhamento respondem; o resto é recusado (nada de obrigações, documentos, horas ou cofre)', async () => {
  const a = await comProprietario();
  const ano = new Date().getFullYear();
  const recusa = async (m, rota) => assert.equal(await falha(req(a.env, m, rota, null, a.ck.dono).then(async (r) => { if (!r.ok) throw Object.assign(new Error(), { status: r.status }); })), 403, m + ' ' + rota);
  for (const rota of ['/api/periodo?y=' + ano + '&m=6', '/api/documentos/acompanhamento?ano=' + ano, '/api/horas?de=2026-01-01&ate=2026-12-31', '/api/geracao', '/api/cofre/registo', '/api/cargos', '/api/utilizadores', '/api/auditoria', '/api/horas/totais', '/api/tarefas/eventos?id=x']) await recusa('GET', rota);
  assert.equal((await req(a.env, 'GET', '/api/arranque', null, a.ck.dono)).status, 200);
  assert.equal((await req(a.env, 'GET', '/api/acompanhamento', null, a.ck.dono)).status, 200);
  // O Administrador não é afetado.
  assert.equal((await req(a.env, 'GET', '/api/periodo?y=' + ano + '&m=6', null, a.ck.sg)).status, 200);
});

test('Acompanhamento: a atividade recente não mostra emails', async () => {
  const a = await comProprietario();
  const ac = await (await req(a.env, 'GET', '/api/acompanhamento', null, a.ck.dono)).json();
  assert.ok(!JSON.stringify(ac.recente || []).includes('@'), 'sem emails na atividade recente');
  assert.ok(Array.isArray(ac.recente) && ac.recente.length >= 1, 'a atividade recente continua a existir');
});
