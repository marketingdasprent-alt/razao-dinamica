// Portal do cliente: contas, sessão própria (cookie rd_portal) e rotas /api/portal/*.
// Isolamento: todas as consultas usam o cliente da sessão do portal; nunca um id de cliente vindo do pedido.
import { Falha, json, corpo, aleatorio, derivar, igual, sha256, hex, ITERACOES } from './util.mjs';
import { auditar, validarPalavra } from './auth.mjs';
import { MAXIMO } from './documentos.mjs';
import { classificar } from './documentos-nome.mjs';
import { OBRIGACOES } from './obrigacoes.mjs';

const SESSAO_MS = 8 * 3600 * 1000;
const MAX_FALHAS = 5;
const BLOQUEIO_MS = 15 * 60 * 1000;
const COOKIE = 'rd_portal';
const GESTAO = ['SG', 'AD', 'AF']; // o CC só gere contas de clientes da sua carteira

const cookie = (token, https, maxAge) => `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${https ? '; Secure' : ''}`;
const publico = (u, c) => ({ nome: u.nome, email: u.email, deveMudarPw: !!u.deve_mudar_pw, cliente: c ? { nome: c.nome } : undefined });

export async function sessaoPortal(db, req) {
  const token = new RegExp(`(?:^|; *)${COOKIE}=([a-f0-9]{64})`).exec(req.headers.get('cookie') || '')?.[1];
  if (!token) return null;
  const linha = await db.prepare(`SELECT u.* FROM portal_sessoes s JOIN portal_utilizadores u ON u.id = s.utilizador
    WHERE s.token_hash = ? AND s.expira_em > ? AND u.ativo = 1`).bind(await sha256(token), Date.now()).first();
  return linha ? { ...linha, token } : null;
}

async function entrar(db, pepper, { email, palavra }, https) {
  const u = await db.prepare('SELECT * FROM portal_utilizadores WHERE email = ?').bind(String(email || '').trim().toLowerCase()).first();
  const agora = Date.now();
  // Derivação sempre feita: o tempo de resposta não revela se o e-mail existe.
  const hash = await derivar(String(palavra || ''), u?.sal || '00'.repeat(16), pepper, u?.iteracoes || ITERACOES);
  if (u?.bloqueado_ate && u.bloqueado_ate > agora) throw new Falha(429, 'Conta temporariamente bloqueada. Tente mais tarde.');
  if (!u || !u.ativo || !igual(hash, u.hash)) {
    if (u) {
      const falhas = u.tentativas + 1;
      await db.prepare('UPDATE portal_utilizadores SET tentativas = ?, bloqueado_ate = ? WHERE id = ?')
        .bind(falhas >= MAX_FALHAS ? 0 : falhas, falhas >= MAX_FALHAS ? agora + BLOQUEIO_MS : null, u.id).run();
      await auditar(db, u.id, falhas >= MAX_FALHAS ? 'portal.login.bloqueado' : 'portal.login.falhou', 'cliente', u.cliente);
    }
    throw new Falha(401, 'E-mail ou palavra-passe incorretos.');
  }
  const token = aleatorio(32);
  await db.prepare('UPDATE portal_utilizadores SET tentativas = 0, bloqueado_ate = NULL, ultimo_acesso = ? WHERE id = ?').bind(agora, u.id).run();
  await db.prepare('DELETE FROM portal_sessoes WHERE expira_em < ?').bind(agora).run();
  await db.prepare('INSERT INTO portal_sessoes (token_hash,utilizador,criado_em,expira_em) VALUES (?,?,?,?)')
    .bind(await sha256(token), u.id, agora, agora + SESSAO_MS).run();
  await auditar(db, u.id, 'portal.login.ok', 'cliente', u.cliente);
  return { utilizador: publico(u, await cliente(db, u.cliente)), cookie: cookie(token, https, SESSAO_MS / 1000) };
}

