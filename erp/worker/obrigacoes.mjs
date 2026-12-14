import { Falha } from './util.mjs';
import { auditar } from './auth.mjs';
import { podeLer } from './clientes.mjs';

// Definições legais (prazos em relação ao mês de referência M). Fonte: FISCAL_OBLIGATIONS_RESEARCH.md. [Por validar pelo gabinete]
const IVA = (c, m) => c.regime === 'mensal' || (c.regime === 'trimestral' && (m + 1) % 3 === 0);
export const OBRIGACOES = [
  { id: 'efat', due: [1, 5], aplica: (c) => c.regime !== 'nenhum' },
  { id: 'ivad', due: [2, 20], aplica: IVA },
  { id: 'ivap', due: [2, 25], aplica: IVA },
  { id: 'recap', due: [1, 20], aplica: (c) => !!c.intracom },
  { id: 'dmr', due: [1, 10], aplica: (c) => c.trabalhadores > 0 },
  { id: 'ret', due: [1, 20], aplica: (c) => c.trabalhadores > 0 },
  { id: 'ssdr', due: [1, 10], aplica: (c) => c.trabalhadores > 0 },
  { id: 'ssp', due: [1, 20], aplica: (c) => c.trabalhadores > 0 },
  { id: 'dmis', due: [1, 20], aplica: (c) => !!c.selo },
  { id: 'm30', due: [2, 0], aplica: (c) => !!c.nao_res },
  { id: 'fecho', due: [1, 15], aplica: (c) => c.contab === 'Organizada' },
];
const TRANSICOES = { pe: ['ad', 'ex', 'bl', 'na'], ad: ['pe', 'ex', 'bl', 'na'], ex: ['ad', 'rv', 'bl'], rv: ['ex', 'ps', 'bl'], ps: ['ex', 'su', 'bl'], su: ['ex', 'ok'], ok: ['ex'], bl: ['prev'], na: ['pe'] };
const exigeMotivo = (de, para) => para === 'bl' || para === 'na' || de === 'na' || (para === 'ex' && ['rv', 'ps', 'su', 'ok'].includes(de));
const destinos = (st, prev) => (TRANSICOES[st] || []).map((d) => d === 'prev' ? prev : d).filter(Boolean);
const ESCRITA = ['SG', 'CC', 'TC'];

const iso = (d) => d.toISOString().slice(0, 10);
export function prazo(ob, y, m) {
  const [mais, dia] = ob.due;
  return iso(dia === 0 ? new Date(Date.UTC(y, m + mais + 1, 0)) : new Date(Date.UTC(y, m + mais, dia)));
}
const menosDias = (s, n) => iso(new Date(Date.parse(s + 'T00:00:00Z') - n * 86400000));
const idObr = (y, m, c, o) => `${y}-${m}-${c}-${o}`;
const periodoOk = (y, m) => Number.isInteger(y) && y >= 2000 && y <= 2099 && Number.isInteger(m) && m >= 0 && m <= 11;

// Cria o que falta no período; idempotente. Clientes suspensos não geram obrigações.
export async function gerarPeriodo(db, y, m) {
  if (!periodoOk(y, m)) throw new Falha(400, 'Indique um período válido.');
  const { results: clientes } = await db.prepare("SELECT * FROM clientes WHERE estado <> 'Suspenso'").all();
  const { results: existentes } = await db.prepare('SELECT id FROM obrigacoes WHERE ano = ? AND mes = ?').bind(y, m).all();
  const tem = new Set(existentes.map((r) => r.id));
  const novas = [];
  for (const c of clientes) for (const ob of OBRIGACOES) {
    const id = idObr(y, m, c.id, ob.id);
    if (tem.has(id) || !ob.aplica(c, m)) continue;
    const p = prazo(ob, y, m);
    novas.push(db.prepare('INSERT OR IGNORE INTO obrigacoes (id,cliente,def,ano,mes,estado,prazo,interno,responsavel) VALUES (?,?,?,?,?,?,?,?,?)')
      .bind(id, c.id, ob.id, y, m, 'pe', p, menosDias(p, 3), ob.id === 'fecho' ? c.cc : c.tc));
  }
  for (let i = 0; i < novas.length; i += 90) await db.batch(novas.slice(i, i + 90));
  return novas.length;
}

const evento = (e) => ({ y: e.ano, m: e.mes, c: e.cliente, o: e.def, from: e.de, st: e.para, prev: e.prev, evid: e.evid, motivo: e.motivo, comentario: e.comentario,
  tipo: e.tipo, role: e.perfil, evidAnterior: e.evid_anterior, prevAnterior: e.prev_anterior, actor: e.nome, at: new Date(e.em).toISOString(), ver: e.ver });

