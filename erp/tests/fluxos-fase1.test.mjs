// RD-FLUXOS-01, fase 1: impedimentos (B04), geração diária (B05), enquadramento (B06), transferência (B07), suspensão (B08) e cadastro incompleto (B09).
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { ambiente, pedido, falha } from './_helpers.mjs';
import { tratar } from '../worker/rotas.mjs';
import { rotinaDiaria, gerarPeriodo, mesAtual, refDe } from '../worker/geracao.mjs';

const N = mesAtual(); // mês corrente, em meses seguidos
const ref = (d) => refDe(N + d);
const per = (d) => { const n = N + d; return { y: Math.floor(n / 12), m: n % 12 }; };
const q = (env, sql, ...a) => env.DB.prepare(sql).bind(...a).all().then((r) => r.results);
const um = async (env, sql, ...a) => (await q(env, sql, ...a))[0];
async function cena() {
  const a = await ambiente(tratar);
  const chamar = (c, b, k = 'sg') => tratar(pedido('POST', c, b, a.ck[k]), a.env).then((r) => r.json());
  const estado = (id) => um(a.env, 'SELECT * FROM obrigacoes WHERE id = ?', id);
  const id = (c, d, o) => { const { y, m } = per(d); return `${y}-${m}-${c}-${o}`; };
  const mudar = async (c, d, o, ...passos) => { for (const [st, extra] of passos) { const { ver } = await estado(id(c, d, o)); await chamar('/api/obrigacoes/alterar', { pedidos: [{ ...per(d), c, o, st, ver, ...extra }] }); } };
  const impedir = async (c, d, o, tipo, motivo, resolve, k = 'sg') => { const { ver } = await estado(id(c, d, o)); await chamar('/api/obrigacoes/impedimento', { acao: 'abrir', pedidos: [{ ...per(d), c, o, ver }], tipo, motivo, resolve }, k); return (await q(a.env, 'SELECT id FROM impedimentos WHERE obrigacao = ? ORDER BY rowid DESC', id(c, d, o)))[0].id; };
  // Prévia e gravação com a mesma decisão, como no formulário.
  const editar = async (cliente, mudanca) => { const p = await chamar('/api/clientes/previa', { cliente, mudanca }); const r = await chamar('/api/clientes', { cliente, mudanca, marca: p.marca }); return { p, cliente: r.cliente }; };
  return { ...a, chamar, estado, id, mudar, impedir, editar };
}

test('B04: dois impedimentos, a etapa não muda e só avança quando o último fecha', async () => {
  const { env, mk, ids, chamar, estado, id, mudar, impedir } = await cena(); const c = await mk({ firstMonth: ref(-1) }); const o = id(c.id, -1, 'efat');
  await mudar(c.id, -1, 'efat', ['ex']);
  const i1 = await impedir(c.id, -1, 'efat', 'documentos', 'Faltam faturas'), i2 = await impedir(c.id, -1, 'efat', 'acesso', 'Senha recusada', ids.af);
  assert.equal((await estado(o)).estado, 'ex');
  const enviar = async () => chamar('/api/obrigacoes/alterar', { pedidos: [{ ...per(-1), c: c.id, o: 'efat', st: 'rv', ver: (await estado(o)).ver }] });
  await assert.rejects(enviar(), (e) => e.status === 422 && /Senha recusada/.test(e.message) && /Faltam faturas/.test(e.message) && /Pessoa af/.test(e.message));
  assert.equal(await falha(chamar('/api/obrigacoes/impedimento', { acao: 'fechar', id: i1, nota: '' })), 422);
  await chamar('/api/obrigacoes/impedimento', { acao: 'fechar', id: i1, nota: 'Faturas recebidas' });
  assert.equal(await falha(enviar()), 422, 'continua presa pelo segundo');
  assert.equal(await falha(chamar('/api/obrigacoes/impedimento', { acao: 'fechar', id: i1, nota: 'outra vez' })), 409);
  await chamar('/api/obrigacoes/impedimento', { acao: 'fechar', id: i2, nota: 'Senha atualizada' }, 'af');
  assert.equal((await estado(o)).estado, 'ex'); await enviar(); assert.equal((await estado(o)).estado, 'rv');
  const tipos = (await q(env, 'SELECT tipo FROM obrigacoes_eventos WHERE obrigacao = ? ORDER BY id', o)).map((e) => e.tipo);
  assert.deepEqual(tipos, ['estado', 'impedimento', 'impedimento', 'desimpedimento', 'desimpedimento', 'estado']);
});

