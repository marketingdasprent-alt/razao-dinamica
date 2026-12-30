// RD-EXCELLENCE-001 (ERP Integration QA): migrações, integridade, índices, persistência e recuperação.
// Tudo em bases SQLite sintéticas isoladas (memória ou ficheiro temporário fora do repositório). Não toca em 8820, 8802/8804, homologação ou produção.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { construir, ERP, email, palavras, nif, migrar, abrirBase } from './base.mjs';
const { default: worker } = await import(ERP + 'worker/index.mjs');
const { cifrarBackup, decifrarBackup, testarRestauro } = await import(ERP + 'scripts/backup-d1.mjs');

const OUT = process.env.QA_OUT || 'C:/dev/razao-dinamica/erp/docs/auditoria-final/evidencias/testes/integracao/';
mkdirSync(OUT, { recursive: true });
const TMP = new URL('../evidencias/tmp-ex/', import.meta.url); mkdirSync(TMP, { recursive: true });
const res = []; let grupo = ''; const info = {};
const G = (g) => { grupo = g; console.log('\n== ' + g); };
const ok = (id, desc, cond, det = '') => { res.push({ id, grupo, desc, ok: !!cond, det: cond ? '' : String(det).slice(0, 400) }); console.log((cond ? 'OK    ' : 'FALHA ') + id + ' ' + desc + (cond ? '' : '  → ' + String(det).slice(0, 300))); };
const sha = (x) => createHash('sha256').update(x).digest('hex');
const O = 'http://qa.local';
const ficheiros = readdirSync(new URL('migrations/', ERP)).filter((f) => f.endsWith('.sql')).sort();
const novaBase = () => { const s = new DatabaseSync(':memory:'); s.exec('PRAGMA foreign_keys = ON'); return s; };
const tabelas = (s) => s.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((x) => x.name);
const fotoTabela = (s, t) => { const rows = s.prepare(`SELECT * FROM "${t}" ORDER BY 1,2`).all(); return { n: rows.length, hash: sha(JSON.stringify(rows, (k, v) => typeof v === 'bigint' ? String(v) : v)).slice(0, 16) }; };
const fotoTudo = (s) => Object.fromEntries(tabelas(s).map((t) => [t, fotoTabela(s, t)]));

// ===== M. Migrações =====
G('M. Migrações');
ok('M01', `existem ${ficheiros.length} ficheiros de migração, numeração crescente`, ficheiros.length === 26 && ficheiros.at(-1).startsWith('0027') && ficheiros.every((f, i, a) => i === 0 || f.slice(0, 4) > a[i - 1].slice(0, 4)), ficheiros.length);
const numeros = ficheiros.map((f) => Number(f.slice(0, 4))); const lacunas = []; for (let i = 1; i <= Math.max(...numeros); i++) if (!numeros.includes(i)) lacunas.push(i);
info.lacunasNumeracao = lacunas; ok('M02', 'lacunas de numeração (informativo): ' + lacunas.join(',') + ' (0007 não existe)', true);
const s1 = novaBase(); const falhasMig = [];
for (const f of ficheiros) { try { s1.exec(readFileSync(new URL('migrations/' + f, ERP), 'utf8')); } catch (e) { falhasMig.push(f + ': ' + e.message); } }
ok('M03', 'base vazia + 0001..0027 em sequência sem erro (foreign_keys=ON)', falhasMig.length === 0, falhasMig.join('; '));
ok('M04', 'PRAGMA integrity_check = ok', s1.prepare('PRAGMA integrity_check').get().integrity_check === 'ok');
ok('M05', 'PRAGMA foreign_key_check sem violações', s1.prepare('PRAGMA foreign_key_check').all().length === 0);
// Reaplicar (D1 regista as aplicadas; reaplicar à mão não é fluxo normal, mas mede a robustez/idempotência)
const reaplicar = []; for (const f of ficheiros) { try { s1.exec(readFileSync(new URL('migrations/' + f, ERP), 'utf8')); reaplicar.push([f, 'ok']); } catch (e) { reaplicar.push([f, e.message.slice(0, 60)]); } }
info.reaplicacao = { idempotentes: reaplicar.filter((x) => x[1] === 'ok').map((x) => x[0]), falham: reaplicar.filter((x) => x[1] !== 'ok') };
ok('M06', `reaplicar tudo (informativo): ${info.reaplicacao.idempotentes.length} idempotentes, ${info.reaplicacao.falham.length} falham (esperado com ALTER TABLE; D1 impede reaplicação pelo registo d1_migrations)`, true);
// Cada migração individual deixa a base consistente
const s2 = novaBase(); const porMig = [];
for (const f of ficheiros) { s2.exec(readFileSync(new URL('migrations/' + f, ERP), 'utf8')); porMig.push({ f, fk: s2.prepare('PRAGMA foreign_key_check').all().length, tabelas: tabelas(s2).length }); }
ok('M07', 'foreign_key_check limpo após cada migração individual', porMig.every((x) => x.fk === 0), porMig.filter((x) => x.fk).map((x) => x.f));
info.tabelasPorMigracao = porMig;

