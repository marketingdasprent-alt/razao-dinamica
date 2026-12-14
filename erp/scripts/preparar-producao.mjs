// Gera (NÃO executa) o SQL de produção: utilizadores reais, clientes e acessos (só metadados, sem senhas).
// Uso: node scripts/preparar-producao.mjs [--csv=.local/utilizadores-reais.csv] [--cc=email] [--tc-padrao=email] [--saida=.local/producao]
// Entradas: CSV nome;perfil;email, .local/clientes-reais.json, .local/acessos-meta.json, PEPPER em .local/segredos-producao.txt.
// Saídas (em --saida, fora do git): producao.sql, credenciais-temporarias.csv. O integrador executa o SQL com wrangler d1 execute --remote.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { d1, pedido } from '../tests/_helpers.mjs';
import { criarUtilizador, PERFIS } from '../worker/auth.mjs';
import { tratar } from '../worker/index.mjs';

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d ?? ''}`).split('=').slice(1).join('=');
const csvPath = arg('csv', '.local/utilizadores-reais.csv'); const saida = arg('saida', '.local/producao');
const parar = (m) => { console.error('ERRO: ' + m); process.exit(1); };
const norm = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

const pepper = readFileSync('.local/segredos-producao.txt', 'utf8').match(/^PEPPER=(.+)$/m)?.[1].trim(); if (!pepper) parar('PEPPER em falta em .local/segredos-producao.txt');
const linhas = readFileSync(csvPath, 'utf8').replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
const cab = linhas.shift().split(';').map(norm); if (cab.join() !== 'nome,perfil,email') parar('o cabeçalho do CSV deve ser: nome;perfil;email');
const equipa = linhas.map((l) => { const [nome, perfil, email] = l.split(';').map((x) => x.trim()); return { nome, perfil: perfil?.toUpperCase(), email: email?.toLowerCase() }; });
for (const u of equipa) if (!u.nome || !PERFIS.includes(u.perfil) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(u.email)) parar(`linha inválida: ${JSON.stringify(u)}`);
if (new Set(equipa.map((u) => u.email)).size !== equipa.length) parar('emails repetidos no CSV');
if (!equipa.some((u) => u.perfil === 'SG')) parar('é preciso pelo menos um utilizador SG (Sócio-Gerente)');

const DB = d1(); const env = { DB, PEPPER: pepper };
const pw = () => randomBytes(12).toString('base64url') + '9a';
const sg = pw(); const tmp = 'tmp.sg@temp.invalid';
await criarUtilizador(DB, pepper, { email: tmp, nome: 'tmp', perfil: 'SG', palavra: sg, deveMudar: false });
const cred = [];
for (const u of equipa) { const palavra = pw(); await criarUtilizador(DB, pepper, { ...u, palavra }); cred.push([u.nome, u.perfil, u.email, palavra]); }
const cookie = (await tratar(pedido('POST', '/api/auth/entrar', { email: tmp, palavra: sg }), env)).headers.get('set-cookie').split(';')[0];

// Resolução de CC e técnico: CC único do CSV (ou --cc); técnico pelo primeiro nome entre os TC (ou --tc-padrao).
const porEmail = (e) => equipa.find((u) => u.email === e.toLowerCase());
const ccs = equipa.filter((u) => u.perfil === 'CC'); const tcs = equipa.filter((u) => u.perfil === 'TC');
const cc = arg('cc') ? porEmail(arg('cc')) : ccs.length === 1 ? ccs[0] : null;
if (!cc || cc.perfil !== 'CC') parar('indique --cc=<email de um utilizador CC> (há zero ou vários CC no CSV)');
const padrao = arg('tc-padrao') ? porEmail(arg('tc-padrao')) : null; if (arg('tc-padrao') && padrao?.perfil !== 'TC') parar('--tc-padrao tem de ser um utilizador TC');
const achaTC = (nome) => tcs.find((u) => norm(u.nome).split(/\s+/)[0] === norm(nome).split(/\s+/)[0]);

const dados = JSON.parse(readFileSync('.local/clientes-reais.json', 'utf8'));
const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
const csv = [['nome', 'nif', 'tipo', 'estado', 'regime', 'cc', 'tecnico', 'email', 'telefone'].join(';')];
const semTec = {}; const semIva = []; const tecDe = {};
for (const o of dados) {
  const t = (o.tecnico && achaTC(o.tecnico)) || padrao;
  if (!t) { (semTec[o.tecnico || '(vazio)'] ??= []).push(o.nome); continue; }
  tecDe[o.nif] = t;
  if (!o.regime) { o.regime = 'trimestral'; semIva.push(o.nome); } // provisório; o CC confirma (iva-por-validar.txt)
  csv.push([o.nome, o.nif, 'Coletiva', 'Ativo', o.regime, cc.email, t.email, o.email, o.telefone].map(q).join(';'));
}
if (Object.keys(semTec).length) { console.error('Técnicos sem utilizador TC correspondente:'); for (const [k, v] of Object.entries(semTec)) console.error(`  ${k}: ${v.length} clientes`); parar('crie esses utilizadores no CSV ou passe --tc-padrao=<email>'); }
const r = await tratar(pedido('POST', '/api/clientes/importar', { csv: csv.join('\n') }, cookie), env);
const corpo = await r.json(); if (!r.ok) parar(JSON.stringify(corpo));
console.log('Clientes importados (simulação):', corpo.importados);

const lit = (v) => v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : "'" + String(v).replace(/'/g, "''") + "'";
const dump = async (t, onde = '') => (await DB.prepare(`SELECT * FROM ${t} ${onde}`).all()).results.map((x) => `INSERT INTO ${t} (${Object.keys(x).join(',')}) VALUES (${Object.values(x).map(lit).join(',')});`);
const meta = JSON.parse(readFileSync('.local/acessos-meta.json', 'utf8'));
const cli = (await DB.prepare('SELECT id,nif FROM clientes').all()).results; let na = 0;
for (const c of cli) for (const p of meta[c.nif] || []) {
  const titular = (await DB.prepare('SELECT id FROM utilizadores WHERE email = ?').bind(tecDe[c.nif].email).first()).id;
  await DB.prepare("INSERT INTO acessos (id,cliente,plataforma,tipo,titular,validade,estado,referencia,ver,criado_em,atualizado_em) VALUES (?,?,?,?,?,NULL,'ativo',?,1,?,?)").bind('a_' + randomBytes(6).toString('hex'), c.id, p, 'segredo_externo', titular, 'Senha por importar (cofre cifrado, passo do agente A2)', Date.now(), Date.now()).run(); na++;
}
const sql = [...await dump('utilizadores', `WHERE email <> '${tmp}'`), ...await dump('clientes'), ...await dump('acessos')];
mkdirSync(saida, { recursive: true });
writeFileSync(`${saida}/producao.sql`, sql.join('\n') + '\n');
writeFileSync(`${saida}/credenciais-temporarias.csv`, 'nome;perfil;email;palavra_temporaria\n' + cred.map((c) => c.join(';')).join('\n') + '\n');
console.log(`Utilizadores: ${equipa.length}; acessos (metadados): ${na}; instruções SQL: ${sql.length}; clientes com IVA provisório: ${semIva.length}`);
console.log(`Gerado em ${saida}/ (producao.sql e credenciais-temporarias.csv). Nada foi enviado à Cloudflare.`);
