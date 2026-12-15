import { Falha } from './util.mjs';
import { auditar } from './auth.mjs';
import { podeLer } from './clientes.mjs';
import { tem, exigir, rotuloAutor } from './permissoes.mjs';

// Regras de obrigações. Fontes e estado em docs/OBRIGACOES-REGRAS.md. Todas [por validar] até haver aprovação registada
// (tabela obrigacoes_regras_validacao). "confirmado: false" = prazo não confirmado em fonte oficial: não gera obrigações.
// due = [meses após o mês de referência, dia]; dia 0 = último dia do mês. "agosto" = destino [mês 0-11, dia] quando o prazo cai em agosto.
const IVA = (c, m) => !c.regime_por_definir && (c.regime === 'mensal' || (c.regime === 'trimestral' && (m + 1) % 3 === 0));
const comIva = (c) => !c.regime_por_definir && c.regime !== 'nenhum';
const FPF = 'Portal das Finanças, Calendário fiscal 2026 (Quadro resumo de declarações)';
const FPP = 'Portal das Finanças, Calendário fiscal 2026 (Quadro resumo de pagamentos)';
const FSS = 'Segurança Social, Guias práticos (declaração de remunerações e pagamento de contribuições)';
export const OBRIGACOES = [
  { id: 'efat', nome: 'Comunicação de faturas (e-fatura/SAF-T)', due: [1, 5], aplica: comIva, aplicaDesc: 'com IVA definido', fonte: FPF + ': comunicação dos elementos das faturas', confirmado: true, agosto: [7, 31] },
  { id: 'ivad', nome: 'Declaração periódica de IVA', due: [2, 20], aplica: IVA, aplicaDesc: 'regime mensal; trimestral no fecho do trimestre', fonte: FPF + ': IVA, declaração periódica (mensal e trimestral)', confirmado: true, agosto: [8, 20] },
  { id: 'ivap', nome: 'Pagamento do IVA', due: [2, 25], aplica: IVA, aplicaDesc: 'regime mensal; trimestral no fecho do trimestre', fonte: FPP + ': IVA, regime mensal e trimestral', confirmado: true, agosto: [8, 25] },
  { id: 'recap', nome: 'Declaração recapitulativa de IVA', due: [1, 20], aplica: (c) => !c.regime_por_definir && !!c.intracom, aplicaDesc: 'operações intracomunitárias', fonte: FPF + ': IVA, declaração recapitulativa (envio mensal)', confirmado: true, agosto: [7, 31] },
  { id: 'dmr', nome: 'Declaração mensal de remunerações (AT)', due: [1, 10], aplica: (c) => c.trabalhadores > 0, aplicaDesc: 'com trabalhadores', fonte: FPF + ': IRS, declaração mensal de remunerações', confirmado: true, agosto: [7, 31] },
  { id: 'ret', nome: 'Pagamento de retenções IRS/IRC', due: [1, 20], aplica: (c) => c.trabalhadores > 0, aplicaDesc: 'com trabalhadores (retenção na fonte)', fonte: FPP + ': IRS-IRC, importâncias retidas na fonte', confirmado: true, agosto: [7, 31] },
  { id: 'ssdr', nome: 'Declaração de remunerações (Seg. Social)', due: [1, 10], aplica: (c) => c.trabalhadores > 0, aplicaDesc: 'com trabalhadores', fonte: FSS + ': até ao dia 10 do mês seguinte', confirmado: true, agosto: [7, 25] },
  { id: 'ssp', nome: 'Pagamento de contribuições (Seg. Social)', due: [1, 20], aplica: (c) => c.trabalhadores > 0, aplicaDesc: 'com trabalhadores', fonte: FSS + ': dia 10 a 20 do mês seguinte', confirmado: true, agosto: [7, 31] },
  { id: 'dmis', nome: 'Declaração mensal de Imposto do Selo', due: [1, 20], aplica: (c) => !!c.selo, aplicaDesc: 'sujeito a imposto do selo', fonte: FPF + ': Imposto do Selo, DMIS (e pagamento, quadro de pagamentos)', confirmado: true, agosto: [7, 31] },
  { id: 'm30', nome: 'Modelo 30 (rendimentos de não residentes)', due: [2, 0], aplica: (c) => !!c.nao_res, aplicaDesc: 'paga rendimentos a não residentes', fonte: FPF + ': IRS-IRC, declaração mod. 30 (último dia do 2.º mês: por validar)', confirmado: true },
  { id: 'fecho', nome: 'Fecho contabilístico mensal (prazo interno)', due: [1, 15], aplica: (c) => c.contab === 'Organizada', aplicaDesc: 'contabilidade organizada', fonte: 'Prazo interno do gabinete, não legal', confirmado: true },
  { id: 'pc1', nome: 'IRC, 1.º pagamento por conta', due: [0, 31], aplica: (c, m) => m === 6 && c.tipo === 'Coletiva', aplicaDesc: 'coletivas, julho', fonte: FPP + ': IRC, pagamentos por conta (31 jul, 30 set, 15 dez; meses por validar no CIRC art. 104.º)', confirmado: true },
  { id: 'pc2', nome: 'IRC, 2.º pagamento por conta', due: [0, 30], aplica: (c, m) => m === 8 && c.tipo === 'Coletiva', aplicaDesc: 'coletivas, setembro', fonte: FPP + ': IRC, pagamentos por conta', confirmado: true },
  { id: 'pc3', nome: 'IRC, 3.º pagamento por conta', due: [0, 15], aplica: (c, m) => m === 11 && c.tipo === 'Coletiva', aplicaDesc: 'coletivas, dezembro', fonte: FPP + ': IRC, pagamentos por conta', confirmado: true },
  { id: 'ies', nome: 'IES (informação empresarial simplificada)', due: [0, 15], aplica: (c, m) => m === 6 && c.tipo === 'Coletiva', aplicaDesc: 'coletivas, 15 de julho (mês por validar)', fonte: FPF + ': IRS-IRC-IVA, informação empresarial e simplificada (dia 15; mês não legível na extração)', confirmado: true },
  { id: 'mod22', nome: 'Modelo 22 de IRC', due: [0, 31], aplica: (c, m) => m === 4 && c.tipo === 'Coletiva', aplicaDesc: 'coletivas, maio', fonte: 'Quadro 2026 indica dia 30 com prorrogação por despacho; prazo legal e mês NÃO CONFIRMADOS', confirmado: false },
  { id: 'mod3', nome: 'Modelo 3 de IRS', due: [0, 30], aplica: (c, m) => m === 5 && c.tipo === 'Singular', aplicaDesc: 'singulares', fonte: 'Quadro 2026 indica dia 30; mês NÃO CONFIRMADO', confirmado: false },
  { id: 'rcbe', nome: 'RCBE (confirmação anual)', due: [0, 0], aplica: () => false, aplicaDesc: 'não definida', fonte: 'Fontes contraditórias (15 jul, 31 mar, 31 dez); NÃO CONFIRMADO', confirmado: false },
];
// Versão da regra: muda se o prazo, a aplicabilidade ou a fonte mudarem, o que invalida a aprovação anterior.
export const versaoRegra = (r) => `${r.due.join(',')}|${r.agosto ? r.agosto.join(',') : ''}|${r.aplicaDesc}|${r.confirmado ? 1 : 0}|${r.fonte}`;
const TRANSICOES = { pe: ['ad', 'ex', 'bl', 'na'], ad: ['pe', 'ex', 'bl', 'na'], ex: ['ad', 'rv', 'bl'], rv: ['ex', 'ps', 'bl'], ps: ['ex', 'su', 'bl'], su: ['ex', 'ok'], ok: ['ex'], bl: ['prev'], na: ['pe'] };
const exigeMotivo = (de, para) => para === 'bl' || para === 'na' || de === 'na' || (para === 'ex' && ['rv', 'ps', 'su', 'ok'].includes(de));
const destinos = (st, prev) => (TRANSICOES[st] || []).map((d) => d === 'prev' ? prev : d).filter(Boolean);

