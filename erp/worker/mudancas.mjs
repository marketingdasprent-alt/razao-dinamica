// Efeitos de editar um cliente no trabalho existente (RD-FLUXOS-01, B06 a B08): enquadramento, responsáveis, suspensão e retoma.
// A prévia e a gravação usam o mesmo plano; a marca do plano garante que a pessoa confirma exatamente o que viu.
import { Falha, sha256 } from './util.mjs';
import { tem, carregarAcesso, rotuloAutor } from './permissoes.mjs';
import { OBRIGACOES } from './obrigacoes-regras.mjs';
import { FISCAIS, refDe, emVigor, emFalta, inserir, mesesDoCliente } from './geracao.mjs';
import { fecharTodos } from './obrigacoes.mjs';

const REGRA = new Map(OBRIGACOES.map((o) => [o.id, o]));
const POR_SUBMETER = ['pe', 'ex', 'rv', 'ps'];
const MOTIVOS = ['Pausa', 'Saída do gabinete'];
const MESES = Array.from({ length: 12 }, (_, m) => m);
const mesOk = (v) => typeof v === 'string' && /^20\d{2}-(0[1-9]|1[0-2])$/.test(v);
const lista = (v) => Array.isArray(v) ? v.filter((x) => typeof x === 'string') : null;
const mesPt = (ref) => ref.slice(5) + '/' + ref.slice(0, 4);

const OBR = `SELECT o.*, (SELECT e.tipo || ':' || e.para FROM obrigacoes_eventos e WHERE e.obrigacao = o.id AND e.tipo <> 'comentario' ORDER BY e.id DESC LIMIT 1) AS ultimo,
  (EXISTS (SELECT 1 FROM pedidos p WHERE p.obrigacao = o.id) OR EXISTS (SELECT 1 FROM tarefas t WHERE t.obrigacao = o.id) OR EXISTS (SELECT 1 FROM impedimentos i WHERE i.obrigacao = o.id)
    OR EXISTS (SELECT 1 FROM obrigacoes_eventos e WHERE e.obrigacao = o.id AND e.tipo = 'comentario')) AS trabalho
  FROM obrigacoes o WHERE o.cliente = ? AND o.def <> 'fecho' ORDER BY o.ano, o.mes, o.prazo, o.def`;
const ENQ = 'INSERT INTO clientes_enquadramento (cliente,desde,tipo,regime,trabalhadores,contab,intracom,selo,nao_res,autor,em) VALUES (?,?,?,?,?,?,?,?,?,?,?)';

