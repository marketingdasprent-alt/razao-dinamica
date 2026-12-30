// Recuperação de palavra-passe por e-mail (equipa e portal do cliente).
// - Resposta ao pedido sempre igual (existe ou não, ativa ou não, com limite ou não): não revela que e-mails existem.
// - Token: 32 bytes aleatórios; só o hash (SHA-256) fica na base; uso único; validade 30 min; um pedido novo invalida os anteriores.
// - Limites: 3 pedidos/hora por e-mail e 10/hora por ligação; 20 tentativas de conclusão/hora por ligação.
// - Ao concluir: nova palavra, fim de TODAS as sessões da conta, bloqueios repostos e rasto na auditoria. O token nunca é registado.
import { Falha, aleatorio, derivar, igual, sha256, ITERACOES } from './util.mjs';
import { registoAuditoria, registoAuditoriaSeAlterou, lote, validarPalavra } from './auth.mjs';
import { enfileirar, processarId } from './emails.mjs';
import { obter as configuracoes } from './configuracoes.mjs';

export const VALIDADE_MS = 30 * 60 * 1000;
const JANELA_MS = 3600 * 1000;
const MAX_POR_EMAIL = 3;
const MAX_POR_IP = 10;
const MAX_CONCLUIR_IP = 20;
export const RESPOSTA_GENERICA = { ok: true, mensagem: 'Se existir uma conta com este e-mail, enviámos instruções para redefinir a palavra-passe.' };

const TIPOS = {
  equipa: { tabela: 'utilizadores', sessoes: 'sessoes', col: 'utilizador', auditoria: 'palavra.recuperada', rota: 'equipa', quem: 'à equipa' },
  portal: { tabela: 'portal_utilizadores', sessoes: 'portal_sessoes', col: 'utilizador', auditoria: 'portal.palavra.recuperada', rota: 'portal', quem: 'ao portal do cliente' },
};

async function limite(db, chave, max, agora, registar = true) {
  await db.prepare('DELETE FROM recuperacoes_pedidos WHERE em <= ?').bind(agora - JANELA_MS).run();
  const { n } = await db.prepare('SELECT COUNT(*) AS n FROM recuperacoes_pedidos WHERE chave_hash = ? AND em > ?').bind(chave, agora - JANELA_MS).first();
  if (registar) await db.prepare('INSERT INTO recuperacoes_pedidos (chave_hash, em) VALUES (?,?)').bind(chave, agora).run();
  return n >= max;
}

