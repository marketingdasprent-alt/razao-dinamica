import { Falha } from './util.mjs';
import { auditar } from './auth.mjs';
import { podeLer } from './clientes.mjs';

export const ATIVIDADES = ['Lançamentos', 'Reconciliação', 'Salários', 'IVA', 'Atendimento', 'Fecho', 'Formação', 'Outra'];
const ID = /^H-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const DIA = /^20\d{2}-\d{2}-\d{2}$/;
const REGISTA = ['SG', 'CC', 'TC', 'AF', 'AD'];
const VE_TUDO = ['SG', 'AD', 'AU', 'AF'];
const JANELA_DIAS = 62;

const diaValido = (s) => DIA.test(s) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
const paraFront = (h) => ({ id: h.id, user: h.utilizador, client: h.cliente, activity: h.atividade, date: h.dia, h: Math.round(h.segundos / 36) / 100, seconds: h.segundos, billable: !!h.faturavel, note: h.nota, origin: h.origem });

export async function listar(db, sessao, de, ate) {
  if (!diaValido(de) || !diaValido(ate) || de > ate || (Date.parse(ate) - Date.parse(de)) / 86400000 > 400) throw new Falha(400, 'Indique um intervalo de datas válido.');
  const { results } = await db.prepare('SELECT * FROM horas WHERE dia BETWEEN ? AND ? ORDER BY dia DESC, criado_em DESC').bind(de, ate).all();
  if (VE_TUDO.includes(sessao.perfil)) return results.map(paraFront);
  const { results: cl } = await db.prepare('SELECT id,cc,tc FROM clientes').all();
  // CC vê o seu tempo e o da sua carteira; TC só o próprio.
  const carteira = new Set(sessao.perfil === 'CC' ? cl.filter((c) => podeLer('CC', sessao.id, c)).map((c) => c.id) : []);
  return results.filter((h) => h.utilizador === sessao.id || (h.cliente && carteira.has(h.cliente))).map(paraFront);
}

export async function registar(db, sessao, p, hoje = new Date()) {
  if (!REGISTA.includes(sessao.perfil)) throw new Falha(403, 'O perfil não regista horas.');
  if (!p || typeof p.id !== 'string' || !ID.test(p.id)) throw new Falha(400, 'Identificador inválido.');
  if (!ATIVIDADES.includes(p.activity)) throw new Falha(422, 'Escolha uma atividade válida.');
  const segundos = Math.round(Number(p.seconds));
  if (!Number.isFinite(segundos) || segundos < 60 || segundos > 43200) throw new Falha(422, 'O tempo deve estar entre 1 minuto e 12 horas.');
  if (!diaValido(p.date)) throw new Falha(422, 'Indique uma data válida.');
  const hojeIso = hoje.toISOString().slice(0, 10);
  if (p.date > new Date(hoje.getTime() + 86400000).toISOString().slice(0, 10)) throw new Falha(422, 'Não é possível registar horas no futuro.');
  if ((Date.parse(hojeIso) - Date.parse(p.date)) / 86400000 > JANELA_DIAS) throw new Falha(422, 'Só é possível registar horas dos últimos ' + JANELA_DIAS + ' dias.');
  const nota = typeof p.note === 'string' ? p.note.trim() : '';
  if (nota.length > 300) throw new Falha(422, 'A nota é demasiado longa.');
  let cliente = null;
  if (p.client) {
    const c = await db.prepare('SELECT id,cc,tc FROM clientes WHERE id = ?').bind(String(p.client)).first();
    if (!c || !podeLer(sessao.perfil, sessao.id, c)) throw new Falha(404, 'Cliente indisponível.');
    cliente = c.id;
  }
  const faturavel = cliente && p.billable !== false ? 1 : 0;
  const atual = await db.prepare('SELECT * FROM horas WHERE id = ?').bind(p.id).first();
  if (atual) {
    const igual = atual.utilizador === sessao.id && atual.cliente === cliente && atual.atividade === p.activity && atual.dia === p.date && atual.segundos === segundos;
    if (!igual) throw new Falha(409, 'Já existe um registo com este identificador.');
    return paraFront(atual); // repetição do mesmo envio
  }
  const origem = p.origin === 'manual' ? 'manual' : 'cronometro';
  await db.prepare('INSERT INTO horas (id,utilizador,cliente,atividade,dia,segundos,faturavel,nota,origem,criado_em) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .bind(p.id, sessao.id, cliente, p.activity, p.date, segundos, faturavel, nota, origem, Date.now()).run();
  await auditar(db, sessao.id, 'horas.registadas', 'horas', p.id, { cliente, segundos, dia: p.date });
  return paraFront(await db.prepare('SELECT * FROM horas WHERE id = ?').bind(p.id).first());
}

export async function apagar(db, sessao, id) {
  const h = typeof id === 'string' ? await db.prepare('SELECT * FROM horas WHERE id = ?').bind(id).first() : null;
  if (!h) throw new Falha(404, 'Registo indisponível.');
  if (h.utilizador !== sessao.id && !['SG', 'AD', 'AF'].includes(sessao.perfil)) throw new Falha(403, 'Só pode apagar os seus registos.');
  await db.prepare('DELETE FROM horas WHERE id = ?').bind(id).run();
  await auditar(db, sessao.id, 'horas.apagadas', 'horas', id, { de: h.utilizador, segundos: h.segundos, dia: h.dia });
}
