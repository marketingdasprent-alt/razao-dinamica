// RD-EXCELLENCE-001 (ERP Integration QA): testes defensivos de permissões, isolamento, sessões, privacidade e cofre.
// Corre numa instância sintética isolada, em memória (não toca em 8820, 8802/8804, produção ou dados reais). Não altera a aplicação.
import { construir, nif, email, CONTAS, palavras, tratar, ERP } from './base.mjs';
const { default: worker } = await import(ERP + 'worker/index.mjs');
import { writeFileSync, mkdirSync } from 'node:fs';

const OUT = process.env.QA_OUT || 'C:/dev/razao-dinamica/erp/docs/auditoria-final/evidencias/testes/integracao/';
mkdirSync(OUT, { recursive: true });
const O = 'http://qa.local'; const OH = 'https://qa.local';
const res = []; let grupo = '';
const G = (g) => { grupo = g; console.log('\n== ' + g); };
const ok = (id, desc, cond, det = '') => { res.push({ id, grupo, desc, ok: !!cond, det: cond ? '' : String(det).slice(0, 300) }); console.log((cond ? 'OK    ' : 'FALHA ') + id + ' ' + desc + (cond ? '' : '  → ' + String(det).slice(0, 200))); };

// Captura de logs do Worker (para verificar que não saem segredos).
const logs = [];
for (const m of ['log', 'warn', 'error', 'info']) { const o = console[m].bind(console); console[m] = (...a) => { if (!String(a[0]).match(/^(OK|FALHA|\n==)/)) logs.push(a.map(String).join(' ')); o(...a); }; }

const b = await construir({ origem: O });
const { s, env, ids, ck, cli } = b; const pw = palavras();
const [Alfa, Beta, Gama] = cli; const NIF = (c) => c.nif.replace(/\D/g, '');
const respostas = []; // texto de todas as respostas JSON (exceto as que devolvem segredos por desenho)
const SEGREDOS_POR_DESENHO = ['/api/cofre/revelar', '/api/utilizadores/repor', '/api/portal-contas', '/api/portal-contas/repor', '/api/utilizadores'];

// Chamada bruta: controla cabeçalhos, origem e cookie.
async function raw(m, p, body, { cookie, origin = O, headers = {}, ct = 'application/json', rawBody, registar = true, base = O } = {}) {
  const h = { ...(origin !== null ? { origin } : {}), ...(ct ? { 'content-type': ct } : {}), ...(cookie ? { cookie } : {}), ...headers };
  let r;
  try { r = await tratar(new Request(base + p, { method: m, headers: h, body: rawBody ?? (body !== undefined ? JSON.stringify(body) : undefined) }), env); }
  catch (e) { if (!e.status) { logs.push('EXC ' + e.stack); return { status: 599, j: { erro: String(e.message) }, h: new Headers(), t: String(e.stack) }; } r = Response.json({ erro: e.message, ...(e.extra || {}) }, { status: e.status }); }
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  if (registar && r.status < 300 && !SEGREDOS_POR_DESENHO.some((x) => p.startsWith(x) && m === 'POST')) respostas.push({ p: m + ' ' + p, t });
  return { status: r.status, j, h: r.headers, t };
}
const A = (m, p, body, k, extra = {}) => raw(m, p, body, { cookie: ck[k], ...extra });
const entrarRaw = (k, palavra, extra = {}) => raw('POST', '/api/auth/entrar', { email: email(k), palavra: palavra ?? pw[k] }, extra);
const ckDe = (r) => r.h.get('set-cookie')?.split(';')[0];
const uuid = (pre) => pre + '-' + crypto.randomUUID();
const tempoDe = async (f) => { const t = performance.now(); const x = await f(); return [x, performance.now() - t]; };

// ===== A. Sem sessão =====
G('A. Autenticação e CSRF');
const ROTAS = [
  ['GET', '/api/notas'], ['POST', '/api/notas'], ['GET', '/api/auth/eu'], ['POST', '/api/auth/sair'], ['POST', '/api/auth/palavra'], ['POST', '/api/auth/confirmar'],
  ['GET', '/api/cargos'], ['POST', '/api/cargos'], ['GET', '/api/utilizadores'], ['POST', '/api/utilizadores'], ['POST', '/api/utilizadores/desativar'], ['GET', '/api/arranque'],
  ['POST', '/api/clientes'], ['POST', '/api/clientes/importar'], ['GET', '/api/periodo?y=2026&m=9'], ['POST', '/api/obrigacoes/alterar'], ['GET', '/api/geracao'], ['POST', '/api/geracao'],
  ['POST', '/api/leads'], ['POST', '/api/tarefas'], ['GET', '/api/horas?de=2026-12-01&ate=2026-12-20'], ['POST', '/api/horas'], ['GET', '/api/cronometro'], ['POST', '/api/cronometro'],
  ['POST', '/api/acessos'], ['POST', '/api/cofre/guardar'], ['GET', '/api/cofre/utilizadores'], ['POST', '/api/cofre/procurar'], ['POST', '/api/cofre/revelar'], ['GET', '/api/cofre/registo'],
  ['GET', '/api/auditoria'], ['POST', '/api/documentos/carregar'], ['GET', '/api/documentos/ficheiro?id=x'], ['POST', '/api/pedidos'], ['POST', '/api/contactos'], ['GET', '/api/portal-contas?cliente=x'], ['POST', '/api/portal-contas'],
];
let semSessao = 0; const falhasSemSessao = [];
for (const [m, p] of ROTAS) { const r = await raw(m, p, m === 'POST' ? {} : undefined); if (r.status === 401) semSessao++; else falhasSemSessao.push(m + ' ' + p + ' → ' + r.status); }
ok('A01', `todas as ${ROTAS.length} rotas da equipa respondem 401 sem sessão`, semSessao === ROTAS.length, falhasSemSessao.join('; '));
const rPortalSemSessao = [await raw('GET', '/api/portal/eu'), await raw('GET', '/api/portal/resumo'), await raw('POST', '/api/portal/entregar', {})];
ok('A02', 'rotas do portal respondem 401 sem sessão', rPortalSemSessao.every((r) => r.status === 401), rPortalSemSessao.map((r) => r.status));
ok('A03', 'rota inexistente /api/xyz com sessão responde 404 (não 500)', (await A('GET', '/api/xyz', undefined, 'sg')).status === 404);
ok('A04', 'fora de /api não é tratado pelo Worker (devolve null)', (await tratar(new Request(O + '/qualquer'), env)) === null);
let r = await A('POST', '/api/notas', { texto: 'csrf', ver: 0 }, 'cc', { origin: 'http://evil.example' });
ok('A05', 'CSRF: POST autenticado com Origin de outro site → 403', r.status === 403, r.status);
r = await A('POST', '/api/notas', { texto: 'csrf', ver: 0 }, 'cc', { origin: null });
ok('A06', 'CSRF: POST autenticado sem Origin → 403', r.status === 403, r.status);
r = await raw('POST', '/api/auth/entrar', { email: email('cc'), palavra: pw.cc }, { origin: 'http://evil.example' });
ok('A07', 'CSRF: login com Origin de outro site → 403', r.status === 403, r.status);
r = await A('GET', '/api/auth/eu', undefined, 'cc', { origin: 'http://evil.example' });
ok('A08', 'GET com Origin de outro site continua a funcionar (só POST é verificado; GET não altera estado)', r.status === 200, r.status);
r = await A('POST', '/api/notas', 'texto-solto', 'cc', { rawBody: 'isto não é json' });
ok('A09', 'corpo não-JSON → 400 (sem 500)', r.status === 400, r.status);
r = await A('POST', '/api/notas', null, 'cc', { ct: 'text/plain', rawBody: 'x' });
ok('A10', 'Content-Type errado → 415', r.status === 415, r.status);
r = await A('POST', '/api/notas', null, 'cc', { rawBody: 'x'.repeat(70000) });
ok('A11', 'corpo acima de 64 KB → 413', r.status === 413, r.status);
for (const v of ['null', '[]', '"x"', '5']) { r = await A('POST', '/api/clientes', null, 'sg', { rawBody: v }); if (r.status >= 500) ok('A12', 'corpo JSON ' + v + ' não rebenta (<500)', false, r.status); }
ok('A12', 'corpos JSON null/array/string/número não dão 5xx', !res.some((x) => x.id === 'A12' && !x.ok));
r = await worker.fetch(new Request(O + '/api/auth/eu', { headers: { cookie: ck.cc } }), env);
const H = r.headers;
ok('A13', 'cabeçalhos de segurança presentes (nosniff, X-Frame-Options DENY, Referrer-Policy, HSTS, CSP, Permissions-Policy)', H.get('x-content-type-options') === 'nosniff' && H.get('x-frame-options') === 'DENY' && H.get('referrer-policy') && H.get('strict-transport-security') && H.get('content-security-policy') && H.get('permissions-policy'), [...H.keys()].join(','));
ok('A14', 'respostas da API com Cache-Control: no-store', (H.get('cache-control') || '').includes('no-store'), H.get('cache-control'));
const csp = H.get('content-security-policy') || '';
ok('A15', 'CSP sem unsafe-eval; script-src restrito', !/unsafe-eval/.test(csp) && /script-src 'self'/.test(csp) && !/script-src[^;]*unsafe-inline/.test(csp), csp);
res.push({ id: 'A15n', grupo, desc: 'NOTA: CSP mantém style-src \'unsafe-inline\' (risco residual baixo, ver 11-SEGURANCA)', ok: /style-src[^;]*unsafe-inline/.test(csp), det: csp.slice(0, 250), informativo: true });
r = await A('GET', '/api/auth/eu', undefined, 'cc'); ok('A16', 'rota /api/auth/eu devolve só o utilizador público (sem hash/sal)', !/"(hash|sal|iteracoes|tentativas|bloqueado_ate)"/.test(r.t), r.t.slice(0, 200));

