// Comunicação com o cliente (D05): registo de contactos e solicitações na ficha. Sem chat nem envio de email.
import { Falha, aleatorio } from './util.mjs';
import { registoAuditoria, registoAuditoriaSeAlterou, lote } from './auth.mjs';
import { podeLer } from './clientes.mjs';
import { carteira } from './documentos.mjs';
import { paginar } from './paginas.mjs';
import { exigir } from './permissoes.mjs';

export const CANAIS = ['telefone', 'email', 'presencial', 'portal', 'outro'];
export const TIPOS = ['contacto', 'solicitacao', 'nota', 'conversa'];
export const ESTADOS = ['aberto', 'em curso', 'resolvido'];

export const paraFront = (c) => ({
  categoria: c.categoria, id: c.id, cliente: c.cliente, canal: c.canal, tipo: c.tipo, assunto: c.assunto, nota: c.nota, estado: c.estado,
  pedido: c.pedido, autor: c.autor, em: c.em, versao: c.ver, atualizadoEm: c.atualizado_em,
});

const CONTACTOS = { tabela: 'contactos', abertos: "estado = 'aberto'", pesquisa: ['assunto', 'nota'], ordem: [{ e: 'em', dir: 'DESC' }, { e: 'id', dir: 'ASC' }] };
export async function listarPagina(db, sessao, opcoes = {}) {
  // Carteira filtrada na própria consulta (ver paginas.mjs).
  const { linhas, mais, proximo, total, abertos } = await paginar(db, sessao, CONTACTOS, opcoes);
  return { itens: linhas.map(paraFront), mais, proximo, total, abertos };
}
export const listar = async (db, sessao) => (await listarPagina(db, sessao)).itens;

const texto = (v, max, msg, obrigatorio) => {
  const t = typeof v === 'string' ? v.trim() : v == null ? '' : null;
  if (t === null || t.length > max || (obrigatorio && !t)) throw new Falha(422, msg);
  return t;
};

export async function operar(db, sessao, b) {
  if (!b || !['criar', 'estado'].includes(b.acao)) throw new Falha(400, 'Ação inválida.');
  exigir(sessao, b.acao === 'criar' ? 'comunicacao.criar' : 'comunicacao.editar', 'O seu cargo só consulta a comunicação.');
  const agora = Date.now();
  if (b.acao === 'criar') {
    const c = typeof b.cliente === 'string' ? await db.prepare('SELECT id, cc, tc FROM clientes WHERE id = ?').bind(b.cliente).first() : null;
    if (!c || !podeLer(sessao, c)) throw new Falha(404, 'Cliente indisponível.');
    if (b.tipo === 'nota') b = {...b, canal:'outro'};
    if (!CANAIS.includes(b.canal)) throw new Falha(422, 'Escolha um canal válido.');
    if (!TIPOS.includes(b.tipo)) throw new Falha(422, 'Escolha Nota, Conversa ou Solicitação.');
    const assunto = texto(b.assunto, 160, 'Indique o assunto (até 160 caracteres).', true);
    const nota = texto(b.nota, 4000, 'A nota tem no máximo 4000 caracteres.');
    let pedido = null;
    if (b.pedido) {
      const p = await db.prepare('SELECT id, cliente FROM pedidos WHERE id = ?').bind(String(b.pedido)).first();
      if (!p || p.cliente !== c.id) throw new Falha(422, 'O pedido não pertence a este cliente.');
      pedido = p.id;
    }
    // Sem estado indicado: contacto nasce resolvido, solicitação nasce em aberto.
    if (b.estado !== undefined && !ESTADOS.includes(b.estado)) throw new Falha(422, 'Estado inválido.');
    const estado = b.estado || (b.tipo === 'solicitacao' ? 'aberto' : 'resolvido');
    const categoria = ['nota','conversa'].includes(b.tipo) ? b.tipo : 'legado';
    const tipo = categoria === 'legado' ? b.tipo : 'contacto';
    const id = 'k_' + aleatorio(8);
    await db.batch([
      db.prepare('INSERT INTO contactos (id,cliente,canal,tipo,assunto,nota,estado,pedido,autor,em,ver,atualizado_em,categoria) VALUES (?,?,?,?,?,?,?,?,?,?,1,?,?)')
        .bind(id, c.id, b.canal, tipo, assunto, nota, estado, pedido, sessao.id, agora, agora, categoria),
      registoAuditoria(db, sessao.id, 'contacto.criado', 'contacto', id, { cliente: c.id, canal: b.canal, tipo: b.tipo }),
    ]);
    return paraFront(await db.prepare('SELECT * FROM contactos WHERE id = ?').bind(id).first());
  }
  const k = typeof b.id === 'string' ? await db.prepare('SELECT k.*, c.cc, c.tc FROM contactos k JOIN clientes c ON c.id = k.cliente WHERE k.id = ?').bind(b.id).first() : null;
  if (!k || !podeLer(sessao, k)) throw new Falha(404, 'Registo indisponível.');
  if (!ESTADOS.includes(b.estado) || b.estado === k.estado) throw new Falha(422, 'Escolha um estado diferente do atual.');
  if (b.versao !== k.ver) throw new Falha(409, 'O registo foi alterado. Atualize e tente novamente.');
  await lote(db, [
    db.prepare('UPDATE contactos SET estado = ?, ver = ver + 1, atualizado_em = ? WHERE id = ? AND ver = ?').bind(b.estado, agora, k.id, k.ver),
    registoAuditoriaSeAlterou(db, sessao.id, 'contacto.estado', 'contacto', k.id, { cliente: k.cliente, de: k.estado, para: b.estado }),
  ], () => new Falha(409, 'O registo foi alterado. Atualize e tente novamente.'));
  return paraFront(await db.prepare('SELECT * FROM contactos WHERE id = ?').bind(k.id).first());
}
