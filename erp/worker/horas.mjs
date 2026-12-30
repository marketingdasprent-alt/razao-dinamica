import { Falha } from './util.mjs';
import { registoAuditoria, registoAuditoriaSeAlterou, lote, SEM_EFEITO } from './auth.mjs';
import { podeLer } from './clientes.mjs';
import { tem, exigir } from './permissoes.mjs';
import { visivel as tarefaVisivel } from './tarefas.mjs';

export const ATIVIDADES = ['Lançamentos', 'Reconciliação', 'Salários', 'IVA', 'Atendimento', 'Fecho', 'Formação', 'Outra'];
const ID = /^H-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const DIA = /^20\d{2}-\d{2}-\d{2}$/;
const JANELA_DIAS = 62;
const MIN_S = 0.001, MAX_S = 43200;
const FUSO = 'Europe/Lisbon';

const diaValido = (s) => DIA.test(s) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
// Dia civil no fuso do gabinete (a sessão das 23:30 UTC de inverno é desse dia, a de verão já é do seguinte).
const diaEm = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
// Parte um intervalo (ms) pelos dias de Lisboa: { 'AAAA-MM-DD': segundos }. Passa a meia-noite local, mesmo com mudança de hora.
export function partirPorDia(inicio, fim) {
  const out = {}; let cur = inicio;
  while (cur < fim) {
    const d = diaEm(cur); let lo = cur, hi = fim;
    if (diaEm(fim) !== d) { // procura o primeiro instante do dia seguinte
      lo = cur; hi = fim;
      while (hi - lo > 1) { const m = Math.floor((lo + hi) / 2); if (diaEm(m) === d) lo = m; else hi = m; }
      hi = lo + 1;
    }
    out[d] = (out[d] || 0) + (hi - cur) / 1000; cur = hi;
  }
  return out;
}
const somarDias = (a, b) => { const r = { ...a }; for (const [d, s] of Object.entries(b)) r[d] = (r[d] || 0) + s; return r; };
const lerDias = (c) => { try { return JSON.parse(c?.dias || '{}') || {}; } catch { return {}; } };
// Dias do cronómetro até agora (inclui o troço em curso). O que não está repartido (antigos, arredondamentos) fica no dia em que começou.
const diasAte = (c, agora) => {
  let d = lerDias(c); if (c.iniciado_em != null) d = somarDias(d, partirPorDia(c.iniciado_em, Math.max(c.iniciado_em, agora)));
  return d;
};
const repartir = (c, agora) => {
  const total = Math.round(decorrido(c, agora) * 1000) / 1000; const d = diasAte(c, agora);
  const resto = total - Object.values(d).reduce((a, b) => a + b, 0);
  if (Math.abs(resto) > 0.0005) { const k = diaEm(c.criado_em); d[k] = (d[k] || 0) + resto; }
  let linhas = Object.entries(d).map(([dia, s]) => [dia, Math.round(s * 1000) / 1000]).filter(([, s]) => s > 0);
  // Troços mais pequenos que o mínimo juntam-se ao maior dia.
  linhas.sort((a, b) => b[1] - a[1]);
  const mais = linhas.filter(([, s]) => s < MIN_S);
  linhas = linhas.filter(([, s]) => s >= MIN_S);
  if (!linhas.length) linhas = [[diaEm(c.criado_em), total]]; else if (mais.length) linhas[0][1] += mais.reduce((a, [, s]) => a + s, 0);
  const soma = linhas.reduce((a, [, s]) => a + s, 0); linhas[0][1] = Math.round((linhas[0][1] + total - soma) * 1000) / 1000;
  return linhas;
};
const paraFront = (h) => ({ id: h.id, user: h.utilizador, client: h.cliente, task: h.tarefa ?? null, activity: h.atividade, date: h.dia, h: h.segundos / 3600, seconds: h.segundos, billable: !!h.faturavel, note: h.nota, origin: h.origem, versao: h.ver ?? 1, registadoEm: h.criado_em ?? null });

