import { Falha, aleatorio, derivar, igual, sha256, ITERACOES } from './util.mjs';
import { PERFIS } from './perfis.mjs';
import { CARGO_DO_PERFIL, PERFIL_DO_CARGO, garantirCargoInicial, carregarAcesso, tem } from './permissoes.mjs';

export { PERFIS };
const SESSAO_MS = 8 * 3600 * 1000; // limite absoluto
const INATIVIDADE_MS = 30 * 60 * 1000;
const TOQUE_MS = 60 * 1000; // ultimo_uso grava no máximo uma vez por minuto
const REAUT_MS = 15 * 60 * 1000;
const MAX_FALHAS = 5;
const BLOQUEIO_MS = 15 * 60 * 1000;
export const MAX_FALHAS_IP = 20;
const JANELA_IP_MS = 15 * 60 * 1000;
const COOKIE = 'rd_sessao';

export async function auditar(db, utilizador, acao, entidade = null, entidadeId = null, detalhe = null) {
  await db.prepare('INSERT INTO auditoria (em, utilizador, acao, entidade, entidade_id, detalhe) VALUES (?,?,?,?,?,?)')
    .bind(Date.now(), utilizador, acao, entidade, entidadeId, detalhe ? JSON.stringify(detalhe) : null).run();
}

export const validarPalavra = (p) => {
  if (typeof p !== 'string' || p.length < 12 || p.length > 128) throw new Falha(400, 'A palavra-passe deve ter entre 12 e 128 caracteres.');
  if (!/[a-zà-ú]/i.test(p) || !/\d/.test(p)) throw new Falha(400, 'A palavra-passe deve incluir letras e números.');
};

// Palavra temporária forte (20 caracteres, sem caracteres ambíguos), sempre com letras e números.
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
export function palavraTemporaria() {
  for (;;) {
    const b = crypto.getRandomValues(new Uint8Array(40)); let p = '';
    for (const x of b) { if (x < 228) p += ALFABETO[x % 57]; if (p.length === 20) break; } // 228 = 4*57: sem enviesamento
    if (p.length === 20 && /[a-z]/i.test(p) && /\d/.test(p)) return p;
  }
}

// Cargo explícito (API da equipa) ou perfil antigo (sementes e testes), que recebe o cargo correspondente.
export async function criarUtilizador(db, pepper, { email, nome, perfil, cargo, palavra, deveMudar = true }) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) throw new Falha(400, 'E-mail inválido.');
  if (!nome || nome.length > 120) throw new Falha(400, 'Nome inválido.');
  if (cargo === undefined) {
    if (!PERFIS.includes(perfil)) throw new Falha(400, 'Perfil inválido.');
    cargo = CARGO_DO_PERFIL[perfil]; await garantirCargoInicial(db, cargo);
  } else {
    const c = typeof cargo === 'string' ? await db.prepare('SELECT * FROM cargos WHERE id = ?').bind(cargo).first() : null;
    if (!c) throw new Falha(422, 'Escolha um cargo válido.');
    perfil = PERFIL_DO_CARGO(c);
  }
  validarPalavra(palavra);
  const sal = aleatorio(16); const id = 'u_' + aleatorio(8);
  try {
    await db.prepare('INSERT INTO utilizadores (id,email,nome,perfil,cargo,sal,hash,iteracoes,deve_mudar_pw,criado_em) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .bind(id, email.trim().toLowerCase(), nome.trim(), perfil, cargo, sal, await derivar(palavra, sal, pepper), ITERACOES, deveMudar ? 1 : 0, Date.now()).run();
  } catch (e) {
    if (/UNIQUE/i.test(String(e.message))) throw new Falha(409, 'Já existe um utilizador com este e-mail.');
    throw e;
  }
  return id;
}

const cookie = (token, https, maxAge) => `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${https ? '; Secure' : ''}`;

// Contagem de falhas por conta, partilhada pela entrada e pela reautenticação.
async function falhaDeConta(db, u, agora, acao) {
  const falhas = u.tentativas + 1;
  await db.prepare('UPDATE utilizadores SET tentativas = ?, bloqueado_ate = ? WHERE id = ?')
    .bind(falhas >= MAX_FALHAS ? 0 : falhas, falhas >= MAX_FALHAS ? agora + BLOQUEIO_MS : null, u.id).run();
  await auditar(db, u.id, falhas >= MAX_FALHAS ? 'login.bloqueado' : acao);
}

