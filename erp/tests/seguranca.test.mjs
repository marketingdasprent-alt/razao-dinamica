// C1 (RD-MVP-01): Access, reautenticação, contas, perfis, limites de entrada, módulos ocultos e logs. Só dados sintéticos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, pedido, falha, confirmar, d1, origem } from './_helpers.mjs';
import worker, { tratar, limparLog } from '../worker/index.mjs';
import { limparCacheAccess } from '../worker/access.mjs';
import { criarUtilizador, MAX_FALHAS_IP } from '../worker/auth.mjs';
import { PERFIS, capacidades, ADMINISTRA, REVELA } from '../worker/perfis.mjs';

await import('../backoffice/perfis.js');
const UI = globalThis.RDUI;
const post = (env, ck, c, b, h = {}) => tratar(new Request(origem + c, { method: 'POST', headers: { origin: origem, 'content-type': 'application/json', ...(ck ? { cookie: ck } : {}), ...h }, body: JSON.stringify(b) }), env);
const get = (env, ck, c) => tratar(pedido('GET', c, null, ck), env);
const PW = 'Palavra-Segura-123';
// Resposta completa (cabeçalhos e corpo de erro) pelo fetch do Worker.
const completo = (env, req) => worker.fetch(req, { ASSETS: { fetch: async () => new Response('estatico') }, ...env });

async function comCofre() {
  const a = await ambiente(); const c = await a.mk();
  const acesso = (await (await post(a.env, a.ck.sg, '/api/acessos', { id: 'X-' + crypto.randomUUID(), client: c.id, platform: 'Portal das Finanças', type: 'segredo_externo', holder: a.ids.af, valid: null, state: 'ativo', ref: '' })).json()).acesso;
  await post(a.env, a.ck.sg, '/api/cofre/guardar', { id: acesso.id, utilizador: 'u-sintetico', senha: 'Sintetica#Senha-1' });
  return { ...a, acesso };
}