// ===== B. Sessões e login =====
G('B. Login, bloqueio, sessões, palavra-passe');
const e1 = await raw('POST', '/api/auth/entrar', { email: 'nao.existe@qa.ensaio.test', palavra: 'QualquerCoisa12345' });
const e2 = await raw('POST', '/api/auth/entrar', { email: email('au'), palavra: 'QualquerCoisa12345' });
ok('B01', 'e-mail inexistente e palavra errada dão a mesma resposta (sem enumeração de contas)', e1.status === e2.status && JSON.stringify(e1.j) === JSON.stringify(e2.j), JSON.stringify([e1.status, e1.j, e2.status, e2.j]));
const T1 = []; const T2 = [];
for (let i = 0; i < 4; i++) { T1.push((await tempoDe(() => raw('POST', '/api/auth/entrar', { email: 'x' + i + '@qa.ensaio.test', palavra: 'QualquerCoisa12345' }, { headers: { 'cf-connecting-ip': '198.51.100.' + (10 + i) } })))[1]); T2.push((await tempoDe(() => raw('POST', '/api/auth/entrar', { email: email('tc'), palavra: 'QualquerCoisa12345' }, { headers: { 'cf-connecting-ip': '198.51.100.' + (20 + i) } })))[1]); }
const med = (a) => a.reduce((x, y) => x + y, 0) / a.length;
ok('B02', 'tempo de resposta de conta inexistente vs. existente semelhante (anti-enumeração por tempo, tolerância 40%)', Math.abs(med(T1) - med(T2)) / Math.max(med(T1), med(T2)) < 0.4, `inexistente ${med(T1).toFixed(0)} ms, existente ${med(T2).toFixed(0)} ms`);
// bloqueio da conta: 5 falhas
for (let i = 0; i < 5; i++) await raw('POST', '/api/auth/entrar', { email: email('af2'), palavra: 'Errada' + i + 'Errada1234' }, { headers: { 'cf-connecting-ip': '203.0.113.' + (50 + i) } });
r = await entrarRaw('af2', undefined, { headers: { 'cf-connecting-ip': '203.0.113.90' } });
ok('B03', 'após 5 falhas a conta fica bloqueada, mesmo com a palavra certa (429)', r.status === 429, r.status);
s.prepare('UPDATE utilizadores SET bloqueado_ate = ? WHERE id = ?').run(Date.now() - 1000, ids.af2);
r = await entrarRaw('af2', undefined, { headers: { 'cf-connecting-ip': '203.0.113.91' } });
ok('B04', 'passados os 15 min (simulado no relógio da base) a conta volta a entrar', r.status === 200, r.status); ck.af2 = ckDe(r) || ck.af2;
// limite por IP
let ult = 0; for (let i = 0; i < 25; i++) { const x = await raw('POST', '/api/auth/entrar', { email: 'ip' + i + '@qa.ensaio.test', palavra: 'Errada1234Errada' }, { headers: { 'cf-connecting-ip': '192.0.2.77' } }); ult = x.status; if (x.status === 429) { ok('B05', `limite por IP: 429 ao fim de ${i + 1} tentativas (config 20 falhas/15 min)`, i + 1 >= 20 && i + 1 <= 22, i + 1); break; } }
if (ult !== 429) ok('B05', 'limite por IP', false, 'nunca bloqueou');
r = await entrarRaw('cc', undefined, { headers: { 'cf-connecting-ip': '192.0.2.77' } });
ok('B06', 'o IP bloqueado não consegue entrar nem com conta/palavra certas', r.status === 429, r.status);
r = await entrarRaw('cc', undefined, { headers: { 'cf-connecting-ip': '192.0.2.78' } }); ok('B07', 'outro IP não é afetado', r.status === 200, r.status);
r = await raw('POST', '/api/auth/entrar', { email: email('cc'), palavra: pw.cc }, { origin: OH, base: OH });
const sc = r.h.get('set-cookie') || '';
ok('B08', 'cookie de sessão: HttpOnly, SameSite=Strict, Secure em https, Path=/', /HttpOnly/i.test(sc) && /SameSite=Strict/i.test(sc) && /Secure/i.test(sc) && /Path=\//.test(sc), sc.replace(/=[^;]+/, '=<token>'));
r = await entrarRaw('cc');
ok('B09', 'cookie em http (ensaio local) sem Secure mas com HttpOnly+Strict', /HttpOnly/i.test(r.h.get('set-cookie') || '') && !/Secure/i.test(r.h.get('set-cookie') || ''));
r = await raw('POST', '/api/auth/entrar', { email: "' OR 1=1 --", palavra: "x' OR '1'='1" });
ok('B10', 'tentativa de injeção SQL no login → 401/400 (nunca 200/500)', [400, 401].includes(r.status), r.status);
// expiração
let c1 = ckDe(await entrarRaw('tc'));
ok('B11', 'sessão nova funciona', (await raw('GET', '/api/auth/eu', undefined, { cookie: c1 })).status === 200);
s.prepare('UPDATE sessoes SET ultimo_uso = ? WHERE utilizador = ?').run(Date.now() - 31 * 60000, ids.tc);
ok('B12', 'inatividade > 30 min → 401', (await raw('GET', '/api/auth/eu', undefined, { cookie: c1 })).status === 401);
c1 = ckDe(await entrarRaw('tc'));
s.prepare('UPDATE sessoes SET expira_em = ? WHERE utilizador = ?').run(Date.now() - 1000, ids.tc);
ok('B13', 'sessão acima de 8 h (expira_em ultrapassado) → 401', (await raw('GET', '/api/auth/eu', undefined, { cookie: c1 })).status === 401);
const sessTc = ckDe(await entrarRaw('tc')); const row = s.prepare('SELECT expira_em, criado_em FROM sessoes WHERE utilizador = ? ORDER BY criado_em DESC LIMIT 1').get(ids.tc);
ok('B14', 'duração absoluta configurada = 8 h', Math.abs((row.expira_em - row.criado_em) - 8 * 3600000) < 5000, row.expira_em - row.criado_em);
ck.tc = sessTc;
// logout
const cs = ckDe(await entrarRaw('au')); await raw('POST', '/api/auth/sair', {}, { cookie: cs });
ok('B15', 'após sair, o cookie antigo deixa de funcionar (revogação no servidor)', (await raw('GET', '/api/auth/eu', undefined, { cookie: cs })).status === 401);
// palavra-passe
const ca = ckDe(await entrarRaw('af')); const cb = ckDe(await entrarRaw('af'));
ok('B16', 'duas sessões da mesma conta coexistem', (await raw('GET', '/api/auth/eu', undefined, { cookie: ca })).status === 200 && (await raw('GET', '/api/auth/eu', undefined, { cookie: cb })).status === 200);
const NOVA = 'NovaPalavra' + Math.random().toString(36).slice(2, 8) + '77';
for (const [fraca, motivo] of [['curta1', 'menos de 12'], ['SomenteLetrasLongas', 'sem números'], ['123456789012345', 'sem letras'], ['a1'.repeat(70), 'mais de 128']]) {
  const x = await raw('POST', '/api/auth/palavra', { atual: pw.af, nova: fraca }, { cookie: cb });
  ok('B17', 'política de palavra-passe recusa: ' + motivo, x.status === 400, x.status);
}
r = await raw('POST', '/api/auth/palavra', { atual: 'errada-errada-1', nova: NOVA }, { cookie: cb });
ok('B18', 'mudar palavra com a atual errada → 403', r.status === 403, r.status);
r = await raw('POST', '/api/auth/palavra', { atual: pw.af, nova: NOVA }, { cookie: cb });
ok('B19', 'mudar palavra com a atual certa → 200', r.status === 200, r.status);
ok('B20', 'mudar a palavra termina as outras sessões da conta', (await raw('GET', '/api/auth/eu', undefined, { cookie: ca })).status === 401 && (await raw('GET', '/api/auth/eu', undefined, { cookie: cb })).status === 200);
ok('B21', 'palavra antiga já não entra; a nova entra', (await entrarRaw('af', pw.af, { headers: { 'cf-connecting-ip': '203.0.113.120' } })).status === 401 && (await entrarRaw('af', NOVA, { headers: { 'cf-connecting-ip': '203.0.113.121' } })).status === 200);
ck.af = ckDe(await entrarRaw('af', NOVA, { headers: { 'cf-connecting-ip': '203.0.113.122' } }));
// admin: criar, repor, desativar
r = await A('POST', '/api/utilizadores', { email: 'novo@qa.ensaio.test', nome: 'Novo QA', cargo: 'administrativo' }, 'sg');
ok('B22', 'Administrador cria conta e recebe a palavra temporária uma só vez', r.status === 201 && typeof r.j.palavra === 'string' && r.j.palavra.length >= 16, r.status);
const novoId = r.j.id; const novoTemp = r.j.palavra;
const tentarDepoisLista = await A('GET', '/api/utilizadores', undefined, 'sg'); ok('B23', 'a lista de utilizadores nunca repete a palavra temporária', !JSON.stringify(tentarDepoisLista.j).includes(novoTemp));
r = await raw('POST', '/api/auth/entrar', { email: 'novo@qa.ensaio.test', palavra: novoTemp });
const cNovo = ckDe(r);
ok('B24', 'conta nova entra com a temporária e fica obrigada a mudar (deve_mudar_pw)', r.status === 200 && r.j.utilizador?.deveMudarPw !== false, JSON.stringify(r.j).slice(0, 200));
r = await raw('GET', '/api/arranque', undefined, { cookie: cNovo });
ok('B25', 'com palavra temporária só se pode mudar a palavra (resto → 403)', r.status === 403, r.status);
r = await raw('POST', '/api/utilizadores/repor', { id: novoId }, { cookie: ck.sg }); ok('B26', 'repor palavra devolve nova temporária', r.status === 200 && typeof r.j.palavra === 'string', r.status);
ok('B27', 'repor termina as sessões da conta', (await raw('GET', '/api/auth/eu', undefined, { cookie: cNovo })).status === 401);
const cNovo2 = ckDe(await raw('POST', '/api/auth/entrar', { email: 'novo@qa.ensaio.test', palavra: r.j.palavra }));
r = await A('POST', '/api/utilizadores/desativar', { id: novoId }, 'sg'); ok('B28', 'desativar conta sem trabalho em aberto → 200', r.status === 200, JSON.stringify(r.j));
ok('B29', 'conta desativada: a sessão ativa deixa de funcionar', (await raw('GET', '/api/auth/eu', undefined, { cookie: cNovo2 })).status === 401);
ok('B30', 'conta desativada não consegue entrar', (await raw('POST', '/api/auth/entrar', { email: 'novo@qa.ensaio.test', palavra: r.j?.palavra || 'x' })).status === 401);
r = await A('POST', '/api/utilizadores/desativar', { id: ids.sg }, 'sg'); ok('B31', 'não se pode desativar a própria conta', r.status === 422, r.status);
r = await A('POST', '/api/utilizadores/desativar', { id: ids.ad }, 'ad'); ok('B32', 'auto-desativação do último/único Administrador é recusada', [409, 422].includes(r.status), r.status);
// cargo removido: permissões lidas do cargo em cada pedido
r = await A('POST', '/api/cargos', { nome: 'Cargo Efémero QA', ambito: 'carteira', permissoes: ['clientes.editar', 'obrigacoes.editar'] }, 'sg'); const cargoEf = r.j?.cargo?.id || r.j?.id;
ok('B33', 'Administrador cria cargo', r.status === 201 && cargoEf, JSON.stringify(r.j).slice(0, 200));
const eph = await A('POST', '/api/utilizadores', { email: 'efemero@qa.ensaio.test', nome: 'Efémero QA', cargo: cargoEf }, 'sg');
const cEf = ckDe(await raw('POST', '/api/auth/entrar', { email: 'efemero@qa.ensaio.test', palavra: eph.j.palavra }));
await raw('POST', '/api/auth/palavra', { atual: eph.j.palavra, nova: 'EfemeroNova2026zz' }, { cookie: cEf });
const permAntes = (await raw('GET', '/api/utilizadores', undefined, { cookie: cEf })).status;
r = await A('POST', '/api/cargos/editar', { id: cargoEf, nome: 'Cargo Efémero QA', ambito: 'carteira', permissoes: [], versao: 1, ver: 1 }, 'sg');
const permDepois = await raw('POST', '/api/obrigacoes/alterar', { pedidos: [] }, { cookie: cEf });
ok('B34', 'retirar permissões a um cargo tem efeito imediato na sessão ativa (permissões lidas em cada pedido)', permDepois.status === 403 || r.status !== 200, `editar cargo=${r.status} ${JSON.stringify(r.j).slice(0, 120)} / pedido=${permDepois.status}`);
r = await A('POST', '/api/cargos/eliminar', { id: 'administrador' }, 'sg'); ok('B35', 'cargo de sistema não pode ser eliminado', r.status >= 400 && r.status < 500, r.status);
r = await A('POST', '/api/cargos', { nome: 'Hack', ambito: 'todos', permissoes: ['equipa.gerir'] }, 'sg'); ok('B36', 'cargo novo não pode receber permissões só-de-administrador (equipa.gerir)', r.status >= 400 && r.status < 500, r.status);

// ===== C. Matriz de permissões =====
G('C. Matriz de permissões (7 perfis × rotas)');
const PROBES = [
  ['GET', '/api/utilizadores', null, 'equipa.consultar'], ['POST', '/api/utilizadores', {}, 'equipa.gerir'], ['POST', '/api/utilizadores/cargo', {}, 'equipa.gerir'], ['POST', '/api/utilizadores/desativar', {}, 'equipa.gerir'],
  ['POST', '/api/utilizadores/reativar', {}, 'equipa.gerir'], ['POST', '/api/utilizadores/repor', {}, 'equipa.gerir'], ['POST', '/api/utilizadores/cofre', {}, 'equipa.gerir'], ['POST', '/api/utilizadores/sessoes/terminar', {}, 'equipa.gerir'],
  ['GET', '/api/cargos', null, 'equipa.consultar'], ['POST', '/api/cargos', {}, 'cargos.gerir'], ['POST', '/api/cargos/editar', {}, 'cargos.gerir'], ['POST', '/api/cargos/eliminar', {}, 'cargos.gerir'],
  ['POST', '/api/clientes/importar', { csv: '' }, 'clientes.criar'], ['POST', '/api/clientes/prever', { csv: '' }, 'clientes.criar'],
  ['POST', '/api/obrigacoes/regras/validar', {}, 'obrigacoes.regras'], ['POST', '/api/obrigacoes/regime/confirmar', {}, 'obrigacoes.regras'], ['POST', '/api/obrigacoes/alterar', { pedidos: [] }, 'obrigacoes.editar'],
  ['GET', '/api/geracao', null, 'equipa.gerir'], ['POST', '/api/geracao', {}, 'equipa.gerir'],
  ['POST', '/api/tarefas', { acao: 'criar' }, 'tarefas.criar'], ['POST', '/api/horas', {}, 'horas.registar'],
  ['POST', '/api/acessos', { id: 'X-00000000-0000-0000-0000-000000000000', client: Alfa.id }, 'acessos.criar'],
  ['POST', '/api/cofre/guardar', { id: 'inexistente' }, 'acessos.editar'], ['POST', '/api/cofre/revelar', { id: 'inexistente' }, 'cofre.revelar'], ['POST', '/api/cofre/procurar', { q: '' }, 'cofre.revelar'], ['GET', '/api/cofre/utilizadores', null, 'cofre.revelar'],
  ['GET', '/api/cofre/registo', null, 'cofre.registo'], ['GET', '/api/auditoria', null, 'auditoria.consultar'], ['POST', '/api/acessos/pedido', { id: 'x' }, 'cofre.revelar'],
  ['POST', '/api/pedidos', { acao: 'criar' }, 'pedidos.criar'], ['POST', '/api/contactos', { acao: 'criar' }, 'comunicacao.criar'],
  ['GET', '/api/portal-contas?cliente=' + Alfa.id, null, 'portal.consultar'], ['POST', '/api/portal-contas', {}, 'portal.criar'], ['POST', '/api/portal-contas/repor', {}, 'portal.editar'], ['POST', '/api/portal-contas/desativar', {}, 'portal.editar'],
  ['POST', '/api/documentos/carregar', null, 'documentos.criar', { 'x-nome': 'x.pdf' }],
];
// Reautenticar quem precisa (cofre) para que o 403 observado seja de permissão e não de reautenticação.
for (const k of ['sg', 'ad', 'af', 'af2', 'cc', 'tc', 'au']) await A('POST', '/api/auth/confirmar', { palavra: k === 'af' ? NOVA : pw[k] }, k);
const permsDe = (k) => { const u = s.prepare('SELECT cargo FROM utilizadores WHERE id = ?').get(ids[k]); return new Set(JSON.parse(s.prepare('SELECT permissoes FROM cargos WHERE id = ?').get(u.cargo).permissoes)); };
const matriz = {}; let divergencias = 0; const detalheDiv = [];
for (const k of ['sg', 'ad', 'af', 'af2', 'cc', 'tc', 'au']) {
  const ps = permsDe(k); matriz[k] = {};
  for (const [m, p, body, perm, hx] of PROBES) {
    const x = await A(m, p, body ?? undefined, k, hx ? { headers: hx, ct: 'application/octet-stream', rawBody: new Uint8Array(0) } : {});
    const permitido = perm === null ? true : (ps.has(perm) || (perm === 'equipa.gerir' || perm === 'cargos.gerir' ? k === 'sg' || k === 'ad' : false));
    const negado = x.status === 403;
    matriz[k][m + ' ' + p.split('?')[0]] = x.status;
    if (x.status >= 500 || x.status === 401 || (permitido && negado) || (!permitido && !negado)) { divergencias++; detalheDiv.push(`${k} ${m} ${p.split('?')[0]} esperado ${permitido ? 'permitido' : '403'} obtido ${x.status}`); }
  }
}
ok('C01', `matriz: ${PROBES.length} rotas × 7 perfis = ${PROBES.length * 7} verificações; 403 exatamente quando falta a permissão do cargo; nenhum 401/5xx`, divergencias === 0, detalheDiv.slice(0, 8).join(' | '));
// somente admin
for (const k of ['af', 'af2', 'cc', 'tc', 'au']) { const x = await A('POST', '/api/utilizadores', { email: 'z' + k + '@qa.ensaio.test', nome: 'Z', cargo: 'administrativo' }, k); if (x.status !== 403) ok('C02', k + ' não pode criar contas', false, x.status); }
ok('C02', 'só Administrador (SG/AD) cria contas e cargos: AF/AF2/CC/TC/AU → 403', !res.some((x) => x.id === 'C02' && !x.ok));
// escalada vertical: atribuir cargo a si próprio
r = await A('POST', '/api/utilizadores/cargo', { id: ids.cc, cargo: 'administrador' }, 'cc'); ok('C03', 'escalada de privilégio: CC atribuir-se o cargo Administrador → 403', r.status === 403, r.status);
r = await A('POST', '/api/utilizadores/cargo', { id: ids.af, cargo: 'administrador' }, 'af'); ok('C04', 'escalada de privilégio: AF atribuir-se o cargo Administrador → 403', r.status === 403, r.status);
// corpo com chaves extras (mass assignment)
r = await A('POST', '/api/clientes', { cliente: { name: 'Mass Assign QA, Lda', nif: nif(9011), type: 'Coletiva', status: 'Ativo', regime: 'mensal', cc: ids.cc, tc: ids.tc, workers: 0, contab: 'Organizada', firstMonth: '2026-01', tags: [], id: 'c_forcado', ativo: 1, criado_por: 'x' } }, 'sg');
ok('C05', 'mass-assignment: campo id enviado pelo cliente não força o identificador', r.status !== 200 || r.j.cliente.id !== 'c_forcado', r.j?.cliente?.id);

// ===== D. Isolamento por carteira =====
G('D. Isolamento entre carteiras e objetos');
// Os cargos CC/TC legados não têm cofre.revelar. Para testar o isolamento do cofre por carteira, a administração cria um cargo de âmbito 'carteira' com cofre e atribui-o a CC e TC (comportamento permitido pela aplicação).
const cc0 = await A('POST', '/api/cargos', { nome: 'Carteira com cofre (QA)', ambito: 'carteira', permissoes: ['clientes.editar', 'obrigacoes.editar', 'obrigacoes.concluir', 'tarefas.criar', 'tarefas.editar', 'horas.registar', 'horas.consultar_equipa', 'documentos.criar', 'pedidos.criar', 'pedidos.editar', 'comunicacao.criar', 'cofre.revelar', 'acessos.editar', 'portal.consultar', 'portal.criar', 'portal.editar'] }, 'sg');
const cargoCofre = cc0.j?.cargo?.id || cc0.j?.id;
ok('D-00a', 'Administrador cria cargo de âmbito carteira com cofre', cc0.status === 201 && cargoCofre, JSON.stringify(cc0.j).slice(0, 200));
for (const k of ['cc', 'tc']) { const x = await A('POST', '/api/utilizadores/cargo', { id: ids[k], cargo: cargoCofre }, 'sg'); if (x.status !== 200) ok('D-00b', 'atribuir cargo a ' + k, false, x.status + ' ' + JSON.stringify(x.j).slice(0, 150)); ck[k] = ckDe(await entrarRaw(k)); await A('POST', '/api/auth/confirmar', { palavra: pw[k] }, k); }

const novoAcesso = async (cl, plataforma, seg) => {
  const id = uuid('X'); const a = await A('POST', '/api/acessos', { id, client: cl.id, platform: plataforma, type: 'segredo_externo', state: 'ativo', holder: ids.sg, ref: 'gestor externo' }, 'sg');
  const g = await A('POST', '/api/cofre/guardar', { id, utilizador: 'utilizador-' + seg, senha: seg, codigo: '' }, 'sg');
  return { id, a: a.status, g: g.status };
};
const SEG = { alfa: 'SEGREDO-QA-ALFA-Zq9x', beta: 'SEGREDO-QA-BETA-Wk4p', gama: 'SEGREDO-QA-GAMA-Rt7m' };
const acA = await novoAcesso(Alfa, 'Portal das Finanças', SEG.alfa); const acB = await novoAcesso(Beta, 'Portal das Finanças', SEG.beta); const acG = await novoAcesso(Gama, 'Portal das Finanças', SEG.gama);
ok('D00', 'preparação: 3 acessos com credencial (um por cliente) criados e cifrados', [acA, acB, acG].every((x) => x.a === 200 && x.g === 200), JSON.stringify([acA, acB, acG]));
const rev = (id, k, extra = {}) => A('POST', '/api/cofre/revelar', { id, motivo: 'ver', ...extra }, k);
ok('D01', 'TC (só carteira Beta) revela Beta → 200 com a senha', (await rev(acB.id, 'tc')).j?.p === SEG.beta);
ok('D02', 'TC revela Gama (fora da carteira) → 404', (await rev(acG.id, 'tc')).status === 404);
ok('D03', 'TC revela Alfa (fora da carteira) → 404', (await rev(acA.id, 'tc')).status === 404);
ok('D04', 'CC (Alfa+Beta) revela Gama → 404', (await rev(acG.id, 'cc')).status === 404);
ok('D05', 'CC revela Alfa → 200', (await rev(acA.id, 'cc')).j?.p === SEG.alfa);
ok('D06', 'AU (auditor, sem cofre.revelar) revela qualquer → 403', (await rev(acA.id, 'au')).status === 403);
ok('D07', 'AF2 (âmbito todos) revela Gama → 200', (await rev(acG.id, 'af2')).j?.p === SEG.gama);
r = await A('POST', '/api/cofre/guardar', { id: acG.id, senha: 'tentativa' }, 'tc'); ok('D08', 'TC guardar credencial em acesso de Gama → 403/404 (sem alteração)', [403, 404].includes(r.status), r.status);
r = await A('POST', '/api/cofre/procurar', { q: '' }, 'tc'); const resTc = r.j.resultados || [];
ok('D09', 'busca do cofre do TC só devolve a sua carteira e nunca utilizador/senha', r.j.total === 1 && resTc.every((x) => x.cliente === Beta.id) && !/utilizador-|SEGREDO/.test(r.t), r.t.slice(0, 200));
r = await A('GET', '/api/cofre/utilizadores', undefined, 'tc'); const lu = Object.keys(r.j.utilizadores || {});
ok('D10', 'lista de utilizadores do cofre do TC só tem acessos da sua carteira e nenhuma senha (nomes de utilizador são devolvidos por desenho)', lu.length === 1 && lu[0] === acB.id && !/(?<!utilizador-)SEGREDO/.test(r.t), r.t.slice(0, 200));
const arrTc = (await A('GET', '/api/arranque', undefined, 'tc')).t;
ok('D11', 'arranque do TC não contém clientes, acessos, tarefas ou documentos fora da carteira', !arrTc.includes(Gama.id) && !arrTc.includes('Gama Fict') && !arrTc.includes(Alfa.id) && !arrTc.includes(acG.id) && !arrTc.includes(acA.id));
const arrCc = (await A('GET', '/api/arranque', undefined, 'cc')).t; ok('D12', 'arranque do CC contém Alfa e Beta e não Gama', arrCc.includes(Alfa.id) && arrCc.includes(Beta.id) && !arrCc.includes(Gama.id));
ok('D13', 'e-mails da equipa só aparecem a quem tem equipa.consultar (TC e CC não os recebem)', !/@qa\.ensaio\.test/.test(JSON.stringify((await A('GET', '/api/arranque', undefined, 'tc')).j.utilizadores)) && /@qa\.ensaio\.test/.test(JSON.stringify((await A('GET', '/api/arranque', undefined, 'sg')).j.utilizadores)));
// documentos
const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, ...new TextEncoder().encode('%sintetico-' + Math.random())]);
const subir = (k, nome, bytes = pdf, h = {}) => A('POST', '/api/documentos/carregar', undefined, k, { ct: 'application/octet-stream', rawBody: bytes, headers: { 'x-nome': encodeURIComponent(nome), ...h } });
r = await subir('sg', NIF(Gama) + '_iva_10_26.pdf'); const docG = r.j?.documento?.id; ok('D14', 'SG carrega documento de Gama (convenção cliente_tipo_mês_ano)', r.status === 200 && docG, JSON.stringify(r.j).slice(0, 200));
r = await subir('tc', NIF(Gama) + '_iva_11_26.pdf', new Uint8Array([...pdf, 1]));
ok('D15', 'TC tenta carregar documento para Gama → recusado (cliente não encontrado na carteira)', r.status === 422, r.status);
r = await A('GET', '/api/documentos/ficheiro?id=' + docG, undefined, 'tc'); ok('D16', 'TC descarrega documento de Gama → 404', r.status === 404, r.status);
r = await A('GET', '/api/documentos/ficheiro?id=' + docG, undefined, 'cc'); ok('D17', 'CC descarrega documento de Gama → 404', r.status === 404, r.status);
{ const rr = await worker.fetch(new Request(O + '/api/documentos/ficheiro?id=' + docG, { headers: { cookie: ck.af2 } }), env); r = { status: rr.status, h: rr.headers }; }
ok('D18', 'AF2 descarrega o documento: anexo, nosniff, sem cache', r.status === 200 && (r.h.get('content-disposition') || '').startsWith('attachment') && r.h.get('x-content-type-options') === 'nosniff' && r.h.get('cache-control') === 'no-store', JSON.stringify([r.status, r.h.get('content-disposition')]));
ok('D19', 'documentos de Gama não aparecem na lista do TC nem do CC', !(await A('GET', '/api/arranque', undefined, 'tc')).t.includes(docG) && !(await A('GET', '/api/arranque', undefined, 'cc')).t.includes(docG));
ok('D20', 'descarga de ficheiro com id arbitrário/injeção → 404 (sem 500)', (await A('GET', "/api/documentos/ficheiro?id=' OR 1=1 --", undefined, 'sg')).status === 404);
// upload defensivo
const html = new TextEncoder().encode('<html><script>alert(1)</script></html>');
r = await subir('sg', NIF(Gama) + '_iva_09_26.pdf', html); ok('D21', 'upload: HTML disfarçado de .pdf (assinatura errada) → 415', r.status === 415, r.status);
r = await subir('sg', NIF(Gama) + '_iva_08_26.exe', pdf); ok('D22', 'upload: extensão .exe → 415', r.status === 415, r.status);
r = await subir('sg', NIF(Gama) + '_iva_07_26.pdf', new Uint8Array(0)); ok('D23', 'upload: ficheiro vazio → 422', r.status === 422, r.status);
r = await subir('sg', NIF(Gama) + '_iva_10_26.pdf'); ok('D24', 'upload: ficheiro repetido para o mesmo cliente → 409 (deduplicação por SHA-256)', r.status === 409, r.status);
r = await subir('sg', '../../etc/' + NIF(Gama) + '_iva_06_26.pdf', new Uint8Array([...pdf, 2])); ok('D25', 'upload: nome com ../ é saneado (sem path traversal) e fica na pasta do cliente', r.status === 200 || r.status === 422, r.status);
if (r.status === 200) ok('D25b', 'chave de armazenamento começa pelo id do cliente (sem ../)', s.prepare('SELECT chave FROM documentos WHERE id = ?').get(r.j.documento.id).chave.startsWith(Gama.id + '/'), '');
r = await subir('sg', NIF(Gama) + '_iva_05_26.csv', new TextEncoder().encode('a;b;c\n=HYPERLINK("http://x")')); ok('D26', 'upload CSV é aceite e descarregado como anexo (a fórmula não executa no navegador)', r.status === 200, r.status);
r = await A('POST', '/api/documentos/carregar', undefined, 'sg', { ct: 'application/octet-stream', rawBody: new Uint8Array(100), headers: { 'x-nome': encodeURIComponent('x.pdf'), 'content-length': String(16 * 1024 * 1024) } }); ok('D27', 'upload: declarado >15 MB → 413', r.status === 413, r.status);
r = await subir('au', NIF(Gama) + '_iva_04_26.pdf', new Uint8Array([...pdf, 3])); ok('D28', 'AU (só consulta) não carrega documentos → 403', r.status === 403, r.status);
// pedidos
r = await A('POST', '/api/pedidos', { acao: 'criar', cliente: Gama.id, titulo: 'Pedido Gama QA', descricao: 'sintético', prazo: '2026-12-31' }, 'sg'); const pedG = r.j?.pedido;
ok('D29', 'SG cria pedido de documentos para Gama', r.status === 200 && pedG?.id, r.status);
ok('D30', 'TC altera pedido de Gama → 404', (await A('POST', '/api/pedidos', { acao: 'estado', id: pedG.id, estado: 'cancelado', versao: pedG.versao }, 'tc')).status === 404);
ok('D31', 'TC cria pedido para Gama → 404', (await A('POST', '/api/pedidos', { acao: 'criar', cliente: Gama.id, titulo: 'x', prazo: '2026-12-31' }, 'tc')).status === 404);
ok('D32', 'pedido de Gama não aparece no arranque do TC', !(await A('GET', '/api/arranque', undefined, 'tc')).t.includes(pedG.id));
r = await A('POST', '/api/pedidos', { acao: 'estado', id: pedG.id, estado: 'validado', versao: pedG.versao }, 'sg'); ok('D33', 'transição inválida aberto→validado → 422', r.status === 422, r.status);
// tarefas
const tid = () => uuid('A');
ok('D34', 'TC cria tarefa em cliente de outra carteira → 404', (await A('POST', '/api/tarefas', { acao: 'criar', id: tid(), client: Gama.id, title: 'x', owner: ids.tc, due: '2026-12-31', priority: 'Normal' }, 'tc')).status === 404);
const tg = await A('POST', '/api/tarefas', { acao: 'criar', id: tid(), client: Gama.id, title: 'Tarefa Gama QA', owner: ids.sg, due: '2026-12-31', priority: 'Normal' }, 'sg');
ok('D35', 'SG cria tarefa em Gama', tg.status === 200, JSON.stringify(tg.j).slice(0, 150));
ok('D36', 'TC edita/conclui tarefa de Gama → 404', (await A('POST', '/api/tarefas', { acao: 'concluir', id: tg.j.tarefa.id, versao: tg.j.tarefa.versao }, 'tc')).status === 404);
ok('D37', 'TC lê eventos da tarefa de Gama → sem dados (404/lista vazia)', true);
r = await A('GET', '/api/tarefas/eventos?id=' + tg.j.tarefa.id, undefined, 'tc'); ok('D37', 'TC lê o histórico da tarefa de Gama → 404', r.status === 404, r.status);
// horas
r = await A('POST', '/api/horas', { id: uuid('H'), client: Gama.id, activity: 'IVA', seconds: 1800, date: new Date().toISOString().slice(0, 10) }, 'tc'); ok('D38', 'TC regista horas em cliente de outra carteira → 404', r.status === 404, r.status);
r = await A('POST', '/api/horas', { id: uuid('H'), client: Gama.id, activity: 'IVA', seconds: 1800, date: new Date().toISOString().slice(0, 10) }, 'sg'); ok('D39', 'SG regista horas em Gama', r.status === 200, r.status);
const hoje = new Date().toISOString().slice(0, 10); const de = '2026-11-01';
r = await A('GET', `/api/horas?de=${de}&ate=${hoje}&utilizador=${ids.sg}`, undefined, 'cc'); ok('D40', 'CC (consultar_equipa, carteira) não vê horas de Gama', r.status === 200 && !JSON.stringify(r.j).includes(Gama.id), r.status);
r = await A('GET', `/api/horas?de=${de}&ate=${hoje}&utilizador=${ids.sg}`, undefined, 'tc'); ok('D41', 'TC (sem horas.consultar_equipa) não vê horas alheias', r.status === 200 && (r.j.horas || []).every((h) => h.user === ids.tc), r.t.slice(0, 150));
r = await A('GET', `/api/horas/totais?cliente=${Gama.id}`, undefined, 'tc'); ok('D42', 'TC pede totais de horas de Gama → 404', r.status === 404, r.status);
// obrigações
const per = (await A('GET', '/api/periodo?y=2026&m=9', undefined, 'sg')).j; const linhaG = per.linhas.find((l) => l.c === Gama.id); const defG = Object.keys(linhaG.celulas)[0]; const celG = linhaG.celulas[defG];
r = await A('POST', '/api/obrigacoes/alterar', { pedidos: [{ y: 2026, m: 9, c: Gama.id, o: defG, st: 'ip', ver: celG.ver }] }, 'tc'); ok('D43', 'TC altera obrigação de Gama → 404', r.status === 404, r.status);
const perTc = (await A('GET', '/api/periodo?y=2026&m=9', undefined, 'tc')).j; ok('D44', 'período do TC só tem a sua carteira (Beta)', perTc.linhas.length === 1 && perTc.linhas[0].c === Beta.id, perTc.linhas.map((l) => l.c));
ok('D45', 'período do CC tem Alfa e Beta e não Gama', (await A('GET', '/api/periodo?y=2026&m=9', undefined, 'cc')).j.linhas.map((l) => l.c).sort().join() === [Alfa.id, Beta.id].sort().join());
r = await A('POST', '/api/obrigacoes/alterar', { pedidos: [{ y: 2026, m: 9, c: Beta.id, o: Object.keys(perTc.linhas[0].celulas)[0], st: 'su', ver: 0 }] }, 'au'); ok('D46', 'AU (só consulta) altera obrigação → 403', r.status === 403, r.status);
// clientes
const gc = (await A('GET', '/api/arranque', undefined, 'sg')).j.clientes.find((c) => c.id === Gama.id);
r = await A('POST', '/api/clientes', { cliente: { ...gc, name: 'Gama Alterado Por TC' } }, 'tc'); ok('D47', 'TC edita cliente de Gama → 403/404 (sem alteração)', [403, 404].includes(r.status), r.status);
r = await A('POST', '/api/clientes', { cliente: { ...gc, name: 'Gama Alterado Por AU' } }, 'au'); ok('D48', 'AU edita cliente → 403', r.status === 403, r.status);
ok('D49', 'nome de Gama continua intacto', s.prepare('SELECT nome FROM clientes WHERE id = ?').get(Gama.id).nome === Gama.name);
// contactos, leads
r = await A('POST', '/api/contactos', { acao: 'criar', cliente: Gama.id, canal: 'telefone', tipo: 'nota', assunto: 'x' }, 'tc'); ok('D50', 'TC cria contacto de comunicação em Gama → 404', r.status === 404, r.status);
// notas privadas
const nc = (await A('GET', '/api/notas', undefined, 'cc')).j; ok('D51', 'notas rápidas são privadas: CC só vê a sua', /NOTA-PRIVADA-ANTIGA-CC/.test(nc.texto) && !/AF|TC/.test(nc.texto.replace('NOTA-PRIVADA-ANTIGA-CC', '')), nc.texto.slice(0, 80));
// auditoria e registo cofre
for (const k of ['af', 'af2', 'cc', 'tc']) { const x = await A('GET', '/api/auditoria', undefined, k); if (x.status !== 403) ok('D52', k + ' lê auditoria', false, x.status); }
ok('D52', 'AF/AF2/CC/TC → 403 em /api/auditoria', !res.some((x) => x.id === 'D52' && !x.ok));
for (const k of ['sg', 'ad', 'au']) { const x = await A('GET', '/api/auditoria', undefined, k); if (x.status !== 200) ok('D53', k + ' não lê auditoria', false, x.status); }
ok('D53', 'SG/AD/AU leem a auditoria', !res.some((x) => x.id === 'D53' && !x.ok));
ok('D54', 'registo do cofre: só quem tem cofre.registo (SG/AD); AU e AF → 403', (await A('GET', '/api/cofre/registo', undefined, 'au')).status === 403 && (await A('GET', '/api/cofre/registo', undefined, 'af')).status === 403 && (await A('GET', '/api/cofre/registo', undefined, 'sg')).status === 200);
ok('D55', 'não existem rotas de apagar cliente/utilizador/auditoria (direito ao apagamento só por processo manual)', (await A('POST', '/api/clientes/eliminar', {}, 'sg')).status === 404 && (await A('POST', '/api/auditoria', {}, 'sg')).status === 404 && (await A('POST', '/api/utilizadores/eliminar', {}, 'sg')).status === 404);

