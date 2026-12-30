// Portal do cliente: contas, sessão própria (cookie rd_portal) e rotas /api/portal/*.
// Isolamento: todas as consultas usam o cliente da sessão do portal; nunca um id de cliente vindo do pedido.
import * as recuperacao from './recuperacao.mjs';
import { Falha, json, corpo, aleatorio, derivar, igual, sha256, ITERACOES } from './util.mjs';
import { auditar, registoAuditoria, validarPalavra, MAX_FALHAS_IP } from './auth.mjs';
import { MAXIMO } from './documentos.mjs';
import { receberDocumento } from './pedidos.mjs';
import { OBRIGACOES, regrasValidadas } from './obrigacoes.mjs';
import { exigir, podeLer } from './permissoes.mjs';

const SESSAO_MS = 8 * 3600 * 1000;
const INATIVIDADE_MS = 60 * 60 * 1000; // INT-04: sessão esquecida num telemóvel/PC partilhado termina sozinha
const TOQUE_MS = 60 * 1000; // ultimo_uso grava no máximo uma vez por minuto
const JANELA_IP_MS = 15 * 60 * 1000;
const MAX_FALHAS = 5;
const BLOQUEIO_MS = 15 * 60 * 1000;
const COOKIE = 'rd_portal';

const cookie = (token, https, maxAge) => `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${https ? '; Secure' : ''}`;
const publico = (u, c) => ({ nome: u.nome, email: u.email, deveMudarPw: !!u.deve_mudar_pw, cliente: c ? { nome: c.nome } : undefined });

export async function sessaoPortal(db, req) {
  const token = new RegExp(`(?:^|; *)${COOKIE}=([a-f0-9]{64})`).exec(req.headers.get('cookie') || '')?.[1];
  if (!token) return null;
  const agora = Date.now(); const th = await sha256(token);
  const linha = await db.prepare(`SELECT u.*, COALESCE(s.ultimo_uso, s.criado_em) AS sessao_uso FROM portal_sessoes s JOIN portal_utilizadores u ON u.id = s.utilizador
    WHERE s.token_hash = ? AND s.expira_em > ? AND COALESCE(s.ultimo_uso, s.criado_em) > ? AND u.ativo = 1`).bind(th, agora, agora - INATIVIDADE_MS).first();
  if (!linha) return null;
  if (agora - linha.sessao_uso >= TOQUE_MS) await db.prepare('UPDATE portal_sessoes SET ultimo_uso = ? WHERE token_hash = ?').bind(agora, th).run();
  const { sessao_uso, ...u } = linha;
  return { ...u, token };
}

async function entrar(db, pepper, { email, palavra }, https, ip = '') {
  const u = await db.prepare('SELECT * FROM portal_utilizadores WHERE email = ?').bind(String(email || '').trim().toLowerCase()).first();
  const agora = Date.now();
  // INT-04: limite por IP (mesma tabela e janela da equipa, chave própria do portal): trava tentativas por várias contas a partir da mesma ligação.
  const ipHash = ip ? await sha256(pepper + ':portal-ip:' + ip) : null;
  if (ipHash) {
    const { n } = await db.prepare('SELECT COUNT(*) AS n FROM login_falhas_ip WHERE ip_hash = ? AND em > ?').bind(ipHash, agora - JANELA_IP_MS).first();
    if (n >= MAX_FALHAS_IP) throw new Falha(429, 'Demasiadas tentativas falhadas a partir desta ligação. Tente mais tarde.');
  }
  // Derivação sempre feita: o tempo de resposta não revela se o e-mail existe.
  const hash = await derivar(String(palavra || ''), u?.sal || '00'.repeat(16), pepper, u?.iteracoes || ITERACOES);
  if (u?.bloqueado_ate && u.bloqueado_ate > agora) throw new Falha(429, 'Conta temporariamente bloqueada. Tente mais tarde.');
  if (!u || !u.ativo || !igual(hash, u.hash)) {
    if (ipHash) {
      await db.prepare('DELETE FROM login_falhas_ip WHERE em <= ?').bind(agora - JANELA_IP_MS).run();
      await db.prepare('INSERT INTO login_falhas_ip (ip_hash, em) VALUES (?,?)').bind(ipHash, agora).run();
    }
    if (u) await falhaPortal(db, u, agora, 'portal.login.falhou');
    throw new Falha(401, 'E-mail ou palavra-passe incorretos.');
  }
  const token = aleatorio(32);
  await db.batch([
    db.prepare('UPDATE portal_utilizadores SET tentativas = 0, bloqueado_ate = NULL, ultimo_acesso = ? WHERE id = ?').bind(agora, u.id),
    db.prepare('DELETE FROM portal_sessoes WHERE expira_em < ? OR COALESCE(ultimo_uso, criado_em) < ?').bind(agora, agora - INATIVIDADE_MS),
    db.prepare('INSERT INTO portal_sessoes (token_hash,utilizador,criado_em,expira_em,ultimo_uso) VALUES (?,?,?,?,?)').bind(await sha256(token), u.id, agora, agora + SESSAO_MS, agora),
    registoAuditoria(db, u.id, 'portal.login.ok', 'cliente', u.cliente),
  ]);
  return { utilizador: publico(u, await cliente(db, u.cliente)), cookie: cookie(token, https, SESSAO_MS / 1000) };
}

