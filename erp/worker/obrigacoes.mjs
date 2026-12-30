import { Falha, aleatorio } from './util.mjs';
import { registoAuditoria, registoAuditoriaSeAlterou, lote, SEM_EFEITO } from './auth.mjs';
import { tem, exigir, podeLer, rotuloAutor, carregarAcesso } from './permissoes.mjs';
import { OBRIGACOES, versaoRegra, idObr, periodoOk } from './obrigacoes-regras.mjs';
import { janela, gerarCliente } from './geracao.mjs';
export { OBRIGACOES, versaoRegra, feriados, diaUtilSeguinte, prazo } from './obrigacoes-regras.mjs';
export { gerarPeriodo } from './geracao.mjs';

// Só etapas: o que trava a obrigação é um impedimento à parte (B04).
const TRANSICOES = { pe: ['ex', 'na'], ex: ['rv', 'na'], rv: ['ex', 'ps', 'na'], ps: ['ex', 'su', 'na'], su: ['ex', 'ok'], ok: ['ex'], na: ['pe'] };
const PARA_AVANCAR = ['rv', 'ps', 'su']; // exigem todos os impedimentos resolvidos
const COM_IMPEDIMENTO = ['pe', 'ex', 'rv', 'ps'];
const TIPOS_IMPEDIMENTO = { documentos: 'Documentos', cliente: 'Cliente', acesso: 'Acesso', outro: 'Outro' };
const exigeMotivo = (de, para) => para === 'na' || de === 'na' || (para === 'ex' && ['rv', 'ps', 'su', 'ok'].includes(de));

// O que o contabilista deve conferir em cada prazo (docs/OBRIGACOES-REGRAS.md). Fora da versão: mudar o texto não invalida a aprovação.
const MES_PPC = 'Conferir o mês no CIRC, artigo 104.º.';
const DUVIDAS = { pc1: MES_PPC, pc2: MES_PPC, pc3: MES_PPC, ies: 'Conferir o mês: não ficou legível na fonte.', m30: 'Conferir o último dia do 2.º mês seguinte.', ivap: 'Conferir o prazo de agosto (25 de setembro).' };
// Estado das regras: "validada" só com aprovação registada para a versão atual da regra; caso contrário "por validar".
export async function estadoRegras(db) {
  const { results } = await db.prepare('SELECT v.regra, v.versao, v.validado_em, v.nota, u.nome FROM obrigacoes_regras_validacao v JOIN utilizadores u ON u.id = v.validado_por').all();
  const ap = new Map(results.map((r) => [r.regra + '\u0000' + r.versao, r]));
  return OBRIGACOES.map((r) => {
    const v = r.confirmado ? ap.get(r.id + '\u0000' + versaoRegra(r)) : null;
    return { id: r.id, nome: r.nome, prazo: r.due, agosto: r.agosto || null, duvida: DUVIDAS[r.id] || '', aplica: r.aplicaDesc, fonte: r.fonte, confirmado: r.confirmado, parada: !!r.parada, estado: v ? 'validada' : 'por validar',
      validadoPor: v ? v.nome : null, validadoEm: v ? new Date(v.validado_em).toISOString() : null, nota: v ? v.nota : '' };
  });
}

// Regras aprovadas na versão atual: só estas contam como atraso e aparecem ao cliente.
export const regrasValidadas = async (db) => new Set((await estadoRegras(db)).filter((r) => r.estado === 'validada').map((r) => r.id));

// Só SG ou AF (a Beatriz, administrativa, é a validadora designada) aprovam, e só regras com fonte confirmada; a aprovação fica ligada à versão da regra e é auditada.
export async function validarRegra(db, sessao, id, nota = '') {
  exigir(sessao, 'obrigacoes.validar_regras', 'Só o Administrador valida regras fiscais.');
  const r = OBRIGACOES.find((x) => x.id === id);
  if (!r) throw new Falha(404, 'Regra desconhecida.');
  if (!r.confirmado) throw new Falha(422, 'Esta regra não tem fonte confirmada e não pode ser validada.');
  if (typeof nota !== 'string' || nota.length > 300) throw new Falha(400, 'Verifique o comprimento dos campos.');
  await db.batch([
    db.prepare('INSERT OR IGNORE INTO obrigacoes_regras_validacao (regra,versao,validado_por,validado_em,nota) VALUES (?,?,?,?,?)').bind(r.id, versaoRegra(r), sessao.id, Date.now(), nota.trim()),
    registoAuditoria(db, sessao.id, 'obrigacoes.regra_validada', 'regra', r.id, {}),
  ]);
  return (await estadoRegras(db)).find((x) => x.id === id);
}

