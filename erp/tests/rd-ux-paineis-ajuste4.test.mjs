// RD-UX-10, ajuste 4 (17/12): O meu trabalho sem espaço vazio por baixo das colunas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../backoffice/styles.css', import.meta.url), 'utf8');
const bloco = css.slice(css.indexOf('/* RD-UX-10, ajuste 4 (17/12)'));

test("as três colunas deram lugar ao posto de trabalho (fila e trabalho aberto)", () => {
  assert.ok(css.includes("/* RD-UX-10, ajuste 4 (17/12)"));
  assert.doesNotMatch(app, /od-colunas od-3/);
  assert.match(app, /<section class="panel posto-fila"/);
});

