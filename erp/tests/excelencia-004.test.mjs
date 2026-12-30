// RD-EXCELLENCE-002 (v11 final): comportamento e persistência no worker (D1 em memória) + regressões de fonte.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ambiente, pedido, falha, confirmar } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';

const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../backoffice/styles.css', import.meta.url), 'utf8');
const post = (env, ck, c, b) => tratar(pedido('POST', c, b, ck), env);
const get = (env, ck, c) => tratar(pedido('GET', c, null, ck), env);

test('F-B: tarefa criada persiste, devolve criadaEm e a auditoria liga-a ao cliente', async () => {
  const { env, ck, ids, mk } = await ambiente(); const c = await mk();
  const id = 'A-' + crypto.randomUUID();
  const r = await post(env, ck.sg, '/api/tarefas', { acao: 'criar', id, client: c.id, title: 'Tarefa persistida', owner: ids.cc1, priority: 'Normal', due: '2026-12-31' });
  assert.ok(r.status < 300);
  const t = (await r.json()).tarefa;
  assert.equal(t.id, id);
  assert.ok(t && t.criadaEm, 'a tarefa existe após recarregar e traz criadaEm');
  const a = await env.DB.prepare("SELECT detalhe FROM auditoria WHERE acao='tarefa.criada' AND entidade_id=?").bind(id).first();
  assert.equal(JSON.parse(a.detalhe).cliente, c.id);
  const aud = await (await get(env, ck.sg, '/api/auditoria?cliente=' + encodeURIComponent(c.id))).json();
  assert.ok(JSON.stringify(aud).includes('tarefa.criada'), 'filtro por cliente devolve a criação');
  const outro = await mk({ name: 'Outro Sintético, Lda', nif: '502000007' });
  const aud2 = await (await get(env, ck.sg, '/api/auditoria?cliente=' + encodeURIComponent(outro.id))).json();
  assert.ok(!JSON.stringify(aud2).includes(id), 'o filtro não mistura clientes');
});


test('pu_: ações do portal aparecem com o nome do contacto e origem «portal», nunca com o id cru', async () => {
  const { env, ck, mk } = await ambiente(); const c = await mk();
  const rc = await post(env, ck.sg, '/api/portal-contas', { cliente: c.id, email: 'pu@cliente.test', nome: 'Contacto Sintético' });
  const { id } = await rc.json();
  await env.DB.prepare("INSERT INTO auditoria (em,utilizador,acao,entidade,entidade_id,detalhe) VALUES (?,?,?,?,?,?)").bind(Date.now(), id, 'documento.entregue', 'cliente', c.id, JSON.stringify({ cliente: c.id })).run();
  const txt = JSON.stringify(await (await get(env, ck.sg, '/api/auditoria?acao=documento.entregue')).json());
  assert.ok(txt.includes('Contacto Sintético') && txt.includes('portal'));
});

test('portal: sem prazos validados o resumo marca «em validação» sem expor nomes nem contagens', async () => {
  const { env, ck, ids, mk } = await ambiente(); const c = await mk();
  const { periodosPortal } = await import('../worker/portal.mjs');
  const [p] = periodosPortal();
  await env.DB.prepare("INSERT OR REPLACE INTO obrigacoes (id,cliente,def,ano,mes,estado,prazo,interno,responsavel) VALUES ('o_x',?,'efat',?,?,'pe','2099-01-05','2020-01-01',?)").bind(c.id, p.y, p.m, ids.tc1).run();
  const rc = await post(env, ck.sg, '/api/portal-contas', { cliente: c.id, email: 'v@cliente.test', nome: 'V' });
  const { palavra } = await rc.json();
  const e = await tratar(pedido('POST', '/api/portal/entrar', { email: 'v@cliente.test', palavra }), env);
  const cook = e.headers.get('set-cookie').split(';')[0];
  await tratar(pedido('POST', '/api/portal/palavra', { atual: palavra, nova: 'Nova-Palavra-Cliente-42' }, cook), env);
  const r = await (await get(env, cook, '/api/portal/resumo')).json();
  assert.deepEqual(r.obrigacoes, []); assert.equal(r.prazosEmValidacao, true);
  assert.deepEqual(Object.keys(r).sort(), ['cliente', 'obrigacoes', 'pedidos', 'prazosEmValidacao']);
  assert.match(app, /O gabinete ainda está a confirmar os prazos fiscais/);
});