// Clientes cujas horas o cargo vê além das suas: nenhum sem horas.consultar_equipa; senão o âmbito do cargo. null = todos.
async function carteiraDe(db, sessao) {
  if (!tem(sessao, 'horas.consultar_equipa')) return new Set();
  if (sessao.ambito === 'todos') return null;
  const { results: cl } = await db.prepare('SELECT id,cc,tc FROM clientes').all();
  return new Set(cl.filter((c) => podeLer(sessao, c)).map((c) => c.id));
}

export async function listar(db, sessao, de, ate, utilizador = '') {
  if (!diaValido(de) || !diaValido(ate) || de > ate || (Date.parse(ate) - Date.parse(de)) / 86400000 > 400) throw new Falha(400, 'Indique um intervalo de datas válido.');
  if (typeof utilizador !== 'string' || utilizador.length > 64) throw new Falha(400, 'Utilizador inválido.');
  const { results } = utilizador
    ? await db.prepare('SELECT * FROM horas WHERE dia BETWEEN ? AND ? AND utilizador = ? ORDER BY dia DESC, criado_em DESC').bind(de, ate, utilizador).all()
    : await db.prepare('SELECT * FROM horas WHERE dia BETWEEN ? AND ? ORDER BY dia DESC, criado_em DESC').bind(de, ate).all();
  const carteira = await carteiraDe(db, sessao);
  if (!carteira) return results.map(paraFront);
  // CC vê o seu tempo e o da sua carteira; TC só o próprio.
  return results.filter((h) => h.utilizador === sessao.id || (h.cliente && carteira.has(h.cliente))).map(paraFront);
}

// Totais agregados de um cliente ou de uma tarefa visíveis ao perfil (todas as pessoas).
export async function totais(db, sessao, { cliente, tarefa }) {
  if (tarefa) {
    const t = await tarefaVisivel(db, sessao, tarefa);
    return { tarefa: t.id, segundos: (await db.prepare('SELECT COALESCE(SUM(segundos),0) AS s FROM horas WHERE tarefa = ?').bind(t.id).first()).s };
  }
  const c = cliente ? await db.prepare('SELECT id,cc,tc FROM clientes WHERE id = ?').bind(cliente).first() : null;
  if (!c || !podeLer(sessao, c)) throw new Falha(404, 'Cliente indisponível.');
  return { cliente: c.id, segundos: (await db.prepare('SELECT COALESCE(SUM(segundos),0) AS s FROM horas WHERE cliente = ?').bind(c.id).first()).s };
}

// Cliente e tarefa do registo: a tarefa manda no cliente (não se aceita um cliente diferente do da tarefa).
async function destino(db, sessao, client, task) {
  if (task) {
    const t = await tarefaVisivel(db, sessao, task);
    if (client && client !== t.cliente) throw new Falha(422, 'O cliente não corresponde ao da tarefa.');
    return { cliente: t.cliente, tarefa: t.id };
  }
  if (!client) return { cliente: null, tarefa: null };
  const c = await db.prepare('SELECT id,cc,tc FROM clientes WHERE id = ?').bind(String(client)).first();
  if (!c || !podeLer(sessao, c)) throw new Falha(404, 'Cliente indisponível.');
  return { cliente: c.id, tarefa: null };
}

