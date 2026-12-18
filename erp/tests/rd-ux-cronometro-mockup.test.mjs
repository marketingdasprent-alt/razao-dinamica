// RD-UX-10: painel do cronómetro alinhado com o mockup (campos com rótulo, tarefa, estado no cabeçalho).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../backoffice/styles.css', import.meta.url), 'utf8');

test('ordem do painel: relógio, campos, botões; rótulos visíveis', () => {
  assert.match(app, /return face \+ campos \+ .*?botoes \+ '<p class="muted timer-today" id="tm-today"><\/p>';/);
  assert.match(app, /<label for="tm-cli">Cliente<\/label>/);
  assert.match(app, /<label for="tm-act">Atividade<\/label>/);
  assert.doesNotMatch(app, /class="sr-only" for="tm-cli"/);
});

test('tarefa: só as minhas em aberto, gravadas, do cliente escolhido; segue para o servidor ao iniciar', () => {
  assert.match(app, /t\.persisted && t\.owner === ME\(\) && t\.col !== 'Concluída' && \(!cli \|\| t\.client === cli\)/);
  assert.match(app, /<label for="tm-task">Tarefa<\/label>/);
  assert.match(app, /client: aSel\.client \|\| null, task: aSel\.task \|\| null, activity: aSel\.activity/);
  assert.match(app, /const aSel = \{ client: '', activity: 'Lançamentos', task: '' \};/);
});

test('cabeçalho mostra Em curso ou Em pausa', () => {
  assert.match(app, /c \? \(c\.running \? 'Em curso' : 'Em pausa'\) : ''/);
  assert.match(css, /\.timer-par \{ display: grid; grid-template-columns: 1fr 1fr;/);
  assert.match(css, /\.crono-est\.on \{/);
});