// Clientes com regime de IVA por definir (visíveis ao perfil): não geram IVA até serem resolvidos.
export async function pendencias(db, sessao) {
  const { results } = await db.prepare("SELECT id,nome,cc,tc FROM clientes WHERE regime_por_definir = 1 AND estado <> 'Suspenso' ORDER BY nome").all();
  return results.filter((c) => podeLer(sessao, c)).map((c) => ({ c: c.id, nome: c.nome, motivo: 'Regime de IVA por definir' }));
}

// Confirma o regime atual de um cliente (mesmo valor) e liberta a geração de IVA.
export async function confirmarRegime(db, sessao, clienteId) {
  exigir(sessao, 'obrigacoes.regras', 'Sem permissão para confirmar o regime de IVA.');
  // M1: só clientes da carteira da sessão (o 404 é igual ao de um cliente sem pendência).
  const cli = await db.prepare('SELECT id,cc,tc FROM clientes WHERE id = ?').bind(String(clienteId || '')).first();
  if (!cli || !podeLer(sessao, cli)) throw new Falha(404, 'Cliente sem pendência de regime.');
  // Confirmação e auditoria no mesmo lote; sem pendência (nada alterado) o lote recua e responde 404.
  await lote(db, [
    db.prepare('UPDATE clientes SET regime_por_definir = 0 WHERE id = ? AND regime_por_definir = 1').bind(clienteId),
    registoAuditoriaSeAlterou(db, sessao.id, 'obrigacoes.regime_confirmado', 'cliente', clienteId, {}),
  ], () => new Falha(404, 'Cliente sem pendência de regime.'));
  const { criadas } = await gerarCliente(db, clienteId); // o IVA em falta desde o primeiro mês a tratar
  return { ok: true, criadas };
}

const evento = (e) => ({ y: e.ano, m: e.mes, c: e.cliente, o: e.def, from: e.de, st: e.para, prev: e.prev, evid: e.evid, motivo: e.motivo, comentario: e.comentario,
  tipo: e.tipo, role: e.perfil, evidAnterior: e.evid_anterior, prevAnterior: e.prev_anterior, actor: e.nome, at: new Date(e.em).toISOString(), ver: e.ver });