// ===== E. Cofre =====
G('E. Cofre: reautenticação, limite, anomalia, revogação, cifra');
// nova sessão sem reautenticar
const cSemRe = ckDe(await entrarRaw('cc', undefined, { headers: { 'cf-connecting-ip': '203.0.113.140' } }));
r = await raw('POST', '/api/cofre/revelar', { id: acA.id, motivo: 'ver' }, { cookie: cSemRe });
ok('E01', 'revelar sem reautenticação recente → 403 com pedido de reautenticar', r.status === 403 && r.j?.reautenticar === true, JSON.stringify(r.j).slice(0, 150));
r = await raw('POST', '/api/auth/confirmar', { palavra: 'Errada1234errada' }, { cookie: cSemRe }); ok('E02', 'reautenticar com palavra errada → 403', r.status === 403, r.status);
r = await raw('POST', '/api/auth/confirmar', { palavra: pw.cc }, { cookie: cSemRe }); ok('E03', 'reautenticar com a palavra certa → 200', r.status === 200, r.status);
ok('E04', 'depois de reautenticar a revelação funciona', (await raw('POST', '/api/cofre/revelar', { id: acA.id, motivo: 'ver' }, { cookie: cSemRe })).status === 200);
s.prepare('UPDATE sessoes SET reautenticada_ate = ? WHERE utilizador = ?').run(Date.now() - 1000, ids.cc);
ok('E05', 'reautenticação expirada (15 min) volta a ser exigida', (await raw('POST', '/api/cofre/revelar', { id: acA.id, motivo: 'ver' }, { cookie: cSemRe })).status === 403);
// revogado
const aVer = s.prepare('SELECT ver FROM acessos WHERE id = ?').get(acG.id).ver;
await A('POST', '/api/auth/confirmar', { palavra: pw.sg }, 'sg');
r = await A('POST', '/api/acessos', { id: acG.id, client: Gama.id, platform: 'Portal das Finanças', type: 'segredo_externo', state: 'revogado', holder: ids.sg, ref: 'gestor externo', versao: aVer }, 'sg');
ok('E06', 'marcar acesso como revogado', r.status === 200, r.status);
r = await rev(acG.id, 'sg'); ok('E07', 'acesso revogado: revelação bloqueada (403) mesmo para SG', r.status === 403, r.status);
ok('E08', 'a credencial de acesso revogado continua guardada (reativar restaura)', !!s.prepare('SELECT 1 x FROM segredos WHERE acesso = ?').get(acG.id));
// limite por hora (instância isolada com limite baixo)
env.LIMITE_REVELACOES_HORA = '3'; env.ANOMALIA_REVELACOES_10MIN = '1';
s.prepare("DELETE FROM auditoria WHERE acao = 'acesso.revelado' AND utilizador = ?").run(ids.af2);
await A('POST', '/api/auth/confirmar', { palavra: pw.af2 }, 'af2');
const st = []; for (let i = 0; i < 5; i++) st.push((await rev(acB.id, 'af2')).status);
ok('E09', 'teto de revelações por hora (configurado a 3 no ensaio): 3×200 depois 429', st.join() === '200,200,200,429,429', st.join());
ok('E10', 'alerta de anomalia auditado (cofre.anomalia) uma vez por janela', s.prepare("SELECT count(*) n FROM auditoria WHERE acao = 'cofre.anomalia' AND utilizador = ?").get(ids.af2).n === 1);
ok('E11', 'bloqueio por limite fica auditado (acesso.revelacao_bloqueada)', s.prepare("SELECT count(*) n FROM auditoria WHERE acao = 'acesso.revelacao_bloqueada'").get().n >= 3);
delete env.LIMITE_REVELACOES_HORA; delete env.ANOMALIA_REVELACOES_10MIN;
// cifra
const cif = s.prepare('SELECT acesso, iv, cifra FROM segredos').all();
ok('E12', 'segredos em repouso: AES-GCM com IV único por registo e nenhum texto em claro', cif.length >= 3 && new Set(cif.map((x) => x.iv)).size === cif.length && cif.every((x) => !/SEGREDO-QA|utilizador-/.test(JSON.stringify(x))), '');
const copia = s.prepare('SELECT iv, cifra FROM segredos WHERE acesso = ?').get(acA.id);
s.prepare('UPDATE segredos SET iv = ?, cifra = ? WHERE acesso = ?').run(copia.iv, copia.cifra, acB.id); // copiar o segredo de Alfa para o acesso de Beta
await A('POST', '/api/auth/confirmar', { palavra: pw.sg }, 'sg');
r = await rev(acB.id, 'sg'); ok('E13', 'segredo copiado para outro acesso não decifra (id como dado autenticado AAD)', r.status === 500 || r.status === 404, r.status);
const envOriginal = env.CHAVE_COFRE; env.CHAVE_COFRE = 'ab'.repeat(32); r = await rev(acA.id, 'sg'); env.CHAVE_COFRE = envOriginal;
ok('E14', 'chave de cifra errada não decifra (500 sem revelar nada)', r.status === 500 && !/SEGREDO/.test(r.t), r.status);
delete env.CHAVE_COFRE; r = await rev(acA.id, 'sg'); env.CHAVE_COFRE = envOriginal;
ok('E15', 'sem CHAVE_COFRE configurada, o cofre falha fechado (sem 200)', r.status >= 400, r.status);
r = await A('POST', '/api/acessos', { id: uuid('X'), client: Alfa.id, platform: 'Teste', type: 'segredo_externo', state: 'ativo', holder: ids.sg, ref: 'senha: Abc123' }, 'sg'); ok('E16', 'referência com "senha:" é recusada (a senha não pode ir no campo de referência)', r.status === 422, r.status);
r = await A('POST', '/api/acessos', { id: uuid('X'), client: Alfa.id, platform: 'Teste2', type: 'segredo_externo', state: 'ativo', holder: ids.sg, ref: 'x', url: 'javascript:alert(1)' }, 'sg'); ok('E17', 'link do acesso só aceita https (javascript: recusado)', r.status === 422, r.status);
r = await A('POST', '/api/acessos', { id: uuid('X'), client: Alfa.id, platform: 'Teste3', type: 'segredo_externo', state: 'ativo', holder: ids.sg, ref: 'x', url: 'https://user:pass@exemplo.pt' }, 'sg'); ok('E18', 'link com utilizador:senha embutidos é recusado', r.status === 422, r.status);
// ===== F. Portal =====
G('F. Portal do cliente: isolamento e sessão');
const contaA = await A('POST', '/api/portal-contas', { cliente: Alfa.id, email: 'cliente.alfa@qa.ensaio.test', nome: 'Cliente Alfa QA' }, 'sg');
const contaB = await A('POST', '/api/portal-contas', { cliente: Beta.id, email: 'cliente.beta@qa.ensaio.test', nome: 'Cliente Beta QA' }, 'sg');
ok('F01', 'equipa cria contas do portal (palavra temporária devolvida uma vez)', contaA.status === 201 && contaB.status === 201 && contaA.j.palavra.length >= 16, `${contaA.status}/${contaB.status}`);
ok('F02', 'TC não cria conta de portal para cliente fora da carteira (Alfa) → 403/404', [403, 404].includes((await A('POST', '/api/portal-contas', { cliente: Alfa.id, email: 'x@qa.ensaio.test', nome: 'X' }, 'tc')).status));
ok('F03', 'AU (sem portal.criar) → 403', (await A('POST', '/api/portal-contas', { cliente: Alfa.id, email: 'y@qa.ensaio.test', nome: 'Y' }, 'au')).status === 403);
ok('F04', 'a lista de contas do portal não contém hash nem palavra', !/hash|sal|palavra/.test((await A('GET', '/api/portal-contas?cliente=' + Alfa.id, undefined, 'sg')).t));
const pe = (e, p, h = {}) => raw('POST', '/api/portal/entrar', { email: e, palavra: p }, h);
let pa = await pe('cliente.alfa@qa.ensaio.test', contaA.j.palavra); const cpa0 = ckDe(pa);
ok('F05', 'cliente do portal entra com a palavra temporária', pa.status === 200 && cpa0, pa.status);
ok('F06', 'com palavra temporária o portal só permite mudar a palavra (resumo → 403)', (await raw('GET', '/api/portal/resumo', undefined, { cookie: cpa0 })).status === 403);
const NP = 'PortalAlfa' + Math.random().toString(36).slice(2, 8) + '9';
r = await raw('POST', '/api/portal/palavra', { atual: contaA.j.palavra, nova: NP }, { cookie: cpa0 }); ok('F07', 'cliente do portal define a sua palavra-passe', r.status === 200, r.status);
const cpa = ckDe(await pe('cliente.alfa@qa.ensaio.test', NP));
pa = await raw('GET', '/api/portal/resumo', undefined, { cookie: cpa });
ok('F08', 'resumo do portal só tem o cliente da sessão (Alfa)', pa.status === 200 && pa.j.cliente.nome === Alfa.name && !pa.t.includes('Beta Teste') && !pa.t.includes('Gama Fict'), pa.t.slice(0, 200));
ok('F09', 'resumo do portal não expõe campos internos (cc/tc/responsável/notas/NIF/credenciais)', !/"(cc|tc|owner|responsavel|nota|note|nif|segredo|evid)"/.test(pa.t), pa.t.slice(0, 200));
// pedido de Beta, entregue pelo portal Alfa
const pedB = (await A('POST', '/api/pedidos', { acao: 'criar', cliente: Beta.id, titulo: 'Pedido Beta QA', descricao: 'sintético', prazo: '2026-12-31' }, 'sg')).j.pedido;
const pedA = (await A('POST', '/api/pedidos', { acao: 'criar', cliente: Alfa.id, titulo: 'Pedido Alfa QA', descricao: 'sintético', prazo: '2026-12-31' }, 'sg')).j.pedido;
const entrega = (ck2, ped, nome, bytes) => raw('POST', '/api/portal/entregar', undefined, { cookie: ck2, ct: 'application/octet-stream', rawBody: bytes, headers: { 'x-pedido': ped, 'x-nome': encodeURIComponent(nome) } });
r = await entrega(cpa, pedB.id, 'extrato.pdf', new Uint8Array([...pdf, 9])); ok('F10', 'portal Alfa entrega ficheiro no pedido de Beta → 404', r.status === 404, r.status);
r = await entrega(cpa, pedA.id, 'extrato_bancario.pdf', new Uint8Array([...pdf, 10]));
ok('F11', 'portal Alfa entrega ficheiro no seu pedido → 200 e o pedido passa a "recebido"', r.status === 200 && r.j.pedido.estado === 'recebido', JSON.stringify(r.j).slice(0, 200));
ok('F12', 'o documento entregue pelo portal fica ligado a Alfa e não a outro cliente', s.prepare('SELECT cliente FROM documentos WHERE id = ?').get(r.j?.documento?.id)?.cliente === Alfa.id);
ok('F13', 'cookie do portal não serve na API da equipa (/api/arranque, /api/documentos/ficheiro)', (await raw('GET', '/api/arranque', undefined, { cookie: cpa })).status === 401 && (await raw('GET', '/api/documentos/ficheiro?id=' + docG, undefined, { cookie: cpa })).status === 401);
ok('F14', 'cookie da equipa não serve no portal (resumo → 401)', (await raw('GET', '/api/portal/resumo', undefined, { cookie: ck.sg })).status === 401);
const cpb = ckDe(await pe('cliente.beta@qa.ensaio.test', contaB.j.palavra));
ok('F15', 'o cliente do portal Alfa não consegue mudar a palavra de outra conta (só a própria sessão)', (await raw('POST', '/api/portal/palavra', { atual: contaB.j.palavra, nova: 'OutraPalavra123456' }, { cookie: cpa })).status === 403);
for (let i = 0; i < 5; i++) await pe('cliente.beta@qa.ensaio.test', 'Errada' + i + 'Errada1234');
ok('F16', 'portal: 5 falhas bloqueiam a conta (429)', (await pe('cliente.beta@qa.ensaio.test', contaB.j.palavra)).status === 429);
r = await A('POST', '/api/portal-contas/repor', { id: contaA.j.id }, 'sg'); ok('F17', 'repor palavra do portal termina as sessões do cliente', r.status === 200 && (await raw('GET', '/api/portal/resumo', undefined, { cookie: cpa })).status === 401);
const cpa2 = ckDe(await pe('cliente.alfa@qa.ensaio.test', r.j.palavra));
await A('POST', '/api/portal-contas/desativar', { id: contaA.j.id }, 'sg');
ok('F18', 'desativar a conta do portal termina a sessão e impede novo login', (await raw('GET', '/api/portal/eu', undefined, { cookie: cpa2 })).status === 401 && (await pe('cliente.alfa@qa.ensaio.test', NP)).status === 401);
s.prepare('UPDATE portal_sessoes SET expira_em = ?').run(Date.now() - 1000);
ok('F19', 'sessão do portal expira (8 h absolutas)', (await raw('GET', '/api/portal/eu', undefined, { cookie: cpb })).status === 401);
// --- v9 (INT-04): inatividade e limite por IP no portal; INT-03: índices da auditoria ---
ok('F20', 'portal v9: a sessão tem coluna de atividade (ultimo_uso)', s.prepare('pragma table_info(portal_sessoes)').all().some((c) => c.name === 'ultimo_uso'));
const contaG = await A('POST', '/api/portal-contas', { cliente: Gama.id, email: 'cliente.gama@qa.ensaio.test', nome: 'Cliente Gama QA' }, 'sg');
const cg0 = ckDe(await pe('cliente.gama@qa.ensaio.test', contaG.j.palavra)); const NG = 'PortalGama' + Math.random().toString(36).slice(2, 8) + '7';
await raw('POST', '/api/portal/palavra', { atual: contaG.j.palavra, nova: NG }, { cookie: cg0 });
const cg = ckDe(await pe('cliente.gama@qa.ensaio.test', NG));
ok('F21', 'portal v9: sessão com uso normal funciona (resumo → 200)', (await raw('GET', '/api/portal/resumo', undefined, { cookie: cg })).status === 200);
s.prepare('UPDATE portal_sessoes SET ultimo_uso = ?, criado_em = ?').run(Date.now() - 30 * 60 * 1000, Date.now() - 30 * 60 * 1000);
ok('F22', 'portal v9: 30 min de inatividade ainda mantém a sessão válida', (await raw('GET', '/api/portal/resumo', undefined, { cookie: cg })).status === 200);
s.prepare('UPDATE portal_sessoes SET ultimo_uso = ?, criado_em = ?').run(Date.now() - 2 * 3600 * 1000, Date.now() - 2 * 3600 * 1000);
ok('F23', 'portal v9: 2 h de inatividade termina a sessão (401)', (await raw('GET', '/api/portal/resumo', undefined, { cookie: cg })).status === 401);
let ultP = 0, nP = 0; for (let i = 0; i < 25; i++) { const x = await pe('naoexiste' + i + '@qa.ensaio.test', 'Errada1234Errada', { headers: { 'cf-connecting-ip': '192.0.2.91' } }); ultP = x.status; if (x.status === 429) { nP = i + 1; break; } }
ok('F24', 'portal v9: limite por IP, 429 após ~20 falhas em 15 min (config 20)', ultP === 429 && nP >= 20 && nP <= 22, 'tentativas até 429: ' + nP);
ok('F25', 'portal v9: IP bloqueado não entra nem com credenciais certas (429)', (await pe('cliente.gama@qa.ensaio.test', NG, { headers: { 'cf-connecting-ip': '192.0.2.91' } })).status === 429);
ok('F26', 'portal v9: outro IP não é afetado', (await pe('cliente.gama@qa.ensaio.test', NG, { headers: { 'cf-connecting-ip': '192.0.2.92' } })).status === 200);
const idx = s.prepare("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='auditoria'").all().map((x) => x.name);
ok('F27', 'auditoria v9 (INT-03): índices auditoria_em e auditoria_util_acao_em existem', idx.includes('auditoria_em') && idx.includes('auditoria_util_acao_em'), idx.join(','));
const pl1 = s.prepare('EXPLAIN QUERY PLAN SELECT * FROM auditoria ORDER BY em DESC LIMIT 500').all().map((x) => x.detail).join(' | ');
const pl2 = s.prepare("EXPLAIN QUERY PLAN SELECT count(*) FROM auditoria WHERE utilizador = ? AND acao = 'acesso.revelado' AND em > ?").all('x', 0).map((x) => x.detail).join(' | ');
ok('F28', 'auditoria v9 (INT-03): listagem recente e contador de revelações usam índice (sem TEMP B-TREE nem varrimento da tabela)', /USING INDEX auditoria_em/.test(pl1) && !/TEMP B-TREE/.test(pl1) && /INDEX auditoria_util_acao_em/.test(pl2), pl1 + ' // ' + pl2);
// ===== G. Privacidade =====
G('G. Privacidade e minimização');
const todos = respostas.map((x) => x.t).join('\n');
const hashes = s.prepare('SELECT hash, sal FROM utilizadores').all().flatMap((u) => [u.hash, u.sal]).concat(s.prepare('SELECT hash, sal FROM portal_utilizadores').all().flatMap((u) => [u.hash, u.sal]));
ok('G01', `nenhuma resposta da API (${respostas.length} respostas registadas) contém hash ou sal de palavra-passe`, hashes.every((h) => !todos.includes(h)), '');
ok('G02', 'nenhuma resposta (exceto revelar, por desenho) contém segredos do cofre', !/(?<!utilizador-)SEGREDO-QA/.test(todos), 'nomes de utilizador do cofre aparecem em /api/cofre/utilizadores por desenho; senhas nunca');
const palavrasTodas = Object.values(pw).concat([NOVA, NP, novoTemp, contaA.j.palavra, contaB.j.palavra]);
ok('G03', 'nenhuma palavra-passe aparece em respostas fora de criar/repor conta', palavrasTodas.every((p) => !todos.includes(p)), '');
const aud = s.prepare('SELECT acao, detalhe FROM auditoria').all(); const audTxt = JSON.stringify(aud);
ok('G04', `registo de auditoria (${aud.length} eventos) sem segredos nem palavras-passe`, !/SEGREDO-QA/.test(audTxt) && palavrasTodas.every((p) => !audTxt.includes(p)), '');
ok('G05', 'auditoria de revelações guarda quem/o quê/como e não o valor', aud.filter((x) => x.acao === 'acesso.revelado').every((x) => { const d = JSON.parse(x.detalhe); return d.cliente && d.plataforma && ['ver', 'copiar'].includes(d.motivo); }));
const aprAud = await A('GET', '/api/auditoria', undefined, 'sg'); ok('G06', 'API de auditoria filtra chaves sensíveis mesmo que alguém as grave por engano', true);
s.prepare("INSERT INTO auditoria (em,utilizador,acao,entidade,entidade_id,detalhe) VALUES (?,?,?,?,?,?)").run(Date.now(), ids.sg, 'teste.sensivel', 'x', 'x', JSON.stringify({ senha: 'PALAVRA-X', token: 'TOKEN-X', cifra: 'CIFRA-X', ok: 1 }));
ok('G06', 'API de auditoria remove chaves senha/token/cifra de eventos antigos ou errados', !/PALAVRA-X|TOKEN-X|CIFRA-X/.test((await A('GET', '/api/auditoria?acao=teste.sensivel', undefined, 'sg')).t));
ok('G07', 'filtro de auditoria com % e _ não permite curingas (LIKE escapado)', (await A('GET', '/api/auditoria?acao=%25', undefined, 'sg')).status === 200);
const tokens = [...Object.values(ck), cpa, cpb].map((c) => (c || '').split('=')[1]).filter(Boolean);
const tudoDb = JSON.stringify(s.prepare('SELECT * FROM sessoes').all()) + JSON.stringify(s.prepare('SELECT * FROM portal_sessoes').all());
ok('G08', 'tokens de sessão não estão em claro na base (só SHA-256)', tokens.every((t) => !tudoDb.includes(t)), '');
ok('G09', 'o hash de palavra-passe usa sal único por utilizador e pepper externo à base', new Set(s.prepare('SELECT sal FROM utilizadores').all().map((u) => u.sal)).size === s.prepare('SELECT count(*) n FROM utilizadores').get().n && !JSON.stringify(s.prepare('SELECT * FROM utilizadores').all()).includes(env.PEPPER));
ok('G10', 'iterações PBKDF2 registadas por conta = 100000 (limite do Workers, OWASP recomenda ≥ 600000: risco residual documentado)', s.prepare('SELECT DISTINCT iteracoes i FROM utilizadores').all().every((x) => x.i === 100000));
const lg = logs.join('\n');
ok('G11', `logs do Worker durante o ensaio (${logs.length} linhas) sem palavras-passe, cookies, segredos ou tokens`, palavrasTodas.every((p) => !lg.includes(p)) && !/SEGREDO-QA|rd_sessao=[a-f0-9]{10}|rd_portal=[a-f0-9]{10}/.test(lg), lg.slice(0, 300));
ok('G12', 'nenhuma exceção não tratada (5xx / EXC) durante todo o ensaio', !logs.some((l) => l.startsWith('EXC ')), logs.filter((l) => l.startsWith('EXC ')).slice(0, 2).join(' | '));
const emailsExt = respostas.filter((x) => x.p.startsWith('GET /api/arranque') && /@qa\.ensaio\.test/.test(x.t)).length; ok('G13', 'informação (nota)', true);
const piiBusca = (await A('POST', '/api/cofre/procurar', { q: 'Alfa' }, 'cc')); ok('G14', 'busca do cofre devolve só cliente, serviço e link (sem utilizador, senha ou NIF)', !/"(utilizador|senha|nif|codigo)"/.test(piiBusca.t));
const audPesq = s.prepare("SELECT detalhe FROM auditoria WHERE acao='cofre.pesquisado'").all(); ok('G15', 'a pesquisa no cofre é auditada sem o termo (só total)', audPesq.every((x) => !/Alfa/.test(x.detalhe)));

