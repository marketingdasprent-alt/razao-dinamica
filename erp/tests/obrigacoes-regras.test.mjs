import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, pedido, falha } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';
import { OBRIGACOES, prazo, feriados, diaUtilSeguinte, estadoRegras, validarRegra, pendencias, confirmarRegime, gerarPeriodo, versaoRegra } from '../worker/obrigacoes.mjs';
import { CARGO_DO_PERFIL, INICIAIS, acessoDe } from '../worker/permissoes.mjs';

const r = (id) => OBRIGACOES.find((x) => x.id === id);
// Sessão construída como no Worker: permissões do cargo inicial correspondente ao perfil.
const S = (id, perfil) => { const k = CARGO_DO_PERFIL[perfil], c = INICIAIS[k]; return { id, perfil, ...acessoDe({ id: k, ...c, permissoes: JSON.stringify(c.permissoes) }) }; };

test('feriados nacionais 2026 e 2027 incluem os móveis', () => {
  const f26 = feriados(2026), f27 = feriados(2027);
  for (const d of ['2026-04-03', '2026-04-05', '2026-06-04', '2026-06-10', '2026-12-08', '2026-12-25']) assert.ok(f26.has(d), d);
  for (const d of ['2027-03-26', '2027-03-28', '2027-05-27']) assert.ok(f27.has(d), d);
});

test('dia não útil passa para o dia útil seguinte', () => {
  assert.equal(diaUtilSeguinte('2026-12-20'), '2026-12-21'); // domingo
  assert.equal(diaUtilSeguinte('2026-06-20'), '2026-06-22'); // sábado
  assert.equal(diaUtilSeguinte('2026-12-25'), '2026-12-28'); // feriado + fim de semana
  assert.equal(diaUtilSeguinte('2026-12-23'), '2026-12-23');
});

test('DMR 2026 coincide com o quadro oficial do Portal das Finanças', () => {
  const esperado = ['2026-01-12', '2026-02-10', '2026-03-10', '2026-04-10', '2026-05-11', '2026-06-11', '2026-07-10', '2026-08-31', '2026-09-10', '2026-10-12', '2026-11-10', '2026-12-10'];
  // mês de referência = mês do prazo menos 1
  esperado.forEach((d, i) => assert.equal(prazo(r('dmr'), i === 0 ? 2025 : 2026, (i + 11) % 12), d));
});

test('retenções e DMIS 2026 coincidem com o quadro oficial (inclui agosto e ajustes)', () => {
  const esperado = ['2026-01-20', '2026-02-20', '2026-03-20', '2026-04-20', '2026-05-20', '2026-06-22', '2026-07-20', '2026-08-31', '2026-09-21', '2026-10-20', '2026-11-20', '2026-12-21'];
  esperado.forEach((d, i) => { const y = i === 0 ? 2025 : 2026, m = (i + 11) % 12; assert.equal(prazo(r('ret'), y, m), d); assert.equal(prazo(r('dmis'), y, m), d); });
});

test('IVA: declaração de 2026 e agosto adiado para setembro', () => {
  assert.equal(prazo(r('ivad'), 2026, 3), '2026-06-22'); // abril -> 20 jun (sábado)
  assert.equal(prazo(r('ivad'), 2026, 5), '2026-09-21'); // junho -> agosto adiado para 21 set (20 é domingo)
  assert.equal(prazo(r('ivad'), 2026, 8), '2026-11-20');
});

test('IVA pagamento 2026: dias ajustados', () => {
  assert.equal(prazo(r('ivap'), 2025, 11), '2026-02-25');
  assert.equal(prazo(r('ivap'), 2026, 1), '2026-04-27'); // fev -> 25 abr (sábado, feriado)
  assert.equal(prazo(r('ivap'), 2026, 9), '2026-12-28');
});

test('regras sem fonte confirmada não geram e não podem ser validadas', async () => {
  const { env, ids, mk } = await ambiente();
  for (const id of ['mod22', 'mod3', 'rcbe']) assert.equal(r(id).confirmado, false);
  await mk({ type: 'Coletiva' });
  await gerarPeriodo(env.DB, 2026, 4);
  const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM obrigacoes WHERE def IN ('mod22','mod3','rcbe')").first()).n;
  assert.equal(n, 0);
  await assert.rejects(validarRegra(env.DB, S(ids.sg, 'SG'), 'mod22'), { status: 422 });
});

