import { Falha } from './util.mjs';
import { auditar } from './auth.mjs';
import { podeLer } from './clientes.mjs';

const PERFIS = ['SG', 'CC', 'TC', 'AF'];
const PRIORIDADES = ['Baixa', 'Normal', 'Alta'];
const ID = /^A-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

// Forma esperada pelo front-end.
const paraFront = (r) => ({ id: r.id, client: r.cliente, title: r.titulo, owner: r.responsavel, due: r.prazo, priority: r.prioridade, col: r.estado, author: r.autor, versao: r.ver, persisted: true });

async function clientesVisiveis(db, sessao) {
  const { results } = await db.prepare('SELECT id,cc,tc FROM clientes').all();
  return new Map(results.filter((c) => podeLer(sessao.perfil, sessao.id, c)).map((c) => [c.id, c]));
}

export async function listar(db, sessao) {
  const vis = await clientesVisiveis(db, sessao);
  const { results } = await db.prepare('SELECT * FROM tarefas ORDER BY prazo, titulo, id').all();
  return results.filter((t) => vis.has(t.cliente)).map(paraFront);
}

const prazoOk = (s) => typeof s === 'string' && /^20\d{2}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

export async function operar(db, sessao, p) {
  if (!PERFIS.includes(sessao.perfil)) throw new Falha(403, 'Sem permissão para alterar tarefas.');
  if (!p || !['criar', 'concluir', 'reabrir'].includes(p.acao)) throw new Falha(400, 'Ação inválida.');
  const vis = await clientesVisiveis(db, sessao);
  const atual = typeof p.id === 'string' ? await db.prepare('SELECT * FROM tarefas WHERE id = ?').bind(p.id).first() : null;
  const agora = Date.now();
  if (p.acao === 'criar') {
    const titulo = typeof p.title === 'string' ? p.title.trim() : '';
    if (typeof p.id !== 'string' || !ID.test(p.id)) throw new Falha(400, 'Identificador inválido.');
    const c = vis.get(p.client);
    if (!c) throw new Falha(404, 'Cliente indisponível.');
    // Responsável: Sócio, Administrativo ou a equipa do cliente (utilizadores ativos).
    const resp = await db.prepare("SELECT id,perfil FROM utilizadores WHERE id = ? AND ativo = 1").bind(p.owner).first();
    if (!titulo || titulo.length > 120 || !PRIORIDADES.includes(p.priority) || !resp || !(['SG', 'AF'].includes(resp.perfil) || resp.id === c.cc || resp.id === c.tc)) {
      throw new Falha(400, 'Indique um título, um responsável da carteira e uma prioridade válidos.');
    }
    if (!prazoOk(p.due)) throw new Falha(400, 'Indique um prazo válido.');
    if (atual) {
      const igual = atual.cliente === p.client && atual.titulo === titulo && atual.responsavel === p.owner && atual.prazo === p.due && atual.prioridade === p.priority;
      if (atual.autor !== sessao.id || !igual) throw new Falha(409, 'Já existe uma tarefa com este identificador.');
      return paraFront(atual); // repetição do mesmo pedido: idempotente
    }
    await db.prepare('INSERT INTO tarefas (id,cliente,titulo,responsavel,prazo,prioridade,estado,autor,criado_em,atualizado_em) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .bind(p.id, p.client, titulo, p.owner, p.due, p.priority, 'A fazer', sessao.id, agora, agora).run();
    await auditar(db, sessao.id, 'tarefa.criada', 'tarefa', p.id);
    return paraFront(await db.prepare('SELECT * FROM tarefas WHERE id = ?').bind(p.id).first());
  }
  if (!atual || !vis.has(atual.cliente)) throw new Falha(404, 'Tarefa indisponível.');
  if (!['SG', 'AF'].includes(sessao.perfil) && sessao.id !== atual.responsavel && sessao.id !== atual.autor) throw new Falha(403, 'Só o responsável ou o autor pode alterar esta tarefa.');
  const estado = p.acao === 'concluir' ? 'Concluída' : 'A fazer';
  if (atual.estado === estado) return paraFront(atual);
  if (!Number.isSafeInteger(p.versao)) throw new Falha(409, 'A tarefa foi alterada. Atualize a página e tente novamente.');
  const r = await db.prepare('UPDATE tarefas SET estado = ?, ver = ver + 1, atualizado_em = ? WHERE id = ? AND ver = ?').bind(estado, agora, atual.id, p.versao).run();
  if ((r.meta?.changes ?? r.changes) !== 1) throw new Falha(409, 'A tarefa foi alterada. Atualize a página e tente novamente.');
  await auditar(db, sessao.id, p.acao === 'concluir' ? 'tarefa.concluida' : 'tarefa.reaberta', 'tarefa', atual.id);
  return paraFront(await db.prepare('SELECT * FROM tarefas WHERE id = ?').bind(atual.id).first());
}
