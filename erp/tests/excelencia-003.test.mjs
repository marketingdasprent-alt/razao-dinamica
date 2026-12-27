// RD-EXCELLENCE-002 (v11): regressões do front-end afirmadas sobre o fonte; o comportamento em Chrome real
// (viewport/zoom exatos) está medido com scripts/medir-ux.mjs e guardado em Shared/RD-EXCELLENCE-002/dev/evidencias.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../backoffice/styles.css', import.meta.url), 'utf8');

test('REV-01: o login usa o mesmo resumo de erros acessível dos restantes formulários', () => {
  assert.match(app, /const montarResumo = \(form, itens\)/);
  assert.match(app, /caixa\.setAttribute\('role', 'alert'\)/);
  assert.match(app, /montarResumo\(e\.target, /);
  assert.match(app, /Email: indique um email válido\./);
  assert.match(app, /Palavra-passe: indique a palavra-passe\./);
});

test('UX-002: cliente novo cabe num ecrã (2 grupos essenciais + «Mais dados» recolhido)', () => {
  assert.match(app, /<details class="cf-mais">/);
  assert.doesNotMatch(app, /<details class="cf-mais" open/);
  assert.match(app, /Mais dados <span class="muted">\(opcionais\)<\/span>/);
  assert.match(css, /\.cf-essencial \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css, /@media \(max-width: 1000px\)/);
  // O botão Guardar e o feedback continuam no formulário (sem perder funcionalidade).
  assert.match(app, /data-carteira-feedback/);
  assert.match(app, /Guardar cliente/);
});

test('UX-002: campo opcional inválido abre «Mais dados» antes de mostrar o erro', () => {
  assert.match(app, /const mais = el\.closest\('details'\); if \(mais && !mais\.open\) mais\.open = true;/);
});

test('VIS-04: «Concluídas» a zero é neutro; o verde só aparece com trabalho concluído', () => {
  assert.match(app, /tile\(n\.ok > 0 \? 't-su' : 't-su-zero'/);
  assert.match(css, /\.stat-tile\.t-su-zero \{ background: var\(--surface\); \}/);
});

test('F-H: o selo «Prazo por validar» quebra linha em vez de sobrepor a data', () => {
  assert.match(css, /\.dash \.mini-table td:not\(\.num\):not\(\.cli\) \{ white-space: normal !important; \}/);
});

test('UX-003: «por validar» é um aviso à parte (não é atraso) que abre o Mapa filtrado', () => {
  assert.match(app, /kpi-alerta kpi-pv" href="#\/s08-mapa-mensal\?pv=1&cols="/);
  assert.match(app, /pv: q\.pv === '1'/);
  assert.match(app, /pv: pv \? '1' : '0'/);
  assert.match(app, /\(!f\.pv \|\| !!cell\.passouPorValidar\)/);
  assert.match(app, /if \(f\.pv && !vis\.some\(\(x\) => x\.passouPorValidar\)\) return false;/);
  // O KPI de atraso continua a contar só n.at (nenhuma regra contabilística mudou).
  assert.match(app, /<span class="val">\$\{n\.at\}<a class="kpi-alerta kpi-pv"/);
});

test('F-A: «Mudar estado para» começa num marcador, não num estado por omissão', () => {
  assert.match(app, /<option value="" selected disabled>Escolher o novo estado…<\/option>/);
  assert.match(app, /if \(!st\) \{ \$\('#pop-st', pop\)\.setAttribute\('aria-invalid', 'true'\)/);
});

test('F-J: o botão de ajuda da Carteira quebra linha a 375 px (sem scroll horizontal)', () => {
  assert.match(css, /@media \(max-width: 560px\) \{ \.btn\.btn-ghost\.ajuda-painel, \.ajuda-painel \{ flex: 0 1 auto; max-width: 100%;/);
});

test('UX-010: barra lateral sem scroll interno a 720 px de altura', () => {
  assert.match(css, /@media \(min-width: 1000px\) and \(max-height: 760px\) \{ \.sidebar nav \.nav-link \{ height: 32px !important;/);
});

test('UX-013: alvos de 24 px (chip por validar e seletores do Mapa)', () => {
  assert.match(css, /\.dash \.kpi-alerta \{ min-height: 24px;/);
  assert.match(css, /#map-table input\[type="checkbox"\][^{]*\{ width: 24px; height: 24px; \}/);
});

test('UX-006: ecrã fora do menu de qualquer cargo diz que não faz parte da versão (não «sem permissão»)', () => {
  const perfis = readFileSync(new URL('../backoffice/perfis.js', import.meta.url), 'utf8');
  assert.match(perfis, /const foraDoMenu = \(slug\)/);
  assert.match(app, /!allowed\(slug\) && UI\.foraDoMenu\(slug\)/);
  assert.match(app, /Módulo fora desta versão/);
  // A permissão continua a ser decidida pelo servidor e pelo menu: nada foi concedido.
  assert.match(app, /não tem acesso a este ecrã/);
});

test('VIS-03: valores dos indicadores alinhados pelo topo com a etiqueta em duas linhas', () => {
  assert.match(css, /\.kpi-row \.kpi-card \{ align-items: flex-start; padding-block: 12px; \}/);
  assert.match(css, /\.kpi-row \.kpi-card \.lbl \{ min-height: 2\.6em;|\.kpi-row \.kpi-card \.lbl \{ min-height: 2\.6em; display: flex/);
});
