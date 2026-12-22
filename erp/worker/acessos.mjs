import { Falha } from './util.mjs';
import { auditar } from './auth.mjs';
import { podeLer } from './clientes.mjs';
import { exigir } from './permissoes.mjs';

export const TIPOS = ['nomeacao_cc', 'representacao_ss', 'autorizacao_at', 'subutilizador_at', 'utilizador_proprio', 'segredo_externo', 'sem_acesso'];
const ESTADOS = ['ativo', 'a migrar para delegação', 'revogado'];
// X-uuid é o formato do ecrã; a_ + 12 hex vem das importações antigas da folha (têm de continuar editáveis).
const ID = /^(?:X-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}|a_[a-f0-9]{12})$/i;
const dataOk = (s) => /^20\d{2}-\d{2}-\d{2}$/.test(s) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
// Endereços oficiais de entrada (confirmados em 14/12/2026). Cada acesso pode ter um link próprio.
export const LINKS = {
  'Portal das Finanças': 'https://www.portaldasfinancas.gov.pt',
  'Segurança Social Direta': 'https://www.seg-social.pt',
  'Via CTT': 'https://www.viactt.pt',
  'Certidão Permanente': 'https://www.gov.pt/servicos/consultar-a-certidao-permanente-de-registo-comercial',
  'RCBE': 'https://rcbe.justica.gov.pt',
  'IAPMEI': 'https://www.iapmei.pt',
  'Coverflex': 'https://www.coverflex.pt',
  'Relatório Único': 'https://www.relatoriounico.pt',
};
const paraFront = (a) => ({ id: a.id, client: a.cliente, platform: a.plataforma, type: a.tipo, holder: a.titular, valid: a.validade, state: a.estado, ref: a.referencia, versao: a.ver, segredo: !!a.segredo,
  url: a.link || LINKS[a.plataforma] || '', urlPadrao: !a.link });
// Endereço que pode ser aberto: https, sem espaços e sem utilizador ou senha embutidos. Inválido devolve vazio.
const enderecoOk = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && !!x.hostname && !x.username && !x.password && !/\s/.test(u); } catch { return false; } };
export const urlSegura = (a) => { const u = a.link || LINKS[a.plataforma] || ''; return enderecoOk(u) ? u : ''; };
// Só https e sem espaços: o link abre noutro separador, nunca executa código.
function linkValido(v, plataforma) {
  const u = typeof v === 'string' ? v.trim() : '';
  if (!u || u === LINKS[plataforma]) return '';
  if (!enderecoOk(u) || u.length > 300) throw new Falha(422, 'Indique um link https válido (até 300 caracteres).');
  return u;
}

async function cliente(db, sessao, id) {
  const c = typeof id === 'string' ? await db.prepare('SELECT id,cc,tc FROM clientes WHERE id = ?').bind(id).first() : null;
  if (!c || !podeLer(sessao, c)) throw new Falha(404, 'Cliente indisponível.');
  return c;
}

export async function listar(db, sessao) {
  const { results: cl } = await db.prepare('SELECT id,cc,tc FROM clientes').all();
  const vis = new Set(cl.filter((c) => podeLer(sessao, c)).map((c) => c.id));
  const { results } = await db.prepare('SELECT a.*, EXISTS(SELECT 1 FROM segredos s WHERE s.acesso = a.id) AS segredo FROM acessos a ORDER BY cliente, plataforma').all();
  return results.filter((a) => vis.has(a.cliente)).map(paraFront);
}

