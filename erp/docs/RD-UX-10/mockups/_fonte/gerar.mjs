// Gera os HTML dos mockups em docs/RD-UX-10/mockups/. Uso: node docs/RD-UX-10/mockups/_fonte/gerar.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = join(dirname(fileURLToPath(import.meta.url)), '..');
const mods = [await import('./telas-1.mjs')];
try { mods.push(await import('./telas-2.mjs')); } catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; }
const telas = Object.assign({}, ...mods.map((m) => m.default));
for (const [id, fn] of Object.entries(telas)) writeFileSync(join(dir, id + '.html'), fn());
console.log(Object.keys(telas).length + ' telas: ' + Object.keys(telas).join(', '));
