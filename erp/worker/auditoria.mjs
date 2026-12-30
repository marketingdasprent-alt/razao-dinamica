import { Falha } from './util.mjs';
import { exigir } from './permissoes.mjs';

// Registo geral de ações (permissão auditoria.consultar). Só leitura: ninguém edita nem apaga eventos.
const CHAVES_SENSIVEIS = /palavra|senha|password|segredo|cifra|token|hash|sal$/i;

export async function listar(db, sessao, { utilizador = '', acao = '', de = '', ate = '', cliente = '' } = {}) {
  exigir(sessao, 'auditoria.consultar', 'Sem permissão para consultar o registo de ações.');
  const onde = []; const args = [];
  if (utilizador) { onde.push('a.utilizador = ?'); args.push(utilizador); }
  if (acao) { onde.push('a.acao LIKE ?'); args.push(acao.replace(/[%_]/g, '') + '%'); }
  // F-F: filtro por cliente (ação sobre o cliente, ou com o cliente no detalhe, inclusive em listas de clientes).
  if (/^[A-Za-z0-9_-]{1,64}$/.test(cliente)) {
    onde.push("(a.entidade_id = ? OR (CASE WHEN json_valid(a.detalhe) THEN json_extract(a.detalhe, '$.cliente') END) = ? OR EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(a.detalhe) AND json_type(a.detalhe, '$.clientes') = 'array' THEN json_extract(a.detalhe, '$.clientes') ELSE '[]' END) WHERE value = ?))"); args.push(cliente, cliente, cliente); // correspondência exata (sem LIKE: _ e % não são curingas)
  } else if (cliente) onde.push('0 = 1'); // identificador inválido: nunca amplia, devolve vazio
  const dia = (s, fim) => /^\d{4}-\d{2}-\d{2}$/.test(s) ? Date.parse(s + (fim ? 'T23:59:59.999Z' : 'T00:00:00Z')) : null;
  if (dia(de)) { onde.push('a.em >= ?'); args.push(dia(de)); }
  if (dia(ate, true)) { onde.push('a.em <= ?'); args.push(dia(ate, true)); }
  const { results } = await db.prepare(`SELECT a.id, a.em, a.utilizador, u.nome, pu.nome AS nome_portal, u.perfil, c.nome AS cargo_nome, a.acao, a.entidade, a.entidade_id, a.detalhe
    FROM auditoria a LEFT JOIN utilizadores u ON u.id = a.utilizador LEFT JOIN cargos c ON c.id = u.cargo LEFT JOIN portal_utilizadores pu ON pu.id = a.utilizador ${onde.length ? 'WHERE ' + onde.join(' AND ') : ''} ORDER BY a.id DESC LIMIT 500`).bind(...args).all();
  const cl = new Map((await db.prepare('SELECT id,nome FROM clientes').all()).results.map((c) => [c.id, c.nome]));
  const contas = new Map((await db.prepare('SELECT id,nome,email FROM utilizadores').all()).results.map((u) => [u.id, u]));
  return { eventos: results.map((r) => {
    let d = {}; try { d = JSON.parse(r.detalhe || '{}') || {}; } catch { /* detalhe ilegível: ignora */ }
    // Defesa extra: nunca devolver campos que pareçam segredos, mesmo que alguém os audite por engano.
    for (const k of Object.keys(d)) if (CHAVES_SENSIVEIS.test(k)) delete d[k];
    // Ações sobre uma conta mostram quem é (nome e email), não só o identificador.
    if (r.entidade === 'utilizador' && contas.has(r.entidade_id) && !d.email) d.conta = contas.get(r.entidade_id).nome + ' (' + contas.get(r.entidade_id).email + ')';
    const clienteId = r.entidade === 'cliente' ? r.entidade_id : d.cliente;
    // Listas de clientes viram nomes (sem expor identificadores internos); o primeiro serve de «cliente» da linha.
    let nomes = [];
    if (Array.isArray(d.clientes)) { nomes = d.clientes.map((i) => cl.get(i)).filter(Boolean); d.clientes = nomes.length ? nomes : undefined; }
    return { id: r.id, em: r.em, utilizador: r.nome || r.nome_portal || r.utilizador || '', origem: !r.nome && (r.nome_portal || /^pu_/.test(r.utilizador || '')) ? 'portal' : '', perfil: r.perfil || '', cargoNome: r.cargo_nome || '', acao: r.acao, entidade: r.entidade || '', entidadeId: r.entidade_id || '', cliente: cl.get(clienteId) || (nomes.length ? (nomes.length > 2 ? nomes.slice(0, 2).join(', ') + ' e +' + (nomes.length - 2) : nomes.join(', ')) : ''), detalhe: d };
  }) };
}

// INT-03: retenção do registo de ações. Só apaga se a base tiver decidido o prazo (env.AUDITORIA_RETENCAO_DIAS, inteiro >= 90);
// sem a variável não faz nada. Os prazos legais ainda aguardam validação jurídica (docs/auditoria-final/12-PRIVACIDADE.md).
export async function purgar(db, env, agora = Date.now()) {
  const dias = Number(env?.AUDITORIA_RETENCAO_DIAS);
  if (!Number.isInteger(dias) || dias < 90) return { apagadas: 0, ativa: false };
  const r = await db.prepare('DELETE FROM auditoria WHERE em < ?').bind(agora - dias * 86400000).run();
  return { apagadas: r.meta?.changes ?? 0, ativa: true };
}
