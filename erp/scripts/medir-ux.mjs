// Medição e capturas reais em Chrome sem cabeça (CDP), com viewport exato. Só contra um servidor local sintético.
// Uso (módulo): import { abrir } from './medir-ux.mjs'; const b = await abrir({ porta: 8845, email, palavra, largura, altura });
//   await b.ir('#/s05-novo-cliente'); await b.avaliar('document.title'); await b.captura('x.png'); await b.fechar();
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'];
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

export async function abrir({ porta = 8845, email, palavra, largura = 1280, altura = 720, zoom = 1, tema = 'dark', portaCdp = 9330 + Math.floor(Math.random() * 400) } = {}) {
  const origem = 'http://127.0.0.1:' + porta;
  const dir = mkdtempSync(join(tmpdir(), 'rd-medir-'));
  const exe = CHROME.find((c) => { try { return require_exists(c); } catch { return false; } });
  const proc = spawn(exe, ['--headless=new', '--remote-debugging-port=' + portaCdp, '--user-data-dir=' + dir, '--no-first-run', '--disable-gpu', `--window-size=${largura},${altura}`, 'about:blank'], { stdio: 'ignore' });
  let alvo;
  for (let i = 0; i < 50 && !alvo; i++) { await dormir(200); try { alvo = (await (await fetch(`http://127.0.0.1:${portaCdp}/json`)).json()).find((t) => t.type === 'page'); } catch {} }
  if (!alvo) { proc.kill(); throw new Error('Chrome não arrancou'); }
  const ws = new WebSocket(alvo.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let n = 0; const pend = new Map(); const eventos = [];
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const { ok, ko } = pend.get(d.id); pend.delete(d.id); d.error ? ko(new Error(d.error.message)) : ok(d.result); } else eventos.push(d); };
  const cdp = (metodo, params = {}) => new Promise((ok, ko) => { const id = ++n; pend.set(id, { ok, ko }); ws.send(JSON.stringify({ id, method: metodo, params })); });
  await cdp('Page.enable'); await cdp('Runtime.enable'); await cdp('Network.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: Math.round(largura / zoom), height: Math.round(altura / zoom), deviceScaleFactor: zoom, mobile: false });
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: tema }] });
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('rd-tema','${tema}')}catch{}` });
  if (email) {
    const r = await fetch(origem + '/api/auth/entrar', { method: 'POST', headers: { 'content-type': 'application/json', origin: origem }, body: JSON.stringify({ email, palavra }) });
    if (!r.ok) throw new Error('Login falhou ' + r.status);
    const [nome, valor] = r.headers.get('set-cookie').split(';')[0].split('=');
    await cdp('Network.setCookie', { name: nome, value: valor, url: origem, httpOnly: true, sameSite: 'Strict' });
  }
  const api = {
    cdp, origem, eventos,
    async ir(hash, espera = 1800) { await cdp('Page.navigate', { url: origem + '/?x=' + Date.now() + hash }); await dormir(espera); },
    async hash(h, espera = 900) { await api.avaliar(`location.hash=${JSON.stringify(h)}`); await dormir(espera); },
    async avaliar(expr) { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
    async captura(ficheiro, { completa = false } = {}) { const r = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: completa }); writeFileSync(ficheiro, Buffer.from(r.data, 'base64')); return ficheiro; },
    async clicar(sel) { return api.avaliar(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return false;e.click();return true})()`); },
    async escrever(sel, v) { return api.avaliar(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return false;e.focus();e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return true})()`); },
    async tecla(chave, extra = {}) { for (const t of ['keyDown', 'keyUp']) await cdp('Input.dispatchKeyEvent', { type: t, key: chave, code: chave, windowsVirtualKeyCode: chave === 'Tab' ? 9 : chave === 'Enter' ? 13 : 0, ...extra }); },
    async fechar() { try { ws.close(); } catch {} proc.kill(); await dormir(300); try { rmSync(dir, { recursive: true, force: true }); } catch {} },
  };
  return api;
}
import { existsSync } from 'node:fs';
function require_exists(p) { return existsSync(p); }
