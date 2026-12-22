// RD-FLUXOS-01, fase 0: primeiro mês a tratar (B02), pedido ligado à obrigação (B01) e recebidos por validar (B03).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ambiente, pedido, falha } from './_helpers.mjs';
import { tratar } from '../worker/rotas.mjs';
import { mesInicial } from '../worker/clientes.mjs';
import { gerarPeriodo } from '../worker/obrigacoes.mjs';
await import('../backoffice/perfis.js');
const UI = globalThis.RDUI;

const total = async (env, c) => (await env.DB.prepare('SELECT COUNT(*) n FROM obrigacoes WHERE cliente = ?').bind(c).first()).n;

test('B02: nada é gerado antes do primeiro mês a tratar', async () => {
  const { env, mk } = await ambiente(tratar); const c = await mk({ firstMonth: '2026-11' });
  assert.equal(c.firstMonth, '2026-11');
  for (const [y, m] of [[2024, 0], [2025, 10], [2026, 9]]) await gerarPeriodo(env.DB, y, m);
  assert.equal((await env.DB.prepare("SELECT COUNT(*) n FROM obrigacoes WHERE cliente = ? AND ano * 12 + mes < 2026 * 12 + 10").bind(c.id).first()).n, 0);
  await gerarPeriodo(env.DB, 2026, 10); const n = await total(env, c.id); assert.ok(n > 0);
  await gerarPeriodo(env.DB, 2026, 10); assert.equal(await total(env, c.id), n);
  await gerarPeriodo(env.DB, 2030, 0); assert.ok(await total(env, c.id) > n, 'o ano seguinte também gera');
});

test('B02: obrigatório ao criar, preservado quando omitido na edição e validado', async () => {
  const { env, ck, mk } = await ambiente(tratar); const c = await mk({ firstMonth: '2026-10' });
  const gravar = (cliente) => tratar(pedido('POST', '/api/clientes', { cliente }, ck.sg), env);
  const novo = { ...c, id: undefined, nif: '502000007' };
  for (const firstMonth of [undefined, '', '2026-13', '1999-01', '2099-01', 'novembro']) assert.equal(await falha(gravar({ ...novo, firstMonth })), 422, String(firstMonth));
  const { firstMonth, ...semCampo } = c;
  const igual = (await (await gravar({ ...semCampo, phone: '912000000' })).json()).cliente; assert.equal(igual.firstMonth, '2026-10');
  assert.equal(await falha(gravar({ ...igual, firstMonth: '' })), 422, 'não se apaga');
  const mudado = (await (await gravar({ ...igual, firstMonth: '2026-09' })).json()).cliente; assert.equal(mudado.firstMonth, '2026-09');
});

test('B02: adiar o primeiro mês não apaga obrigações existentes', async () => {
  const { env, ck, mk } = await ambiente(tratar); const c = await mk({ firstMonth: '2026-10' });
  await gerarPeriodo(env.DB, 2026, 9); const n = await total(env, c.id); assert.ok(n > 0);
  await tratar(pedido('POST', '/api/clientes', { cliente: { ...c, firstMonth: '2026-12' } }, ck.sg), env);
  await gerarPeriodo(env.DB, 2026, 9); assert.equal(await total(env, c.id), n);
});

test('B02: cliente sem mês (inserção direta) gera, para não esconder prazos; migração dá mês único', async () => {
  const { env, mk } = await ambiente(tratar); const c = await mk();
  await env.DB.prepare("UPDATE clientes SET primeiro_mes = '' WHERE id = ?").bind(c.id).run();
  await gerarPeriodo(env.DB, 2026, 10); assert.ok(await total(env, c.id) > 0);
  assert.match(readFileSync(new URL('../migrations/0021_primeiro_mes.sql', import.meta.url), 'utf8'), /UPDATE clientes SET primeiro_mes = '2026-11'/);
});

test('B02: CSV exige a coluna e aceita os dois formatos', async () => {
  const { env, ck } = await ambiente(tratar);
  const prever = async (csv) => (await (await tratar(pedido('POST', '/api/clientes/prever', { csv }, ck.sg), env)).json()).linhas;
  const cab = 'nome;nif;tipo;estado;regime;cc;tecnico', l = (nif, m) => `Cliente;${nif};Coletiva;Ativo;mensal;cc1@t.pt;tc1@t.pt;${m}`;
  assert.equal(await falha(prever(cab + '\nCliente;501442600;Coletiva;Ativo;mensal;cc1@t.pt;tc1@t.pt')), 422);
  const r = await prever([cab + ';primeiro_mes', l('501442600', '2026-11'), l('502000007', '1/2027'), l('503000000', '')].join('\n'));
  assert.equal(r[0].cliente.primeiro_mes, '2026-11'); assert.equal(r[1].cliente.primeiro_mes, '2027-01'); assert.match(r[2].erro, /primeiro mês/);
  assert.equal(mesInicial('00/2026'), '');
});

test('B01: o pedido criado com a obrigação fica ligado a ela e só à do próprio cliente', async () => {
  const { env, ck, mk, api } = await ambiente(tratar); const a = await mk(), b = await mk({ nif: '502000007' });
  await gerarPeriodo(env.DB, 2026, 10);
  const criar = (cliente, obrigacao) => ({ acao: 'criar', cliente, titulo: 'Documentos', prazo: '2026-12-20', obrigacao });
  const { pedido: p } = await api('POST', '/api/pedidos', criar(a.id, `2026-10-${a.id}-ivad`), 'af');
  assert.equal(p.obrigacao, `2026-10-${a.id}-ivad`);
  const { pedidos } = await api('GET', '/api/arranque', null, 'af'); assert.equal(pedidos.find((x) => x.id === p.id).obrigacao, p.obrigacao);
  assert.equal(await falha(tratar(pedido('POST', '/api/pedidos', criar(b.id, `2026-10-${a.id}-ivad`), ck.af), env)), 422);
});

test('B01: em sessão real o ecrã nunca usa o pedido simulado', () => {
  const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');
  assert.match(app, /case 'send-request': if \(app\.real \|\|/);
  for (const acao of ['new-request', 'pedido-da-celula']) assert.match(app.match(new RegExp(`case '${acao}':.*`))[0], /if \(app\.real\) bNovoPedido\(/);
});

test('B03: pedido recebido pede conferência', () => {
  assert.equal(UI.proximaAcao('Pedido', 'Recebido, por validar'), 'Conferir documentos');
  assert.equal(UI.proximaAcao('Pedido', 'Enviado'), 'Aguardar resposta do cliente');
});