export async function periodo(db, sessao, y, m) {
  if (!periodoOk(y, m)) throw new Falha(400, 'Indique um período válido.');
  const { results: cl } = await db.prepare('SELECT id,cc,tc FROM clientes').all();
  const visiveis = new Set(cl.filter((c) => podeLer(sessao, c)).map((c) => c.id));
  const { results } = await db.prepare('SELECT * FROM obrigacoes WHERE ano = ? AND mes = ?').bind(y, m).all();
  const linhas = new Map();
  for (const o of results) {
    if (!visiveis.has(o.cliente)) continue;
    if (!linhas.has(o.cliente)) linhas.set(o.cliente, { c: o.cliente, celulas: {} });
    linhas.get(o.cliente).celulas[o.def] = { st: o.estado, prev: o.prev, due: o.prazo, internal: o.interno, owner: o.responsavel, evid: o.evid, note: o.nota, ver: o.ver, decidir: o.decidir, imp: [] };
  }
  const { results: imp } = await db.prepare(`SELECT i.*, o.cliente, o.def FROM impedimentos i JOIN obrigacoes o ON o.id = i.obrigacao
    WHERE o.ano = ? AND o.mes = ? AND i.fechado_em IS NULL ORDER BY i.aberto_em, i.id`).bind(y, m).all();
  for (const i of imp) linhas.get(i.cliente)?.celulas[i.def].imp.push({ id: i.id, tipo: i.tipo, motivo: i.motivo, resolve: i.resolve, desde: new Date(i.aberto_em).toISOString() });
  const { results: ev } = await db.prepare(`SELECT e.*, o.ano, o.mes, o.cliente, o.def, u.nome FROM obrigacoes_eventos e JOIN obrigacoes o ON o.id = e.obrigacao
    JOIN utilizadores u ON u.id = e.utilizador WHERE o.ano = ? AND o.mes = ? ORDER BY e.id`).bind(y, m).all();
  const regras = await estadoRegras(db); const rv = new Map(regras.map((r) => [r.id, r.estado]));
  for (const l of linhas.values()) for (const [k, cel] of Object.entries(l.celulas)) cel.regra = rv.get(k) || 'por validar';
  const { results: man } = await db.prepare(`SELECT m.*, u.nome AS responsavel_nome FROM obrigacoes_manuais m JOIN utilizadores u ON u.id = m.responsavel
    WHERE m.ano = ? AND m.mes = ? ORDER BY m.criado_em, m.id`).bind(y, m).all();
  const manuais = man.filter((x) => visiveis.has(x.cliente)).map((x) => ({ id: x.id, c: x.cliente, nome: x.nome, prazo: x.prazo, responsavel: x.responsavel, responsavelNome: x.responsavel_nome, nota: x.nota }));
  return { y, m, naJanela: janela().includes(y * 12 + m), regras, pendencias: await pendencias(db, sessao), linhas: [...linhas.values()], eventos: ev.filter((e) => visiveis.has(e.cliente)).map(evento), manuais };
}

const texto = (v, max) => { if (v == null) return ''; if (typeof v !== 'string' || v.length > max) throw new Falha(400, 'Verifique o comprimento dos campos.'); return v.trim(); };

const frase = (t) => t.replace(/[.\s]+$/, '') + '.';
export const NOTA_NA = 'A obrigação passou a Não aplicável.';
export const fecharTodos = (db, obrigacao, quem, agora) => db.prepare('UPDATE impedimentos SET fechado_em = ?, fechado_por = ?, nota_fecho = ? WHERE obrigacao = ? AND fechado_em IS NULL').bind(agora, quem, NOTA_NA, obrigacao);
// Evento que não muda a etapa, com a mesma guarda de versão que alterar().
export const eventoMesmaEtapa = (db, sessao, o, tipo, motivo, agora) => [
  db.prepare(`INSERT INTO obrigacoes_eventos (obrigacao,ver,em,utilizador,perfil,tipo,de,para,evid,motivo,evid_anterior) VALUES ((SELECT id FROM obrigacoes WHERE id = ? AND ver = ?),?,?,?,?,?,?,?,?,?,?)`)
    .bind(o.id, o.ver, o.ver + 1, agora, sessao.id, rotuloAutor(sessao), tipo, o.estado, o.estado, o.evid || '', motivo, o.evid || ''),
];
const MUDOU = 'A obrigação foi alterada. Reveja o estado e tente novamente.';
async function emLote(db, stmts) {
  try { await db.batch(stmts); } catch (e) { if (/NOT NULL/i.test(String(e.message))) throw new Falha(409, MUDOU); throw e; }
}
const lerObrigacao = async (db, sessao, id) => {
  const o = await db.prepare('SELECT o.*, c.cc, c.tc FROM obrigacoes o JOIN clientes c ON c.id = o.cliente WHERE o.id = ?').bind(id).first();
  if (!o || !podeLer(sessao, o)) throw new Falha(404, 'Obrigação indisponível.');
  return o;
};