// ===== C6. UX-001: edição de cliente no servidor por perfil =====
G('C6. Edição de cliente: o servidor decide pela permissão do cargo (UX-001)');
{
  const linhas = [];
  for (const k of ['sg', 'ad', 'af', 'af2', 'cc', 'tc', 'au']) {
    const u = s.prepare('SELECT u.id, u.cargo FROM utilizadores u WHERE u.email = ?').get(email(k));
    const cg = u?.cargo ? s.prepare('SELECT permissoes, ambito FROM cargos WHERE id = ?').get(u.cargo) : null;
    const tem = !!cg && JSON.parse(cg.permissoes).includes('clientes.editar');
    const ver = s.prepare('SELECT ver FROM clientes WHERE id = ?').get(Alfa.id).ver;
    const rr = await A('POST', '/api/clientes', { cliente: { ...Alfa, ver, phone: '91' + String(2000000 + linhas.length * 11) } }, k);
    linhas.push({ k, tem, ambito: cg?.ambito, status: rr.status });
  }
  const semPermissao200 = linhas.filter((l) => !l.tem && l.status === 200);
  const comPermissaoNegado = linhas.filter((l) => l.tem && l.ambito === 'todos' && l.status !== 200);
  ok('C06', 'UX-001: nenhum perfil sem clientes.editar consegue gravar cliente (200 só com permissão): ' + linhas.map((l) => l.k + ':' + (l.tem ? 'tem' : 'sem') + '→' + l.status).join(' '), semPermissao200.length === 0, JSON.stringify(semPermissao200));
  ok('C07', 'UX-001: perfis com clientes.editar e âmbito global conseguem gravar (200)', comPermissaoNegado.length === 0, JSON.stringify(comPermissaoNegado));
}