export async function entrar(db, pepper, { email, palavra }, https, agente, ip = '') {
  const agora = Date.now();
  // Limite por IP (hash com o pepper): trava tentativas distribuídas por várias contas a partir da mesma ligação.
  const ipHash = ip ? await sha256(pepper + ':login-ip:' + ip) : null;
  if (ipHash) {
    const { n } = await db.prepare('SELECT COUNT(*) AS n FROM login_falhas_ip WHERE ip_hash = ? AND em > ?').bind(ipHash, agora - JANELA_IP_MS).first();
    if (n >= MAX_FALHAS_IP) throw new Falha(429, 'Demasiadas tentativas falhadas a partir desta ligação. Tente mais tarde.');
  }
  const u = await db.prepare('SELECT * FROM utilizadores WHERE email = ?').bind(String(email || '').trim().toLowerCase()).first();
  // Derivação feita sempre, para o tempo de resposta não revelar se o e-mail existe.
  const hash = await derivar(String(palavra || ''), u?.sal || '00'.repeat(16), pepper, u?.iteracoes || ITERACOES);
  if (u?.bloqueado_ate && u.bloqueado_ate > agora) throw new Falha(429, 'Conta temporariamente bloqueada. Tente mais tarde.');
  if (!u || !u.ativo || !igual(hash, u.hash)) {
    if (u) await falhaDeConta(db, u, agora, 'login.falhou');
    if (ipHash) {
      await db.prepare('DELETE FROM login_falhas_ip WHERE em <= ?').bind(agora - JANELA_IP_MS).run();
      await db.prepare('INSERT INTO login_falhas_ip (ip_hash, em) VALUES (?,?)').bind(ipHash, agora).run();
      const { n } = await db.prepare('SELECT COUNT(*) AS n FROM login_falhas_ip WHERE ip_hash = ? AND em > ?').bind(ipHash, agora - JANELA_IP_MS).first();
      if (n === MAX_FALHAS_IP) await auditar(db, null, 'login.limite_ip', null, null, { ip: ipHash.slice(0, 12) });
    }
    throw new Falha(401, 'E-mail ou palavra-passe incorretos.');
  }
  const token = aleatorio(32);
  await db.prepare('UPDATE utilizadores SET tentativas = 0, bloqueado_ate = NULL, ultimo_acesso = ? WHERE id = ?').bind(agora, u.id).run();
  await db.prepare('DELETE FROM sessoes WHERE expira_em < ? OR COALESCE(ultimo_uso, criado_em) < ?').bind(agora, agora - INATIVIDADE_MS).run();
  await db.prepare('INSERT INTO sessoes (token_hash,utilizador,criado_em,expira_em,agente,ultimo_uso) VALUES (?,?,?,?,?,?)')
    .bind(await sha256(token), u.id, agora, agora + SESSAO_MS, String(agente || '').slice(0, 200), agora).run();
  await auditar(db, u.id, 'login.ok');
  return { utilizador: publico({ ...u, ...(await carregarAcesso(db, u)) }), cookie: cookie(token, https, SESSAO_MS / 1000) };
}

// u: utilizador já com o acesso do cargo (sessaoDe ou carregarAcesso). As capacidades resumem as permissões para o menu.
export const publico = (u) => ({ id: u.id, email: u.email, nome: u.nome, perfil: u.perfil, deveMudarPw: !!u.deve_mudar_pw,
  cargo: u.cargoInfo || null, ambito: u.ambito, permissoes: [...(u.permissoes || [])].sort(), capacidades: {
    administrar: tem(u, 'cargos.gerir'), carteiraToda: u.ambito === 'todos', escreverCarteira: tem(u, 'clientes.editar') || tem(u, 'clientes.criar'),
    verEquipa: tem(u, 'equipa.consultar'), revelar: tem(u, 'cofre.revelar'), guardarCofre: tem(u, 'acessos.editar') } });