test('F-M/INT-05: confirmação do cofre sem 403, utilizadores só dos ids pedidos e re-autenticação mantida', async () => {
  const { env, ck, ids, mk } = await ambiente(); const c = await mk();
  const mkA = async (n) => (await (await post(env, ck.sg, '/api/acessos', { id: 'X-' + crypto.randomUUID(), client: c.id, platform: 'Portal ' + n, type: 'segredo_externo', holder: ids.af, valid: null, state: 'ativo', ref: '' })).json()).acesso;
  const a1 = await mkA('1'), a2 = await mkA('2');
  for (const a of [a1, a2]) await post(env, ck.sg, '/api/cofre/guardar', { id: a.id, utilizador: 'u-' + a.id, senha: 'Segredo#123' });
  let r = await get(env, ck.af, '/api/cofre/confirmacao'); assert.equal(r.status, 200);
  assert.equal((await r.json()).confirmada, false);
  assert.equal(await falha(get(env, ck.tc1, '/api/cofre/confirmacao')), 403);
  assert.equal(await falha(get(env, ck.af, '/api/cofre/utilizadores?ids=' + a1.id)), 403, 'sem confirmar continua a exigir palavra-passe');
  await confirmar(env, ck.af);
  assert.equal((await (await get(env, ck.af, '/api/cofre/confirmacao')).json()).confirmada, true);
  const u = (await (await get(env, ck.af, '/api/cofre/utilizadores?ids=' + a1.id)).json()).utilizadores;
  assert.deepEqual(Object.keys(u), [a1.id]);
  assert.ok(!JSON.stringify(u).includes('Segredo#123'));
});

test('F-K: pré-visualização inline só para pdf/png/jpg, com cabeçalhos de contenção', () => {
  const doc = readFileSync(new URL('../worker/documentos.mjs', import.meta.url), 'utf8');
  assert.match(doc, /X-Content-Type-Options/); assert.match(doc, /sandbox; default-src 'none'/);
  assert.match(doc, /documento\.previsualizado/);
  assert.match(app, /Rejeitar com motivo/);
});

test('AU/TC: Nova tarefa e Novo cliente respeitam permissões reais sem ampliá-las', () => {
  assert.match(app, /const podeNovaTarefa = \(\) => podeOrganizar\(\) && \(!app\.real \|\| podeP\('tarefas\.criar'\)\);/);
  assert.match(app, /Sem permissão/);
  assert.match(app, /podeEditarCliente = c => .*podeP\(c \? 'clientes\.editar' : 'clientes\.criar'\)/);
});

