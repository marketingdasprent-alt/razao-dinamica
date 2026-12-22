// B13 e B22: estados reais, edição com versão, histórico só de inserção e ligação a obrigações.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { ambiente, pedido, falha } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';

const uuid = (p) => p + '-' + crypto.randomUUID();
const prazo = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
const post = (env, ck, c, b) => tratar(pedido('POST', c, b, ck), env);
const get = async (env, ck, c) => (await tratar(pedido('GET', c, null, ck), env)).json();

async function base() {
  const a = await ambiente(); const c = await a.mk(); const id = uuid('A');
  const r = await (await post(a.env, a.ck.cc1, '/api/tarefas', { acao: 'criar', id, client: c.id, title: 'Rever extratos', owner: a.ids.tc1, due: prazo, priority: 'Normal' })).json();
  return { ...a, c, id, t: r.tarefa };
}

test('migração 0013 preserva as tarefas existentes e aceita o estado Em curso', () => {
  const s = new DatabaseSync(':memory:'); s.exec('PRAGMA foreign_keys = ON');
  const fs = readdirSync(new URL('../migrations/', import.meta.url)).sort();
  const corre = (f) => s.exec(readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8'));
  fs.filter((f) => f < '0013').forEach(corre);
  s.exec(`INSERT INTO utilizadores (id,email,nome,perfil,sal,hash,iteracoes,deve_mudar_pw,criado_em) VALUES ('u1','a@t.pt','A','SG','00','00',1,0,1)`);
  s.exec(`INSERT INTO clientes (id,nome,nif,tipo,estado,regime,cc,tc,desde,criado_em,atualizado_em) VALUES ('c1','C','501442600','Coletiva','Ativo','mensal','u1','u1',2020,1,1)`);
  s.exec(`INSERT INTO tarefas (id,cliente,titulo,responsavel,prazo,prioridade,estado,autor,ver,criado_em,atualizado_em) VALUES ('A-1','c1','Antiga','u1','2027-01-10','Alta','Concluída','u1',4,1,2)`);
  assert.throws(() => s.exec(`UPDATE tarefas SET estado = 'Em curso'`));
  fs.filter((f) => f >= '0013').forEach(corre);
  const t = s.prepare('SELECT * FROM tarefas').get();
  assert.deepEqual([t.id, t.titulo, t.estado, t.ver, t.obrigacao], ['A-1', 'Antiga', 'Concluída', 4, null]);
  s.exec(`UPDATE tarefas SET estado = 'Em curso'`);
  assert.throws(() => s.exec(`UPDATE tarefas SET estado = 'Em revisão'`));
  assert.equal(s.prepare('SELECT COUNT(*) AS n FROM pragma_table_info(\'horas\') WHERE name = \'tarefa\'').get().n, 1);
});

test('tarefas: três estados reais com versão, histórico só de inserção e auditoria', async () => {
  const { env, ck, id } = await base();
  assert.equal(await falha(post(env, ck.tc1, '/api/tarefas', { acao: 'estado', id, para: 'Em revisão', versao: 1 })), 400);
  assert.equal(await falha(post(env, ck.tc1, '/api/tarefas', { acao: 'estado', id, para: 'Em curso', versao: 7 })), 409);
  assert.equal(await falha(post(env, ck.tc2, '/api/tarefas', { acao: 'estado', id, para: 'Em curso', versao: 1 })), 404);
  let t = (await (await post(env, ck.tc1, '/api/tarefas', { acao: 'estado', id, para: 'Em curso', versao: 1 })).json()).tarefa;
  assert.deepEqual([t.col, t.versao], ['Em curso', 2]);
  t = (await (await post(env, ck.tc1, '/api/tarefas', { acao: 'estado', id, para: 'Concluída', versao: 2 })).json()).tarefa;
  assert.deepEqual([t.col, t.versao], ['Concluída', 3]);
  t = (await (await post(env, ck.sg, '/api/tarefas', { acao: 'reabrir', id, versao: 3 })).json()).tarefa;
  assert.equal(t.col, 'A fazer');
  const { eventos } = await get(env, ck.tc1, '/api/tarefas/eventos?id=' + id);
  assert.deepEqual(eventos.map((e) => [e.tipo, e.depois.estado]), [['criada', 'A fazer'], ['estado', 'Em curso'], ['estado', 'Concluída'], ['estado', 'A fazer']]);
  assert.equal(await falha(tratar(pedido('GET', '/api/tarefas/eventos?id=' + id, null, ck.tc2), env)), 404);
  await assert.rejects(env.DB.prepare('UPDATE tarefas_eventos SET tipo = ?').bind('estado').run());
  await assert.rejects(env.DB.prepare('DELETE FROM tarefas_eventos').run());
  const n = async (a) => (await env.DB.prepare('SELECT COUNT(*) AS n FROM auditoria WHERE acao = ?').bind(a).first()).n;
  assert.deepEqual([await n('tarefa.estado'), await n('tarefa.concluida'), await n('tarefa.reaberta')], [1, 1, 1]);
});

test('tarefas: editar título, prazo e responsável da carteira, com controlo de versão e histórico', async () => {
  const { env, ids, ck, id } = await base();
  const editar = (k, b) => post(env, ck[k], '/api/tarefas', { acao: 'editar', id, ...b });
  assert.equal(await falha(editar('tc1', { owner: ids.tc2, versao: 1 })), 400); // fora da carteira do cliente
  assert.equal(await falha(editar('tc1', { due: '2027-02-30', versao: 1 })), 400);
  assert.equal(await falha(editar('tc1', { title: ' ', versao: 1 })), 400);
  assert.equal(await falha(editar('tc1', { title: 'Novo', versao: 9 })), 409);
  assert.equal(await falha(editar('cc2', { title: 'Novo', versao: 1 })), 404);
  assert.equal(await falha(editar('au', { title: 'Novo', versao: 1 })), 403);
  const t = (await (await editar('tc1', { title: 'Rever extratos de novembro', due: '2027-01-20', owner: ids.cc1, versao: 1 })).json()).tarefa;
  assert.deepEqual([t.title, t.due, t.owner, t.versao], ['Rever extratos de novembro', '2027-01-20', ids.cc1, 2]);
  assert.equal(await falha(editar('cc1', { title: 'Outra vez', versao: 1 })), 409); // versão antiga
  assert.equal(await falha(editar('tc1', { title: 'Outra vez', versao: 2 })), 403); // deixou de ser responsável
  const { eventos } = await get(env, ck.sg, '/api/tarefas/eventos?id=' + id);
  const ed = eventos.find((e) => e.tipo === 'editada');
  assert.deepEqual(ed.antes, { titulo: 'Rever extratos', prazo, responsavel: ids.tc1 });
  assert.deepEqual(ed.depois, { titulo: 'Rever extratos de novembro', prazo: '2027-01-20', responsavel: ids.cc1 });
  assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM auditoria WHERE acao = 'tarefa.editada'").first()).n, 1);
});

test('tarefas: obrigação opcional do mesmo cliente, ao criar e ao editar (B22)', async () => {
  const { env, ids, ck, mk, c, id } = await base();
  const outro = await mk({ name: 'Outro', nif: '502000007' });
  await get(env, ck.sg, '/api/periodo?y=2026&m=10');
  const ob = `2026-10-${c.id}-ivad`, alheia = `2026-10-${outro.id}-ivad`;
  assert.equal(await falha(post(env, ck.tc1, '/api/tarefas', { acao: 'editar', id, obrigacao: alheia, versao: 1 })), 400);
  assert.equal(await falha(post(env, ck.tc1, '/api/tarefas', { acao: 'editar', id, obrigacao: '2026-10-x-ivad', versao: 1 })), 400);
  let t = (await (await post(env, ck.tc1, '/api/tarefas', { acao: 'editar', id, obrigacao: ob, versao: 1 })).json()).tarefa;
  assert.equal(t.obrigacao, ob); assert.deepEqual(t.obr, { y: 2026, m: 10, c: c.id, o: 'ivad' });
  t = (await (await post(env, ck.tc1, '/api/tarefas', { acao: 'editar', id, obrigacao: null, versao: 2 })).json()).tarefa;
  assert.equal(t.obrigacao, null);
  const nova = { acao: 'criar', id: uuid('A'), client: c.id, title: 'Preparar IVA', owner: ids.tc1, due: prazo, priority: 'Alta', obrigacao: ob };
  assert.equal((await (await post(env, ck.tc1, '/api/tarefas', nova)).json()).tarefa.obrigacao, ob);
  assert.equal((await (await post(env, ck.tc1, '/api/tarefas', nova)).json()).tarefa.obrigacao, ob); // idempotente
  assert.equal(await falha(post(env, ck.tc1, '/api/tarefas', { ...nova, id: uuid('A'), obrigacao: alheia })), 400);
  const lista = (await get(env, ck.tc1, '/api/arranque')).tarefas;
  assert.equal(lista.filter((x) => x.obrigacao === ob).length, 1);
});

test('B14: Fecho mensal fora do menu de todos os perfis, ecrã preservado', async () => {
  await import('../backoffice/perfis.js');
  const UI = globalThis.RDUI;
  for (const papel of ['AF', 'AD']) for (const real of [true, false]) {
    // Em modo real o Fecho mensal só aparece como prévia (nome, sem funções); no protótipo continua fora do menu.
    const it = UI.navegacao(papel, real).flatMap((g) => g.items).find((i) => i.slug === 's14-fecho-mensal');
    if (real) assert.ok(it && it.construcao === true && UI.disponivel('s14-fecho-mensal', true) === false, papel); else assert.ok(!it, papel);
  }
  assert.ok(UI.ECRAS['s14-fecho-mensal'], 'o ecrã continua definido');
});

test('uma tarefa para duas empresas, sem duplicação e com validação da carteira', async () => {
  const {env,ck,ids,mk,c} = await base();
  const outra = await mk({name:'Outra',nif:'502000007'});
  const b = {acao:'criar',id:uuid('A'),client:c.id,clients:[c.id,outra.id],title:'Conferir',owner:ids.tc1,due:prazo,priority:'Normal'};
  for(let i=0;i<2;i++) {
    const r = await (await post(env,ck.cc1,'/api/tarefas',b)).json();
    assert.deepEqual(r.tarefa.clients,b.clients);
  }
  const lista = (await get(env,ck.cc1,'/api/arranque')).tarefas.filter(t => t.id===b.id);
  assert.equal(lista.length,1);
  assert.deepEqual(lista[0].clients,b.clients);
  await env.DB.prepare('UPDATE clientes SET tc = ? WHERE id = ?').bind(ids.tc2,outra.id).run();
  assert.ok(!(await get(env,ck.tc1,'/api/arranque')).tarefas.some(t=>t.id===b.id));
  assert.equal(await falha(post(env,ck.cc1,'/api/tarefas',{...b,id:uuid('A')})),400);
  assert.equal(await falha(post(env,ck.tc1,'/api/tarefas',{acao:'concluir',id:b.id,versao:1})),404);
  for(const id of [c.id,'inexistente']) await assert.rejects(post(env,ck.cc1,'/api/tarefas',{...b,id:uuid('A'),clients:[c.id,id]}), e=>e.status===400);
});