// Inventário: tabelas, colunas, índices, FKs, linhas
const inv = tabelas(s1).map((t) => {
  const cols = s1.prepare(`PRAGMA table_info("${t}")`).all(); const idx = s1.prepare(`PRAGMA index_list("${t}")`).all(); const fk = s1.prepare(`PRAGMA foreign_key_list("${t}")`).all();
  const pk = cols.filter((c) => c.pk).map((c) => c.name);
  return { tabela: t, colunas: cols.length, pk, indices: idx.map((i) => ({ nome: i.name, unico: !!i.unique, origem: i.origin })), fks: fk.map((f) => `${f.from}→${f.table}.${f.to} (${f.on_delete})`), colunasCliente: cols.filter((c) => /^(cliente|utilizador|acesso|lead|tarefa|pedido)$/.test(c.name)).map((c) => c.name) };
});
info.inventario = inv; info.totalTabelas = inv.length; info.totalIndices = s1.prepare("SELECT count(*) n FROM sqlite_master WHERE type='index' AND name NOT LIKE 'sqlite_%'").get().n;
info.indicesNomeados = s1.prepare("SELECT name, tbl_name FROM sqlite_master WHERE type='index' AND name NOT LIKE 'sqlite_%' ORDER BY tbl_name, name").all();
ok('M08', `inventário: ${inv.length} tabelas, ${info.totalIndices} índices explícitos, ${inv.reduce((a, t) => a + t.fks.length, 0)} chaves estrangeiras`, inv.length > 25);
// Colunas de ligação sem nenhum índice com essa coluna à cabeça (candidatas a varrimento integral)
const semIndice = [];
for (const t of inv) for (const c of t.colunasCliente) {
  const cobertas = t.indices.some((i) => s1.prepare(`PRAGMA index_info("${i.nome}")`).all()[0]?.name === c) || t.pk[0] === c;
  if (!cobertas) semIndice.push(`${t.tabela}.${c}`);
}
info.colunasLigacaoSemIndice = semIndice; ok('M09', `colunas de ligação sem índice à cabeça (informativo, ${semIndice.length}): ${semIndice.join(', ')}`, true);
const semFk = inv.filter((t) => t.colunasCliente.length && !t.fks.length).map((t) => t.tabela); info.tabelasComLigacaoSemFk = semFk;
ok('M10', `tabelas com colunas de ligação mas sem FOREIGN KEY declarada (informativo): ${semFk.join(', ') || 'nenhuma'}`, true);
// Planos de consulta
const planos = [
  ['sessão por token', 'SELECT * FROM sessoes WHERE token_hash = ?', ['x']],
  ['utilizador por email', 'SELECT * FROM utilizadores WHERE email = ?', ['x']],
  ['obrigações do cliente', 'SELECT * FROM obrigacoes WHERE cliente = ?', ['x']],
  ['acessos do cliente', 'SELECT * FROM acessos WHERE cliente = ?', ['x']],
  ['segredo por acesso', 'SELECT * FROM segredos WHERE acesso = ?', ['x']],
  ['documentos do cliente', 'SELECT * FROM documentos WHERE cliente = ?', ['x']],
  ['documentos por hash (dedup)', 'SELECT * FROM documentos WHERE cliente = ? AND sha256 = ?', ['x', 'y']],
  ['pedidos do cliente', 'SELECT * FROM pedidos WHERE cliente = ?', ['x']],
  ['tarefas do responsável', 'SELECT * FROM tarefas WHERE responsavel = ?', ['x']],
  ['horas do utilizador no intervalo', 'SELECT * FROM horas WHERE utilizador = ? AND dia BETWEEN ? AND ?', ['x', 'a', 'b']],
  ['auditoria por data', 'SELECT * FROM auditoria ORDER BY em DESC LIMIT 500', []],
  ['auditoria por ação', "SELECT * FROM auditoria WHERE acao LIKE ? ORDER BY em DESC LIMIT 500", ['x%']],
  ['auditoria por utilizador (limite de revelações/hora)', "SELECT count(*) FROM auditoria WHERE utilizador = ? AND acao = 'acesso.revelado' AND em > ?", ['x', 1]],
  ['falhas de login por IP', 'SELECT count(*) FROM login_falhas_ip WHERE ip_hash = ? AND em > ?', ['x', 1]],
  ['contactos do cliente', 'SELECT * FROM contactos WHERE cliente = ? ORDER BY em DESC', ['x']],
  ['leads por estado', 'SELECT * FROM leads WHERE estado = ?', ['x']],
  ['cronómetros do utilizador', 'SELECT * FROM cronometros WHERE utilizador = ?', ['x']],
];
const planoRes = [];
for (const [nome, sql, a] of planos) {
  try { const p = s1.prepare('EXPLAIN QUERY PLAN ' + sql).all(...a).map((r) => r.detail); planoRes.push({ nome, sql, plano: p, varrimento: p.some((d) => /^SCAN /.test(d) && !/USING (COVERING )?INDEX/.test(d)) }); }
  catch (e) { planoRes.push({ nome, sql, erro: e.message }); }
}
info.planos = planoRes;
ok('M11', `planos EXPLAIN: ${planoRes.filter((p) => !p.erro).length} consultas analisadas, ${planoRes.filter((p) => p.varrimento).length} com varrimento integral (ver JSON), ${planoRes.filter((p) => p.erro).length} com erro de coluna (esquema diferente do suposto)`, true);

