// Gera (NÃO executa) o SQL da carteira: utilizadores, clientes, acessos e credenciais já cifradas (AES-GCM).
// Uso: node scripts/preparar-producao.mjs --primeiro-mes=AAAA-MM --xlsx=<Excel fora do repo> [--csv=.local/utilizadores-reais.csv] [--saida=.local/producao] [--segredos=.local/segredos-producao.txt]
//   --segredos: ficheiro com PEPPER= e CHAVE_COFRE= (produção por omissão; .dev.vars para ensaio local).
//   Sem --xlsx usa os intermédios antigos (.local/clientes-reais.json e .local/acessos-meta.json), sem senhas.
// Saídas (em --saida, fora do git): producao.sql, credenciais-temporarias.csv, pendencias.txt. As senhas em claro só existem em memória.
// Só há perfis SG e AF: a carteira é visível a todos, cc/tc servem de responsável (técnico = utilizador com o mesmo primeiro nome).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';
import { d1 } from '../tests/_helpers.mjs';
import { criarUtilizador, PERFIS } from '../worker/auth.mjs';
import { nifLimpo, nifValido, emails, mesInicial } from '../worker/clientes.mjs';
import { cifrar } from '../worker/cofre.mjs';
import { extrair, lerXlsx, validarOrigem } from './importar-segredos.mjs';

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d ?? ''}`).split('=').slice(1).join('=');
const csvPath = arg('csv', '.local/utilizadores-reais.csv'); const saida = arg('saida', '.local/producao'); const xlsx = arg('xlsx');
const parar = (m) => { console.error('ERRO: ' + m); process.exit(1); };
// Mês único de arranque da carteira: obrigatório, para a importação não criar atrasos anteriores (RD-FLUXOS-01, G8).
const primeiroMes = mesInicial(arg('primeiro-mes')); if (!primeiroMes) parar('indique --primeiro-mes=AAAA-MM (primeiro mês de referência a tratar)');
const norm = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const primeiro = (s) => norm(s).split(/\s+/)[0];

const segredos = readFileSync(arg('segredos', '.local/segredos-producao.txt'), 'utf8');
const valor = (k) => segredos.match(new RegExp(`^${k}=(.+)$`, 'm'))?.[1].trim().replace(/^["']|["']$/g, '');
const pepper = valor('PEPPER'); if (!pepper) parar('PEPPER em falta no ficheiro de segredos');
const chave = valor('CHAVE_COFRE'); if (xlsx && !/^[0-9a-f]{64}$/i.test(chave || '')) parar('CHAVE_COFRE (64 hex) em falta no ficheiro de segredos');

const linhas = readFileSync(csvPath, 'utf8').replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
const cab = linhas.shift().split(';').map(norm); if (cab.join() !== 'nome,perfil,email') parar('o cabeçalho do CSV deve ser: nome;perfil;email');
const equipa = linhas.map((l) => { const [nome, perfil, email] = l.split(';').map((x) => x.trim()); return { nome, perfil: perfil?.toUpperCase(), email: email?.toLowerCase() }; });
for (const u of equipa) if (!u.nome || !PERFIS.includes(u.perfil) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(u.email)) parar(`linha inválida: ${JSON.stringify(u)}`);
if (new Set(equipa.map((u) => u.email)).size !== equipa.length) parar('emails repetidos no CSV');
if (!equipa.some((u) => u.perfil === 'SG')) parar('é preciso pelo menos um utilizador SG');

// Fonte dos clientes: o Excel (definitivo) ou os intermédios antigos.
const limpa = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
let dados, porNif = new Map(), semNifExcel = [];
if (xlsx) {
  // Credenciais seguem como estão no Excel (extrair só apara as pontas); a limpeza de espaços é só para os dados do cliente.
  const bruto = lerXlsx(readFileSync(validarOrigem(xlsx)));
  const folha = bruto.map((l) => Object.fromEntries(Object.entries(l).map(([k, v]) => [k.trim(), limpa(v)])));
  for (const l of folha) if (l.Empresa && !nifValido(nifLimpo(l['Finanças']))) semNifExcel.push(l.Empresa);
  dados = folha.filter((l) => nifValido(nifLimpo(l['Finanças']))).map((l) => {
    const iva = norm(l.IVA || ''); const regime = iva.startsWith('mens') ? 'mensal' : iva.startsWith('trim') ? 'trimestral' : iva.startsWith('isen') ? 'isento53' : '';
    return { nome: l.Empresa, nif: nifLimpo(l['Finanças']), regime, email: l.email, telefone: l.Contacto, tecnico: l['Técnico'] };
  });
  for (const s of extrair(bruto).segredos) { if (!porNif.has(s.nif)) porNif.set(s.nif, []); porNif.get(s.nif).push(s); }
} else {
  dados = JSON.parse(readFileSync('.local/clientes-reais.json', 'utf8')).map((o) => ({ ...o, email: [o.email, ...(o.extras || [])].filter(Boolean).join('; ') }));
  const meta = JSON.parse(readFileSync('.local/acessos-meta.json', 'utf8'));
  for (const [nif, pls] of Object.entries(meta)) porNif.set(nif, pls.map((pl) => ({ nif, pl })));
}

const DB = d1();
const pw = () => randomBytes(12).toString('base64url') + '9a';
const cred = []; const id = {};
for (const u of equipa) { const palavra = pw(); id[u.email] = await criarUtilizador(DB, pepper, { ...u, palavra }); cred.push([u.nome, u.perfil, u.email, palavra]); }

// Beatriz é a responsável de reserva (cc de todos e tc/titular de quem não tem técnico); o schema não aceita cc/tc nulos.
const beatriz = equipa.find((u) => primeiro(u.nome) === 'beatriz'); if (!beatriz) parar('não há utilizador Beatriz no CSV');
const tecnico = (nome) => (nome && equipa.find((u) => primeiro(u.nome) === primeiro(nome))) || null;

const agora = Date.now(); const ano = new Date().getFullYear();
const semTec = []; const semIva = []; const emailMau = []; const telMau = []; const notaContacto = []; const tecDe = {}; const nifs = new Set();
for (const o of dados) {
  const nif = nifLimpo(o.nif); if (!nifValido(nif) || nifs.has(nif)) parar(`NIF inválido ou repetido: ${o.nome}`); nifs.add(nif);
  const t = tecnico(o.tecnico); if (!t) semTec.push(`${o.nome};${nif};${o.tecnico || '(vazio)'}`);
  tecDe[nif] = t ?? beatriz;
  // Regime em falta: trimestral provisório e marcado "por definir" (não gera obrigações de IVA até ser confirmado).
  const regime = o.regime || 'trimestral'; if (!o.regime) semIva.push(`${o.nome};${nif}`);
  // O Excel mistura nomes com contactos ("Nome <x@y.pt>", "932... Filipa"): extraem-se só os endereços e o número.
  const achados = String(o.email || '').match(/[^\s<>;,'"]+@[^\s<>;,'"]+\.[a-z]{2,}/gi) || [];
  let mail = ''; try { mail = emails(achados.join('; ')); } catch { emailMau.push(`${o.nome};${nif}`); }
  if (o.email && achados.join('; ') !== limpa(o.email).toLowerCase().replace(/\s*[;,]\s*/g, '; ')) notaContacto.push(`${o.nome};${nif};email: ${limpa(o.email)}`);
  const tel = (String(o.telefone || '').match(/\+?\d[\d ]{7,}\d/) || [''])[0].trim();
  if (o.telefone && tel !== limpa(o.telefone)) (tel ? notaContacto : telMau).push(`${o.nome};${nif};telefone: ${limpa(o.telefone)}`);
  await DB.prepare(`INSERT INTO clientes (id,nome,nif,tipo,estado,regime,regime_por_definir,cc,tc,cae,email,telefone,servicos,trabalhadores,contab,honorario,intracom,selo,nao_res,desde,primeiro_mes,criado_em,atualizado_em)
    VALUES (?,?,?,'Coletiva','Ativo',?,?,?,?,'',?,?,'[]',0,'Por definir',0,0,0,0,?,?,?,?)`).bind('c_' + randomBytes(8).toString('hex'), o.nome, nif, regime, o.regime ? 0 : 1, id[beatriz.email], id[tecDe[nif].email], mail, tel, ano, primeiroMes, agora, agora).run();
}
const cli = (await DB.prepare('SELECT id,nif FROM clientes').all()).results; let na = 0, ns = 0;
for (const c of cli) for (const s of porNif.get(c.nif) || []) {
  // Mesmo formato de id do ecrã, para os acessos importados serem editáveis.
  const aid = 'X-' + randomUUID(); const temValor = !!(s.u || s.p || s.c);
  await DB.prepare("INSERT INTO acessos (id,cliente,plataforma,tipo,titular,validade,estado,referencia,ver,criado_em,atualizado_em) VALUES (?,?,?,?,?,NULL,'ativo',?,1,?,?)")
    .bind(aid, c.id, s.pl, 'segredo_externo', id[tecDe[c.nif].email], temValor ? 'Importado do Excel de acessos' : 'Senha por importar', agora, agora).run(); na++;
  if (temValor) {
    const { iv, cifra } = await cifrar({ CHAVE_COFRE: chave }, aid, { u: s.u, p: s.p, c: s.c });
    await DB.prepare('INSERT INTO segredos (acesso,iv,cifra,atualizado_em) VALUES (?,?,?,?)').bind(aid, iv, cifra, agora).run(); ns++;
  }
}
// Senha sem utilizador ou utilizador sem senha: a equipa completa no cofre.
const incompletos = [...porNif.values()].flat().filter((s) => (s.u || s.p) && (!s.u || !s.p) && !s.c).map((s) => `${dados.find((d) => nifLimpo(d.nif) === s.nif)?.nome};${s.nif};${s.pl};${s.p ? 'sem utilizador' : 'sem senha'}`);

const lit = (v) => v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : "'" + String(v).replace(/'/g, "''") + "'";
const dump = async (t) => (await DB.prepare(`SELECT * FROM ${t}`).all()).results.map((x) => `INSERT INTO ${t} (${Object.keys(x).join(',')}) VALUES (${Object.values(x).map(lit).join(',')});`);
const sql = [...await dump('utilizadores'), ...await dump('clientes'), ...await dump('acessos'), ...await dump('segredos')];
const sg = equipa.find((u) => u.perfil === 'SG');
sql.push(`INSERT INTO auditoria (em,utilizador,acao,entidade,detalhe) VALUES (${agora},${lit(id[sg.email])},'carteira.importada','cliente',${lit(JSON.stringify({ clientes: cli.length, acessos: na, credenciais: ns }))});`);
mkdirSync(saida, { recursive: true });
writeFileSync(`${saida}/producao.sql`, sql.join('\n') + '\n', { mode: 0o600 });
writeFileSync(`${saida}/credenciais-temporarias.csv`, 'nome;perfil;email;palavra_temporaria\n' + cred.map((c) => c.join(';')).join('\n') + '\n', { mode: 0o600 });
const bloco = (t, l) => `## ${t} (${l.length})\n${l.join('\n') || '(nenhum)'}\n`;
writeFileSync(`${saida}/pendencias.txt`, [
  `Pendências da carteira importada em ${new Date(agora).toISOString().slice(0, 10)}. Corrigir na aplicação (ficha do cliente ou cofre).\n`,
  bloco(`Sem técnico no Excel (responsável provisório: ${beatriz.nome}) nome;nif;tecnico_no_excel`, semTec),
  bloco('Regime de IVA por definir (entrou trimestral, sem obrigações de IVA até confirmar) nome;nif', semIva),
  bloco('Linhas do Excel sem NIF válido (não importadas)', semNifExcel),
  bloco('Email com formato inválido (ficou vazio) nome;nif', emailMau),
  bloco('Telefone com formato inválido (ficou vazio) nome;nif;original', telMau),
  bloco('Contactos limpos (texto extra do Excel não guardado; confirmar) nome;nif;original', notaContacto),
  bloco('Credenciais incompletas nome;nif;plataforma;falta', incompletos),
].join('\n'));
console.log(JSON.stringify({ utilizadores: equipa.length, clientes: cli.length, acessos: na, credenciaisCifradas: ns, semTecnico: semTec.length, ivaPorDefinir: semIva.length, semNifExcel: semNifExcel.length, credenciaisIncompletas: incompletos.length, instrucoes: sql.length }));
console.log(`Gerado em ${saida}/. Nada foi enviado à Cloudflare.`);
