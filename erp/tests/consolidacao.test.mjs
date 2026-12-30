import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

test('Atualização local preserva a fila anterior e a integridade da base', () => {
  const db = new DatabaseSync(':memory:');
  const pasta = new URL('../migrations/', import.meta.url);
  try {
    db.exec('PRAGMA foreign_keys = ON');
    for (const nome of readdirSync(pasta).filter(n => n.endsWith('.sql')).sort()) {
      db.exec(readFileSync(new URL(nome, pasta), 'utf8'));
      if (nome.startsWith('0029_')) db.exec("INSERT INTO armazenamento_pendente (chave, criado_em) VALUES ('teste', 1)");
    }
    assert.equal(db.prepare("SELECT tentativas FROM armazenamento_pendente WHERE chave = 'teste'").get().tentativas, 0);
    for (const tabela of ['login_falhas_conta','configuracoes','emails_fila','recuperacoes','rgpd_pedidos']) {
      assert.ok(db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").get(tabela), tabela);
    }
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  } finally { db.close(); }
});

test('Login inclui a marca 3D e os recursos locais dos dois painéis', () => {
  const base = new URL('../backoffice/', import.meta.url);
  const app = readFileSync(new URL('app.js', base), 'utf8');
  assert.ok(app.includes('assets/logo-3d-vertical.svg'));
  for (const nome of ['logo-3d-vertical.svg','login-cena.svg','login-rd2-fundo.svg','login-rd2-grafico.svg','login-rd2-simbolo.png']) {
    assert.ok(readFileSync(new URL('assets/' + nome, base)).length > 0, nome);
  }
});