test('B04: quem resolve tem de ver o cliente; carteira alheia e obrigação entregue recusam', async () => {
  const { mk, ids, ck, env, chamar, mudar, impedir } = await cena(); const c = await mk({ firstMonth: ref(-1) });
  assert.equal(await falha(impedir(c.id, -1, 'efat', 'outro', 'x', ids.tc2)), 422);
  assert.equal(await falha(impedir(c.id, -1, 'efat', 'outro', 'x', undefined, 'tc2')), 404);
  assert.equal(await falha(impedir(c.id, -1, 'efat', 'inventado', 'x')), 422);
  const i = await impedir(c.id, -1, 'efat', 'outro', 'x', ids.sg);
  assert.equal(await falha(tratar(pedido('POST', '/api/obrigacoes/impedimento', { acao: 'fechar', id: i, nota: 'n' }, ck.tc2), env)), 404);
  await chamar('/api/obrigacoes/impedimento', { acao: 'fechar', id: i, nota: 'n' });
  await mudar(c.id, -1, 'efat', ['ex'], ['rv'], ['ps'], ['su', { evid: 'REF' }]);
  assert.equal(await falha(impedir(c.id, -1, 'efat', 'outro', 'tarde')), 422);
});

test('B04: Não aplicável fecha impedimentos e anular devolve-os', async () => {
  const { env, mk, chamar, estado, id, mudar, impedir } = await cena(); const c = await mk({ firstMonth: ref(-1) }); const o = id(c.id, -1, 'efat');
  const i1 = await impedir(c.id, -1, 'efat', 'cliente', 'Antigo'); await chamar('/api/obrigacoes/impedimento', { acao: 'fechar', id: i1, nota: 'ok' });
  await impedir(c.id, -1, 'efat', 'cliente', 'Atual'); await mudar(c.id, -1, 'efat', ['na', { motivo: 'Dispensada' }]);
  const abertos = () => q(env, 'SELECT motivo FROM impedimentos WHERE obrigacao = ? AND fechado_em IS NULL', o);
  assert.equal((await abertos()).length, 0);
  await chamar('/api/obrigacoes/alterar', { pedidos: [{ ...per(-1), c: c.id, o: 'efat', st: 'pe', ver: (await estado(o)).ver, anular: true }] });
  assert.deepEqual((await abertos()).map((x) => x.motivo), ['Atual']); assert.equal((await estado(o)).estado, 'pe');
});

