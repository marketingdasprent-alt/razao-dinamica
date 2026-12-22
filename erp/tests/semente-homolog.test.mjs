import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { tratar } from '../worker/rotas.mjs';

test('semente restaura dados sem documentos órfãos e permite envio pela API autenticada', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rd-semente-'));
  try {
    const args = ['scripts/semente-homolog.mjs', '--pepper=pepper-teste-sintetico', '--chave=' + 'a'.repeat(64), '--out=' + dir];
    const r = spawnSync(process.execPath, args, { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON');
    for (const f of readdirSync('migrations').filter(x => x.endsWith('.sql')).sort()) db.exec(readFileSync(join('migrations', f), 'utf8'));
    assert.doesNotMatch(r.stdout, /PRAGMA\s+defer_foreign_keys/i);
    db.exec(r.stdout);
    for (const [tabela, minimo] of Object.entries({ utilizadores: 6, clientes: 6, obrigacoes: 1, tarefas: 4, horas: 4, acessos: 3, segredos: 3, pedidos: 3, contactos: 2, portal_utilizadores: 2 })) {
      assert.ok(db.prepare(`SELECT count(*) AS n FROM ${tabela}`).get().n >= minimo, tabela);
    }
    for (const tabela of ['sessoes', 'portal_sessoes', 'documentos', 'pedido_documentos']) assert.equal(db.prepare(`SELECT count(*) AS n FROM ${tabela}`).get().n, 0, tabela);
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
    const contas = readFileSync(join(dir, 'homolog-contas.txt'), 'utf8').trim().split('\n');
    assert.equal(contas.length, 8);
    assert.ok(contas.every(c => c.split('\t')[0].endsWith('@homolog.test')));
    assert.equal(db.prepare('SELECT count(*) AS n FROM portal_utilizadores WHERE deve_mudar_pw = 1').get().n, 2);
    const item = JSON.parse(readFileSync(join(dir, 'homolog-documentos.json'), 'utf8'))[0];
    assert.equal(db.prepare('SELECT estado FROM pedidos WHERE id = ?').get(item.pedido).estado, 'aberto');
    const ops = (sql, a) => ({ first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }), run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...a).changes) } }) });
    const DB = { prepare: (sql) => ({ ...ops(sql, []), bind: (...a) => ({ ...ops(sql, a), _sql: sql, _a: a }) }), batch: async (list) => { db.exec('BEGIN'); try { for (const x of list) db.prepare(x._sql).run(...x._a); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } } };
    const armazenados = new Map();
    const DOCS = { put: async (k, v) => armazenados.set(k, Buffer.from(v)), get: async k => armazenados.has(k) ? { body: armazenados.get(k) } : null, delete: async k => armazenados.delete(k) };
    const env = { DB, DOCS, PEPPER: 'pepper-teste-sintetico', CHAVE_COFRE: 'a'.repeat(64) };
    const [email, , palavra] = contas.find(x => x.startsWith('administrador@')).split('\t');
    const origem = 'https://homolog.invalid';
    const entrada = await tratar(new Request(origem + '/api/auth/entrar', { method: 'POST', headers: { origin: origem, 'content-type': 'application/json' }, body: JSON.stringify({ email, palavra }) }), env);
    const cookie = entrada.headers.get('set-cookie').split(';')[0];
    const resposta = await tratar(new Request(origem + '/api/documentos/carregar', { method: 'POST', headers: { origin: origem, cookie, 'content-type': 'application/octet-stream', 'x-pedido': item.pedido, 'x-nome': encodeURIComponent(item.nome) }, body: Buffer.from(item.base64, 'base64') }), env);
    assert.equal(resposta.status, 200);
    assert.equal(armazenados.size, 1);
    assert.equal(db.prepare('SELECT count(*) AS n FROM documentos').get().n, 1);
    assert.equal(db.prepare('SELECT estado FROM pedidos WHERE id = ?').get(item.pedido).estado, 'recebido');
    assert.equal(db.prepare('SELECT count(*) AS n FROM pedido_documentos WHERE pedido = ?').get(item.pedido).n, 1);
    db.close();
    const antes = readFileSync(join(dir, 'homolog-contas.txt'), 'utf8');
    writeFileSync(join(dir, 'homolog-segredos'), 'preservado');
    const repetida = spawnSync(process.execPath, args, { encoding: 'utf8' });
    assert.notEqual(repetida.status, 0);
    assert.equal(repetida.stdout, '');
    assert.equal(readFileSync(join(dir, 'homolog-contas.txt'), 'utf8'), antes);
    assert.equal(readFileSync(join(dir, 'homolog-segredos'), 'utf8'), 'preservado');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