const iso = (d) => d.toISOString().slice(0, 10);
const somaDias = (d, n) => new Date(d.getTime() + n * 86400000);

// Feriados nacionais (sem municipais). Páscoa pelo algoritmo gregoriano.
export function feriados(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, mm = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * mm + 114) / 31), dia = ((h + l - 7 * mm + 114) % 31) + 1;
  const pascoa = new Date(Date.UTC(y, mes - 1, dia));
  const fixos = ['01-01', '04-25', '05-01', '06-10', '08-15', '10-05', '11-01', '12-01', '12-08', '12-25'].map((x) => `${y}-${x}`);
  return new Set([...fixos, iso(somaDias(pascoa, -2)), iso(pascoa), iso(somaDias(pascoa, 60))]);
}
// Se o dia não for útil (fim de semana ou feriado), o prazo passa para o dia útil seguinte.
export function diaUtilSeguinte(s) {
  let d = new Date(s + 'T00:00:00Z');
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6 || feriados(d.getUTCFullYear()).has(iso(d))) d = somaDias(d, 1);
  return iso(d);
}
export function prazo(ob, y, m) {
  const [mais, dia] = ob.due;
  let d = dia === 0 ? new Date(Date.UTC(y, m + mais + 1, 0)) : new Date(Date.UTC(y, m + mais, dia));
  // Prazos que caem em agosto passam para a data da regra de agosto (ver OBRIGACOES-REGRAS.md).
  if (ob.agosto && d.getUTCMonth() === 7) d = new Date(Date.UTC(d.getUTCFullYear(), ob.agosto[0], ob.agosto[1]));
  return diaUtilSeguinte(iso(d));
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
    if (!ob.confirmado) continue;
    const id = idObr(y, m, c.id, ob.id);
    if (tem.has(id) || !ob.aplica(c, m)) continue;
    const p = prazo(ob, y, m);
    novas.push(db.prepare('INSERT OR IGNORE INTO obrigacoes (id,cliente,def,ano,mes,estado,prazo,interno,responsavel) VALUES (?,?,?,?,?,?,?,?,?)')
      .bind(id, c.id, ob.id, y, m, 'pe', p, menosDias(p, 3), ob.id === 'fecho' ? c.cc : c.tc));
  }
  for (let i = 0; i < novas.length; i += 90) await db.batch(novas.slice(i, i + 90));
  return novas.length;
}

