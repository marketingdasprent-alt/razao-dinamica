import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { tratar } from '../worker/index.mjs';
import { criarUtilizador } from '../worker/auth.mjs';
import { nifValido } from '../worker/clientes.mjs';

function d1() {
  const s = new DatabaseSync(':memory:'); s.exec('PRAGMA foreign_keys = ON');
  for (const f of readdirSync(new URL('../migrations/', import.meta.url)).sort()) s.exec(readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8'));
  const ops = (sql, a) => ({
    first: async () => s.prepare(sql).get(...a) ?? null,
    all: async () => ({ results: s.prepare(sql).all(...a) }),
    run: async () => { const r = s.prepare(sql).run(...a); return { meta: { changes: Number(r.changes) } }; },
  });
  const prepare = (sql) => ({ ...ops(sql, []), bind: (...a) => ({ ...ops(sql, a), _sql: sql, _a: a }) });
  return { prepare, batch: async (lista) => { s.exec('BEGIN'); try { for (const x of lista) s.prepare(x._sql).run(...x._a); s.exec('COMMIT'); } catch (e) { s.exec('ROLLBACK'); throw e; } } };
}
const PEPPER = 'p'; const origem = 'http://x.test'; const PW = 'Palavra-Segura-123';
const pedido = (m, c, b, ck) => new Request(origem + c, { method: m, headers: { origin: origem, 'content-type': 'application/json', ...(ck ? { cookie: ck } : {}) }, body: b ? JSON.stringify(b) : undefined });
async function ambiente() {
  const DB = d1(); const env = { DB, PEPPER }; const ids = {};
  for (const [k, perfil] of [['sg', 'SG'], ['cc1', 'CC'], ['cc2', 'CC'], ['tc1', 'TC'], ['tc2', 'TC'], ['af', 'AF']]) {
    ids[k] = await criarUtilizador(DB, PEPPER, { email: k + '@t.pt', nome: 'Pessoa ' + k, perfil, palavra: PW, deveMudar: false });
  }
  const ck = {};
  for (const k of Object.keys(ids)) { const r = await tratar(pedido('POST', '/api/auth/entrar', { email: k + '@t.pt', palavra: PW }), env); ck[k] = r.headers.get('set-cookie').split(';')[0]; }
  return { env, ids, ck };
}
const falha = async (p) => { try { await p; } catch (e) { return e.status; } return 0; };
const cli = (ids, extra = {}) => ({ name: 'Padaria Teste, Lda', nif: '501 442 600', type: 'Coletiva', status: 'Ativo', regime: 'mensal', firstMonth: '2024-01', cc: ids.cc1, tc: ids.tc1, cae: '10711', email: 'geral@padaria.pt', phone: '+351 210 000 000', tags: ['Salários'], ...extra });

test('validação do NIF português', () => {
  assert.equal(nifValido('501442600'), true);
  assert.equal(nifValido('501442601'), false);
  
  assert.equal(nifValido('12345'), false); assert.equal(nifValido('401442600'), false);
});

test('cria, lista e atualiza com controlo de versão', async () => {
  const { env, ids, ck } = await ambiente();
  const c = await (await tratar(pedido('POST', '/api/clientes', { cliente: cli(ids) }, ck.sg), env)).json();
  assert.equal(c.cliente.nif, '501 442 600'); assert.equal(c.cliente.ver, 1);
  const upd = await (await tratar(pedido('POST', '/api/clientes', { cliente: { ...c.cliente, name: 'Padaria Nova, Lda' } }, ck.sg), env)).json();
  assert.equal(upd.cliente.ver, 2); assert.equal(upd.cliente.name, 'Padaria Nova, Lda');
  assert.equal(await falha(tratar(pedido('POST', '/api/clientes', { cliente: { ...c.cliente, name: 'Outra' } }, ck.sg), env)), 409);
  // Campos complementares da ficha gravam e voltam iguais; omitidos mantêm o valor.
  const atual = upd.cliente;
  const extra = { morada: 'Rua A, 1, Lisboa', site: 'www.padaria.pt', irc: 'Geral', rep_nome: 'Ana Silva', rep_nif: '501 442 600', capital: '5 000 €', constituicao: '2015-03-02', since: '2019' };
  const comExtra = await (await tratar(pedido('POST', '/api/clientes', { cliente: { ...atual, ...extra } }, ck.sg), env)).json();
  assert.equal(comExtra.cliente.extra.morada, 'Rua A, 1, Lisboa');
  assert.equal(comExtra.cliente.extra.rep_nif, '501442600');
  assert.equal(comExtra.cliente.since, 2019);
  const semExtra = await (await tratar(pedido('POST', '/api/clientes', { cliente: { id: comExtra.cliente.id, ver: comExtra.cliente.ver, name: 'Padaria Nova, Lda', nif: comExtra.cliente.nif, type: 'Coletiva', status: 'Ativo', regime: 'mensal', cc: comExtra.cliente.cc, tc: comExtra.cliente.tc } }, ck.sg), env)).json();
  assert.equal(semExtra.cliente.extra.capital, '5 000 €');
  assert.equal(await falha(tratar(pedido('POST', '/api/clientes', { cliente: { ...semExtra.cliente, rep_nif: '123' } }, ck.sg), env)), 422);
});

test('vários emails: separados por ; ou vírgula, normalizados e validados um a um', async () => {
  const { env, ids, ck } = await ambiente();
  const c = await (await tratar(pedido('POST', '/api/clientes', { cliente: cli(ids, { email: 'geral@padaria.pt , rh@padaria.pt;contas@padaria.pt' }) }, ck.sg), env)).json();
  assert.equal(c.cliente.email, 'geral@padaria.pt; rh@padaria.pt; contas@padaria.pt');
  assert.equal(await falha(tratar(pedido('POST', '/api/clientes', { cliente: cli(ids, { nif: '502 000 007', email: 'geral@padaria.pt; rh@' }) }, ck.sg), env)), 422);
  const seis = Array.from({ length: 6 }, (_, i) => `e${i}@p.pt`).join('; ');
  assert.equal(await falha(tratar(pedido('POST', '/api/clientes', { cliente: cli(ids, { nif: '502 000 007', email: seis }) }, ck.sg), env)), 422);
});

test('NIF duplicado e inválido são recusados', async () => {
  const { env, ids, ck } = await ambiente();
  await tratar(pedido('POST', '/api/clientes', { cliente: cli(ids) }, ck.sg), env);
  assert.equal(await falha(tratar(pedido('POST', '/api/clientes', { cliente: cli(ids, { name: 'Outro' }) }, ck.sg), env)), 409);
  assert.equal(await falha(tratar(pedido('POST', '/api/clientes', { cliente: cli(ids, { nif: '501442601' }) }, ck.sg), env)), 422);
});

test('cada perfil só vê a sua carteira', async () => {
  const { env, ids, ck } = await ambiente();
  await tratar(pedido('POST', '/api/clientes', { cliente: cli(ids) }, ck.sg), env);
  await tratar(pedido('POST', '/api/clientes', { cliente: cli(ids, { name: 'B', nif: '502 000 007', cc: ids.cc2, tc: ids.tc2 }) }, ck.sg), env);
  const ver = async (k) => (await (await tratar(pedido('GET', '/api/arranque', null, ck[k]), env)).json()).clientes.length;
  assert.deepEqual([await ver('sg'), await ver('cc1'), await ver('cc2'), await ver('tc1'), await ver('tc2'), await ver('af')], [2, 1, 1, 1, 1, 2]);
});

test('escrita: SG/AD/CC/AF; CC só na sua carteira; TC é recusado', async () => {
  const { env, ids, ck } = await ambiente();
  assert.equal(await falha(tratar(pedido('POST', '/api/clientes', { cliente: cli(ids) }, ck.tc1), env)), 403);
  assert.equal((await tratar(pedido('POST', '/api/clientes', { cliente: cli(ids, { name: 'Outra, Lda', nif: '502 000 007', cc: ids.cc2, tc: ids.tc2 }) }, ck.af), env)).status, 200); // administrativo grava em qualquer carteira
  // SG e AF também podem ser responsáveis; TC não pode ser contabilista.
  assert.equal((await tratar(pedido('POST', '/api/clientes', { cliente: cli(ids, { name: 'Terceira, Lda', nif: '503 000 000', cc: ids.sg, tc: ids.af }) }, ck.sg), env)).status, 200);
  assert.equal(await falha(tratar(pedido('POST', '/api/clientes', { cliente: cli(ids, { name: 'Quarta, Lda', nif: '503 000 019', cc: ids.tc1 }) }, ck.sg), env)), 422);
  assert.equal(await falha(tratar(pedido('POST', '/api/clientes', { cliente: cli(ids, { cc: ids.cc2 }) }, ck.cc1), env)), 403);
  const ok = await tratar(pedido('POST', '/api/clientes', { cliente: cli(ids) }, ck.cc1), env);
  assert.equal(ok.status, 200);
  const c = (await ok.json()).cliente;
  assert.equal(await falha(tratar(pedido('POST', '/api/clientes', { cliente: { ...c, name: 'X' } }, ck.cc2), env)), 404);
});

test('responsáveis têm de ser utilizadores ativos com o perfil certo', async () => {
  const { env, ids, ck } = await ambiente();
  assert.equal(await falha(tratar(pedido('POST', '/api/clientes', { cliente: cli(ids, { cc: ids.tc1 }) }, ck.sg), env)), 422);
});

test('importação CSV: prévia não grava; com erros recusa; sem erros grava tudo', async () => {
  const { env, ids, ck } = await ambiente();
  const cab = 'nome;nif;tipo;estado;regime;cc;tecnico;primeiro_mes';
  const bom = `${cab}\nA, Lda;501442600;Coletiva;Ativo;mensal;${ids.cc1};${ids.tc1};2026-11\nB, Lda;502000007;Coletiva;Ativo;trimestral;${ids.cc1};${ids.tc1};2026-11`;
  const prev = await (await tratar(pedido('POST', '/api/clientes/prever', { csv: bom }, ck.sg), env)).json();
  assert.equal(prev.linhas.filter((l) => l.erro).length, 0);
  assert.equal((await (await tratar(pedido('GET', '/api/arranque', null, ck.sg), env)).json()).clientes.length, 0);
  const mau = bom + `\nC, Lda;501442601;Coletiva;Ativo;mensal;${ids.cc1};${ids.tc1};2026-11`;
  assert.equal(await falha(tratar(pedido('POST', '/api/clientes/importar', { csv: mau }, ck.sg), env)), 422);
  assert.equal((await (await tratar(pedido('GET', '/api/arranque', null, ck.sg), env)).json()).clientes.length, 0);
  const porEmail = `${cab}\nD, Lda;503000000;Coletiva;Ativo;mensal;cc1@t.pt;tc1@t.pt;11/2026`;
  assert.equal((await (await tratar(pedido('POST', '/api/clientes/prever', { csv: porEmail }, ck.sg), env)).json()).linhas[0].erro, undefined);
  // Folha exportada por quem não vê emails: o nome serve se for único entre as contas ativas.
  const nome = async (id) => (await env.DB.prepare('SELECT nome FROM utilizadores WHERE id = ?').bind(id).first()).nome;
  const porNome = `${cab}\nE, Lda;503000000;Coletiva;Ativo;mensal;${await nome(ids.cc1)};${await nome(ids.tc1)};11/2026`;
  assert.equal((await (await tratar(pedido('POST', '/api/clientes/prever', { csv: porNome }, ck.sg), env)).json()).linhas[0].erro, undefined);
  await env.DB.prepare('UPDATE utilizadores SET nome = ? WHERE id = ?').bind(await nome(ids.cc1), ids.cc2).run(); // nome repetido: ambíguo
  assert.ok((await (await tratar(pedido('POST', '/api/clientes/prever', { csv: porNome }, ck.sg), env)).json()).linhas[0].erro, 'nome repetido é recusado');
  const r = await (await tratar(pedido('POST', '/api/clientes/importar', { csv: bom }, ck.sg), env)).json();
  assert.equal(r.importados, 2);
  assert.equal(await falha(tratar(pedido('POST', '/api/clientes/importar', { csv: bom }, ck.sg), env)), 422);
});

test('alterações ficam na auditoria', async () => {
  const { env, ids, ck } = await ambiente();
  await tratar(pedido('POST', '/api/clientes', { cliente: cli(ids) }, ck.sg), env);
  const { results } = await env.DB.prepare("SELECT acao FROM auditoria WHERE entidade = 'cliente'").all();
  assert.equal(results.length, 1);
});

test('avença: só o Administrador vê e altera; Contabilista preserva o valor', async () => {
  const { env, ids, ck } = await ambiente();
  const c = (await (await tratar(pedido('POST', '/api/clientes', { cliente: cli(ids, { fee: 250 }) }, ck.sg), env)).json()).cliente;
  assert.equal(c.fee, 250);
  const r = (await (await tratar(pedido('POST', '/api/clientes', { cliente: { ...c, fee: 999, name: 'Renomeado' } }, ck.cc1), env)).json()).cliente;
  assert.equal(r.fee, undefined); assert.equal(r.name, 'Renomeado');
  assert.equal((await env.DB.prepare('SELECT honorario h FROM clientes WHERE id = ?').bind(c.id).first()).h, 250);
  assert.equal(await falha(tratar(pedido('POST', '/api/clientes', { cliente: { ...r, fee: -5 } }, ck.sg), env)), 422);
});
test('Carteira do Administrativo: exportar e reimportar sem editar, preservando meses e responsáveis', async () => {
  await import('../backoffice/perfis.js');
  const { linhasCarteira, csvDeLinhas } = globalThis.RDUI;
  const origem = await ambiente(), destino = await ambiente();
  const ler = async ({env, ck}) => (await tratar(pedido('GET', '/api/arranque', null, ck.af), env)).json();
  const importar = async ({env, ck}, csv) => (await tratar(pedido('POST', '/api/clientes/importar', { csv }, ck.af), env)).json();
  const { ids } = origem;
  const inicial = [
    'nome;nif;tipo;estado;regime;cc;tecnico;primeiro_mes',
    `A, Lda;501442600;Coletiva;Ativo;mensal;${ids.cc1};${ids.tc1};2026-09`,
    `B, Lda;502000007;Coletiva;Ativo;trimestral;${ids.cc2};${ids.tc2};2026-10`,
  ].join('\n');
  assert.equal((await importar(origem, inicial)).importados, 2);
  const { clientes, utilizadores } = await ler(origem);
  const csv = csvDeLinhas(linhasCarteira(clientes, utilizadores, true));
  assert.doesNotMatch(csv, /@t\.pt/);
  assert.equal((await ler(destino)).clientes.length, 0);
  assert.equal((await importar(destino, csv)).importados, 2);
  const d = destino.ids;
  assert.deepEqual((await ler(destino)).clientes.map(c => [c.name, c.firstMonth, c.cc, c.tc]).sort(), [
    ['A, Lda', '2026-09', d.cc1, d.tc1], ['B, Lda', '2026-10', d.cc2, d.tc2]
  ]);
});