// "antes" é a linha atual; "c" são os valores novos já validados e recebe aqui os campos que dependem das decisões.
export async function planear(db, sessao, antes, c, mudanca) {
  const agora = Date.now(), faltam = [], stmts = [], eventos = [];
  const pede = { enquadramento: false, transferencia: false, suspensao: false, retoma: false };
  const { results: obr } = await db.prepare(OBR).bind(antes.id).all();
  for (const o of obr) o.ref = refDe(o.ano * 12 + o.mes);
  const { results: hist } = await db.prepare('SELECT * FROM clientes_enquadramento WHERE cliente = ? ORDER BY id').bind(antes.id).all();
  const plano = { criar: [], na: [], repor: [], decidir: [], entregues: [], mantemNa: [], transferir: { obrigacoes: [], tarefas: [], impedimentos: [] },
    suspender: { abertas: [], pedidos: [], recebidos: [], tarefas: [], portal: 0 }, retomar: { portal: 0 } };
  const item = (o, extra = {}) => ({ id: o.id, o: o.def, y: o.ano, m: o.mes, st: o.estado, ...extra });
  const verAntes = new Map(obr.map((o) => [o.id, o.ver]));

  // Cada passo gera o seu evento, com a versão como guarda: se alguém mexer entretanto, o lote inteiro é desfeito.
  const mexer = (o, muda, tipo, motivo) => {
    const de = o.estado; Object.assign(o, muda);
    eventos.push(db.prepare(`INSERT INTO obrigacoes_eventos (obrigacao,ver,em,utilizador,perfil,tipo,de,para,evid,motivo,evid_anterior)
      VALUES ((SELECT id FROM obrigacoes WHERE id = ? AND ver = ?),?,?,?,?,?,?,?,?,?,?)`)
      .bind(o.id, o.ver, o.ver + 1, agora, sessao.id, rotuloAutor(sessao), tipo, de, o.estado, o.evid || '', motivo, o.evid || ''),
    db.prepare('UPDATE obrigacoes SET estado = ?, responsavel = ?, decidir = ?, ver = ver + 1 WHERE id = ? AND ver = ?').bind(o.estado, o.responsavel, o.decidir, o.id, o.ver));
    o.ver++; o.mexida = true;
  };
  const paraNa = (o, tipo, motivo) => { mexer(o, { estado: 'na', decidir: '' }, tipo, motivo); eventos.push(fecharTodos(db, o.id, sessao.id, agora)); };

  /* Enquadramento (B06) */
  // Regime por definir: ao escolher um, vale desde o início, porque o anterior nunca foi confirmado.
  const resolve = antes.regime_por_definir === 1 && c.regime !== antes.regime;
  c.regime_por_definir = antes.regime_por_definir && !resolve ? 1 : 0;
  if (!hist.length) {
    hist.push({ ...antes, desde: '' });
    stmts.push(db.prepare(ENQ).bind(antes.id, '', ...FISCAIS.map((k) => antes[k]), null, agora));
  }
  if (resolve) {
    for (const h of hist) h.regime = c.regime;
    stmts.push(db.prepare('UPDATE clientes_enquadramento SET regime = ? WHERE cliente = ?').bind(c.regime, antes.id));
  }
  const referencia = { ...antes, regime: resolve ? c.regime : antes.regime, regime_por_definir: c.regime_por_definir };
  const novo = { ...antes, ...c };
  pede.enquadramento = OBRIGACOES.some((r) => !r.parada && MESES.some((m) => !!r.aplica(referencia, m) !== !!r.aplica(novo, m)));
  const desde = mudanca.desde;
  if (pede.enquadramento && !mesOk(desde)) faltam.push('desde');
  else if (pede.enquadramento) {
    hist.push({ ...novo, desde });
    stmts.push(db.prepare(ENQ).bind(antes.id, desde, ...FISCAIS.map((k) => c[k]), sessao.id, agora));
    const porque = 'alteração de enquadramento a partir de ' + mesPt(desde) + '.';
    for (const o of obr) {
      if (o.ref < desde) continue;
      if (REGRA.get(o.def)?.aplica(emVigor(novo, hist, o.ref), o.mes)) {
        if (o.estado === 'na' && o.ultimo === 'enquadramento:na') { plano.repor.push(item(o)); mexer(o, { estado: 'pe' }, 'enquadramento', 'Volta a aplicar-se: ' + porque); }
        else if (o.estado === 'na') plano.mantemNa.push(item(o));
        else if (o.decidir) mexer(o, { decidir: '' }, 'enquadramento', 'Volta a aplicar-se: ' + porque);
      } else if (o.estado === 'pe' && !o.trabalho && !o.decidir) { plano.na.push(item(o)); paraNa(o, 'enquadramento', 'Deixou de se aplicar: ' + porque); }
      else if (POR_SUBMETER.includes(o.estado)) { plano.decidir.push(item(o)); mexer(o, { decidir: 'Deixou de se aplicar: ' + porque }, 'enquadramento', 'Decidir se se mantém: ' + porque); }
      else if (o.estado !== 'na') plano.entregues.push(item(o));
    }
  }

  /* Retoma (B08): antes de gerar, porque muda o primeiro mês a tratar */
  c.ultimo_mes = antes.ultimo_mes; c.suspenso_motivo = antes.suspenso_motivo;
  if (antes.estado === 'Suspenso' && c.estado !== 'Suspenso') {
    pede.retoma = true; c.ultimo_mes = ''; c.suspenso_motivo = '';
    plano.retomar.portal = (await db.prepare('SELECT COUNT(*) AS n FROM portal_utilizadores WHERE cliente = ? AND fechada_suspensao = 1').bind(antes.id).first()).n;
    if (mesOk(mudanca.retoma)) {
      c.primeiro_mes = mudanca.retoma;
      for (const o of obr) {
        if (o.ref < mudanca.retoma || o.estado !== 'na' || o.ultimo !== 'suspensao:na' || !REGRA.get(o.def)?.aplica(emVigor({ ...novo, ...c }, hist, o.ref), o.mes)) continue;
        plano.mantemNa = plano.mantemNa.filter((x) => x.id !== o.id);
        plano.repor.push(item(o)); mexer(o, { estado: 'pe' }, 'suspensao', 'Cliente reativado a partir de ' + mesPt(mudanca.retoma) + '.');
      }
      stmts.push(db.prepare('UPDATE portal_utilizadores SET ativo = ?, fechada_suspensao = 0 WHERE cliente = ? AND fechada_suspensao = 1').bind(mudanca.reabrirPortal === true ? 1 : 0, antes.id));
    } else faltam.push('retoma');
  }

  /* Suspensão (B08) */
  if (antes.estado !== 'Suspenso' && c.estado === 'Suspenso') {
    pede.suspensao = true;
    const motivo = MOTIVOS.includes(mudanca.motivo) ? mudanca.motivo : '', ultimo = mesOk(mudanca.ultimoMes) ? mudanca.ultimoMes : '';
    const nota = typeof mudanca.nota === 'string' ? mudanca.nota.trim().slice(0, 300) : '';
    if (!motivo) faltam.push('motivo');
    if (!ultimo) faltam.push('ultimoMes');
    c.ultimo_mes = ultimo; c.suspenso_motivo = motivo + (nota ? ': ' + nota : '');
    const escolha = lista(mudanca.naoAplicavel);
    for (const o of obr.filter((x) => POR_SUBMETER.includes(x.estado))) {
      // Sem escolha da pessoa, propõe terminar o que é até ao último mês e retirar o que vem depois.
      const sai = escolha ? escolha.includes(o.id) : !!ultimo && o.ref > ultimo;
      plano.suspender.abertas.push(item(o, { na: sai }));
      if (sai) paraNa(o, 'suspensao', 'Cliente suspenso: ' + c.suspenso_motivo);
    }
    const termina = new Set(obr.filter((o) => !['na', 'ok'].includes(o.estado)).map((o) => o.id));
    const { results: ped } = await db.prepare("SELECT id, titulo, estado, obrigacao, ver FROM pedidos WHERE cliente = ? AND estado IN ('aberto','recebido') ORDER BY prazo, id").bind(antes.id).all();
    for (const p of ped) {
      // O cliente já entregou: alguém tem de conferir, por isso não se cancela.
      if (p.estado === 'recebido') { plano.suspender.recebidos.push({ id: p.id, titulo: p.titulo }); continue; }
      if (termina.has(p.obrigacao)) continue;
      plano.suspender.pedidos.push({ id: p.id, titulo: p.titulo, ver: p.ver });
      stmts.push(db.prepare("UPDATE pedidos SET estado = CASE WHEN ver = ? THEN 'cancelado' END, ver = ver + 1, atualizado_em = ? WHERE id = ?").bind(p.ver, agora, p.id),
        db.prepare("INSERT INTO auditoria (em,utilizador,acao,entidade,entidade_id,detalhe) VALUES (?,?,'pedido.estado','pedido',?,?)")
          .bind(agora, sessao.id, p.id, JSON.stringify({ cliente: antes.id, de: 'aberto', para: 'cancelado', motivo: 'Cliente suspenso: ' + c.suspenso_motivo })));
    }
    plano.suspender.tarefas = (await db.prepare("SELECT id, titulo FROM tarefas WHERE cliente = ? AND estado <> 'Concluída' ORDER BY prazo, id").bind(antes.id).all()).results;
    plano.suspender.portal = (await db.prepare('SELECT COUNT(*) AS n FROM portal_utilizadores WHERE cliente = ? AND ativo = 1').bind(antes.id).first()).n;
    if (mudanca.manterPortal !== true) stmts.push(
      db.prepare('DELETE FROM portal_sessoes WHERE utilizador IN (SELECT id FROM portal_utilizadores WHERE cliente = ?)').bind(antes.id),
      db.prepare('UPDATE portal_utilizadores SET ativo = 0, fechada_suspensao = 1 WHERE cliente = ? AND ativo = 1').bind(antes.id));
  }

  /* Responsáveis (B07) */
  if (c.tc !== antes.tc || c.cc !== antes.cc) {
    const para = (p) => p === antes.tc && c.tc !== antes.tc ? c.tc : p === antes.cc && c.cc !== antes.cc ? c.cc : null;
    const { results: pessoas } = await db.prepare('SELECT id, nome, cargo, ativo FROM utilizadores WHERE id IN (?,?,?,?)').bind(antes.tc, antes.cc, c.tc, c.cc).all();
    const P = new Map(pessoas.map((p) => [p.id, p])), fica = lista(mudanca.manter) || [];
    // Devolve quem recebe, ou null se o item não é de quem saiu ou se a pessoa o desmarcou.
    const entra = (grupo, linha, dono) => {
      const d = para(dono); if (!d || d === dono) return null;
      const passa = !fica.includes(linha.id);
      if (!passa && !P.get(dono).ativo) throw new Falha(422, `${P.get(dono).nome} tem a conta desativada: o trabalho tem de passar para outra pessoa.`);
      grupo.push({ ...linha, de: dono, para: d, passa });
      return passa ? d : null;
    };
    for (const o of obr) {
      if (['ok', 'na'].includes(o.estado)) continue;
      const de = o.responsavel, d = entra(plano.transferir.obrigacoes, item(o), de);
      if (d) mexer(o, { responsavel: d }, 'transferencia', `Responsável: de ${P.get(de).nome} para ${P.get(d).nome}.`);
    }
    const { results: tar } = await db.prepare("SELECT id, titulo, responsavel, ver FROM tarefas WHERE cliente = ? AND estado <> 'Concluída' ORDER BY prazo, id").bind(antes.id).all();
    for (const t of tar) {
      const d = entra(plano.transferir.tarefas, { id: t.id, titulo: t.titulo, ver: t.ver }, t.responsavel);
      if (!d) continue;
      if (!tem(await carregarAcesso(db, P.get(d)), 'tarefas.editar')) throw new Falha(422, `${P.get(d).nome} não pode receber tarefas com o cargo atual.`);
      stmts.push(db.prepare("INSERT INTO tarefas_eventos (tarefa,ver,em,utilizador,tipo,antes,depois) VALUES ((SELECT id FROM tarefas WHERE id = ? AND ver = ?),?,?,?,'editada',?,?)")
        .bind(t.id, t.ver, t.ver + 1, agora, sessao.id, JSON.stringify({ responsavel: t.responsavel }), JSON.stringify({ responsavel: d })),
      db.prepare('UPDATE tarefas SET responsavel = ?, ver = ver + 1, atualizado_em = ? WHERE id = ? AND ver = ?').bind(d, agora, t.id, t.ver));
    }
    const { results: imp } = await db.prepare('SELECT i.id, i.motivo, i.resolve, i.obrigacao FROM impedimentos i JOIN obrigacoes o ON o.id = i.obrigacao WHERE o.cliente = ? AND i.fechado_em IS NULL ORDER BY i.aberto_em, i.id').bind(antes.id).all();
    const fechadas = new Set(obr.filter((o) => o.estado === 'na').map((o) => o.id));
    for (const i of imp) {
      if (fechadas.has(i.obrigacao)) continue;
      const d = entra(plano.transferir.impedimentos, { id: i.id, titulo: i.motivo }, i.resolve);
      if (d) stmts.push(db.prepare('UPDATE impedimentos SET resolve = ? WHERE id = ? AND fechado_em IS NULL').bind(d, i.id));
    }
    pede.transferencia = Object.values(plano.transferir).some((l) => l.length > 0);
  }

  /* Obrigações em falta, com o enquadramento de cada mês */
  const final = { ...novo, ...c }, decide = Object.values(pede).some(Boolean), gerado = decide && !faltam.length;
  if (gerado) {
    const novas = emFalta(final, hist, new Set(obr.map((o) => o.id)), mesesDoCliente(final));
    plano.criar = novas.map((n) => ({ id: n.id, o: n.o, y: n.y, m: n.m }));
    for (let i = 0; i < novas.length; i += 1000) stmts.push(inserir(db, novas.slice(i, i + 1000)));
    stmts.push(db.prepare('DELETE FROM geracao_falhas WHERE cliente = ?').bind(antes.id));
  }
  // Inclui as versões: qualquer mexida no trabalho entre a prévia e a confirmação muda a marca.
  const marca = await sha256(JSON.stringify([antes.ver, plano, obr.filter((o) => o.mexida).map((o) => [o.id, verAntes.get(o.id)])]));
  const resumo = !decide ? {} : { ...(pede.enquadramento ? { desde } : {}), ...(pede.suspensao ? { motivo: c.suspenso_motivo, ultimo_mes: c.ultimo_mes } : {}), ...(pede.retoma ? { retoma: c.primeiro_mes } : {}),
    criadas: plano.criar.length, nao_aplicaveis: plano.na.length + plano.suspender.abertas.filter((o) => o.na).length, transferidos: Object.values(plano.transferir).flat().filter((x) => x.passa).length };
  return { pede, faltam, plano, marca, resumo, gerado, stmts: [...eventos, ...stmts] };
}
