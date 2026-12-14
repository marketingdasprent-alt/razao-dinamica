import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync, crc32 } from 'node:zlib';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { extrair, gerarSql, lerXlsx, validarOrigem, validarSaida } from '../scripts/importar-segredos.mjs';
import { decifrar } from '../worker/cofre.mjs';
import { ambiente } from './_helpers.mjs';

const env = { CHAVE_COFRE: 'ab'.repeat(32) };
const IDA = 'X-' + crypto.randomUUID(); const IDB = 'X-' + crypto.randomUUID();
const LINHAS = [
  { 'Empresa': 'Sintética A', 'Finanças ': 111111111, 'Pass Finanças ': 'Sint#A1', 'Seg. Social': '22222222222', 'Pass Seg. Social': 'Sint#SS', 'Certidão Permanente': '0000-0000-0000' },
  { 'Empresa': 'Sintética B', 'Finanças ': '222222222', 'Pass Finanças ': "O'Neil#2" },
  { 'Empresa': 'Sem NIF', 'Pass Finanças ': 'x' },
  { 'Empresa': 'Duplicada', 'Finanças ': '111111111', 'Pass Finanças ': 'outra' },
];

function zip(ficheiros) { // zip mínimo para testar o leitor de xlsx com dados sintéticos
  const loc = []; const cen = []; let off = 0;
  for (const [nome, conteudo] of Object.entries(ficheiros)) {
    const n = Buffer.from(nome); const d = deflateRawSync(Buffer.from(conteudo)); const crc = crc32(Buffer.from(conteudo));
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(crc, 14); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(Buffer.byteLength(conteudo), 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(crc, 16); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(Buffer.byteLength(conteudo), 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42);
    loc.push(h, n, d); cen.push(c, n); off += 30 + n.length + d.length;
  }
  const cb = Buffer.concat(cen); const e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(cen.length / 2, 10); e.writeUInt32LE(cb.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...loc, cb, e]);
}

test('importar: extrai por NIF, ignora linhas sem NIF e duplicados', () => {
  const { segredos, semNif, duplicados } = extrair(LINHAS);
  assert.equal(semNif, 1); assert.equal(duplicados, 1);
  assert.deepEqual(segredos.filter((s) => s.nif === '111111111').map((s) => s.pl), ['Portal das Finanças', 'Segurança Social Direta', 'Certidão Permanente']);
  assert.equal(segredos.find((s) => s.pl === 'Certidão Permanente').c, '0000-0000-0000');
});

test('importar: SQL só tem cifra, decifra com a chave e liga ao acesso certo', async () => {
  const { segredos } = extrair(LINHAS);
  const ids = [{ id: IDA, nif: '111111111', plataforma: 'Portal das Finanças' }, { id: IDB, nif: '222222222', plataforma: 'Portal das Finanças' }];
  const r = await gerarSql(env, segredos, [{ results: ids }], 1700000000000);
  assert.equal(r.cifrados, 2); assert.deepEqual(r.semAcesso, { 'Segurança Social Direta': 1, 'Certidão Permanente': 1 });
  for (const claro of ['Sint#A1', "O'Neil#2", 'Sint#SS']) assert.ok(!r.sql.includes(claro));
  assert.ok(r.sql.includes('UPDATE acessos SET titular')); assert.ok(!r.sql.includes('Sintética'));
});

for (const [rotulo, tcDe, esperado] of [['técnico Administrativo', 'af', 'af'], ['técnico que não é Administrativo', 'tc1', 'sg']]) {
  test(`importar: SQL aplica-se, decifra e titular = ${rotulo ? (esperado === 'af' ? 'o Administrativo técnico' : 'o Administrador') : ''}`, async () => {
    const { env: e, ids, ck, mk } = await ambiente(); const c = await mk(); await e.DB.prepare('UPDATE clientes SET tc = ? WHERE id = ?').bind(ids[tcDe], c.id).run(); // contorna a validação de perfil do cliente
    const { tratar } = await import('../worker/index.mjs'); const { pedido } = await import('./_helpers.mjs');
    const a = (await (await tratar(pedido('POST', '/api/acessos', { id: 'X-' + crypto.randomUUID(), client: c.id, platform: 'Portal das Finanças', type: 'segredo_externo', holder: ids.ad, valid: null, state: 'ativo', ref: '' }, ck.sg), e)).json()).acesso;
    const { segredos } = extrair([{ 'Finanças': '501442600', 'Pass Finanças': 'Sint#Final9' }]);
    const r = await gerarSql(e, segredos, [{ id: a.id, nif: '501442600', plataforma: 'Portal das Finanças' }]);
    for (const linha of r.sql.trim().split('\n')) await e.DB.prepare(linha).run();
    const s = await e.DB.prepare('SELECT iv,cifra FROM segredos WHERE acesso=?').bind(a.id).first();
    assert.equal((await decifrar(e, a.id, s)).p, 'Sint#Final9');
    const t = await e.DB.prepare('SELECT titular, ver FROM acessos WHERE id=?').bind(a.id).first();
    assert.equal(t.titular, ids[esperado]); assert.equal(t.ver, 2);
    assert.equal((await e.DB.prepare("SELECT COUNT(*) n FROM auditoria WHERE acao='acessos.segredos_importados'").first()).n, 1);
  });
}

test('importar: lê xlsx (strings partilhadas e inline) com cabeçalhos', () => {
  const x = zip({
    'xl/sharedStrings.xml': '<sst><si><t>Finanças </t></si><si><t>Pass Finanças</t></si><si><t>A&amp;B#1</t></si></sst>',
    'xl/worksheets/sheet1.xml': '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row r="2"><c r="A2"><v>333333333</v></c><c r="B2" t="s"><v>2</v></c></row></sheetData></worksheet>',
  });
  const l = lerXlsx(x); assert.equal(l.length, 1); assert.equal(l[0]['Pass Finanças'], 'A&B#1');
  assert.equal(extrair(l).segredos[0].nif, '333333333');
});

test('importar: recusa origem dentro do repositório e saída fora de .local', () => {
  const fora = mkdtempSync(join(tmpdir(), 'rd-')); const f = join(fora, 'a.json'); writeFileSync(f, '[]');
  assert.ok(validarOrigem(f, mkRepo()));
  assert.throws(() => validarOrigem(f, fora), /fora do repositório/);
  assert.throws(() => validarSaida(join(fora, 's.sql'), join(fora, '.local')), /\.local/);
  assert.ok(validarSaida(join(fora, '.local', 's.sql'), join(fora, '.local')));
});
function mkRepo() { const d = mkdtempSync(join(tmpdir(), 'repo-')); mkdirSync(d, { recursive: true }); return d; }