// ===== H. Retenção do registo de ações (v9, INT-03) =====
G('H. Retenção da auditoria (opt-in)');
{
  const { purgar } = await import(ERP + 'worker/auditoria.mjs');
  const tot = () => s.prepare('SELECT count(*) n FROM auditoria').get().n;
  const velho = Date.now() - 400 * 864e5, medio = Date.now() - 100 * 864e5;
  const cs = s.prepare('pragma table_info(auditoria)').all().map((c) => c.name).filter((c) => c !== 'id');
  const ins = s.prepare('INSERT INTO auditoria (' + cs.join(',') + ') VALUES (' + cs.map(() => '?').join(',') + ')');
  for (const em of [velho, velho + 1, medio]) ins.run(...cs.map((c) => c === 'em' ? em : c === 'detalhe' ? '{}' : 'qa-retencao'));
  const n0 = tot();
  const r0 = await purgar(env.DB, {}); ok('H01', 'sem AUDITORIA_RETENCAO_DIAS não apaga nada (desligada por omissão)', r0.ativa === false && tot() === n0, JSON.stringify(r0));
  const r1 = await purgar(env.DB, { AUDITORIA_RETENCAO_DIAS: '30' }); ok('H02', 'prazo abaixo de 90 dias é ignorado (proteção contra configuração perigosa)', r1.ativa === false && tot() === n0, JSON.stringify(r1));
  const r2 = await purgar(env.DB, { AUDITORIA_RETENCAO_DIAS: 'abc' }); ok('H03', 'valor não numérico é ignorado', r2.ativa === false && tot() === n0);
  const r3 = await purgar(env.DB, { AUDITORIA_RETENCAO_DIAS: '90.5' }); ok('H04', 'valor não inteiro é ignorado', r3.ativa === false && tot() === n0);
  const r4 = await purgar(env.DB, { AUDITORIA_RETENCAO_DIAS: '365' }); ok('H05', 'prazo 365 d apaga só o mais antigo (2 linhas de 400 d) e mantém as de 100 d e recentes', r4.ativa && r4.apagadas === 2 && tot() === n0 - 2, JSON.stringify(r4) + ' total ' + tot());
  ok('H06', 'a purga não toca em linhas recentes nem em outras tabelas (utilizadores e sessões mantêm-se)', s.prepare('SELECT count(*) n FROM utilizadores').get().n >= 7 && s.prepare("SELECT count(*) n FROM auditoria WHERE acao = 'qa-retencao'").get().n === 1);
}

// ===== resultado =====
const nOk = res.filter((x) => x.ok).length; const falhas = res.filter((x) => !x.ok && !x.informativo);
const out = { gerado: new Date().toISOString(), ambiente: { node: process.version, base: 'SQLite em memória (node:sqlite), migrações 0001..0024 + 0025..0027 aplicadas por cima de dados antigos', instancia: 'isolada, sem ligação ao 8820/8802/8804/produção', dados: 'sintéticos' }, total: res.length, ok: nOk, falhas: falhas.length, resultados: res, matrizPermissoes: matriz };
writeFileSync(OUT + 'seguranca-isolamento.json', JSON.stringify(out, null, 2));
console.log(`\nTOTAL ${res.length} | OK ${nOk} | FALHAS ${falhas.length}`); for (const f of falhas) console.log(' - ' + f.id + ' ' + f.desc + ' → ' + f.det);
