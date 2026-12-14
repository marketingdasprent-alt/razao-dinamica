import { Falha } from './util.mjs';
import { ADMINISTRA } from './perfis.mjs';

// Registo geral de ações, só para o Administrador. Só leitura: ninguém edita nem apaga eventos.
export const CONSULTA = ADMINISTRA;
const CHAVES_SENSIVEIS = /palavra|senha|password|segredo|cifra|token|hash|sal$/i;

export async function listar(db, sessao, { utilizador = '', acao = '', de = '', ate = '' } = {}) {
  if (!CONSULTA.includes(sessao.perfil)) throw new Falha(403, 'Só o administrador consulta o registo de ações.');
  const onde = []; const args = [];
  if (utilizador) { onde.push('a.utilizador = ?'); args.push(utilizador); }
  if (acao) { onde.push('a.acao LIKE ?'); args.push(acao.replace(/[%_]/g, '') + '%'); }
  const dia = (s, fim) => /^\d{4}-\d{2}-\d{2}$/.test(s) ? Date.parse(s + (fim ? 'T23:59:59.999Z' : 'T00:00:00Z')) : null;
  if (dia(de)) { onde.push('a.em >= ?'); args.push(dia(de)); }
  if (dia(ate, true)) { onde.push('a.em <= ?'); args.push(dia(ate, true)); }
  const { results } = await db.prepare(`SELECT a.id, a.em, a.utilizador, u.nome, u.perfil, a.acao, a.entidade, a.entidade_id, a.detalhe
    FROM auditoria a LEFT JOIN utilizadores u ON u.id = a.utilizador ${onde.length ? 'WHERE ' + onde.join(' AND ') : ''} ORDER BY a.id DESC LIMIT 500`).bind(...args).all();
  const cl = new Map((await db.prepare('SELECT id,nome FROM clientes').all()).results.map((c) => [c.id, c.nome]));
  return { eventos: results.map((r) => {
    let d = {}; try { d = JSON.parse(r.detalhe || '{}') || {}; } catch { /* detalhe ilegível: ignora */ }
    // Defesa extra: nunca devolver campos que pareçam segredos, mesmo que alguém os audite por engano.
    for (const k of Object.keys(d)) if (CHAVES_SENSIVEIS.test(k)) delete d[k];
    const clienteId = r.entidade === 'cliente' ? r.entidade_id : d.cliente;
    return { id: r.id, em: r.em, utilizador: r.nome || r.utilizador || '', perfil: r.perfil || '', acao: r.acao, entidade: r.entidade || '', entidadeId: r.entidade_id || '', cliente: cl.get(clienteId) || '', detalhe: d };
  }) };
}