async function mudarPalavra(db, pepper, s, { atual, nova }) {
  if (!igual(await derivar(String(atual || ''), s.sal, pepper, s.iteracoes), s.hash)) throw new Falha(403, 'Palavra-passe atual incorreta.');
  validarPalavra(nova);
  if (nova === atual) throw new Falha(400, 'A nova palavra-passe tem de ser diferente da atual.');
  const sal = aleatorio(16);
  await db.prepare('UPDATE portal_utilizadores SET sal=?, hash=?, iteracoes=?, deve_mudar_pw=0 WHERE id=?')
    .bind(sal, await derivar(nova, sal, pepper), ITERACOES, s.id).run();
  await db.prepare('DELETE FROM portal_sessoes WHERE utilizador = ? AND token_hash <> ?').bind(s.id, await sha256(s.token)).run();
  await auditar(db, s.id, 'portal.palavra.alterada', 'cliente', s.cliente);
}

const cliente = (db, id) => db.prepare('SELECT id, nome, nif FROM clientes WHERE id = ?').bind(id).first();

// Mês de trabalho do gabinete (mês anterior ao atual, hora de Lisboa) e o mês antes dele.
export function periodosPortal(agora = new Date()) {
  const [y, m] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit' }).format(agora).split('-').map(Number);
  const recuar = (n) => { const t = y * 12 + (m - 1) - n; return { y: Math.floor(t / 12), m: t % 12 }; };
  return [recuar(1), recuar(2)];
}
// Estado resumido para o cliente; o estado interno, notas, comentários e responsáveis nunca saem.
const RESUMO = { pe: 'Em preparação', ex: 'Em preparação', rv: 'Em preparação', ps: 'Em preparação', bl: 'Em preparação', ad: 'Precisamos de documentos', su: 'Entregue', ok: 'Concluída' };
const NOMES = Object.fromEntries(OBRIGACOES.map((o) => [o.id, o.nome]));

async function resumo(db, s) {
  const c = await cliente(db, s.cliente);
  const { results: ped } = await db.prepare(`SELECT id, titulo, descricao, prazo, estado FROM pedidos
    WHERE cliente = ? AND estado <> 'cancelado' ORDER BY CASE estado WHEN 'aberto' THEN 0 WHEN 'recebido' THEN 1 ELSE 2 END, prazo`).bind(s.cliente).all();
  const { results: docs } = await db.prepare(`SELECT pd.pedido, d.nome, pd.em, pd.origem FROM pedido_documentos pd
    JOIN pedidos p ON p.id = pd.pedido JOIN documentos d ON d.id = pd.documento
    WHERE p.cliente = ? AND d.cliente = ? ORDER BY pd.em DESC`).bind(s.cliente, s.cliente).all();
  const pedidos = ped.map((p) => ({ ...p, documentos: docs.filter((d) => d.pedido === p.id).map((d) => ({ nome: d.nome, em: d.em, origem: d.origem })) }));
  const obrigacoes = [];
  for (const { y, m } of periodosPortal()) {
    const { results } = await db.prepare(`SELECT def, ano, mes, prazo, estado FROM obrigacoes
      WHERE cliente = ? AND ano = ? AND mes = ? AND estado <> 'na' AND def <> 'fecho' ORDER BY prazo, def`).bind(s.cliente, y, m).all();
    for (const o of results) if (RESUMO[o.estado]) obrigacoes.push({ nome: NOMES[o.def] || o.def, ano: o.ano, mes: o.mes, prazo: o.prazo, estado: RESUMO[o.estado] });
  }
  return { cliente: { nome: c?.nome || '' }, pedidos, obrigacoes };
}

// Mesmos formatos e limite dos documentos da equipa (worker/documentos.mjs).
const FORMATOS = {
  pdf: ['application/pdf', [0x25, 0x50, 0x44, 0x46]], png: ['image/png', [0x89, 0x50, 0x4e, 0x47]],
  jpg: ['image/jpeg', [0xff, 0xd8, 0xff]], jpeg: ['image/jpeg', [0xff, 0xd8, 0xff]],
  xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', [0x50, 0x4b]],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', [0x50, 0x4b]],
  xls: ['application/vnd.ms-excel', [0xd0, 0xcf, 0x11, 0xe0]], csv: ['text/csv', null], xml: ['application/xml', null],
};

