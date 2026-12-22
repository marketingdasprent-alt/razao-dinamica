// RD-UX-10 (17/12): O meu trabalho como posto de trabalho. Fila do dia à esquerda, trabalho aberto à direita com
// as mesmas peças das páginas de detalhe (obrigação, tarefa, pedido), sem duplicar código nem sair do ecrã.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../backoffice/styles.css', import.meta.url), 'utf8');
const bloco = css.slice(css.indexOf('---------- RD-UX-10: O meu trabalho como posto de trabalho'));

test('as páginas de detalhe e o posto partilham as mesmas peças', () => {
  assert.match(app, /function obrigacaoPartes\(y, m, cid, oid\)/);
  assert.match(app, /const tarefaPartes = \(t\) =>|function tarefaPartes\(t\)/);
  assert.match(app, /function bPedidoCorpo\(p\)|const bPedidoCorpo = \(p\) =>/);
  assert.match(app, /obrigacaoPartes\(app\.map\.y, app\.map\.m, q\.c \|\| 'C002', q\.o \|\| 'ivad'\)/, 'a página da obrigação usa as peças');
  assert.match(app, /openLayer\('drawer', p\.title, bPedidoCorpo\(p\)/, 'a gaveta do pedido usa as peças');
});

test('as ações da obrigação gravam no período do formulário, não no do mapa', () => {
  assert.match(app, /data-y="\$\{/);
  assert.match(app, /form\.dataset\.y/);
});

test('o endereço guarda filtro, âmbito e trabalho aberto', () => {
  assert.match(app, /const postoChave = \(it\) =>/);
  assert.match(app, /const sel = q\.sel \|\| \(items\[0\] \? postoChave\(items\[0\]\) : ''\)/);
  assert.match(app, /data-posto-sel=/);
  assert.match(app, /<section class="panel posto-fila" aria-labelledby="pf-h">/);
  assert.match(app, /data-posto-det=/);
});

test('o painel antigo saiu', () => {
  assert.doesNotMatch(app, /aLadoTrabalho/);
  assert.doesNotMatch(app, /kpi-row mt-kpis/);
  assert.doesNotMatch(app, /od-colunas od-3/);
});

test('estilos: o posto cabe no ecrã e rola por dentro', () => {
  assert.ok(bloco.length > 500, 'bloco do posto existe');
  assert.match(bloco, /\.dash\.posto \{ height: var\(--tela\)/);
  assert.match(bloco, /\.pf-chip/);
  assert.match(bloco, /\.pd-grelha/);
});

test('LEDs neon discretos: só em estados, sem movimento para quem o pede', () => {
  const led = css.slice(css.indexOf('---------- RD-UX-10: LEDs neon discretos'));
  assert.ok(led.length > 300);
  assert.match(led, /:root\[data-theme="dark"\] \{ --led-verde: 100, 214, 172;/);
  assert.match(led, /\.posto-det::before \{/);
  assert.match(led, /@media \(prefers-reduced-motion: no-preference\)/);
  assert.match(led, /@media \(forced-colors: active\)/);
});
