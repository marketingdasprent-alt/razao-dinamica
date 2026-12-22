import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../backoffice/styles.css', import.meta.url), 'utf8');
// Verificações estáticas; as medidas em browser estão em Shared/RD-EXCELLENCE-002/dev-parcial-ux2.
test('D6: erros de campos obrigatórios mostrados no formulário', () => {
  assert.match(app, /addEventListener\('invalid'[\s\S]{0,400}preventDefault/);
  assert.match(app, /className = 'campo-erro'/);
  assert.match(css, /\.campo-erro\s*\{/);
});
test('D8: menu rola sozinho e Acesso rápido não sai da vista', () => {
  assert.match(css, /\.sidebar > nav \{[^}]*overflow-y: auto/);
  assert.match(css, /\.sidebar > \.nav-quick[^{]*\{[^}]*margin-top: 8px/);
});
test('D7: botões de ajuda com alvo de 44 px em ecrã estreito/táctil', () => {
  assert.match(css, /max-width: 760px\), \(pointer: coarse\)\s*\{\s*\.campo-ajuda \{ width: 44px; height: 44px/);
});
test('D2: selo «Em construção» visível e alinhado', () => {
  assert.match(app, /nav-em-construcao">Em construção/);
  assert.match(css, /\.nav-link:has\(\.nav-em-construcao\) \{ display: grid/);
});
