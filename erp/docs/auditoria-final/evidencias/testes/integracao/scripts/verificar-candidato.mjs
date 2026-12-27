// Verifica uma instância (porta) do candidato: página, ficheiros servidos == manifesto, 7 logins. Não imprime palavras-passe.
import { readFileSync } from 'node:fs'; import { createHash } from 'node:crypto';
const porta = process.argv[2], man = JSON.parse(readFileSync(process.argv[3], 'utf8')), seg = JSON.parse(readFileSync(process.argv[4], 'utf8'));
const base = 'http://127.0.0.1:' + porta;
const sha = async (u) => createHash('sha256').update(Buffer.from(await (await fetch(base + u)).arrayBuffer())).digest('hex');
const out = { porta, pagina: (await fetch(base + '/')).status };
for (const f of ['app.js', 'styles.css', 'ajuda.js', 'perfis.js', 'campos-ajuda.js', 'index.html']) out['servido_igual_manifesto_' + f] = (await sha('/' + f)) === man.ficheiros['backoffice/' + f];
let ok = 0, n = 0;
for (const [k, pw] of Object.entries(seg)) {
  n++;
  const r = await fetch(base + '/api/auth/entrar', { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify({ email: k + '@qa.ensaio.test', palavra: pw }) });
  if (r.status === 200) ok++; else console.log('login', k, r.status);
}
out.logins = ok + '/' + n; console.log(JSON.stringify(out));