export async function gravar(db, sessao, p) {
  if (!p || typeof p.id !== 'string' || !ID.test(p.id)) throw new Falha(400, 'Identificador inválido.');
  const existe = await db.prepare('SELECT 1 AS x FROM acessos WHERE id = ?').bind(p.id).first();
  exigir(sessao, existe ? 'acessos.editar' : 'acessos.criar', 'Sem permissão para gerir acessos.');
  const c = await cliente(db, sessao, p.client);
  const plataforma = typeof p.platform === 'string' ? p.platform.trim() : '';
  const ref = typeof p.ref === 'string' ? p.ref.trim() : '';
  if (!plataforma || plataforma.length > 80 || !TIPOS.includes(p.type) || !ESTADOS.includes(p.state)) throw new Falha(422, 'Indique plataforma, tipo e estado válidos.');
  if (ref.length > 120 || /\s{0}(senha|password|palavra-?passe)\s*[:=]/i.test(ref)) throw new Falha(422, 'A referência deve apontar para o gestor externo e nunca conter a senha.');
  if (p.valid && !dataOk(p.valid)) throw new Falha(422, 'Indique uma data de validade válida.');
  const linkNovo = p.url === undefined ? null : linkValido(p.url, plataforma);
  const t = await db.prepare('SELECT id FROM utilizadores WHERE id = ? AND ativo = 1').bind(typeof p.holder === 'string' ? p.holder : '').first();
  if (!t) throw new Falha(422, 'Titular inválido.');
  const agora = Date.now(); const atual = await db.prepare('SELECT * FROM acessos WHERE id = ?').bind(p.id).first();
  // Sem url no pedido mantém o link guardado (clientes antigos não o apagam por omissão).
  const link = linkNovo ?? (atual?.link || '');
  if (!atual) {
    const dup = await db.prepare('SELECT id FROM acessos WHERE cliente = ? AND plataforma = ?').bind(c.id, plataforma).first();
    if (dup) throw new Falha(409, 'Este cliente já tem um acesso a esta plataforma.');
    await db.prepare('INSERT INTO acessos (id,cliente,plataforma,tipo,titular,validade,estado,referencia,link,criado_em,atualizado_em) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .bind(p.id, c.id, plataforma, p.type, t.id, p.valid || null, p.state, ref, link, agora, agora).run();
    await auditar(db, sessao.id, 'acesso.criado', 'acesso', p.id, { cliente: c.id, plataforma });
  } else {
    if (atual.cliente !== c.id) throw new Falha(409, 'Identificador já usado por outro cliente.');
    if (!Number.isSafeInteger(p.versao)) throw new Falha(409, 'O acesso foi alterado. Atualize a página.');
    const r = await db.prepare('UPDATE acessos SET plataforma=?,tipo=?,titular=?,validade=?,estado=?,referencia=?,link=?,ver=ver+1,atualizado_em=? WHERE id=? AND ver=?')
      .bind(plataforma, p.type, t.id, p.valid || null, p.state, ref, link, agora, p.id, p.versao).run();
    if ((r.meta?.changes ?? 0) !== 1) throw new Falha(409, 'O acesso foi alterado. Atualize a página.');
    await auditar(db, sessao.id, 'acesso.alterado', 'acesso', p.id, { cliente: c.id, plataforma });
  }
  return paraFront(await db.prepare('SELECT * FROM acessos WHERE id = ?').bind(p.id).first());
}

// Pedido de revelação: fica registado com justificação. A senha vive no gestor externo.
export async function pedir(db, sessao, p) {
  exigir(sessao, 'cofre.revelar', 'Sem permissão para pedir acessos.');
  const a = typeof p?.id === 'string' ? await db.prepare('SELECT * FROM acessos WHERE id = ?').bind(p.id).first() : null;
  if (!a) throw new Falha(404, 'Acesso indisponível.');
  await cliente(db, sessao, a.cliente);
  if (!['segredo_externo', 'subutilizador_at'].includes(a.tipo)) throw new Falha(422, 'Este acesso não é pedido por revelação.');
  const just = typeof p.justificacao === 'string' ? p.justificacao.trim() : '';
  if (just.length < 10 || just.length > 300) throw new Falha(422, 'Indique uma justificação entre 10 e 300 caracteres.');
  await auditar(db, sessao.id, 'acesso.pedido', 'acesso', a.id, { cliente: a.cliente, plataforma: a.plataforma, justificacao: just });
  return { ok: true };
}
