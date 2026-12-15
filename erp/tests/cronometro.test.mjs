// B16 (D08): cronómetro no servidor, registo manual por tarefa, correção auditada, totais e vistas por perfil.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, pedido, falha } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';

const uuid = (p) => p + '-' + crypto.randomUUID();
const prazo = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
const hoje = new Date().toISOString().slice(0, 10);
const diaLisboa = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
const post = (env, ck, c, b) => tratar(pedido('POST', c, b, ck), env);
const get = async (env, ck, c) => (await tratar(pedido('GET', c, null, ck), env)).json();
const crono = (env, ck, b) => post(env, ck, '/api/cronometro', b);

// Relógio do servidor controlado: o Worker usa Date.now().
function relogio() {
  const real = Date.now; let t = real();
  Date.now = () => t;
  return { avanca: (s) => { t += s * 1000; }, agora: () => t, repor: () => { Date.now = real; } };
}

async function base() {
  const a = await ambiente();
  const c = await a.mk(); const d = await a.mk({ name: 'Outro', nif: '502000007', cc: a.ids.cc2, tc: a.ids.tc2 });
  const tarefa = async (cliente, owner) => (await (await post(a.env, a.ck.sg, '/api/tarefas', { acao: 'criar', id: uuid('A'), client: cliente, title: 'T', owner, due: prazo, priority: 'Normal' })).json()).tarefa;
  return { ...a, c, d, t1: await tarefa(c.id, a.ids.tc1), t2: await tarefa(c.id, a.ids.tc1), t3: await tarefa(d.id, a.ids.tc2) };
}

test('cronómetro: inicia ligado à tarefa certa, persiste no servidor e recusa uma segunda sessão', async () => {
  const { env, ck, c, t1, t2, t3 } = await base();
  assert.equal((await get(env, ck.tc1, '/api/cronometro')).cronometro, null);
  assert.equal(await falha(crono(env, ck.tc1, { acao: 'iniciar', task: t3.id, activity: 'IVA' })), 404); // tarefa fora da carteira
  assert.equal(await falha(crono(env, ck.au, { acao: 'iniciar', task: t1.id, activity: 'IVA' })), 403);
  assert.equal(await falha(crono(env, ck.tc1, { acao: 'iniciar', task: t1.id, activity: 'Jogar' })), 422);
  const r = (await (await crono(env, ck.tc1, { acao: 'iniciar', task: t1.id, activity: 'IVA' })).json()).cronometro;
  assert.deepEqual([r.task, r.client, r.activity, r.running], [t1.id, c.id, 'IVA', true]);
  // "Recarregar a página": um novo pedido devolve o mesmo cronómetro.
  const lido = (await get(env, ck.tc1, '/api/cronometro')).cronometro;
  assert.deepEqual([lido.task, lido.registo], [t1.id, r.registo]);
  assert.equal(await falha(crono(env, ck.tc1, { acao: 'iniciar', task: t2.id, activity: 'IVA' })), 409);
  assert.equal(await falha(crono(env, ck.tc1, { acao: 'iniciar', client: c.id, activity: 'IVA' })), 409);
  assert.equal((await (await crono(env, ck.tc1, { acao: 'iniciar', task: t1.id, activity: 'IVA' })).json()).cronometro.registo, r.registo); // repetição
  assert.equal((await get(env, ck.tc2, '/api/cronometro')).cronometro, null); // cada pessoa tem o seu
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM cronometros').first()).n, 1);
});