test('B04: a migração separa etapa e impedimento sem perder motivos nem totais (T3)', () => {
  const s = new DatabaseSync(':memory:'); s.exec('PRAGMA foreign_keys = ON');
  const dir = new URL('../migrations/', import.meta.url), ficheiros = readdirSync(dir).sort(), corte = ficheiros.findIndex((f) => f.startsWith('0022'));
  for (const f of ficheiros.slice(0, corte)) s.exec(readFileSync(new URL(f, dir), 'utf8'));
  s.exec(`INSERT INTO utilizadores (id,email,nome,perfil,sal,hash,iteracoes,criado_em) VALUES ('u1','u@t.pt','U','SG','x','x',1,1);
    INSERT INTO clientes (id,nome,nif,tipo,estado,regime,cc,tc,desde,criado_em,atualizado_em) VALUES ('c1','C','501442600','Coletiva','Ativo','mensal','u1','u1',2024,1,1);`);
  const ob = (def, estado, prev) => s.prepare("INSERT INTO obrigacoes (id,cliente,def,ano,mes,estado,prev,prazo,interno,responsavel) VALUES (?,'c1',?,2026,10,?,?,'2026-12-10','2026-12-07','u1')").run(def, def, estado, prev);
  const ev = (o, de, para, motivo = '') => s.prepare("INSERT INTO obrigacoes_eventos (obrigacao,ver,em,utilizador,perfil,tipo,de,para,motivo) VALUES (?,1,77,'u1','SG','estado',?,?,?)").run(o, de, para, motivo);
  ob('efat', 'ad', null); ev('efat', 'pe', 'ex'); ev('efat', 'ex', 'ad');
  ob('ivad', 'bl', 'rv'); ev('ivad', 'ex', 'rv'); ev('ivad', 'rv', 'bl', 'Sem acesso');
  ob('dmr', 'bl', 'ad'); ev('dmr', 'pe', 'ad'); ev('dmr', 'ad', 'bl', 'Cliente ausente');
  ob('ret', 'ad', null); ob('ssp', 'su', null); ev('ssp', 'ps', 'su');
  for (const f of ficheiros.slice(corte)) s.exec(readFileSync(new URL(f, dir), 'utf8'));
  const st = Object.fromEntries(s.prepare('SELECT id, estado FROM obrigacoes').all().map((r) => [r.id, r.estado]));
  assert.deepEqual(st, { efat: 'ex', ivad: 'rv', dmr: 'pe', ret: 'pe', ssp: 'su' });
  const imp = s.prepare('SELECT obrigacao, tipo, motivo, aberto_em FROM impedimentos ORDER BY obrigacao, tipo').all().map((r) => ({ ...r }));
  assert.deepEqual(imp.map((i) => i.obrigacao + ':' + i.tipo), ['dmr:documentos', 'dmr:outro', 'efat:documentos', 'ivad:outro', 'ret:documentos']);
  assert.equal(imp.find((i) => i.obrigacao === 'ivad').motivo, 'Sem acesso'); assert.equal(imp.find((i) => i.obrigacao === 'ivad').aberto_em, 77);
  assert.equal(s.prepare('SELECT COUNT(*) n FROM obrigacoes').get().n, 5); assert.equal(s.prepare('SELECT COUNT(*) n FROM obrigacoes_eventos').get().n, 7);
  assert.equal(s.prepare('SELECT COUNT(*) n FROM clientes_enquadramento').get().n, 1);
  assert.throws(() => s.exec("UPDATE obrigacoes SET estado = 'bl' WHERE id = 'ssp'"));
  assert.equal(s.prepare('PRAGMA foreign_key_check').all().length, 0);
});

test('B05: a rotina cria a janela, repetir não duplica e consultar não grava', async () => {
  const { env, mk, api } = await cena(); await mk({ firstMonth: ref(-6) }); await env.DB.prepare('DELETE FROM obrigacoes').run();
  const total = async () => (await um(env, 'SELECT COUNT(*) n FROM obrigacoes')).n;
  for (const d of [-1, 4]) { const { y, m } = per(d); const r = await api('GET', `/api/periodo?y=${y}&m=${m}`, null, 'sg'); assert.equal(r.naJanela, d === -1); }
  assert.equal(await total(), 0, 'abrir o mês não cria nada');
  await rotinaDiaria(env.DB); const n = await total(); assert.ok(n > 0);
  assert.deepEqual((await q(env, 'SELECT DISTINCT ano * 12 + mes AS n FROM obrigacoes ORDER BY 1')).map((x) => x.n - N), [-3, -2, -1, 0, 1]);
  assert.equal((await rotinaDiaria(env.DB)).criadas, 0);
  await Promise.all([rotinaDiaria(env.DB), rotinaDiaria(env.DB)]); assert.equal(await total(), n);
  assert.equal((await um(env, "SELECT COUNT(*) n FROM obrigacoes WHERE def = 'fecho'")).n, 0);
});

test('B05: dias sem correr recuperam na execução seguinte', async () => {
  const { env, mk } = await cena(); await mk({ firstMonth: ref(-1) });
  const { y, m } = per(1);
  const r = await rotinaDiaria(env.DB, new Date(Date.UTC(y, m, 4, 6))); // passou o fim do mês sem rotina
  assert.ok(r.criadas > 0); assert.equal((await rotinaDiaria(env.DB, new Date(Date.UTC(y, m, 4, 7)))).criadas, 0);
});

