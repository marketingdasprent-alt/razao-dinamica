// RD-INTEGRITY-002 (Ronda 2): leads, cargos, contactos, acessos, cofre, portal, geração/abertura do mês e autenticação.
// Mesmo método da RD-INTEGRITY-001: com a auditoria da ação indisponível o pedido falha SEM efeitos persistidos
// e a repetição, com a auditoria a funcionar, conclui e deixa rasto. Mais: falhas a meio (terminar sessões, limpar o
// registo de repetição da geração) não deixam o sistema a meio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, ambienteLeads, ambienteConfirmado, origem } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';
import { mesAtual, refDe } from '../worker/geracao.mjs';

const PDF = (txt = 'a') => new TextEncoder().encode('%PDF-1.7 ' + txt);
const r2 = () => { const m = new Map(); return { m, put: async (k, v) => { m.set(k, v); }, get: async (k) => (m.has(k) ? { body: m.get(k) } : null), delete: async (k) => { m.delete(k); } }; };
const prazo = () => new Date(Date.now() + 864e5 * 10).toISOString().slice(0, 10);
const aid = () => 'a_' + crypto.randomUUID().replace(/-/g, '').slice(0, 12);

// Falha qualquer instrução SQL que corresponda (opcionalmente só a auditoria de uma ação), dentro ou fora de um lote.
function falhar(db, re, acao) {
  const quebrar = (s) => ({ ...s, run: async () => { throw Error('auditoria_indisponivel'); }, first: async () => { throw Error('auditoria_indisponivel'); }, all: async () => { throw Error('auditoria_indisponivel'); }, _sql: 'INSERT INTO auditoria_indisponivel VALUES (?)', _a: [1] });
  return { ...db, prepare: (sql) => { const s = db.prepare(sql); return re.test(sql) ? { ...s, bind: (...a) => (!acao || a.includes(acao) ? quebrar(s.bind(...a)) : s.bind(...a)) } : s; } };
}
const semAuditoria = (db, acao) => falhar(db, /^\s*INSERT INTO auditoria\b/i, acao);

async function foto(db) {
  const nomes = (await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all()).results.map((r) => r.name)
    .filter((n) => n !== 'auditoria' && !/sess/i.test(n));
  const out = {};
  for (const n of nomes) out[n] = JSON.stringify((await db.prepare(`SELECT * FROM ${n}`).all()).results);
  return out;
}
const nAud = async (db) => (await db.prepare('SELECT COUNT(*) n FROM auditoria').first()).n;
const um = (db, sql, ...a) => db.prepare(sql).bind(...a).first();

function enviar(env, ck, { m = 'POST', path, body, raw, headers = {}, cookie }) {
  return tratar(new Request(origem + path, {
    method: m, headers: { origin: origem, cookie: cookie ?? ck, 'content-type': raw ? 'application/octet-stream' : 'application/json', ...headers },
    body: raw ?? (body ? JSON.stringify(body) : undefined),
  }), env);
}
const chamar = async (env, ck, spec) => { const r = await enviar(env, ck, spec); return r.json().catch(() => ({})); };

const lead = async (x) => (await chamar(x.env, x.ck.sg, { path: '/api/leads', body: { acao: 'criar', lead: { nome: 'Ana', email: 'ana@exemplo.pt' } } })).lead;
const cargoNovo = async (x, nome = 'Cargo Teste') => (await chamar(x.env, x.ck.sg, { path: '/api/cargos', body: { nome, ambito: 'carteira', permissoes: [] } })).cargo;
const acesso = async (x) => {
  const c = await x.mk(); const id = aid();
  await chamar(x.env, x.ck.sg, { path: '/api/acessos', body: { id, client: c.id, platform: 'AT', type: 'segredo_externo', state: 'ativo', holder: x.ids.tc1, ref: 'gestor-externo-1' } });
  return { c, id };
};
const portalPronto = async (x, { mudar = true } = {}) => {
  const c = await x.mk(); const email = 'portal@cliente.pt';
  const conta = await chamar(x.env, x.ck.sg, { path: '/api/portal-contas', body: { cliente: c.id, email, nome: 'Portal' } });
  const entrar = (palavra) => tratar(new Request(origem + '/api/portal/entrar', { method: 'POST', headers: { origin: origem, 'content-type': 'application/json' }, body: JSON.stringify({ email, palavra }) }), x.env);
  let cookie = (await entrar(conta.palavra)).headers.get('set-cookie').split(';')[0]; let palavra = conta.palavra;
  if (mudar) {
    await chamar(x.env, null, { path: '/api/portal/palavra', cookie, body: { atual: conta.palavra, nova: 'Nova-Palavra-Portal-1' } });
    palavra = 'Nova-Palavra-Portal-1';
  }
  return { c, id: conta.id, email, palavra, cookie };
};

