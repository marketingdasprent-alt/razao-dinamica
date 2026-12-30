// M3: listas paginadas, agora por cursor (chave da última linha) em vez de «saltar N linhas».
// - Só entram clientes da carteira da sessão, filtrados na própria consulta (nada de ler a tabela inteira a cada página).
// - O cursor aponta para a última linha vista: um registo novo a meio da navegação não repete nem omite nenhuma linha.
// - A resposta traz sempre o total real (da carteira e do filtro), para o ecrã não contar só o que já carregou.
// - Pedido inválido (página, cursor, cliente, pesquisa) devolve 400; nunca a página 1 sem aviso.
import { Falha } from './util.mjs';

export const TAMANHO_PAGINA = 500;
const MAX_PAGINA = 1000;

const codificar = (valores) => btoa(unescape(encodeURIComponent(JSON.stringify(valores)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function decodificar(texto, n) {
  let v;
  try { v = JSON.parse(decodeURIComponent(escape(atob(String(texto).replace(/-/g, '+').replace(/_/g, '/'))))); } catch { v = null; }
  if (!Array.isArray(v) || v.length !== n || !v.every((x) => typeof x === 'string' || (typeof x === 'number' && Number.isFinite(x)))) throw new Falha(400, 'Posição da lista inválida. Atualize a página.');
  return v;
}

// Escapa % e _ para a pesquisa ser literal.
const gosto = (t) => '%' + t.replace(/[\\%_]/g, (c) => '\\' + c) + '%';

// tabela, ordem (expressões e sentido) e colunas de pesquisa são constantes do código; nunca vêm do pedido.
// opcoes: { pagina, depois, cliente, q, tamanho }
export async function paginar(db, sessao, { tabela, ordem, pesquisa = [], abertos = null }, opcoes = {}) {
  const tamanho = opcoes.tamanho || TAMANHO_PAGINA;
  const onde = []; const par = [];
  if (sessao?.ambito !== 'todos') { onde.push('cliente IN (SELECT id FROM clientes WHERE cc = ? OR tc = ?)'); par.push(sessao?.id ?? '', sessao?.id ?? ''); }
  if (opcoes.cliente !== undefined && opcoes.cliente !== null && opcoes.cliente !== '') {
    if (typeof opcoes.cliente !== 'string' || opcoes.cliente.length > 64) throw new Falha(400, 'Cliente inválido.');
    onde.push('cliente = ?'); par.push(opcoes.cliente);
  }
  if (opcoes.q !== undefined && opcoes.q !== null && opcoes.q !== '') {
    const q = typeof opcoes.q === 'string' ? opcoes.q.trim() : '';
    if (q.length < 2 || q.length > 80 || !pesquisa.length) throw new Falha(400, 'Pesquisa inválida: use entre 2 e 80 caracteres.');
    onde.push('(' + pesquisa.map((c) => `${c} LIKE ? ESCAPE '\\'`).join(' OR ') + ')'); par.push(...pesquisa.map(() => gosto(q)));
  }
  const filtro = onde.length ? ' WHERE ' + onde.join(' AND ') : '';
  const total = (await db.prepare(`SELECT COUNT(*) AS n FROM ${tabela}${filtro}`).bind(...par).first()).n;
  const resumo = { total };
  if (abertos) resumo.abertos = (await db.prepare(`SELECT COUNT(*) AS n FROM ${tabela}${filtro ? filtro + ' AND ' : ' WHERE '}${abertos}`).bind(...par).first()).n;

  let pagina = null;
  if (opcoes.pagina !== undefined && opcoes.pagina !== null && opcoes.pagina !== '') {
    pagina = /^[0-9]{1,4}$/.test(String(opcoes.pagina)) ? Number(opcoes.pagina) : 0;
    if (pagina < 1 || pagina > MAX_PAGINA) throw new Falha(400, 'Página inválida.');
  }
  const cond = onde.slice(); const pc = par.slice();
  if (opcoes.depois) {
    if (pagina) throw new Falha(400, 'Use página ou posição, não as duas.');
    const v = decodificar(opcoes.depois, ordem.length);
    const ou = [];
    for (let i = 0; i < ordem.length; i++) {
      const partes = []; const ps = [];
      for (let j = 0; j < i; j++) { partes.push(`${ordem[j].e} = ?`); ps.push(v[j]); }
      partes.push(`${ordem[i].e} ${ordem[i].dir === 'DESC' ? '<' : '>'} ?`); ps.push(v[i]);
      ou.push('(' + partes.join(' AND ') + ')'); pc.push(...ps);
    }
    cond.push('(' + ou.join(' OR ') + ')');
  }
  const chaves = ordem.map((o, i) => `${o.e} AS _k${i}`).join(', ');
  const corpo = `SELECT *, ${chaves} FROM ${tabela}${cond.length ? ' WHERE ' + cond.join(' AND ') : ''} ORDER BY ${ordem.map((o) => `${o.e} ${o.dir}`).join(', ')} LIMIT ${tamanho + 1}${pagina ? ' OFFSET ' + (pagina - 1) * tamanho : ''}`;
  const { results } = await db.prepare(corpo).bind(...pc).all();
  const mais = results.length > tamanho;
  const linhas = results.slice(0, tamanho).map((r) => { const o = { ...r }; for (let i = 0; i < ordem.length; i++) delete o['_k' + i]; return o; });
  const ultima = results[linhas.length - 1];
  const proximo = mais && ultima ? codificar(ordem.map((_, i) => ultima['_k' + i])) : null;
  return { linhas, mais, proximo, ...resumo };
}

// Compatível com o uso anterior (ids da carteira já calculados): lê em blocos e filtra.
export async function paginaVisivel(db, tabela, ordem, ids, pagina = 1, tamanho = TAMANHO_PAGINA) {
  const n = Number.isInteger(pagina) && pagina >= 1 && pagina <= MAX_PAGINA ? pagina : 1;
  let saltar = (n - 1) * tamanho, desvio = 0; const linhas = [];
  for (;;) {
    const { results } = await db.prepare(`SELECT * FROM ${tabela} ORDER BY ${ordem} LIMIT 500 OFFSET ${desvio}`).all();
    for (const r of results) {
      if (!ids.has(r.cliente)) continue;
      if (saltar > 0) { saltar--; continue; }
      if (linhas.length >= tamanho) return { linhas, mais: true };
      linhas.push(r);
    }
    if (results.length < 500) return { linhas, mais: false };
    desvio += 500;
  }
}