async function falhaPortal(db, u, agora, acao) {
  const falhas = u.tentativas + 1;
  await db.prepare('UPDATE portal_utilizadores SET tentativas = ?, bloqueado_ate = ? WHERE id = ?')
    .bind(falhas >= MAX_FALHAS ? 0 : falhas, falhas >= MAX_FALHAS ? agora + BLOQUEIO_MS : null, u.id).run();
  await auditar(db, u.id, falhas >= MAX_FALHAS ? 'portal.login.bloqueado' : acao, 'cliente', u.cliente);
}

async function mudarPalavra(db, pepper, s, { atual, nova }) {
  // Mesma contagem de falhas da entrada (RD-QA-01 C1-1 e C2-3).
  const agora = Date.now();
  const u = await db.prepare('SELECT * FROM portal_utilizadores WHERE id = ?').bind(s.id).first();
  if (u.bloqueado_ate && u.bloqueado_ate > agora) throw new Falha(429, 'Conta temporariamente bloqueada. Tente mais tarde.');
  if (!igual(await derivar(String(atual || ''), u.sal, pepper, u.iteracoes), u.hash)) {
    await falhaPortal(db, u, agora, 'portal.palavra.falhou');
    throw new Falha(403, 'Palavra-passe atual incorreta.');
  }
  validarPalavra(nova);
  if (nova === atual) throw new Falha(400, 'A nova palavra-passe tem de ser diferente da atual.');
  const sal = aleatorio(16);
  await db.batch([
    db.prepare('UPDATE portal_utilizadores SET sal=?, hash=?, iteracoes=?, deve_mudar_pw=0 WHERE id=?').bind(sal, await derivar(nova, sal, pepper), ITERACOES, s.id),
    db.prepare('DELETE FROM portal_sessoes WHERE utilizador = ? AND token_hash <> ?').bind(s.id, await sha256(s.token)),
    db.prepare('UPDATE recuperacoes SET usado_em = ? WHERE tipo = ? AND conta = ? AND usado_em IS NULL').bind(Date.now(), 'portal', s.id),
    registoAuditoria(db, s.id, 'portal.palavra.alterada', 'cliente', s.cliente),
  ]);
}

const cliente = (db, id) => db.prepare('SELECT id, nome, nif FROM clientes WHERE id = ?').bind(id).first();

