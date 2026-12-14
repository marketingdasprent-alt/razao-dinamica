// Gera (NÃO executa) o SQL de produção: utilizadores reais, clientes e acessos (só metadados, sem senhas).
// Uso: node scripts/preparar-producao.mjs [--csv=.local/utilizadores-reais.csv] [--saida=.local/producao]
// Entradas: CSV nome;perfil;email, .local/clientes-reais.json, .local/acessos-meta.json, PEPPER em .local/segredos-producao.txt.
// Saídas (em --saida, fora do git): producao.sql, credenciais-temporarias.csv, sem-tecnico.txt. O integrador executa o SQL com wrangler d1 execute --remote.
// Só há perfis SG e AF: a carteira é visível a todos, cc/tc servem de responsável (técnico = utilizador com o mesmo primeiro nome).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { d1 } from '../tests/_helpers.mjs';
import { criarUtilizador, PERFIS } from '../worker/auth.mjs';
import { nifLimpo, nifValido } from '../worker/clientes.mjs';

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d ?? ''}`).split('=').slice(1).join('=');
const csvPath = arg('csv', '.local/utilizadores-reais.csv'); const saida = arg('saida', '.local/producao');
const parar = (m) => { console.error('ERRO: ' + m); process.exit(1); };
const norm = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const primeiro = (s) => norm(s).split(/\s+/)[0];

const pepper = readFileSync('.local/segredos-producao.txt', 'utf8').match(/^PEPPER=(.+)$/m)?.[1].trim(); if (!pepper) parar('PEPPER em falta em .local/segredos-producao.txt');
const linhas = readFileSync(csvPath, 'utf8').replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
const cab = linhas.shift().split(';').map(norm); if (cab.join() !== 'nome,perfil,email') parar('o cabeçalho do CSV deve ser: nome;perfil;email');
const equipa = linhas.map((l) => { const [nome, perfil, email] = l.split(';').map((x) => x.trim()); return { nome, perfil: perfil?.toUpperCase(), email: email?.toLowerCase() }; });
for (const u of equipa) if (!u.nome || !PERFIS.includes(u.perfil) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(u.email)) parar(`linha inválida: ${JSON.stringify(u)}`);
if (new Set(equipa.map((u) => u.email)).size !== equipa.length) parar('emails repetidos no CSV');
if (!equipa.some((u) => u.perfil === 'SG')) parar('é preciso pelo menos um utilizador SG');

const DB = d1();
const pw = () => randomBytes(12).toString('base64url') + '9a';
const cred = []; const id = {};
for (const u of equipa) { const palavra = pw(); id[u.email] = await criarUtilizador(DB, pepper, { ...u, palavra }); cred.push([u.nome, u.perfil, u.email, palavra]); }

// Beatriz é a responsável de reserva (cc de todos e tc/titular de quem não tem técnico); o schema não aceita cc/tc nulos.
const beatriz = equipa.find((u) => primeiro(u.nome) === 'beatriz'); if (!beatriz) parar('não há utilizador Beatriz no CSV');
const tecnico = (nome) => (nome && equipa.find((u) => primeiro(u.nome) === primeiro(nome))) || null;

const dados = JSON.parse(readFileSync('.local/clientes-reais.json', 'utf8'));
const meta = JSON.parse(readFileSync('.local/acessos-meta.json', 'utf8'));
const agora = Date.now(); const ano = new Date().getFullYear(); const semTec = []; const semIva = []; const tecDe = {}; const nifs = new Set();
for (const o of dados) {
  const nif = nifLimpo(o.nif); if (!nifValido(nif) || nifs.has(nif)) parar(`NIF inválido ou repetido: ${o.nome}`); nifs.add(nif);
  const t = tecnico(o.tecnico); if (!t) semTec.push(`${o.nome};${nif};${o.tecnico || '(vazio)'}`);
  tecDe[nif] = t ?? beatriz;
  let regime = o.regime; if (!regime) { regime = 'trimestral'; semIva.push(o.nome); } // provisório até validação
  await DB.prepare(`INSERT INTO clientes (id,nome,nif,tipo,estado,regime,cc,tc,cae,email,telefone,servicos,trabalhadores,contab,honorario,intracom,selo,nao_res,desde,criado_em,atualizado_em)
    VALUES (?,?,?,'Coletiva','Ativo',?,?,?,'',?,?,'[]',0,'Por definir',0,0,0,0,?,?,?)`).bind('c_' + randomBytes(8).toString('hex'), o.nome, nif, regime, id[beatriz.email], id[tecDe[nif].email], o.email || '', o.telefone || '', ano, agora, agora).run();
}
const cli = (await DB.prepare('SELECT id,nif FROM clientes').all()).results; let na = 0;
for (const c of cli) for (const p of meta[c.nif] || []) {
  await DB.prepare("INSERT INTO acessos (id,cliente,plataforma,tipo,titular,validade,estado,referencia,ver,criado_em,atualizado_em) VALUES (?,?,?,?,?,NULL,'ativo',?,1,?,?)").bind('a_' + randomBytes(6).toString('hex'), c.id, p, 'segredo_externo', id[tecDe[c.nif].email], 'Senha por importar (cofre cifrado, passo do agente A2)', agora, agora).run(); na++;
}
const lit = (v) => v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : "'" + String(v).replace(/'/g, "''") + "'";
const dump = async (t) => (await DB.prepare(`SELECT * FROM ${t}`).all()).results.map((x) => `INSERT INTO ${t} (${Object.keys(x).join(',')}) VALUES (${Object.values(x).map(lit).join(',')});`);
const sql = [...await dump('utilizadores'), ...await dump('clientes'), ...await dump('acessos')];
mkdirSync(saida, { recursive: true });
writeFileSync(`${saida}/producao.sql`, sql.join('\n') + '\n');
writeFileSync(`${saida}/credenciais-temporarias.csv`, 'nome;perfil;email;palavra_temporaria\n' + cred.map((c) => c.join(';')).join('\n') + '\n');
writeFileSync(`${saida}/sem-tecnico.txt`, `Clientes sem técnico atribuído (ficam com ${beatriz.nome} como responsável de reserva):\nnome;nif;tecnico_no_excel\n` + semTec.join('\n') + '\n');
console.log(`Utilizadores: ${equipa.length}; clientes: ${cli.length}; acessos (metadados): ${na}; sem técnico: ${semTec.length}; IVA provisório: ${semIva.length}; instruções SQL: ${sql.length}`);
console.log(`Gerado em ${saida}/. Nada foi enviado à Cloudflare.`);
