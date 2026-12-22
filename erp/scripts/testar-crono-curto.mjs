// Apenas ensaio descartável local; não aceita URLs externas.
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const origin = 'http://127.0.0.1:8804';
const fixture = await readFile(new URL('./ensaio-ux.mjs', import.meta.url), 'utf8');
const palavra = fixture.match(/const PALAVRA = '([^']+)'/)[1];
let cookie = '';
async function api(path, body) {
  const r = await fetch(origin + '/api/' + path, { method: body ? 'POST' : 'GET', headers: { origin, 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (r.headers.get('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0];
  assert.equal(r.status, 200, path + ': ' + r.status); return r.json();
}
const wait = (ms) => new Promise((ok) => setTimeout(ok,ms));
await api('auth/entrar', { email: 'administrador@ensaio.test', palavra });
const boot = await api('arranque');
const clients = boot.clientes.slice(0,3); assert.equal(clients.length,3);
assert.equal((await api('cronometro')).cronometro,null);
const call = (p) => api('cronometro',p);
await call({acao:'iniciar',client:clients[0].id,activity:'IVA'}); await wait(1200);
const paused = (await call({acao:'pausar'})).cronometro;
await wait(1500); assert.equal((await api('cronometro')).cronometro.seconds,paused.seconds);
await call({acao:'trocar',client:clients[1].id,activity:'IVA'}); await wait(1100);
const b = (await api('cronometro')).cronometro.seconds;
await call({acao:'trocar',client:clients[2].id,activity:'IVA'}); await wait(1100);
const c = (await api('cronometro')).cronometro.seconds;
const a = (await call({acao:'trocar',client:clients[0].id,activity:'IVA'})).cronometro;
assert.ok(Math.abs(a.seconds-paused.seconds)<0.001);
// Nova sessão autenticada, como voltar a entrar depois de fechar o separador.
await api('auth/entrar',{email:'administrador@ensaio.test',palavra});
const reload = (await api('cronometro')).cronometro;
assert.equal(reload.registo,a.registo); assert.ok(reload.seconds>=a.seconds);
const end = (await call({acao:'pausar'})).cronometro;
const saved = (await call({acao:'finalizar',registo:end.registo})).registo;
assert.equal(saved.seconds,end.seconds); assert.ok(saved.seconds>0 && saved.seconds<60);
const report={ambiente:origin,segundosGuardados:saved.seconds,pausasExcluidas:true,tresClientesSeparados:true,novaSessaoPreservada:true};
await writeFile(new URL('../docs/RD-UX-11/cronometro-curto-real.json',import.meta.url),JSON.stringify(report,null,2)); console.log(report);