// Abrir e resolver impedimentos. A etapa nunca muda aqui.
export async function impedir(db, sessao, b) {
  const agora = Date.now();
  if (b?.acao === 'abrir') {
    exigir(sessao, 'obrigacoes.editar', 'O seu cargo tem acesso só de leitura.');
    if (!Array.isArray(b.pedidos) || !b.pedidos.length || b.pedidos.length > 100) throw new Falha(400, 'Indique as obrigações.');
    if (!Object.hasOwn(TIPOS_IMPEDIMENTO, b.tipo ?? '')) throw new Falha(422, 'Escolha o tipo de impedimento.');
    const motivo = texto(b.motivo, 500); if (!motivo) throw new Falha(422, 'Indique o que está em falta.');
    const stmts = [];
    for (const p of b.pedidos) {
      if (!p || typeof p !== 'object' || !periodoOk(p.y, p.m)) throw new Falha(400, 'Pedido inválido.');
      const o = await lerObrigacao(db, sessao, idObr(p.y, p.m, p.c, p.o));
      if (p.ver !== o.ver) throw new Falha(409, MUDOU);
      if (!COM_IMPEDIMENTO.includes(o.estado)) throw new Falha(422, 'Só uma obrigação por submeter pode ter impedimentos.');
      const resolve = b.resolve || o.responsavel;
      const u = typeof resolve === 'string' ? await db.prepare('SELECT id,nome,cargo FROM utilizadores WHERE id = ? AND ativo = 1').bind(resolve).first() : null;
      if (!u || !podeLer({ id: u.id, ...(await carregarAcesso(db, u)) }, o)) throw new Falha(422, 'Indique quem resolve: uma pessoa ativa que veja este cliente.');
      stmts.push(...eventoMesmaEtapa(db, sessao, o, 'impedimento', `${TIPOS_IMPEDIMENTO[b.tipo]}: ${frase(motivo)} Resolve: ${u.nome}.`, agora),
        db.prepare('UPDATE obrigacoes SET ver = ver + 1 WHERE id = ? AND ver = ?').bind(o.id, o.ver),
        db.prepare('INSERT INTO impedimentos (id,obrigacao,tipo,motivo,resolve,aberto_em,aberto_por) VALUES (?,?,?,?,?,?,?)').bind('i_' + aleatorio(8), o.id, b.tipo, motivo, u.id, agora, sessao.id));
    }
    stmts.push(registoAuditoria(db, sessao.id, 'impedimento.aberto', 'obrigacao', b.pedidos.length === 1 ? idObr(b.pedidos[0].y, b.pedidos[0].m, b.pedidos[0].c, b.pedidos[0].o) : null, { tipo: TIPOS_IMPEDIMENTO[b.tipo], total: b.pedidos.length }));
    await emLote(db, stmts);
    return { ok: true };
  }
  if (b?.acao !== 'fechar') throw new Falha(400, 'Ação inválida.');
  const i = typeof b.id === 'string' ? await db.prepare('SELECT * FROM impedimentos WHERE id = ?').bind(b.id).first() : null;
  if (!i) throw new Falha(404, 'Impedimento indisponível.');
  const o = await lerObrigacao(db, sessao, i.obrigacao);
  // Quem ficou de resolver pode fechar, mesmo que o cargo não edite obrigações.
  if (i.resolve !== sessao.id) exigir(sessao, 'obrigacoes.editar', 'O seu cargo tem acesso só de leitura.');
  if (i.fechado_em) throw new Falha(409, 'Este impedimento já foi resolvido.');
  const nota = texto(b.nota, 500); if (!nota) throw new Falha(422, 'Indique o que foi feito.');
  await emLote(db, [...eventoMesmaEtapa(db, sessao, o, 'desimpedimento', `${TIPOS_IMPEDIMENTO[i.tipo]}: ${frase(i.motivo)} Resolvido: ${frase(nota)}`, agora),
    db.prepare('UPDATE obrigacoes SET ver = ver + 1 WHERE id = ? AND ver = ?').bind(o.id, o.ver),
    db.prepare('UPDATE impedimentos SET fechado_em = ?, fechado_por = ?, nota_fecho = ? WHERE id = ? AND fechado_em IS NULL').bind(agora, sessao.id, nota, i.id),
    registoAuditoria(db, sessao.id, 'impedimento.resolvido', 'obrigacao', o.id, { tipo: TIPOS_IMPEDIMENTO[i.tipo] })]);
  return { ok: true };
}