test('nada aparece validado sem aprovação registada; só SG e AF aprovam; alterar a regra invalida', async () => {
  const { env, ids } = await ambiente();
  assert.ok((await estadoRegras(env.DB)).every((x) => x.estado === 'por validar'));
  await assert.rejects(validarRegra(env.DB, S(ids.tc1, 'TC'), 'dmr'), { status: 403 });
  await assert.rejects(validarRegra(env.DB, S(ids.au, 'AU'), 'dmr'), { status: 403 });
  await assert.rejects(validarRegra(env.DB, S(ids.af, 'AF'), 'dmr'), { status: 403 }); // Administrativo já não valida
  const v = await validarRegra(env.DB, S(ids.sg, 'SG'), 'dmr');
  assert.equal(v.estado, 'validada'); assert.equal(v.validadoPor, 'Pessoa sg');
  assert.equal((await validarRegra(env.DB, S(ids.sg, 'SG'), 'ret')).estado, 'validada');
  const estado = await estadoRegras(env.DB);
  assert.equal(estado.filter((x) => x.estado === 'validada').length, 2);
  // aprovação de versão antiga não vale para a regra alterada
  const antes = versaoRegra(r('dmr')); r('dmr').due = [1, 12];
  try { assert.notEqual(versaoRegra(r('dmr')), antes); assert.equal((await estadoRegras(env.DB)).find((x) => x.id === 'dmr').estado, 'por validar'); } finally { r('dmr').due = [1, 10]; }
  await assert.rejects(env.DB.prepare('DELETE FROM obrigacoes_regras_validacao').run());
});

test('API do período expõe o estado das regras e das células', async () => {
  const { env, ck, ids, mk, api } = await ambiente();
  await mk({ workers: 2 });
  let p = await api('GET', '/api/periodo?y=2026&m=10', null, 'sg');
  assert.ok(p.regras.length === OBRIGACOES.length && p.regras.every((x) => x.estado === 'por validar'));
  assert.equal(p.linhas[0].celulas.dmr.regra, 'por validar');
  await validarRegra(env.DB, S(ids.sg, 'SG'), 'dmr');
  p = await api('GET', '/api/periodo?y=2026&m=10', null, 'sg');
  assert.equal(p.linhas[0].celulas.dmr.regra, 'validada'); assert.equal(p.linhas[0].celulas.ret.regra, 'por validar');
  assert.ok(ck.sg);
});

test('clientes com regime por definir ficam em pendências e não geram IVA', async () => {
  const { env, ids, mk, api } = await ambiente();
  const a = await mk({ name: 'Pendente', nif: '502000007', intracom: true, workers: 1 }); const b = await mk({ name: 'Definido', nif: '503000000' });
  await env.DB.prepare('UPDATE clientes SET regime_por_definir = 1 WHERE id = ?').bind(a.id).run();
  await env.DB.prepare('DELETE FROM obrigacoes').run(); await gerarPeriodo(env.DB, 2026, 10);
  const p = await api('GET', '/api/periodo?y=2026&m=10', null, 'sg');
  const ob = (id) => Object.keys(p.linhas.find((l) => l.c === id).celulas).sort();
  assert.deepEqual(ob(a.id), ['dmr', 'ret', 'ssdr', 'ssp']); // sem efat, ivad, ivap, recap
  assert.ok(ob(b.id).includes('ivad'));
  assert.deepEqual(p.pendencias.map((x) => x.c), [a.id]);
  // AF vê todas as pendências; TC de outra carteira não vê
  assert.equal((await pendencias(env.DB, S(ids.af, 'AF'))).length, 1);
  assert.deepEqual((await pendencias(env.DB, S(ids.tc2, 'TC'))), []);
});

