// RD-INTEGRITY-001: a auditoria faz parte da mesma transação que a ação auditada.
// Para cada operação, a auditoria é tornada indisponível. O pedido tem de falhar SEM deixar nenhum efeito
// persistido (base de dados e armazenamento), e a repetição com a auditoria disponível tem de concluir
// e gravar a ação e o seu rasto. Antes da correção, a ação ficava gravada sem rasto (e a repetição não o reparava).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, origem } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';
import { mesAtual, refDe } from '../worker/geracao.mjs';

const r2 = () => { const m = new Map(); return { m, put: async (k, v) => { m.set(k, v); }, get: async (k) => (m.has(k) ? { body: m.get(k) } : null), delete: async (k) => { m.delete(k); } }; };
const PDF = (txt = 'a') => new TextEncoder().encode('%PDF-1.7 ' + txt);
const hoje = () => new Date().toISOString().slice(0, 10);
const prazo = () => new Date(Date.now() + 864e5 * 10).toISOString().slice(0, 10);

// Auditoria indisponível: qualquer INSERT em auditoria falha, dentro ou fora de um lote.
function semAuditoria(db) {
  const quebrar = (s) => ({ ...s, run: async () => { throw Error('auditoria_indisponivel'); }, first: async () => { throw Error('auditoria_indisponivel'); }, all: async () => { throw Error('auditoria_indisponivel'); }, _sql: 'INSERT INTO falha_injetada VALUES (?)', _a: [1] });
  return { ...db, prepare: (sql) => { const s = db.prepare(sql); return /^\s*INSERT INTO auditoria/i.test(sql) ? { ...s, bind: (...a) => quebrar(s.bind(...a)) } : s; } };
}
// Fotografia de todas as tabelas, menos auditoria e sessões (a sessão regista a última atividade).
async function foto(db) {
  const nomes = (await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all()).results.map((r) => r.name)
    .filter((n) => n !== 'auditoria' && !/sess/i.test(n));
  const out = {};
  for (const n of nomes) out[n] = JSON.stringify((await db.prepare(`SELECT * FROM ${n}`).all()).results);
  return out;
}
const nAud = async (db) => (await db.prepare('SELECT COUNT(*) n FROM auditoria').first()).n;
const um = (db, sql, ...a) => db.prepare(sql).bind(...a).first();

function enviar(env, ck, { m = 'POST', path, body, raw, headers = {} }) {
  return tratar(new Request(origem + path, {
    method: m, headers: { origin: origem, cookie: ck, 'content-type': raw ? 'application/octet-stream' : 'application/json', ...headers },
    body: raw ?? (body ? JSON.stringify(body) : undefined),
  }), env);
}
const chamar = async (env, ck, spec) => { const r = await enviar(env, ck, spec); return r.json().catch(() => ({})); };

