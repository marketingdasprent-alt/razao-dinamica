// Acompanhamento da produção (27/12): documentos em atraso e da semana, entregas e atividade por colaborador. Só leitura, dados sintéticos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, ambienteConfirmado, pedido } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';
import { semanaDe } from '../worker/acompanhamento.mjs';

const req = (env, m, c, b, ck) => tratar(pedido(m, c, b, ck), env);
// O Worker responde ou lança Falha com estado: ambos contam como resposta HTTP.
const estado = async (p) => { try { return (await p).status; } catch (e) { return e.status; } };
const iso = (d) => d.toISOString().slice(0, 10);
const somar = (n) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return iso(d); };

async function cenario() {
  const a = await ambienteConfirmado(); const c = await a.mk(); const db = a.env.DB; const agora = Date.now();
  await db.prepare("INSERT INTO pedidos (id,cliente,titulo,descricao,prazo,estado,criado_por,ver,criado_em,atualizado_em) VALUES ('p1',?,?,'',?,'aberto',?,1,?,?)").bind(c.id, 'Extratos bancários', somar(-5), a.ids.sg, agora, agora).run();
  await db.prepare("INSERT INTO pedidos (id,cliente,titulo,descricao,prazo,estado,criado_por,ver,criado_em,atualizado_em) VALUES ('p2',?,?,'',?,'validado',?,1,?,?)").bind(c.id, 'Já validado', somar(-9), a.ids.sg, agora, agora).run();
  await db.prepare("INSERT INTO tarefas (id,cliente,obrigacao,titulo,responsavel,prazo,prioridade,estado,autor,ver,criado_em,atualizado_em) VALUES ('t1',?,NULL,'Rever IVA',?,?,'Normal','A fazer',?,1,?,?)").bind(c.id, a.ids.cc1, somar(-3), a.ids.sg, agora, agora).run();
  await db.prepare("INSERT INTO tarefas (id,cliente,obrigacao,titulo,responsavel,prazo,prioridade,estado,autor,ver,criado_em,atualizado_em) VALUES ('t2',?,NULL,'Enviar SAF-T',?,?,'Normal','Concluída',?,1,?,?)").bind(c.id, a.ids.cc1, somar(2), a.ids.sg, agora, agora).run();
  await db.prepare("INSERT INTO tarefas_eventos (tarefa,ver,em,utilizador,tipo,antes,depois) VALUES ('t2',1,?,?,'estado',?,?)").bind(agora, a.ids.cc1, '{"estado":"A fazer"}', '{"estado":"Concluída"}').run();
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

// Conclusão real pelo histórico: nada de "atualizado_em", que muda em qualquer edição.
const DIA_MS = 86400000;
async function tarefaComHistorico(a, id, titulo, estadoAtual, eventos, atualizadoEm) {
  const db = a.env.DB;
  await db.prepare("INSERT INTO tarefas (id,cliente,obrigacao,titulo,responsavel,prazo,prioridade,estado,autor,ver,criado_em,atualizado_em) VALUES (?,?,NULL,?,?,?,'Normal',?,?,1,?,?)")
    .bind(id, a.cliente.id, titulo, a.ids.cc1, somar(10), estadoAtual, a.ids.sg, atualizadoEm, atualizadoEm).run();
  for (const [em, quem, de, para] of eventos) await db.prepare("INSERT INTO tarefas_eventos (tarefa,ver,em,utilizador,tipo,antes,depois) VALUES (?,1,?,?,'estado',?,?)").bind(id, em, quem, JSON.stringify({ estado: de }), JSON.stringify({ estado: para })).run();
}
const naSemana = async (a, dia, ck = a.ck.dono) => (await (await req(a.env, 'GET', '/api/acompanhamento?semana=' + dia, null, ck)).json());

test('editar uma tarefa já encerrada, noutra semana, não muda a semana da entrega', async () => {
  const a = await cenario(); const agora = Date.now();
  const fecho = agora - 15 * DIA_MS;
  await tarefaComHistorico(a, 'tx', 'Fechada há duas semanas', 'Concluída', [[fecho, a.ids.cc1, 'A fazer', 'Concluída']], fecho);
  // edição de hoje, pela API real: atualiza atualizado_em mas não é uma conclusão
  const ver = (await a.env.DB.prepare("SELECT ver FROM tarefas WHERE id='tx'").first()).ver;
  const ed = await req(a.env, 'POST', '/api/tarefas', { acao: 'editar', id: 'tx', versao: ver, title: 'Fechada há duas semanas (corrigida)' }, a.ck.sg);
  assert.equal(ed.status, 200);
  assert.ok((await a.env.DB.prepare("SELECT atualizado_em FROM tarefas WHERE id='tx'").first()).atualizado_em > fecho + 10 * DIA_MS);
  const dFecho = new Date(fecho).toISOString().slice(0, 10);
  const antiga = await naSemana(a, dFecho), atual = await naSemana(a, somar(0));
  assert.ok(antiga.tarefasConcluidas.some((t) => t.id === 'tx'), 'continua na semana em que foi concluída');
  assert.ok(!atual.tarefasConcluidas.some((t) => t.id === 'tx'), 'não passa para a semana da edição');
});

test('reabrir e voltar a concluir conta na data da nova conclusão; reaberta não conta; sem histórico não se inventa data', async () => {
  const a = await cenario(); const agora = Date.now();
  const c1 = agora - 22 * DIA_MS, r1 = agora - 20 * DIA_MS;
  await tarefaComHistorico(a, 'tz', 'Fechada, reaberta e refechada', 'Concluída', [[c1, a.ids.cc1, 'A fazer', 'Concluída'], [r1, a.ids.sg, 'Concluída', 'A fazer'], [agora - 1000, a.ids.sg, 'A fazer', 'Concluída']], agora);
  await tarefaComHistorico(a, 'ty', 'Fechada e reaberta', 'A fazer', [[c1, a.ids.cc1, 'A fazer', 'Concluída'], [r1, a.ids.cc1, 'Concluída', 'A fazer']], r1);
  await tarefaComHistorico(a, 'tw', 'Concluída sem histórico', 'Concluída', [], agora);
  const velha = await naSemana(a, new Date(c1).toISOString().slice(0, 10)), hoje = await naSemana(a, somar(0));
  assert.ok(!velha.tarefasConcluidas.some((t) => t.id === 'tz' || t.id === 'ty'), 'a conclusão antiga deixou de valer');
  const z = hoje.tarefasConcluidas.find((t) => t.id === 'tz');
  assert.ok(z, 'a nova conclusão conta nesta semana'); assert.equal(z.por, 'Pessoa sg');
  assert.ok(!hoje.tarefasConcluidas.some((t) => t.id === 'ty'));
  assert.ok(!hoje.tarefasConcluidas.some((t) => t.id === 'tw'));
  assert.equal(hoje.tarefasSemDataConclusao, 1);
  assert.equal(hoje.totais.tarefasConcluidasSemana, hoje.tarefasConcluidas.length);
});

test('a conclusão é atribuída a quem fechou a tarefa e a lista de obrigações em atraso bate com o total', async () => {
  const a = await cenario();
  const d = await naSemana(a, somar(0));
  const t2 = d.tarefasConcluidas.find((t) => t.id === 't2');
  assert.equal(t2.por, 'Pessoa cc1'); assert.equal(t2.responsavel, 'Pessoa cc1');
  assert.equal(d.obrigacoesAtraso.filter((o) => !o.porValidar).length, d.totais.obrigacoesAtrasadas);
  assert.equal(d.obrigacoesAtraso.length, d.totais.obrigacoesAtrasadas + d.totais.obrigacoesPorValidar);
  for (const e of [...d.entregas, ...d.obrigacoesAtraso]) assert.ok(e.obrigacao);
});

test('cargos legados aparecem como «perfil anterior», sem renomear nem migrar o cargo guardado', async () => {
  const a = await cenario(); const db = a.env.DB;
  await db.prepare("INSERT OR IGNORE INTO cargos (id,nome,sistema,legado,ambito,permissoes,ver,criado_em,atualizado_em) VALUES ('legado-cc','Contabilista (antigo)',0,'CC','carteira','[]',1,1,1)").run();
  await db.prepare('UPDATE utilizadores SET cargo = ? WHERE id = ?').bind('legado-cc', a.ids.cc1).run();
  await db.prepare("UPDATE utilizadores SET cargo = 'administrativo' WHERE id = ?").bind(a.ids.tc1).run();
  const d = await naSemana(a, somar(0));
  const cc = d.colaboradores.find((c) => c.id === a.ids.cc1);
  assert.equal(cc.perfilAnterior, true); assert.equal(cc.cargo, 'Contabilista');
  assert.notEqual(d.colaboradores.find((c) => c.id === a.ids.tc1)?.perfilAnterior, true, 'cargos atuais não são marcados');
  const guardado = await db.prepare("SELECT nome FROM cargos WHERE id = 'legado-cc'").first();
  assert.equal(guardado.nome, 'Contabilista (antigo)');
  assert.equal((await db.prepare('SELECT cargo FROM utilizadores WHERE id = ?').bind(a.ids.cc1).first()).cargo, 'legado-cc');
});

test('colaboradores com perfil anterior e sem atividade continuam visíveis na tabela', async () => {
  const a = await cenario(); const db = a.env.DB;
  await db.prepare("INSERT OR IGNORE INTO cargos (id,nome,sistema,legado,ambito,permissoes,ver,criado_em,atualizado_em) VALUES ('legado-au','Auditor (antigo)',0,'AU','todos','[]',1,1,1)").run();
  await db.prepare('UPDATE utilizadores SET cargo = ? WHERE id = ?').bind('legado-au', a.ids.au).run();
  const d = await naSemana(a, somar(0));
  const au = d.colaboradores.find((c) => c.id === a.ids.au);
  assert.ok(au, 'o perfil anterior sem atividade aparece'); assert.equal(au.perfilAnterior, true); assert.equal(au.cargo, 'Auditor');
});

test('atrasos: só regras validadas contam como confirmados; as por validar aparecem à parte', async () => {
  const { OBRIGACOES, versaoRegra } = await import('../worker/obrigacoes.mjs');
  const a = await cenario(); const db = a.env.DB; const c = await db.prepare('SELECT id FROM clientes LIMIT 1').first();
  const ob = (def) => db.prepare("INSERT INTO obrigacoes (id,cliente,def,ano,mes,estado,prazo,interno,responsavel) VALUES (?,?,?,2020,1,'ex','2020-02-10','2020-02-07',?)").bind('t-' + def, c.id, def, a.ids.cc1).run();
  await ob('dmr'); await ob('efat');
  const reg = OBRIGACOES.find((o) => o.id === 'dmr');
  await db.prepare('INSERT INTO obrigacoes_regras_validacao (regra,versao,validado_por,validado_em) VALUES (?,?,?,1)').bind('dmr', versaoRegra(reg), a.ids.sg).run();
  const d = await naSemana(a, somar(0));
  const meus = d.obrigacoesAtraso.filter((o) => o.id.startsWith('t-'));
  assert.deepEqual(meus.map((o) => [o.obrigacao, o.porValidar]).sort(), [['dmr', false], ['efat', true]]);
  assert.equal(d.obrigacoesAtraso.length, d.totais.obrigacoesAtrasadas + d.totais.obrigacoesPorValidar);
  assert.equal(d.totais.obrigacoesAtrasadas, d.obrigacoesAtraso.filter((o) => !o.porValidar).length);
  assert.ok(d.totais.obrigacoesPorValidar >= 1);
});
