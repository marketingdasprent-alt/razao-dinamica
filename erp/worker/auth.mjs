import { Falha, aleatorio, derivar, igual, sha256, ITERACOES } from './util.mjs';

const SESSAO_MS = 8 * 3600 * 1000;
const MAX_FALHAS = 5;
const BLOQUEIO_MS = 15 * 60 * 1000;
export const PERFIS = ['SG', 'CC', 'TC', 'AF', 'AD', 'AU'];
const COOKIE = 'rd_sessao';

export async function auditar(db, utilizador, acao, entidade = null, entidadeId = null, detalhe = null) {
  await db.prepare('INSERT INTO auditoria (em, utilizador, acao, entidade, entidade_id, detalhe) VALUES (?,?,?,?,?,?)')
    .bind(Date.now(), utilizador, acao, entidade, entidadeId, detalhe ? JSON.stringify(detalhe) : null).run();
}

export const validarPalavra = (p) => {
  if (typeof p !== 'string' || p.length < 12 || p.length > 128) throw new Falha(400, 'A palavra-passe deve ter entre 12 e 128 caracteres.');
  if (!/[a-zà-ú]/i.test(p) || !/\d/.test(p)) throw new Falha(400, 'A palavra-passe deve incluir letras e números.');
};

export async function criarUtilizador(db, pepper, { email, nome, perfil, palavra, deveMudar = true }) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) throw new Falha(400, 'E-mail inválido.');
  if (!nome || nome.length > 120) throw new Falha(400, 'Nome inválido.');
  if (!PERFIS.includes(perfil)) throw new Falha(400, 'Perfil inválido.');
  validarPalavra(palavra);
  const sal = aleatorio(16); const id = 'u_' + aleatorio(8);
  try {
    await db.prepare('INSERT INTO utilizadores (id,email,nome,perfil,sal,hash,iteracoes,deve_mudar_pw,criado_em) VALUES (?,?,?,?,?,?,?,?,?)')
      .bind(id, email.trim().toLowerCase(), nome.trim(), perfil, sal, await derivar(palavra, sal, pepper), ITERACOES, deveMudar ? 1 : 0, Date.now()).run();
  } catch (e) {
    if (/UNIQUE/i.test(String(e.message))) throw new Falha(409, 'Já existe um utilizador com este e-mail.');
    throw e;
  }
  return id;
}

const cookie = (token, https, maxAge) => `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${https ? '; Secure' : ''}`;

export async function entrar(db, pepper, { email, palavra }, https, agente) {
  const u = await db.prepare('SELECT * FROM utilizadores WHERE email = ?').bind(String(email || '').trim().toLowerCase()).first();
  const agora = Date.now();
  // Derivação feita sempre, para o tempo de resposta não revelar se o e-mail existe.
  const hash = await derivar(String(palavra || ''), u?.sal || '00'.repeat(16), pepper, u?.iteracoes || ITERACOES);
  if (u?.bloqueado_ate && u.bloqueado_ate > agora) throw new Falha(429, 'Conta temporariamente bloqueada. Tente mais tarde.');
  if (!u || !u.ativo || !igual(hash, u.hash)) {
    if (u) {
      const falhas = u.tentativas + 1;
      await db.prepare('UPDATE utilizadores SET tentativas = ?, bloqueado_ate = ? WHERE id = ?')
        .bind(falhas >= MAX_FALHAS ? 0 : falhas, falhas >= MAX_FALHAS ? agora + BLOQUEIO_MS : null, u.id).run();
      await auditar(db, u.id, falhas >= MAX_FALHAS ? 'login.bloqueado' : 'login.falhou');
    }
    throw new Falha(401, 'E-mail ou palavra-passe incorretos.');
  }
  const token = aleatorio(32);
  await db.prepare('UPDATE utilizadores SET tentativas = 0, bloqueado_ate = NULL, ultimo_acesso = ? WHERE id = ?').bind(agora, u.id).run();
  await db.prepare('DELETE FROM sessoes WHERE expira_em < ?').bind(agora).run();
  await db.prepare('INSERT INTO sessoes (token_hash,utilizador,criado_em,expira_em,agente) VALUES (?,?,?,?,?)')
    .bind(await sha256(token), u.id, agora, agora + SESSAO_MS, String(agente || '').slice(0, 200)).run();
  await auditar(db, u.id, 'login.ok');
  return { utilizador: publico(u), cookie: cookie(token, https, SESSAO_MS / 1000) };
}

export const publico = (u) => ({ id: u.id, email: u.email, nome: u.nome, perfil: u.perfil, deveMudarPw: !!u.deve_mudar_pw });

export async function sessaoDe(db, req) {
  const token = new RegExp(`(?:^|; *)${COOKIE}=([a-f0-9]{64})`).exec(req.headers.get('cookie') || '')?.[1];
  if (!token) return null;
  const linha = await db.prepare(`SELECT u.* FROM sessoes s JOIN utilizadores u ON u.id = s.utilizador
    WHERE s.token_hash = ? AND s.expira_em > ? AND u.ativo = 1`).bind(await sha256(token), Date.now()).first();
  return linha ? { ...linha, token } : null;
}

export async function sair(db, sessao, https) {
  await db.prepare('DELETE FROM sessoes WHERE token_hash = ?').bind(await sha256(sessao.token)).run();
  await auditar(db, sessao.id, 'logout');
  return cookie('', https, 0);
}

export async function mudarPalavra(db, pepper, sessao, { atual, nova }) {
  if (!igual(await derivar(String(atual || ''), sessao.sal, pepper, sessao.iteracoes), sessao.hash)) throw new Falha(403, 'Palavra-passe atual incorreta.');
  validarPalavra(nova);
  const sal = aleatorio(16);
  await db.prepare('UPDATE utilizadores SET sal=?, hash=?, iteracoes=?, deve_mudar_pw=0 WHERE id=?')
    .bind(sal, await derivar(nova, sal, pepper), ITERACOES, sessao.id).run();
  // Termina as outras sessões da conta.
  await db.prepare('DELETE FROM sessoes WHERE utilizador = ? AND token_hash <> ?').bind(sessao.id, await sha256(sessao.token)).run();
  await auditar(db, sessao.id, 'palavra.alterada');
}

export const exigirPerfil = (sessao, ...perfis) => {
  if (!sessao) throw new Falha(401, 'Sessão inválida.');
  if (!perfis.includes(sessao.perfil)) throw new Falha(403, 'Sem permissão para esta ação.');
};
