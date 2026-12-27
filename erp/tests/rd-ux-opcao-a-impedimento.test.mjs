// RD-UX-10, opção A: "Bloqueada" deixa de existir; qualquer impedimento é "Com impedimento" e mostra tipo e motivo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');
const data = readFileSync(new URL('../backoffice/data.js', import.meta.url), 'utf8');

function carregarDados() {
  const ctx = { window: {}, console, Date, Math };
  vm.createContext(ctx);
  vm.runInContext(data, ctx);
  return ctx.window.RD;
}

test('opção A: "Bloqueada" sai dos estados e "Não aplicável" continua', () => {
  const R = carregarDados();
  const ids = R.STATES.map((s) => s.id);
  assert.ok(!ids.includes('bl'));
  assert.ok(!R.STATES.some((s) => /Bloquead/.test(s.label)));
  assert.equal(R.STATES.find((s) => s.id === 'ad').label, 'Com impedimento');
  assert.equal(R.STATES.find((s) => s.id === 'na').label, 'Não aplicável');
  assert.ok(!Object.values(R.TRANSITIONS).flat().includes('bl'));
});

test('opção A: qualquer tipo de impedimento dá "Com impedimento"', () => {
  const R = carregarDados();
  for (const tipo of ['documentos', 'cliente', 'acesso', 'outro']) {
    const c = R.derive({ st: 'ex', due: new Date(2027, 0, 20), imp: [{ tipo, motivo: 'x' }] });
    assert.equal(c.trava, 'ad', tipo);
    assert.equal(c.shown, 'ad', tipo);
  }
  assert.equal(R.derive({ st: 'na', due: null, imp: [] }).shown, 'na');
});

test('opção A: o modo demo não mostra "Bloqueada"', () => {
  const R = carregarDados();
  for (let m = 0; m < 12; m++) for (const r of R.getMonth(2026, m)) for (const c of Object.values(r.cells)) {
    assert.notEqual(c.shown, 'bl'); assert.notEqual(c.trava, 'bl');
  }
});

test('opção A: tipo e motivo aparecem no Mapa, na Ficha e em O meu trabalho; Painel conta "Com impedimento"', () => {
  assert.doesNotMatch(app, /'Bloqueadas'|>Bloqueadas</);
  assert.match(app, /kpi\('doc', 'st-ad', 'Com impedimento', n\.ad/);
  assert.match(app, /const impItem = \(i\) => \(IMP_TIPOS\[i\.tipo\].*i\.motivo.*'resolve ' \+ U\(i\.resolve\)\.name.*'desde '/);
  assert.match(app, /const impTxt = \(c\) => c && c\.trava \? \(c\.imp \|\| \[\]\)\.map\(impItem\)/);
  // Mapa: a dica da célula junta os sinais dos cantos (item 3) e o tipo e motivo do impedimento.
  assert.match(app, /const dica = \[sinais, impTxt\(cell\)\]\.filter\(Boolean\)\.join\('\. '\)/);
  assert.match(app, /title="\$\{esc\(dica\)\}"/);
  assert.equal((app.match(/\$\{impNota\(rows\.cells\[o\.id\]\)\}/g) || []).length, 1, 'Obrigações da Ficha');
  assert.match(app, /\$\{resumoSub\(rows\.cells\[o\.id\]\)\}/, 'Resumo da Ficha (sublinha)');
  assert.match(app, /\(IMP_TIPOS\[i\.tipo\] \|\| 'Outro'\) \+ ': ' \+ i\.motivo \+ \(i\.resolve/);
});
