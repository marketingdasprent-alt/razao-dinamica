// A/B no mesmo processo e condições: tabela auditoria real (migrações v8 vs v9) com 41 789 linhas sintéticas. SQLite em memória, não D1.
import { DatabaseSync } from 'node:sqlite'; import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const R = 'C:/dev/razao-dinamica/erp/migrations/';
const fich = readdirSync(R).filter((f) => f.endsWith('.sql')).sort();
function base(ate) { const d = new DatabaseSync(':memory:'); d.exec('PRAGMA foreign_keys=ON'); for (const f of fich) if (f.slice(0, 4) <= ate) d.exec(readFileSync(R + f, 'utf8')); return d; }
const cols = (d) => d.prepare('pragma table_info(auditoria)').all().map((c) => c.name);
function encher(d, n) { const c = cols(d); d.exec('BEGIN'); const ins = d.prepare(`INSERT INTO auditoria (${c.filter((x) => x !== 'id').join(',')}) VALUES (${c.filter((x) => x !== 'id').map(() => '?').join(',')})`);
  const t0 = Date.now() - 400 * 864e5; for (let i = 0; i < n; i++) ins.run(...c.filter((x) => x !== 'id').map((x) => x === 'em' ? t0 + i * 700000 : x === 'utilizador' ? 'u' + (i % 7) : x === 'acao' ? (i % 50 === 0 ? 'acesso.revelado' : 'tarefa.criada') : x === 'entidade' ? 'e' + i : x === 'detalhe' || x === 'dados' ? '{}' : 'x')); d.exec('COMMIT'); }
function medir(f, n = 40) { for (let i = 0; i < 3; i++) f(); const t = []; for (let i = 0; i < n; i++) { const a = performance.now(); f(); t.push(performance.now() - a); } t.sort((a, b) => a - b); return { p50: +t[Math.floor(n * .5)].toFixed(3), p95: +t[Math.floor(n * .95)].toFixed(3) }; }
const out = { gerado: new Date().toISOString(), linhas: 41789, ambiente: 'node ' + process.version + ', SQLite em memória, mesmo processo, 3 aquecimentos + 40 amostras' };
for (const [nome, ate] of [['v8 (até 0026)', '0026'], ['v9 (até 0027)', '0027']]) {
  const d = base(ate); encher(d, 41789); const agora = Date.now();
  out[nome] = {
    listagem500: medir(() => d.prepare('SELECT * FROM auditoria ORDER BY em DESC LIMIT 500').all()),
    porAcao: medir(() => d.prepare("SELECT * FROM auditoria WHERE acao LIKE ? ORDER BY em DESC LIMIT 500").all('acesso%')),
    contadorRevelacoes: medir(() => d.prepare("SELECT count(*) n FROM auditoria WHERE utilizador = ? AND acao = 'acesso.revelado' AND em > ?").get('u3', agora - 3600e3), 200),
  };
}
console.log(JSON.stringify(out, null, 1));
writeFileSync('C:/dev/razao-dinamica/erp/docs/auditoria-final/evidencias/testes/integracao/ab-auditoria-indices.json', JSON.stringify(out, null, 2));
