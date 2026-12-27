// RD-EXCELLENCE-001 segunda ronda: regressões de UX/acessibilidade que vivem no código do front-end (afirmações sobre o fonte;
// o comportamento no browser está medido em docs/auditoria-final/evidencias/{antes,depois}/dev).
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../backoffice/styles.css', import.meta.url), 'utf8');

test('UX-005: estados vazios e colunas do Kanban usam h2 (sem salto h1→h3 no DOM)', () => {
  assert.match(app, /const h = 'h2', acoes/);
  assert.equal((app.match(/<h2>\$\{col\}<span class="muted">/g) || []).length, 2);
  assert.doesNotMatch(app, /<h3>\$\{col\}/);
  assert.match(css, /\.state-box\.compacta h2 \{/);
});

test('UX-014: resumo de erros acessível substitui o balão nativo (alerta, foco, ligações, aria-invalid)', () => {
  assert.match(app, /document\.addEventListener\('invalid'/);
  assert.match(app, /e\.preventDefault\(\);[^\n]*\n[^\n]*\n\s*\(form\._invalidos/); // v11: a montagem passou para montarResumo (REV-01)
  assert.match(app, /caixa\.setAttribute\('role', 'alert'\)/);
  assert.match(app, /caixa\.focus\(\)/);
  assert.match(app, /setAttribute\('aria-invalid', 'true'\)/);
  assert.match(css, /\.resumo-erros \{/);
});

test('UX-002: formulário de cliente com barra «Guardar» fixa e campo do mês legível a 1180-1399 px', () => {
  assert.match(css, /UX-002[\s\S]*min-width: 1180px\) and \(max-width: 1399px\)[\s\S]*firstMonth/);
  assert.match(css, /max-height: 900px\)[\s\S]*form\[data-carteira-form\] \.form-pe \{ position: sticky; bottom: 0/);
});

test('A11Y-02/03/04, UX-007/008: alvos de 24 px, contraste do contador, pesquisa a 200%, atalhos espaçados, Painel limitado a 2000 px+', () => {
  assert.match(css, /WCAG 2\.5\.8/);
  assert.match(css, /\.fc-chip \.n \{ background: #0F7766; \}/);
  assert.match(css, /max-width: 900px\) \{ \.topbar \.search-global \{[^}]*\} \.topbar \.search-global span, \.topbar \.search-global kbd \{ display: none; \}/);
  assert.match(css, /\.quick-bar \{ display: flex; flex-wrap: wrap;[^}]*gap: var\(--s-2\)/);
  assert.match(css, /min-width: 2000px\) \{ \.content\[data-ecra="s03-dashboard"\] \{ max-width: 1840px/);
});