// Cada cenário: prep(ctx) prepara o estado (com a auditoria a funcionar) e devolve o pedido a testar.
const CENARIOS = {
  'horas.registadas (registo manual)': async ({ ids, mk }) => { const c = await mk(); return { user: 'tc1', path: '/api/horas', body: { id: 'H-' + crypto.randomUUID(), activity: 'IVA', seconds: 600, date: hoje(), client: c.id, origin: 'manual' } }; },
  'horas.corrigidas': async (x) => { const c = await x.mk(); const id = 'H-' + crypto.randomUUID(); await chamar(x.env, x.ck.tc1, { path: '/api/horas', body: { id, activity: 'IVA', seconds: 600, date: hoje(), client: c.id } }); const h = await um(x.env.DB, 'SELECT ver FROM horas WHERE id = ?', id); return { user: 'tc1', path: '/api/horas/corrigir', body: { id, seconds: 1200, versao: h.ver } }; },
  'horas.apagadas': async (x) => { const c = await x.mk(); const id = 'H-' + crypto.randomUUID(); await chamar(x.env, x.ck.tc1, { path: '/api/horas', body: { id, activity: 'IVA', seconds: 600, date: hoje(), client: c.id } }); return { user: 'tc1', path: '/api/horas/apagar', body: { id } }; },
  'cronometro.iniciado': async ({ mk }) => { const c = await mk(); return { user: 'tc1', path: '/api/cronometro', body: { acao: 'iniciar', client: c.id, activity: 'IVA' } }; },
  'cronometro.descartado': async (x) => { const c = await x.mk(); await chamar(x.env, x.ck.tc1, { path: '/api/cronometro', body: { acao: 'iniciar', client: c.id, activity: 'IVA' } }); return { user: 'tc1', path: '/api/cronometro', body: { acao: 'descartar' } }; },
  'cronometro finalizado (horas.registadas)': async (x) => {
    const c = await x.mk(); await chamar(x.env, x.ck.tc1, { path: '/api/cronometro', body: { acao: 'iniciar', client: c.id, activity: 'IVA' } });
    await x.env.DB.prepare('UPDATE cronometros SET iniciado_em = iniciado_em - 120000').run();
    return { user: 'tc1', path: '/api/cronometro', body: { acao: 'finalizar' } };
  },
  'pedido.criado': async ({ mk }) => { const c = await mk(); return { user: 'sg', path: '/api/pedidos', body: { acao: 'criar', cliente: c.id, titulo: 'Extratos', prazo: prazo() } }; },
  'pedido.estado': async (x) => { const c = await x.mk(); const { pedido: p } = await chamar(x.env, x.ck.sg, { path: '/api/pedidos', body: { acao: 'criar', cliente: c.id, titulo: 'Extratos', prazo: prazo() } }); return { user: 'sg', path: '/api/pedidos', body: { acao: 'estado', id: p.id, estado: 'cancelado', versao: p.versao ?? p.ver } }; },
  'pedido.concluido_sem_anexo': async (x) => { const c = await x.mk(); const { pedido: p } = await chamar(x.env, x.ck.sg, { path: '/api/pedidos', body: { acao: 'criar', cliente: c.id, titulo: 'Extratos', prazo: prazo() } }); return { user: 'sg', path: '/api/pedidos', body: { acao: 'sem_anexo', id: p.id, versao: p.versao ?? p.ver, motivo: 'Entregue em papel' } }; },
  'pedido.documento_ligado (ligar documento existente)': async (x) => {
    const c = await x.mk({ name: 'Razão Dinâmica, Lda' }); const { pedido: p } = await chamar(x.env, x.ck.sg, { path: '/api/pedidos', body: { acao: 'criar', cliente: c.id, titulo: 'Extratos', prazo: prazo() } });
    const { documento } = await chamar(x.env, x.ck.sg, { path: '/api/documentos/carregar', raw: PDF('ligar'), headers: { 'x-nome': encodeURIComponent('razao_dinamica_iva_12_26.pdf') } });
    return { user: 'sg', path: '/api/pedidos', body: { acao: 'ligar', id: p.id, documento: documento.id } };
  },
  'validação documental (pedido recebido -> validado)': async (x) => {
    const c = await x.mk({ name: 'Razão Dinâmica, Lda' }); const { pedido: p } = await chamar(x.env, x.ck.sg, { path: '/api/pedidos', body: { acao: 'criar', cliente: c.id, titulo: 'Extratos', prazo: prazo() } });
    await chamar(x.env, x.ck.sg, { path: '/api/documentos/carregar', raw: PDF('validar'), headers: { 'x-nome': encodeURIComponent('razao_dinamica_iva_12_26.pdf'), 'x-pedido': p.id } });
    const atual = await um(x.env.DB, 'SELECT ver FROM pedidos WHERE id = ?', p.id);
    return { user: 'sg', path: '/api/pedidos', body: { acao: 'estado', id: p.id, estado: 'validado', versao: atual.ver } };
  },
  'documento.carregado (armazenamento + base de dados)': async ({ mk }) => { await mk({ name: 'Razão Dinâmica, Lda' }); return { user: 'sg', path: '/api/documentos/carregar', raw: PDF('novo'), headers: { 'x-nome': encodeURIComponent('razao_dinamica_iva_12_26.pdf') } }; },
  'documento carregado para um pedido (portal/equipa)': async (x) => {
    const c = await x.mk({ name: 'Razão Dinâmica, Lda' }); const { pedido: p } = await chamar(x.env, x.ck.sg, { path: '/api/pedidos', body: { acao: 'criar', cliente: c.id, titulo: 'Extratos', prazo: prazo() } });
    return { user: 'sg', path: '/api/documentos/carregar', raw: PDF('pedido'), headers: { 'x-nome': encodeURIComponent('razao_dinamica_iva_12_26.pdf'), 'x-pedido': p.id } };
  },
  'documento.pasta_alterada': async (x) => {
    const c = await x.mk({ name: 'Razão Dinâmica, Lda' });
    const { documento } = await chamar(x.env, x.ck.sg, { path: '/api/documentos/carregar', raw: PDF('pasta'), headers: { 'x-nome': encodeURIComponent('razao_dinamica_iva_12_26.pdf') } });
    return { user: 'sg', path: '/api/documentos/pasta', body: { acao: 'mover', cliente: c.id, documento: documento.id, destino: 'Contratos' } };
  },
  'cliente.pastas_editadas': async (x) => { const c = await x.mk(); return { user: 'sg', path: '/api/documentos/pasta', body: { acao: 'editar', cliente: c.id, versao: 0, nomes: ['Fiscal', 'Segurança Social', 'Financeiro', 'Contratos', 'Outros'], nova: 'Extra' } }; },
  'cliente.pasta_removida': async (x) => { const c = await x.mk(); return { user: 'sg', path: '/api/documentos/pasta', body: { acao: 'remover', cliente: c.id, versao: 0, pasta: 'Outros' } }; },
  'clientes.importados': async ({ ids }) => {
    const csv = `nome;nif;tipo;estado;regime;cc;tecnico;primeiro_mes\nA, Lda;501442600;Coletiva;Ativo;mensal;${ids.cc1};${ids.tc1};2026-11\nB, Lda;502000007;Coletiva;Ativo;trimestral;${ids.cc1};${ids.tc1};2026-11`;
    return { user: 'sg', path: '/api/clientes/importar', body: { csv } };
  },
  'cliente.alterado (edição simples)': async (x) => { const c = await x.mk(); return { user: 'sg', path: '/api/clientes', body: { cliente: { ...c, phone: '912000000' } } }; },
  'alteração de regime fiscal': async (x) => {
    const c = await x.mk({ firstMonth: refDe(mesAtual() - 5) }); const cliente = { ...c, regime: 'trimestral' }; const mudanca = { desde: refDe(mesAtual() - 3) };
    const p = await chamar(x.env, x.ck.sg, { path: '/api/clientes/previa', body: { cliente, mudanca } });
    return { user: 'sg', path: '/api/clientes', body: { cliente, mudanca, marca: p.marca } };
  },
  'suspensão de cliente': async (x) => {
    const c = await x.mk(); const cliente = { ...c, status: 'Suspenso' }; const mudanca = { motivo: 'Saída do gabinete', ultimoMes: new Date().toISOString().slice(0, 7), naoAplicavel: [], manterPortal: false };
    const p = await chamar(x.env, x.ck.sg, { path: '/api/clientes/previa', body: { cliente, mudanca } });
    return { user: 'sg', path: '/api/clientes', body: { cliente, mudanca, marca: p.marca } };
  },
  'obrigacoes.regime_confirmado': async (x) => { const c = await x.mk(); await x.env.DB.prepare('UPDATE clientes SET regime_por_definir = 1').run(); return { user: 'sg', path: '/api/obrigacoes/regime/confirmar', body: { cliente: c.id } }; },
  'impedimento.aberto': async (x) => {
    const c = await x.mk(); const o = await um(x.env.DB, "SELECT * FROM obrigacoes WHERE cliente = ? AND estado = 'pe' ORDER BY ano, mes LIMIT 1", c.id);
    return { user: 'sg', path: '/api/obrigacoes/impedimento', body: { acao: 'abrir', pedidos: [{ y: o.ano, m: o.mes, c: c.id, o: o.def, ver: o.ver }], tipo: 'documentos', motivo: 'Faltam faturas', resolve: x.ids.tc1 } };
  },
  'impedimento.resolvido': async (x) => {
    const c = await x.mk(); const o = await um(x.env.DB, "SELECT * FROM obrigacoes WHERE cliente = ? AND estado = 'pe' ORDER BY ano, mes LIMIT 1", c.id);
    await chamar(x.env, x.ck.sg, { path: '/api/obrigacoes/impedimento', body: { acao: 'abrir', pedidos: [{ y: o.ano, m: o.mes, c: c.id, o: o.def, ver: o.ver }], tipo: 'documentos', motivo: 'Faltam faturas', resolve: x.ids.tc1 } });
    const i = await um(x.env.DB, 'SELECT id FROM impedimentos WHERE obrigacao = ?', o.id);
    return { user: 'sg', path: '/api/obrigacoes/impedimento', body: { acao: 'fechar', id: i.id, nota: 'Faturas recebidas' } };
  },
  'utilizador.desativado (transferência de carteira)': async (x) => { await x.mk(); return { user: 'sg', path: '/api/utilizadores/desativar', body: { id: x.ids.tc1, destino: x.ids.tc2 } }; },
  'utilizador.sessoes_terminadas': async (x) => ({ user: 'sg', path: '/api/utilizadores/sessoes/terminar', body: { id: x.ids.tc2 }, sessoesDe: x.ids.tc2 }),
  'tarefa.editada': async (x) => {
    const c = await x.mk(); const id = 'A-' + crypto.randomUUID();
    const { tarefa } = await chamar(x.env, x.ck.cc1, { path: '/api/tarefas', body: { acao: 'criar', id, client: c.id, title: 'T', owner: x.ids.tc1, due: prazo(), priority: 'Normal' } });
    return { user: 'cc1', path: '/api/tarefas', body: { acao: 'editar', id, title: 'Outro título', versao: tarefa.versao ?? tarefa.ver ?? 1 } };
  },
  'tarefa.concluida': async (x) => {
    const c = await x.mk(); const id = 'A-' + crypto.randomUUID();
    const { tarefa } = await chamar(x.env, x.ck.cc1, { path: '/api/tarefas', body: { acao: 'criar', id, client: c.id, title: 'T', owner: x.ids.tc1, due: prazo(), priority: 'Normal' } });
    return { user: 'cc1', path: '/api/tarefas', body: { acao: 'concluir', id, versao: tarefa.versao ?? tarefa.ver ?? 1 } };
  },
};

