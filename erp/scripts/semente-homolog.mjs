// B09: gera o SQL de um ambiente de homologação só com dados sintéticos (nunca lê dados reais).
// Uso: node scripts/semente-homolog.mjs --pepper=<hex> --chave=<hex64> > .local/homolog-semente.sql
// As palavras-passe das contas de ensaio vão para .local/homolog-contas.txt (fora do git).
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { tratar } from '../worker/index.mjs';
import { criarUtilizador } from '../worker/auth.mjs';

const arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').split('=')[1] || '';
const PEPPER = arg('pepper'); const CHAVE = arg('chave');
if (!PEPPER || !/^[0-9a-f]{64}$/i.test(CHAVE)) { console.error('Indique --pepper= e --chave= (64 hex), os mesmos segredos do Worker de homologação.'); process.exit(1); }

const s = new DatabaseSync(':memory:'); s.exec('PRAGMA foreign_keys = ON');
const migr = readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort();
for (const f of migr) s.exec(readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8'));
const ops = (sql, a) => ({
  first: async () => s.prepare(sql).get(...a) ?? null,
  all: async () => ({ results: s.prepare(sql).all(...a) }),
  run: async () => { const r = s.prepare(sql).run(...a); return { meta: { changes: Number(r.changes) } }; },
});
const DB = { prepare: (sql) => ({ ...ops(sql, []), bind: (...a) => ({ ...ops(sql, a), _sql: sql, _a: a }) }),
  batch: async (l) => { s.exec('BEGIN'); try { for (const x of l) s.prepare(x._sql).run(...x._a); s.exec('COMMIT'); } catch (e) { s.exec('ROLLBACK'); throw e; } } };
const env = { DB, PEPPER, CHAVE_COFRE: CHAVE };
const ORIGEM = 'https://homolog.invalid';
const chamar = async (m, c, b, ck) => (await tratar(new Request(ORIGEM + c, { method: m, headers: { origin: ORIGEM, 'content-type': 'application/json', ...(ck ? { cookie: ck } : {}) }, body: b ? JSON.stringify(b) : undefined }), env));
const json = async (...a) => (await chamar(...a)).json();
const nif = (n) => { const b = '5' + String(n).padStart(7, '0'); const t = [...b].reduce((x, d, i) => x + Number(d) * (9 - i), 0); const r = 11 - (t % 11); return b + (r >= 10 ? 0 : r); };
const emDias = (n) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const palavra = () => 'Homolog-' + Buffer.from(crypto.getRandomValues(new Uint8Array(9))).toString('base64url') + '7';

// Contas de ensaio por perfil (deveMudar: a primeira entrada obriga a trocar).
const contas = [['administrador', 'SG', 'Helena Ensaio'], ['administrativo', 'AF', 'Beatriz Ensaio'], ['contabilista', 'CC', 'Carla Ensaio'], ['tecnico', 'TC', 'Tiago Ensaio']];
const ids = {}; const senhas = [];
for (const [k, perfil, nome] of contas) { const p = palavra(); ids[k] = await criarUtilizador(DB, PEPPER, { email: k + '@homolog.test', nome, perfil, palavra: p, deveMudar: false }); senhas.push(`${k}@homolog.test\t${perfil}\t${p}`); }
const ck = (await chamar('POST', '/api/auth/entrar', { email: 'administrador@homolog.test', palavra: senhas[0].split('\t')[2] })).headers.get('set-cookie').split(';')[0];

const nomes = ['Padaria Ensaio, Lda', 'Oficina Teste, Lda', 'Clínica Fictícia, Lda', 'Têxteis Exemplo, SA', 'Café Demonstração, Lda', 'Gráfica Ensaio, Unip. Lda'];
const cli = [];
for (const [i, name] of nomes.entries()) {
  const { cliente } = await json('POST', '/api/clientes', { cliente: { name, nif: nif(2000 + i * 41), type: 'Coletiva', status: 'Ativo', regime: i % 3 ? 'mensal' : 'trimestral', cc: ids.contabilista, tc: i < 3 ? ids.tecnico : ids.administrativo, workers: i % 2 ? 0 : 3, contab: 'Organizada', email: `geral${i}@cliente.invalid` } }, ck);
  if (!cliente) throw new Error('Falhou a criação do cliente sintético ' + name);
  cli.push(cliente);
}
const hoje = new Date(); const ref = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
await json('GET', `/api/periodo?y=${ref.getFullYear()}&m=${ref.getMonth()}`, null, ck); // gera as obrigações do período
for (const [c, title, d] of [[0, 'Pedir extratos bancários', -3], [1, 'Conferir faturas de fornecedores', 0], [2, 'Atualizar dados de contacto', 4], [4, 'Rever avença anual', 9]]) {
  await json('POST', '/api/tarefas', { acao: 'criar', id: 'A-' + crypto.randomUUID(), client: cli[c].id, title, owner: c < 3 ? ids.tecnico : ids.administrativo, due: emDias(d), priority: 'Normal' }, ck);
}
// Acessos com credenciais inventadas, cifradas com a chave de homologação.
for (const [c, plat] of [[0, 'Portal das Finanças'], [0, 'Segurança Social Direta'], [1, 'Portal das Finanças']]) {
  const { acesso } = await json('POST', '/api/acessos', { id: 'X-' + crypto.randomUUID(), client: cli[c].id, platform: plat, type: 'segredo_externo', holder: ids.administrativo, valid: emDias(20), state: 'ativo', ref: '' }, ck);
  await json('POST', '/api/cofre/guardar', { id: acesso.id, utilizador: 'ensaio' + c, senha: 'Ficticia-' + c + '-NaoReal' }, ck);
}

// Exporta só dados de negócio: sem sessões, sem auditoria da semente, sem tabelas internas.
const fora = new Set(['sessoes', 'auditoria', 'd1_migrations', 'sqlite_sequence', '_cf_KV']);
const q = (v) => (v === null ? 'NULL' : typeof v === 'number' || typeof v === 'bigint' ? String(v) : "'" + String(v).replaceAll("'", "''") + "'");
const tabelas = s.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY rowid").all().map((r) => r.name).filter((n) => !fora.has(n) && !n.startsWith('sqlite_'));
const linhas = ['-- Semente sintética de homologação gerada por scripts/semente-homolog.mjs. Nenhum dado real.', 'PRAGMA defer_foreign_keys = ON;'];
for (const t of tabelas) for (const r of s.prepare(`SELECT * FROM "${t}"`).all()) linhas.push(`INSERT OR IGNORE INTO "${t}" (${Object.keys(r).map((k) => `"${k}"`).join(',')}) VALUES (${Object.values(r).map(q).join(',')});`);
process.stdout.write(linhas.join('\n') + '\n');
mkdirSync(new URL('../.local/', import.meta.url), { recursive: true });
writeFileSync(new URL('../.local/homolog-contas.txt', import.meta.url), senhas.join('\n') + '\n', { mode: 0o600 });
console.error(`Semente: ${cli.length} clientes, ${contas.length} contas (palavras-passe em .local/homolog-contas.txt). Migrations incluídas até ${migr.at(-1)}.`);