test('B05: falha num cliente não trava os outros, mostra o nome e repete', async () => {
  const { env, mk, api, chamar, ck } = await cena(); const a = await mk({ name: 'Boa, Lda' }), b = await mk({ name: 'Com Erro, Lda', nif: '502000007' });
  await env.DB.prepare('DELETE FROM obrigacoes').run();
  await env.DB.prepare(`CREATE TRIGGER t_falha BEFORE INSERT ON obrigacoes WHEN NEW.cliente = '${b.id}' BEGIN SELECT RAISE(ABORT, 'erro de ensaio'); END`).run();
  await rotinaDiaria(env.DB);
  const n = async (c) => (await um(env, 'SELECT COUNT(*) n FROM obrigacoes WHERE cliente = ?', c)).n;
  assert.ok(await n(a.id) > 0); assert.equal(await n(b.id), 0);
  let g = await api('GET', '/api/geracao', null, 'sg'); assert.deepEqual(g.falhas.map((f) => f.nome), ['Com Erro, Lda']); assert.match(g.falhas[0].causa, /erro de ensaio/); assert.equal(g.parada, false);
  assert.equal(await falha(tratar(pedido('POST', '/api/geracao', { acao: 'repetir' }, ck.af), env)), 403, 'só o Administrador');
  await env.DB.prepare('DROP TRIGGER t_falha').run();
  g = await chamar('/api/geracao', { acao: 'repetir' }); assert.deepEqual(g.falhas, []); assert.ok(await n(b.id) > 0);
  const { y, m } = per(5); assert.ok((await chamar('/api/geracao', { acao: 'mes', y, m })).criadas > 0, 'fora da janela só a pedido');
  assert.equal(await falha(chamar('/api/geracao', { acao: 'mes', y: 'x', m: 1 })), 400);
});

test('B06: mensal para trimestral desde um mês (cenário 3); prévia igual ao resultado', async () => {
  const { env, mk, chamar, estado, id, mudar, editar, impedir } = await cena(); const c = await mk({ firstMonth: ref(-5) });
  const foraTrim = [-3, -2, -1].filter((d) => (per(d).m + 1) % 3 !== 0); // dois meses que não fecham trimestre
  const [a, b] = foraTrim, desde = ref(-3);
  await mudar(c.id, a, 'ivad', ['ex']); await mudar(c.id, b, 'ivad', ['ex'], ['rv'], ['ps'], ['su', { evid: 'REF' }]);
  await impedir(c.id, b, 'ivap', 'outro', 'Tem trabalho');
  const antes = await q(env, 'SELECT id, estado, ver FROM obrigacoes WHERE ano * 12 + mes < ? ORDER BY id', N - 3);
  const novo = { ...c, regime: 'trimestral' };
  await assert.rejects(chamar('/api/clientes', { cliente: novo }), { status: 422 });
  const p0 = await chamar('/api/clientes/previa', { cliente: novo }); assert.deepEqual([p0.pede.enquadramento, p0.faltam], [true, ['desde']]);
  const { p, cliente } = await editar(novo, { desde }); assert.equal(cliente.regime, 'trimestral');
  const S = async (d, o) => (await estado(id(c.id, d, o)));
  assert.equal((await S(a, 'ivad')).estado, 'ex'); assert.match((await S(a, 'ivad')).decidir, /Deixou de se aplicar/);
  assert.equal((await S(b, 'ivad')).estado, 'su'); assert.equal((await S(b, 'ivad')).decidir, '');
  assert.equal((await S(a, 'ivap')).estado, 'na'); assert.equal((await S(b, 'ivap')).estado, 'pe'); assert.ok((await S(b, 'ivap')).decidir);
  assert.deepEqual(await q(env, 'SELECT id, estado, ver FROM obrigacoes WHERE ano * 12 + mes < ? ORDER BY id', N - 3), antes, 'meses anteriores iguais');
  for (const x of p.plano.na) assert.equal((await estado(x.id)).estado, 'na');
  for (const x of p.plano.decidir) assert.ok((await estado(x.id)).decidir);
  assert.ok(p.plano.entregues.some((x) => x.id === id(c.id, b, 'ivad')));
  assert.equal((await um(env, "SELECT COUNT(*) n FROM obrigacoes_eventos WHERE tipo = 'enquadramento'")).n, p.plano.na.length + p.plano.decidir.length);
  // Um mês antigo em falta continua a seguir o regime que tinha então.
  const velho = [-5, -4].find((d) => (per(d).m + 1) % 3 !== 0); await env.DB.prepare('DELETE FROM obrigacoes WHERE id = ?').bind(id(c.id, velho, 'ivap')).run();
  const { y, m } = per(velho); await gerarPeriodo(env.DB, y, m); assert.ok(await S(velho, 'ivap'));
  // Voltar atrás repõe o que a mudança tirou, mas não o que uma pessoa decidiu.
  await chamar('/api/obrigacoes/alterar', { pedidos: [{ ...per(b), c: c.id, o: 'ivap', st: 'na', ver: (await S(b, 'ivap')).ver, motivo: 'Decidido' }] });
  const v = await editar({ ...cliente, regime: 'mensal' }, { desde });
  assert.equal((await S(a, 'ivap')).estado, 'pe'); assert.equal((await S(a, 'ivad')).decidir, ''); assert.equal((await S(b, 'ivap')).estado, 'na'); assert.ok(v.p.plano.mantemNa.some((x) => x.id === id(c.id, b, 'ivap')));
});

