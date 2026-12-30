import { tratar as preparar } from './fixture-router.mjs';
// Busca rápida de credenciais e opção "exigir palavra-passe" por utilizador (decisão do PO, 2026-12-15). Só dados sintéticos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, pedido, falha, confirmar } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';

const SENHA = 'Sintetica#Busca-321'; const PALAVRA = 'Palavra-Segura-123';
async function montar() {
  const a = await ambiente(); const { env, ck, ids } = a;
  const post = (c, b, k) => (['/api/cargos','/api/utilizadores/cargo','/api/utilizadores/cofre'].includes(c) ? preparar : tratar)(pedido('POST', c, b, ck[k]), env);
  const c1 = await a.mk({ name: 'Café Ensaio, Lda' });
  const c2 = await a.mk({ name: 'Gráfica Teste, Lda', nif: '500000000', cc: ids.cc2, tc: ids.tc2 });
  const novo = async (client, platform, url) => {
    const { acesso } = await (await post('/api/acessos', { id: 'X-' + crypto.randomUUID(), client, platform, type: 'segredo_externo', holder: ids.af, valid: null, state: 'ativo', ref: '', url }, 'sg')).json();
    await post('/api/cofre/guardar', { id: acesso.id, utilizador: 'u-sintetico', senha: SENHA }, 'sg'); return acesso;
  };
  const x1 = await novo(c1.id, 'Portal das Finanças'); const x2 = await novo(c2.id, 'Segurança Social Direta', 'https://seguranca.example/entrar');
  const procurar = async (q, k) => (await post('/api/cofre/procurar', { q }, k)).json();
  const revelar = (id, k) => post('/api/cofre/revelar', { id, motivo: 'ver' }, k);
  const exigir = (k, v, por) => post('/api/utilizadores/cofre', { id: ids[k], exigir: v }, por);
  // Cargo de carteira com permissão para revelar, para testar o isolamento entre clientes.
  await confirmar(a.env, ck.sg); // reautenticação só para montar o cenário (A1)
  const { cargo } = await (await post('/api/cargos', { nome: 'Carteira com cofre', ambito: 'carteira', permissoes: ['cofre.revelar', 'obrigacoes.editar'] }, 'sg')).json();
  await post('/api/utilizadores/cargo', { id: ids.tc1, cargo: cargo.id }, 'sg');
  ck.tc1 = (await tratar(pedido('POST', '/api/auth/entrar', { email: 'tc1@t.pt', palavra: PALAVRA }), env)).headers.get('set-cookie').split(';')[0];
  await env.DB.prepare('UPDATE sessoes SET reautenticada_ate = NULL').run();
  return { ...a, post, c1, c2, x1, x2, procurar, revelar, exigir };
}
const acoes = async (env, acao) => (await env.DB.prepare('SELECT utilizador, entidade_id, detalhe FROM auditoria WHERE acao = ?').bind(acao).all()).results;

test('busca: por cliente ou serviço, sem acentos, com URL e sem segredos na resposta', async () => {
  const { env, ck, x1, x2, procurar } = await montar();
  assert.deepEqual((await procurar('cafe', 'af')).resultados.map((r) => r.id), [x1.id]);
  assert.deepEqual((await procurar('SEGURANCA social', 'af')).resultados.map((r) => r.id), [x2.id]);
  assert.deepEqual((await procurar('grafica direta', 'af')).resultados.map((r) => r.id), [x2.id]);
  assert.equal((await procurar('inexistente', 'af')).total, 0);
  const r = await tratar(pedido('POST', '/api/cofre/procurar', { q: '' }, ck.af), env); const t = await r.text();
  assert.match(r.headers.get('cache-control'), /no-store/);
  const { results } = await env.DB.prepare('SELECT iv,cifra FROM segredos').all();
  for (const s of [SENHA, 'u-sintetico', ...results.flatMap((l) => [l.iv, l.cifra])]) assert.ok(!t.includes(s));
  const d = JSON.parse(t); assert.equal(d.total, 2);
  assert.deepEqual(Object.keys(d.resultados[0]).sort(), ['cliente', 'id', 'nome', 'segredo', 'servico', 'url']);
  assert.equal(d.resultados.find((l) => l.id === x2.id).url, 'https://seguranca.example/entrar');
});

test('busca: sem sessão 401, sem permissão 403 e só a carteira de cada um', async () => {
  const { env, x1, x2, post, procurar, revelar } = await montar();
  assert.equal(await falha(tratar(pedido('POST', '/api/cofre/procurar', { q: '' }), env)), 401);
  for (const k of ['cc1', 'tc2', 'au']) assert.equal(await falha(post('/api/cofre/procurar', { q: '' }, k)), 403);
  assert.deepEqual((await procurar('', 'tc1')).resultados.map((r) => r.id), [x1.id]);
  assert.equal((await procurar('grafica', 'tc1')).total, 0);
  await post('/api/auth/confirmar', { palavra: PALAVRA }, 'tc1');
  assert.equal((await revelar(x1.id, 'tc1')).status, 200);
  assert.equal(await falha(revelar(x2.id, 'tc1')), 404);
});

test('busca: termo fora da auditoria, no máximo um registo em 5 minutos; pesquisa inválida 422', async () => {
  const { env, ids, post, procurar } = await montar();
  await procurar('', 'af'); assert.equal((await acoes(env, 'cofre.pesquisado')).length, 0);
  await procurar('Termo-Colado-99', 'af'); await procurar('cafe', 'af');
  const ev = await acoes(env, 'cofre.pesquisado');
  assert.equal(ev.length, 1); assert.equal(ev[0].utilizador, ids.af); assert.ok(!ev[0].detalhe.includes('Colado'));
  for (const q of [1, {}, ['a']]) assert.equal(await falha(post('/api/cofre/procurar', { q }, 'af')), 422);
});

