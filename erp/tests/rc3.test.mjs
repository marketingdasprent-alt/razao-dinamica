// RD-EXCELLENCE-002 v11 RC3: comportamento da fila AF2 (peso 4, rótulos, limite global) e regressões de CSS da estabilização.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../backoffice/styles.css', import.meta.url), 'utf8');

// Executa as expressões reais do código da fila sobre dados sintéticos (sem duplicar a regra).
const lerFila = () => {
  const peso = eval(app.match(/const peso = (\(it\) => [^\r\n]*?);\r?\n/)[1]);
  const GRUPOS = eval(app.match(/const GRUPOS = (\[[^\]]*\]);/)[1]);
  const VISTOS = +app.match(/const VISTOS = (\d+),/)[1];
  return { peso, GRUPOS, VISTOS };
};
const dados = () => {
  const l = [];
  for (let i = 0; i < 29; i++) l.push({ id: 'c' + i, prazo: 20 + i });                      // confirmados
  for (let i = 0; i < 48; i++) l.push({ id: 'p' + i, prazo: 1 + i % 5, porValidar: true }); // por confirmar, prazos mais próximos
  return l;
};

test('AF2 RC3: todos os pesos têm rótulo de grupo (nunca «undefined»)', () => {
  const { peso, GRUPOS } = lerFila();
  const amostra = [{ atraso: 1 }, { bloqueio: 1 }, { conferir: 1 }, { decidir: 1 }, { regime: 1 }, {}, { porValidar: true }];
  for (const it of amostra) assert.ok(typeof GRUPOS[peso(it)] === 'string' && GRUPOS[peso(it)].length > 3, JSON.stringify(it));
  assert.equal(GRUPOS[4], 'Prazo por confirmar');
});

test('AF2 RC3: confirmados antes de pendentes e limite global 5 + restantes com «Ver mais»', () => {
  const { peso, VISTOS } = lerFila();
  const items = dados().sort((a, b) => peso(a) - peso(b) || a.prazo - b.prazo);
  const porPrazo = items.filter((x) => peso(x) >= 3);                  // mesma condição que o código
  assert.equal(items.length, 77);
  assert.equal(porPrazo.length - VISTOS, 72);                           // «Ver mais 72»
  assert.ok(items.slice(0, VISTOS).every((x) => !x.porValidar));        // os 5 à vista são confirmados
  const idxUltimoConfirmado = items.map((x) => !!x.porValidar).lastIndexOf(false);
  assert.ok(items.slice(idxUltimoConfirmado + 1).every((x) => x.porValidar)); // pendentes só depois de todos os confirmados
  assert.equal(VISTOS + (porPrazo.length - VISTOS), 77);               // nenhum item perdido
});

test('AF2 RC3: o limite e o «Ver mais» usam a mesma condição e não alteram a regra fiscal', () => {
  assert.match(app, /porPrazo = items\.filter\(\(x\) => peso\(x\) >= 3\)/);
  assert.match(app, /peso\(it\) >= 3 && porPrazo\.indexOf\(it\) >= VISTOS/);
  assert.doesNotMatch(app, /peso\([a-z]+\) === 3/);
  const perfis = readFileSync(new URL('../backoffice/perfis.js', import.meta.url), 'utf8');
  assert.match(perfis, /if \(f === 'atraso'\) return it\.atraso \|\| d < 0 && !it\.porValidar;/);
});

test('Layout RC3: lista de Tarefas deixa as células quebrar e mantém o botão Cronometrar inteiro; «Abrir menu» tem alvo mínimo', () => {
  assert.match(css, /\.dt:has\(\[data-a-crono-caixa\]\) :is\(th, td\) \{ white-space: normal/);
  assert.match(css, /\.dt:has\(\[data-a-crono-caixa\]\) td:has\(> \[data-a-crono-caixa\]\) \{ white-space: nowrap/);
  assert.match(css, /\.topbar \.menu-btn \{ flex: none; min-width: 36px; min-height: 36px; \}/);
});