// O que o contabilista deve conferir em cada prazo (docs/OBRIGACOES-REGRAS.md). Fora da versão: mudar o texto não invalida a aprovação.
const MES_PPC = 'Conferir o mês no CIRC, artigo 104.º.';
const DUVIDAS = { pc1: MES_PPC, pc2: MES_PPC, pc3: MES_PPC, ies: 'Conferir o mês: não ficou legível na fonte.', m30: 'Conferir o último dia do 2.º mês seguinte.', ivap: 'Conferir o prazo de agosto (25 de setembro).' };
// Estado das regras: "validada" só com aprovação registada para a versão atual da regra; caso contrário "por validar".
export async function estadoRegras(db) {
  const { results } = await db.prepare('SELECT v.regra, v.versao, v.validado_em, v.nota, u.nome FROM obrigacoes_regras_validacao v JOIN utilizadores u ON u.id = v.validado_por').all();
  const ap = new Map(results.map((r) => [r.regra + '\u0000' + r.versao, r]));
  return OBRIGACOES.map((r) => {
    const v = r.confirmado ? ap.get(r.id + '\u0000' + versaoRegra(r)) : null;
    return { id: r.id, nome: r.nome, prazo: r.due, agosto: r.agosto || null, duvida: DUVIDAS[r.id] || '', aplica: r.aplicaDesc, fonte: r.fonte, confirmado: r.confirmado, estado: v ? 'validada' : 'por validar',
      validadoPor: v ? v.nome : null, validadoEm: v ? new Date(v.validado_em).toISOString() : null, nota: v ? v.nota : '' };
  });
}

// Só SG ou AF (a Beatriz, administrativa, é a validadora designada) aprovam, e só regras com fonte confirmada; a aprovação fica ligada à versão da regra e é auditada.
export async function validarRegra(db, sessao, id, nota = '') {
  exigir(sessao, 'obrigacoes.regras', 'Sem permissão para validar regras.');
  const r = OBRIGACOES.find((x) => x.id === id);
  if (!r) throw new Falha(404, 'Regra desconhecida.');
  if (!r.confirmado) throw new Falha(422, 'Esta regra não tem fonte confirmada e não pode ser validada.');
  if (typeof nota !== 'string' || nota.length > 300) throw new Falha(400, 'Verifique o comprimento dos campos.');
  await db.prepare('INSERT OR IGNORE INTO obrigacoes_regras_validacao (regra,versao,validado_por,validado_em,nota) VALUES (?,?,?,?,?)').bind(r.id, versaoRegra(r), sessao.id, Date.now(), nota.trim()).run();
  await auditar(db, sessao.id, 'obrigacoes.regra_validada', 'regra', r.id, {});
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
  const r = await db.prepare('UPDATE clientes SET regime_por_definir = 0 WHERE id = ? AND regime_por_definir = 1').bind(clienteId).run();
  if (!r.meta.changes) throw new Falha(404, 'Cliente sem pendência de regime.');
  await auditar(db, sessao.id, 'obrigacoes.regime_confirmado', 'cliente', clienteId, {});
  return { ok: true };
}

const evento = (e) => ({ y: e.ano, m: e.mes, c: e.cliente, o: e.def, from: e.de, st: e.para, prev: e.prev, evid: e.evid, motivo: e.motivo, comentario: e.comentario,
  tipo: e.tipo, role: e.perfil, evidAnterior: e.evid_anterior, prevAnterior: e.prev_anterior, actor: e.nome, at: new Date(e.em).toISOString(), ver: e.ver });