/* C2: trocar por pedidos.receberDocumento na integração */
// Autor técnico do documento: criado_por do pedido (documentos.criado_por referencia utilizadores); o cliente fica na auditoria.
async function entregar(db, env, { cliente: c, pedido, nome, corpo: bytesBrutos, autor }) {
  if (!env.DOCS) throw new Falha(503, 'Armazenamento de documentos indisponível.');
  const ext = (nome.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase();
  const formato = FORMATOS[ext];
  if (!formato) throw new Falha(415, 'Formato não aceite. Use PDF, imagem, Excel, Word, CSV ou XML.');
  const bytes = new Uint8Array(bytesBrutos);
  if (!bytes.length) throw new Falha(422, 'Ficheiro vazio.');
  if (bytes.length > MAXIMO) throw new Falha(413, 'Ficheiro acima de 15 MB.');
  if (formato[1] && !formato[1].every((b, i) => bytes[i] === b)) throw new Falha(415, 'O conteúdo não corresponde à extensão do ficheiro.');
  const sha = hex(await crypto.subtle.digest('SHA-256', bytes));
  if (await db.prepare('SELECT id FROM documentos WHERE cliente = ? AND sha256 = ?').bind(c.id, sha).first()) throw new Falha(409, 'Este ficheiro já foi entregue.');
  // Se o nome seguir a convenção do gabinete, fica arquivado no período; senão vai para Outros.
  const r = classificar(nome, [c]);
  const ano = r.erro ? Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric' }).format(new Date())) : r.ano;
  const id = 'd_' + aleatorio(10); const chave = `${c.id}/${ano}/${id}.${ext}`; const agora = Date.now();
  await env.DOCS.put(chave, bytes, { httpMetadata: { contentType: formato[0] } });
  try {
    await db.batch([
      db.prepare(`INSERT INTO documentos (id,cliente,nome,tipo,pasta,mes,trimestre,ano,tamanho,mime,sha256,chave,criado_por,criado_em) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .bind(id, c.id, nome, r.erro ? 'Entregue no portal' : r.rotulo, r.erro ? 'Outros' : r.pasta, r.erro ? null : r.mes, r.erro ? null : r.trimestre, ano, bytes.length, formato[0], sha, chave, pedido.criado_por, agora),
      db.prepare("INSERT INTO pedido_documentos (pedido, documento, origem, em) VALUES (?,?,'portal',?)").bind(pedido.id, id, agora),
      db.prepare("UPDATE pedidos SET estado = 'recebido', ver = ver + 1, atualizado_em = ? WHERE id = ? AND cliente = ? AND estado IN ('aberto','recebido')").bind(agora, pedido.id, c.id),
    ]);
  } catch (e) { await env.DOCS.delete(chave); throw e; } // sem registo, o ficheiro não fica órfão
  await auditar(db, autor, 'portal.documento.entregue', 'documento', id, { cliente: c.id, pedido: pedido.id, autor_tecnico: pedido.criado_por });
  return { documento: { id, nome, em: agora }, pedido: { id: pedido.id, estado: 'recebido' } };
}

async function rotaEntregar(db, env, s, req) {
  if (Number(req.headers.get('content-length') || 0) > MAXIMO) throw new Falha(413, 'Ficheiro acima de 15 MB.');
  const id = String(req.headers.get('x-pedido') || '').slice(0, 64);
  // Filtra pelo cliente da sessão: pedido de outro cliente responde como inexistente.
  const pedido = id && await db.prepare('SELECT id, estado, criado_por FROM pedidos WHERE id = ? AND cliente = ?').bind(id, s.cliente).first();
  if (!pedido) throw new Falha(404, 'Pedido indisponível.');
  if (!['aberto', 'recebido'].includes(pedido.estado)) throw new Falha(409, 'Este pedido já não aceita documentos.');
  let nome; try { nome = decodeURIComponent(req.headers.get('x-nome') || ''); } catch { nome = ''; }
  nome = nome.replace(/[\\/\0]/g, '').trim();
  if (!nome || nome.length > 160) throw new Falha(422, 'Nome de ficheiro inválido.');
  return entregar(db, env, { cliente: await cliente(db, s.cliente), pedido, nome, corpo: await req.arrayBuffer(), origem: 'portal', autor: s.id });
}

// Rotas /api/portal/*: chamadas antes da sessão da equipa; o cookie da equipa não serve aqui.
export async function tratar(req, env, url) {
  const db = env.DB; const https = url.protocol === 'https:'; const rota = req.method + ' ' + url.pathname;
  if (rota === 'POST /api/portal/entrar') {
    const r = await entrar(db, env.PEPPER, await corpo(req), https);
    return json(200, { utilizador: r.utilizador }, { 'Set-Cookie': r.cookie });
  }
  const s = await sessaoPortal(db, req);
  if (!s) throw new Falha(401, 'Sessão inválida.');
  if (rota === 'GET /api/portal/eu') return json(200, { utilizador: publico(s, await cliente(db, s.cliente)) });
  if (rota === 'POST /api/portal/sair') {
    await db.prepare('DELETE FROM portal_sessoes WHERE token_hash = ?').bind(await sha256(s.token)).run();
    await auditar(db, s.id, 'portal.logout', 'cliente', s.cliente);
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
  const c = await db.prepare('SELECT id, cc FROM clientes WHERE id = ?').bind(String(id || '')).first();
  const pode = GESTAO.includes(sessao.perfil) || (sessao.perfil === 'CC' && c?.cc === sessao.id);
  if (!c || !pode) throw new Falha(404, 'Cliente indisponível.'); // fora da carteira responde como inexistente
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
  if (!GESTAO.includes(sessao.perfil) && sessao.perfil !== 'CC') throw new Falha(403, 'Sem permissão para esta ação.');
  if (rota === 'GET /api/portal-contas') {
    const c = await clienteGerivel(db, sessao, url.searchParams.get('cliente'));
    const { results } = await db.prepare('SELECT id, email, nome, ativo, deve_mudar_pw, ultimo_acesso, criado_em FROM portal_utilizadores WHERE cliente = ? ORDER BY nome').bind(c.id).all();
    return json(200, { contas: results });
  }
  if (rota === 'POST /api/portal-contas') {
    const b = await corpo(req);
    const c = await clienteGerivel(db, sessao, b?.cliente);
    const email = String(b?.email || '').trim().toLowerCase(); const nome = String(b?.nome || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new Falha(400, 'E-mail inválido.');
    if (!nome || nome.length > 120) throw new Falha(400, 'Nome inválido.');
    const palavra = temporaria(); const sal = aleatorio(16); const id = 'pu_' + aleatorio(8);
    try {
      await db.prepare('INSERT INTO portal_utilizadores (id,cliente,email,nome,sal,hash,iteracoes,deve_mudar_pw,criado_em) VALUES (?,?,?,?,?,?,?,1,?)')
        .bind(id, c.id, email, nome, sal, await derivar(palavra, sal, env.PEPPER), ITERACOES, Date.now()).run();
    } catch (e) {
      if (/UNIQUE/i.test(String(e.message))) throw new Falha(409, 'Já existe uma conta do portal com este e-mail.');
      throw e;
    }
    await auditar(db, sessao.id, 'portal.conta.criada', 'portal_utilizador', id, { cliente: c.id });
    // A palavra temporária só é devolvida aqui, uma vez; não fica guardada em claro.
    return json(201, { id, palavra });
  }
  if (rota === 'POST /api/portal-contas/desativar') {
    const b = await corpo(req);
    const u = await db.prepare('SELECT id, cliente FROM portal_utilizadores WHERE id = ?').bind(String(b?.id || '')).first();
    if (!u) throw new Falha(404, 'Conta indisponível.');
    await clienteGerivel(db, sessao, u.cliente);
    await db.prepare('UPDATE portal_utilizadores SET ativo = 0 WHERE id = ?').bind(u.id).run();
    await db.prepare('DELETE FROM portal_sessoes WHERE utilizador = ?').bind(u.id).run();
    await auditar(db, sessao.id, 'portal.conta.desativada', 'portal_utilizador', u.id, { cliente: u.cliente });
    return json(200, { ok: true });
  }
  throw new Falha(404, 'Endereço indisponível.');
}