export async function periodo(db, sessao, y, m) {
  await gerarPeriodo(db, y, m);
  const { results: cl } = await db.prepare('SELECT id,cc,tc FROM clientes').all();
  const visiveis = new Set(cl.filter((c) => podeLer(sessao.perfil, sessao.id, c)).map((c) => c.id));
  const { results } = await db.prepare('SELECT * FROM obrigacoes WHERE ano = ? AND mes = ?').bind(y, m).all();
  const linhas = new Map();
  for (const o of results) {
    if (!visiveis.has(o.cliente)) continue;
    if (!linhas.has(o.cliente)) linhas.set(o.cliente, { c: o.cliente, celulas: {} });
    linhas.get(o.cliente).celulas[o.def] = { st: o.estado, prev: o.prev, due: o.prazo, internal: o.interno, owner: o.responsavel, evid: o.evid, note: o.nota, ver: o.ver };
  }
  const { results: ev } = await db.prepare(`SELECT e.*, o.ano, o.mes, o.cliente, o.def, u.nome FROM obrigacoes_eventos e JOIN obrigacoes o ON o.id = e.obrigacao
    JOIN utilizadores u ON u.id = e.utilizador WHERE o.ano = ? AND o.mes = ? ORDER BY e.id`).bind(y, m).all();
  return { y, m, linhas: [...linhas.values()], eventos: ev.filter((e) => visiveis.has(e.cliente)).map(evento) };
}

const texto = (v, max) => { if (v == null) return ''; if (typeof v !== 'string' || v.length > max) throw new Falha(400, 'Verifique o comprimento dos campos.'); return v.trim(); };

export async function alterar(db, sessao, pedidos) {
  if (!ESCRITA.includes(sessao.perfil)) throw new Falha(403, 'O perfil tem acesso só de leitura.');
  if (!Array.isArray(pedidos) || !pedidos.length || pedidos.length > 100) throw new Falha(400, 'Indique as obrigações a alterar.');
  const agora = Date.now(); const stmts = []; const saida = [];
  for (const p of pedidos) if (!p || typeof p !== 'object' || !periodoOk(p.y, p.m)) throw new Falha(400, 'Pedido inválido.');
  for (const k of new Set(pedidos.map((p) => p.y * 12 + p.m))) await gerarPeriodo(db, Math.floor(k / 12), k % 12);
  for (const p of pedidos) {
    const o = await db.prepare('SELECT o.*, c.cc, c.tc FROM obrigacoes o JOIN clientes c ON c.id = o.cliente WHERE o.id = ?').bind(idObr(p.y, p.m, p.c, p.o)).first();
    if (!o) throw new Falha(404, 'Obrigação indisponível.');
    const st = p.st;
    if (!podeLer(sessao.perfil, sessao.id, o) || (sessao.perfil === 'TC' && ['su', 'ok', 'na'].includes(st))) throw new Falha(403, 'Sem permissão para esta obrigação ou operação.');
    if (p.ver !== o.ver) throw new Falha(409, 'A obrigação foi alterada. Reveja o estado e tente novamente.');
    const comentario = texto(p.comentario, 500), motivo = texto(p.motivo, 500), undo = p.anular === true;
    let anterior = null;
    if (undo) {
      anterior = await db.prepare('SELECT * FROM obrigacoes_eventos WHERE obrigacao = ? ORDER BY id DESC LIMIT 1').bind(o.id).first();
      if (!anterior || anterior.tipo !== 'estado' || anterior.utilizador !== sessao.id || anterior.de !== st) throw new Falha(409, 'Já não é possível anular esta alteração.');
    }
    const evid = undo ? anterior.evid_anterior : texto(p.evid, 200) || o.evid || '';
    const tipo = undo ? 'anulacao' : comentario ? 'comentario' : 'estado';
    if (!undo && (tipo === 'comentario' ? st !== o.estado : !destinos(o.estado, o.prev).includes(st))) throw new Falha(422, 'Esta alteração não é permitida no estado atual.');
    if (tipo === 'estado' && exigeMotivo(o.estado, st) && !motivo) throw new Falha(422, 'Indique o motivo da transição.');
    if (tipo === 'estado' && st === 'su' && !evid) throw new Falha(422, 'Indique a referência do comprovativo.');
    const prev = undo ? anterior.prev_anterior : st === 'bl' ? (o.estado === 'bl' ? o.prev : o.estado) : null;
    const ver = o.ver + 1;
    // O evento só entra se a versão ainda for a lida: a subconsulta devolve NULL e viola o NOT NULL, o que desfaz o lote todo.
    stmts.push(db.prepare(`INSERT INTO obrigacoes_eventos (obrigacao,ver,em,utilizador,perfil,tipo,de,para,prev,evid,motivo,comentario,evid_anterior,prev_anterior)
      VALUES ((SELECT id FROM obrigacoes WHERE id = ? AND ver = ?),?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(o.id, o.ver, ver, agora, sessao.id, sessao.perfil, tipo, o.estado, st, prev, evid, motivo, comentario, o.evid || '', o.prev));
    stmts.push(db.prepare('UPDATE obrigacoes SET estado = ?, prev = ?, evid = ?, ver = ver + 1 WHERE id = ? AND ver = ?').bind(st, prev, evid, o.id, o.ver));
    saida.push({ y: p.y, m: p.m, c: p.c, o: p.o, from: o.estado, st, prev, evid, motivo, comentario, tipo, role: sessao.perfil, evidAnterior: o.evid || '', prevAnterior: o.prev,
      actor: sessao.nome, at: new Date(agora).toISOString(), ver });
  }
  try { await db.batch(stmts); } catch (e) {
    if (/NOT NULL/i.test(String(e.message))) throw new Falha(409, 'A obrigação foi alterada. Reveja o estado e tente novamente.');
    throw e;
  }
  await auditar(db, sessao.id, 'obrigacoes.alteradas', 'obrigacao', null, { total: saida.length });
  return saida;
}
