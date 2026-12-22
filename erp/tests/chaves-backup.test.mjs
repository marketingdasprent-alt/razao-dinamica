// B07 e B08 com dados sintéticos: rotação da CHAVE_COFRE e backup cifrado com teste de restauro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { cifrar, decifrar } from '../worker/cofre.mjs';
import { recifrar, linhasDe } from '../scripts/rodar-chave-cofre.mjs';
import { cifrarBackup, decifrarBackup, testarRestauro } from '../scripts/backup-d1.mjs';

const ANTIGA = 'ab'.repeat(32); const NOVA = 'cd'.repeat(32);

test('B07: recifra todos os segredos num SQL; a chave nova decifra os mesmos valores e a antiga deixa de servir', async () => {
  const s = new DatabaseSync(':memory:');
  s.exec('CREATE TABLE segredos (acesso TEXT PRIMARY KEY, iv TEXT NOT NULL, cifra TEXT NOT NULL, atualizado_em INTEGER NOT NULL)'); // colunas de 0006
  const valores = {};
  for (let i = 1; i <= 3; i++) {
    const id = 'a_00000000000' + i; valores[id] = { u: 'utilizador-' + i, p: "Senha'Sintetica#" + i, c: '' };
    const c = await cifrar({ CHAVE_COFRE: ANTIGA }, id, valores[id]);
    s.prepare('INSERT INTO segredos (acesso,iv,cifra,atualizado_em) VALUES (?,?,?,0)').run(id, c.iv, c.cifra);
  }
  const exportWrangler = JSON.stringify([{ results: s.prepare('SELECT acesso, iv, cifra FROM segredos').all(), success: true }]);
  const { total, sql } = await recifrar(linhasDe(exportWrangler), ANTIGA, NOVA);
  assert.equal(total, 3);
  for (const v of Object.values(valores)) assert.ok(!sql.includes(v.p) && !sql.includes(v.u), 'SQL sem valores em claro');
  s.exec(sql);
  for (const l of s.prepare('SELECT acesso, iv, cifra FROM segredos').all()) {
    assert.deepEqual(await decifrar({ CHAVE_COFRE: NOVA }, l.acesso, l), valores[l.acesso]);
    await assert.rejects(decifrar({ CHAVE_COFRE: ANTIGA }, l.acesso, l));
  }
  // Recusas: chave errada não gera SQL parcial; chaves iguais ou mal formadas.
  const linhas = linhasDe(JSON.stringify(s.prepare('SELECT acesso, iv, cifra FROM segredos').all()));
  await assert.rejects(recifrar(linhas, ANTIGA, NOVA), /não decifram/);
  await assert.rejects(recifrar(linhas, NOVA, NOVA), /diferente/);
  await assert.rejects(recifrar(linhas, NOVA, 'curta'), /64/);
  assert.throws(() => linhasDe('[{"x":1}]'), /Export inválido/);
});

test('B08: backup cifrado restaura igual; chave errada ou ficheiro alterado são recusados', () => {
  const sql = Buffer.from("CREATE TABLE clientes (id TEXT, nome TEXT);\nINSERT INTO clientes VALUES ('c1','Cliente Sintético');\n");
  const chave = 'ef'.repeat(32);
  const enc = cifrarBackup(sql, chave);
  assert.ok(!enc.includes(Buffer.from('Cliente Sintético')));
  assert.ok(decifrarBackup(enc, chave).equals(sql));
  assert.deepEqual(testarRestauro(decifrarBackup(enc, chave)), { clientes: 1 });
  assert.throws(() => decifrarBackup(enc, '01'.repeat(32)));
  const mexido = Buffer.from(enc); mexido[mexido.length - 1] ^= 1;
  assert.throws(() => decifrarBackup(mexido, chave));
  assert.throws(() => cifrarBackup(sql, 'curta'), /64/);
});
