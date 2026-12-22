// B09: gera o SQL de um ambiente de homologação só com dados sintéticos (nunca lê dados reais).
// Uso: definir HOMOLOG_PEPPER e HOMOLOG_CHAVE_COFRE no processo; gravar stdout em UTF-8.
// As palavras-passe das contas de ensaio vão para .local/homolog-contas.txt (fora do git).
import { DatabaseSync } from 'node:sqlite';
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tratar } from '../worker/rotas.mjs';
import { criarUtilizador } from '../worker/auth.mjs';

const arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').split('=')[1] || '';
const PEPPER = process.env.HOMOLOG_PEPPER || arg('pepper'); const CHAVE = process.env.HOMOLOG_CHAVE_COFRE || arg('chave');
const destino = arg('out') ? resolve(arg('out')) : fileURLToPath(new URL('../.local/', import.meta.url));
if (['homolog-contas.txt', 'homolog-documentos.json'].some((nome) => existsSync(join(destino, nome)))) { console.error('Destino já contém uma semente gerada; use outro diretório vazio.'); process.exit(1); }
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
const env = { DB, PEPPER, CHAVE_COFRE: CHAVE };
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
const mesRef = emDias(-new Date().getDate()).slice(0, 7); // mês anterior: o de referência
for (const [i, name] of nomes.entries()) {
  const { cliente } = await json('POST', '/api/clientes', { cliente: { name, nif: nif(2000 + i * 41), type: 'Coletiva', status: 'Ativo', regime: i % 3 ? 'mensal' : 'trimestral', cc: ids.contabilista, tc: i < 3 ? ids.tecnico : ids.administrativo, workers: i % 2 ? 0 : 3, contab: 'Organizada', firstMonth: mesRef, email: `geral${i}@cliente.invalid` } }, ck);
  if (!cliente) throw new Error('Falhou a criação do cliente sintético ' + name);
  cli.push(cliente);
}
const hoje = new Date(); const ref = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
await json('GET', `/api/periodo?y=${ref.getFullYear()}&m=${ref.getMonth()}`, null, ck); // confirma que o período responde (as obrigações nascem ao criar os clientes)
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
for (const [i, assunto] of [[0, 'Dúvida sobre IVA de ensaio'], [1, 'Pedido de documentação de ensaio']]) {
  await json('POST', '/api/contactos', { acao: 'criar', cliente: cli[i].id, canal: 'email', tipo: 'contacto', assunto, nota: 'Registo exclusivamente sintético.' }, ck);
}
for (const [i, nome] of [[0, 'Contacto Padaria Ensaio'], [1, 'Contacto Oficina Teste']]) {
  const email = `portal${i + 1}@homolog.test`;
  const conta = await json('POST', '/api/portal-contas', { cliente: cli[i].id, email, nome }, ck);
  senhas.push(`${email}\tPORTAL\t${conta.palavra}`);
}
// O documento só é registado depois de enviado pela API autenticada para o bucket.
const documentos = [{ pedido: pedidos[1].id, nome: 'faturas-sinteticas.csv', base64: Buffer.from('referencia,valor\nENSAIO-001,12.34\n').toString('base64') }];

// Exporta só dados de negócio: sem sessões, sem auditoria da semente, sem tabelas internas.
const fora = new Set(['sessoes', 'portal_sessoes', 'auditoria', 'd1_migrations', 'sqlite_sequence', '_cf_KV']);
const q = (v) => (v === null ? 'NULL' : typeof v === 'number' || typeof v === 'bigint' ? String(v) : "'" + String(v).replaceAll("'", "''") + "'");
const candidatas = s.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY rowid").all().map((r) => r.name).filter((n) => !fora.has(n) && !n.startsWith('sqlite_'));
// A D1 aplica as chaves estrangeiras imediatamente, por isso as tabelas-pai vêm primeiro.
const tabelas = []; const pendentes = new Set(candidatas);
while (pendentes.size) {
  const prontas = [...pendentes].filter((t) => s.prepare(`PRAGMA foreign_key_list("${t}")`).all().every((fk) => fk.table === t || !pendentes.has(fk.table)));
  if (!prontas.length) throw new Error('Dependências circulares entre tabelas impedem a exportação segura.');
  for (const t of prontas) { tabelas.push(t); pendentes.delete(t); }
}
const linhas = ['-- Semente sintética de homologação gerada por scripts/semente-homolog.mjs. Nenhum dado real.'];
for (const t of tabelas) for (const r of s.prepare(`SELECT * FROM "${t}"`).all()) linhas.push(`INSERT OR IGNORE INTO "${t}" (${Object.keys(r).map((k) => `"${k}"`).join(',')}) VALUES (${Object.values(r).map(q).join(',')});`);
mkdirSync(destino, { recursive: true });
writeFileSync(join(destino, 'homolog-contas.txt'), senhas.join('\n') + '\n', { mode: 0o600, flag: 'wx' });
writeFileSync(join(destino, 'homolog-documentos.json'), JSON.stringify(documentos, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
process.stdout.write(linhas.join('\n') + '\n');
console.error(`Semente: ${cli.length} clientes, ${contas.length} contas de equipa, 2 contas de portal e ${documentos.length} documento sintético pendente de envio pela API. Migrations incluídas até ${migr.at(-1)}.`);