const CENARIOS = {
  // ---- CRM ----
  'lead.criado (registo interno)': async () => ({ user: 'sg', path: '/api/leads', body: { acao: 'criar', lead: { nome: 'Ana', email: 'ana@exemplo.pt' } } }),
  'lead.criado (formulário público)': async () => ({ user: 'sg', ok: 201, cookie: '', path: '/api/publico/lead', body: { nome: 'Rui', email: 'rui@exemplo.pt', consentimento: true } }),
  'lead.estado': async (x) => { const l = await lead(x); return { user: 'sg', path: '/api/leads', body: { acao: 'estado', id: l.id, estado: 'Contactado', versao: l.versao } }; },
  'lead.nota': async (x) => { const l = await lead(x); return { user: 'sg', path: '/api/leads', body: { acao: 'nota', id: l.id, corpo: 'Ligar na segunda' } }; },
  'lead.conversa': async (x) => { const l = await lead(x); return { user: 'sg', path: '/api/leads', body: { acao: 'conversa', id: l.id, corpo: 'Falámos por telefone' } }; },
  'lead.atribuido': async (x) => { const l = await lead(x); return { user: 'sg', path: '/api/leads', body: { acao: 'atribuir', id: l.id, utilizador: x.ids.cc1, versao: l.versao } }; },
  'lead.permissao': async (x) => ({ user: 'sg', path: '/api/leads', body: { acao: 'permissao', utilizador: x.ids.cc1, permitir: true } }),
  // ---- cargos e contas ----
  'cargo.criado': async () => ({ user: 'sg', ok: 201, path: '/api/cargos', body: { nome: 'Cargo Novo', ambito: 'carteira', permissoes: [] } }),
  'cargo.permissoes_alteradas': async (x) => { const g = await cargoNovo(x); return { user: 'sg', path: '/api/cargos/editar', body: { id: g.id, ver: g.ver, nome: 'Cargo Renomeado' } }; },
  'cargo.eliminado': async (x) => { const g = await cargoNovo(x); return { user: 'sg', path: '/api/cargos/eliminar', body: { id: g.id } }; },
  'utilizador.cargo_alterado (sessões terminam)': async (x) => { const g = await cargoNovo(x); return { user: 'sg', path: '/api/utilizadores/cargo', body: { id: x.ids.tc2, cargo: g.id }, sessoesDe: x.ids.tc2 }; },
  'utilizador.editado com mudança de cargo': async (x) => { const g = await cargoNovo(x); return { user: 'sg', path: '/api/utilizadores/editar', body: { id: x.ids.tc2, nome: 'Outro Nome', cargo: g.id }, sessoesDe: x.ids.tc2 }; },
  // ---- comunicação ----
  'contacto.criado': async (x) => { const c = await x.mk(); return { user: 'sg', path: '/api/contactos', body: { acao: 'criar', cliente: c.id, tipo: 'nota', assunto: 'Chamada sobre IVA', nota: 'Pediu extratos' } }; },
  'contacto.estado': async (x) => {
    const c = await x.mk(); const k = (await chamar(x.env, x.ck.sg, { path: '/api/contactos', body: { acao: 'criar', cliente: c.id, tipo: 'solicitacao', canal: 'email', assunto: 'Pedido' } })).contacto;
    return { user: 'sg', path: '/api/contactos', body: { acao: 'estado', id: k.id, estado: 'resolvido', versao: k.versao ?? k.ver ?? 1 } };
  },
  // ---- acessos e cofre ----
  'acesso.criado': async (x) => { const c = await x.mk(); return { user: 'sg', path: '/api/acessos', body: { id: aid(), client: c.id, platform: 'AT', type: 'segredo_externo', state: 'ativo', holder: x.ids.tc1, ref: 'gestor-externo-1' } }; },
  'acesso.alterado': async (x) => {
    const { c, id } = await acesso(x); const a = await um(x.env.DB, 'SELECT ver FROM acessos WHERE id = ?', id);
    return { user: 'sg', path: '/api/acessos', body: { id, client: c.id, platform: 'AT', type: 'segredo_externo', state: 'revogado', holder: x.ids.tc1, ref: 'gestor-externo-1', versao: a.ver } };
  },
  'acesso.pedido': async (x) => { const { id } = await acesso(x); return { user: 'sg', path: '/api/acessos/pedido', body: { id, justificacao: 'Preciso para submeter o IVA' }, naoMuda: true }; },
  'acesso.segredo_guardado (cofre)': async (x) => { const { id } = await acesso(x); return { user: 'sg', path: '/api/cofre/guardar', body: { id, senha: 'Segredo-Muito-Forte-1' } }; },
  // ---- portal ----
  'portal.conta.criada': async (x) => { const c = await x.mk(); return { user: 'sg', ok: 201, path: '/api/portal-contas', body: { cliente: c.id, email: 'novo@cliente.pt', nome: 'Novo' } }; },
  'portal.conta.palavra_reposta (sessões terminam)': async (x) => { const p = await portalPronto(x); return { user: 'sg', path: '/api/portal-contas/repor', body: { id: p.id }, sessoesDe: p.id, sessoesTab: 'portal_sessoes' }; },
  'portal.conta.desativada (sessões terminam)': async (x) => { const p = await portalPronto(x); return { user: 'sg', path: '/api/portal-contas/desativar', body: { id: p.id }, sessoesDe: p.id, sessoesTab: 'portal_sessoes' }; },
  'portal.palavra.alterada': async (x) => { const p = await portalPronto(x, { mudar: false }); return { cookie: p.cookie, path: '/api/portal/palavra', body: { atual: p.palavra, nova: 'Outra-Palavra-Portal-9' } }; },
  'portal.login.ok': async (x) => { const p = await portalPronto(x); return { cookie: '', path: '/api/portal/entrar', body: { email: p.email, palavra: p.palavra } }; },
  'portal.logout': async (x) => { const p = await portalPronto(x); return { cookie: p.cookie, path: '/api/portal/sair', sessoesDe: p.id, sessoesTab: 'portal_sessoes' }; },
  'portal.documento.entregue': async (x) => {
    const p = await portalPronto(x);
    const { pedido } = await chamar(x.env, x.ck.sg, { path: '/api/pedidos', body: { acao: 'criar', cliente: p.c.id, titulo: 'Extratos', prazo: prazo() } });
    return { cookie: p.cookie, path: '/api/portal/entregar', raw: PDF('portal'), headers: { 'x-pedido': pedido.id, 'x-nome': encodeURIComponent('extrato.pdf') }, acao: 'portal.documento.entregue' };
  },
  // ---- geração / abertura do mês (J03) ----
  'obrigacoes.geradas (gerar este mês)': async (x) => {
    await x.mk(); const r = refDe(mesAtual() + 5);
    return { user: 'sg', path: '/api/geracao', body: { acao: 'mes', y: Number(r.slice(0, 4)), m: Number(r.slice(5)) - 1 } };
  },
  'obrigacoes.geradas (repetir geração)': async (x) => { await x.mk(); return { user: 'sg', path: '/api/geracao', body: { acao: 'repetir' }, naoMuda: true }; },
  // ---- autenticação da equipa ----
  'palavra.alterada (equipa)': async () => ({ user: 'tc1', path: '/api/auth/palavra', body: { atual: 'Palavra-Segura-123', nova: 'Palavra-Nova-Segura-456' } }),
  'login.ok (equipa)': async () => ({ user: '', cookie: '', path: '/api/auth/entrar', body: { email: 'tc1@t.pt', palavra: 'Palavra-Segura-123' } }),
  'reautenticacao.ok (equipa)': async () => ({ user: 'tc1', path: '/api/auth/confirmar', body: { palavra: 'Palavra-Segura-123' }, naoMuda: true }),
  'logout (equipa)': async (x) => ({ user: 'tc1', path: '/api/auth/sair', sessoesDe: x.ids.tc1 }),
};

