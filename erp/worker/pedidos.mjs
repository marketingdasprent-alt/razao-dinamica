// Pedidos de documentos ao cliente: criar, mudar estado (com versão), ligar documentos e receber ficheiros (equipa e portal).
import { Falha, aleatorio } from './util.mjs';
import { registoAuditoria, registoAuditoriaSeAlterou, lote } from './auth.mjs';
import { podeLer } from './clientes.mjs';
import { classificar } from './documentos-nome.mjs';
import { exigir } from './permissoes.mjs';
import { impedimentoDoPedido } from './obrigacoes.mjs';
import { paginar } from './paginas.mjs';
import { carteira, validarFicheiro, guardar, semArmazenamento, decodificarNome, paraFront as docFront } from './documentos.mjs';

export const ESTADOS = ['aberto', 'recebido', 'validado', 'cancelado'];
// Transições permitidas; voltar a 'aberto' exige motivo.
const TRANSICOES = { aberto: ['recebido', 'cancelado'], recebido: ['validado', 'aberto', 'cancelado'], validado: ['aberto'], cancelado: [] };
const ACEITA_DOCUMENTOS = ['aberto', 'recebido'];

const CONFLITO = () => new Falha(409, 'O pedido foi alterado. Atualize e tente novamente.');
const diaOk = (s) => typeof s === 'string' && /^20\d{2}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

export const paraFront = (p, docs = []) => ({
  id: p.id, cliente: p.cliente, obrigacao: p.obrigacao, titulo: p.titulo, descricao: p.descricao, prazo: p.prazo, estado: p.estado, semAnexo: p.sem_anexo === 1,
  criadoPor: p.criado_por, versao: p.ver, criadoEm: p.criado_em, atualizadoEm: p.atualizado_em,
  documentos: docs.map((d) => ({ documento: d.documento, origem: d.origem, em: d.em })),
});

async function documentosDe(db, ids) {
  const mapa = new Map(ids.map((id) => [id, []]));
  if (!ids.length) return mapa;
  const sql = 'SELECT pedido, documento, origem, em FROM pedido_documentos';
  const { results } = ids.length === 1 ? await db.prepare(sql + ' WHERE pedido = ? ORDER BY em').bind(ids[0]).all() : await db.prepare(sql + ' ORDER BY em').all();
  for (const d of results) mapa.get(d.pedido)?.push(d);
  return mapa;
}

const temDocumentos = async (db, id) => !!(await db.prepare('SELECT 1 FROM pedido_documentos WHERE pedido = ? LIMIT 1').bind(id).first());

async function umPedido(db, id) {
  const p = await db.prepare('SELECT * FROM pedidos WHERE id = ?').bind(id).first();
  return paraFront(p, (await documentosDe(db, [id])).get(id));
}

// Abertos e por validar primeiro (por prazo), depois o histórico: a primeira página nunca esconde pedidos em aberto.
const PEDIDOS = { tabela: 'pedidos', abertos: "estado IN ('aberto','recebido')", pesquisa: ['titulo', 'descricao'], ordem: [{ e: "CASE WHEN estado IN ('aberto','recebido') THEN 0 ELSE 1 END", dir: 'ASC' }, { e: 'prazo', dir: 'ASC' }, { e: 'criado_em', dir: 'ASC' }, { e: 'id', dir: 'ASC' }] };
export async function listarPagina(db, sessao, opcoes = {}) {
  // Carteira filtrada na própria consulta (ver paginas.mjs).
  const { linhas: vis, mais, proximo, total, abertos } = await paginar(db, sessao, PEDIDOS, opcoes);
  const docs = await documentosDe(db, vis.map((p) => p.id));
  return { itens: vis.map((p) => paraFront(p, docs.get(p.id))), mais, proximo, total, abertos };
}
export const listar = async (db, sessao) => (await listarPagina(db, sessao)).itens;

