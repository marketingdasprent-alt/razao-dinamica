// RD-UX-10, ajuste de painéis (17/12): painéis pela altura do conteúdo com teto, detalhe da tarefa compacto
// e arrastar tarefas entre colunas do quadro (com janela quando a mudança pedir dados).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

await import('../backoffice/perfis.js');
const UI = globalThis.RDUI;
const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../backoffice/styles.css', import.meta.url), 'utf8');
const bloco = css.slice(css.indexOf('/* RD-UX-10, ajuste de painéis (17/12)'));

test('moverTarefa: só estados reais e diferentes do atual', () => {
  const t = { id: 'A-1', col: 'A fazer' };
  assert.deepEqual(UI.moverTarefa(t, 'Em curso'), { para: 'Em curso', campos: [] });
  assert.deepEqual(UI.moverTarefa(t, 'Concluída'), { para: 'Concluída', campos: [] });
  assert.equal(UI.moverTarefa(t, 'A fazer'), null, 'largar na mesma coluna não faz nada');
  assert.equal(UI.moverTarefa(t, 'Arquivada'), null, 'estado que não existe no servidor');
  assert.equal(UI.moverTarefa(null, 'Em curso'), null);
});

test('moverTarefa: hoje nenhuma mudança pede dados (o servidor só pede o estado)', () => {
  assert.equal(UI.REQUISITOS_MOVER.length, 0);
  for (const de of UI.ESTADOS_TAREFA) for (const para of UI.ESTADOS_TAREFA) {
    const m = UI.moverTarefa({ col: de }, para);
    if (m) assert.equal(m.campos.length, 0);
  }
});

test('moverTarefa: uma regra com campos faz abrir a janela, filtrada pela coluna de origem', () => {
  const regras = [
    { para: 'Concluída', campos: [{ nome: 'nota', rotulo: 'Nota de conclusão', tipo: 'nota' }] },
    { para: 'Em curso', de: 'Concluída', campos: [{ nome: 'motivo', rotulo: 'Motivo da reabertura', tipo: 'texto' }] }
  ];
  assert.deepEqual(UI.moverTarefa({ col: 'Em curso' }, 'Concluída', regras).campos.map((c) => c.nome), ['nota']);
  assert.deepEqual(UI.moverTarefa({ col: 'Concluída' }, 'Em curso', regras).campos.map((c) => c.nome), ['motivo']);
  assert.deepEqual(UI.moverTarefa({ col: 'A fazer' }, 'Em curso', regras).campos, []);
});

test('quadro: cartões arrastáveis só para quem pode alterar, colunas como zonas de largar', () => {
  assert.match(app, /podeAlterarTarefa\(t\) \? ` draggable="true" data-k-id="\$\{esc\(t\.id\)\}"`/);
  assert.match(app, /<section class="k-col" aria-label="\$\{col\}" data-k-col="\$\{col\}">/);
  for (const ev of ['dragstart', 'dragend', 'dragover', 'dragleave', 'drop']) assert.ok(app.includes(`addEventListener('${ev}'`), ev);
  assert.match(app, /function aMoverPara\(id, para\)[\s\S]*?UI\.moverTarefa\(t, para\)[\s\S]*?janelaForm\('Mover para '/);
  assert.match(app, /acao: 'estado', id: t\.id, versao: t\.versao, para/, 'grava com controlo de versão, como os botões');
  assert.match(app, /class="k-dica">Arraste um cartão/);
  assert.match(app, /aBotoesEstado\(t, true\)/, 'os botões continuam a ser a via pelo teclado');
  assert.match(css, /\.k-col\.k-alvo \{/);
});

test('detalhe da tarefa: dados em pares, edição numa linha, ajuda da duração fora da grelha', () => {
  assert.match(app, /panel\('Detalhes da tarefa', `<div class="td-dados">\$\{dados\}<\/div>`\)/);
  assert.match(app, /class="td-form" data-a-form="editar-tarefa"[\s\S]*?<div class="grid g-3"><div class="field"><label for="a-et-prazo">/);
  assert.match(app, /<p class="td-ajuda" id="a-ht-ajuda">/);
  assert.doesNotMatch(app, /<h3 style="font-size:var\(--fs-14\)">Registar tempo manualmente/);
  assert.match(bloco, /\.td-dados \.dl \{ grid-template-columns: minmax\(96px, auto\) minmax\(0, 1fr\) minmax\(96px, auto\) minmax\(0, 1fr\)/);
});

test('painéis pela altura do conteúdo, com teto (computador)', () => {
  const desk = bloco.slice(bloco.indexOf('@media (min-width: 1180px) {'));
  assert.match(desk, /\.content > \.sup[^{]*#map-table > \.table-wrap \{ flex: 0 1 auto; min-height: 0; \}/);
  assert.match(desk, /\.content > \.kanban \{ flex: 0 1 auto;[^}]*align-items: start; \}/);
  assert.match(desk, /\.content > \.kanban > \.k-col \{ max-height: 100%;/);
  assert.match(desk, /\.content > :is\(\.lista-form, \.lista-so\) \{ flex: 0 1 auto;[^}]*align-items: start; \}/);
  // Mapa com uma obrigação: volta a ocupar a largura (pedido do Luiz, 17/12); ver rd-ux-paineis-ajuste2.
  assert.match(desk, /\.dash > \.painel-grelha \{ align-items: start; \}/);
  // O meu trabalho cabe no ecrã; as listas longas rolam dentro do cartão.
  assert.match(desk, /\.dash\.dash-op \{ height: var\(--tela\); min-height: 0; \}/);
  assert.match(desk, /\.dash-op > \.od-colunas \{ flex: 1 1 0; min-height: 0;[^}]*grid-template-rows: minmax\(0, 1fr\)/);
  assert.match(desk, /\.dash-op \.od-col > \.card > \.rola[^{]*\{ flex: 0 1 auto; min-height: 0; overflow: auto; \}/);
  assert.match(desk, /\.dash-op \.od-lista > li \{ min-height: 36px;/);
});