// Mês de trabalho do gabinete (mês anterior ao atual, hora de Lisboa) e o mês antes dele.
export function periodosPortal(agora = new Date()) {
  const [y, m] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit' }).format(agora).split('-').map(Number);
  const recuar = (n) => { const t = y * 12 + (m - 1) - n; return { y: Math.floor(t / 12), m: t % 12 }; };
  return [recuar(1), recuar(2)];
}
// Estado resumido para o cliente; o estado interno, notas, comentários e responsáveis nunca saem.
const RESUMO = { pe: 'Em preparação', ex: 'Em preparação', rv: 'Em preparação', ps: 'Em preparação', su: 'Entregue', ok: 'Concluída' };
const FALTAM = 'Precisamos de documentos';
const hojeLisboa = (agora = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(agora);
// Pedido ligado já entregue: não volta a pedir documentos. Prazo passado só conta no que ainda está com o gabinete.
function estadoCliente(o, pedidos, hoje) {
  const ligados = o.documentos ? pedidos.filter((p) => p.obrigacao === o.id) : [];
  const aberto = ligados.some((p) => p.estado === 'aberto');
  let estado = o.documentos ? FALTAM : RESUMO[o.estado];
  if (ligados.length && !aberto) estado = RESUMO.ex;
  if (estado === RESUMO.ex && o.prazo < hoje) estado = 'Prazo ultrapassado';
  return { estado, semPedido: estado === FALTAM && !aberto };
}
const NOMES = Object.fromEntries(OBRIGACOES.map((o) => [o.id, o.nome]));

async function resumo(db, s) {
  const c = await cliente(db, s.cliente);
  const { results: ped } = await db.prepare(`SELECT id, obrigacao, titulo, descricao, prazo, estado, sem_anexo FROM pedidos
    WHERE cliente = ? AND estado <> 'cancelado' ORDER BY CASE estado WHEN 'aberto' THEN 0 WHEN 'recebido' THEN 1 ELSE 2 END, prazo`).bind(s.cliente).all();
  const { results: docs } = await db.prepare(`SELECT pd.pedido, d.nome, pd.em, pd.origem FROM pedido_documentos pd
    JOIN pedidos p ON p.id = pd.pedido JOIN documentos d ON d.id = pd.documento
    WHERE p.cliente = ? AND d.cliente = ? ORDER BY pd.em DESC`).bind(s.cliente, s.cliente).all();
  const pedidos = ped.map(({ sem_anexo, obrigacao, ...p }) => ({ ...p, semAnexo: sem_anexo === 1, documentos: docs.filter((d) => d.pedido === p.id).map((d) => ({ nome: d.nome, em: d.em, origem: d.origem })) }));
  // Prazos que o gabinete ainda não validou não se mostram ao cliente (B05).
  const obrigacoes = [], hoje = hojeLisboa(), validadas = await regrasValidadas(db);
  let aValidar = false; // só um sim/não: há prazos deste período que o gabinete ainda não validou (sem dizer quais)
  for (const { y, m } of periodosPortal()) {
    const { results } = await db.prepare(`SELECT id, def, ano, mes, prazo, estado,
        estado NOT IN ('su','ok') AND EXISTS (SELECT 1 FROM impedimentos i WHERE i.obrigacao = obrigacoes.id AND i.tipo = 'documentos' AND i.fechado_em IS NULL) AS documentos FROM obrigacoes
      WHERE cliente = ? AND ano = ? AND mes = ? AND estado <> 'na' AND def <> 'fecho' ORDER BY prazo, def`).bind(s.cliente, y, m).all();
    for (const o of results) if (RESUMO[o.estado] && !validadas.has(o.def)) aValidar = true;
    for (const o of results) if (RESUMO[o.estado] && validadas.has(o.def)) obrigacoes.push({ nome: NOMES[o.def] || o.def, ano: o.ano, mes: o.mes, prazo: o.prazo, ...estadoCliente(o, ped, hoje) });
  }
  return { cliente: { nome: c?.nome || '' }, pedidos, obrigacoes, ...(!obrigacoes.length && aValidar ? { prazosEmValidacao: true } : {}) };
}

// Mesmos formatos e limite dos documentos da equipa (worker/documentos.mjs).
async function rotaEntregar(db, env, s, req) {
  if (Number(req.headers.get('content-length') || 0) > MAXIMO) throw new Falha(413, 'Ficheiro acima de 15 MB.');
  const id = String(req.headers.get('x-pedido') || '').slice(0, 64);
  // Filtra pelo cliente da sessão: pedido de outro cliente responde como inexistente.
  const pedido = id && await db.prepare('SELECT id, estado, criado_por FROM pedidos WHERE id = ? AND cliente = ?').bind(id, s.cliente).first();
  if (!pedido) throw new Falha(404, 'Pedido indisponível.');
  if (!['aberto', 'recebido'].includes(pedido.estado)) throw new Falha(409, 'Este pedido já não aceita documentos.');
  let nome; try { nome = decodeURIComponent(req.headers.get('x-nome') || ''); } catch { nome = ''; }
  nome = nome.replace(/[\\/\x00-\x1f\x7f]/g, '').trim();
  if (!nome || nome.length > 160) throw new Falha(422, 'Nome de ficheiro inválido.');
  // A auditoria da entrega vai no mesmo lote que o documento e a ligação ao pedido.
  const resultado = await receberDocumento(db, env, { cliente: s.cliente, pedido: pedido.id, nome, corpo: await req.arrayBuffer(), origem: 'portal', autor: s.id,
    rasto: (doc) => [registoAuditoria(db, s.id, 'portal.documento.entregue', 'documento', doc, { cliente: s.cliente, pedido: pedido.id, autor_tecnico: pedido.criado_por })] });
  return { documento: { id: resultado.documento, nome, em: Date.now() }, pedido: { id: resultado.pedido.id, estado: resultado.pedido.estado } };
}

// Rotas /api/portal/*: chamadas antes da sessão da equipa; o cookie da equipa não serve aqui.
export async function tratar(req, env, url) {
  const db = env.DB; const https = url.protocol === 'https:'; const rota = req.method + ' ' + url.pathname;
  if (rota === 'POST /api/portal/entrar') {
    const r = await entrar(db, env.PEPPER, await corpo(req), https, req.headers.get('cf-connecting-ip') || '');
    return json(200, { utilizador: r.utilizador }, { 'Set-Cookie': r.cookie });
  }
  if (rota === 'POST /api/portal/recuperar') return json(200, await recuperacao.pedir(db, env, 'portal', await corpo(req), req.headers.get('cf-connecting-ip') || ''));
  if (rota === 'POST /api/portal/recuperar/concluir') return json(200, await recuperacao.concluir(db, env, 'portal', await corpo(req), req.headers.get('cf-connecting-ip') || ''));
  const s = await sessaoPortal(db, req);
  if (!s) throw new Falha(401, 'Sessão inválida.');
  if (rota === 'GET /api/portal/eu') return json(200, { utilizador: publico(s, await cliente(db, s.cliente)) });
  if (rota === 'POST /api/portal/sair') {
    await db.batch([db.prepare('DELETE FROM portal_sessoes WHERE token_hash = ?').bind(await sha256(s.token)), registoAuditoria(db, s.id, 'portal.logout', 'cliente', s.cliente)]);
    return json(200, { ok: true }, { 'Set-Cookie': cookie('', https, 0) });
  }
  if (rota === 'POST /api/portal/palavra') { await mudarPalavra(db, env.PEPPER, s, await corpo(req)); return json(200, { ok: true }); }
  if (s.deve_mudar_pw) throw new Falha(403, 'Altere a palavra-passe temporária antes de continuar.');
  if (rota === 'GET /api/portal/resumo') return json(200, await resumo(db, s));
  if (rota === 'POST /api/portal/entregar') return json(200, await rotaEntregar(db, env, s, req));
  throw new Falha(404, 'Endereço indisponível.');
}

/* ---------- Gestão das contas pela equipa (/api/portal-contas) ---------- */
async function clienteGerivel(db, sessao, id) {
  const c = await db.prepare('SELECT id, cc, tc, estado FROM clientes WHERE id = ?').bind(String(id || '')).first();
  if (!c || !podeLer(sessao, c)) throw new Falha(404, 'Cliente indisponível.'); // fora da carteira responde como inexistente
  return c;
}
// Palavra temporária legível (sem 0/O, 1/l), sempre com letras e números.
function temporaria() {
  const abc = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (;;) {
    const p = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => abc[b % abc.length]).join('');
    if (/[a-z]/i.test(p) && /\d/.test(p)) return p;
  }
}

