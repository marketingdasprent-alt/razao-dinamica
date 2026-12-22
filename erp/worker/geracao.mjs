// Geração das obrigações (RD-FLUXOS-01, B05): rotina diária, por cliente, sem duplicar e com registo de falhas.
import { Falha } from './util.mjs';
import { auditar } from './auth.mjs';
import { exigir } from './permissoes.mjs';
import { OBRIGACOES, prazo, menosDias, idObr, periodoOk } from './obrigacoes-regras.mjs';

export const FISCAIS = ['tipo', 'regime', 'trabalhadores', 'contab', 'intracom', 'selo', 'nao_res'];
// Mês de referência como texto AAAA-MM (o "mes" da base vai de 0 a 11) e como número seguido.
export const refDe = (n) => Math.floor(n / 12) + '-' + String((n % 12) + 1).padStart(2, '0');
export const numRef = (ref) => Number(ref.slice(0, 4)) * 12 + Number(ref.slice(5, 7)) - 1;
export function mesAtual(agora = new Date()) {
  const [y, m] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit' }).format(agora).split('-').map(Number);
  return y * 12 + m - 1;
}
// Janela: do 3.º mês anterior ao seguinte. Cobre os prazos em aberto e recupera dias em que a rotina não correu.
export const janela = (agora) => { const n = mesAtual(agora); return [n - 3, n - 2, n - 1, n, n + 1]; };
// Guardar um cliente cobre desde o primeiro mês a tratar dele até ao fim da janela.
export function mesesDoCliente(c, agora) {
  const fim = mesAtual(agora) + 1, ini = c.primeiro_mes ? numRef(c.primeiro_mes) : fim - 4, out = [];
  for (let n = ini; n <= fim; n++) out.push(n);
  return out;
}
// O gabinete trata este mês? Antes do primeiro mês não; num cliente suspenso só até ao último mês acordado.
export const trata = (c, ref) => ref >= c.primeiro_mes && (c.estado !== 'Suspenso' || (c.ultimo_mes !== '' && ref <= c.ultimo_mes));
// Enquadramento em vigor no mês: a última mudança gravada que já tinha começado. Sem histórico, os dados atuais.
export function emVigor(c, historico, ref) {
  const h = historico.findLast((x) => x.desde <= ref);
  return h ? { ...c, ...Object.fromEntries(FISCAIS.map((k) => [k, h[k]])) } : c;
}
export function emFalta(c, historico, existentes, meses) {
  const novas = [];
  for (const n of meses) {
    const ref = refDe(n), y = Math.floor(n / 12), m = n % 12;
    if (!trata(c, ref)) continue;
    const e = emVigor(c, historico, ref);
    for (const ob of OBRIGACOES) {
      const id = idObr(y, m, c.id, ob.id);
      if (!ob.confirmado || ob.parada || existentes.has(id) || !ob.aplica(e, m)) continue;
      const p = prazo(ob, y, m);
      novas.push({ id, c: c.id, o: ob.id, y, m, p, i: menosDias(p, 3), r: c.tc });
    }
  }
  return novas;
}
// Uma só consulta para muitas linhas (limite de consultas por execução). ON CONFLICT só cala duplicados; dados inválidos falham.
export const inserir = (db, linhas) => db.prepare(`INSERT INTO obrigacoes (id,cliente,def,ano,mes,estado,prazo,interno,responsavel)
  SELECT j.value ->> 'id', j.value ->> 'c', j.value ->> 'o', j.value ->> 'y', j.value ->> 'm', 'pe', j.value ->> 'p', j.value ->> 'i', j.value ->> 'r' FROM json_each(?) j WHERE true ON CONFLICT DO NOTHING`).bind(JSON.stringify(linhas));

const LOTE = 1000;
async function gravarLinhas(db, linhas) {
  let n = 0;
  for (let i = 0; i < linhas.length; i += LOTE) n += (await inserir(db, linhas.slice(i, i + LOTE)).run()).meta.changes;
  return n;
}

