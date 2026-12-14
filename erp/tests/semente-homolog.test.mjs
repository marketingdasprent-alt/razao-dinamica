import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';

test('semente sintética restaura todos os módulos sem sessões e com objetos consistentes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rd-semente-'));
  try {
    const r = spawnSync(process.execPath, ['scripts/semente-homolog.mjs', '--pepper=pepper-teste-sintetico', '--chave=' + 'a'.repeat(64), '--out=' + dir], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON');
    for (const f of readdirSync('migrations').filter(x => x.endsWith('.sql')).sort()) db.exec(readFileSync(join('migrations', f), 'utf8'));
    db.exec('BEGIN'); db.exec(r.stdout); db.exec('COMMIT');
    for (const [tabela, minimo] of Object.entries({ utilizadores: 6, clientes: 6, obrigacoes: 1, tarefas: 4, horas: 4, acessos: 3, segredos: 3, pedidos: 3, documentos: 1, pedido_documentos: 1, portal_utilizadores: 2 })) {
      assert.ok(db.prepare(`SELECT count(*) AS n FROM ${tabela}`).get().n >= minimo, tabela);
    }
    assert.equal(db.prepare('SELECT count(*) AS n FROM sessoes').get().n, 0);
    assert.equal(db.prepare('SELECT count(*) AS n FROM portal_sessoes').get().n, 0);
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
    const objetos = JSON.parse(readFileSync(join(dir, 'homolog-objetos.json'), 'utf8'));
    const docs = db.prepare('SELECT chave,sha256 FROM documentos').all();
    assert.equal(objetos.length, docs.length);
    for (const d of docs) {
      const o = objetos.find(x => x.chave === d.chave); assert.ok(o);
      assert.equal(createHash('sha256').update(Buffer.from(o.base64, 'base64')).digest('hex'), d.sha256);
    }
    const contas = readFileSync(join(dir, 'homolog-contas.txt'), 'utf8').trim().split('\n');
    assert.equal(contas.length, 8);
    assert.ok(contas.every(c => c.split('\t')[0].endsWith('@homolog.test')));
    assert.equal(db.prepare('SELECT count(*) AS n FROM portal_utilizadores WHERE deve_mudar_pw = 1').get().n, 2);
    db.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