for (const [nome, prep] of Object.entries(CENARIOS)) {
  test('RD-INT2 • sem auditoria nada persiste, e a repetição conclui com rasto • ' + nome, async () => {
    const amb = await ambienteLeads(); amb.env.DOCS = r2();
    const spec = await prep(amb);
    const db = amb.env.DB, ck = spec.user ? amb.ck[spec.user] : '';
    const tab = spec.sessoesTab || 'sessoes';
    const sess = async () => spec.sessoesDe ? (await db.prepare(`SELECT COUNT(*) n FROM ${tab} WHERE utilizador = ?`).bind(spec.sessoesDe).first()).n : null;
    const sess0 = await sess();
    if (spec.sessoesDe) assert.ok(sess0 > 0, 'o cenário precisa de sessões a terminar');
    const antes = await foto(db), aud0 = await nAud(db), obj0 = amb.env.DOCS.m.size;
    await assert.rejects(enviar({ ...amb.env, DB: semAuditoria(db, spec.acao) }, ck, spec), /auditoria_indisponivel/);
    assert.deepEqual(await foto(db), antes, 'a ação ficou gravada sem auditoria');
    assert.equal(await nAud(db), aud0);
    assert.equal(await sess(), sess0, 'sessões terminadas sem auditoria');
    assert.equal(amb.env.DOCS.m.size, obj0, 'objeto órfão no armazenamento');
    const r = await enviar(amb.env, ck, spec);
    assert.equal(r.status, spec.ok ?? 200, 'a repetição devia concluir: ' + await r.clone().text());
    assert.ok((await nAud(db)) > aud0, 'a repetição não gravou auditoria');
    if (spec.sessoesDe) assert.equal(await sess(), 0, 'a repetição não terminou as sessões');
    else if (!spec.naoMuda) assert.notDeepEqual(await foto(db), antes, 'a repetição não gravou a ação');
  });
}