/* ---------- B02: JWT do Cloudflare Access ---------- */
const b64u = (u8) => Buffer.from(u8).toString('base64url');
const EQ = 'equipa-teste.cloudflareaccess.com'; const AUD = 'aud-sintetico-123';
async function chavesAccess() {
  const par = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = { ...(await crypto.subtle.exportKey('jwk', par.publicKey)), kid: 'k1', alg: 'RS256' };
  return { par, jwk };
}
async function assinar(par, payload, cab = { alg: 'RS256', kid: 'k1', typ: 'JWT' }) {
  const corpo = b64u(Buffer.from(JSON.stringify(cab))) + '.' + b64u(Buffer.from(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', par.privateKey, new TextEncoder().encode(corpo));
  return corpo + '.' + b64u(new Uint8Array(sig));
}

test('B02: com ACCESS_AUD e ACCESS_EQUIPA, só passa JWT válido; isentos e sem variáveis passam', async () => {
  const { par, jwk } = await chavesAccess(); const outro = await chavesAccess();
  const fetchOriginal = globalThis.fetch; let chamadas = 0;
  globalThis.fetch = async (u) => { chamadas++; assert.equal(String(u), `https://${EQ}/cdn-cgi/access/certs`); return new Response(JSON.stringify({ keys: [jwk] })); };
  limparCacheAccess();
  try {
    const DB = d1(); const env = { DB, PEPPER: 'p', ACCESS_AUD: AUD, ACCESS_EQUIPA: EQ };
    const agora = Math.floor(Date.now() / 1000);
    const bom = { aud: [AUD], iss: `https://${EQ}`, exp: agora + 300, nbf: agora - 5, email: 'pessoa@exemplo.test' };
    const r = async (jwt, caminho = '/api/auth/eu', metodo = 'GET') => completo(env, new Request(origem + caminho, { method: metodo, headers: { ...(jwt ? { 'cf-access-jwt-assertion': jwt } : {}), origin: origem, 'content-type': 'application/json' }, body: metodo === 'POST' ? '{}' : undefined }));
    // Sem JWT: 403 sem detalhe na API da equipa. As páginas estáticas passam (B7): o portal precisa delas.
    const sem = await r(null); assert.equal(sem.status, 403); assert.deepEqual(await sem.json(), { erro: 'Acesso negado.' });
    assert.equal((await r(null, '/')).status, 200);
    assert.equal((await r(null, '/api/clientes', 'POST')).status, 403);
    // Válido: passa ao Worker (401 por falta de sessão, não 403).
    assert.equal((await r(await assinar(par, bom))).status, 401);
    assert.equal((await r(await assinar(par, { ...bom, aud: AUD }))).status, 401); // aud como texto
    assert.equal((await r(await assinar(par, bom), '/')).status, 200);
    for (const mau of [{ ...bom, aud: ['outro'] }, { ...bom, exp: agora - 1 }, { ...bom, nbf: agora + 120 }, { ...bom, iss: 'https://outra.cloudflareaccess.com' }, { ...bom, exp: undefined }]) assert.equal((await r(await assinar(par, mau))).status, 403);
    assert.equal((await r(await assinar(outro.par, bom))).status, 403); // assinatura de outra chave
    assert.equal((await r(await assinar(par, bom, { alg: 'none', kid: 'k1' }))).status, 403);
    assert.equal((await r((await assinar(par, bom)).slice(0, -4) + 'AAAA')).status, 403);
    assert.equal((await r('lixo.lixo.lixo')).status, 403);
    assert.equal((await r(await assinar(par, bom, { alg: 'RS256', kid: 'desconhecido' }))).status, 403);
    assert.equal(chamadas, 1, 'chaves em cache; kid desconhecido só recarrega passados 30 s');
    // Isentos: formulário do site e portal do cliente.
    assert.notEqual((await r(null, '/api/publico/lead', 'POST')).status, 403);
    assert.notEqual((await r(null, '/api/portal/estado')).status, 403);
    // Falha de rede nas chaves: recusa.
    limparCacheAccess(); globalThis.fetch = async () => { throw new Error('rede'); };
    assert.equal((await r(await assinar(par, bom))).status, 403);
    // Sem variáveis (local, testes): não exige.
    assert.equal((await completo({ DB, PEPPER: 'p' }, new Request(origem + '/api/auth/eu'))).status, 401);
  } finally { globalThis.fetch = fetchOriginal; limparCacheAccess(); }
});

/* ---------- B03: reautenticação e anomalia ---------- */
test('B03: revelar e listar utilizadores do cofre exigem reautenticação de 15 min', async () => {
  const { env, ck, acesso } = await comCofre();
  const req = () => new Request(origem + '/api/cofre/revelar', { method: 'POST', headers: { origin: origem, 'content-type': 'application/json', cookie: ck.af }, body: JSON.stringify({ id: acesso.id }) });
  const r = await completo(env, req());
  assert.equal(r.status, 403); assert.equal((await r.json()).reautenticar, true);
  assert.equal(await falha(get(env, ck.af, '/api/cofre/utilizadores')), 403);
  assert.equal(await falha(confirmar(env, ck.af, 'errada-123456')), 403);
  assert.equal((await confirmar(env, ck.af)).status, 200);
  assert.equal((await completo(env, req())).status, 200);
  assert.equal((await get(env, ck.af, '/api/cofre/utilizadores')).status, 200);
  // Expira: a confirmação vale só até reautenticada_ate.
  await env.DB.prepare('UPDATE sessoes SET reautenticada_ate = ?').bind(Date.now() - 1).run();
  assert.equal((await completo(env, req())).status, 403);
  const acoes = (await env.DB.prepare("SELECT acao FROM auditoria WHERE acao LIKE 'reautenticacao.%'").all()).results.map((x) => x.acao);
  assert.deepEqual(acoes, ['reautenticacao.falhou', 'reautenticacao.ok']);
});

test('B03: falhas na confirmação contam para o bloqueio da conta', async () => {
  const { env, ck } = await ambiente();
  for (let i = 0; i < 5; i++) assert.equal(await falha(confirmar(env, ck.af, 'errada-' + i + 'abcdef')), 403);
  assert.equal(await falha(confirmar(env, ck.af)), 429); // bloqueada, mesmo com a palavra certa
  assert.equal(await falha(tratar(pedido('POST', '/api/auth/entrar', { email: 'af@t.pt', palavra: PW }), env)), 401); // A4: igual a conta inexistente
  assert.ok(await env.DB.prepare("SELECT 1 FROM auditoria WHERE acao = 'login.bloqueado'").first());
});

test('B03: mais de N revelações em 10 min auditam cofre.anomalia uma vez e aparecem no registo', async () => {
  const { env, ck, acesso } = await comCofre(); env.ANOMALIA_REVELACOES_10MIN = '3';
  await confirmar(env, ck.af);
  for (let i = 0; i < 6; i++) assert.equal((await post(env, ck.af, '/api/cofre/revelar', { id: acesso.id })).status, 200);
  const { results } = await env.DB.prepare("SELECT detalhe FROM auditoria WHERE acao = 'cofre.anomalia'").all();
  assert.equal(results.length, 1); assert.equal(JSON.parse(results[0].detalhe).revelacoes10min, 4);
  const reg = (await (await get(env, ck.sg, '/api/cofre/registo')).json()).eventos;
  assert.ok(reg.some((e) => e.acao === 'cofre.anomalia' && e.revelacoes10min === 4));
  const aud = (await (await get(env, ck.ad, '/api/auditoria?acao=cofre')).json()).eventos;
  assert.ok(aud.some((e) => e.acao === 'cofre.anomalia'));
});

/* ---------- B04: contas da equipa ---------- */
test('B04: desativar, reativar, repor e terminar sessões; só Administrador, nunca desativar-se', async () => {
  const { env, ck, ids } = await ambiente();
  for (const k of ['af', 'cc1', 'tc1', 'au']) for (const r of ['desativar', 'reativar', 'repor', 'sessoes/terminar']) assert.equal(await falha(post(env, ck[k], '/api/utilizadores/' + r, { id: ids.tc2 })), 403, k + ' ' + r);
  assert.equal(await falha(post(env, ck.sg, '/api/utilizadores/desativar', { id: ids.sg })), 422);
  assert.equal(await falha(post(env, ck.sg, '/api/utilizadores/desativar', { id: 'u_inexistente' })), 404);
  // Desativar termina a sessão e impede a entrada.
  assert.equal((await post(env, ck.sg, '/api/utilizadores/desativar', { id: ids.af })).status, 200);
  assert.equal(await falha(get(env, ck.af, '/api/auth/eu')), 401);
  assert.equal(await falha(tratar(pedido('POST', '/api/auth/entrar', { email: 'af@t.pt', palavra: PW }), env)), 401);
  assert.equal((await post(env, ck.ad, '/api/utilizadores/reativar', { id: ids.af })).status, 200); // AD também administra
  const voltou = await tratar(pedido('POST', '/api/auth/entrar', { email: 'af@t.pt', palavra: PW }), env);
  assert.equal(voltou.status, 200); const ckAf = voltou.headers.get('set-cookie').split(';')[0];
  // Repor: palavra forte devolvida uma vez, a antiga deixa de servir, obriga a mudar.
  await confirmar(env, ck.sg);
  const rep = await post(env, ck.sg, '/api/utilizadores/repor', { id: ids.cc1 });
  assert.match(rep.headers.get('cache-control'), /no-store/);
  const { palavra } = await rep.json();
  assert.equal(palavra.length, 20); assert.match(palavra, /\d/); assert.match(palavra, /[a-z]/i);
  assert.equal(await falha(get(env, ck.cc1, '/api/auth/eu')), 401);
  assert.equal(await falha(tratar(pedido('POST', '/api/auth/entrar', { email: 'cc1@t.pt', palavra: PW }), env)), 401);
  const novo = await (await tratar(pedido('POST', '/api/auth/entrar', { email: 'cc1@t.pt', palavra }), env)).json();
  assert.equal(novo.utilizador.deveMudarPw, true);
  // Terminar sessões de outro e as próprias (mantém a atual).
  assert.equal((await (await post(env, ck.sg, '/api/utilizadores/sessoes/terminar', { id: ids.tc1 })).json()).total, 1);
  assert.equal(await falha(get(env, ck.tc1, '/api/auth/eu')), 401);
  await post(env, ck.sg, '/api/utilizadores/sessoes/terminar', { id: ids.sg });
  assert.equal((await get(env, ck.sg, '/api/auth/eu')).status, 200);
  // Criar sem palavra: temporária gerada; a lista do Administrador traz sessões e estado.
  const criado = await (await post(env, ck.sg, '/api/utilizadores', { email: 'novo@t.pt', nome: 'Pessoa Nova', cargo: 'administrativo' })).json();
  assert.equal(criado.palavra.length, 20);
  const lista = (await (await get(env, ck.sg, '/api/utilizadores')).json()).utilizadores;
  assert.ok('sessoes' in lista[0] && 'bloqueado' in lista[0]);
  assert.equal(await falha(get(env, ckAf, '/api/utilizadores')), 403); // o Administrativo não vê a equipa
  // Auditoria sem palavras-passe.
  const aud = JSON.stringify((await env.DB.prepare("SELECT acao, detalhe FROM auditoria WHERE acao LIKE 'utilizador.%'").all()).results);
  for (const a of ['utilizador.desativado', 'utilizador.reativado', 'utilizador.palavra_reposta', 'utilizador.sessoes_terminadas', 'utilizador.criado']) assert.ok(aud.includes(a), a);
  assert.ok(!aud.includes(palavra) && !aud.includes(criado.palavra));
});

/* ---------- B05: matriz única de perfis ---------- */
test('B05: cofre, auditoria e utilizadores seguem worker/perfis.mjs para cada perfil', async () => {
  const { env, ck, acesso } = await comCofre();
  const chave = { SG: 'sg', CC: 'cc1', TC: 'tc1', AF: 'af', AD: 'ad', AU: 'au' };
  for (const perfil of PERFIS) {
    const k = chave[perfil]; const cap = capacidades(perfil);
    await confirmar(env, ck[k]);
    const ok = async (p) => { try { return (await p).status < 400; } catch { return false; } };
    assert.equal(await ok(post(env, ck[k], '/api/cofre/revelar', { id: acesso.id })), REVELA.includes(perfil), perfil + ' revelar');
    assert.equal(await ok(get(env, ck[k], '/api/cofre/utilizadores')), cap.revelar, perfil + ' utilizadores do cofre');
    assert.equal(await ok(get(env, ck[k], '/api/cofre/registo')), ADMINISTRA.includes(perfil), perfil + ' registo do cofre');
    assert.equal(await ok(get(env, ck[k], '/api/auditoria')), cap.administrar || perfil === 'AU', perfil + ' auditoria'); // AU: decisão de 15/12 (0018)
    assert.equal(await ok(get(env, ck[k], '/api/utilizadores')), cap.verEquipa, perfil + ' ver equipa');
    assert.equal(await ok(post(env, ck[k], '/api/utilizadores/reativar', { id: 'u_inexistente' })), false, perfil);
    assert.equal(await falha(post(env, ck[k], '/api/utilizadores/reativar', { id: 'u_inexistente' })), cap.administrar ? 404 : 403, perfil + ' gerir contas');
    const eu = (await (await get(env, ck[k], '/api/auth/eu')).json()).utilizador;
    assert.deepEqual(eu.capacidades, cap);
  }
});

test('B05: menu do front segue o perfil do servidor (SG administrador; CC, TC e AU sem cofre)', () => {
  assert.equal(UI.papelDe('SG'), 'AD'); assert.equal(UI.papelDe('AD'), 'AD');
  for (const p of ['AF', 'CC', 'TC', 'AU']) assert.equal(UI.papelDe(p), 'AF');
  const slugs = (perfil) => UI.navegacao(UI.papelDe(perfil), true, perfil).flatMap((g) => g.items.map((i) => i.slug));
  for (const p of ['SG', 'AD', 'AF']) assert.ok(slugs(p).includes('s07-cofre-acessos'), p);
  for (const p of ['CC', 'TC', 'AU']) { assert.ok(!slugs(p).includes('s07-cofre-acessos'), p); assert.ok(!UI.permitido('s07-cofre-acessos', UI.papelDe(p), p), p); assert.ok(slugs(p).includes('s04-clientes'), p); }
  for (const p of ['SG', 'AD']) assert.ok(slugs(p).includes('s25-auditoria') && slugs(p).includes('s23-permissoes'), p);
  for (const p of ['AF', 'CC', 'TC', 'AU']) assert.ok(!slugs(p).includes('s25-auditoria'), p);
  // Coerência com o servidor: quem vê o cofre no menu é quem o servidor deixa revelar.
  for (const p of PERFIS) assert.equal(UI.permitido('s07-cofre-acessos', UI.papelDe(p), p), capacidades(p).revelar, p);
});

/* ---------- B06: limite por IP e inatividade ---------- */
test('B06: 20 falhas por IP em 15 min dão 429, sem afetar outros IPs nem o bloqueio por conta', async () => {
  const DB = d1(); const env = { DB, PEPPER: 'p' };
  for (let i = 0; i < 25; i++) await criarUtilizador(DB, 'p', { email: `p${i}@t.pt`, nome: 'Pessoa ' + i, perfil: 'AF', palavra: PW, deveMudar: false });
  const entrar = (email, palavra, ip) => tratar(new Request(origem + '/api/auth/entrar', { method: 'POST', headers: { origin: origem, 'content-type': 'application/json', ...(ip ? { 'cf-connecting-ip': ip } : {}) }, body: JSON.stringify({ email, palavra }) }), env);
  // Uma falha por conta (não chega ao bloqueio por conta), 20 contas diferentes.
  for (let i = 0; i < MAX_FALHAS_IP; i++) assert.equal(await falha(entrar(`p${i}@t.pt`, 'errada-123456', '198.51.100.7')), 401);
  assert.equal(await falha(entrar('p24@t.pt', PW, '198.51.100.7')), 429); // mesmo com a palavra certa
  assert.equal((await entrar('p24@t.pt', PW, '198.51.100.8')).status, 200);
  const ips = JSON.stringify((await DB.prepare('SELECT ip_hash FROM login_falhas_ip').all()).results);
  assert.ok(!ips.includes('198.51.100.7'));
  assert.ok(await DB.prepare("SELECT 1 FROM auditoria WHERE acao = 'login.limite_ip'").first());
  // Falhas antigas saem da janela.
  await DB.prepare('UPDATE login_falhas_ip SET em = ?').bind(Date.now() - 16 * 60 * 1000).run();
  assert.equal((await entrar('p23@t.pt', PW, '198.51.100.7')).status, 200);
  // A4.1: 5 falhas da mesma conta a partir da mesma ligação bloqueiam essa ligação (401, como conta inexistente), não a conta toda.
  for (let i = 0; i < 5; i++) await falha(entrar('p22@t.pt', 'errada-123456', '203.0.113.1'));
  assert.equal(await falha(entrar('p22@t.pt', PW, '203.0.113.1')), 401);
  assert.equal((await entrar('p22@t.pt', PW, '203.0.113.2')).status, 200); // outra ligação entra
  // 20 falhas da conta, de ligações diferentes: bloqueia a conta toda (401) até o Administrador desbloquear.
  for (let i = 0; i < 20; i++) await falha(entrar('p21@t.pt', 'errada-123456', '203.0.113.' + (10 + i)));
  assert.equal(await falha(entrar('p21@t.pt', PW, '203.0.113.99')), 401);
});

test('A4.1: o Administrador vê a conta bloqueada e desbloqueia; os outros cargos não', async () => {
  const { env, ck, ids } = await ambiente();
  const entrar = (email, palavra, ip) => tratar(new Request(origem + '/api/auth/entrar', { method: 'POST', headers: { origin: origem, 'content-type': 'application/json', 'cf-connecting-ip': ip }, body: JSON.stringify({ email, palavra }) }), env);
  for (let i = 0; i < 5; i++) await falha(entrar('af@t.pt', 'errada-123456', '203.0.113.7'));
  assert.equal(await falha(entrar('af@t.pt', PW, '203.0.113.7')), 401);
  const lista = async () => (await (await tratar(pedido('GET', '/api/utilizadores', null, ck.sg), env)).json()).utilizadores.find((u) => u.id === ids.af);
  assert.equal((await lista()).bloqueado, 1);
  assert.equal(await falha(tratar(pedido('POST', '/api/utilizadores/desbloquear', { id: ids.af }, ck.tc1), env)), 403);
  assert.equal((await tratar(pedido('POST', '/api/utilizadores/desbloquear', { id: ids.af }, ck.sg), env)).status, 200);
  assert.equal((await lista()).bloqueado, 0);
  assert.equal((await entrar('af@t.pt', PW, '203.0.113.7')).status, 200);
  assert.ok(await env.DB.prepare("SELECT 1 FROM auditoria WHERE acao = 'utilizador.desbloqueado'").first());
});

test('B06: sessão termina com 30 min de inatividade; ultimo_uso grava no máximo uma vez por minuto', async () => {
  const { env, ck } = await ambiente();
  const uso = async () => (await env.DB.prepare("SELECT s.ultimo_uso FROM sessoes s JOIN utilizadores u ON u.id = s.utilizador WHERE u.email = 'af@t.pt'").first()).ultimo_uso;
  const antes = await uso(); assert.ok(antes > 0);
  await get(env, ck.af, '/api/auth/eu'); assert.equal(await uso(), antes); // menos de 1 min: não grava
  await env.DB.prepare("UPDATE sessoes SET ultimo_uso = ? WHERE utilizador = (SELECT id FROM utilizadores WHERE email = 'af@t.pt')").bind(Date.now() - 2 * 60 * 1000).run();
  await get(env, ck.af, '/api/auth/eu'); assert.ok(await uso() > Date.now() - 5000);
  await env.DB.prepare("UPDATE sessoes SET ultimo_uso = ? WHERE utilizador = (SELECT id FROM utilizadores WHERE email = 'af@t.pt')").bind(Date.now() - 31 * 60 * 1000).run();
  assert.equal(await falha(get(env, ck.af, '/api/auth/eu')), 401);
  // Limite absoluto de 8 h mantém-se mesmo com uso recente.
  await env.DB.prepare("UPDATE sessoes SET expira_em = ? WHERE utilizador = (SELECT id FROM utilizadores WHERE email = 'sg@t.pt')").bind(Date.now() - 1).run();
  assert.equal(await falha(get(env, ck.sg, '/api/auth/eu')), 401);
});

/* ---------- D03: módulos ocultos ---------- */
test('D03: leads e rotas fora do âmbito respondem 404; formulário do site mantém-se', async () => {
  const { env, ck } = await ambiente();
  assert.equal(await falha(post(env, ck.sg, '/api/leads', { acao: 'criar', lead: { nome: 'X' } })), 422);
  assert.ok(('leads' in (await (await get(env, ck.sg, '/api/arranque')).json())));
  for (const c of ['/api/honorarios', '/api/contratos', '/api/rentabilidade', '/api/equipamento']) {
    assert.equal(await falha(get(env, ck.sg, c)), 404, c); assert.equal(await falha(post(env, ck.sg, c, {})), 404, c);
  }
  const site = await tratar(new Request(origem + '/api/publico/lead', { method: 'POST', headers: { origin: 'https://www.razaodinamica.pt', 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9' }, body: JSON.stringify({ nome: 'Rita', apelido: 'Ensaio', email: 'rita@exemplo.test', telefone: '912345678', ddi: '+351', servico: 'Contabilidade', consentimento: true }) }), env);
  assert.notEqual(site.status, 404);
});

/* ---------- Logs sem segredos ---------- */
test('logs: erros internos não levam palavras-passe, cifras nem tokens; resposta genérica', async () => {
  const segredos = ['Sintetica#Senha-1', 'ab'.repeat(32), 'cifraBase64SinteticaAAAAAAAAAAAAAAAA=='];
  const DB = { prepare: () => { throw new Error(`falha: palavra=${segredos[0]} token ${segredos[1]} cifra: "${segredos[2]}"`); } };
  const linhas = []; const original = console.error; console.error = (...a) => linhas.push(a.join(' '));
  try {
    const r = await completo({ DB, PEPPER: 'p' }, new Request(origem + '/api/auth/eu', { headers: { cookie: 'rd_sessao=' + 'cd'.repeat(32) } }));
    assert.equal(r.status, 500); assert.deepEqual(await r.json(), { erro: 'Não foi possível concluir o pedido.' });
  } finally { console.error = original; }
  assert.equal(linhas.length, 1);
  for (const s of segredos) assert.ok(!linhas[0].includes(s), 'vazou ' + s.slice(0, 6));
  assert.equal(limparLog('senha: abc palavra="x y" ok'), 'senha: [omitido] palavra=[omitido] ok');
});
