import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { criarRegisto } from '../server/registo.mjs';

const base = { y: 2026, m: 10, o: 'ivad' };
function alvoValido(registo, estado) {
  for (const { client, cells } of registo.dados.getMonth(base.y, base.m)) {
    for (const [o, cell] of Object.entries(cells)) {
      if (cell.due && (!estado || cell.st === estado)) return { ...base, c: client.id, o };
    }
  }
  throw new Error('Sem obrigação de teste aplicável.');
}

test('persiste estado e histórico e rejeita uma escrita concorrente', () => {
  const registo = criarRegisto(':memory:');
  try {
    const alvo = alvoValido(registo);
    const { cell } = registo.base(alvo);
    const st = registo.transicoes(alvo)[0];
    const pedido = { ...alvo, st, motivo: 'Revisão do período', evid: 'REF-001', ver: 0 };
    const [evento] = registo.alterar('AD', [pedido]);
    assert.equal(evento.from, cell.st);
    assert.equal(evento.st, st);
    assert.equal(evento.ver, 1);
    assert.equal(registo.listar('AD')[0].st, st);
    assert.throws(() => registo.alterar('AD', [pedido]), { status: 409 });
  } finally { registo.fechar(); }
});

test('nega escrita de auditor e de técnico fora da carteira', () => {
  const registo = criarRegisto(':memory:');
  try {
    const alvo = alvoValido(registo);
    const st = registo.transicoes(alvo)[0];
    assert.throws(() => registo.alterar('AU', [{ ...alvo, st, ver: 0 }]), { status: 403 });
    const outro = registo.dados.clients.find(c => c.tc !== 'u4');
    assert.throws(() => registo.alterar('TC', [{ ...alvo, c: outro.id, st, ver: 0 }]), { status: 403 });
    assert.equal(registo.listar('AD').length, 0);
  } finally { registo.fechar(); }
});

test('exige comprovativo e motivo, preserva o lote em caso de falha e regista a anulação', () => {
  const registo = criarRegisto(':memory:');
  try {
    const alvo = alvoValido(registo, 'ps');
    assert.throws(() => registo.alterar('AD', [{ ...alvo, st: 'su', ver: 0 }]), { status: 422 });
    assert.throws(() => registo.alterar('AD', [{ ...alvo, st: 'bl', ver: 0 }]), { status: 422 });
    const valido = { ...alvo, st: 'su', ver: 0, evid: 'REF-001' };
    assert.throws(() => registo.alterar('AD', [valido, valido]), { status: 409 });
    assert.equal(registo.listar('AD').length, 0);
    const [evento] = registo.alterar('AD', [valido]);
    const [anulado] = registo.alterar('AD', [{ ...alvo, st: 'ps', ver: evento.ver, anular: true }]);
    assert.equal(anulado.tipo, 'anulacao');
    assert.equal(anulado.evid, '');
    assert.equal(registo.listar('AD').length, 2);
  } finally { registo.fechar(); }
});

test('reabre a base com o histórico e o comentário guardados', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rd-fluxo-teste-'));
  const path = join(dir, 'teste.sqlite');
  let registo = criarRegisto(path);
  try {
    const alvo = alvoValido(registo);
    const st = registo.base(alvo).cell.st;
    registo.alterar('AD', [{ ...alvo, st, ver: 0, comentario: 'Revisão fictícia' }]);
    registo.fechar();
    registo = criarRegisto(path);
    assert.equal(registo.listar('AD')[0].comentario, 'Revisão fictícia');
  } finally {
    registo.fechar();
    rmSync(dir, { recursive: true, force: true });
  }
});
