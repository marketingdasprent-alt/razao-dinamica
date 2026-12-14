// Importa as credenciais do Excel para o cofre cifrado e gera SQL para a D1.
// As senhas em claro só existem em memória: a saída (erp/.local/segredos.sql) leva apenas cifra AES-GCM.
//
// Uso (a partir de erp/):
//   CHAVE_COFRE=<64 hex> node scripts/importar-segredos.mjs --xlsx C:/pasta-fora-do-repo/acessos.xlsx --ids .local/ids.json
//   (--json <ficheiro> aceita um array de linhas com os cabeçalhos do Excel, em vez de --xlsx)
// ids.json = resultado de: SELECT a.id, c.nif, a.plataforma FROM acessos a JOIN clientes c ON c.id = a.cliente
import { readFileSync, writeFileSync, mkdirSync, realpathSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { resolve, relative, dirname, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cifrar } from '../worker/cofre.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const ERP = resolve(AQUI, '..');
const REPO = resolve(ERP, '..');
const LOCAL = resolve(ERP, '.local');

// Coluna do Excel (sem espaços nas pontas) -> plataforma e papel do valor (u utilizador, p senha, c código).
export const COLUNAS = [
  { pl: 'Portal das Finanças', u: 'Finanças', p: 'Pass Finanças' },
  { pl: 'Segurança Social Direta', u: 'Seg. Social', p: 'Pass Seg. Social' },
  { pl: 'Via CTT', u: 'Via CTT', p: 'Pass Via CTT' },
  { pl: 'Certidão Permanente', c: 'Certidão Permanente' },
  { pl: 'IAPMEI', c: 'IAPMEI' },
  { pl: 'RCBE', c: 'RCBE' },
  { pl: 'Coverflex', c: 'Coverflex' },
  { pl: 'Relatório Único', u: 'RU', p: 'Pass RU' },
];
const NIF = /^\d{9}$/;
const ID = /^X-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const txt = (v) => (v === null || v === undefined ? '' : String(v).trim()).slice(0, 200);
const sq = (s) => String(s).replace(/'/g, "''");

// O ficheiro de origem nunca pode estar dentro do repositório (evita commit acidental de senhas em claro).
export function validarOrigem(caminho, repo = REPO) {
  const abs = realpathSync(resolve(caminho));
  const rel = relative(realpathSync(repo), abs);
  if (!rel.startsWith('..') && !isAbsolute(rel)) throw new Error('O ficheiro de origem tem de estar fora do repositório.');
  return abs;
}
export function validarSaida(caminho, local = LOCAL) {
  const abs = resolve(caminho); const rel = relative(local, abs);
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) throw new Error('A saída tem de ficar em erp/.local/.');
  return abs;
}

// Linhas (objetos com cabeçalhos do Excel) -> credenciais por NIF e plataforma. O NIF é a coluna "Finanças".
export function extrair(linhas) {
  const sai = []; const vistos = new Set(); let semNif = 0; let duplicados = 0;
  for (const bruto of linhas) {
    const l = Object.fromEntries(Object.entries(bruto).map(([k, v]) => [k.trim(), v]));
    const nif = txt(l['Finanças']).replace(/\s/g, '');
    if (!NIF.test(nif)) { semNif++; continue; }
    if (vistos.has(nif)) { duplicados++; continue; }
    vistos.add(nif);
    for (const c of COLUNAS) {
      const u = c.u ? txt(l[c.u]) : ''; const p = c.p ? txt(l[c.p]) : ''; const cod = c.c ? txt(l[c.c]) : '';
      // Só o NIF do Finanças é utilizador por si; uma senha sem utilizador continua válida.
      if (u || p || cod) sai.push({ nif, pl: c.pl, u, p, c: cod });
    }
  }
  return { segredos: sai, semNif, duplicados };
}

// Normaliza a saída do wrangler ([{results:[...]}]) ou uma lista simples.
const lerIds = (j) => (Array.isArray(j) && j[0]?.results ? j[0].results : j);

export async function gerarSql(env, segredos, ids, agora = Date.now()) {
  const mapa = new Map(lerIds(ids).filter((x) => ID.test(x.id)).map((x) => [x.nif + '|' + x.plataforma, x.id]));
  const sql = []; const sem = {}; let cifrados = 0;
  for (const s of segredos) {
    const id = mapa.get(s.nif + '|' + s.pl);
    if (!id) { sem[s.pl] = (sem[s.pl] || 0) + 1; continue; }
    const { iv, cifra } = await cifrar(env, id, { u: s.u, p: s.p, c: s.c });
    sql.push(`INSERT INTO segredos (acesso,iv,cifra,atualizado_em) VALUES ('${sq(id)}','${iv}','${cifra}',${agora}) ON CONFLICT(acesso) DO UPDATE SET iv=excluded.iv,cifra=excluded.cifra,atualizado_em=excluded.atualizado_em;`);
    cifrados++;
  }
  // Titular = Administrativo que é técnico do cliente; se não existir, o Administrador.
  const alvo = `COALESCE((SELECT u.id FROM clientes c JOIN utilizadores u ON u.id = c.tc WHERE c.id = acessos.cliente AND u.perfil = 'AF' AND u.ativo = 1), (SELECT id FROM utilizadores WHERE perfil = 'SG' AND ativo = 1 ORDER BY criado_em LIMIT 1), titular)`;
  sql.push(`UPDATE acessos SET titular = ${alvo}, ver = ver + 1, atualizado_em = ${agora} WHERE titular <> ${alvo};`);
  sql.push(`INSERT INTO auditoria (em,utilizador,acao,entidade,detalhe) SELECT ${agora},id,'acessos.segredos_importados','acesso','{"total":${cifrados}}' FROM utilizadores WHERE perfil='SG' AND ativo=1 ORDER BY criado_em LIMIT 1;`);
  return { sql: sql.join('\n') + '\n', cifrados, semAcesso: sem };
}

// --- Leitura mínima de .xlsx (zip + XML), sem dependências ---
function entradasZip(buf) {
  let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Ficheiro xlsx inválido.');
  const n = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16); const m = new Map();
  for (let i = 0; i < n; i++) {
    const met = buf.readUInt16LE(p + 10), csz = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const nome = buf.toString('utf8', p + 46, p + 46 + nl);
    const dados = buf.subarray(off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28)); const raw = dados.subarray(0, csz);
    m.set(nome, () => (met === 0 ? raw : inflateRawSync(raw)).toString('utf8'));
    p += 46 + nl + xl + cl;
  }
  return m;
}
const desx = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&');
const colIdx = (ref) => [...ref.replace(/\d/g, '')].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
export function lerXlsx(buf) {
  const z = entradasZip(buf);
  const ss = z.has('xl/sharedStrings.xml') ? [...z.get('xl/sharedStrings.xml')().matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => desx([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join(''))) : [];
  const folha = z.get('xl/worksheets/sheet1.xml'); if (!folha) throw new Error('Folha 1 não encontrada.');
  const linhas = [];
  for (const r of folha().matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const cel = [];
    for (const c of r[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = /r="([A-Z]+\d+)"/.exec(c[1])?.[1]; if (!ref) continue;
      const t = /t="(\w+)"/.exec(c[1])?.[1]; const v = /<v>([\s\S]*?)<\/v>/.exec(c[2] || '')?.[1];
      const ins = /<t[^>]*>([\s\S]*?)<\/t>/.exec(c[2] || '')?.[1];
      cel[colIdx(ref)] = t === 's' ? ss[+v] : t === 'inlineStr' ? desx(ins || '') : v === undefined ? '' : desx(v);
    }
    linhas.push(cel);
  }
  const cab = (linhas[0] || []).map((h) => txt(h));
  return linhas.slice(1).map((l) => Object.fromEntries(cab.map((h, i) => [h, l[i] ?? ''])));
}

async function main() {
  const a = process.argv.slice(2); const arg = (k) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  const origem = arg('--xlsx') || arg('--json'); const idsF = arg('--ids') || resolve(LOCAL, 'ids.json');
  if (!origem) throw new Error('Indique --xlsx <ficheiro> ou --json <ficheiro>, fora do repositório.');
  if (!process.env.CHAVE_COFRE) throw new Error('Defina CHAVE_COFRE (64 hex) no ambiente.');
  const abs = validarOrigem(origem); const saida = validarSaida(arg('--out') || resolve(LOCAL, 'segredos.sql'));
  const linhas = arg('--json') ? JSON.parse(readFileSync(abs, 'utf8')) : lerXlsx(readFileSync(abs));
  const { segredos, semNif, duplicados } = extrair(linhas);
  const r = await gerarSql({ CHAVE_COFRE: process.env.CHAVE_COFRE }, segredos, JSON.parse(readFileSync(idsF, 'utf8')));
  mkdirSync(LOCAL, { recursive: true }); writeFileSync(saida, r.sql, { mode: 0o600 });
  // Só contagens: nunca valores.
  console.log(JSON.stringify({ linhas: linhas.length, credenciais: segredos.length, cifrados: r.cifrados, semAcessoCorrespondente: r.semAcesso, linhasSemNif: semNif, nifDuplicados: duplicados, saida }));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error('Erro:', e.message); process.exit(1); });
