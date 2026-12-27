// Acompanhamento da produção (só leitura): documentos em atraso e da semana, entregas e atividade de cada colaborador.
// Dados sempre agregados no servidor, restritos à carteira visível do cargo; nada aqui altera dados.
import { Falha } from './util.mjs';
import { exigir, podeLer } from './permissoes.mjs';
import { listar as listarAuditoria } from './auditoria.mjs';

const FUSO = 'Europe/Lisbon';
const DIA = /^20\d{2}-\d{2}-\d{2}$/;
const diaEm = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
const somar = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const diasEntre = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);
const LIMITE = 100;

// Segunda a domingo da semana que contém `dia`.
export function semanaDe(dia) {
  const dow = (new Date(dia + 'T12:00:00Z').getUTCDay() + 6) % 7;
  const de = somar(dia, -dow);
  return { de, ate: somar(de, 6) };
}

export async function consultar(db, sessao, { semana = '' } = {}) {
  exigir(sessao, 'acompanhamento.consultar');
  const hoje = diaEm(Date.now());
  if (semana && (!DIA.test(semana) || Number.isNaN(Date.parse(semana)))) throw new Falha(400, 'Semana inválida.');
  const { de, ate } = semanaDe(semana || hoje);
  const cutoff = Date.parse(de + 'T00:00:00Z') - 86400000, limite = Date.parse(ate + 'T00:00:00Z') + 2 * 86400000;
  const naSemana = (ms) => { const d = diaEm(ms); return d >= de && d <= ate; };

  const { results: cls } = await db.prepare("SELECT id,nome,cc,tc FROM clientes WHERE estado <> 'Suspenso'").all();
  const visiveis = new Map(cls.filter((c) => podeLer(sessao, c)).map((c) => [c.id, c.nome]));
  const nomeCl = (id) => visiveis.get(id) || '';
  const { results: us } = await db.prepare('SELECT u.id,u.nome,c.nome AS cargo FROM utilizadores u LEFT JOIN cargos c ON c.id = u.cargo WHERE u.ativo = 1 ORDER BY u.nome').all();
  const col = new Map(us.map((u) => [u.id, { id: u.id, nome: u.nome, cargo: u.cargo || '', tarefasAbertas: 0, tarefasAtrasadas: 0, tarefasConcluidasSemana: 0, obrigacoesAtrasadas: 0, entregasSemana: 0, documentosSemana: 0, horasSemana: 0, ultimaAtividade: 0 }]));
  const toca = (id, ms) => { const c = col.get(id); if (c && ms > c.ultimaAtividade) c.ultimaAtividade = ms; };

  // Documentos pedidos aos clientes: em atraso e com prazo nesta semana.
  const { results: pedidos } = await db.prepare("SELECT id,cliente,titulo,prazo,estado,criado_em FROM pedidos WHERE estado IN ('aberto','recebido')").all();
  const docsAtraso = [], docsSemanaPrazo = [];
  for (const p of pedidos) {
    if (!visiveis.has(p.cliente)) continue;
    const linha = { id: p.id, cliente: nomeCl(p.cliente), clienteId: p.cliente, titulo: p.titulo, prazo: p.prazo, estado: p.estado };
    if (p.estado === 'aberto' && p.prazo < hoje) docsAtraso.push({ ...linha, diasAtraso: diasEntre(p.prazo, hoje) });
    else if (p.prazo >= de && p.prazo <= ate) docsSemanaPrazo.push(linha);
  }
  docsAtraso.sort((a, b) => b.diasAtraso - a.diasAtraso);
  docsSemanaPrazo.sort((a, b) => a.prazo.localeCompare(b.prazo));

  // Documentos recebidos ou carregados nesta semana, por quem.
  const { results: docs } = await db.prepare('SELECT d.id,d.cliente,d.nome,d.pasta,d.criado_em,d.criado_por FROM documentos d WHERE d.criado_em BETWEEN ? AND ? ORDER BY d.criado_em DESC').bind(cutoff, limite).all();
  const docsRecebidos = [];
  for (const d of docs) {
    if (!visiveis.has(d.cliente) || !naSemana(d.criado_em)) continue;
    docsRecebidos.push({ id: d.id, cliente: nomeCl(d.cliente), nome: d.nome, pasta: d.pasta, dia: diaEm(d.criado_em), por: col.get(d.criado_por)?.nome || '' });
    const c = col.get(d.criado_por); if (c) c.documentosSemana++; toca(d.criado_por, d.criado_em);
  }

  // Tarefas.
  const { results: tarefas } = await db.prepare('SELECT id,cliente,titulo,responsavel,prazo,estado,atualizado_em FROM tarefas').all();
  const tarefasAtraso = [];
  for (const t of tarefas) {
    if (!visiveis.has(t.cliente)) continue;
    const c = col.get(t.responsavel); if (!c) continue;
    if (t.estado === 'Concluída') { if (naSemana(t.atualizado_em)) { c.tarefasConcluidasSemana++; toca(t.responsavel, t.atualizado_em); } continue; }
    c.tarefasAbertas++;
    if (t.prazo < hoje) { c.tarefasAtrasadas++; tarefasAtraso.push({ id: t.id, cliente: nomeCl(t.cliente), titulo: t.titulo, responsavel: c.nome, prazo: t.prazo, diasAtraso: diasEntre(t.prazo, hoje) }); }
  }
  tarefasAtraso.sort((a, b) => b.diasAtraso - a.diasAtraso);

  // Obrigações fiscais: atrasadas hoje e entregas (submetida ou concluída) feitas esta semana.
  const { results: obrAtraso } = await db.prepare("SELECT id,cliente,def,prazo,responsavel FROM obrigacoes WHERE estado NOT IN ('ok','na','su') AND prazo < ?").bind(hoje).all();
  let obrigacoesAtrasadas = 0;
  for (const o of obrAtraso) { if (!visiveis.has(o.cliente)) continue; obrigacoesAtrasadas++; const c = col.get(o.responsavel); if (c) c.obrigacoesAtrasadas++; }
  const { results: ev } = await db.prepare("SELECT e.em,e.utilizador,e.para,o.cliente,o.def FROM obrigacoes_eventos e JOIN obrigacoes o ON o.id = e.obrigacao WHERE e.tipo = 'estado' AND e.de <> e.para AND e.para IN ('su','ok') AND e.em BETWEEN ? AND ? ORDER BY e.em DESC").bind(cutoff, limite).all();
  const entregas = [];
  for (const e of ev) {
    if (!visiveis.has(e.cliente) || !naSemana(e.em)) continue;
    entregas.push({ cliente: nomeCl(e.cliente), obrigacao: e.def, estado: e.para === 'ok' ? 'Concluída' : 'Submetida', dia: diaEm(e.em), por: col.get(e.utilizador)?.nome || '' });
    const c = col.get(e.utilizador); if (c) c.entregasSemana++; toca(e.utilizador, e.em);
  }

  // Horas registadas na semana (todas as pessoas).
  const { results: hs } = await db.prepare('SELECT utilizador,segundos,criado_em FROM horas WHERE dia BETWEEN ? AND ?').bind(de, ate).all();
  for (const h of hs) { const c = col.get(h.utilizador); if (c) { c.horasSemana += h.segundos / 3600; toca(h.utilizador, h.criado_em); } }

  const colaboradores = [...col.values()].map((c) => ({ ...c, horasSemana: Math.round(c.horasSemana * 10) / 10 }))
    .filter((c) => c.tarefasAbertas || c.tarefasConcluidasSemana || c.obrigacoesAtrasadas || c.entregasSemana || c.documentosSemana || c.horasSemana || c.ultimaAtividade);

  let recente = [];
  try { recente = ((await listarAuditoria(db, sessao, {})).eventos || []).slice(0, 25); } catch { recente = []; }

  return {
    hoje, semana: { de, ate },
    totais: {
      documentosEmAtraso: docsAtraso.length, documentosPrazoSemana: docsSemanaPrazo.length, documentosRecebidosSemana: docsRecebidos.length,
      obrigacoesAtrasadas, entregasSemana: entregas.length, tarefasAtrasadas: tarefasAtraso.length,
      tarefasConcluidasSemana: colaboradores.reduce((n, c) => n + c.tarefasConcluidasSemana, 0),
      horasSemana: Math.round(colaboradores.reduce((n, c) => n + c.horasSemana, 0) * 10) / 10,
    },
    docsAtraso: docsAtraso.slice(0, LIMITE), docsSemanaPrazo: docsSemanaPrazo.slice(0, LIMITE), docsRecebidos: docsRecebidos.slice(0, LIMITE),
    tarefasAtraso: tarefasAtraso.slice(0, LIMITE), entregas: entregas.slice(0, LIMITE), colaboradores, recente,
  };
}