test('cronómetro: pausa, retoma e finaliza com a duração do servidor, sem duplicar', async () => {
  const { env, ids, ck, c, t1 } = await base(); const r = relogio();
  try {
    const inicio = r.agora();
    await crono(env, ck.tc1, { acao: 'iniciar', task: t1.id, activity: 'Lançamentos' });
    r.avanca(120);
    let s = (await (await crono(env, ck.tc1, { acao: 'pausar' })).json()).cronometro;
    assert.deepEqual([s.running, s.seconds], [false, 120]);
    r.avanca(600); // em pausa não conta
    assert.equal((await get(env, ck.tc1, '/api/cronometro')).cronometro.seconds, 120);
    assert.equal((await (await crono(env, ck.tc1, { acao: 'pausar' })).json()).cronometro.seconds, 120); // pausar de novo não muda nada
    s = (await (await crono(env, ck.tc1, { acao: 'retomar' })).json()).cronometro;
    assert.equal(s.running, true);
    r.avanca(60);
    assert.equal((await get(env, ck.tc1, '/api/cronometro')).cronometro.seconds, 180);
    const f = await (await crono(env, ck.tc1, { acao: 'finalizar', note: 'Lançamentos de novembro' })).json();
    assert.equal(f.cronometro, null);
    assert.deepEqual([f.registo.seconds, f.registo.user, f.registo.client, f.registo.task, f.registo.origin, f.registo.date, f.registo.note],
      [180, ids.tc1, c.id, t1.id, 'cronometro', diaLisboa(inicio), 'Lançamentos de novembro']);
    // Finalizar repetido (rede instável): devolve o mesmo registo e não cria outro.
    const outra = await (await crono(env, ck.tc1, { acao: 'finalizar', registo: s.registo })).json();
    assert.equal(outra.registo.id, f.registo.id);
    assert.equal(await falha(crono(env, ck.tc1, { acao: 'finalizar' })), 404);
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM horas').first()).n, 1);
    assert.equal((await get(env, ck.tc1, '/api/cronometro')).cronometro, null);
    assert.equal((await get(env, ck.tc1, '/api/arranque')).tarefas.find((x) => x.id === t1.id).seconds, 180);
  } finally { r.repor(); }
});

test('cronómetro: menos de 1 minuto não grava e pode ser descartado', async () => {
  const { env, ck, t1 } = await base(); const r = relogio();
  try {
    await crono(env, ck.tc1, { acao: 'iniciar', task: t1.id, activity: 'IVA' });
    r.avanca(30);
    assert.equal(await falha(crono(env, ck.tc1, { acao: 'finalizar' })), 422);
    assert.ok((await get(env, ck.tc1, '/api/cronometro')).cronometro, 'continua ativo');
    assert.equal((await (await crono(env, ck.tc1, { acao: 'descartar' })).json()).cronometro, null);
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM horas').first()).n, 0);
    assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM auditoria WHERE acao = 'cronometro.descartado'").first()).n, 1);
  } finally { r.repor(); }
});

test('horas: registo manual por tarefa fica no cliente da tarefa', async () => {
  const { env, ck, c, d, t1, t3 } = await base();
  const h = { id: uuid('H'), activity: 'IVA', seconds: 1800, date: hoje, task: t1.id, origin: 'manual' };
  const r = (await (await post(env, ck.tc1, '/api/horas', h)).json()).registo;
  assert.deepEqual([r.client, r.task, r.origin], [c.id, t1.id, 'manual']);
  assert.equal(await falha(post(env, ck.tc1, '/api/horas', { ...h, id: uuid('H'), client: d.id })), 422);
  assert.equal(await falha(post(env, ck.tc1, '/api/horas', { ...h, id: uuid('H'), task: t3.id })), 404);
  await post(env, ck.tc1, '/api/horas', h); // repetição
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM horas').first()).n, 1);
});

test('horas: tarefa concluída aceita tempo manual e continua concluída', async () => {
  const { env, ck, t1 } = await base();
  const v = (await get(env, ck.tc1, '/api/arranque')).tarefas.find((t) => t.id === t1.id).versao;
  assert.equal((await post(env, ck.tc1, '/api/tarefas', { acao: 'concluir', id: t1.id, versao: v })).status, 200);
  const r = (await (await post(env, ck.tc1, '/api/horas', { id: uuid('H'), activity: 'IVA', seconds: 1800, date: hoje, task: t1.id, origin: 'manual' })).json()).registo;
  assert.equal(r.task, t1.id);
  const t = (await get(env, ck.tc1, '/api/arranque')).tarefas.find((x) => x.id === t1.id);
  assert.deepEqual([t.col, t.seconds], ['Concluída', 1800]);
});