// Atualização a partir de um estado antigo (produção está em 0006): dados sintéticos em 0006 → 0027
const s3 = novaBase(); migrar(s3, { ate: '0006' });
const tAntigas = tabelas(s3); const cols = (t) => s3.prepare(`PRAGMA table_info("${t}")`).all().map((c) => c.name);
info.tabelasEm0006 = tAntigas;
try {
  const um = (t, vals) => { for (const c of s3.prepare(`PRAGMA table_info("${t}")`).all().filter((c) => c.notnull && c.dflt_value === null && !c.pk && !(c.name in vals))) vals[c.name] = /em$|_em|desde|^ver$|^ano$/.test(c.name) ? 1 : 'x'; const cs = cols(t).filter((c) => c in vals); s3.prepare(`INSERT INTO "${t}" (${cs.join(',')}) VALUES (${cs.map(() => '?').join(',')})`).run(...cs.map((c) => vals[c])); };
  um('utilizadores', { id: 'u_old', email: 'antigo@qa.ensaio.test', nome: 'Antigo', perfil: 'SG', ativo: 1, sal: 'aa', hash: 'bb', iteracoes: 100000, criado_em: 1 });
  const cl = cols('clientes'); info.colunasClientes0006 = cl;
  const base = { id: 'c_old', nome: 'Cliente antigo QA', nif: nif(5555), tipo: 'Coletiva', estado: 'Ativo', regime: 'mensal', cc: 'u_old', tc: 'u_old', criado_em: 1, atualizado_em: 1, ver: 1 };
  um('clientes', base);
  if (tAntigas.includes('acessos')) um('acessos', { id: 'X-old', cliente: 'c_old', titular: 'u_old', plataforma: 'Portal das Finanças', tipo: 'segredo_externo', estado: 'ativo', criado_em: 1, atualizado_em: 1, ver: 1 });
  if (tAntigas.includes('segredos')) um('segredos', { acesso: 'X-old', iv: 'iv', cifra: 'cifra', criado_em: 1, atualizado_em: 1 });
  const antes = { utilizadores: fotoTabela(s3, 'utilizadores'), clientes: fotoTabela(s3, 'clientes') };
  const depoisMigr = migrar(s3, { de: '0006' });
  const depois = { utilizadores: fotoTabela(s3, 'utilizadores'), clientes: fotoTabela(s3, 'clientes') };
  ok('M12', `atualização 0006 → 0027 (${depoisMigr.length} migrações) sobre dados sintéticos: utilizadores e clientes mantêm contagem`, antes.utilizadores.n === depois.utilizadores.n && antes.clientes.n === depois.clientes.n, JSON.stringify({ antes, depois }));
  ok('M13', 'após atualização: integrity_check ok e foreign_key_check limpo', s3.prepare('PRAGMA integrity_check').get().integrity_check === 'ok' && s3.prepare('PRAGMA foreign_key_check').all().length === 0);
  ok('M14', 'a base atualizada tem o mesmo conjunto de tabelas que a base nova', JSON.stringify(tabelas(s3)) === JSON.stringify(tabelas(s1)), JSON.stringify({ so3: tabelas(s3).filter((t) => !tabelas(s1).includes(t)), so1: tabelas(s1).filter((t) => !tabelas(s3).includes(t)) }));
  const colDif = []; for (const t of tabelas(s1)) { const a = s1.prepare(`PRAGMA table_info("${t}")`).all().map((c) => c.name).join(','); const b = s3.prepare(`PRAGMA table_info("${t}")`).all().map((c) => c.name).join(','); if (a !== b) colDif.push(t); }
  ok('M15', 'esquema (colunas, por ordem) idêntico entre base nova e base atualizada', colDif.length === 0, colDif.join(','));
} catch (e) { ok('M12', 'atualização 0006 → 0027 sobre dados sintéticos', false, e.message); }

