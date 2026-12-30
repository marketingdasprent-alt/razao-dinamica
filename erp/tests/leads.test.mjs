import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, ambienteLeads, pedido, falha } from './_helpers.mjs';
import { tratar, MODULOS_OCULTOS } from '../worker/index.mjs';
// D03 esconde leads da API; o código continua testado com o módulo reativado só neste processo.
MODULOS_OCULTOS.delete('leads');
import { LIMITE_IP } from '../worker/leads.mjs';
import { paraSql } from '../scripts/importar-leads.mjs';

const post = (env, ck, b) => tratar(pedido('POST', '/api/leads', b, ck), env);
const arranque = async (env, ck) => (await (await tratar(pedido('GET', '/api/arranque', null, ck), env)).json()).leads;
// Dados fictícios.
const contacto = { nome: 'Rita', apelido: 'Ensaio', email: 'rita@exemplo.test', empresa: 'Exemplo Beta, Lda', ddi: '+351', telefone: '912 345 678', servico: 'Contabilidade', mensagem: 'Pedido de proposta.', consentimento: true, origem: 'home', device_type: 'mobile' };
const site = (env, b, extra = {}) => tratar(new Request('http://x.test/api/publico/lead', { method: 'POST', headers: { origin: 'https://www.razaodinamica.pt', 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9', ...extra }, body: typeof b === 'string' ? b : JSON.stringify(b) }), env);

test('leads: criar, avançar no pipeline com versão e anotar', async () => {
  const { env, ck, ids } = await ambienteLeads();
  await env.DB.prepare('INSERT INTO crm_permissoes VALUES (?,1)').bind(ids.af).run();
  const { lead } = await (await post(env, ck.af, { acao: 'criar', lead: { ...contacto, consentimento: false } })).json();
  assert.equal(lead.estado, 'Novo'); assert.equal(lead.versao, 1); assert.equal(lead.origem, 'manual');
  assert.equal(await falha(post(env, ck.af, { acao: 'estado', id: lead.id, versao: 9, estado: 'Contactado' })), 409);
  assert.equal(await falha(post(env, ck.af, { acao: 'estado', id: lead.id, versao: 1, estado: 'Inventado' })), 422);
  const r = await (await post(env, ck.af, { acao: 'estado', id: lead.id, versao: 1, estado: 'Contactado' })).json();
  assert.equal(r.lead.estado, 'Contactado'); assert.equal(r.lead.versao, 2);
  const n = await (await post(env, ck.sg, { acao: 'nota', id: lead.id, corpo: 'Ligou de volta.' })).json();
  assert.equal(n.lead.notas.length, 1); assert.equal(n.lead.notas[0].autor, 'Pessoa sg');
  assert.equal(await falha(post(env, ck.sg, { acao: 'nota', id: lead.id, corpo: ' ' })), 422);
  const l = await arranque(env, ck.af);
  assert.equal(l.length, 1); assert.equal(l[0].notas.length, 1);
});

test('leads: permissões por perfil', async () => {
  const { env, ck, ids } = await ambienteLeads();
  for(const id of [ids.af,ids.cc1]) await env.DB.prepare('INSERT INTO crm_permissoes VALUES (?,1)').bind(id).run();
  assert.equal(await falha(post(env, ck.tc1, { acao: 'criar', lead: contacto })), 403);
  assert.equal(await falha(post(env, ck.au, { acao: 'criar', lead: contacto })), 403);
  await post(env, ck.cc1, { acao: 'criar', lead: contacto });
  assert.equal((await arranque(env, ck.au)).length, 0); // auditor consulta
  assert.equal((await arranque(env, ck.tc1)).length, 0); // técnico não vê leads
  assert.equal(await falha(post(env, ck.af, { acao: 'criar', lead: { ...contacto, email: 'x' } })), 422);
  assert.equal(await falha(post(env, ck.af, { acao: 'estado', id: 'l_nao', versao: 1, estado: 'Novo' })), 404);
});

test('leads: converter cria o cliente na mesma base e liga-o ao lead', async () => {
  const { env, ids, ck } = await ambienteLeads();
  await env.DB.prepare('INSERT INTO crm_permissoes VALUES (?,1)').bind(ids.af).run();
  const { lead } = await (await post(env, ck.af, { acao: 'criar', lead: contacto })).json();
  const cliente = { id: 'c_alheio', name: 'Exemplo Beta, Lda', nif: '501442600', type: 'Coletiva', status: 'Em onboarding', regime: 'mensal', firstMonth: '2024-01', cc: ids.cc1, tc: ids.tc1, email: contacto.email, tags: ['Contabilidade'] };
  assert.equal(await falha(post(env, ck.af, { acao: 'converter', id: lead.id, versao: 1, cliente: { ...cliente, nif: '123' } })), 422);
  assert.equal(await falha(post(env, ck.au, { acao: 'converter', id: lead.id, versao: 1, cliente })), 403);
  const r = await (await post(env, ck.af, { acao: 'converter', id: lead.id, versao: 1, cliente })).json();
  assert.notEqual(r.cliente.id, 'c_alheio'); // nunca edita um cliente existente
  assert.equal(r.lead.estado, 'Ganho'); assert.equal(r.lead.cliente, r.cliente.id);
  const a = await (await tratar(pedido('GET', '/api/arranque', null, ck.af), env)).json();
  assert.ok(a.clientes.some((c) => c.id === r.cliente.id && c.status === 'Em onboarding'));
  // Segunda conversão e mudança de estado ficam bloqueadas.
  assert.equal(await falha(post(env, ck.af, { acao: 'converter', id: lead.id, versao: 2, cliente: { ...cliente, nif: '980000003' } })), 409);
  assert.equal(await falha(post(env, ck.af, { acao: 'estado', id: lead.id, versao: 2, estado: 'Perdido' })), 409);
  const ev = (await env.DB.prepare("SELECT acao FROM auditoria WHERE entidade = 'lead' ORDER BY id").all()).results.map((x) => x.acao);
  assert.deepEqual(ev, ['lead.criado', 'lead.convertido']);
});

test('endpoint público: cria sem sessão, sem devolver dados, com consentimento obrigatório', async () => {
  const { env, ck } = await ambienteLeads();
  const r = await site(env, contacto);
  assert.equal(r.status, 201); assert.deepEqual(await r.json(), { ok: true });
  assert.equal(r.headers.get('access-control-allow-origin'), 'https://www.razaodinamica.pt');
  const [l] = await arranque(env, ck.af);
  assert.equal(l.origem, 'home'); assert.equal(l.dispositivo, 'mobile'); assert.equal(l.consentimento, true);
  const ip = (await env.DB.prepare('SELECT ip_hash FROM leads').first()).ip_hash;
  assert.ok(ip && !ip.includes('203.0.113')); // só o hash
  assert.equal((await site(env, { ...contacto, email: 'b@exemplo.test', consentimento: false })).status, 422);
  assert.equal((await site(env, { ...contacto, email: 'b@exemplo.test', nome: 'x'.repeat(81) })).status, 422);
  assert.equal((await site(env, 'não é json')).status, 400);
  assert.equal((await site(env, { ...contacto, mensagem: 'x'.repeat(9000) })).status, 413);
  assert.equal(await falha(site(env, contacto, { origin: 'https://malicioso.test' })), 403);
  // Sem leitura: GET e outros métodos não devolvem leads.
  const g = await tratar(new Request('http://x.test/api/publico/lead', { headers: { origin: 'https://www.razaodinamica.pt' } }), env);
  assert.equal(g.status, 405);
  const o = await tratar(new Request('http://x.test/api/publico/lead', { method: 'OPTIONS', headers: { origin: 'https://razaodinamica.pt' } }), env);
  assert.equal(o.status, 204); assert.equal(o.headers.get('access-control-allow-methods'), 'POST');
});

test('endpoint público: honeypot, reenvio e limite por IP', async () => {
  const { env } = await ambienteLeads();
  const conta = async () => (await env.DB.prepare('SELECT count(*) n FROM leads').first()).n;
  assert.equal((await site(env, { ...contacto, website: 'http://spam.test' })).status, 201);
  assert.equal(await conta(), 0); // honeypot: mesma resposta, nada gravado
  await site(env, contacto); await site(env, contacto);
  assert.equal(await conta(), 1); // reenvio do mesmo email não duplica
  for (let i = 1; i < LIMITE_IP; i++) assert.equal((await site(env, { ...contacto, email: `p${i}@exemplo.test` })).status, 201);
  assert.equal((await site(env, { ...contacto, email: 'excesso@exemplo.test' })).status, 429);
  assert.equal((await site(env, { ...contacto, email: 'outro@exemplo.test' }, { 'cf-connecting-ip': '198.51.100.7' })).status, 201);
});

test('importar-leads: gera SQL idempotente a partir do export do Supabase', async () => {
  const { env, ck } = await ambienteLeads();
  const leads = [
    { id: '7f9c2a10-0000-4000-8000-000000000001', nome: 'Ana', apelido: "D'Ensaio", email: 'ana@exemplo.test', empresa: null, ddi: '+351', telefone: '912000111', servico: 'IRS', mensagem: 'Olá', consentimento: true, origem: 'home', estado: 'Proposta enviada', device_type: 'desktop', criado_em: '2026-11-02T10:00:00Z' },
    { id: '7f9c2a10-0000-4000-8000-000000000002', nome: '', email: 'sem-nome@exemplo.test', estado: 'Novo', criado_em: '2026-11-03T10:00:00Z' },
  ];
  const notas = [{ id: '8a000000-0000-4000-8000-000000000001', lead_id: leads[0].id, corpo: 'Nota antiga', criado_em: '2026-11-04T09:00:00Z' }];
  const { sql, erros } = paraSql(leads, notas);
  assert.equal(erros.length, 1); assert.match(erros[0], /sem-nome|nome/i);
  for (let i = 0; i < 2; i++) for (const s of sql.split(';\n').filter((x) => x.trim())) await env.DB.prepare(s).run();
  const l = await arranque(env, ck.sg);
  assert.equal(l.length, 1); assert.equal(l[0].apelido, "D'Ensaio"); assert.equal(l[0].estado, 'Proposta enviada');
  assert.equal(l[0].criadoEm, Date.parse('2026-11-02T10:00:00Z')); assert.equal(l[0].notas[0].autor, 'CRM anterior');
});
