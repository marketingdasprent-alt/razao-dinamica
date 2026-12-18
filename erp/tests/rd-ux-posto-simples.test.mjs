// RD-UX-11 (17/12): «O meu trabalho» mais simples para quem tem pouca prática, sem mudar a estrutura.
// Próximo passo em palavras simples, ação antes da consulta, dica do filtro e «Como funciona».
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';


await import('../backoffice/perfis.js');
const UI = globalThis.RDUI;
const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../backoffice/styles.css', import.meta.url), 'utf8');

test('próximo passo da obrigação segue o estado, sem siglas', () => {
  assert.equal(UI.guiaTrabalho({ tipo: 'Obrigação', estado: 'pe' }).titulo, 'Começar o trabalho');
  assert.match(UI.guiaTrabalho({ tipo: 'Obrigação', estado: 'ps' }).texto, /«Submetida»/);
  for (const st of ['pe', 'ex', 'rv', 'ps', 'su']) assert.doesNotMatch(UI.guiaTrabalho({ tipo: 'Obrigação', estado: st }).texto, /\b(PE|EX|RV|PS|SU|CI)\b/);
});

test('impedimento, decisão e atraso têm prioridade e tom próprio', () => {
  const imp = UI.guiaTrabalho({ tipo: 'Obrigação', estado: 'ex', bloqueio: true, imp: [{ motivo: 'extratos de novembro' }] });
  assert.equal(imp.titulo, 'Resolver o impedimento'); assert.equal(imp.tom, 'aviso'); assert.match(imp.texto, /Falta: extratos de novembro/);
  const dec = UI.guiaTrabalho({ tipo: 'Obrigação', estado: 'pe', decidir: 'x', bloqueio: true });
  assert.equal(dec.titulo, 'Decidir se esta obrigação se mantém');
  const at = UI.guiaTrabalho({ tipo: 'Obrigação', estado: 'ex', atraso: true });
  assert.equal(at.tom, 'risco'); assert.match(at.texto, /^Já passou do prazo\./);
});

test('tarefas, pedidos e regime de IVA também dizem o que fazer', () => {
  assert.match(UI.guiaTrabalho({ tipo: 'Tarefa', estado: 'A fazer' }).texto, /«Concluir»/);
  assert.equal(UI.guiaTrabalho({ tipo: 'Pedido', conferir: true }).titulo, 'Conferir os documentos recebidos');
  assert.equal(UI.guiaTrabalho({ tipo: 'Pedido' }).titulo, 'Aguardar o cliente');
  assert.equal(UI.guiaTrabalho({ tipo: 'Cliente', regime: true }).titulo, 'Confirmar o regime de IVA');
  assert.equal(UI.guiaTrabalho(null), null);
});

test('cada filtro visível tem uma explicação', () => {
  for (const f of ['todas', 'prioridades', 'atraso', 'hoje', 'impedimento', 'resposta', 'tarefas', 'proximos']) assert.ok(UI.DICA_FILTRO[f], f);
});

test('posto: ação primeiro, consulta no fim, sem separadores «|» e com ajuda', () => {
  assert.match(app, /duas\(x\.decidir \+ x\.imp \+ x\.mudar \+ x\.fases, x\.coment \+ x\.tarefas \+ x\.pedidos \+ camada\(x\.evidT, x\.evidC\) \+ camada\(x\.histT, x\.histC\)\)/);
  assert.match(app, /principal: pecas\.decidir \+ pecas\.fases \+ pecas\.imp \+ pecas\.evid \+ pecas\.mudar/, 'a página própria mantém a ordem');
  assert.match(app, /class="pd-guia g-\$\{g\.tom\}"/);
  assert.match(app, /class="pf-dica"/);
  assert.match(app, /case 'posto-ajuda': ajudaPainel\(\)/);
  const det = app.slice(app.indexOf('function postoDetalhe'), app.indexOf('function postoAjuda'));
  assert.doesNotMatch(det, /' \| '|\} \| /);
  assert.match(css, /RD-UX-11: O meu trabalho mais simples/);
});

test('fila e trabalho aberto complementam-se: o selo de impedimento completo fica só no trabalho aberto', () => {
  assert.match(app, /it\.bloqueio \? '<span class="sr-only">Com impedimento<\/span>'/);
  assert.match(app, /title="Com impedimento"/);
});

test('2.ª parte: linguagem simples, menos linhas, pares rótulo e valor, camadas', () => {
  assert.match(app, /prioridades: 'Para fazer primeiro'/);
  assert.match(app, /Número do comprovativo/);
  assert.doesNotMatch(app, /tone\('Por validar', 'warning'\)/, 'a linha da fila não traz o selo «Por validar»');
  assert.match(app, /const VISTOS = 5/); assert.match(app, /data-posto-mais/); assert.match(app, /li\.classList\.contains\('pf-extra'\) && !posto\.mais/);
  assert.match(app, /function estadosPosto\(cell\)/); assert.match(app, /par\('Prazo', prazo\)/);
  assert.match(app, /<details class="panel pd-camada">/);
  assert.match(app, /'Esta página não existe'/); assert.match(app, /if \(!fn && \(!app\.real \|\| app\.me\)\)/);
  assert.match(app, /'Abrir o Cofre'/);
  assert.match(css, /\.posto \.pf-filtros \{ flex-wrap: wrap; overflow: visible; \}/);
});
