// RD-UX-10: acertos depois da comparação tela a tela com os mockups.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../backoffice/styles.css', import.meta.url), 'utf8');

test('atraso num só selo com a etapa; impedimento com o tipo e a etapa ao lado', () => {
  assert.match(app, /'Em atraso · trabalho: ' \+ ST\(c\.st\)\.label/);
  assert.match(app, /'Com impedimento' \+ \(t \? ' · ' \+ t : ''\)/);
  assert.match(app, /const cellBadge = \(c\) => c\.shown === 'at' \? atBadge\(c\)/);
  assert.match(app, /<span>\$\{esc\(impItem\(i\)\)\}<\/span>/, 'popover do Mapa mostra quem resolve e desde');
});

test('Painel: impedimentos por tipo, Prontas para submissão e selo completo na tabela', () => {
  assert.match(app, /'Com impedimento', n\.ad, impPorTipo/);
  assert.match(app, /'Prontas para submissão', n\.ps/);
  assert.match(app, /e\.cell \? resumoBadge\(e\.cell\) : badge\(e\.st\)/);
});

test('Carteira com Estado e Pedidos com Obrigação ligada', () => {
  assert.ok(app.includes("th('status', 'Estado')"));
  assert.match(app, /\$\{at\} em atraso/);
  assert.match(app, /h: 'Obrigação ligada'/);
  assert.match(css, /\.cl-table th:nth-child\(5\), \.cl-table td:nth-child\(5\) \{ display: none; \}/);
  assert.match(css, /\.fc-ob:not\(\.fc-ob2\) li > \.fc-st \{ grid-row: 2;/);
});