test('B06: dados alterados entre a prévia e a confirmação pedem nova prévia; nada fica a meio', async () => {
  const { env, mk, chamar, mudar, ck } = await cena(); const c = await mk({ firstMonth: ref(-1), workers: 2 });
  const cliente = { ...c, workers: 0 }, mudanca = { desde: ref(-1) };
  const p = await chamar('/api/clientes/previa', { cliente, mudanca });
  await mudar(c.id, -1, 'dmr', ['ex']);
  await assert.rejects(chamar('/api/clientes', { cliente, mudanca, marca: p.marca }), (e) => e.status === 409 && e.extra.previa);
  assert.equal((await um(env, 'SELECT trabalhadores t FROM clientes WHERE id = ?', c.id)).t, 2);
  assert.equal((await um(env, "SELECT COUNT(*) n FROM obrigacoes WHERE estado = 'na'")).n, 0);
  // Corrida mais apertada: outra pessoa grava já depois de o plano estar feito.
  const p2 = await chamar('/api/clientes/previa', { cliente, mudanca }); const orig = env.DB.batch; let uma = false;
  env.DB.batch = async (l) => { if (!uma && l.some((x) => x._sql.includes('UPDATE clientes SET'))) { uma = true; await env.DB.prepare("UPDATE obrigacoes SET ver = ver + 1 WHERE def = 'ret'").run(); } return orig(l); };
  assert.equal(await falha(chamar('/api/clientes', { cliente, mudanca, marca: p2.marca })), 409); env.DB.batch = orig;
  assert.equal((await um(env, "SELECT COUNT(*) n FROM obrigacoes WHERE estado = 'na'")).n, 0);
  // 2 para 5 trabalhadores não muda as obrigações: guarda sem perguntas.
  assert.equal((await chamar('/api/clientes', { cliente: { ...c, workers: 5 } })).cliente.workers, 5); assert.ok(ck.sg);
});