test('definir o regime ou confirmá-lo resolve a pendência e liberta o IVA', async () => {
  const { env, ids, mk, api } = await ambiente();
  const a = await mk({ name: 'P1', nif: '502000007' }); const b = await mk({ name: 'P2', nif: '503000000' });
  await env.DB.prepare('UPDATE clientes SET regime_por_definir = 1').run();
  await assert.rejects(confirmarRegime(env.DB, S(ids.tc1, 'TC'), a.id), { status: 403 });
  await confirmarRegime(env.DB, S(ids.af, 'AF'), a.id);
  await env.DB.prepare("UPDATE clientes SET regime = 'trimestral' WHERE id = ?").bind(b.id).run(); // trigger
  const p = await api('GET', '/api/periodo?y=2026&m=10', null, 'sg');
  assert.deepEqual(p.pendencias, []);
  assert.equal(p.linhas.length, 2); assert.ok('ivad' in p.linhas.find((l) => l.c === a.id).celulas);
  await assert.rejects(confirmarRegime(env.DB, S(ids.af, 'AF'), a.id), { status: 404 });
});

test('geração para vários clientes ativos é idempotente e os suspensos ficam de fora', async () => {
  const { env, mk } = await ambiente();
  for (let i = 0; i < 5; i++) await mk({ name: 'C' + i, nif: ['500000018','500000026','500000034','500000042','500000050'][i], regime: i % 2 ? 'trimestral' : 'mensal' });
  await env.DB.prepare('DELETE FROM obrigacoes').run();
  const n1 = await gerarPeriodo(env.DB, 2026, 11); const n2 = await gerarPeriodo(env.DB, 2026, 11);
  assert.ok(n1 > 0); assert.equal(n2, 0);
});

test('AF opera obrigações de qualquer carteira: gera, submete, conclui, comenta e anula', async () => {
  const { env, ids, ck, mk, api } = await ambiente();
  const c = await mk({ workers: 1 }); // carteira de cc1/tc1, não de AF
  const p = await api('GET', '/api/periodo?y=2026&m=10', null, 'af');
  const cel = p.linhas.find((l) => l.c === c.id).celulas.dmr; assert.equal(cel.st, 'pe');
  const alt = (pedidos) => api('POST', '/api/obrigacoes/alterar', { pedidos }, 'af');
  const passo = async (st, extra = {}) => { const v = (await api('GET', '/api/periodo?y=2026&m=10', null, 'af')).linhas.find((l) => l.c === c.id).celulas.dmr.ver;
    return alt([{ y: 2026, m: 10, c: c.id, o: 'dmr', st, ver: v, ...extra }]); };
  for (const st of ['ex', 'rv', 'ps']) assert.ok((await passo(st)).eventos, st);
  assert.ok((await passo('su', { evid: 'REF-1' })).eventos);
  assert.ok((await passo('ok')).eventos);
  const f = (await api('GET', '/api/periodo?y=2026&m=10', null, 'af')).linhas.find((l) => l.c === c.id).celulas.dmr; assert.equal(f.st, 'ok');
  assert.ok((await passo('su', { anular: true })).eventos);
  assert.ok((await passo('su', { comentario: 'nota' })).eventos);
  assert.ok(ck.af && ids.af);
});

test('rotas HTTP de validar regra e confirmar regime respeitam o perfil', async () => {
  const { env, ck, mk } = await ambiente();
  const post = (c, b, k) => tratar(pedido('POST', c, b, ck[k]), env);
  assert.equal(await falha(post('/api/obrigacoes/regras/validar', { id: 'dmr' }, 'tc1')), 403);
  assert.equal(await falha(post('/api/obrigacoes/regras/validar', { id: 'dmr', nota: 'ok' }, 'af')), 403, 'Administrativo já não valida regras');
  assert.equal((await (await post('/api/obrigacoes/regras/validar', { id: 'dmr', nota: 'ok' }, 'sg')).json()).estado, 'validada');
  const c = await mk({});
  await env.DB.prepare('UPDATE clientes SET regime_por_definir = 1 WHERE id = ?').bind(c.id).run();
  assert.equal(await falha(post('/api/obrigacoes/regime/confirmar', { cliente: c.id }, 'tc1')), 403);
  assert.equal((await (await post('/api/obrigacoes/regime/confirmar', { cliente: c.id }, 'sg')).json()).ok, true);
  assert.equal(await falha(post('/api/obrigacoes/regime/confirmar', { cliente: c.id }, 'sg')), 404);
});
