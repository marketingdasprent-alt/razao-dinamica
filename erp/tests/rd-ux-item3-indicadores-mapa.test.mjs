// RD-UX-10, decisões do item 3 (17/12): indicadores «Com impedimento» e «Tarefas de hoje» em O meu trabalho
// e cantos das células do Mapa (atraso, impedimento, prazo por validar).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

await import('../backoffice/perfis.js');
const UI = globalThis.RDUI;
const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../backoffice/styles.css', import.meta.url), 'utf8');

// Itens como o app.js os monta em S['meu-trabalho'] (d = dias até ao prazo).
const tarefa = (extra = {}) => ({ tipo: 'Tarefa', espera: false, bloqueio: false, atraso: false, ...extra });
const obrigacao = (extra = {}) => ({ tipo: 'Obrigação', espera: false, bloqueio: false, atraso: false, porValidar: false, ...extra });
const pedido = (extra = {}) => ({ tipo: 'Pedido', espera: true, bloqueio: false, atraso: false, ...extra });
const passa = (it, f, d) => UI.passaTrabalho(it, f, d, -2);

test('Com impedimento: só obrigações com impedimento aberto, no prazo ou já atrasadas', () => {
  assert.equal(passa(obrigacao({ bloqueio: true }), 'impedimento', 5), true);
  assert.equal(passa(obrigacao({ bloqueio: true, atraso: true }), 'impedimento', -3), true);
  assert.equal(passa(obrigacao(), 'impedimento', 5), false);
  assert.equal(passa(tarefa({ bloqueio: true }), 'impedimento', 0), false, 'tarefas não têm impedimento de obrigação');
  assert.equal(passa(pedido(), 'impedimento', 0), false);
  assert.equal(passa({ tipo: 'Cliente', regime: true }, 'impedimento', 0), false);
});

test('Com impedimento e fora do prazo continua a contar como Em atraso', () => {
  const it = obrigacao({ bloqueio: true, atraso: true });
  assert.equal(passa(it, 'atraso', -3), true);
  assert.equal(passa(it, 'impedimento', -3), true);
});

test('Tarefas de hoje: tarefas abertas com prazo hoje', () => {
  assert.equal(passa(tarefa(), 'tarefas-hoje', 0), true);
  assert.equal(passa(tarefa(), 'tarefas-hoje', -1), false, 'atrasada não é de hoje');
  assert.equal(passa(tarefa(), 'tarefas-hoje', 1), false);
  assert.equal(passa(tarefa(), 'tarefas-hoje', NaN), false, 'sem prazo não conta');
  assert.equal(passa(obrigacao(), 'tarefas-hoje', 0), false);
  assert.equal(passa(pedido(), 'tarefas-hoje', 0), false);
});

test('os filtros existentes mantêm as regras', () => {
  assert.equal(passa(obrigacao({ porValidar: true }), 'atraso', -2), false);
  assert.equal(passa(obrigacao(), 'atraso', -2), true);
  assert.equal(passa(pedido({ conferir: true }), 'atraso', -2), false);
  assert.equal(passa(obrigacao({ bloqueio: true }), 'prioridades', 9), true);
  assert.equal(passa(pedido(), 'resposta', 3), true);
  assert.equal(passa(tarefa(), 'tarefas', 20), true);
  assert.equal(passa(tarefa(), 'semana', 0), true);
  assert.equal(passa(tarefa(), 'semana', 6), false);
});

