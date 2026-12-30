// Hash agregado SHA-256 da árvore congelada (RD-INTEGRITY-003).
// Uso (na raiz do ERP):  node scripts/hash-congelado.mjs            -> imprime só o hash agregado
//                        node scripts/hash-congelado.mjs --lista    -> imprime a lista "sha256  caminho" e, na 1.ª linha, o agregado
// Definição: ficheiros regulares de worker/, tests/, scripts/ e migrations/ (recursivo, sem node_modules nem pastas ocultas),
// caminho relativo com "/", ordenados por comparação simples de texto (code units, sem locale); cada linha da lista é
// "<sha256 hex dos bytes do ficheiro>  <caminho>\n" (dois espaços, LF); o agregado é o SHA-256 (UTF-8) dessa lista inteira.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const PASTAS = ['worker', 'tests', 'scripts', 'migrations'];
const sha = (b) => createHash('sha256').update(b).digest('hex');
function ficheiros(rel) {
  const out = [];
  for (const nome of readdirSync(join(raiz, rel))) {
    if (nome === 'node_modules' || nome.startsWith('.')) continue;
    const r = rel + '/' + nome, s = statSync(join(raiz, r));
    if (s.isDirectory()) out.push(...ficheiros(r)); else if (s.isFile()) out.push(r);
  }
  return out;
}
export function manifesto() {
  const todos = PASTAS.flatMap(ficheiros).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return { n: todos.length, lista: todos.map((f) => `${sha(readFileSync(join(raiz, f)))}  ${f}\n`).join('') };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { n, lista } = manifesto(), agregado = sha(lista);
  if (process.argv.includes('--lista')) process.stdout.write(`AGREGADO ${agregado} (${n} ficheiros)\n${lista}`); else console.log(agregado);
}