test('VIS-06/UX-013/ficheiro nativo: estilos v11 final presentes', () => {
  assert.match(css, /\.led-vivo ~ \.more/);
  assert.match(css, /\.cv-link, \.cv-id :is\(a, b\) \{ min-height: 24px/);
  assert.match(css, /input\[type="file"\]::file-selector-button/);
});

test('Layout 1180–1399 (cobertura reposta): Novo cliente em duas colunas legíveis, uma só abaixo de 1000 px', () => {
  assert.match(css, /\.cf-essencial \{ display: grid; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.cf-mais-grelha \{ display: grid; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\) !important/);
  assert.match(css, /@media \(max-width: 1000px\) \{ \.cf-essencial, \.cf-mais-grelha \{ grid-template-columns: minmax\(0, 1fr\) !important; \} \}/);
  const bloco = css.match(/@media \(min-width: 1180px\) and \(max-width: 1399px\) \{[^@]*?\n\}/g) || [];
  assert.ok(bloco.length >= 1, 'bloco 1180–1399 mantido');
  assert.match(bloco.join('\n'), /\.cf-colunas \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \}/);
});

test('Layout 1180–1399: medição real em Chrome (largura 1280 e 1366) sem rolagem horizontal, painéis lado a lado', async (t) => {
  let ferr; try { ferr = await import('../scripts/medir-ux.mjs'); } catch { return t.skip('medir-ux indisponível'); }
  const porta = process.env.ERP_ENSAIO_PORTA; if (!porta) return t.skip('defina ERP_ENSAIO_PORTA (servidor de ensaio local sintético) para medir em Chrome');
  for (const largura of [1280, 1366]) {
    const b = await ferr.abrir({ porta, email: 'administrador@ensaio.test', palavra: process.env.ERP_ENSAIO_PALAVRA, largura, altura: 800 });
    try {
      await b.ir('#/s05-novo-cliente', 900);
      await b.avaliar(`new Promise((ok) => { let n = 0; const t = setInterval(() => { if (document.querySelector('.cf-essencial') || ++n > 50) { clearInterval(t); ok(1); } }, 100); })`);
      const m = await b.avaliar(`(() => { const f = document.querySelector('.cf-essencial'); const g = [...f.children].map((x) => x.getBoundingClientRect()); return { ov: document.documentElement.scrollWidth > innerWidth, lado: g.length > 1 && Math.abs(g[0].top - g[1].top) < 4 && g[0].right <= g[1].left + 1 }; })()`);
      assert.equal(m.ov, false, 'sem rolagem horizontal a ' + largura); assert.equal(m.lado, true, 'painéis lado a lado a ' + largura);
    } finally { await b.fechar(); }
  }
});

test('INT-11: reativar conta sem carteira avisa, não devolve clientes e fica auditado', async () => {
  const { env, ck, ids } = await ambiente();
  await post(env, ck.sg, '/api/utilizadores/desativar', { id: ids.tc2 });
  const r = await post(env, ck.sg, '/api/utilizadores/reativar', { id: ids.tc2 });
  const j = await r.json();
  assert.equal(j.ok, true); assert.equal(j.semCarteira, true);
  const a = await env.DB.prepare("SELECT detalhe FROM auditoria WHERE acao='utilizador.reativado' ORDER BY id DESC").first();
  assert.equal(JSON.parse(a.detalhe).semCarteira, true);
  assert.equal((await env.DB.prepare('SELECT COUNT(*) n FROM clientes WHERE tc = ?').bind(ids.tc2).first()).n, 0);
});

test('Auditoria: filtro por cliente é exato (_ e % não são curingas; inválido devolve vazio, nunca tudo)', async () => {
  const { env, ck } = await ambiente();
  const ins = (det) => env.DB.prepare('INSERT INTO auditoria (em,utilizador,acao,entidade,entidade_id,detalhe) VALUES (?,?,?,?,?,?)').bind(Date.now(), null, 'tarefa.criada', 'tarefa', 't-' + Math.random(), JSON.stringify(det)).run();
  await ins({ cliente: 'ab_1' }); await ins({ cliente: 'abX1' }); await ins({ clientes: ['zz_1', 'q'] }); await ins({ clientes: ['zzY1'] });
  const cont = async (c) => (JSON.stringify(await (await get(env, ck.sg, '/api/auditoria?acao=tarefa.criada&cliente=' + encodeURIComponent(c))).json()).match(/tarefa\.criada/g) || []).length;
  assert.ok(await cont('ab_1') >= 1);
  assert.equal(await cont('ab_1'), await cont('abX1'), 'um evento cada: ab_1 não apanha abX1');
  assert.equal(await cont('zz_1'), await cont('zzY1'), 'listas: zz_1 não apanha zzY1');
  assert.equal(await cont('a_'), 0, 'prefixo com _ não apanha ab_1');
  assert.equal(await cont('%'), 0, 'curinga inválido: vazio');
  assert.equal(await cont("x' OR '1'='1"), 0, 'injeção: vazio');
  assert.equal(await cont('inexistente'), 0);
});

test('Cofre/INT-05: ids explícitos vazios ou inválidos nunca ampliam; sem parâmetro mantém compatibilidade; reconfirmação exigida', async () => {
  const { env, ck, ids, mk } = await ambiente(); const c = await mk();
  const mkA = async (n) => (await (await post(env, ck.sg, '/api/acessos', { id: 'X-' + crypto.randomUUID(), client: c.id, platform: 'Portal ' + n, type: 'segredo_externo', holder: ids.af, valid: null, state: 'ativo', ref: '' })).json()).acesso;
  const a1 = await mkA('1'), a2 = await mkA('2');
  for (const a of [a1, a2]) await post(env, ck.sg, '/api/cofre/guardar', { id: a.id, utilizador: 'u-' + a.id, senha: 'Segredo#123' });
  const rota = (q) => '/api/cofre/utilizadores' + q;
  for (const q of ['', '?ids=', '?ids=x']) assert.equal(await falha(get(env, ck.af, rota(q))), 403, 'sem confirmar: 403');
  await confirmar(env, ck.af);
  const u = async (q) => (await (await get(env, ck.af, rota(q))).json()).utilizadores;
  assert.equal(Object.keys(await u('')).length, 2, 'sem parâmetro: compatível');
  for (const q of ['?ids=', '?ids=,,,', '?ids=%25', '?ids=../x', '?ids=' + encodeURIComponent("x' OR '1'='1"), '?ids=inexistente']) assert.deepEqual(await u(q), {}, 'ids ' + q + ' não amplia');
  assert.deepEqual(Object.keys(await u('?ids=%25,' + a1.id)), [a1.id], 'inválidos ignorados, válidos mantidos');
  assert.equal(await falha(get(env, ck.tc1, rota('?ids=' + a1.id))), 403, 'permissão inalterada');
});

test('F-G: «Em dia» na Carteira só quando todas as obrigações do mês estão concluídas', () => {
  assert.match(app, /por concluir', 'info', 'i-clock'\) : tone\('Em dia', 'success', 'i-check'\)/);
  assert.match(app, /!\['na', 'ok', 'su'\]\.includes\(x\.st\)/);
});
