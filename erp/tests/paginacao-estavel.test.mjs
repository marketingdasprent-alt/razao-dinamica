// Paginação por posição (cursor): totais reais, navegação estável com inserções, filtro por cliente, pesquisa e pedidos inválidos.
// Dados fictícios, base em memória.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambienteConfirmado, pedido } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';

const st = async (p) => { try { return (await p).status; } catch (e) { return e.status; } };
const get = (env, ck, c) => tratar(pedido('GET', c, null, ck), env);
const json = async (env, ck, c) => (await get(env, ck, c)).json();

async function semear(env, cliente, autor, { contactos = 0, pedidosHist = 0, pedidosAbertos = 0, docs = 0, base = 1_700_000_000_000, prefixo = 'x' } = {}) {
  const lote = []; const db = env.DB;
  for (let i = 0; i < contactos; i++) lote.push(db.prepare("INSERT INTO contactos (id,cliente,canal,tipo,categoria,assunto,nota,estado,autor,em,ver,atualizado_em) VALUES (?,?,'telefone','contacto','nota',?,'','resolvido',?,?,1,?)").bind(prefixo + 'k' + i, cliente, 'Registo ' + i, autor, base + i * 1000, base));
  for (let i = 0; i < pedidosHist; i++) lote.push(db.prepare("INSERT INTO pedidos (id,cliente,titulo,descricao,prazo,estado,criado_por,ver,criado_em,atualizado_em) VALUES (?,?,?,'','2024-01-15','validado',?,1,?,?)").bind(prefixo + 'h' + i, cliente, 'Histórico ' + i, autor, base + i, base));
  for (let i = 0; i < pedidosAbertos; i++) lote.push(db.prepare("INSERT INTO pedidos (id,cliente,titulo,descricao,prazo,estado,criado_por,ver,criado_em,atualizado_em) VALUES (?,?,?,'','2030-12-31','aberto',?,1,?,?)").bind(prefixo + 'a' + i, cliente, 'Aberto ' + i, autor, base + i, base));
  for (let i = 0; i < docs; i++) lote.push(db.prepare("INSERT INTO documentos (id,cliente,nome,tipo,pasta,ano,tamanho,mime,sha256,chave,criado_por,criado_em) VALUES (?,?,?,'Outro','Outros',2025,10,'application/pdf',?,?,?,?)").bind(prefixo + 'd' + i, cliente, 'Ficheiro ' + i + '.pdf', prefixo + 's' + i, prefixo + 'c' + i, autor, base + i));
  for (let i = 0; i < lote.length; i += 400) await db.batch(lote.slice(i, i + 400));
}

test('pedidos em aberto vêm primeiro e o total é o real, mesmo com histórico enorme', async () => {
  const { env, ck, mk, ids } = await ambienteConfirmado();
  const c = await mk({});
  await semear(env, c.id, ids.sg, { pedidosHist: 650, pedidosAbertos: 4 });
  const arr = await json(env, ck.sg, '/api/arranque');
  assert.equal(arr.pedidos.length, 500);
  assert.equal(arr.mais.pedidos, true);
  assert.equal(arr.totais.pedidos.total, 654);
  assert.equal(arr.totais.pedidos.abertos, 4);
  assert.equal(arr.pedidos.filter((p) => p.estado === 'aberto').length, 4, 'os 4 abertos estão na primeira página');
  assert.ok(arr.pedidos.slice(0, 4).every((p) => p.estado === 'aberto'));
  assert.ok(arr.proximo.pedidos);
});

test('navegação por posição: inserções a meio não repetem nem omitem, e a atualização traz o novo', async () => {
  const { env, ck, mk, ids } = await ambienteConfirmado();
  const c = await mk({});
  await semear(env, c.id, ids.sg, { contactos: 1203 });
  const arr = await json(env, ck.sg, '/api/arranque');
  const vistos = arr.contactos.map((x) => x.id);
  let depois = arr.proximo.contactos; let mais = arr.mais.contactos; let n = 0;
  // Entre páginas entram registos novos (mais recentes) e um antigo.
  await semear(env, c.id, ids.sg, { contactos: 2, base: 1_800_000_000_000, prefixo: 'novo' });
  await semear(env, c.id, ids.sg, { contactos: 1, base: 1_600_000_000_000, prefixo: 'velho' });
  while (mais && n++ < 10) {
    const r = await json(env, ck.sg, '/api/pagina?tipo=contactos&depois=' + encodeURIComponent(depois));
    vistos.push(...r.itens.map((x) => x.id)); mais = r.mais; depois = r.proximo;
  }
  assert.equal(new Set(vistos).size, vistos.length, 'sem repetidos');
  for (let i = 0; i < 1203; i++) assert.ok(vistos.includes('xk' + i), 'omitido: xk' + i);
  assert.ok(vistos.includes('velhok0'), 'o registo antigo inserido depois da posição aparece');
  assert.ok(!vistos.includes('novok0'), 'os novos ficam à frente da posição');
  // A atualização (primeira página) traz os novos.
  const p1 = await json(env, ck.sg, '/api/pagina?tipo=contactos');
  assert.ok(p1.itens.slice(0, 2).every((x) => x.id.startsWith('novo')));
  assert.equal(p1.total, 1206);
});

