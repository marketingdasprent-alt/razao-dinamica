// Cargos e permissões (DECISIONS 2026-12-15): migração, divergência do AD, revogação em sessões abertas e último Administrador.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { ambiente, ambienteConfirmado, pedido, falha } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';
import { INICIAIS, TODAS, SO_ADMIN } from '../worker/permissoes.mjs';
import { atribuir } from '../worker/cargos.mjs';

const post = (env, ck, c, b) => tratar(pedido('POST', c, b, ck), env);
const get = (env, ck, c) => tratar(pedido('GET', c, null, ck), env);
const uuid = (p) => p + '-' + crypto.randomUUID();
const prazo = '2026-12-31';
const cargos = async (env, ck) => (await (await get(env, ck, '/api/cargos')).json()).cargos;

const PERMISSOES_POSTERIORES_A_0017 = ['acompanhamento.consultar', 'obrigacoes.validar_regras', 'leads.gerir'];
test('migração 0017: cargos iniciais iguais ao código, perfis mapeados e sessões preservadas', () => {
  const s = new DatabaseSync(':memory:'); s.exec('PRAGMA foreign_keys = ON');
  const fs = readdirSync(new URL('../migrations/', import.meta.url)).sort();
  for (const f of fs.filter((f) => f < '0017')) s.exec(readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8'));
  const ins = s.prepare('INSERT INTO utilizadores (id,email,nome,perfil,sal,hash,iteracoes,criado_em) VALUES (?,?,?,?,?,?,?,?)');
  for (const p of ['SG', 'AD', 'AF', 'CC', 'TC', 'AU']) ins.run('u_' + p, p + '@t.pt', p, p, 'x', 'x', 1, 1);
  s.prepare('INSERT INTO sessoes (token_hash,utilizador,criado_em,expira_em) VALUES (?,?,?,?)').run('h1', 'u_CC', 1, 9e15);
  for (const f of fs.filter((f) => f >= '0017' && f < '0028')) s.exec(readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8')); // 0028 remove os cargos antigos (teste abaixo)
  const por = Object.fromEntries(s.prepare('SELECT perfil, cargo FROM utilizadores').all().map((r) => [r.perfil, r.cargo]));
  assert.deepEqual(por, { SG: 'administrador', AD: 'administrador', AF: 'administrativo', CC: 'legado-cc', TC: 'legado-tc', AU: 'legado-au' });
  const linhas = s.prepare('SELECT * FROM cargos').all();
  assert.deepEqual(linhas.map((c) => c.id).sort(), ['administrador', 'administrativo', 'legado-au', 'legado-cc', 'legado-tc']);
  assert.equal(s.prepare("SELECT COUNT(*) AS n FROM auditoria WHERE acao = 'cargo.permissoes_alteradas'").get().n, 1); // 0018 auditada
  for (const c of linhas) {
    const i = INICIAIS[c.id];
    // O cargo de sistema usa sempre o catálogo inteiro (acessoDe); a lista guardada pode ficar atrás do código sem migração.
    const guardadas = JSON.parse(c.permissoes);
    // O Administrativo perdeu 3 permissões na 0031 (só as suas horas e sem a lista da equipa); antes dela ainda as tinha.
    const esperadas = c.sistema ? i.permissoes.filter((k) => !PERMISSOES_POSTERIORES_A_0017.includes(k)) : c.id === 'administrativo' ? [...i.permissoes, 'clientes.avenca', 'horas.consultar_equipa', 'horas.gerir_equipa', 'equipa.consultar'] : i.permissoes;
    assert.deepEqual([c.nome, c.sistema, c.legado, c.ambito, [...guardadas].sort()], [i.nome, i.sistema, i.legado, i.ambito, [...esperadas].sort()], c.id);
  }
  assert.equal(s.prepare('SELECT COUNT(*) AS n FROM sessoes').get().n, 1);
});

test('catálogo: o Administrativo não recebe permissões exclusivas do Administrador', () => {
  for (const k of SO_ADMIN) assert.ok(!INICIAIS.administrativo.permissoes.includes(k), k);
  for (const c of Object.values(INICIAIS)) for (const k of c.permissoes) assert.ok(TODAS.includes(k), k);
});

test('divergência corrigida: AD (Administrador) cria tarefas, altera obrigações, valida regras e é responsável de cliente', async () => {
  const { env, ck, ids, mk } = await ambienteConfirmado();
  const c = await mk({ cc: ids.ad, tc: ids.ad });
  assert.equal(c.cc, ids.ad);
  const t = await (await post(env, ck.ad, '/api/tarefas', { acao: 'criar', id: uuid('A'), client: c.id, title: 'T', owner: ids.ad, due: prazo, priority: 'Normal' })).json();
  assert.equal(t.tarefa.owner, ids.ad);
  await get(env, ck.ad, '/api/periodo?y=2026&m=10');
  const r = await post(env, ck.ad, '/api/obrigacoes/alterar', { pedidos: [{ y: 2026, m: 10, c: c.id, o: 'efat', st: 'ex', ver: 0 }] });
  assert.equal(r.status, 200);
  assert.equal((await post(env, ck.ad, '/api/obrigacoes/regras/validar', { id: 'dmr' })).status, 200);
});

test('Administrador cria e edita cargo, atribui-o e as permissões aplicam-se em cada operação', async () => {
  const { env, ck, ids, mk } = await ambienteConfirmado();
  const c = await mk();
  const novo = (await (await post(env, ck.sg, '/api/cargos', { nome: 'Assistente', ambito: 'todos', permissoes: ['tarefas.criar', 'tarefas.editar'] })).json()).cargo;
  assert.equal(novo.nome, 'Assistente');
  assert.equal((await post(env, ck.sg, '/api/utilizadores/cargo', { id: ids.au, cargo: novo.id })).status, 200);
  const ckAu = (await tratar(pedido('POST', '/api/auth/entrar', { email: 'au@t.pt', palavra: 'Palavra-Segura-123' }), env)).headers.get('set-cookie').split(';')[0];
  const eu = (await (await get(env, ckAu, '/api/auth/eu')).json()).utilizador;
  assert.deepEqual([eu.cargo.nome, eu.permissoes], ['Assistente', ['tarefas.criar', 'tarefas.editar']]);
  // Permitido: tarefas. Recusado pela API em cada outro módulo.
  assert.equal((await post(env, ckAu, '/api/tarefas', { acao: 'criar', id: uuid('A'), client: c.id, title: 'T', owner: ids.au, due: prazo, priority: 'Normal' })).status, 200);
  const negado = [
    ['/api/clientes', { cliente: { ...c, name: 'Outro' } }], ['/api/obrigacoes/regras/validar', { id: 'dmr' }],
    ['/api/horas', { id: uuid('H'), activity: 'IVA', seconds: 600, date: '2026-12-01', client: c.id, origin: 'manual' }],
    ['/api/pedidos', { acao: 'criar', cliente: c.id, titulo: 'X', prazo }], ['/api/contactos', { acao: 'criar', cliente: c.id, canal: 'email', tipo: 'contacto', assunto: 'X' }],
    ['/api/acessos', { id: uuid('X'), client: c.id, platform: 'P', type: 'segredo_externo', holder: ids.sg, valid: null, state: 'ativo', ref: '' }],
    ['/api/portal-contas', { cliente: c.id, email: 'p@c.test', nome: 'P' }], ['/api/cargos', { nome: 'Z', ambito: 'todos', permissoes: [] }],
    ['/api/utilizadores', { email: 'z@t.pt', nome: 'Z', cargo: novo.id }],
  ];
  for (const [rota, b] of negado) assert.equal(await falha(post(env, ckAu, rota, b)), 403, rota);
  for (const rota of ['/api/auditoria', '/api/cofre/registo', '/api/utilizadores', '/api/cargos']) assert.equal(await falha(get(env, ckAu, rota)), 403, rota);
  // Editar o cargo: a permissão acrescentada vale logo na sessão aberta.
  const ver = (await cargos(env, ck.sg)).find((x) => x.id === novo.id).ver;
  await post(env, ck.sg, '/api/cargos/editar', { id: novo.id, ver, permissoes: ['tarefas.criar', 'tarefas.editar', 'pedidos.criar'] });
  assert.equal((await post(env, ckAu, '/api/pedidos', { acao: 'criar', cliente: c.id, titulo: 'X', prazo })).status, 200);
});

test('permissão retirada deixa de valer nas sessões já abertas, sem novo login', async () => {
  const { env, ck, mk } = await ambienteConfirmado();
  const c = await mk();
  assert.equal((await post(env, ck.af, '/api/clientes', { cliente: { ...c, name: 'Antes' } })).status, 200);
  const adm = (await cargos(env, ck.sg)).find((x) => x.id === 'administrativo');
  const sem = adm.permissoes.filter((k) => !['clientes.editar', 'cofre.revelar'].includes(k));
  assert.equal((await post(env, ck.sg, '/api/cargos/editar', { id: 'administrativo', ver: adm.ver, permissoes: sem })).status, 200);
  const atual = (await (await get(env, ck.af, '/api/arranque')).json()).clientes[0];
  assert.equal(await falha(post(env, ck.af, '/api/clientes', { cliente: { ...atual, name: 'Depois' } })), 403);
  assert.equal(await falha(post(env, ck.af, '/api/cofre/revelar', { id: 'x' })), 403);
  assert.equal((await (await get(env, ck.af, '/api/auth/eu')).json()).utilizador.capacidades.revelar, false);
});

test('Administrativo não vê os cargos nem gere cargos e contas da equipa', async () => {
  const { env, ck, ids } = await ambienteConfirmado();
  assert.equal(await falha(get(env, ck.af, '/api/cargos')), 403);
  const adm = (await cargos(env, ck.sg)).find((x) => x.id === 'administrativo');
  const tentativas = [
    ['/api/cargos', { nome: 'Novo', ambito: 'todos', permissoes: [] }], ['/api/cargos/editar', { id: 'administrativo', ver: adm.ver, permissoes: [...adm.permissoes, 'auditoria.consultar'] }],
    ['/api/cargos/eliminar', { id: 'administrativo' }], ['/api/utilizadores/cargo', { id: ids.af, cargo: 'administrador' }], ['/api/utilizadores/cargo', { id: ids.cc1, cargo: 'administrativo' }],
    ['/api/utilizadores', { email: 'n@t.pt', nome: 'N', cargo: 'administrador' }], ['/api/utilizadores/desativar', { id: ids.sg }], ['/api/utilizadores/repor', { id: ids.sg }],
  ];
  for (const [rota, b] of tentativas) assert.equal(await falha(post(env, ck.af, rota, b)), 403, rota);
  assert.equal(await falha(get(env, ck.tc1, '/api/cargos')), 403);
});

test('validação: permissões exclusivas, desconhecidas, dependências, sistema, versão e nome repetido', async () => {
  const { env, ck } = await ambienteConfirmado();
  const criar = (b) => post(env, ck.sg, '/api/cargos', { nome: 'Teste', ambito: 'todos', permissoes: [], ...b });
  assert.equal(await falha(criar({ permissoes: ['cargos.gerir'] })), 422);
  assert.equal(await falha(criar({ permissoes: ['equipa.gerir'] })), 422);
  assert.equal(await falha(criar({ permissoes: ['qualquer.coisa'] })), 422);
  assert.equal(await falha(criar({ permissoes: ['obrigacoes.concluir'] })), 422); // exige obrigacoes.editar
  assert.equal(await falha(criar({ ambito: 'alguns' })), 422);
  assert.equal(await falha(criar({ nome: 'x' })), 422);
  assert.equal(await falha(criar({ nome: 'administrativo' })), 409);
  const c = (await (await criar({})).json()).cargo;
  assert.equal(await falha(post(env, ck.sg, '/api/cargos/editar', { id: c.id, ver: c.ver + 1, permissoes: [] })), 409);
  const adm = (await cargos(env, ck.sg)).find((x) => x.id === 'administrador');
  assert.equal(await falha(post(env, ck.sg, '/api/cargos/editar', { id: 'administrador', ver: adm.ver, permissoes: [] })), 422);
  assert.equal(await falha(post(env, ck.sg, '/api/cargos/eliminar', { id: 'administrador' })), 422);
  assert.equal(await falha(post(env, ck.sg, '/api/cargos/eliminar', { id: 'administrativo' })), 409); // tem contas
  assert.equal((await post(env, ck.sg, '/api/cargos/eliminar', { id: c.id })).status, 200);
});

test('cargos antigos não se atribuem a contas novas nem a outras contas (decisão de 15/12)', async () => {
  const { env, ck, ids } = await ambienteConfirmado();
  assert.equal(await falha(post(env, ck.sg, '/api/utilizadores', { email: 'novo@t.pt', nome: 'Novo', cargo: 'legado-cc' })), 422);
  assert.equal(await falha(post(env, ck.sg, '/api/utilizadores/cargo', { id: ids.af, cargo: 'legado-tc' })), 422);
  assert.equal((await post(env, ck.sg, '/api/utilizadores/cargo', { id: ids.cc1, cargo: 'legado-cc' })).status, 200); // já o tem: nada muda
  for (const cargo of ['administrador', 'administrativo']) assert.equal((await post(env, ck.sg, '/api/utilizadores', { email: cargo + '@novo.pt', nome: 'N', cargo })).status, 201);
});

test('o gabinete nunca fica sem Administrador ativo; mudar o cargo termina as sessões da conta e fica auditado', async () => {
  const { env, ck, ids } = await ambienteConfirmado();
  assert.equal(await falha(post(env, ck.sg, '/api/utilizadores/cargo', { id: ids.sg, cargo: 'administrativo' })), 422);
  assert.equal((await post(env, ck.sg, '/api/utilizadores/cargo', { id: ids.ad, cargo: 'administrativo' })).status, 200);
  assert.equal(await falha(get(env, ck.ad, '/api/auth/eu')), 401); // sessão terminada
  // Mesmo uma sessão com equipa.gerir não consegue retirar o último Administrador ativo.
  const s = { id: ids.af, permissoes: new Set(['equipa.gerir']) };
  assert.equal(await falha(atribuir(env.DB, s, { id: ids.sg, cargo: 'administrativo' })), 409);
  assert.equal(await falha(post(env, ck.sg, '/api/utilizadores/desativar', { id: ids.sg })), 422);
  const acoes = (await env.DB.prepare("SELECT acao FROM auditoria WHERE acao LIKE 'utilizador.cargo%' OR acao LIKE 'cargo.%'").all()).results.map((r) => r.acao);
  assert.ok(acoes.includes('utilizador.cargo_alterado'));
  // O Administrador continua com acesso de recuperação: repõe a palavra e devolve o cargo.
  assert.equal((await post(env, ck.sg, '/api/utilizadores/cargo', { id: ids.ad, cargo: 'administrador' })).status, 200);
  assert.equal((await post(env, ck.sg, '/api/utilizadores/repor', { id: ids.ad })).status, 200);
});

test('cargo com âmbito da carteira só vê os clientes onde é responsável', async () => {
  const { env, ck, ids, mk } = await ambienteConfirmado();
  const a = await mk(); await mk({ name: 'B', nif: '502000007', cc: ids.cc2, tc: ids.tc2 });
  const g = (await (await post(env, ck.sg, '/api/cargos', { nome: 'Carteira', ambito: 'carteira', permissoes: ['obrigacoes.editar', 'tarefas.editar'] })).json()).cargo;
  await post(env, ck.sg, '/api/utilizadores/cargo', { id: ids.au, cargo: g.id });
  await post(env, ck.sg, '/api/clientes', { cliente: { ...a, cc: ids.au } });
  const ckAu = (await tratar(pedido('POST', '/api/auth/entrar', { email: 'au@t.pt', palavra: 'Palavra-Segura-123' }), env)).headers.get('set-cookie').split(';')[0];
  const vis = (await (await get(env, ckAu, '/api/arranque')).json()).clientes.map((c) => c.id);
  assert.deepEqual(vis, [a.id]);
});

test('portal isolado: a sessão do portal não chega às rotas da equipa nem aos cargos', async () => {
  const { env, ck, mk } = await ambienteConfirmado();
  const c = await mk();
  const { palavra } = await (await post(env, ck.sg, '/api/portal-contas', { cliente: c.id, email: 'qa@cliente.test', nome: 'QA' })).json();
  const pc = (await tratar(pedido('POST', '/api/portal/entrar', { email: 'qa@cliente.test', palavra }), env)).headers.get('set-cookie').split(';')[0];
  for (const rota of ['/api/cargos', '/api/utilizadores', '/api/arranque']) assert.equal(await falha(get(env, pc, rota)), 401, rota);
  assert.equal(await falha(post(env, pc, '/api/cargos', { nome: 'X', ambito: 'todos', permissoes: [] })), 401);
  assert.equal(await falha(get(env, ck.sg, '/api/portal/resumo')), 401);
});

test('menu do front-end segue as permissões do cargo (o servidor continua a decidir)', async () => {
  await import('../backoffice/perfis.js');
  const UI = globalThis.RDUI;
  const slugs = (papel, perm) => UI.navegacao(papel, true, '', new Set(perm)).flatMap((g) => g.items.map((i) => i.slug));
  assert.equal(UI.papelDoCargo({ sistema: true }), 'AD');
  assert.equal(UI.papelDoCargo({ sistema: false }), 'AF');
  const adm = slugs('AF', INICIAIS.administrativo.permissoes);
  assert.ok(adm.includes('s07-cofre-acessos') && !adm.includes('s23-permissoes') && !adm.includes('s25-auditoria') && !adm.includes('s27-configuracoes'));
  // Proprietário: só o Acompanhamento.
  assert.equal(UI.papelDoCargo({ id: 'proprietario' }), 'PR');
  assert.deepEqual(slugs('PR', ['acompanhamento.consultar']), ['acompanhamento-producao']);
  assert.equal(UI.inicio('PR'), 'acompanhamento-producao');
  const semCofre = slugs('AF', ['tarefas.criar']);
  assert.ok(!semCofre.includes('s07-cofre-acessos'));
  assert.ok(!slugs('AF', ['auditoria.consultar']).includes('s25-auditoria')); // fora do menu do Administrativo
  const admin = slugs('AD', TODAS);
  assert.ok(admin.includes('s23-permissoes') && admin.includes('s25-auditoria'));
  assert.equal(UI.permitido('s23-permissoes', 'AF', 'AF', new Set(INICIAIS.administrativo.permissoes)), false);
});

test('migração 0028: remove os cargos antigos passando as contas para o cargo novo com as mesmas permissões', () => {
  const s = new DatabaseSync(':memory:'); s.exec('PRAGMA foreign_keys = ON');
  const fs = readdirSync(new URL('../migrations/', import.meta.url)).sort();
  const aplica = (f) => s.exec(readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8'));
  for (const f of fs.filter((f) => f < '0017')) aplica(f);
  const ins = s.prepare('INSERT INTO utilizadores (id,email,nome,perfil,sal,hash,iteracoes,criado_em) VALUES (?,?,?,?,?,?,?,?)');
  for (const p of ['SG', 'AF', 'CC', 'TC', 'AU']) ins.run('u_' + p, p + '@t.pt', p, p, 'x', 'x', 1, 1);
  s.prepare('INSERT INTO sessoes (token_hash,utilizador,criado_em,expira_em) VALUES (?,?,?,?)').run('h1', 'u_CC', 1, 9e15);
  for (const f of fs.filter((f) => f >= '0017' && f < '0028')) aplica(f);
  const antes = Object.fromEntries(s.prepare("SELECT id, ambito, permissoes FROM cargos WHERE legado IS NOT NULL").all().map((c) => [c.id, [c.ambito, c.permissoes]]));
  const f28 = fs.find((f) => f.startsWith('0028_')); aplica(f28);
  assert.deepEqual(s.prepare("SELECT id FROM cargos WHERE legado IS NOT NULL OR nome LIKE '%(antigo)%'").all(), []);
  const por = Object.fromEntries(s.prepare('SELECT perfil, cargo FROM utilizadores').all().map((r) => [r.perfil, r.cargo]));
  assert.deepEqual(por, { SG: 'administrador', AF: 'administrativo', CC: 'contabilista', TC: 'tecnico', AU: 'auditor' });
  for (const [velho, novo] of [['legado-cc', 'contabilista'], ['legado-tc', 'tecnico'], ['legado-au', 'auditor']]) {
    const c = s.prepare('SELECT ambito, permissoes, legado FROM cargos WHERE id = ?').get(novo);
    assert.deepEqual([c.ambito, c.permissoes, c.legado], [...antes[velho], null], novo);
  }
  assert.equal(s.prepare('SELECT COUNT(*) AS n FROM sessoes').get().n, 1);
  assert.equal(s.prepare('SELECT COUNT(*) AS n FROM utilizadores').get().n, 5);
  aplica(f28); // idempotente
  assert.equal(s.prepare('SELECT COUNT(*) AS n FROM cargos').get().n, 5);
});

test('migração 0028: sem cargos antigos (ex.: produção) não altera nada', () => {
  const s = new DatabaseSync(':memory:'); s.exec('PRAGMA foreign_keys = ON');
  const fs = readdirSync(new URL('../migrations/', import.meta.url)).sort();
  for (const f of fs.filter((f) => f < '0017')) s.exec(readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8'));
  s.prepare('INSERT INTO utilizadores (id,email,nome,perfil,sal,hash,iteracoes,criado_em) VALUES (?,?,?,?,?,?,?,?)').run('u_SG', 'sg@t.pt', 'SG', 'SG', 'x', 'x', 1, 1);
  for (const f of fs.filter((f) => f >= '0017')) s.exec(readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8'));
  assert.deepEqual(s.prepare('SELECT id FROM cargos ORDER BY id').all().map((c) => c.id), ['administrador', 'administrativo', 'proprietario']);
});