// Gera o que falta. Tenta tudo junto; se falhar, repete cliente a cliente para isolar quem tem o problema.
export async function gerar(db, clientes, mesesDe) {
  if (!clientes.length) return { criadas: 0, falhas: [] };
  const meses = new Map(clientes.map((c) => [c.id, mesesDe(c)])); const todos = [...meses.values()].flat();
  if (!todos.length) return { criadas: 0, falhas: [] };
  const ids = JSON.stringify(clientes.map((c) => c.id));
  const { results: hist } = await db.prepare('SELECT * FROM clientes_enquadramento WHERE cliente IN (SELECT value FROM json_each(?)) ORDER BY id').bind(ids).all();
  const { results: ex } = await db.prepare('SELECT id FROM obrigacoes WHERE ano * 12 + mes BETWEEN ? AND ? AND cliente IN (SELECT value FROM json_each(?))').bind(todos.reduce((a, b) => Math.min(a, b)), todos.reduce((a, b) => Math.max(a, b)), ids).all();
  const existentes = new Set(ex.map((r) => r.id)), porCliente = Map.groupBy(hist, (h) => h.cliente);
  const falhas = [], prontos = []; let criadas = 0;
  const falhou = (c, e) => falhas.push({ cliente: c.id, nome: c.nome, causa: String(e?.message || e).slice(0, 200) });
  for (const c of clientes) {
    try { prontos.push({ c, linhas: emFalta(c, porCliente.get(c.id) || [], existentes, meses.get(c.id)) }); } catch (e) { falhou(c, e); }
  }
  try { criadas = await gravarLinhas(db, prontos.flatMap((p) => p.linhas)); } catch {
    for (const p of prontos) if (p.linhas.length) { try { criadas += await gravarLinhas(db, p.linhas); } catch (e) { falhou(p.c, e); } }
  }
  const mal = new Set(falhas.map((f) => f.cliente)), agora = Date.now();
  await db.prepare('DELETE FROM geracao_falhas WHERE cliente IN (SELECT value FROM json_each(?))').bind(JSON.stringify(clientes.map((c) => c.id).filter((id) => !mal.has(id)))).run();
  if (falhas.length) await db.prepare(`INSERT INTO geracao_falhas (cliente,em,causa) SELECT value ->> 'cliente', ?, value ->> 'causa' FROM json_each(?) WHERE true
    ON CONFLICT (cliente) DO UPDATE SET em = excluded.em, causa = excluded.causa`).bind(agora, JSON.stringify(falhas)).run();
  return { criadas, falhas };
}

const GERAVEIS = "SELECT * FROM clientes WHERE estado <> 'Suspenso' OR ultimo_mes <> ''";
export async function rotinaDiaria(db, agora = new Date()) {
  const { results } = await db.prepare(GERAVEIS).all();
  const r = await gerar(db, results, () => janela(agora));
  await db.prepare('INSERT INTO geracao_execucao (id,em,criadas,falhas) VALUES (1,?,?,?) ON CONFLICT (id) DO UPDATE SET em = excluded.em, criadas = excluded.criadas, falhas = excluded.falhas')
    .bind(agora.getTime(), r.criadas, r.falhas.length).run();
  return r;
}
// Um mês para toda a carteira; devolve quantas criou. Usado por "Gerar este mês" e pelos scripts.
export async function gerarPeriodo(db, y, m) {
  if (!periodoOk(y, m)) throw new Falha(400, 'Indique um período válido.');
  const { results } = await db.prepare(GERAVEIS).all();
  return (await gerar(db, results, () => [y * 12 + m])).criadas;
}
export async function gerarCliente(db, id, agora = new Date()) {
  const c = await db.prepare('SELECT * FROM clientes WHERE id = ?').bind(id).first();
  return gerar(db, c ? [c] : [], (x) => mesesDoCliente(x, agora));
}

const soAdmin = (sessao) => exigir(sessao, 'equipa.gerir', 'Só o Administrador gere a geração das obrigações.');
// Avisos do Painel: falhas por cliente, rotina parada e clientes entregues a contas desativadas.
export async function estado(db, sessao, agora = Date.now()) {
  soAdmin(sessao);
  const ex = await db.prepare('SELECT em, criadas, falhas FROM geracao_execucao WHERE id = 1').first();
  const { results: falhas } = await db.prepare('SELECT f.cliente, c.nome, f.em, f.causa FROM geracao_falhas f JOIN clientes c ON c.id = f.cliente ORDER BY c.nome').all();
  const { results: semDono } = await db.prepare(`SELECT c.id AS cliente, c.nome FROM clientes c JOIN utilizadores a ON a.id = c.cc JOIN utilizadores b ON b.id = c.tc
    WHERE c.estado <> 'Suspenso' AND (a.ativo = 0 OR b.ativo = 0) ORDER BY c.nome`).all();
  return { ultima: ex?.em ?? null, parada: !ex || agora - ex.em > 36 * 3600 * 1000, falhas, semDono };
}
export async function operar(db, sessao, b) {
  soAdmin(sessao);
  if (b?.acao === 'mes') {
    const criadas = await gerarPeriodo(db, b.y, b.m);
    await auditar(db, sessao.id, 'obrigacoes.geradas', 'obrigacao', null, { periodo: refDe(b.y * 12 + b.m), total: criadas });
    return { criadas, ...(await estado(db, sessao)) };
  }
  if (b?.acao !== 'repetir') throw new Falha(400, 'Ação inválida.');
  const r = await rotinaDiaria(db);
  // Um cliente que falhou ao ser guardado pode ter meses em falta fora da janela.
  const { results } = await db.prepare('SELECT c.* FROM clientes c JOIN geracao_falhas f ON f.cliente = c.id').all();
  const rep = await gerar(db, results, (c) => mesesDoCliente(c, new Date()));
  await auditar(db, sessao.id, 'obrigacoes.geradas', 'obrigacao', null, { total: r.criadas + rep.criadas });
  return { criadas: r.criadas + rep.criadas, ...(await estado(db, sessao)) };
}