// Pedido visível e editável pela sessão (TC e CC só na carteira; AU só consulta).
async function pedidoEditavel(db, sessao, id) {
  exigir(sessao, 'pedidos.editar', 'O seu cargo só consulta pedidos de documentos.');
  const p = typeof id === 'string' ? await db.prepare('SELECT p.*, c.cc, c.tc FROM pedidos p JOIN clientes c ON c.id = p.cliente WHERE p.id = ?').bind(id).first() : null;
  if (!p || !podeLer(sessao, p)) throw new Falha(404, 'Pedido indisponível.');
  return p;
}

export async function operar(db, sessao, b) {
  if (!b || !['criar', 'estado', 'ligar', 'sem_anexo'].includes(b.acao)) throw new Falha(400, 'Ação inválida.');
  const agora = Date.now();
  if (b.acao === 'criar') {
    exigir(sessao, 'pedidos.criar', 'O seu cargo só consulta pedidos de documentos.');
    const c = typeof b.cliente === 'string' ? await db.prepare('SELECT id, cc, tc FROM clientes WHERE id = ?').bind(b.cliente).first() : null;
    if (!c || !podeLer(sessao, c)) throw new Falha(404, 'Cliente indisponível.');
    const titulo = typeof b.titulo === 'string' ? b.titulo.trim() : '';
    const descricao = typeof b.descricao === 'string' ? b.descricao.trim() : '';
    if (!titulo || titulo.length > 160) throw new Falha(422, 'Indique um título até 160 caracteres.');
    if (descricao.length > 2000) throw new Falha(422, 'A descrição tem no máximo 2000 caracteres.');
    if (!diaOk(b.prazo)) throw new Falha(422, 'Indique um prazo válido.');
    let obrigacao = null;
    if (b.obrigacao) {
      const o = await db.prepare('SELECT id, cliente FROM obrigacoes WHERE id = ?').bind(String(b.obrigacao)).first();
      if (!o || o.cliente !== c.id) throw new Falha(422, 'A obrigação não pertence a este cliente.');
      obrigacao = o.id;
    }
    const id = 'p_' + aleatorio(8);
    // Pedido, auditoria e (se houver obrigação) impedimento automático no mesmo lote.
    const junto = [
      db.prepare('INSERT INTO pedidos (id,cliente,obrigacao,titulo,descricao,prazo,estado,criado_por,ver,criado_em,atualizado_em) VALUES (?,?,?,?,?,?,?,?,1,?,?)')
        .bind(id, c.id, obrigacao, titulo, descricao, b.prazo, 'aberto', sessao.id, agora, agora),
      registoAuditoria(db, sessao.id, 'pedido.criado', 'pedido', id, { cliente: c.id, obrigacao }),
    ];
    if (!(await impedimentoDoPedido(db, sessao, { id, obrigacao, titulo, estado: 'aberto' }, true, junto))) await db.batch(junto);
    return umPedido(db, id);
  }
  const p = await pedidoEditavel(db, sessao, b.id);
  if (b.acao === 'estado') {
    if (!ESTADOS.includes(b.estado) || !TRANSICOES[p.estado].includes(b.estado)) throw new Falha(422, 'Mudança de estado não permitida.');
    const motivo = typeof b.motivo === 'string' ? b.motivo.trim() : '';
    if (b.estado === 'aberto' && (!motivo || motivo.length > 500)) throw new Falha(422, 'Indique o motivo para reabrir o pedido.');
    if (b.versao !== p.ver) throw new Falha(409, 'O pedido foi alterado. Atualize e tente novamente.');
    // D4: validar exige documentos; sem eles só pela ação explícita 'sem_anexo'.
    if (b.estado === 'validado' && !(await temDocumentos(db, p.id))) throw new Falha(422, 'O pedido não tem documentos. Use "Concluir sem anexo".');
    const junto = [
      db.prepare('UPDATE pedidos SET estado = ?, sem_anexo = 0, ver = ver + 1, atualizado_em = ? WHERE id = ? AND ver = ?').bind(b.estado, agora, p.id, p.ver),
      registoAuditoriaSeAlterou(db, sessao.id, 'pedido.estado', 'pedido', p.id, { cliente: p.cliente, de: p.estado, para: b.estado, ...(motivo ? { motivo } : {}) }),
    ];
    // Reaberto volta a travar a obrigação; validado ou cancelado deixa de travar. 'recebido' não muda nada: falta validar.
    // Tudo no mesmo lote: alteração, auditoria e impedimento.
    if (b.estado === 'recebido' || !(await impedimentoDoPedido(db, sessao, { ...p, estado: b.estado }, b.estado === 'aberto', junto))) await lote(db, junto, CONFLITO);
    return umPedido(db, p.id);
  }
  if (b.acao === 'sem_anexo') {
    if (!ACEITA_DOCUMENTOS.includes(p.estado)) throw new Falha(422, 'Só um pedido aberto ou recebido pode ser concluído sem anexo.');
    if (b.versao !== p.ver) throw new Falha(409, 'O pedido foi alterado. Atualize e tente novamente.');
    if (await temDocumentos(db, p.id)) throw new Falha(422, 'O pedido tem documentos: valide-os em vez de concluir sem anexo.');
    const motivo = typeof b.motivo === 'string' ? b.motivo.trim() : '';
    if (motivo.length > 500) throw new Falha(422, 'A nota tem no máximo 500 caracteres.');
    // NOT EXISTS fecha a corrida com um documento ligado entretanto.
    const junto = [
      db.prepare("UPDATE pedidos SET estado = 'validado', sem_anexo = 1, ver = ver + 1, atualizado_em = ? WHERE id = ? AND ver = ? AND NOT EXISTS (SELECT 1 FROM pedido_documentos WHERE pedido = ?)").bind(agora, p.id, p.ver, p.id),
      registoAuditoriaSeAlterou(db, sessao.id, 'pedido.concluido_sem_anexo', 'pedido', p.id, { cliente: p.cliente, de: p.estado, ...(motivo ? { motivo } : {}) }),
    ];
    if (!(await impedimentoDoPedido(db, sessao, { ...p, estado: 'validado' }, false, junto))) await lote(db, junto, CONFLITO);
    return umPedido(db, p.id);
  }
  // ligar: documento já carregado do mesmo cliente.
  if (b.versao !== undefined && b.versao !== p.ver) throw new Falha(409, 'O pedido foi alterado. Atualize e tente novamente.');
  if (!ACEITA_DOCUMENTOS.includes(p.estado)) throw new Falha(409, 'O pedido já está fechado.');
  const d = typeof b.documento === 'string' ? await db.prepare('SELECT id, cliente FROM documentos WHERE id = ?').bind(b.documento).first() : null;
  if (!d) throw new Falha(404, 'Documento indisponível.');
  if (d.cliente !== p.cliente) throw new Falha(422, 'O documento é de outro cliente.');
  const ja = await db.prepare('SELECT 1 FROM pedido_documentos WHERE pedido = ? AND documento = ?').bind(p.id, d.id).first();
  if (ja) throw new Falha(409, 'O documento já está ligado a este pedido.');
  try { await db.batch([...ligacao(db, p.id, d.id, 'equipa', agora), registoAuditoria(db, sessao.id, 'pedido.documento_ligado', 'pedido', p.id, { cliente: p.cliente, documento: d.id, origem: 'equipa' })]); }
  catch (e) { await verificarEncerramento(db, p.id, e); }
  return umPedido(db, p.id);
}