export async function contas(req, env, url, sessao) {
  const db = env.DB; const rota = req.method + ' ' + url.pathname;
  // Cada rota exige a sua permissão; a carteira do cargo limita os clientes.
  exigir(sessao, req.method === 'GET' ? 'portal.consultar' : url.pathname === '/api/portal-contas' ? 'portal.criar' : 'portal.editar');
  if (rota === 'GET /api/portal-contas') {
    const c = await clienteGerivel(db, sessao, url.searchParams.get('cliente'));
    const { results } = await db.prepare('SELECT id, email, nome, ativo, deve_mudar_pw, ultimo_acesso, criado_em FROM portal_utilizadores WHERE cliente = ? ORDER BY nome').bind(c.id).all();
    return json(200, { contas: results });
  }
  if (rota === 'POST /api/portal-contas') {
    const b = await corpo(req);
    const c = await clienteGerivel(db, sessao, b?.cliente);
    if (c.estado === 'Suspenso') throw new Falha(409, 'O cliente está suspenso. Reative-o antes de criar contas do portal.');
    const email = String(b?.email || '').trim().toLowerCase(); const nome = String(b?.nome || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new Falha(400, 'E-mail inválido.');
    if (!nome || nome.length > 120) throw new Falha(400, 'Nome inválido.');
    const palavra = temporaria(); const sal = aleatorio(16); const id = 'pu_' + aleatorio(8);
    try {
      await db.batch([
        db.prepare('INSERT INTO portal_utilizadores (id,cliente,email,nome,sal,hash,iteracoes,deve_mudar_pw,criado_em) VALUES (?,?,?,?,?,?,?,1,?)')
          .bind(id, c.id, email, nome, sal, await derivar(palavra, sal, env.PEPPER), ITERACOES, Date.now()),
        registoAuditoria(db, sessao.id, 'portal.conta.criada', 'portal_utilizador', id, { cliente: c.id }),
      ]);
    } catch (e) {
      if (/UNIQUE/i.test(String(e.message))) throw new Falha(409, 'Já existe uma conta do portal com este e-mail.');
      throw e;
    }
    // A palavra temporária só é devolvida aqui, uma vez; não fica guardada em claro.
    return json(201, { id, palavra }, { 'Cache-Control': 'no-store' });
  }
  if (rota === 'POST /api/portal-contas/repor') {
    const b = await corpo(req);
    const u = await db.prepare('SELECT id, cliente, ativo FROM portal_utilizadores WHERE id = ?').bind(String(b?.id || '')).first();
    if (!u) throw new Falha(404, 'Conta indisponível.');
    await clienteGerivel(db, sessao, u.cliente);
    if (!u.ativo) throw new Falha(409, 'Conta desativada.');
    const palavra = temporaria(); const sal = aleatorio(16);
    const hash = await derivar(palavra, sal, env.PEPPER);
    await db.batch([
      db.prepare('UPDATE portal_utilizadores SET sal = ?, hash = ?, iteracoes = ?, deve_mudar_pw = 1, tentativas = 0, bloqueado_ate = NULL WHERE id = ?').bind(sal, hash, ITERACOES, u.id),
      db.prepare('DELETE FROM portal_sessoes WHERE utilizador = ?').bind(u.id),
      db.prepare('UPDATE recuperacoes SET usado_em = ? WHERE tipo = ? AND conta = ? AND usado_em IS NULL').bind(Date.now(), 'portal', u.id),
      registoAuditoria(db, sessao.id, 'portal.conta.palavra_reposta', 'portal_utilizador', u.id, { cliente: u.cliente }),
    ]);
    return json(200, { palavra }, { 'Cache-Control': 'no-store' });
  }
  if (rota === 'POST /api/portal-contas/desativar') {
    const b = await corpo(req);
    const u = await db.prepare('SELECT id, cliente FROM portal_utilizadores WHERE id = ?').bind(String(b?.id || '')).first();
    if (!u) throw new Falha(404, 'Conta indisponível.');
    await clienteGerivel(db, sessao, u.cliente);
    await db.batch([
      db.prepare('UPDATE portal_utilizadores SET ativo = 0 WHERE id = ?').bind(u.id),
      db.prepare('DELETE FROM portal_sessoes WHERE utilizador = ?').bind(u.id),
      db.prepare('UPDATE recuperacoes SET usado_em = ? WHERE tipo = ? AND conta = ? AND usado_em IS NULL').bind(Date.now(), 'portal', u.id),
      registoAuditoria(db, sessao.id, 'portal.conta.desativada', 'portal_utilizador', u.id, { cliente: u.cliente }),
    ]);
    return json(200, { ok: true });
  }
  throw new Falha(404, 'Endereço indisponível.');
}