test('B06: "Decidir se se mantém" fecha ao manter ou ao marcar Não aplicável', async () => {
  const { mk, chamar, estado, id, mudar, editar } = await cena(); const c = await mk({ firstMonth: ref(-1), workers: 2 });
  await mudar(c.id, -1, 'dmr', ['ex']); await mudar(c.id, -1, 'ret', ['ex']); await editar({ ...c, workers: 0 }, { desde: ref(-1) });
  const alvo = async (o) => ({ ...per(-1), c: c.id, o, ver: (await estado(id(c.id, -1, o))).ver });
  assert.equal(await falha(chamar('/api/obrigacoes/manter', await alvo('dmr'), 'tc1')), 403);
  await chamar('/api/obrigacoes/manter', await alvo('dmr')); assert.equal((await estado(id(c.id, -1, 'dmr'))).decidir, ''); assert.equal((await estado(id(c.id, -1, 'dmr'))).estado, 'ex');
  assert.equal(await falha(chamar('/api/obrigacoes/manter', await alvo('dmr'))), 422);
  await mudar(c.id, -1, 'ret', ['na', { motivo: 'Sem trabalhadores' }]); assert.equal((await estado(id(c.id, -1, 'ret'))).decidir, '');
  await chamar('/api/obrigacoes/alterar', { pedidos: [{ ...(await alvo('ret')), st: 'ex', anular: true }] }); assert.ok((await estado(id(c.id, -1, 'ret'))).decidir, 'anular devolve a decisão');
});

const novaTarefa = (chamar, c, owner) => chamar('/api/tarefas', { acao: 'criar', id: 'A-' + crypto.randomUUID(), client: c, title: 'T', owner, due: '2027-01-15', priority: 'Normal' }).then((r) => r.tarefa);

test('B07: mudar de técnico transfere o escolhido; concluídas, autoria e cronómetro ficam (cenário 4)', async () => {
  const { env, mk, ids, estado, id, mudar, impedir, editar, chamar } = await cena(); const c = await mk({ firstMonth: ref(-1) });
  await mudar(c.id, -1, 'efat', ['ex'], ['rv'], ['ps'], ['su', { evid: 'R' }], ['ok']); await mudar(c.id, -1, 'ivad', ['ex']);
  const i = await impedir(c.id, -1, 'ivad', 'outro', 'x', ids.tc1); const t1 = await novaTarefa(chamar, c.id, ids.tc1), t2 = await novaTarefa(chamar, c.id, ids.tc1);
  await chamar('/api/cronometro', { acao: 'iniciar', task: t1.id, activity: 'IVA' }, 'tc1');
  const { p } = await editar({ ...c, tc: ids.tc2 }, { manter: [t2.id] });
  assert.ok(p.pede.transferencia && !p.pede.enquadramento);
  const S = (o) => estado(id(c.id, -1, o));
  assert.equal((await S('efat')).responsavel, ids.tc1); assert.equal((await S('ivad')).responsavel, ids.tc2); assert.equal((await S('ivad')).estado, 'ex');
  const dono = async (x) => (await um(env, 'SELECT responsavel r, autor a FROM tarefas WHERE id = ?', x));
  assert.deepEqual({ ...(await dono(t1.id)) }, { r: ids.tc2, a: ids.sg }); assert.equal((await dono(t2.id)).r, ids.tc1);
  assert.equal((await um(env, 'SELECT resolve r FROM impedimentos WHERE id = ?', i)).r, ids.tc2);
  assert.equal((await um(env, 'SELECT utilizador u FROM cronometros')).u, ids.tc1);
  assert.match((await um(env, "SELECT motivo m FROM obrigacoes_eventos WHERE tipo = 'transferencia' AND obrigacao = ?", id(c.id, -1, 'ivad'))).m, /de Pessoa tc1 para Pessoa tc2/);
});