export async function registar(db, sessao, p, hoje = new Date()) {
  exigir(sessao, 'horas.registar', 'O seu cargo não regista horas.');
  if (!p || typeof p.id !== 'string' || !ID.test(p.id)) throw new Falha(400, 'Identificador inválido.');
  if (!ATIVIDADES.includes(p.activity)) throw new Falha(422, 'Escolha uma atividade válida.');
  const segundos = Number(p.seconds);
  if (!Number.isFinite(segundos) || segundos < MIN_S || segundos > MAX_S) throw new Falha(422, 'O tempo deve estar entre 0 segundos (exclusive) e 12 horas.');
  if (!diaValido(p.date)) throw new Falha(422, 'Indique uma data válida.');
  const hojeIso = hoje.toISOString().slice(0, 10);
  if (p.date > diaEm(hoje.getTime())) throw new Falha(422, 'Não é possível registar horas no futuro.');
  if ((Date.parse(hojeIso) - Date.parse(p.date)) / 86400000 > JANELA_DIAS) throw new Falha(422, 'Só é possível registar horas dos últimos ' + JANELA_DIAS + ' dias.');
  const nota = typeof p.note === 'string' ? p.note.trim() : '';
  if (nota.length > 300) throw new Falha(422, 'A nota é demasiado longa.');
  const { cliente, tarefa } = await destino(db, sessao, p.client, p.task);
  const faturavel = cliente && p.billable !== false ? 1 : 0;
  const repetir = (atual) => {
    const igual = atual.utilizador === sessao.id && atual.cliente === cliente && (atual.tarefa ?? null) === tarefa && atual.atividade === p.activity && atual.dia === p.date && atual.segundos === segundos;
    if (!igual) throw new Falha(409, 'Já existe um registo com este identificador.');
    return paraFront(atual); // repetição do mesmo envio
  };
  const atual = await db.prepare('SELECT * FROM horas WHERE id = ?').bind(p.id).first();
  if (atual) return repetir(atual);
  const origem = p.origin === 'manual' ? 'manual' : 'cronometro';
  // Registo e auditoria no mesmo lote: sem rasto não há registo, e a repetição volta a tentar tudo.
  try {
    await db.batch([
      db.prepare('INSERT INTO horas (id,utilizador,cliente,tarefa,atividade,dia,segundos,faturavel,nota,origem,criado_em) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
        .bind(p.id, sessao.id, cliente, tarefa, p.activity, p.date, segundos, faturavel, nota, origem, Date.now()),
      registoAuditoria(db, sessao.id, 'horas.registadas', 'horas', p.id, { cliente, tarefa, segundos, dia: p.date }),
    ]);
  } catch (e) {
    // Outro pedido com o mesmo identificador ganhou entre a leitura e o lote: trata-se como repetição.
    if (!/UNIQUE constraint failed: horas[.]id/i.test(String(e?.message))) throw e;
    const existente = await db.prepare('SELECT * FROM horas WHERE id = ?').bind(p.id).first();
    if (!existente) throw e;
    return repetir(existente);
  }
  return paraFront(await db.prepare('SELECT * FROM horas WHERE id = ?').bind(p.id).first());
}

// Registos próprios (com horas.registar) ou da equipa visível (horas.gerir_equipa).
async function podeMexer(db, sessao, h) {
  if (h.utilizador === sessao.id) return tem(sessao, 'horas.registar');
  if (!tem(sessao, 'horas.gerir_equipa')) return false;
  const vis = await carteiraDe(db, sessao);
  return vis === null || (!!h.cliente && vis.has(h.cliente));
}
// Correção de duração e nota: auditada com antes e depois.
export async function corrigir(db, sessao, p) {
  const h = typeof p?.id === 'string' ? await db.prepare('SELECT * FROM horas WHERE id = ?').bind(p.id).first() : null;
  if (!h) throw new Falha(404, 'Registo indisponível.');
  if (!(await podeMexer(db, sessao, h))) throw new Falha(403, 'Só pode corrigir os seus registos.');
  const segundos = p.seconds === undefined ? h.segundos : Number(p.seconds);
  if (!Number.isFinite(segundos) || segundos < MIN_S || segundos > MAX_S) throw new Falha(422, 'O tempo deve estar entre 0 segundos (exclusive) e 12 horas.');
  const nota = p.note === undefined ? h.nota : typeof p.note === 'string' ? p.note.trim() : null;
  if (nota === null || nota.length > 300) throw new Falha(422, 'A nota é demasiado longa.');
  if (segundos === h.segundos && nota === h.nota) return paraFront(h);
  if (p.versao !== h.ver) throw new Falha(409, 'O registo foi alterado. Atualize a página e tente novamente.');
  await lote(db, [
    db.prepare('UPDATE horas SET segundos = ?, nota = ?, ver = ver + 1 WHERE id = ? AND ver = ?').bind(segundos, nota, h.id, h.ver),
    registoAuditoriaSeAlterou(db, sessao.id, 'horas.corrigidas', 'horas', h.id, { de: h.utilizador, antes: { segundos: h.segundos, nota: h.nota }, depois: { segundos, nota } }),
  ], () => new Falha(409, 'O registo foi alterado. Atualize a página e tente novamente.'));
  return paraFront(await db.prepare('SELECT * FROM horas WHERE id = ?').bind(h.id).first());
}

export async function apagar(db, sessao, id) {
  const h = typeof id === 'string' ? await db.prepare('SELECT * FROM horas WHERE id = ?').bind(id).first() : null;
  if (!h) throw new Falha(404, 'Registo indisponível.');
  if (!(await podeMexer(db, sessao, h))) throw new Falha(403, 'Só pode apagar os seus registos.');
  await lote(db, [
    db.prepare('DELETE FROM horas WHERE id = ?').bind(id),
    registoAuditoriaSeAlterou(db, sessao.id, 'horas.apagadas', 'horas', id, { de: h.utilizador, segundos: h.segundos, dia: h.dia }),
  ], () => new Falha(404, 'Registo indisponível.'));
}

/* ---------- Cronómetro no servidor (um por utilizador) ---------- */
// Duração sempre com o relógio do servidor; o navegador só mostra.
const decorrido = (c, agora) => c.acumulado_s + (c.acumulado_ms || 0) / 1000 + (c.iniciado_em != null ? Math.max(0, (agora - c.iniciado_em) / 1000) : 0);
const cronoFront = (c, agora) => c && ({ task: c.tarefa, client: c.cliente, activity: c.atividade, running: c.iniciado_em != null, seconds: decorrido(c, agora),
  startedAt: new Date(c.criado_em).toISOString(), registo: c.registo, versao: c.ver });

export async function cronometro(db, sessao, agora = Date.now()) {
  return cronoFront(await db.prepare('SELECT * FROM cronometros WHERE utilizador = ?').bind(sessao.id).first(), agora) || null;
}

export async function cronometrar(db, sessao, p, agora = Date.now()) {
  exigir(sessao, 'horas.registar', 'O seu cargo não regista horas.');
  if (!p || !['iniciar', 'pausar', 'retomar', 'finalizar', 'descartar', 'trocar'].includes(p.acao)) throw new Falha(400, 'Ação inválida.');
  const c = await db.prepare('SELECT * FROM cronometros WHERE utilizador = ?').bind(sessao.id).first();
  if (c && p.versao !== undefined && (p.versao !== c.ver || p.registo !== c.registo)) throw new Falha(409, 'O cronómetro mudou noutra janela. Tente novamente.');
  if (p.acao === 'trocar') {
    if (!c) throw new Falha(409, 'O cronómetro mudou. Tente novamente.');
    if (!ATIVIDADES.includes(p.activity)) throw new Falha(422, 'Escolha uma atividade válida.');
    const { cliente, tarefa } = await destino(db, sessao, p.client || null, p.task || null);
    const chave = (cl, ta, at) => JSON.stringify([cl, ta, at]);
    const antes = chave(c.cliente,c.tarefa,c.atividade), depois = chave(cliente,tarefa,p.activity);
    if (antes === depois) return { cronometro: cronoFront(c,agora) };
    const guardado = await db.prepare('SELECT dados FROM crono_pausados WHERE utilizador=? AND contexto=?').bind(sessao.id,depois).first();
    const alvo = guardado ? JSON.parse(guardado.dados) : { criado_em: agora, acumulado_s: 0, registo: 'H-' + crypto.randomUUID() };
    const pausa = { ...c, dias: JSON.stringify(diasAte(c, agora)), acumulado_s: Math.floor(decorrido(c,agora)), acumulado_ms: Math.round(decorrido(c,agora)*1000)%1000, iniciado_em: null, pausado_em: agora };
    await db.batch([
      db.prepare(`INSERT INTO crono_pausados(utilizador,contexto,dados) SELECT ?,?,? FROM cronometros WHERE utilizador=? AND ver=?
        ON CONFLICT(utilizador,contexto) DO UPDATE SET dados=excluded.dados`).bind(sessao.id,antes,JSON.stringify(pausa),sessao.id,c.ver),
      db.prepare('UPDATE cronometros SET cliente=?,tarefa=?,atividade=?,criado_em=?,iniciado_em=?,acumulado_s=?,acumulado_ms=?,pausado_em=NULL,registo=?,dias=?,ver=ver+1 WHERE utilizador=? AND ver=?')
        .bind(cliente,tarefa,p.activity,alvo.criado_em,agora,alvo.acumulado_s,alvo.acumulado_ms || 0,alvo.registo,alvo.dias || '{}',sessao.id,c.ver),
      db.prepare('DELETE FROM crono_pausados WHERE utilizador=? AND contexto=? AND EXISTS (SELECT 1 FROM cronometros WHERE utilizador=? AND ver=?)').bind(sessao.id,depois,sessao.id,c.ver+1),
    ]);
    const atual = await cronometro(db,sessao,agora);
    if (atual?.registo !== alvo.registo || atual?.versao !== c.ver+1) throw new Falha(409, 'O cronómetro mudou noutra janela. Tente novamente.');
    return { cronometro: await cronometro(db,sessao,agora) };
  }
  const mudar = async (sql, ...a) => {
    const r = await db.prepare(sql + ' WHERE utilizador = ? AND ver = ?').bind(...a, sessao.id, c.ver).run();
    if ((r.meta?.changes ?? r.changes) !== 1) throw new Falha(409, 'O cronómetro foi alterado noutra janela. Atualize a página.');
  };
  if (p.acao === 'iniciar') {
    const atividade = p.activity === undefined ? 'Outra' : p.activity;
    if (!ATIVIDADES.includes(atividade)) throw new Falha(422, 'Escolha uma atividade válida.');
    const { cliente, tarefa } = await destino(db, sessao, p.client || null, p.task || null);
    if (c) {
      // Repetir o mesmo início devolve o que já corre; outro início é recusado.
      if (c.iniciado_em != null && c.tarefa === tarefa && c.cliente === cliente) return { cronometro: cronoFront(c, agora) };
      throw new Falha(409, 'Já tem um cronómetro ativo. Finalize-o antes de começar outro.');
    }
    const contexto = JSON.stringify([cliente,tarefa,atividade]);
    const pausaGuardada = await db.prepare('SELECT dados FROM crono_pausados WHERE utilizador=? AND contexto=?').bind(sessao.id,contexto).first();
    const anterior = pausaGuardada ? JSON.parse(pausaGuardada.dados) : null;
    // Início, retirada da pausa guardada e auditoria no mesmo lote.
    try {
      await db.batch([
        db.prepare('INSERT INTO cronometros (utilizador,tarefa,cliente,atividade,criado_em,iniciado_em,acumulado_s,pausado_em,registo,acumulado_ms,dias) VALUES (?,?,?,?,?,?,?,NULL,?,?,?)')
          .bind(sessao.id, tarefa, cliente, atividade, anterior?.criado_em ?? agora, agora, anterior?.acumulado_s ?? 0, anterior?.registo ?? ('H-' + crypto.randomUUID()), anterior?.acumulado_ms ?? 0, anterior?.dias ?? '{}'),
        db.prepare('DELETE FROM crono_pausados WHERE utilizador=? AND contexto=?').bind(sessao.id,contexto),
        registoAuditoria(db, sessao.id, 'cronometro.iniciado', 'tarefa', tarefa, { cliente }),
      ]);
    } catch (e) {
      if (/UNIQUE|PRIMARY/i.test(String(e.message))) throw new Falha(409, 'Já tem um cronómetro ativo. Finalize-o antes de começar outro.');
      throw e;
    }
    return { cronometro: await cronometro(db, sessao, agora) };
  }
  if (!c) {
    // Finalizar repetido depois de gravar: devolve o registo já criado em vez de duplicar.
    if (p.acao === 'finalizar' && typeof p.registo === 'string') {
      const h = await db.prepare('SELECT * FROM horas WHERE id = ? AND utilizador = ?').bind(p.registo, sessao.id).first();
      if (h) return { cronometro: null, registo: paraFront(h) };
    }
    throw new Falha(404, 'Não tem nenhum cronómetro ativo.');
  }
  if (p.acao === 'pausar') {
    if (c.iniciado_em == null) return { cronometro: cronoFront(c, agora) };
    await mudar('UPDATE cronometros SET acumulado_s = ?, acumulado_ms = ?, iniciado_em = NULL, pausado_em = ?, dias = ?, ver = ver + 1', Math.floor(decorrido(c, agora)), Math.round(decorrido(c,agora)*1000)%1000, agora, JSON.stringify(diasAte(c, agora)));
    return { cronometro: await cronometro(db, sessao, agora) };
  }
  if (p.acao === 'retomar') {
    if (c.iniciado_em != null) return { cronometro: cronoFront(c, agora) };
    await mudar('UPDATE cronometros SET iniciado_em = ?, pausado_em = NULL, ver = ver + 1', agora);
    return { cronometro: await cronometro(db, sessao, agora) };
  }
  if (p.acao === 'descartar') {
    await lote(db, [
      db.prepare('DELETE FROM cronometros WHERE utilizador = ? AND ver = ?').bind(sessao.id, c.ver),
      registoAuditoriaSeAlterou(db, sessao.id, 'cronometro.descartado', 'tarefa', c.tarefa, { segundos: decorrido(c, agora) }),
    ], () => new Falha(409, 'O cronómetro foi alterado noutra janela. Atualize a página.'));
    return { cronometro: null };
  }
  // finalizar: grava em horas e apaga o cronómetro no mesmo lote (o id do registo vem do início, por isso não duplica).
  const segundos = Math.round(decorrido(c, agora)*1000)/1000;
  if (segundos < MIN_S) throw new Falha(422, 'Ainda não há tempo positivo para guardar. Continue a contagem.');
  if (segundos > MAX_S) throw new Falha(422, 'A sessão passou as 12 horas. Descarte-a e registe o tempo real manualmente.');
  const nota = typeof p.note === 'string' ? p.note.trim().slice(0, 300) : '';
  // O INSERT lê o cronómetro com a versão lida: se outra janela o alterou, nada é gravado nem apagado.
  // Uma linha por dia (Lisboa): o maior dia leva o id do registo, os outros levam o dia no id.
  const linhas = repartir(c, agora);
  try {
    await db.batch([
      ...linhas.map(([dia, s], i) => db.prepare(`INSERT INTO horas (id,utilizador,cliente,tarefa,atividade,dia,segundos,faturavel,nota,origem,criado_em)
        SELECT ${i === 0 ? 'registo' : "registo || '-' || ?"}, utilizador, cliente, tarefa, atividade, ?, ?, ?, ?, 'cronometro', ? FROM cronometros WHERE utilizador = ? AND ver = ?`)
        .bind(...(i === 0 ? [] : [dia]), dia, s, c.cliente ? 1 : 0, nota, agora, sessao.id, c.ver)),
      // Logo a seguir ao INSERT: se este não gravou nada (outra janela alterou o cronómetro), o lote recua.
      registoAuditoriaSeAlterou(db, sessao.id, 'horas.registadas', 'horas', c.registo, { cliente: c.cliente, tarefa: c.tarefa, segundos, origem: 'cronometro', dias: linhas.length > 1 ? Object.fromEntries(linhas) : undefined }),
      db.prepare('DELETE FROM cronometros WHERE utilizador = ? AND ver = ?').bind(sessao.id, c.ver),
    ]);
  } catch (e) {
    if (/UNIQUE|PRIMARY/i.test(String(e.message))) throw new Falha(409, 'Este tempo já foi registado.');
    if (SEM_EFEITO.test(String(e?.message))) throw new Falha(409, 'O cronómetro foi alterado noutra janela. Atualize a página.');
    throw e;
  }
  const h = await db.prepare('SELECT * FROM horas WHERE id = ?').bind(c.registo).first();
  if (!h) throw new Falha(409, 'O cronómetro foi alterado noutra janela. Atualize a página.');
  const outras = linhas.length > 1 ? (await db.prepare("SELECT * FROM horas WHERE id LIKE ? || '-%' ORDER BY dia").bind(c.registo).all()).results : [];
  return { cronometro: null, registo: paraFront(h), ...(outras.length ? { registos: [paraFront(h), ...outras.map(paraFront)] } : {}) };
}