test('busca: só devolve URLs https sem credenciais embutidas', async () => {
  const { env, x2, post, c1, ids, procurar } = await montar();
  for (const mau of ['javascript:alert(1)', 'http://inseguro.example', 'https://u:p@mau.example', 'data:text/html,x']) {
    assert.equal(await falha(post('/api/acessos', { id: 'X-' + crypto.randomUUID(), client: c1.id, platform: 'Outra', type: 'segredo_externo', holder: ids.af, valid: null, state: 'ativo', ref: '', url: mau }, 'sg')), 422, mau);
    // Mesmo que um valor destes já estivesse na base, a busca não o entrega.
    await env.DB.prepare('UPDATE acessos SET link = ? WHERE id = ?').bind(mau, x2.id).run();
    assert.equal((await procurar('grafica', 'af')).resultados[0].url, '', mau);
  }
});

test('exigência ligada por omissão: pede palavra-passe, recusa a errada e aceita a certa', async () => {
  const { env, ck, ids, x1, revelar } = await montar();
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM utilizadores WHERE exigir_palavra_cofre = 1').first()).n, Object.keys(ids).length);
  let e; try { await revelar(x1.id, 'af'); } catch (x) { e = x; } assert.equal(e.status, 403); assert.equal(e.extra.reautenticar, true);
  assert.equal(await falha(confirmar(env, ck.af, 'errada')), 403);
  assert.equal(await falha(revelar(x1.id, 'af')), 403);
  await confirmar(env, ck.af);
  assert.equal((await (await revelar(x1.id, 'af')).json()).p, SENHA);
});

test('exigência: cinco palavras erradas bloqueiam a conta', async () => {
  const { env, ck, x1, revelar } = await montar();
  for (let i = 0; i < 5; i++) assert.equal(await falha(confirmar(env, ck.af, 'errada')), 403);
  assert.equal(await falha(confirmar(env, ck.af)), 429);
  assert.equal(await falha(revelar(x1.id, 'af')), 403);
});

test('exigência desligada: dispensa a palavra-passe mas mantém permissão, carteira e auditoria', async () => {
  const { env, ck, ids, x1, x2, revelar, exigir } = await montar();
  await confirmar(env, ck.sg);
  for (const k of ['af', 'tc1', 'cc1', 'au']) assert.equal((await exigir(k, false, 'sg')).status, 200);
  assert.equal((await revelar(x1.id, 'af')).status, 200);
  assert.equal((await tratar(pedido('GET', '/api/cofre/utilizadores', null, ck.af), env)).status, 200);
  for (const k of ['cc1', 'au']) assert.equal(await falha(revelar(x1.id, k)), 403);
  assert.equal((await revelar(x1.id, 'tc1')).status, 200); assert.equal(await falha(revelar(x2.id, 'tc1')), 404);
  assert.ok((await acoes(env, 'acesso.revelado')).some((e) => e.utilizador === ids.af && e.entidade_id === x1.id));
  // Voltar a ligar vale logo na sessão aberta.
  await exigir('af', true, 'sg'); assert.equal(await falha(revelar(x1.id, 'af')), 403);
});

test('exigência: voltar a ligar anula a confirmação ainda válida', async () => {
  const { env, ck, x1, revelar, exigir } = await montar();
  await confirmar(env, ck.sg); await confirmar(env, ck.af); await exigir('af', false, 'sg'); await exigir('af', true, 'sg');
  assert.equal(await falha(revelar(x1.id, 'af')), 403);
});

test('exigência: só quem gere contas a altera, e desligar pede a palavra-passe de quem gere', async () => {
  const { env, ck, ids, post, exigir } = await montar();
  await confirmar(env, ck.af);
  for (const k of ['af', 'cc1', 'tc1', 'au']) { assert.equal(await falha(exigir(k, false, k)), 403); assert.equal(await falha(exigir('sg', false, k)), 403); }
  let e; try { await exigir('sg', false, 'sg'); } catch (x) { e = x; } assert.equal(e.status, 403); assert.equal(e.extra.reautenticar, true);
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM utilizadores WHERE exigir_palavra_cofre = 0').first()).n, 0);
  await confirmar(env, ck.sg); await exigir('af', false, 'sg'); await exigir('af', false, 'sg');
  const ev = await acoes(env, 'utilizador.exigencia_cofre'); assert.equal(ev.length, 1); assert.equal(ev[0].entidade_id, ids.af); assert.deepEqual(JSON.parse(ev[0].detalhe), { exigir: false });
  for (const v of [0, 'false', null]) assert.equal(await falha(post('/api/utilizadores/cofre', { id: ids.af, exigir: v }, 'sg')), 422);
  assert.equal(await falha(post('/api/utilizadores/cofre', { id: 'u_nao', exigir: true }, 'sg')), 404);
  // Quem não gere contas não vê a opção dos outros.
  const lista = async (k) => (await (await tratar(pedido('GET', '/api/utilizadores', null, ck[k]), env)).json()).utilizadores.find((u) => u.id === ids.af);
  assert.equal((await lista('sg')).exigir_palavra_cofre, 0); assert.equal(await falha(lista('af')), 403);
});
