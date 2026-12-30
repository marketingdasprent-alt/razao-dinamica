// R11: exportação da carteira com primeiro_mes (F-R11-1) e consulta de regras fiscais só para o Administrador (F-R11-3).
// Medição em Chrome isolado contra o servidor de ensaio local sintético (ERP_ENSAIO_PORTA).
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');
const perfis = readFileSync(new URL('../backoffice/perfis.js', import.meta.url), 'utf8');

test('Painel de regras fiscais retirado (decisão de 29/12): sem aba nem consulta', () => {
  assert.match(perfis, /OCULTOS_MVP[^;]*'regras-fiscais'/s, 'o módulo oculto não foi reativado');
  assert.doesNotMatch(app, /const verRegras|const abaRegras|sec=regras/);
});

test('F-R11-1 em Chrome: export com primeiro_mes; sem painel de regras para ninguém', async (t) => {
  let ferr; try { ferr = await import('../scripts/medir-ux.mjs'); } catch { return t.skip('medir-ux indisponível'); }
  const porta = process.env.ERP_ENSAIO_PORTA; if (!porta) return t.skip('defina ERP_ENSAIO_PORTA');
  const abrir = (conta) => ferr.abrir({ porta, email: conta + '@ensaio.test', palavra: process.env.ERP_ENSAIO_PALAVRA, largura: 1280, altura: 800 });
  const texto = 'document.querySelector("main")?.innerText || ""';
  let b = await abrir('administrador');
  try {
    await b.ir('#/s27-configuracoes?sec=regras', 3000);
    assert.doesNotMatch(await b.avaliar(texto), /Em uso \(|Regras fiscais/, 'sem painel de regras');
    await b.ir('#/s04-clientes', 2500);
    const csv = await b.avaliar('(async()=>{const o=URL.createObjectURL;URL.createObjectURL=(bl)=>{bl.text().then(x=>{window.__csv=x});return o.call(URL,bl)};document.querySelector("[data-b=cl-exportar]").click();await new Promise(r=>setTimeout(r,800));return window.__csv||""})()');
    const [cab, ...linhas] = csv.replace(/^﻿/, '').split('\r\n');
    assert.match(cab, /;servicos;primeiro_mes$/); assert.ok(linhas.length > 0);
    for (const l of linhas) assert.match(l, /;\d{4}-\d{2}$/, 'mês no formato AAAA-MM, sem meses inventados');
  } finally { await b.fechar(); }
  for (const conta of ['administrativo']) {
    b = await abrir(conta);
    try {
      await b.ir('#/s27-configuracoes?sec=regras', 2500);
      const x = await b.avaliar(texto);
      assert.doesNotMatch(x, /Em uso \(|Regras fiscais/, conta + ' não vê as regras');
    } finally { await b.fechar(); }
  }
});