test('ficha: filtro por cliente devolve tudo o que é dele, mesmo na última página global', async () => {
  const { env, ck, mk, ids } = await ambienteConfirmado();
  const a = await mk({ nif: '501442600' }); const z = await mk({ nif: '509442013', name: 'Cliente Z' });
  await semear(env, a.id, ids.sg, { contactos: 600, pedidosHist: 600, docs: 3, prefixo: 'a' });
  await semear(env, z.id, ids.sg, { contactos: 3, pedidosAbertos: 2, docs: 3, base: 1_000_000_000_000, prefixo: 'z' });
  for (const [tipo, esperado] of [['contactos', 3], ['pedidos', 2], ['documentos', 3]]) {
    const r = await json(env, ck.sg, `/api/pagina?tipo=${tipo}&cliente=${z.id}`);
    assert.equal(r.itens.length, esperado, tipo); assert.equal(r.total, esperado); assert.equal(r.mais, false);
    assert.ok(r.itens.every((x) => (x.cliente || x.client) === z.id));
  }
  const global = await json(env, ck.sg, '/api/pagina?tipo=contactos');
  assert.ok(!global.itens.some((x) => x.cliente === z.id), 'Z está depois da primeira página global');
});

test('pesquisa no servidor encontra o que está fora da primeira página; termos inválidos dão 400', async () => {
  const { env, ck, mk, ids } = await ambienteConfirmado();
  const c = await mk({});
  await semear(env, c.id, ids.sg, { docs: 600 });
  await env.DB.prepare("UPDATE documentos SET nome = 'Balancete raro.pdf' WHERE id = 'xd0'").run();
  const r = await json(env, ck.sg, '/api/pagina?tipo=documentos&q=' + encodeURIComponent('balancete raro'));
  assert.equal(r.itens.length, 1); assert.equal(r.total, 1);
  assert.equal((await json(env, ck.sg, '/api/pagina?tipo=documentos&q=' + encodeURIComponent('100%_x'))).itens.length, 0, '% e _ são literais');
  assert.equal(await st(get(env, ck.sg, '/api/pagina?tipo=documentos&q=a')), 400);
  assert.equal(await st(get(env, ck.sg, '/api/pagina?tipo=documentos&q=' + 'a'.repeat(81))), 400);
});

test('páginas inválidas dão 400; depois do fim vem vazio; cursor adulterado não passa', async () => {
  const { env, ck, mk, ids } = await ambienteConfirmado();
  const c = await mk({});
  await semear(env, c.id, ids.sg, { contactos: 520 });
  const base = '/api/pagina?tipo=contactos';
  for (const p of ['0', '-1', 'abc', '1.5', '1001', '99999']) assert.equal(await st(get(env, ck.sg, base + '&pagina=' + p)), 400, 'pagina=' + p);
  assert.equal(await st(get(env, ck.sg, base + '&depois=nao-e-um-cursor')), 400);
  assert.equal(await st(get(env, ck.sg, base + '&depois=' + btoa(JSON.stringify([1])))), 400);
  assert.equal(await st(get(env, ck.sg, base + '&pagina=2&depois=' + btoa(JSON.stringify([1, 'a']))) ), 400);
  assert.equal(await st(get(env, ck.sg, base + '&cliente=' + 'c'.repeat(100))), 400);
  const p2 = await json(env, ck.sg, base + '&pagina=2');
  assert.equal(p2.itens.length, 20); assert.equal(p2.mais, false); assert.equal(p2.proximo, null);
  const alem = await json(env, ck.sg, base + '&pagina=3');
  assert.equal(alem.itens.length, 0); assert.equal(alem.mais, false);
  assert.equal(await st(get(env, ck.sg, '/api/pagina?tipo=utilizadores')), 400);
  assert.equal(await st(tratar(pedido('GET', '/api/pagina?tipo=contactos', null, undefined), env)), 401);
});

test('carteira: contabilista só vê e conta o que é da sua carteira; totais não vazam', async () => {
  const { env, ck, mk, ids } = await ambienteConfirmado();
  const meu = await mk({ cc: ids.cc1, tc: ids.tc1 }); const outro = await mk({ nif: '509442013', cc: ids.cc2, tc: ids.tc2 });
  await semear(env, meu.id, ids.sg, { contactos: 5, docs: 2, prefixo: 'm' });
  await semear(env, outro.id, ids.sg, { contactos: 7, docs: 4, prefixo: 'o' });
  const r = await json(env, ck.cc1, '/api/pagina?tipo=contactos');
  assert.equal(r.total, 5); assert.ok(r.itens.every((x) => x.cliente === meu.id));
  assert.equal((await json(env, ck.cc1, '/api/pagina?tipo=documentos')).total, 2);
  // Filtrar por um cliente de outra carteira não revela nada.
  const x = await json(env, ck.cc1, '/api/pagina?tipo=contactos&cliente=' + outro.id);
  assert.equal(x.itens.length, 0); assert.equal(x.total, 0);
  const arr = await json(env, ck.cc2, '/api/arranque');
  assert.equal(arr.totais.contactos.total, 7); assert.equal(arr.totais.documentos.total, 4);
});
