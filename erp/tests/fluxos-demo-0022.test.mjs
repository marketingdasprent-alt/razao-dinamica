// RD-FLUXOS-01 (0022) no modo de demonstração: impedimento à parte da etapa e sempre com motivo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarRegisto } from '../server/registo.mjs';

test('modo demo: "Com impedimento" não é etapa e todo impedimento tem tipo, motivo e quem resolve', () => {
  const registo = criarRegisto(':memory:');
  try {
    const { dados } = registo;
    assert.equal(dados.STATES.find((s) => s.id === 'ad').label, 'Com impedimento');
    let comImpedimento = 0;
    for (let m = 0; m < 12; m++) {
      for (const { cells } of dados.getMonth(2026, m)) {
        for (const cell of Object.values(cells)) {
          assert.ok(!['ad', 'bl'].includes(cell.st), 'etapa antiga gravada: ' + cell.st);
          for (const i of cell.imp || []) {
            assert.ok(['documentos', 'cliente', 'acesso', 'outro'].includes(i.tipo));
            assert.ok(i.motivo && i.motivo.length <= 500);
            assert.ok(i.resolve && i.desde);
          }
          if (cell.trava) { comImpedimento++; assert.ok(cell.imp.length, 'trava sem impedimento'); }
        }
      }
    }
    assert.ok(comImpedimento > 0, 'o modo demo deve mostrar obrigações com impedimento');
  } finally { registo.fechar(); }
});