export async function periodo(db, sessao, y, m) {
  await gerarPeriodo(db, y, m);
  const { results: cl } = await db.prepare('SELECT id,cc,tc FROM clientes').all();
  const visiveis = new Set(cl.filter((c) => podeLer(sessao, c)).map((c) => c.id));
  const { results } = await db.prepare('SELECT * FROM obrigacoes WHERE ano = ? AND mes = ?').bind(y, m).all();
  const linhas = new Map();
  for (const o of results) {
    if (!visiveis.has(o.cliente)) continue;
    if (!linhas.has(o.cliente)) linhas.set(o.cliente, { c: o.cliente, celulas: {} });
    linhas.get(o.cliente).celulas[o.def] = { st: o.estado, prev: o.prev, due: o.prazo, internal: o.interno, owner: o.responsavel, evid: o.evid, note: o.nota, ver: o.ver };
  }
  const { results: ev } = await db.prepare(`SELECT e.*, o.ano, o.mes, o.cliente, o.def, u.nome FROM obrigacoes_eventos e JOIN obrigacoes o ON o.id = e.obrigacao
    JOIN utilizadores u ON u.id = e.utilizador WHERE o.ano = ? AND o.mes = ? ORDER BY e.id`).bind(y, m).all();
  const regras = await estadoRegras(db); const rv = new Map(regras.map((r) => [r.id, r.estado]));
  for (const l of linhas.values()) for (const [k, cel] of Object.entries(l.celulas)) cel.regra = rv.get(k) || 'por validar';
  return { y, m, regras, pendencias: await pendencias(db, sessao), linhas: [...linhas.values()], eventos: ev.filter((e) => visiveis.has(e.cliente)).map(evento) };
}

const texto = (v, max) => { if (v == null) return ''; if (typeof v !== 'string' || v.length > max) throw new Falha(400, 'Verifique o comprimento dos campos.'); return v.trim(); };

export async function alterar(db, sessao, pedidos) {
  exigir(sessao, 'obrigacoes.editar', 'O seu cargo tem acesso só de leitura.');
  if (!Array.isArray(pedidos) || !pedidos.length || pedidos.length > 100) throw new Falha(400, 'Indique as obrigações a alterar.');
  const agora = Date.now(); const stmts = []; const saida = [];
  for (const p of pedidos) if (!p || typeof p !== 'object' || !periodoOk(p.y, p.m)) throw new Falha(400, 'Pedido inválido.');
  for (const k of new Set(pedidos.map((p) => p.y * 12 + p.m))) await gerarPeriodo(db, Math.floor(k / 12), k % 12);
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
    if (!undo && (tipo === 'comentario' ? st !== o.estado : !destinos(o.estado, o.prev).includes(st))) throw new Falha(422, 'Esta alteração não é permitida no estado atual.');
    if (tipo === 'estado' && exigeMotivo(o.estado, st) && !motivo) throw new Falha(422, 'Indique o motivo da transição.');
    // Cada submissão pede a sua referência; a de um ciclo anterior não serve (RD-QA-01 A-1).
    if (tipo === 'estado' && st === 'su' && !texto(p.evid, 200)) throw new Falha(422, 'Indique a referência do comprovativo.');
    const prev = undo ? anterior.prev_anterior : st === 'bl' ? (o.estado === 'bl' ? o.prev : o.estado) : null;
    const ver = o.ver + 1;
    // O evento só entra se a versão ainda for a lida: a subconsulta devolve NULL e viola o NOT NULL, o que desfaz o lote todo.
    stmts.push(db.prepare(`INSERT INTO obrigacoes_eventos (obrigacao,ver,em,utilizador,perfil,tipo,de,para,prev,evid,motivo,comentario,evid_anterior,prev_anterior)
      VALUES ((SELECT id FROM obrigacoes WHERE id = ? AND ver = ?),?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(o.id, o.ver, ver, agora, sessao.id, rotuloAutor(sessao), tipo, o.estado, st, prev, evid, motivo, comentario, o.evid || '', o.prev));
    stmts.push(db.prepare('UPDATE obrigacoes SET estado = ?, prev = ?, evid = ?, ver = ver + 1 WHERE id = ? AND ver = ?').bind(st, prev, evid, o.id, o.ver));
    saida.push({ y: p.y, m: p.m, c: p.c, o: p.o, from: o.estado, st, prev, evid, motivo, comentario, tipo, role: rotuloAutor(sessao), evidAnterior: o.evid || '', prevAnterior: o.prev,
      actor: sessao.nome, at: new Date(agora).toISOString(), ver });
  }
  try { await db.batch(stmts); } catch (e) {
    if (/NOT NULL/i.test(String(e.message))) throw new Falha(409, 'A obrigação foi alterada. Reveja o estado e tente novamente.');
    throw e;
  }
  await auditar(db, sessao.id, 'obrigacoes.alteradas', 'obrigacao', null, { total: saida.length });
  return saida;
}
