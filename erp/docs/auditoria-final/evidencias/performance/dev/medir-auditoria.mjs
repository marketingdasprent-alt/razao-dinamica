// RD-EXCELLENCE-001 (DEV): mede as consultas do registo de ações com e sem os índices da migração 0027.
// Ambiente: node:sqlite em memória (não D1), dados sintéticos. Uso: node medir-auditoria.mjs [linhas]
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const M = new URL('../../../../../migrations/', import.meta.url);
const N = Number(process.argv[2] || 41789);
const base = (comIndices) => {
  const s = new DatabaseSync(':memory:');
  for (const f of readdirSync(M).sort()) { if (!comIndices && f.startsWith('0027')) continue; s.exec(readFileSync(new URL(f, M), 'utf8')); }
  s.exec('BEGIN'); const ins = s.prepare('INSERT INTO auditoria (em,utilizador,acao,entidade,entidade_id,detalhe) VALUES (?,?,?,?,?,?)');
  const agora = Date.now();
  for (let i = 0; i < N; i++) ins.run(agora - (N - i) * 60000, 'u' + (i % 12), i % 50 === 0 ? 'cofre.anomalia' : 'acesso.revelado', 'cliente', 'c' + (i % 1000), '{}');
  s.exec('COMMIT'); return s;
};
const consultas = {
  'ultimas 500 (ecrã Auditoria)': ['SELECT id,em,acao FROM auditoria ORDER BY id DESC LIMIT 500', []],
  'ordenar por em DESC LIMIT 500': ['SELECT * FROM auditoria ORDER BY em DESC LIMIT 500', []],
  'anomalia por utilizador (cofre)': ["SELECT 1 FROM auditoria WHERE utilizador = ? AND acao = 'cofre.anomalia' AND em > ?", ['u3', Date.now() - 600000]],
  'revelações 10 min por utilizador': ["SELECT COUNT(*) n FROM auditoria WHERE utilizador = ? AND acao = 'acesso.revelado' AND em > ?", ['u3', Date.now() - 600000]],
};
const pct = (a, p) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
const res = { ambiente: { node: process.version, motor: 'node:sqlite em memória', linhas: N, repeticoes: 200 }, resultados: [] };
for (const [nome, comIndices] of [['antes (sem 0027)', false], ['depois (com 0027)', true]]) {
  const s = base(comIndices);
  for (const [q, [sql, args]] of Object.entries(consultas)) {
    const st = s.prepare(sql); const t = [];
    for (let i = 0; i < 200; i++) { const a = performance.now(); st.all(...args); t.push(performance.now() - a); }
    const plano = s.prepare('EXPLAIN QUERY PLAN ' + sql).all(...args).map((r) => r.detail).join(' | ');
    res.resultados.push({ fase: nome, consulta: q, p50_ms: +pct(t, .5).toFixed(3), p95_ms: +pct(t, .95).toFixed(3), plano });
  }
}
writeFileSync(new URL('auditoria-indices.json', import.meta.url), JSON.stringify(res, null, 2));
console.table(res.resultados.map((r) => ({ fase: r.fase, consulta: r.consulta, p50: r.p50_ms, p95: r.p95_ms, plano: r.plano.slice(0, 60) })));