for (const [nome, prep] of Object.entries(CENARIOS)) {
  test('RD-INT • sem auditoria nada persiste, e a repetição conclui com rasto • ' + nome, async () => {
    const amb = await ambiente(); amb.env.DOCS = r2();
    const ctx = { ...amb, env: amb.env };
    const spec = await prep(ctx);
    const db = amb.env.DB, ck = amb.ck[spec.user];
    const sess = async () => spec.sessoesDe ? (await db.prepare('SELECT COUNT(*) n FROM sessoes WHERE utilizador = ?').bind(spec.sessoesDe).first()).n : null;
    const sess0 = await sess();
    if (spec.sessoesDe) assert.ok(sess0 > 0, 'o cenário precisa de sessões a terminar');
    const antes = await foto(db), aud0 = await nAud(db), obj0 = amb.env.DOCS.m.size;
    // 1) Com a auditoria indisponível o pedido falha e não deixa efeitos.
    await assert.rejects(enviar({ ...amb.env, DB: semAuditoria(db) }, ck, spec), /auditoria_indisponivel|falha_injetada/);
    assert.deepEqual(await foto(db), antes, 'a ação ficou gravada sem auditoria');
    assert.equal(await nAud(db), aud0);
    assert.equal(await sess(), sess0, 'sessões terminadas sem auditoria');
    assert.equal(amb.env.DOCS.m.size, obj0, 'objeto órfão no armazenamento');
    // 2) A repetição, com a auditoria a funcionar, conclui e deixa rasto.
    const r = await enviar(amb.env, ck, spec);
    assert.equal(r.status, 200, 'a repetição devia concluir');
    assert.ok((await nAud(db)) > aud0, 'a repetição não gravou auditoria');
    if (spec.sessoesDe) assert.equal(await sess(), 0, 'a repetição não terminou as sessões');
    else assert.notDeepEqual(await foto(db), antes, 'a repetição não gravou a ação');
  });
}