test('B07: desativar exige destino, transfere tudo e não deixa trabalho na conta', async () => {
  const { env, mk, ids, chamar, impedir, api } = await cena(); const c = await mk({ firstMonth: ref(-1) });
  await impedir(c.id, -1, 'efat', 'outro', 'x', ids.tc1); await novaTarefa(chamar, c.id, ids.tc1);
  const { trabalho } = await chamar('/api/utilizadores/trabalho', { id: ids.tc1 }); assert.equal(trabalho.clientes, 1); assert.ok(trabalho.obrigacoes > 0); assert.equal(trabalho.tarefas, 1); assert.equal(trabalho.impedimentos, 1);
  await assert.rejects(chamar('/api/utilizadores/desativar', { id: ids.tc1 }), (e) => e.status === 422 && e.extra.trabalho.tarefas === 1);
  for (const destino of [ids.tc1, ids.au, ids.cc1, 'nada']) assert.equal(await falha(chamar('/api/utilizadores/desativar', { id: ids.tc1, destino })), 422);
  assert.equal((await um(env, 'SELECT ativo a FROM utilizadores WHERE id = ?', ids.tc1)).a, 1);
  await chamar('/api/utilizadores/desativar', { id: ids.tc1, destino: ids.tc2 });
  const n = await um(env, `SELECT (SELECT COUNT(*) FROM clientes WHERE tc = ?1 OR cc = ?1) + (SELECT COUNT(*) FROM obrigacoes WHERE responsavel = ?1 AND estado NOT IN ('ok','na')) + (SELECT COUNT(*) FROM tarefas WHERE responsavel = ?1 AND estado <> 'Concluída') + (SELECT COUNT(*) FROM impedimentos WHERE resolve = ?1 AND fechado_em IS NULL) AS n`.replaceAll('?1', `'${ids.tc1}'`));
  assert.equal(n.n, 0); assert.equal((await api('GET', '/api/geracao', null, 'sg')).semDono.length, 0);
  await chamar('/api/utilizadores/desativar', { id: ids.tc2, destino: ids.af }); await chamar('/api/utilizadores/desativar', { id: ids.au }); // sem trabalho não pede destino
});

test('B07: responsável desativado não trava outros campos; ao substituir, o trabalho passa todo', async () => {
  const { env, mk, ids, api, chamar, editar } = await cena(); const c = await mk({ firstMonth: ref(-1) });
  await env.DB.prepare('UPDATE utilizadores SET ativo = 0 WHERE id = ?').bind(ids.tc1).run(); // situação anterior à fase 1
  assert.deepEqual((await api('GET', '/api/geracao', null, 'sg')).semDono.map((x) => x.cliente), [c.id]);
  const r = (await chamar('/api/clientes', { cliente: { ...c, phone: '912000000' } })).cliente; assert.equal(r.phone, '912000000');
  const um1 = (await q(env, 'SELECT id FROM obrigacoes LIMIT 1'))[0].id;
  assert.equal(await falha(editar({ ...r, tc: ids.tc2 }, { manter: [um1] })), 422);
  await editar({ ...r, tc: ids.tc2 }, {}); assert.equal((await um(env, 'SELECT COUNT(*) n FROM obrigacoes WHERE responsavel = ?', ids.tc1)).n, 0);
});

test('B08: suspender decide cada pendência, fecha o portal e para a geração (cenário 9); reativar retoma no mês', async () => {
  const { env, mk, estado, id, mudar, editar, chamar } = await cena(); const c = await mk({ firstMonth: ref(-2) });
  await mudar(c.id, -1, 'ivad', ['ex']);
  const pd = (titulo, obrigacao) => chamar('/api/pedidos', { acao: 'criar', cliente: c.id, titulo, prazo: '2027-01-10', obrigacao }).then((r) => r.pedido);
  const solto = await pd('Solto'), doIva = await pd('Do IVA', id(c.id, -1, 'ivad')), doNa = await pd('De uma que sai', id(c.id, 1, 'efat'));
  const conta = await chamar('/api/portal-contas', { cliente: c.id, email: 'x@c.test', nome: 'X' }); const outra = await chamar('/api/portal-contas', { cliente: c.id, email: 'y@c.test', nome: 'Y' }); await chamar('/api/portal-contas/desativar', { id: outra.id });
  const susp = { ...c, status: 'Suspenso' };
  assert.deepEqual((await chamar('/api/clientes/previa', { cliente: susp })).faltam, ['motivo', 'ultimoMes']);
  const { p, cliente } = await editar(susp, { motivo: 'Pausa', nota: 'Férias', ultimoMes: ref(-1) });
  assert.ok(p.plano.suspender.abertas.every((o) => o.na === (o.y * 12 + o.m > N - 1))); assert.equal(cliente.lastMonth, ref(-1)); assert.equal(cliente.suspendedWhy, 'Pausa: Férias');
  assert.equal((await estado(id(c.id, -1, 'ivad'))).estado, 'ex'); assert.equal((await estado(id(c.id, 1, 'efat'))).estado, 'na');
  const ped = Object.fromEntries((await q(env, 'SELECT id, estado FROM pedidos')).map((x) => [x.id, x.estado]));
  assert.deepEqual([ped[solto.id], ped[doIva.id], ped[doNa.id]], ['cancelado', 'aberto', 'cancelado']);
  assert.equal((await um(env, 'SELECT COUNT(*) n FROM portal_utilizadores WHERE ativo = 1')).n, 0);
  assert.equal(await falha(chamar('/api/portal-contas', { cliente: c.id, email: 'z@c.test', nome: 'Z' })), 409);
  const { y, m } = per(2); assert.equal(await gerarPeriodo(env.DB, y, m), 0);
  assert.equal((await rotinaDiaria(env.DB)).criadas, 0);
  const volta = { ...cliente, status: 'Ativo' }; assert.deepEqual((await chamar('/api/clientes/previa', { cliente: volta })).faltam, ['retoma']);
  const r = await editar(volta, { retoma: ref(1), reabrirPortal: true }); assert.equal(r.cliente.firstMonth, ref(1));
  assert.equal((await estado(id(c.id, 0, 'efat'))).estado, 'na', 'mês em pausa não volta'); assert.equal((await estado(id(c.id, 1, 'efat'))).estado, 'pe');
  assert.deepEqual((await q(env, 'SELECT id FROM portal_utilizadores WHERE ativo = 1')).map((x) => x.id), [conta.id], 'a desativada à mão continua fechada');
});

