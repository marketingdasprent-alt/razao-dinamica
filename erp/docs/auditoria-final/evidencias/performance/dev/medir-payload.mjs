// RD-EXCELLENCE-001 (DEV): tamanho e tempo de /api/arranque e /api/periodo por volume (em processo, SQLite em memória, dados sintéticos).
import { gzipSync } from 'node:zlib'; import { writeFileSync } from 'node:fs';
import { ambiente, pedido } from '../../../../../tests/_helpers.mjs';
import { tratar } from '../../../../../worker/index.mjs';
const nif = (n) => { const b = '5' + String(n).padStart(7, '0'); const s = [...b].reduce((t, d, i) => t + Number(d) * (9 - i), 0); const r = 11 - (s % 11); return b + (r >= 10 ? 0 : r); };
const pct = (a, p) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
const { env, ids, ck } = await ambiente(); const out = [];
let criados = 0;
for (const N of [10, 100, 300]) {
  while (criados < N) { criados++; const r = await tratar(pedido('POST', '/api/clientes', { cliente: { name: 'Cliente ' + criados, nif: nif(criados + 100), type: 'Coletiva', status: 'Ativo', regime: 'mensal', firstMonth: '2026-10', cc: ids.cc1, tc: ids.tc1, tags: [] } }, ck.sg), env); if (r.status >= 300) throw new Error('criar ' + r.status + await r.text()); }
  for (const [nome, caminho] of [['arranque', '/api/arranque'], ['periodo', '/api/periodo?y=2026&m=11']]) {
    const t = []; let bytes = 0, gz = 0;
    for (let i = 0; i < 15; i++) { const a = performance.now(); const r = await tratar(pedido('GET', caminho, null, ck.sg), env); const b = Buffer.from(await r.arrayBuffer()); t.push(performance.now() - a); bytes = b.length; if (!i) gz = gzipSync(b).length; }
    out.push({ clientes: N, rota: nome, p50_ms: +pct(t, .5).toFixed(1), p95_ms: +pct(t, .95).toFixed(1), KiB: +(bytes / 1024).toFixed(0), KiB_gzip: +(gz / 1024).toFixed(0) });
  }
}
writeFileSync(new URL('payload.json', import.meta.url), JSON.stringify({ ambiente: { node: process.version, motor: 'node:sqlite em memória, perfil SG', amostras: 15 }, resultados: out }, null, 2));
console.table(out);