// Liga o documento e passa o pedido de 'aberto' a 'recebido' (mantém 'recebido' se já estava).
const ligacao = (db, pedido, documento, origem, agora) => [
  // NOT NULL força rollback do lote se o pedido fechar durante o upload.
  db.prepare("INSERT INTO pedido_documentos (pedido, documento, origem, em) VALUES ((SELECT id FROM pedidos WHERE id = ? AND estado IN ('aberto','recebido')),?,?,?)").bind(pedido, documento, origem, agora),
  db.prepare("UPDATE pedidos SET estado = 'recebido', ver = ver + 1, atualizado_em = ? WHERE id = ? AND estado IN ('aberto','recebido')").bind(agora, pedido),
];

async function verificarEncerramento(db, id, erro) {
  const atual = await db.prepare('SELECT estado FROM pedidos WHERE id = ?').bind(id).first();
  if (atual && !ACEITA_DOCUMENTOS.includes(atual.estado)) throw new Falha(409, 'O pedido já está fechado.');
  throw erro;
}

/* Contrato com o portal (Agente C2): grava o ficheiro para o pedido e liga-o.
   cliente vem da sessão (nunca do pedido recebido); origem 'equipa' ou 'portal'.
   Com origem 'portal', `autor` é o id do utilizador do portal: documentos.criado_por fica com o criador do pedido
   (a coluna exige um utilizador da equipa) e a auditoria regista 'portal:<autor>'. */