export async function sessaoDe(db, req, consultarPrazo = false) {
  const token = new RegExp(`(?:^|; *)${COOKIE}=([a-f0-9]{64})`).exec(req.headers.get('cookie') || '')?.[1];
  if (!token) return null;
  const agora = Date.now(); const th = await sha256(token);
  const linha = await db.prepare(`SELECT u.*, s.expira_em AS sessao_fim, s.criado_em AS sessao_criada, s.ultimo_uso AS sessao_uso, s.reautenticada_ate AS sessao_reaut
    FROM sessoes s JOIN utilizadores u ON u.id = s.utilizador
    WHERE s.token_hash = ? AND s.expira_em > ? AND COALESCE(s.ultimo_uso, s.criado_em) > ? AND u.ativo = 1`).bind(th, agora, agora - INATIVIDADE_MS).first();
  if (!linha) return null;
  // A consulta automática nunca prolonga a sessão.
  if (consultarPrazo) return { id: linha.id, restante: Math.min(linha.sessao_fim, (linha.sessao_uso ?? linha.sessao_criada) + INATIVIDADE_MS) - agora };
  if (agora - (linha.sessao_uso ?? linha.sessao_criada) >= TOQUE_MS) await db.prepare('UPDATE sessoes SET ultimo_uso = ? WHERE token_hash = ?').bind(agora, th).run();
  // Permissões lidas do cargo a cada pedido: uma alteração vale logo nas sessões já abertas.
  return { ...linha, token, ...(await carregarAcesso(db, linha)) };
}

export async function sair(db, sessao, https) {
  await db.prepare('DELETE FROM sessoes WHERE token_hash = ?').bind(await sha256(sessao.token)).run();
  await auditar(db, sessao.id, 'logout');
  return cookie('', https, 0);
}

export async function mudarPalavra(db, pepper, sessao, { atual, nova }) {
  // Conta falhas como a reautenticação: sem isto, uma sessão roubada adivinhava a palavra sem limite (RD-QA-01 C1-1).
  const agora = Date.now();
  const u = await db.prepare('SELECT * FROM utilizadores WHERE id = ?').bind(sessao.id).first();
  if (u.bloqueado_ate && u.bloqueado_ate > agora) throw new Falha(429, 'Conta temporariamente bloqueada. Tente mais tarde.');
  if (!igual(await derivar(String(atual || ''), u.sal, pepper, u.iteracoes), u.hash)) {
    await falhaDeConta(db, u, agora, 'palavra.falhou');
    throw new Falha(403, 'Palavra-passe atual incorreta.');
  }
  validarPalavra(nova);
  const sal = aleatorio(16);
  await db.prepare('UPDATE utilizadores SET sal=?, hash=?, iteracoes=?, deve_mudar_pw=0 WHERE id=?')
    .bind(sal, await derivar(nova, sal, pepper), ITERACOES, sessao.id).run();
  // Termina as outras sessões da conta.
  await db.prepare('DELETE FROM sessoes WHERE utilizador = ? AND token_hash <> ?').bind(sessao.id, await sha256(sessao.token)).run();
  await auditar(db, sessao.id, 'palavra.alterada');
}

// Reautenticação: mesma derivação e contagem de falhas da entrada; vale 15 min nesta sessão.
export async function confirmar(db, pepper, sessao, b) {
  const agora = Date.now();
  const u = await db.prepare('SELECT * FROM utilizadores WHERE id = ?').bind(sessao.id).first();
  if (u.bloqueado_ate && u.bloqueado_ate > agora) throw new Falha(429, 'Conta temporariamente bloqueada. Tente mais tarde.');
  const palavra = typeof b?.palavra === 'string' ? b.palavra : '';
  if (!igual(await derivar(palavra, u.sal, pepper, u.iteracoes), u.hash)) {
    await falhaDeConta(db, u, agora, 'reautenticacao.falhou');
    throw new Falha(403, 'Palavra-passe incorreta.');
  }
  const ate = agora + REAUT_MS;
  await db.prepare('UPDATE utilizadores SET tentativas = 0, bloqueado_ate = NULL WHERE id = ?').bind(u.id).run();
  await db.prepare('UPDATE sessoes SET reautenticada_ate = ? WHERE token_hash = ?').bind(ate, await sha256(sessao.token)).run();
  await auditar(db, u.id, 'reautenticacao.ok');
  return { ok: true, validaAte: ate };
}

export const exigirReautenticacao = (sessao) => {
  if (!(Number(sessao?.sessao_reaut) > Date.now())) throw new Falha(403, 'Confirme a sua palavra-passe para continuar.', { reautenticar: true });
};
// Consulta de credenciais: só dispensa a palavra-passe com a opção da conta desligada (0). Qualquer outro valor exige. Não substitui as permissões.
export const exigirPalavraCofre = (sessao) => { if (sessao?.exigir_palavra_cofre !== 0) exigirReautenticacao(sessao); };

export const exigirPerfil = (sessao, ...perfis) => {
  if (!sessao) throw new Falha(401, 'Sessão inválida.');
  if (!perfis.includes(sessao.perfil)) throw new Falha(403, 'Sem permissão para esta ação.');
};