test('horas: correção só pelo próprio ou SG/AD/AF, com versão e auditoria antes e depois', async () => {
  const { env, ck, t1 } = await base();
  const h = { id: uuid('H'), activity: 'IVA', seconds: 1800, date: hoje, task: t1.id, note: 'a', origin: 'manual' };
  await post(env, ck.tc1, '/api/horas', h);
  const corr = (k, b) => post(env, ck[k], '/api/horas/corrigir', { id: h.id, ...b });
  assert.equal(await falha(corr('tc2', { seconds: 600, versao: 1 })), 403);
  assert.equal(await falha(corr('cc1', { seconds: 600, versao: 1 })), 403); // CC vê, mas não corrige o tempo alheio
  assert.equal(await falha(corr('tc1', { seconds: 30, versao: 1 })), 422);
  assert.equal(await falha(corr('tc1', { seconds: 600, versao: 5 })), 409);
  let r = (await (await corr('tc1', { seconds: 2400, note: 'b', versao: 1 })).json()).registo;
  assert.deepEqual([r.seconds, r.note, r.versao], [2400, 'b', 2]);
  r = (await (await corr('af', { seconds: 2700, versao: 2 })).json()).registo;
  assert.equal(r.seconds, 2700);
  const { results } = await env.DB.prepare("SELECT detalhe FROM auditoria WHERE acao = 'horas.corrigidas' ORDER BY id").all();
  assert.deepEqual(results.map((x) => JSON.parse(x.detalhe)), [
    { de: JSON.parse(results[0].detalhe).de, antes: { segundos: 1800, nota: 'a' }, depois: { segundos: 2400, nota: 'b' } },
    { de: JSON.parse(results[0].detalhe).de, antes: { segundos: 2400, nota: 'b' }, depois: { segundos: 2700, nota: 'b' } },
  ]);
});

test('horas: totais por tarefa e por cliente, só para quem vê o cliente', async () => {
  const { env, ck, c, t1, t2 } = await base();
  for (const [k, task, s] of [['tc1', t1.id, 1800], ['sg', t1.id, 600], ['tc1', t2.id, 900]]) await post(env, ck[k], '/api/horas', { id: uuid('H'), activity: 'IVA', seconds: s, date: hoje, task, origin: 'manual' });
  await post(env, ck.tc1, '/api/horas', { id: uuid('H'), activity: 'Atendimento', seconds: 300, date: hoje, client: c.id, origin: 'manual' });
  assert.equal((await get(env, ck.tc1, '/api/horas/totais?tarefa=' + t1.id)).segundos, 2400);
  assert.equal((await get(env, ck.cc1, '/api/horas/totais?cliente=' + c.id)).segundos, 3600);
  assert.equal(await falha(tratar(pedido('GET', '/api/horas/totais?cliente=' + c.id, null, ck.tc2), env)), 404);
  assert.equal(await falha(tratar(pedido('GET', '/api/horas/totais?tarefa=' + t1.id, null, ck.cc2), env)), 404);
  assert.equal(await falha(tratar(pedido('GET', '/api/horas/totais', null, ck.sg), env)), 404);
});

test('horas: vista diária e mensal por colaborador respeita o perfil', async () => {
  const { env, ids, ck, c, d } = await base();
  const reg = (k, cliente, s) => post(env, ck[k], '/api/horas', { id: uuid('H'), activity: 'IVA', seconds: s, date: hoje, client: cliente, origin: 'manual' });
  await reg('tc1', c.id, 600); await reg('tc1', null, 900); await reg('tc2', d.id, 1200); await reg('cc1', c.id, 300);
  const mes = hoje.slice(0, 8) + '01';
  const q = async (k, u) => (await get(env, ck[k], `/api/horas?de=${mes}&ate=${hoje}${u ? '&utilizador=' + ids[u] : ''}`)).horas;
  assert.equal((await q('sg', 'tc1')).reduce((a, h) => a + h.seconds, 0), 1500);
  assert.equal((await q('au', 'tc2')).length, 1);
  assert.deepEqual([(await q('tc1')).length, (await q('tc1', 'tc2')).length], [2, 0]); // TC só vê as suas
  assert.equal((await q('cc1', 'tc1')).length, 1); // CC: só o tempo da sua carteira
  assert.equal((await q('cc2', 'tc2')).length, 1);
  assert.equal((await get(env, ck.sg, `/api/horas?de=${hoje}&ate=${hoje}`)).horas.length, 4);
});
