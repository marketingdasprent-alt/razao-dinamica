// RD-UX-10, ajuste 2 (17/12): O meu trabalho em três colunas, ficha (Resumo e Obrigações) sem rolagem da página,
// Histórico sem painel esticado, cronómetro com título e estado legíveis, mapa com uma obrigação a toda a largura,
// formulário do cliente em colunas com o botão no fim e Configurações sem painéis esticados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../backoffice/styles.css', import.meta.url), 'utf8');
const bloco = css.slice(css.indexOf('/* RD-UX-10, ajuste 2 (17/12)'));

test('o bloco do ajuste 2 existe e fica no fim da folha de estilos', () => {
  assert.ok(css.includes('/* RD-UX-10, ajuste 2 (17/12)'));
  assert.ok(bloco.length > 1000);
});

test('O meu trabalho: três colunas, sem a última a ocupar a linha toda', () => {
  assert.match(app, /od-colunas od-3/);
  assert.match(app, /\['od-c1', prioCard\], \['od-c2', prazosCard \+ esperaCard\], \['od-c3', bcPainel\(\) \+ tempoCard \+ tarefasCard\]/);
  assert.match(bloco, /\.dash-op > \.od-colunas\.od-3 \{ grid-template-columns: repeat\(3, minmax\(0, 1fr\)\); \}/);
  assert.match(bloco, /\.painel-grelha\.duas\.od-3 > :last-child:nth-child\(odd\) \{ grid-column: auto; \}/);
});

test('listas com rolagem reservam o espaço da barra (o texto não fica tapado)', () => {
  assert.match(bloco, /\.card \.rola, [^{]*\{ scrollbar-gutter: stable; \}/);
});

test('estado vazio nos cartões: ícone à esquerda, título e frase empilhados', () => {
  assert.match(bloco, /\.dash \.card \.state-box \{ display: grid; grid-template-columns: 32px minmax\(0, 1fr\);/);
  assert.match(bloco, /\.fc-colunas \.fc-card \.state-box \{ flex: none; display: grid;/);
});

test('cronómetro: título e estado em linhas próprias, sem quebrar palavras', () => {
  assert.match(bloco, /\.crono-flutuante:not\(\.min\) \.crono-tit \{ flex-direction: column;/);
  assert.match(bloco, /\.crono-cab h2, \.crono-est, \.crono-cab \[data-action="crono-pip"\] \{ white-space: nowrap; \}/);
});

test('mapa com poucas obrigações: largura total e estado por extenso', () => {
  assert.match(app, /map-wrap\$\{cols\.length <= 4 \? ' map-largo' : ''\}/);
  assert.match(app, /<span class="nome" aria-hidden="true">\$\{esc\(s\.label\)\}<\/span>/);
  assert.match(bloco, /\.cellbtn \.nome \{ display: none; \}/);
  assert.match(bloco, /\.map-largo table\.map \{ width: 100%; \}/);
  assert.doesNotMatch(css, /#map-table table\.map \{ width: auto; \}/, 'a regra que encolhia a tabela saiu');
});

test('ficha: Resumo e Obrigações em colunas de cartões, dentro do ecrã', () => {
  assert.match(app, /fc-grelha resumo fc-colunas"><div class="fc-col">\$\{obrig\}<\/div><div class="fc-col">\$\{tks\}\$\{info\}<\/div><div class="fc-col">\$\{alertCard\}\$\{docCard\}\$\{ativ\}<\/div>/);
  assert.match(app, /fc-grelha oito-quatro alta fc-colunas"><div class="fc-col">\$\{obrig\}<\/div><div class="fc-col">\$\{cal\}\$\{ult\}<\/div>/);
  assert.match(bloco, /\.fc:has\(\.fc-grelha\.fc-colunas\) \{ height: var\(--tela\); min-height: 0; \}/);
  assert.match(bloco, /\.fc-colunas > \.fc-col \{ display: flex; flex-direction: column; gap: var\(--lacuna\); min-width: 0; min-height: 0; max-height: 100%; \}/);
  assert.match(bloco, /\.fc-grelha\.fc-colunas \.fc-card > :is\(ul, \.rola, \.fc-tw, \.fc-dl, \.fc-card-lista\) \{ flex: 0 1 auto; min-height: 0; overflow: auto; \}/);
  // Obrigações do mês numa linha: nome, estado, prazo.
  assert.match(bloco, /\.fc-colunas \.fc-ob:not\(\.fc-ob2\) li > \.fc-st \{ grid-row: 1; grid-column: 2;/);
});

test('ficha, Histórico: o painel acaba no último registo e o autor fica à direita', () => {
  assert.match(bloco, /\.fc-body > \.panel:not\(\.fc-portal\) \{ flex: 0 1 auto; \}/);
  assert.match(bloco, /\.tl-larga > li \{ grid-template-columns: 150px minmax\(0, 1fr\) auto;/);
});

test('cliente: três grupos em colunas e o botão Guardar no fim (sem flutuar)', () => {
  for (const g of ['cf-g1', 'cf-g2', 'cf-g3']) assert.ok(app.includes(`cf-grupo ${g}`), g);
  assert.ok(app.indexOf('cf-g1') < app.indexOf("panel('Identificação e contactos'"));
  assert.ok(app.indexOf("panel('Morada e sítio web'") < app.indexOf('cf-g2'), 'morada fica no primeiro grupo');
  assert.ok(app.indexOf('cf-g3') < app.indexOf("panel('Representante legal'"));
  assert.match(bloco, /form\[data-carteira-form\] \.form-pe \{ position: static;/);
  assert.match(bloco, /\.cf-colunas \{ display: grid; grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1\.25fr\) minmax\(0, 1fr\);/);
  assert.match(bloco, /@media \(min-width: 1180px\) and \(max-width: 1399px\) \{\r?\n  \.cf-colunas \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \}/);
});

test('Configurações: duas colunas que empilham, sem painéis esticados', () => {
  assert.equal((app.match(/<div class="cfg-col">/g) || []).length, 2);
  assert.match(bloco, /\.content\[data-ecra="s27-configuracoes"\] > \.grid\.cfg-grelha \{ flex: none; grid-auto-rows: auto; align-items: start; \}/);
  assert.match(app, /\['Por email', 'Não enviadas nesta versão'\]/);
});
