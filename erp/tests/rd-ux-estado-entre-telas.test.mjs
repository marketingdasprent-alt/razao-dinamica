// RD-UX-10: a mesma obrigação mostra a mesma etiqueta (incluindo "Em atraso") no Mapa, no detalhe e na Ficha do cliente.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');

test('RD-UX-10: cellBadge mostra "Em atraso" e conserva a etapa de trabalho', () => {
  const def = app.match(/const cellBadge = \(c\) => .*/)[0];
  // Um só selo, como nos mockups: Em atraso · trabalho: <etapa>.
  assert.match(def, /c\.shown === 'at' \? atBadge\(c\)/);
  assert.match(app, /const atBadge = \(c\) => .*'Em atraso · trabalho: ' \+ ST\(c\.st\)\.label/);
});

test('RD-UX-10: Ficha > Obrigações usa a mesma etiqueta do Mapa e do detalhe', () => {
  const ficha = app.match(/const obrig = card\('', 'i-cal', 'Obrigações fiscais'.*/)[0];
  assert.match(ficha, /cellBadge\(rows\.cells\[o\.id\]\)/);
  assert.doesNotMatch(ficha, /badge\(st\(o\)\)/, 'a Ficha não pode mostrar só a etapa persistida');
  assert.match(app, /popover-body">\$\{cellBadge\(cell\)\}/);
  assert.match(app, /Referência: ' \+ period \+ ' \| ' \+ cellBadge\(cell\)/);
});
