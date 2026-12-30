// RD-UX-10: cronómetro flutuante volta sempre à página; Resumo da Ficha mostra "Prazo por validar".
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');

test('RD-UX-10: janela flutuante tem "Voltar à página" e fechar devolve o cronómetro à página', () => {
  assert.match(app, /data-pip-act="pagina"/);
  assert.match(app, /function pipParaPagina\(\)/);
  assert.match(app, /function cronoAbrir\(focar\) \{[^}]*if \(pip\) \{ pipParaPagina\(\); return; \}/);
  assert.match(app, /pagehide[\s\S]{0,200}cronoAbrirPainel\(false\)/);
});

test('RD-UX-10: janela flutuante abre pequena', () => {
  assert.match(app, /requestWindow\(\{ width: 320, height: 240/);
});

test('RD-UX-10: Resumo da Ficha mostra "Prazo por validar" como o Mapa', () => {
  assert.match(app, /const resumoBadge = \(c\) => .*Prazo por validar/);
  assert.match(app, /const resumoSub = \(c\) => .*Prazo por validar/);
  assert.match(app, /fc-st">\$\{resumoPrincipal\(rows\.cells\[o\.id\]\)\}/);
});