// ---- Falhas a meio: o que é uma só ação não pode ficar feita a metade ----
test('RD-INT2 • mudar o cargo e terminar as sessões é uma só ação (falha ao terminar sessões não muda o cargo)', async () => {
  const amb = await ambienteLeads(); const db = amb.env.DB;
  const g = await cargoNovo(amb);
  const antes = await um(db, 'SELECT cargo, perfil FROM utilizadores WHERE id = ?', amb.ids.tc2);
  const n0 = (await um(db, 'SELECT COUNT(*) n FROM sessoes WHERE utilizador = ?', amb.ids.tc2)).n; assert.ok(n0 > 0);
  const aud0 = await nAud(db);
  await assert.rejects(enviar({ ...amb.env, DB: falhar(db, /^\s*DELETE FROM sessoes\b/i) }, amb.ck.sg, { path: '/api/utilizadores/cargo', body: { id: amb.ids.tc2, cargo: g.id } }), /auditoria_indisponivel/);
  assert.deepEqual(await um(db, 'SELECT cargo, perfil FROM utilizadores WHERE id = ?', amb.ids.tc2), antes, 'o cargo mudou mas as sessões antigas continuam ativas');
  assert.equal((await um(db, 'SELECT COUNT(*) n FROM sessoes WHERE utilizador = ?', amb.ids.tc2)).n, n0);
  assert.equal(await nAud(db), aud0);
});
test('RD-INT2 • editar conta com novo cargo é atómico (falha ao terminar sessões não deixa nome nem cargo a meio)', async () => {
  const amb = await ambienteLeads(); const db = amb.env.DB; const g = await cargoNovo(amb);
  const antes = await um(db, 'SELECT nome, cargo FROM utilizadores WHERE id = ?', amb.ids.tc2);
  await assert.rejects(enviar({ ...amb.env, DB: falhar(db, /^\s*DELETE FROM sessoes\b/i) }, amb.ck.sg, { path: '/api/utilizadores/editar', body: { id: amb.ids.tc2, nome: 'Outro Nome', cargo: g.id } }), /auditoria_indisponivel/);
  assert.deepEqual(await um(db, 'SELECT nome, cargo FROM utilizadores WHERE id = ?', amb.ids.tc2), antes);
});
test('RD-INT2 • J01: falha a limpar o registo de repetição não transforma um cliente criado em erro', async () => {
  const amb = await ambienteLeads(); const db = amb.env.DB;
  const r = await enviar({ ...amb.env, DB: falhar(db, /^\s*DELETE FROM geracao_falhas\b/i) }, amb.ck.sg, { path: '/api/clientes', body: { cliente: { name: 'Cliente J01', nif: '501442600', type: 'Coletiva', status: 'Ativo', regime: 'mensal', firstMonth: '2024-01', cc: amb.ids.cc1, tc: amb.ids.tc1, tags: [] } } });
  assert.equal(r.status, 200, 'o cliente ficou criado mas a resposta foi erro');
  assert.equal((await um(db, "SELECT COUNT(*) n FROM clientes WHERE nif = '501442600'")).n, 1);
  assert.equal((await um(db, "SELECT COUNT(*) n FROM auditoria WHERE acao = 'cliente.criado'")).n, 1);
});
test('RD-INT2 • J03: sem auditoria o mês não é aberto, e com ela as obrigações geradas ficam auditadas com o total', async () => {
  const amb = await ambienteLeads(); const db = amb.env.DB; await amb.mk(); const r = refDe(mesAtual() + 5);
  const corpo = { acao: 'mes', y: Number(r.slice(0, 4)), m: Number(r.slice(5)) - 1 };
  const n0 = (await um(db, 'SELECT COUNT(*) n FROM obrigacoes')).n;
  await assert.rejects(enviar({ ...amb.env, DB: semAuditoria(db) }, amb.ck.sg, { path: '/api/geracao', body: corpo }), /auditoria_indisponivel/);
  assert.equal((await um(db, 'SELECT COUNT(*) n FROM obrigacoes')).n, n0, 'obrigações geradas sem auditoria');
  const ok = await chamar(amb.env, amb.ck.sg, { path: '/api/geracao', body: corpo });
  const novas = (await um(db, 'SELECT COUNT(*) n FROM obrigacoes')).n - n0;
  assert.ok(novas > 0 && ok.criadas === novas);
  const a = await um(db, "SELECT detalhe FROM auditoria WHERE acao = 'obrigacoes.geradas'");
  assert.equal(JSON.parse(a.detalhe).total, novas);
});
