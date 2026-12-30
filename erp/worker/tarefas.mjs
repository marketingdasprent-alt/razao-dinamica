import { Falha } from './util.mjs';
import { auditar, registoAuditoria } from './auth.mjs';
import { podeLer } from './clientes.mjs';
import { tem, exigir, carregarAcesso } from './permissoes.mjs';

const PRIORIDADES = ['Baixa', 'Normal', 'Alta'];
export const ESTADOS = ['A fazer', 'Em curso', 'Concluída'];
const ID = /^A-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const CONFLITO = 'A tarefa foi alterada. Atualize a página e tente novamente.';

// Forma esperada pelo front-end. "obr" decompõe a obrigação ligada (ano, mês 0-11, cliente, regra) para abrir o detalhe.
const empresas = t => [t.cliente, ...JSON.parse(t.empresas_extra || '[]')];
const todasVisiveis = (t, vis) => empresas(t).every(id => vis.has(id));
const paraFront = (r, segundos = 0) => ({ id: r.id, client: r.cliente, clients: empresas(r), title: r.titulo, owner: r.responsavel, due: r.prazo, priority: r.prioridade, col: r.estado, author: r.autor, versao: r.ver, criadaEm: r.criado_em, atualizadaEm: r.atualizado_em,
  obrigacao: r.obrigacao || null, obr: r.obrigacao && r.def ? { y: r.ano, m: r.mes, c: r.cliente, o: r.def } : null, seconds: segundos, persisted: true });

async function clientesVisiveis(db, sessao) {
  const { results } = await db.prepare('SELECT id,cc,tc FROM clientes').all();
  return new Map(results.filter((c) => podeLer(sessao, c)).map((c) => [c.id, c]));
}

const COM_OBRIGACAO = 'SELECT t.*, o.ano, o.mes, o.def FROM tarefas t LEFT JOIN obrigacoes o ON o.id = t.obrigacao';
const ler = (db, id) => db.prepare(COM_OBRIGACAO + ' WHERE t.id = ?').bind(id).first();
const segundosDe = async (db, id) => (await db.prepare('SELECT COALESCE(SUM(segundos),0) AS s FROM horas WHERE tarefa = ?').bind(id).first()).s;

export async function listar(db, sessao) {
  const vis = await clientesVisiveis(db, sessao);
  const { results } = await db.prepare(COM_OBRIGACAO + ' ORDER BY t.prazo, t.titulo, t.id').all();
  // Tempo acumulado numa só consulta, para a lista não pedir totais tarefa a tarefa.
  const { results: tot } = await db.prepare('SELECT tarefa, SUM(segundos) AS s FROM horas WHERE tarefa IS NOT NULL GROUP BY tarefa').all();
  const seg = new Map(tot.map((x) => [x.tarefa, x.s]));
  return results.filter((t) => todasVisiveis(t, vis)).map((t) => paraFront(t, seg.get(t.id) || 0));
}

// Tarefa visível ao perfil (para horas e cronómetro). 404 em vez de 403 para não revelar que existe.
export async function visivel(db, sessao, id) {
  const t = typeof id === 'string' ? await db.prepare('SELECT t.*, c.cc, c.tc FROM tarefas t JOIN clientes c ON c.id = t.cliente WHERE t.id = ?').bind(id).first() : null;
  if (!t || !podeLer(sessao, t) || (empresas(t).length > 1 && !todasVisiveis(t, await clientesVisiveis(db, sessao)))) throw new Falha(404, 'Tarefa indisponível.');
  return t;
}

const prazoOk = (s) => typeof s === 'string' && /^20\d{2}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

// Responsável: conta ativa que vê o cliente e pode trabalhar tarefas (cargo lido no momento).
async function responsavelOk(db, c, uid) {
  const resp = await db.prepare('SELECT id,cargo FROM utilizadores WHERE id = ? AND ativo = 1').bind(uid ?? '').first();
  if (!resp) return false;
  const a = { id: resp.id, ...(await carregarAcesso(db, resp)) };
  return tem(a, 'tarefas.editar') && [c].flat().every(cliente => podeLer(a, cliente));
}
// Obrigação opcional: tem de existir e ser do mesmo cliente da tarefa.
async function obrigacaoOk(db, cliente, id) {
  if (id == null || id === '') return null;
  const o = typeof id === 'string' ? await db.prepare('SELECT id FROM obrigacoes WHERE id = ? AND cliente = ?').bind(id, cliente).first() : null;
  if (!o) throw new Falha(400, 'A obrigação indicada não pertence a este cliente.');
  return o.id;
}
const evento = (db, sessao, tarefa, verLida, verNova, tipo, antes, depois, agora) =>
  // A subconsulta devolve NULL se a versão mudou entretanto: viola o NOT NULL e o lote inteiro é desfeito.
  db.prepare('INSERT INTO tarefas_eventos (tarefa,ver,em,utilizador,tipo,antes,depois) VALUES ((SELECT id FROM tarefas WHERE id = ? AND ver = ?),?,?,?,?,?,?)')
    .bind(tarefa, verLida, verNova, agora, sessao.id, tipo, JSON.stringify(antes), JSON.stringify(depois));
