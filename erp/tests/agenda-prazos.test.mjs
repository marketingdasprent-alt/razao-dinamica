// Nenhum prazo legal pode ficar fora da agenda: o ecrã conhece todas as regras do servidor e carrega os meses de referência certos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { OBRIGACOES, prazo } from '../worker/obrigacoes.mjs';

await import('../backoffice/perfis.js');
const UI = globalThis.RDUI;
const window = {};
runInNewContext(readFileSync(new URL('../backoffice/data.js', import.meta.url), 'utf8'), { window });
const doEcra = [...window.RD.OBLIGATIONS, ...(window.RD.OBRIGACOES_ANUAIS || [])];
const ativas = OBRIGACOES.filter((o) => o.confirmado);
const coletiva = { tipo: 'Coletiva', regime: 'mensal', trabalhadores: 1, intracom: 1, selo: 1, nao_res: 1, contab: 'Organizada' };

test('o ecrã conhece todas as obrigações que o servidor gera', () => {
  for (const o of ativas) {
    const e = doEcra.find((x) => x.id === o.id);
    assert.ok(e, 'sem definição no ecrã: ' + o.id);
    assert.equal(e.due.join(), o.due.join(), o.id);
    for (let m = 0; m < 12; m++) if (e.meses) assert.equal(e.meses.includes(m), o.aplica(coletiva, m), `${o.id}, mês ${m}`);
  }
  assert.equal(new Set(doEcra.map((o) => o.id)).size, doEcra.length, 'ids repetidos');
});

test('todo o prazo legal está nos períodos carregados no mês em que vence (2026 a 2030)', () => {
  let vistos = 0;
  for (let y = 2026; y <= 2030; y++) for (let m = 0; m < 12; m++) for (const o of ativas) {
    if (!o.aplica(coletiva, m)) continue;
    const [ay, am] = prazo(o, y, m).split('-').map(Number);
    const carregados = UI.periodosComPrazos(new Date(ay, am - 1, 1)).map((p) => p.join('-'));
    assert.ok(carregados.includes(y + '-' + m), `${o.id} de ${m + 1}/${y} vence em ${am}/${ay}`); vistos++;
  }
  assert.ok(vistos > 600);
});

test('períodos: três meses de referência anteriores e o mês corrente, com mudança de ano', () => {
  assert.deepEqual(UI.periodosComPrazos(new Date(2027, 0, 31)), [[2026, 9], [2026, 10], [2026, 11], [2027, 0]]);
});
