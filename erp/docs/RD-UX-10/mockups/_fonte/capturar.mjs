// Exporta PNG dos mockups (precisa de puppeteer-core e Edge/Chrome headless com --remote-debugging-port=9333).
// Uso, a partir de mockups/: node _fonte/capturar.mjs [tela1,tela2,...]
import puppeteer from 'puppeteer-core';
import { readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(DIR, 'png');
mkdirSync(OUT, { recursive: true });
const so = process.argv[2] ? process.argv[2].split(',') : null;
const telas = readdirSync(DIR).filter((f) => f.endsWith('.html') && f !== 'index.html').map((f) => f.slice(0, -5)).filter((t) => !so || so.includes(t));

const browser = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9333', defaultViewport: null });
const page = await browser.newPage();
const feitos = [];
for (const t of telas) {
  const pip = t.startsWith('cronometro-flutuante');
  const vistas = pip
    ? [['janela', t.endsWith('reduzido') ? 266 : 320, t.endsWith('reduzido') ? 70 : 240, 1]]
    : [['desktop', 1440, 900, 1], ['celular', 390, 844, 2]];
  for (const [nome, w, h, esc] of vistas) {
    for (const [tema, q] of [['claro', ''], ['escuro', '?tema=escuro']]) {
      await page.setViewport({ width: w, height: h, deviceScaleFactor: esc });
      await page.goto(pathToFileURL(join(DIR, t + '.html')).href + q, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      const f = `${t}-${nome}-${tema}.png`;
      await page.screenshot({ path: join(OUT, f), fullPage: !pip });
      feitos.push(f);
    }
  }
}
await page.close(); browser.disconnect();
console.log(feitos.length + ' PNG');