async function emLote(db, stmts) {
  try { await db.batch(stmts); } catch (e) {
    if (/NOT NULL/i.test(String(e.message))) throw new Falha(409, CONFLITO);
    throw e;
  }
}

export async function operar(db, sessao, p) {
  if (!p || !['criar', 'editar', 'estado', 'concluir', 'reabrir'].includes(p.acao)) throw new Falha(400, 'Ação inválida.');
  exigir(sessao, p.acao === 'criar' ? 'tarefas.criar' : 'tarefas.editar', 'Sem permissão para alterar tarefas.');
  const vis = await clientesVisiveis(db, sessao);
  const atual = typeof p.id === 'string' ? await db.prepare('SELECT * FROM tarefas WHERE id = ?').bind(p.id).first() : null;
  const agora = Date.now();
  if (p.acao === 'criar') {
    const titulo = typeof p.title === 'string' ? p.title.trim() : '';
    if (typeof p.id !== 'string' || !ID.test(p.id)) throw new Falha(400, 'Identificador inválido.');
    const c = vis.get(p.client);
    if (!c) throw new Falha(404, 'Cliente indisponível.');
    const ids = p.clients === undefined ? [p.client] : p.clients;
    if (!Array.isArray(ids) || ids[0] !== p.client || new Set(ids).size !== ids.length || ids.some(id => !vis.has(id)))
      throw new Falha(400, 'Escolha empresas distintas da sua carteira.');
    const extras = JSON.stringify(ids.slice(1).sort());
    if (!titulo || titulo.length > 120) throw new Falha(400, 'O título tem de ter entre 1 e 120 caracteres.');
    if (!PRIORIDADES.includes(p.priority) || !(await responsavelOk(db, ids.map(id => vis.get(id)), p.owner))) {
      throw new Falha(400, 'Indique um título, um responsável da carteira e uma prioridade válidos.');
    }
    if (!prazoOk(p.due)) throw new Falha(400, 'Indique um prazo válido.');
    const obrigacao = await obrigacaoOk(db, c.id, p.obrigacao);
    const repetir = async (existente) => {
      const igual = existente.empresas_extra === extras && existente.cliente === p.client && existente.titulo === titulo && existente.responsavel === p.owner && existente.prazo === p.due && existente.prioridade === p.priority && (existente.obrigacao || null) === obrigacao;
      if (existente.autor !== sessao.id || !igual) throw new Falha(409, 'Já existe uma tarefa com este identificador.');
      return paraFront(await ler(db, existente.id), await segundosDe(db, existente.id)); // repetição do mesmo pedido: idempotente
    };
    if (atual) return repetir(atual);
    const depois = { titulo, prazo: p.due, responsavel: p.owner, prioridade: p.priority, obrigacao, estado: 'A fazer' };
    try {
      await db.batch([
        db.prepare('INSERT INTO tarefas (id,cliente,obrigacao,titulo,responsavel,prazo,prioridade,estado,autor,criado_em,atualizado_em,empresas_extra) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
          .bind(p.id, p.client, obrigacao, titulo, p.owner, p.due, p.priority, 'A fazer', sessao.id, agora, agora, extras),
        evento(db, sessao, p.id, 1, 1, 'criada', {}, depois, agora),
        registoAuditoria(db, sessao.id, 'tarefa.criada', 'tarefa', p.id, { cliente: p.client, titulo, ...(obrigacao ? { obrigacao } : {}) }),
      ]);
    } catch (e) {
      // Outro pedido pode ter ganho entre a leitura e o lote. Não repetir escritas.
      if (!/UNIQUE constraint failed: tarefas[.]id/i.test(String(e.message))) throw e;
      const existente = await db.prepare('SELECT * FROM tarefas WHERE id = ?').bind(p.id).first();
      if (!existente) throw e;
      return repetir(existente);
    }
    return paraFront(await ler(db, p.id));
  }
  if (!atual || !todasVisiveis(atual, vis)) throw new Falha(404, 'Tarefa indisponível.');
  if (!tem(sessao, 'tarefas.editar_todas') && sessao.id !== atual.responsavel && sessao.id !== atual.autor) throw new Falha(403, 'Só o responsável ou o autor pode alterar esta tarefa.');

  if (p.acao === 'editar') {
    const c = vis.get(atual.cliente);
    const titulo = p.title === undefined ? atual.titulo : typeof p.title === 'string' ? p.title.trim() : '';
    const prazo = p.due === undefined ? atual.prazo : p.due;
    const responsavel = p.owner === undefined ? atual.responsavel : p.owner;
    const prioridade = p.priority === undefined ? atual.prioridade : p.priority;
    if (!titulo || titulo.length > 120) throw new Falha(400, 'O título tem de ter entre 1 e 120 caracteres.');
    if (!PRIORIDADES.includes(prioridade)) throw new Falha(400, 'Indique um título e uma prioridade válidos.');
    if (!prazoOk(prazo)) throw new Falha(400, 'Indique um prazo válido.');
    if (responsavel !== atual.responsavel && !(await responsavelOk(db, empresas(atual).map(id => vis.get(id)), responsavel))) throw new Falha(400, 'O responsável tem de pertencer à equipa da carteira do cliente.');
    const obrigacao = p.obrigacao === undefined ? (atual.obrigacao || null) : await obrigacaoOk(db, atual.cliente, p.obrigacao);
    const novo = { titulo, prazo, responsavel, prioridade, obrigacao };
    const antes = {}, depois = {};
    for (const k of Object.keys(novo)) if ((atual[k] ?? null) !== novo[k]) { antes[k] = atual[k] ?? null; depois[k] = novo[k]; }
    if (!Object.keys(depois).length) return paraFront(await ler(db, atual.id), await segundosDe(db, atual.id));
    if (!Number.isSafeInteger(p.versao) || p.versao !== atual.ver) throw new Falha(409, CONFLITO);
    await emLote(db, [
      evento(db, sessao, atual.id, atual.ver, atual.ver + 1, 'editada', antes, depois, agora),
      db.prepare('UPDATE tarefas SET titulo=?, prazo=?, responsavel=?, prioridade=?, obrigacao=?, ver = ver + 1, atualizado_em = ? WHERE id = ? AND ver = ?')
        .bind(titulo, prazo, responsavel, prioridade, obrigacao, agora, atual.id, atual.ver),
      registoAuditoria(db, sessao.id, 'tarefa.editada', 'tarefa', atual.id, { cliente: atual.cliente, campos: Object.keys(depois) }),
    ]);
    return paraFront(await ler(db, atual.id), await segundosDe(db, atual.id));
  }

  // concluir e reabrir mantêm-se por compatibilidade; equivalem a "estado".
  const estado = p.acao === 'concluir' ? 'Concluída' : p.acao === 'reabrir' ? 'A fazer' : p.para;
  if (!ESTADOS.includes(estado)) throw new Falha(400, 'Estado inválido.');
  if (atual.estado === estado) return paraFront(await ler(db, atual.id), await segundosDe(db, atual.id));
  if (!Number.isSafeInteger(p.versao) || p.versao !== atual.ver) throw new Falha(409, CONFLITO);
  const acao = estado === 'Concluída' ? 'tarefa.concluida' : atual.estado === 'Concluída' ? 'tarefa.reaberta' : 'tarefa.estado';
  await emLote(db, [
    evento(db, sessao, atual.id, atual.ver, atual.ver + 1, 'estado', { estado: atual.estado }, { estado }, agora),
    db.prepare('UPDATE tarefas SET estado = ?, ver = ver + 1, atualizado_em = ? WHERE id = ? AND ver = ?').bind(estado, agora, atual.id, atual.ver),
    registoAuditoria(db, sessao.id, acao, 'tarefa', atual.id, { cliente: atual.cliente, de: atual.estado, para: estado }),
  ]);
  return paraFront(await ler(db, atual.id), await segundosDe(db, atual.id));
}

// Histórico de uma tarefa visível, do mais antigo para o mais recente.
export async function eventos(db, sessao, id) {
  const t = await visivel(db, sessao, id);
  const { results } = await db.prepare('SELECT e.*, u.nome FROM tarefas_eventos e JOIN utilizadores u ON u.id = e.utilizador WHERE e.tarefa = ? ORDER BY e.id').bind(t.id).all();
  return results.map((e) => ({ tipo: e.tipo, ver: e.ver, at: new Date(e.em).toISOString(), actor: e.nome, antes: JSON.parse(e.antes), depois: JSON.parse(e.depois) }));
}