export async function receberDocumento(db, env, { cliente, pedido, nome, corpo, origem, autor, rasto = null }) {
  semArmazenamento(env);
  if (!['equipa', 'portal'].includes(origem) || typeof autor !== 'string' || !autor) throw new Falha(400, 'Origem inválida.');
  const p = typeof pedido === 'string' ? await db.prepare('SELECT * FROM pedidos WHERE id = ?').bind(pedido).first() : null;
  if (!p || p.cliente !== cliente) throw new Falha(404, 'Pedido indisponível.');
  if (!ACEITA_DOCUMENTOS.includes(p.estado)) throw new Falha(409, 'O pedido já está fechado.');
  const f = validarFicheiro(nome, corpo);
  // Pasta e período pelo nome quando segue a convenção; caso contrário fica em Outros, no ano corrente.
  const cli = await db.prepare('SELECT id, nome, nif FROM clientes WHERE id = ?').bind(cliente).first();
  const c = classificar(f.nome, [cli]);
  const r = c.erro ? { cliente, rotulo: 'Documento entregue', pasta: 'Outros', mes: null, trimestre: null, ano: new Date().getFullYear() } : c;
  const agora = Date.now();
  let id;
  const quem = origem === 'equipa' ? autor : 'portal:' + autor;
  try {
    id = await guardar(db, env, { f, r, criadoPor: origem === 'equipa' ? autor : p.criado_por, junto: (doc) => [
      ...ligacao(db, p.id, doc, origem, agora),
      registoAuditoria(db, quem, 'documento.carregado', 'documento', doc, { cliente, tipo: r.rotulo, pedido: p.id, origem }),
      registoAuditoria(db, quem, 'pedido.documento_ligado', 'pedido', p.id, { cliente, documento: doc, origem }),
      ...(rasto ? rasto(doc) : []),
    ] });
  } catch (e) { await verificarEncerramento(db, p.id, e); }
  return { documento: id, pedido: await umPedido(db, p.id) };
}

// Carregamento da equipa com o cabeçalho X-Pedido.
export async function carregarComPedido(db, env, sessao, pedidoId, nomeCodificado, corpo) {
  semArmazenamento(env);
  exigir(sessao, 'documentos.criar', 'O seu cargo só consulta documentos.');
  const p = await pedidoEditavel(db, sessao, pedidoId);
  const nome = decodificarNome(nomeCodificado);
  // Se o nome indica um cliente, tem de ser o do pedido.
  const r = classificar(nome, await carteira(db, sessao));
  if (r.cliente && r.cliente !== p.cliente) throw new Falha(422, 'O nome do ficheiro indica outro cliente.');
  const res = await receberDocumento(db, env, { cliente: p.cliente, pedido: p.id, nome, corpo, origem: 'equipa', autor: sessao.id });
  return { documento: docFront(await db.prepare('SELECT * FROM documentos WHERE id = ?').bind(res.documento).first()), pedido: res.pedido };
}