// ===== P. Persistência e recuperação =====
G('P. Persistência e recuperação');
const b = await construir({ origem: O });
const { s, env, ids, ck, api } = b; const pw = palavras();
// cofre com segredo conhecido
const SEG = 'SEGREDO-QA-RECUP-Kd3v'; const cl = b.cli[0];
const idAc = 'X-' + crypto.randomUUID();
await api('POST', '/api/acessos', { id: idAc, client: cl.id, platform: 'Segurança Social Direta', type: 'segredo_externo', state: 'ativo', holder: ids.sg, ref: 'gestor externo' }, 'sg');
const g = await api('POST', '/api/cofre/guardar', { id: idAc, utilizador: 'u-recup', senha: SEG, codigo: '' }, 'sg');
ok('P00', 'preparação: credencial guardada no cofre (cifrada)', g.status === 200, g.status);
const hr = await api('POST', '/api/horas', { id: 'H-' + crypto.randomUUID(), client: cl.id, activity: 'Lançamentos', date: new Date().toISOString().slice(0, 10), seconds: 3600 }, 'cc');
ok('P00b', 'preparação: horas registadas', hr.status === 200 || hr.status === 201, hr.status + ' ' + JSON.stringify(hr.j).slice(0, 150));
await api('POST', '/api/notas', { texto: 'nota persistente QA', ver: 0 }, 'cc');
const foto0 = fotoTudo(s); const total0 = Object.values(foto0).reduce((a, x) => a + x.n, 0);
info.baseOrigem = { tabelas: Object.keys(foto0).length, linhas: total0 };

