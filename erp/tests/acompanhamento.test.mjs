// Acompanhamento da produção (27/12): documentos em atraso e da semana, entregas e atividade por colaborador. Só leitura, dados sintéticos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, pedido } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';
import { semanaDe } from '../worker/acompanhamento.mjs';

const req = (env, m, c, b, ck) => tratar(pedido(m, c, b, ck), env);
// O Worker responde ou lança Falha com estado: ambos contam como resposta HTTP.
const estado = async (p) => { try { return (await p).status; } catch (e) { return e.status; } };
const iso = (d) => d.toISOString().slice(0, 10);
const somar = (n) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return iso(d); };

async function cenario() {
  const a = await ambiente(); const c = await a.mk(); const db = a.env.DB; const agora = Date.now();
  await db.prepare("INSERT INTO pedidos (id,cliente,titulo,descricao,prazo,estado,criado_por,ver,criado_em,atualizado_em) VALUES ('p1',?,?,'',?,'aberto',?,1,?,?)").bind(c.id, 'Extratos bancários', somar(-5), a.ids.sg, agora, agora).run();
  await db.prepare("INSERT INTO pedidos (id,cliente,titulo,descricao,prazo,estado,criado_por,ver,criado_em,atualizado_em) VALUES ('p2',?,?,'',?,'validado',?,1,?,?)").bind(c.id, 'Já validado', somar(-9), a.ids.sg, agora, agora).run();
  await db.prepare("INSERT INTO tarefas (id,cliente,obrigacao,titulo,responsavel,prazo,prioridade,estado,autor,ver,criado_em,atualizado_em) VALUES ('t1',?,NULL,'Rever IVA',?,?,'Normal','A fazer',?,1,?,?)").bind(c.id, a.ids.cc1, somar(-3), a.ids.sg, agora, agora).run();
  await db.prepare("INSERT INTO tarefas (id,cliente,obrigacao,titulo,responsavel,prazo,prioridade,estado,autor,ver,criado_em,atualizado_em) VALUES ('t2',?,NULL,'Enviar SAF-T',?,?,'Normal','Concluída',?,1,?,?)").bind(c.id, a.ids.cc1, somar(2), a.ids.sg, agora, agora).run();
  await db.prepare("INSERT INTO horas (id,utilizador,cliente,atividade,dia,segundos,faturavel,nota,origem,criado_em) VALUES ('H-1',?,?,'IVA',?,5400,1,'','manual',?)").bind(a.ids.cc1, c.id, iso(new Date()), agora).run();
  const r = await req(a.env, 'POST', '/api/utilizadores', { email: 'direcao@ensaio.test', nome: 'Direção Sintética', cargo: 'proprietario', palavra: 'Palavra-Segura-123' }, a.ck.sg);
  const { id } = await r.json();
  await db.prepare('UPDATE utilizadores SET deve_mudar_pw = 0 WHERE id = ?').bind(id).run();
  a.ck.dono = (await req(a.env, 'POST', '/api/auth/entrar', { email: 'direcao@ensaio.test', palavra: 'Palavra-Segura-123' }, null)).headers.get('set-cookie').split(';')[0];
  return { ...a, cliente: c };
}

test('semanaDe: segunda a domingo', () => {
  assert.deepEqual(semanaDe('2026-12-27'), { de: '2026-12-21', ate: '2026-12-27' });
  assert.deepEqual(semanaDe('2026-12-21'), { de: '2026-12-21', ate: '2026-12-27' });
  assert.deepEqual(semanaDe('2027-01-01'), { de: '2026-12-28', ate: '2027-01-03' });
});

test('o Proprietário vê documentos em atraso, tarefas, horas e atividade por colaborador', async () => {
  const a = await cenario();
  const r = await req(a.env, 'GET', '/api/acompanhamento', null, a.ck.dono);
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.equal(d.totais.documentosEmAtraso, 1);
  assert.equal(d.docsAtraso[0].titulo, 'Extratos bancários');
  assert.equal(d.docsAtraso[0].diasAtraso, 5);
  assert.ok(!d.docsAtraso.some((x) => x.titulo === 'Já validado'));
  assert.equal(d.totais.tarefasAtrasadas, 1);
  assert.equal(d.tarefasAtraso[0].responsavel, 'Pessoa cc1');
  const cc = d.colaboradores.find((c) => c.id === a.ids.cc1);
  assert.equal(cc.tarefasAbertas, 1); assert.equal(cc.tarefasAtrasadas, 1); assert.equal(cc.tarefasConcluidasSemana, 1); assert.equal(cc.horasSemana, 1.5);
  assert.ok(Array.isArray(d.recente));
  assert.ok(!JSON.stringify(d).match(/palavra|hash|senha/i));
});

test('quem não tem a permissão recebe 403 e o endpoint não altera dados', async () => {
  const a = await cenario();
  assert.equal(await estado(req(a.env, 'GET', '/api/acompanhamento', null, a.ck.tc1)), 403);
  assert.equal(await estado(req(a.env, 'GET', '/api/acompanhamento', null, a.ck.sg)), 200); // administrador tem todas as permissões
  assert.ok(await estado(req(a.env, 'POST', '/api/acompanhamento', {}, a.ck.dono)) >= 400);
  assert.equal(await estado(req(a.env, 'GET', '/api/acompanhamento?semana=lixo', null, a.ck.dono)), 400);
});

test('o Proprietário entra no acompanhamento e continua sem escrita', async () => {
  const a = await cenario();
  const eu = await (await req(a.env, 'GET', '/api/auth/eu', null, a.ck.dono)).json();
  assert.ok((eu.permissoes || eu.utilizador?.permissoes).includes('acompanhamento.consultar'));
  assert.equal(await estado(req(a.env, 'POST', '/api/clientes', { cliente: {} }, a.ck.dono)), 403);
});