export async function pedir(db, env, tipo, corpo, ip = '') {
  const T = TIPOS[tipo]; const agora = Date.now(); const pepper = env.PEPPER;
  const email = typeof corpo?.email === 'string' ? corpo.email.trim().toLowerCase().slice(0, 200) : '';
  // Limite por ligação: único caso em que a resposta difere (429), e não depende de a conta existir.
  const ipHash = await sha256(pepper + ':rec-ip:' + (ip || 'sem-ip'));
  if (await limite(db, ipHash, MAX_POR_IP, agora)) throw new Falha(429, 'Demasiados pedidos a partir desta ligação. Tente mais tarde.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return RESPOSTA_GENERICA;
  // Limite por e-mail: ao exceder, responde igual mas não envia (quem escreve o e-mail de outra pessoa não a pode inundar).
  if (await limite(db, await sha256(pepper + ':rec-email:' + tipo + ':' + email), MAX_POR_EMAIL, agora)) return RESPOSTA_GENERICA;
  const conta = await db.prepare(`SELECT id, email, nome, ativo FROM ${T.tabela} WHERE email = ?`).bind(email).first();
  if (!conta || !conta.ativo) return RESPOSTA_GENERICA;
  const token = aleatorio(32); const hash = await sha256(token);
  await db.batch([
    db.prepare('UPDATE recuperacoes SET usado_em = ? WHERE tipo = ? AND conta = ? AND usado_em IS NULL').bind(agora, tipo, conta.id),
    db.prepare('INSERT INTO recuperacoes (token_hash, tipo, conta, criado_em, expira_em) VALUES (?,?,?,?,?)').bind(hash, tipo, conta.id, agora, agora + VALIDADE_MS),
    registoAuditoria(db, conta.id, 'recuperacao.pedida', tipo === 'portal' ? 'portal' : 'utilizador', conta.id, { tipo }),
  ]);
  const base = String(env.URL_BASE || '').replace(/\/+$/, '');
  const g = (await configuracoes(db))['gabinete.nome'];
  const e = await enfileirar(db, { tipo: 'recuperacao', para: conta.email, sensivel: true, dedup: 'recuperacao:' + hash,
    assunto: `[${g}] Redefinir a palavra-passe`,
    corpo: [`Olá ${conta.nome},`, '', `Recebemos um pedido para redefinir a palavra-passe de acesso ${T.quem}.`, '',
      `Abra esta ligação nos próximos 30 minutos (uso único):`, `${base}/#/s02-redefinir-palavra?tipo=${tipo}&token=${token}`, '',
      'Se não pediu, ignore esta mensagem: a sua palavra-passe não muda.'].join('\n') });
  if (e.criado) { try { await processarId(db, env, e.id); } catch { /* fica pendente para a fila */ } }
  return RESPOSTA_GENERICA;
}

export async function concluir(db, env, tipo, corpo, ip = '') {
  const T = TIPOS[tipo]; const agora = Date.now(); const pepper = env.PEPPER;
  if (await limite(db, await sha256(pepper + ':rec-concluir:' + (ip || 'sem-ip')), MAX_CONCLUIR_IP, agora)) throw new Falha(429, 'Demasiadas tentativas. Tente mais tarde.');
  const invalido = () => new Falha(400, 'Ligação inválida ou expirada. Peça uma nova.');
  const token = typeof corpo?.token === 'string' ? corpo.token : '';
  if (!/^[0-9a-f]{64}$/.test(token)) throw invalido();
  const hash = await sha256(token);
  const r = await db.prepare('SELECT * FROM recuperacoes WHERE token_hash = ? AND tipo = ? AND usado_em IS NULL AND expira_em > ?').bind(hash, tipo, agora).first();
  const u = r && await db.prepare(`SELECT * FROM ${T.tabela} WHERE id = ?`).bind(r.conta).first();
  if (!u || !u.ativo) throw invalido();
  validarPalavra(corpo.nova);
  if (igual(await derivar(corpo.nova, u.sal, pepper, u.iteracoes), u.hash)) throw new Falha(422, 'A nova palavra-passe tem de ser diferente da atual.');
  const sal = aleatorio(16);
  const novoHash = await derivar(corpo.nova, sal, pepper);
  const lotes = [
    // O primeiro comando é a guarda de uso único: se o token já foi usado entretanto, a auditoria falha e o lote recua.
    db.prepare('UPDATE recuperacoes SET usado_em = ? WHERE token_hash = ? AND usado_em IS NULL AND expira_em > ?').bind(agora, hash, agora),
    registoAuditoriaSeAlterou(db, u.id, T.auditoria, tipo === 'portal' ? 'portal' : 'utilizador', u.id, { tipo }),
    db.prepare(`UPDATE ${T.tabela} SET sal=?, hash=?, iteracoes=?, deve_mudar_pw=0, tentativas=0, bloqueado_ate=NULL WHERE id=?`).bind(sal, novoHash, ITERACOES, u.id),
    db.prepare(`DELETE FROM ${T.sessoes} WHERE ${T.col} = ?`).bind(u.id),
    db.prepare('UPDATE recuperacoes SET usado_em = ? WHERE tipo = ? AND conta = ? AND usado_em IS NULL').bind(agora, tipo, u.id),
  ];
  if (tipo === 'equipa') lotes.push(db.prepare('DELETE FROM login_falhas_conta WHERE conta = ?').bind(u.id));
  await lote(db, lotes, invalido);
  return { ok: true };
}