test('B08: a pessoa pode terminar, retirar e manter o portal', async () => {
  const { env, mk, estado, id, editar, chamar } = await cena(); const c = await mk({ firstMonth: ref(-1) });
  await chamar('/api/portal-contas', { cliente: c.id, email: 'x@c.test', nome: 'X' });
  await editar({ ...c, status: 'Suspenso' }, { motivo: 'Saída do gabinete', ultimoMes: ref(0), naoAplicavel: [id(c.id, -1, 'efat')], manterPortal: true });
  assert.equal((await estado(id(c.id, -1, 'efat'))).estado, 'na'); assert.equal((await estado(id(c.id, 1, 'efat'))).estado, 'pe'); assert.equal((await um(env, 'SELECT COUNT(*) n FROM portal_utilizadores WHERE ativo = 1')).n, 1);
});

test('B09: pendência de regime na ficha; guardar sem mudar mantém-na; confirmar ou mudar gera o IVA desde o início', async () => {
  const { env, mk, api, chamar } = await cena(); const c = await mk({ firstMonth: ref(-2) }), d = await mk({ firstMonth: ref(-2), nif: '502000007' });
  await env.DB.prepare('UPDATE clientes SET regime_por_definir = 1').run(); await env.DB.prepare("DELETE FROM obrigacoes WHERE def IN ('efat','ivad','ivap')").run();
  const iva = async (id) => (await um(env, "SELECT COUNT(*) n FROM obrigacoes WHERE cliente = ? AND def = 'ivad'", id)).n;
  const ler = async (id) => (await api('GET', '/api/arranque', null, 'sg')).clientes.find((x) => x.id === id);
  assert.equal((await ler(c.id)).regimePending, true);
  const r = (await chamar('/api/clientes', { cliente: { ...c, phone: '912000000' } })).cliente; assert.equal(r.regimePending, true); assert.equal(await iva(c.id), 0);
  assert.ok((await chamar('/api/obrigacoes/regime/confirmar', { cliente: c.id })).criadas > 0); assert.equal(await iva(c.id), 4); assert.equal((await ler(c.id)).regimePending, false);
  // Escolher outro regime também resolve, sem pedir mês: o anterior nunca foi confirmado.
  const m = (await chamar('/api/clientes', { cliente: { ...d, regime: 'trimestral' } })).cliente; assert.equal(m.regimePending, false);
  assert.equal(await iva(d.id), [-2, -1, 0, 1].filter((x) => (per(x).m + 1) % 3 === 0).length);
});