// Impedimento "Documentos" automático do pedido de documentos ligado à obrigação. O id fixo ('i_' + pedido) liga os dois sem coluna nova.
// abrir: pedido criado ou reaberto (só se a obrigação ainda pode ter impedimentos); fechar: pedido validado ou cancelado.
// Cliente, Acesso e Outro continuam só manuais, em impedir().
export const idImpedimentoPedido = (pedido) => 'i_' + pedido;
// `junto`: instruções do pedido (alteração + auditoria) que têm de entrar no mesmo lote; devolve false se não houve lote (o chamador executa-as).
export async function impedimentoDoPedido(db, sessao, p, abrir, junto = []) {
  if (!p?.obrigacao) return false;
  const id = idImpedimentoPedido(p.id);
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    const agora = Date.now();
    const o = await db.prepare('SELECT * FROM obrigacoes WHERE id = ?').bind(p.obrigacao).first();
    if (!o) return false;
    const i = await db.prepare('SELECT * FROM impedimentos WHERE id = ?').bind(id).first();
    const versao = db.prepare('UPDATE obrigacoes SET ver = ver + 1 WHERE id = ? AND ver = ?').bind(o.id, o.ver);
    let stmts;
    if (abrir) {
      if ((i && !i.fechado_em) || !COM_IMPEDIMENTO.includes(o.estado)) return false;
      const u = (await db.prepare('SELECT id, nome FROM utilizadores WHERE id = ? AND ativo = 1').bind(o.responsavel).first()) || { id: sessao.id, nome: sessao.nome };
      stmts = [...eventoMesmaEtapa(db, sessao, o, 'impedimento', `${TIPOS_IMPEDIMENTO.documentos}: ${frase(p.titulo)} Resolve: ${u.nome}. Aberto pelo pedido de documentos.`, agora), versao,
        i ? db.prepare("UPDATE impedimentos SET motivo = ?, resolve = ?, aberto_em = ?, aberto_por = ?, fechado_em = NULL, fechado_por = NULL, nota_fecho = '' WHERE id = ?").bind(p.titulo, u.id, agora, sessao.id, id)
          : db.prepare('INSERT INTO impedimentos (id,obrigacao,tipo,motivo,resolve,aberto_em,aberto_por) VALUES (?,?,?,?,?,?,?)').bind(id, o.id, 'documentos', p.titulo, u.id, agora, sessao.id)];
    } else {
      if (!i || i.fechado_em) return false;
      const nota = p.estado === 'cancelado' ? 'Pedido de documentos cancelado.' : 'Pedido de documentos validado.';
      stmts = [...eventoMesmaEtapa(db, sessao, o, 'desimpedimento', `${TIPOS_IMPEDIMENTO.documentos}: ${frase(i.motivo)} Resolvido: ${nota}`, agora), versao,
        db.prepare('UPDATE impedimentos SET fechado_em = ?, fechado_por = ?, nota_fecho = ? WHERE id = ? AND fechado_em IS NULL').bind(agora, sessao.id, nota, id)];
    }
    // Se a obrigação mudou entre a leitura e a escrita, o lote desfaz-se e volta a ler.
    stmts = [...junto, ...stmts, registoAuditoria(db, sessao.id, abrir ? 'impedimento.aberto' : 'impedimento.resolvido', 'obrigacao', o.id, { tipo: TIPOS_IMPEDIMENTO.documentos, pedido: p.id, automatico: true })];
    try { await db.batch(stmts); } catch (e) {
      if (SEM_EFEITO.test(String(e.message))) throw new Falha(409, 'O pedido foi alterado. Atualize e tente novamente.');
      if (/NOT NULL/i.test(String(e.message))) continue;
      throw e;
    }
    return true;
  }
  throw new Falha(409, MUDOU);
}

