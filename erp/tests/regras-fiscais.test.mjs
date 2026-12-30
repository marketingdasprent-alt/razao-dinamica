// Página "Regras fiscais": quem a vê, que dados recebe e como descreve os prazos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, falha, pedido } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';
import { OBRIGACOES, versaoRegra } from '../worker/obrigacoes.mjs';

await import('../backoffice/perfis.js');
const UI = globalThis.RDUI;

test('regras fiscais: painel retirado do menu (regras confirmadas) e só valida quem tem a permissão do cargo', () => {
  for (const papel of ['AD', 'AF']) assert.ok(!UI.navegacao(papel, true).some((g) => g.items.some((i) => i.slug === 'regras-fiscais')), papel);
  assert.equal(UI.validaRegras(new Set(['obrigacoes.validar_regras'])), true);
  assert.equal(UI.validaRegras(new Set(['obrigacoes.regras'])), false); assert.equal(UI.confirmaRegime(new Set(['obrigacoes.regras'])), true);
  for (const p of [new Set(['obrigacoes.editar']), null, undefined]) assert.equal(UI.validaRegras(p), false);
});

test('regras fiscais: prazos descritos por extenso', () => {
  const t = (id, meses) => { const r = OBRIGACOES.find((o) => o.id === id); return UI.prazoRegra({ prazo: r.due, agosto: r.agosto, confirmado: r.confirmado }, meses); };
  assert.equal(t('efat'), 'Dia 5 do mês seguinte. Se cair em agosto: 31 de agosto');
  assert.equal(t('ivad'), 'Dia 20 do 2.º mês seguinte. Se cair em agosto: 20 de setembro');
  assert.equal(t('m30'), 'Último dia do 2.º mês seguinte');
  assert.equal(t('pc3', [11]), '15 de dezembro');
  assert.equal(t('mod22'), 'Sem data confirmada');
});

test('regras fiscais: API devolve dúvidas e nota; as dúvidas não mudam a versão da regra', async () => {
  const { env, ck, api } = await ambiente();
  const ler = async () => (await api('GET', '/api/periodo?y=2026&m=11', null, 'cc1')).regras;
  const antes = await ler();
  assert.equal(antes.length, 18);
  assert.ok(antes.find((r) => r.id === 'ies').duvida); assert.equal(antes.find((r) => r.id === 'dmr').duvida, '');
  assert.ok(!versaoRegra(OBRIGACOES.find((r) => r.id === 'ies')).includes(antes.find((r) => r.id === 'ies').duvida));
  const post = (k, b) => tratar(pedido('POST', '/api/obrigacoes/regras/validar', b, ck[k]), env);
  assert.equal(await falha(post('cc1', { id: 'dmr' })), 403);
  assert.equal(await falha(post('af', { id: 'dmr' })), 403, 'Administrativo não valida');
  assert.equal((await post('sg', { id: 'dmr', nota: 'Confirmado pelo CC (teste)' })).status, 200);
  const r = (await ler()).find((x) => x.id === 'dmr');
  assert.deepEqual([r.estado, r.nota, r.validadoPor], ['validada', 'Confirmado pelo CC (teste)', 'Pessoa sg']);
});