// Exportação estilo D1 (CREATE + INSERT), semelhante a `wrangler d1 export`
const lit = (v) => v === null ? 'NULL' : typeof v === 'number' || typeof v === 'bigint' ? String(v) : v instanceof Uint8Array ? `X'${Buffer.from(v).toString('hex')}'` : `'${String(v).replace(/'/g, "''")}'`;
function exportar(db) {
  const out = ['PRAGMA foreign_keys=OFF;']; const objs = db.prepare("SELECT type,name,sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 ELSE 1 END, rowid").all();
  for (const o of objs) out.push(o.sql + ';');
  for (const t of tabelas(db)) for (const r of db.prepare(`SELECT * FROM "${t}"`).all()) out.push(`INSERT INTO "${t}" (${Object.keys(r).map((k) => `"${k}"`).join(',')}) VALUES (${Object.values(r).map(lit).join(',')});`);
  return Buffer.from(out.join('\n') + '\n', 'utf8');
}
const sql = exportar(s); info.exportBytes = sql.length;
ok('P01', `exportação completa gerada (${(sql.length / 1024).toFixed(0)} KiB, ${Object.keys(foto0).length} tabelas, ${total0} linhas)`, sql.length > 1000);
const contagens = testarRestauro(sql); // função real do script de backup da aplicação
ok('P02', 'testarRestauro() (função real de scripts/backup-d1.mjs) carrega o export e contagens por tabela coincidem', Object.keys(foto0).every((t) => contagens[t] === foto0[t].n), JSON.stringify(Object.keys(foto0).filter((t) => contagens[t] !== foto0[t].n)));
// Restauro em base nova e comparação por hash de conteúdo
const r1 = novaBase(); r1.exec(sql.toString('utf8')); const foto1 = fotoTudo(r1);
const difs = Object.keys(foto0).filter((t) => JSON.stringify(foto0[t]) !== JSON.stringify(foto1[t]));
ok('P03', 'restauro numa base nova: todas as tabelas com mesma contagem e hash de conteúdo', difs.length === 0, difs.join(','));
ok('P04', 'após restauro: integrity_check ok e foreign_key_check limpo', r1.prepare('PRAGMA integrity_check').get().integrity_check === 'ok' && r1.prepare('PRAGMA foreign_key_check').all().length === 0);
// Aplicação a funcionar sobre a base restaurada
function envDe(sx, base = b.env) {
  const ops = (q, a) => ({ first: async () => sx.prepare(q).get(...a) ?? null, all: async () => ({ results: sx.prepare(q).all(...a) }), run: async () => { const r = sx.prepare(q).run(...a); return { meta: { changes: Number(r.changes) } }; } });
  return { ...base, DB: { prepare: (q) => ({ ...ops(q, []), bind: (...a) => ({ ...ops(q, a), _sql: q, _a: a }) }), batch: async (l) => { sx.exec('BEGIN'); try { for (const x of l) sx.prepare(x._sql).run(...x._a); sx.exec('COMMIT'); } catch (e) { sx.exec('ROLLBACK'); throw e; } } } };
}
const chamar = async (env2, m, p, body, cookie) => { try { const r = await worker.fetch(new Request(O + p, { method: m, headers: { origin: O, 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined }), env2); const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { status: r.status, j, h: r.headers }; } catch (e) { return { status: e.status || 599, j: { erro: e.message } }; } };
const env1 = envDe(r1);
const lg = await chamar(env1, 'POST', '/api/auth/entrar', { email: email('sg'), palavra: pw.sg });
ok('P05', 'login com a palavra-passe original funciona na base restaurada (hash/sal/pepper preservados)', lg.status === 200, lg.status);
const ckR = lg.h.get('set-cookie')?.split(';')[0];
await chamar(env1, 'POST', '/api/auth/confirmar', { palavra: pw.sg }, ckR);
const rv = await chamar(env1, 'POST', '/api/cofre/revelar', { id: idAc, motivo: 'ver' }, ckR);
ok('P06', 'cofre: o segredo decifra na base restaurada com a mesma CHAVE_COFRE', rv.status === 200 && rv.j.p === SEG, rv.status);
await chamar(env1, 'POST', '/api/auth/confirmar', { palavra: pw.sg }, ckR);
const envChaveErrada = { ...env1, CHAVE_COFRE: '12'.repeat(32) };
const rvErr = await chamar(envChaveErrada, 'POST', '/api/cofre/revelar', { id: idAc, motivo: 'ver' }, ckR);
ok('P07', 'cofre: com chave errada o restauro NÃO revela nada (falha fechada, sem valor na resposta)', rvErr.status >= 400 && !JSON.stringify(rvErr.j).includes(SEG), rvErr.status);
const envPepper = { ...env1, PEPPER: 'outro-pepper' };
const lgP = await chamar(envPepper, 'POST', '/api/auth/entrar', { email: email('ad'), palavra: pw.ad });
ok('P08', 'com PEPPER errado o login falha (segredo fora da base é necessário para restaurar acessos)', lgP.status === 401, lgP.status);
const arr = await chamar(env1, 'GET', '/api/arranque', undefined, ckR);
ok('P09', 'arranque da aplicação lê os clientes e dados restaurados', arr.status === 200 && JSON.stringify(arr.j).includes(cl.id), arr.status);
const sessoesRestauradas = r1.prepare('SELECT count(*) n FROM sessoes').get().n;
info.sessoesNoExport = sessoesRestauradas;
ok('P10', `nota: o export inclui ${sessoesRestauradas} sessões ativas (hashes) e segredos cifrados — o ficheiro de backup tem de ser tratado como confidencial e cifrado`, true);
// Backup cifrado (função real) + adulteração
const HEX = 'ab'.repeat(32); const enc = cifrarBackup(sql, HEX);
ok('P11', 'backup cifrado (AES-256-GCM, formato RDB1) não contém texto em claro', !enc.toString('latin1').includes('SEGREDO') && !enc.toString('latin1').includes('qa.ensaio.test') && enc.subarray(0, 4).toString() === 'RDB1');
ok('P12', 'decifrar com a chave certa devolve o export idêntico', decifrarBackup(enc, HEX).equals(sql));
let falhou = false; try { decifrarBackup(enc, 'cd'.repeat(32)); } catch { falhou = true; } ok('P13', 'chave de backup errada → recusa', falhou);
const adult = Buffer.from(enc); adult[adult.length - 5] ^= 1; let falhou2 = false; try { decifrarBackup(adult, HEX); } catch { falhou2 = true; } ok('P14', 'ficheiro cifrado adulterado (1 bit) → deteção pela etiqueta GCM', falhou2);
let falhou3 = false; try { cifrarBackup(sql, 'curto'); } catch { falhou3 = true; } ok('P15', 'chave de backup inválida (não 64 hex) é recusada antes de exportar', falhou3);
// Ficheiro em disco: fechar e reabrir
const f = fileURLToPath(new URL('persist.sqlite', TMP)); if (existsSync(f)) rmSync(f);
s.exec(`VACUUM INTO '${f.replace(/'/g, "''")}'`);
const d2 = new DatabaseSync(f); const foto2 = fotoTudo(d2); const difs2 = Object.keys(foto0).filter((t) => JSON.stringify(foto0[t]) !== JSON.stringify(foto2[t])); d2.close();
const d3 = new DatabaseSync(f); const foto3 = fotoTudo(d3);
ok('P16', 'persistência em ficheiro: gravar (VACUUM INTO), fechar e reabrir mantém todas as tabelas idênticas', difs2.length === 0 && JSON.stringify(foto2) === JSON.stringify(foto3), difs2.join(','));
const ut = d3.prepare('SELECT count(*) n FROM utilizadores').get().n; d3.exec("UPDATE utilizadores SET nome = nome || ' (alterado)' WHERE id = '" + ids.cc + "'"); d3.close();
const d4 = new DatabaseSync(f); const alter = d4.prepare('SELECT nome FROM utilizadores WHERE id = ?').get(ids.cc).nome; d4.close();
ok('P17', 'alteração gravada num ficheiro persiste após reabrir (' + ut + ' utilizadores)', alter.endsWith('(alterado)'));
info.tamanhoFicheiro = statSync(f).size;
// Restauro parcial: perda de uma tabela e recuperação a partir do export
const r2 = novaBase(); r2.exec(sql.toString('utf8')); r2.exec('DELETE FROM horas');
const ant = r2.prepare('SELECT count(*) n FROM horas').get().n;
const linhasHoras = sql.toString('utf8').split('\n').filter((l) => l.startsWith('INSERT INTO "horas"'));
for (const l of linhasHoras) r2.exec(l);
ok('P18', `recuperação seletiva: tabela "horas" apagada (${ant} linhas) e recuperada do export (${r2.prepare('SELECT count(*) n FROM horas').get().n} linhas)`, r2.prepare('SELECT count(*) n FROM horas').get().n === foto0.horas.n && foto0.horas.n > 0);
// Transações / batch: falha a meio faz rollback
const { db: dbT, s: sT } = abrirBase(); migrar(sT, { ate: '0006' });
let falhouBatch = false; const antesN = sT.prepare('SELECT count(*) n FROM utilizadores').get().n;
try { await dbT.batch([dbT.prepare("INSERT INTO utilizadores (id,email,nome,perfil,ativo,sal,hash,iteracoes,criado_em) VALUES ('t1','t1@qa.test','T','Administrador',1,'a','b',1,1)").bind(), dbT.prepare("INSERT INTO utilizadores (id,email,nome,perfil,ativo,sal,hash,iteracoes,criado_em) VALUES ('t1','t2@qa.test','T','Administrador',1,'a','b',1,1)").bind()]); } catch { falhouBatch = true; }
ok('P19', 'lote com erro a meio faz rollback completo (nenhuma linha parcial)', falhouBatch && sT.prepare('SELECT count(*) n FROM utilizadores').get().n === antesN);

// ===== resultado =====
rmSync(new URL('./', TMP), { recursive: true, force: true });
const nOk = res.filter((x) => x.ok).length; const falhas = res.filter((x) => !x.ok);
const out = { gerado: new Date().toISOString(), ambiente: { node: process.version, base: 'SQLite (node:sqlite) em memória e ficheiro temporário apagado no fim', origem: 'sintética, isolada' }, total: res.length, ok: nOk, falhas: falhas.length, resultados: res, info };
writeFileSync(OUT + 'migracoes-persistencia.json', JSON.stringify(out, null, 2));
console.log(`\nTOTAL ${res.length} | OK ${nOk} | FALHAS ${falhas.length}`); for (const x of falhas) console.log(' - ' + x.id + ' ' + x.desc + ' → ' + x.det);
