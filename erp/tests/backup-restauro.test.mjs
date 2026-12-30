// RD-INTEGRITY-002: a verificação do backup não pode falhar só porque as tabelas vêm fora da ordem pai -> filho,
// mas continua a detetar um backup com linhas órfãs reais.
import test from 'node:test';
import assert from 'node:assert/strict';
import { testarRestauro } from '../scripts/backup-d1.mjs';

const FORA_DE_ORDEM = `
CREATE TABLE filhos (id TEXT PRIMARY KEY, pai TEXT NOT NULL REFERENCES pais(id));
CREATE TABLE pais (id TEXT PRIMARY KEY);
INSERT INTO filhos VALUES ('f1','p1');
INSERT INTO filhos VALUES ('f2','p1');
INSERT INTO pais VALUES ('p1');
`;

test('RD-INT2 • restauro verificado com tabelas fora da ordem pai -> filho', () => {
  assert.deepEqual(testarRestauro(Buffer.from(FORA_DE_ORDEM)), { filhos: 2, pais: 1 });
});
test('RD-INT2 • restauro com a ordem correta continua a passar', () => {
  const certo = `CREATE TABLE pais (id TEXT PRIMARY KEY); CREATE TABLE filhos (id TEXT PRIMARY KEY, pai TEXT REFERENCES pais(id));
    INSERT INTO pais VALUES ('p1'); INSERT INTO filhos VALUES ('f1','p1');`;
  assert.deepEqual(testarRestauro(Buffer.from(certo)), { filhos: 1, pais: 1 });
});
test('RD-INT2 • restauro com linhas órfãs reais é recusado', () => {
  const orfao = FORA_DE_ORDEM.replace("INSERT INTO pais VALUES ('p1');", '');
  assert.throws(() => testarRestauro(Buffer.from(orfao)), /órf|FOREIGN KEY|foreign/i);
});