test('O meu trabalho: seis indicadores no topo, cada um um link que filtra a fila', () => {
  assert.match(app, /impedimento: 'Com impedimento', 'tarefas-hoje': 'Tarefas de hoje'/);
  assert.match(app, /const passa = \(it, f\) => UI\.passaTrabalho\(it, f, qtdDias\(it\.prazo\), inicioSemana\)/);
  assert.match(app, /kpi\('doc', 'st-ad', 'Com impedimento', conta\('impedimento'\), lista\('impedimento'\)\)/);
  assert.match(app, /kpi\('', 'i-tasks', 'Tarefas de hoje', conta\('tarefas-hoje'\), lista\('tarefas-hoje'\)\)/);
  const linha = app.match(/<div class="kpi-row mt-kpis">(.*)<\/div>/)[1];
  const ordem = ['Prioridades', 'Atrasadas', 'Com impedimento', 'Tarefas de hoje', 'A aguardar resposta', 'Tempo hoje'].map((l) => linha.indexOf(`'${l}'`));
  assert.ok(ordem.every((i, k) => i > 0 && (k === 0 || i > ordem[k - 1])), 'ordem dos indicadores');
  assert.match(app, /\['prioridades', 'resposta', 'impedimento', 'tarefas-hoje'\]\.includes\(filtro\)/, 'filtro ativo aparece nos atalhos da lista');
  assert.match(css, /\.kpi-row\.mt-kpis:has\(> :nth-child\(5\)\) \{ grid-template-columns: repeat\(3, minmax\(0, 1fr\)\); \}/);
  assert.match(css, /\.mt-kpis \.kpi-card \{ gap: 8px; padding-inline: 12px; \}/);
  assert.match(css, /@media \(min-width: 1180px\) and \(max-width: 1599px\) \{ \.mt-kpis \.kpi-card \.ico \{ display: none; \} \}/, 'a 1280 os seis cabem sem cortar');
});

test('Mapa: marcação das células', () => {
  const at = { st: 'ex', shown: 'at', trava: '', passouPorValidar: false };
  const atImp = { st: 'pe', shown: 'at', trava: 'ad', passouPorValidar: false };
  const imp = { st: 'pe', shown: 'ad', trava: 'ad', passouPorValidar: false };
  const pv = { st: 'pe', shown: 'pe', trava: '', passouPorValidar: true };
  const ids = (c) => UI.marcasCelula(c).map((m) => m.id);
  assert.deepEqual(ids(at), ['at']);
  assert.deepEqual(ids(atImp), ['at', 'imp']);
  assert.deepEqual(ids(imp), ['imp']);
  assert.deepEqual(ids(pv), ['pv']);
  assert.deepEqual(ids({ st: 'ex', shown: 'ex', trava: '' }), []);
  assert.deepEqual(ids({ st: 'na', shown: 'na', phases: [] }), []);
  assert.deepEqual(UI.MARCAS_CELULA.map((m) => m.label), ['Em atraso', 'Com impedimento', 'Prazo por validar']);
});

test('Mapa: canto com texto acessível, código e cor da etapa mantidos, legenda e tema escuro', () => {
  assert.match(app, /const marcas = UI\.marcasCelula\(cell\)/);
  assert.match(app, /class="cellbtn st-\$\{s\.id\}"/, 'a cor continua a ser a do estado apresentado');
  assert.match(app, /\$\{ic\(s\.icon\)\}\$\{s\.code\}/, 'o código continua visível');
  assert.match(app, /\$\{sinais \? '\. ' \+ sinais : ''\}/, 'aria-label diz os sinais');
  assert.match(app, /\$\{dica \? ` title="\$\{esc\(dica\)\}"` : ''\}/, 'title com os sinais');
  assert.match(app, /<i class="mk mk-\$\{mk\.id\}" aria-hidden="true"><\/i>/);
  assert.match(app, /<ul class="map-marcas" aria-label="Cantos das células">/);
  for (const id of ['at', 'imp', 'pv']) assert.match(css, new RegExp(`\\.mk-${id}::after \\{`));
  assert.match(css, /--mk-at: #B42318; --mk-imp: #C98A12; --mk-pv: #7A4A00;/);
  assert.match(css, /--mk-at: #F0857F; --mk-imp: #E2B65C; --mk-pv: #F3DFA8;/, 'cores próprias no tema escuro');
  assert.doesNotMatch(css, /\.cellbtn\.st-at::after/, 'o canto de atraso já não depende só da cor do estado');
});