// "Decidir se se mantém": manter limpa a pendência; a alternativa é marcar Não aplicável em alterar().
export async function manter(db, sessao, p) {
  exigir(sessao, 'obrigacoes.concluir', 'Sem permissão para decidir se a obrigação se mantém.');
  if (!p || !periodoOk(p.y, p.m)) throw new Falha(400, 'Pedido inválido.');
  const o = await lerObrigacao(db, sessao, idObr(p.y, p.m, p.c, p.o));
  if (p.ver !== o.ver) throw new Falha(409, MUDOU);
  if (!o.decidir) throw new Falha(422, 'Esta obrigação não tem decisão pendente.');
  await emLote(db, [...eventoMesmaEtapa(db, sessao, o, 'enquadramento', 'Mantém-se apesar da alteração de enquadramento.', Date.now()),
    db.prepare("UPDATE obrigacoes SET decidir = '', ver = ver + 1 WHERE id = ? AND ver = ?").bind(o.id, o.ver),
    registoAuditoria(db, sessao.id, 'obrigacao.mantida', 'obrigacao', o.id)]);
  return { ok: true };
}

export async function alterar(db, sessao, pedidos) {
  exigir(sessao, 'obrigacoes.editar', 'O seu cargo tem acesso só de leitura.');
  if (!Array.isArray(pedidos) || !pedidos.length || pedidos.length > 100) throw new Falha(400, 'Indique as obrigações a alterar.');
  const agora = Date.now(); const stmts = []; const saida = [];
  for (const p of pedidos) if (!p || typeof p !== 'object' || !periodoOk(p.y, p.m)) throw new Falha(400, 'Pedido inválido.');
  for (const p of pedidos) {
    const o = await db.prepare('SELECT o.*, c.cc, c.tc FROM obrigacoes o JOIN clientes c ON c.id = o.cliente WHERE o.id = ?').bind(idObr(p.y, p.m, p.c, p.o)).first();
    if (!o) throw new Falha(404, 'Obrigação indisponível.');
    const st = p.st;
    // Fora da carteira responde como inexistente, como o resto da API (RD-QA-01 C1-7).
    if (!podeLer(sessao, o)) throw new Falha(404, 'Obrigação indisponível.');
    if (!tem(sessao, 'obrigacoes.concluir') && ['su', 'ok', 'na'].includes(st)) throw new Falha(403, 'Sem permissão para esta obrigação ou operação.');
    if (p.ver !== o.ver) throw new Falha(409, 'A obrigação foi alterada. Reveja o estado e tente novamente.');
    const comentario = texto(p.comentario, 500), motivo = texto(p.motivo, 500), undo = p.anular === true;
    let anterior = null;
    if (undo) {
      anterior = await db.prepare('SELECT * FROM obrigacoes_eventos WHERE obrigacao = ? ORDER BY id DESC LIMIT 1').bind(o.id).first();
      if (!anterior || anterior.tipo !== 'estado' || anterior.utilizador !== sessao.id || anterior.de !== st) throw new Falha(409, 'Já não é possível anular esta alteração.');
    }
    const evid = undo ? anterior.evid_anterior : texto(p.evid, 200) || o.evid || '';
    const tipo = undo ? 'anulacao' : comentario ? 'comentario' : 'estado';
    if (!undo && (tipo === 'comentario' ? st !== o.estado : !(TRANSICOES[o.estado] || []).includes(st))) throw new Falha(422, 'Esta alteração não é permitida no estado atual.');
    if (tipo === 'estado' && exigeMotivo(o.estado, st) && !motivo) throw new Falha(422, 'Indique o motivo da transição.');
    // Cada submissão pede a sua referência; a de um ciclo anterior não serve (RD-QA-01 A-1).
    if (tipo === 'estado' && st === 'su' && !texto(p.evid, 200)) throw new Falha(422, 'Indique a referência do comprovativo.');
    // Avançar com algo por resolver esconderia a falta. Anular uma alteração própria também não pode contornar isto.
    if (tipo !== 'comentario' && PARA_AVANCAR.includes(st)) {
      const { results: trava } = await db.prepare('SELECT i.tipo, i.motivo, u.nome FROM impedimentos i JOIN utilizadores u ON u.id = i.resolve WHERE i.obrigacao = ? AND i.fechado_em IS NULL ORDER BY i.aberto_em').bind(o.id).all();
      if (trava.length) throw new Falha(422, 'Resolva primeiro: ' + trava.map((i) => `${TIPOS_IMPEDIMENTO[i.tipo]}, ${i.motivo} (${i.nome})`).join('; '));
    }
    const prev = null;
    const ver = o.ver + 1;
    // O evento só entra se a versão ainda for a lida: a subconsulta devolve NULL e viola o NOT NULL, o que desfaz o lote todo.
    stmts.push(db.prepare(`INSERT INTO obrigacoes_eventos (obrigacao,ver,em,utilizador,perfil,tipo,de,para,prev,evid,motivo,comentario,evid_anterior,prev_anterior)
      VALUES ((SELECT id FROM obrigacoes WHERE id = ? AND ver = ?),?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(o.id, o.ver, ver, agora, sessao.id, rotuloAutor(sessao), tipo, o.estado, st, prev, evid, motivo, comentario, o.evid || '', st === 'na' && o.decidir ? o.decidir : null));
    stmts.push(db.prepare("UPDATE obrigacoes SET estado = ?, prev = ?, evid = ?, decidir = ?, ver = ver + 1 WHERE id = ? AND ver = ?")
      .bind(st, prev, evid, st === 'na' ? '' : undo && o.estado === 'na' ? anterior.prev_anterior || '' : o.decidir, o.id, o.ver));
    if (tipo === 'estado' && st === 'na') stmts.push(fecharTodos(db, o.id, sessao.id, agora));
    // Anular "Não aplicável" devolve os impedimentos que essa alteração fechou (mesmo instante e mesma nota).
    if (undo && o.estado === 'na') stmts.push(db.prepare('UPDATE impedimentos SET fechado_em = NULL, fechado_por = NULL, nota_fecho = \'\' WHERE obrigacao = ? AND fechado_em = ? AND nota_fecho = ?').bind(o.id, anterior.em, NOTA_NA));
    saida.push({ y: p.y, m: p.m, c: p.c, o: p.o, from: o.estado, st, prev, evid, motivo, comentario, tipo, role: rotuloAutor(sessao), evidAnterior: o.evid || '', prevAnterior: o.prev,
      actor: sessao.nome, at: new Date(agora).toISOString(), ver });
  }
  stmts.push(registoAuditoria(db, sessao.id, 'obrigacoes.alteradas', 'obrigacao', null, { total: saida.length, clientes: [...new Set(saida.map((x) => x.c))].slice(0, 50) }));
  try { await db.batch(stmts); } catch (e) {
    if (/NOT NULL/i.test(String(e.message))) throw new Falha(409, 'A obrigação foi alterada. Reveja o estado e tente novamente.');
    throw e;
  }
  return saida;
}

// Registo manual de obrigação para controle: não altera as regras nem as obrigações geradas.
export async function registarManual(db, sessao, b) {
  exigir(sessao, 'obrigacoes.editar', 'O seu cargo tem acesso só de leitura.');
  if (!b || !periodoOk(b.y, b.m)) throw new Falha(400, 'Indique um período válido.');
  const nome = texto(b.nome, 120), nota = texto(b.nota, 300);
  if (!nome) throw new Falha(400, 'Indique o nome da obrigação.');
  if (typeof b.prazo !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(b.prazo)) throw new Falha(400, 'Indique o prazo.');
  const c = await db.prepare('SELECT id,cc,tc FROM clientes WHERE id = ?').bind(b.cliente).first();
  if (!c || !podeLer(sessao, c)) throw new Falha(404, 'Cliente indisponível.');
  const responsavel = b.responsavel || sessao.id;
  if (!(await db.prepare('SELECT id FROM utilizadores WHERE id = ?').bind(responsavel).first())) throw new Falha(400, 'Responsável desconhecido.');
  const id = 'om_' + aleatorio(12);
  await db.batch([
    db.prepare('INSERT INTO obrigacoes_manuais (id,cliente,ano,mes,nome,prazo,responsavel,nota,criado_por,criado_em) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .bind(id, c.id, b.y, b.m, nome, b.prazo, responsavel, nota, sessao.id, Date.now()),
    registoAuditoria(db, sessao.id, 'obrigacao.manual_criada', 'cliente', c.id, {}),
  ]);
  return { ok: true, id };
}
