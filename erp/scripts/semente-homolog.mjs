// B09: gera o SQL de um ambiente de homologação só com dados sintéticos (nunca lê dados reais).
// Uso: definir HOMOLOG_PEPPER e HOMOLOG_CHAVE_COFRE no processo; gravar stdout em UTF-8.
// As palavras-passe das contas de ensaio vão para .local/homolog-contas.txt (fora do git).
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { receberDocumento } from '../worker/pedidos.mjs';
import { tratar } from '../worker/index.mjs';
import { criarUtilizador } from '../worker/auth.mjs';

const arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').split('=')[1] || '';
const PEPPER = process.env.HOMOLOG_PEPPER || arg('pepper'); const CHAVE = process.env.HOMOLOG_CHAVE_COFRE || arg('chave');
const destino = arg('out') ? resolve(arg('out')) : fileURLToPath(new URL('../.local/', import.meta.url));
if (!PEPPER || !/^[0-9a-f]{64}$/i.test(CHAVE)) { console.error('Defina HOMOLOG_PEPPER e HOMOLOG_CHAVE_COFRE (64 hex), os mesmos segredos do Worker de homologação.'); process.exit(1); }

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
const objetos = new Map();
const DOCS = { put: async (chave, bytes, o) => objetos.set(chave, { chave, mime: o.httpMetadata.contentType, base64: Buffer.from(bytes).toString('base64') }), get: async (chave) => objetos.has(chave) ? { body: Buffer.from(objetos.get(chave).base64, 'base64') } : null, delete: async (chave) => objetos.delete(chave) };
const env = { DB, PEPPER, CHAVE_COFRE: CHAVE, DOCS };
const ORIGEM = 'https://homolog.invalid';
const chamar = async (m, c, b, ck) => (await tratar(new Request(ORIGEM + c, { method: m, headers: { origin: ORIGEM, 'content-type': 'application/json', ...(ck ? { cookie: ck } : {}) }, body: b ? JSON.stringify(b) : undefined }), env));
const json = async (...a) => { const r = await chamar(...a); const dados = await r.json(); if (!r.ok) throw new Error(`Falhou ${a[0]} ${a[1]}: ${r.status} ${dados.erro || ''}`); return dados; };
const nif = (n) => { const b = '5' + String(n).padStart(7, '0'); const t = [...b].reduce((x, d, i) => x + Number(d) * (9 - i), 0); const r = 11 - (t % 11); return b + (r >= 10 ? 0 : r); };
const emDias = (n) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const palavra = () => 'Homolog-' + Buffer.from(crypto.getRandomValues(new Uint8Array(9))).toString('base64url') + '7';

// Contas da equipa usam palavras aleatórias exclusivas para este ensaio.
const contas = [['administrador', 'SG', 'Helena Ensaio'], ['administrativo', 'AF', 'Beatriz Ensaio'], ['contabilista', 'CC', 'Carla Ensaio'], ['tecnico', 'TC', 'Tiago Ensaio'], ['administrador2', 'AD', 'Duarte Ensaio'], ['auditor', 'AU', 'Andreia Ensaio']];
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
const tarefas = [];
for (const [c, title, d] of [[0, 'Pedir extratos bancários', -3], [1, 'Conferir faturas de fornecedores', 0], [2, 'Atualizar dados de contacto', 4], [4, 'Rever avença anual', 9]]) {
  const { tarefa } = await json('POST', '/api/tarefas', { acao: 'criar', id: 'A-' + crypto.randomUUID(), client: cli[c].id, title, owner: c < 3 ? ids.tecnico : ids.administrativo, due: emDias(d), priority: 'Normal' }, ck);
  tarefas.push(tarefa);
}
// Acessos com credenciais inventadas, cifradas com a chave de homologação.
for (const [c, plat] of [[0, 'Portal das Finanças'], [0, 'Segurança Social Direta'], [1, 'Portal das Finanças']]) {
  const { acesso } = await json('POST', '/api/acessos', { id: 'X-' + crypto.randomUUID(), client: cli[c].id, platform: plat, type: 'segredo_externo', holder: ids.administrativo, valid: emDias(20), state: 'ativo', ref: '' }, ck);
  await json('POST', '/api/cofre/guardar', { id: acesso.id, utilizador: 'ensaio' + c, senha: 'Ficticia-' + c + '-NaoReal' }, ck);
}

// Dados operacionais e contas do portal são criados pelas mesmas regras da aplicação.
for (const [i, tarefa] of tarefas.entries()) {
  await json('POST', '/api/horas', { id: 'H-' + crypto.randomUUID(), task: tarefa.id, activity: 'IVA', seconds: 1800 + i * 900, date: emDias(-i), note: 'Registo sintético de homologação', origin: 'manual' }, ck);
}
const pedidos = [];
for (const [i, titulo] of [[0, 'Extratos bancários do mês'], [0, 'Faturas de compras'], [1, 'Recibos e despesas']]) {
  const { pedido } = await json('POST', '/api/pedidos', { acao: 'criar', cliente: cli[i].id, titulo, descricao: 'Pedido sintético para homologação.', prazo: emDias(7 + pedidos.length) }, ck);
  pedidos.push(pedido);
}
for (const [i, nome] of [[0, 'Contacto Padaria Ensaio'], [1, 'Contacto Oficina Teste']]) {
  const email = `portal${i + 1}@homolog.test`;
  const conta = await json('POST', '/api/portal-contas', { cliente: cli[i].id, email, nome }, ck);
  senhas.push(`${email}\tPORTAL\t${conta.palavra}`);
}
// O manifesto contém apenas objetos fictícios. Deve ser carregado no bucket privado antes do SQL.
await receberDocumento(DB, env, { cliente: cli[0].id, pedido: pedidos[1].id, nome: 'faturas-sinteticas.csv', corpo: new TextEncoder().encode('referencia,valor\nENSAIO-001,12.34\n'), origem: 'equipa', autor: ids.administrador });

// Exporta só dados de negócio: sem sessões, sem auditoria da semente, sem tabelas internas.
const fora = new Set(['sessoes', 'portal_sessoes', 'auditoria', 'd1_migrations', 'sqlite_sequence', '_cf_KV']);
const q = (v) => (v === null ? 'NULL' : typeof v === 'number' || typeof v === 'bigint' ? String(v) : "'" + String(v).replaceAll("'", "''") + "'");
const tabelas = s.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY rowid").all().map((r) => r.name).filter((n) => !fora.has(n) && !n.startsWith('sqlite_'));
const linhas = ['-- Semente sintética de homologação gerada por scripts/semente-homolog.mjs. Nenhum dado real.', 'PRAGMA defer_foreign_keys = ON;'];
for (const t of tabelas) for (const r of s.prepare(`SELECT * FROM "${t}"`).all()) linhas.push(`INSERT OR IGNORE INTO "${t}" (${Object.keys(r).map((k) => `"${k}"`).join(',')}) VALUES (${Object.values(r).map(q).join(',')});`);
process.stdout.write(linhas.join('\n') + '\n');
mkdirSync(destino, { recursive: true });
writeFileSync(join(destino, 'homolog-contas.txt'), senhas.join('\n') + '\n', { mode: 0o600 });
writeFileSync(join(destino, 'homolog-objetos.json'), JSON.stringify([...objetos.values()], null, 2) + '\n', { mode: 0o600 });
console.error(`Semente: ${cli.length} clientes, ${contas.length} contas de equipa, 2 contas de portal e ${objetos.size} objetos sintéticos. Migrations incluídas até ${migr.at(-1)}.`);
