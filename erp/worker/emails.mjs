// E-mails: fila + adaptador configurável. Nada é entregue durante o pedido do utilizador (grava-se na fila);
// o processamento entrega pelo adaptador escolhido em env.EMAIL_MODO:
//   'ensaio' (omissão)  não envia nada para fora: o e-mail fica com o estado "simulado" (honesto: NÃO foi enviado).
//   'http'              envia por um serviço HTTP configurado em segredos do Worker (EMAIL_URL, EMAIL_CHAVE, EMAIL_REMETENTE).
// Qualquer outro valor de EMAIL_MODO é tratado como 'ensaio' (falha fechada: nunca envia por engano).
import { Falha, aleatorio } from './util.mjs';
import { registoAuditoria } from './auth.mjs';
import { exigir, podeLer } from './permissoes.mjs';
import { obter as configuracoes } from './configuracoes.mjs';

const MAX_TENTATIVAS = 3;
const ESPERA_MS = [0, 15 * 60 * 1000, 60 * 60 * 1000];
const valido = (e) => typeof e === 'string' && e.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
export const modo = (env) => (env?.EMAIL_MODO === 'http' ? 'http' : 'ensaio');
const hojeLisboa = (agora = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(agora);
const dataPt = (d) => String(d).split('-').reverse().join('/');
const diaMais = (dia, n) => { const d = new Date(dia + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// Guarda na fila. A chave de deduplicação impede o mesmo aviso duas vezes (INSERT ... ON CONFLICT DO NOTHING).
export async function enfileirar(db, { tipo, para, assunto, corpo, dedup, sensivel = false, cliente = null, pedido = null, criadoPor = null }) {
  if (!valido(para)) return { criado: false, motivo: 'destinatario' };
  const id = 'em_' + aleatorio(8);
  const r = await db.prepare(`INSERT INTO emails_fila (id,tipo,para,assunto,corpo,sensivel,dedup,cliente,pedido,criado_por,criado_em) VALUES (?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(dedup) DO NOTHING`).bind(id, tipo, para.toLowerCase(), String(assunto).slice(0, 200), String(corpo), sensivel ? 1 : 0, dedup, cliente, pedido, criadoPor, Date.now()).run();
  const criado = (r.meta?.changes ?? r.changes) > 0;
  return criado ? { criado, id } : { criado: false, motivo: 'duplicado' };
}

async function entregar(env, m) {
  if (modo(env) === 'ensaio') return 'simulado';
  if (!env.EMAIL_URL || !env.EMAIL_CHAVE || !env.EMAIL_REMETENTE) throw new Error('Fornecedor de e-mail não configurado.');
  const r = await fetch(env.EMAIL_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.EMAIL_CHAVE },
    body: JSON.stringify({ from: env.EMAIL_REMETENTE, to: m.para, subject: m.assunto, text: m.corpo }) });
  if (!r.ok) throw new Error('O fornecedor recusou o envio (' + r.status + ').');
  return 'enviado';
}

// Corpo com segredo (ligação de recuperação) só se conserva no ensaio com a caixa local ativa (EMAIL_ENSAIO_CAIXA=1).
const guardaCorpo = (env, m, estado) => !m.sensivel || (estado === 'simulado' && env.EMAIL_ENSAIO_CAIXA === '1');

async function processarUm(db, env, m) {
  const agora = Date.now();
  try {
    const estado = await entregar(env, m);
    await db.prepare(`UPDATE emails_fila SET estado=?, tentativas=tentativas+1, erro='', processado_em=?, corpo=CASE WHEN ? THEN corpo ELSE '' END WHERE id=? AND estado='pendente'`)
      .bind(estado, agora, guardaCorpo(env, m, estado) ? 1 : 0, m.id).run();
    return estado;
  } catch (e) {
    const t = m.tentativas + 1; const falhou = t >= MAX_TENTATIVAS;
    await db.prepare(`UPDATE emails_fila SET estado=?, tentativas=?, erro=?, proxima_em=?, processado_em=?, corpo=CASE WHEN ? AND sensivel=1 THEN '' ELSE corpo END WHERE id=? AND estado='pendente'`)
      .bind(falhou ? 'falhou' : 'pendente', t, String(e.message).slice(0, 200), agora + ESPERA_MS[Math.min(t, ESPERA_MS.length - 1)], agora, falhou ? 1 : 0, m.id).run();
    return falhou ? 'falhou' : 'pendente';
  }
}

export async function processarFila(db, env, limite = 20) {
  const { results } = await db.prepare(`SELECT * FROM emails_fila WHERE estado='pendente' AND proxima_em <= ? ORDER BY criado_em LIMIT ?`).bind(Date.now(), limite).all();
  const contagem = {};
  for (const m of results) { const e = await processarUm(db, env, m); contagem[e] = (contagem[e] || 0) + 1; }
  return contagem;
}
export async function processarId(db, env, id) {
  const m = await db.prepare(`SELECT * FROM emails_fila WHERE id=? AND estado='pendente'`).bind(id).first();
  return m ? processarUm(db, env, m) : null;
}

/* ---------- Alertas automáticos (cron) ---------- */
const ROTULO_ESTADO = (def, nomes) => nomes[def] || def;

// Um resumo por pessoa e por dia (a chave de deduplicação inclui o dia): repetir a rotina não repete o aviso.
export async function gerarAlertas(db, env, agora = new Date()) {
  const cfg = await configuracoes(db);
  const hoje = hojeLisboa(agora); const nomeGabinete = cfg['gabinete.nome'];
  const r = { prazos: 0, documentos: 0 };
  if (cfg['alertas.prazos_ativo']) {
    const limite = diaMais(hoje, cfg['alertas.prazos_dias']);
    const { OBRIGACOES } = await import('./obrigacoes-regras.mjs');
    const nomes = Object.fromEntries(OBRIGACOES.map((o) => [o.id, o.nome]));
    const { results } = await db.prepare(`SELECT o.def, o.prazo, o.estado, c.nome AS cliente, u.id AS uid, u.email, u.nome AS unome FROM obrigacoes o
      JOIN clientes c ON c.id = o.cliente JOIN utilizadores u ON u.id = o.responsavel
      WHERE o.estado NOT IN ('na','su','ok') AND o.prazo <= ? AND u.ativo = 1 AND c.estado <> 'Suspenso' ORDER BY u.id, o.prazo, c.nome`).bind(limite).all();
    const porPessoa = new Map();
    for (const l of results) { if (!porPessoa.has(l.uid)) porPessoa.set(l.uid, { email: l.email, nome: l.unome, linhas: [] }); porPessoa.get(l.uid).linhas.push(l); }
    for (const [uid, p] of porPessoa) {
      const corpo = [`Olá ${p.nome},`, '', `Obrigações por concluir com prazo até ${dataPt(limite)} (${p.linhas.length}):`, '',
        ...p.linhas.map((l) => `- ${dataPt(l.prazo)}${l.prazo < hoje ? ' (em atraso)' : ''}: ${l.cliente}, ${ROTULO_ESTADO(l.def, nomes)}`), '', `${nomeGabinete}, aviso automático.`].join('\n');
      const e = await enfileirar(db, { tipo: 'alerta_prazos', para: p.email, assunto: `[${nomeGabinete}] ${p.linhas.length} obrigação(ões) com prazo próximo`, corpo, dedup: `alerta_prazos:${uid}:${hoje}` });
      if (e.criado) r.prazos++;
    }
  }
  if (cfg['alertas.documentos_ativo']) {
    const corte = agora.getTime() - cfg['alertas.documentos_dias'] * 86400000;
    const { results } = await db.prepare(`SELECT p.titulo, p.prazo, p.criado_em, c.nome AS cliente, u.id AS uid, u.email, u.nome AS unome FROM pedidos p
      JOIN clientes c ON c.id = p.cliente JOIN utilizadores u ON u.id = c.cc
      WHERE p.estado = 'aberto' AND (p.criado_em <= ? OR p.prazo < ?) AND u.ativo = 1 AND c.estado <> 'Suspenso' ORDER BY u.id, p.prazo, c.nome`).bind(corte, hoje).all();
    const porPessoa = new Map();
    for (const l of results) { if (!porPessoa.has(l.uid)) porPessoa.set(l.uid, { email: l.email, nome: l.unome, linhas: [] }); porPessoa.get(l.uid).linhas.push(l); }
    for (const [uid, p] of porPessoa) {
      const corpo = [`Olá ${p.nome},`, '', `Pedidos de documentos ainda por receber (${p.linhas.length}):`, '',
        ...p.linhas.map((l) => `- ${l.cliente}: ${l.titulo} (prazo ${dataPt(l.prazo)})`), '', `${nomeGabinete}, aviso automático.`].join('\n');
      const e = await enfileirar(db, { tipo: 'alerta_documentos', para: p.email, assunto: `[${nomeGabinete}] ${p.linhas.length} pedido(s) de documentos pendente(s)`, corpo, dedup: `alerta_documentos:${uid}:${hoje}` });
      if (e.criado) r.documentos++;
    }
  }
  return r;
}

/* ---------- Pedido de documentos ao cliente, por e-mail (ação explícita) ---------- */
async function pedidoParaEmail(db, sessao, id) {
  exigir(sessao, 'pedidos.criar', 'Sem permissão para enviar pedidos por e-mail.');
  const p = typeof id === 'string' ? await db.prepare('SELECT * FROM pedidos WHERE id = ?').bind(id).first() : null;
  const c = p && await db.prepare('SELECT id,nome,email,cc,tc,estado FROM clientes WHERE id = ?').bind(p.cliente).first();
  if (!p || !podeLer(sessao, c)) throw new Falha(404, 'Pedido indisponível.'); // fora da carteira responde como inexistente
  if (p.estado !== 'aberto') throw new Falha(409, 'Só se enviam por e-mail pedidos em aberto.');
  if (!valido(c.email)) throw new Falha(422, 'O cliente não tem um e-mail válido na ficha.');
  return { p, c };
}
const mensagemPedido = async (db, p, c) => {
  const cfg = await configuracoes(db); const g = cfg['gabinete.nome'];
  const contacto = [cfg['gabinete.email'], cfg['gabinete.telefone']].filter(Boolean).join(' | ');
  return {
    para: c.email,
    assunto: `[${g}] Pedido de documentos: ${p.titulo}`.slice(0, 200),
    corpo: [`Olá ${c.nome},`, '', 'Para tratarmos do seu processo, precisamos do seguinte:', '', p.titulo, p.descricao ? p.descricao : null, `Prazo: ${dataPt(p.prazo)}`, '',
      'Pode entregar os documentos pelo portal do cliente ou responder a este contacto. Por segurança, não envie palavras-passe nem códigos por e-mail.', '',
      `Com os melhores cumprimentos,`, g + (contacto ? '\n' + contacto : '')].filter((x) => x !== null).join('\n'),
  };
};
const historico = async (db, id) => (await db.prepare(`SELECT id, estado, criado_em AS em, erro FROM emails_fila WHERE pedido = ? AND tipo = 'pedido_documentos' ORDER BY criado_em DESC LIMIT 10`).bind(id).all()).results;

export async function previaPedido(db, env, sessao, corpo) {
  const { p, c } = await pedidoParaEmail(db, sessao, corpo?.pedido);
  return { ...(await mensagemPedido(db, p, c)), anexos: [], modo: modo(env), historico: await historico(db, p.id) };
}

export async function enviarPedido(db, env, sessao, corpo) {
  const { p, c } = await pedidoParaEmail(db, sessao, corpo?.pedido);
  if (corpo.confirmar !== true) throw new Falha(422, 'Confirme o envio depois de ver a prévia.');
  const m = await mensagemPedido(db, p, c); const hoje = hojeLisboa();
  const e = await enfileirar(db, { tipo: 'pedido_documentos', ...m, dedup: `pedido_documentos:${p.id}:${hoje}`, cliente: c.id, pedido: p.id, criadoPor: sessao.id });
  if (!e.criado) throw new Falha(409, 'Este pedido já foi enviado por e-mail hoje.');
  await registoAuditoria(db, sessao.id, 'email.pedido_documentos', 'pedido', p.id, { cliente: c.id }).run();
  const estado = await processarId(db, env, e.id);
  return { id: e.id, estado, modo: modo(env) };
}

/* ---------- Administração da fila (só Administrador) ---------- */
export async function listarFila(db, env, sessao) {
  exigir(sessao, 'equipa.gerir', 'Só o Administrador vê a fila de e-mails.');
  const { results } = await db.prepare(`SELECT id, tipo, para, assunto, estado, tentativas, erro, criado_em, processado_em FROM emails_fila ORDER BY criado_em DESC LIMIT 50`).all();
  const resumo = Object.fromEntries((await db.prepare('SELECT estado, COUNT(*) AS n FROM emails_fila GROUP BY estado').all()).results.map((r) => [r.estado, r.n]));
  return { emails: results.map((e) => ({ id: e.id, tipo: e.tipo, para: e.para, assunto: e.assunto, estado: e.estado, tentativas: e.tentativas, erro: e.erro, criadoEm: e.criado_em, processadoEm: e.processado_em })), resumo, modo: modo(env) };
}

export async function operarFila(db, env, sessao, corpo) {
  exigir(sessao, 'equipa.gerir', 'Só o Administrador gere a fila de e-mails.');
  if (corpo?.acao === 'processar') return { resultado: await processarFila(db, env) };
  if (corpo?.acao === 'cancelar') {
    const r = await db.prepare(`UPDATE emails_fila SET estado='cancelado', processado_em=?, corpo=CASE WHEN sensivel=1 THEN '' ELSE corpo END WHERE id=? AND estado='pendente'`).bind(Date.now(), String(corpo.id || '')).run();
    if (!(r.meta?.changes ?? r.changes)) throw new Falha(409, 'Só é possível cancelar e-mails pendentes.');
    await registoAuditoria(db, sessao.id, 'email.cancelado', 'email', corpo.id).run();
    return { ok: true };
  }
  throw new Falha(422, 'Ação inválida.');
}
