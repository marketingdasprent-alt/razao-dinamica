// RD-UX-10, ajuste 3 (17/12): Painel sem espaço vazio a meio (duas colunas que empilham os cartões)
// e edição de cargos numa página própria, em vez de abrir por baixo da lista.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../backoffice/styles.css', import.meta.url), 'utf8');
const bloco = css.slice(css.indexOf('/* RD-UX-10, ajuste 3 (17/12)'));

test('Painel: duas colunas que empilham os cartões, sem a grelha de três que deixava um buraco', () => {
  assert.match(app, /painel-grelha tres dash-colunas"><div class="dash-col dc-1">\$\{mapa\}/);
  assert.match(app, /<div class="dash-col dc-2">\$\{agenda\}\$\{tasks\}/);
  assert.doesNotMatch(app, /<div class="painel-grelha tres">\$\{mapa\}\$\{agenda\}\$\{tasks\}<\/div>/);
  assert.match(bloco, /\.dash-col \{ display: flex; flex-direction: column;/);
  assert.match(bloco, /grid-template-columns: minmax\(0, 1\.15fr\) minmax\(0, 1fr\); align-items: start;/);
  assert.match(bloco, /@media \(max-width: 1179px\) \{\s*\.dash-colunas > \.dash-col \{ display: contents; \}/);
});

test('Cargos: Editar permissões é uma ligação para a página do cargo', () => {
  assert.match(app, /href="\$\{esc\(url\('s23-permissoes', \{ cargo: c\.id \}\)\)\}" data-c1-cargo-link=/);
  assert.match(app, /if \(app\.real\) return q\?\.cargo \? paginaCargoC1\(q\.cargo\) : permissoesC1\(\);/);
  assert.doesNotMatch(app, /data-c1="cargo-abrir"/);
  assert.doesNotMatch(app, /c1\.aberto/);
});

test('Cargos: a lista já não desenha o editor por baixo', () => {
  assert.match(app, /alvo\.innerHTML = lista \+ aviso;/);
  assert.match(app, /alvo\.innerHTML = editorCargoC1\(c\);/);
});

test('Cargos: novo, guardar, cancelar e eliminar voltam à lista com o foco no sítio certo', () => {
  assert.match(app, /if \(acao === 'cargo-novo'\) \{ c1\.tab = 'cargos'; location\.hash = url\('s23-permissoes', \{ cargo: 'novo' \}\);/);
  assert.match(app, /const sairCargoC1 = \(id, aviso\) =>/);
  assert.match(app, /sairCargoC1\(r\.cargo\.id,/);
  assert.match(app, /sairCargoC1\('novo', 'Cargo eliminado\.'\)/);
  assert.match(app, /c1\.voltarFoco = null;/);
});

test('Cargos: o caminho mostra Permissões > Cargo', () => {
  assert.match(app, /slug === 's23-permissoes' && q\.cargo\) return base\.concat\(\[\['Utilizadores e permissões', '#\/s23-permissoes'\]/);
});

test('Página do cargo cabe no ecrã: só a matriz rola, com cabeçalho fixo', () => {
  assert.match(bloco, /\.content\[data-ecra="s23-permissoes"\]:has\(> \.c1-cargo-pagina\) \{ height: max\(var\(--altura-ecra\), 620px\); \}/);
  assert.match(bloco, /\.c1-cargo-pagina #c1-cargo > \.table-wrap \{ flex: 0 1 auto; min-height: 0; overflow: auto;/);
  assert.match(bloco, /\.c1-cargo-pagina \.c1-matriz thead th \{ position: sticky; top: 0;/);
});
