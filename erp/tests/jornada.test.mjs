// B43: jornada principal de homologação ao nível da API, com dados sintéticos e D1 simulada.
// Integração dos percursos obrigatórios com armazenamento em memória e dois clientes sintéticos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, pedido, falha, origem } from './_helpers.mjs';
import { tratar } from '../worker/rotas.mjs';

const PW = 'Palavra-Segura-123';
const Y = 2026, M = 10; // período de referência fixo (novembro de 2026)
const prazoTarefa = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);

test('jornada de homologação: login, painel, obrigação, ficha, tarefa, cofre e conclusão', async (t) => {
  const { env, ids, ck, mk } = await ambiente(tratar);
  const ficheiros = new Map();
  env.DOCS = { put: async (k, v) => ficheiros.set(k, v), get: async (k) => ficheiros.has(k) ? { body: ficheiros.get(k) } : null, delete: async (k) => ficheiros.delete(k) };
  const outro = await mk({ name: 'Outro Cliente Sintético, Lda', nif: '503504564', cc: ids.cc2, tc: ids.tc2 });
  const get = async (c, k) => (await tratar(pedido('GET', c, null, ck[k]), env)).json();
  const post = async (c, b, k) => (await tratar(pedido('POST', c, b, ck[k]), env)).json();
  const cliente = await mk({ name: 'Cliente Sintético Jornada, Lda' });
  const s = { ver: 0 }; // estado partilhado entre passos
  const mudar = async (st, k, extra = {}) => {
    const { eventos } = await post('/api/obrigacoes/alterar', { pedidos: [{ y: Y, m: M, c: cliente.id, o: 'efat', st, ver: s.ver, ...extra }] }, k);
    s.ver = eventos[0].ver; return eventos[0];
  };
  const celula = async (k) => (await get(`/api/periodo?y=${Y}&m=${M}`, k)).linhas.find((l) => l.c === cliente.id).celulas.efat;

  await t.test('1. login do Administrativo cria sessão', async () => {
    const r = await tratar(pedido('POST', '/api/auth/entrar', { email: 'af@t.pt', palavra: PW }), env);
    assert.equal(r.status, 200);
    assert.match(r.headers.get('set-cookie'), /HttpOnly/i);
    const { utilizador } = await get('/api/auth/eu', 'af');
    assert.equal(utilizador.perfil, 'AF');
  });

  await t.test('2. painel: arranque e período devolvem dados reais da carteira', async () => {
    const a = await get('/api/arranque', 'af');
    assert.ok(a.clientes.some((c) => c.id === cliente.id));
    assert.ok(Array.isArray(a.tarefas) && Array.isArray(a.acessos) && Array.isArray(a.documentos));
    const p = await get(`/api/periodo?y=${Y}&m=${M}`, 'af');
    assert.ok(p.linhas.some((l) => l.c === cliente.id));
  });

  await t.test('3. obrigação gerada pelo enquadramento, pendente', async () => {
    const c = await celula('af');
    assert.equal(c.st, 'pe');
    assert.match(c.due, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(c.internal < c.due, 'prazo interno antes do legal');
  });

  await t.test('4. ficha do cliente: dados no arranque, fora da carteira alheia', async () => {
    const a = await get('/api/arranque', 'af');
    const c = a.clientes.find((x) => x.id === cliente.id);
    assert.equal(c.name, 'Cliente Sintético Jornada, Lda');
    assert.equal(c.cc, ids.cc1);
    // A carteira do técnico de outro cliente não vê esta ficha.
    assert.ok(!(await get('/api/arranque', 'tc2')).clientes.some((x) => x.id === cliente.id));
  });

  await t.test('5. tarefa criada para o cliente aparece no arranque', async () => {
    const { tarefa } = await post('/api/tarefas', { acao: 'criar', id: 'A-' + crypto.randomUUID(), client: cliente.id, title: 'Preparar e-fatura de novembro', owner: ids.tc1, due: prazoTarefa, priority: 'Alta' }, 'af');
    assert.equal(tarefa.col, 'A fazer');
    s.tarefa = tarefa;
    assert.ok((await get('/api/arranque', 'tc1')).tarefas.some((x) => x.id === tarefa.id));
  });

  await t.test('6. cronómetro da tarefa persiste no servidor', async () => {
    const { cronometro } = await post('/api/cronometro', { acao: 'iniciar', task: s.tarefa.id, activity: 'IVA' }, 'tc1');
    assert.equal(cronometro.task, s.tarefa.id); assert.equal(cronometro.client, cliente.id);
    assert.equal((await get('/api/cronometro', 'tc1')).cronometro.registo, cronometro.registo);
    s.inicio = Date.now();
  });

  await t.test('7. documentação em falta: impedimento com dono, sem mudar a etapa', async () => {
    const r = await post('/api/obrigacoes/impedimento', { acao: 'abrir', pedidos: [{ y: Y, m: M, c: cliente.id, o: 'efat', ver: s.ver }], tipo: 'documentos', motivo: 'Faltam faturas' }, 'af');
    assert.ok(r.ok); const c = await celula('af'); s.ver = c.ver; s.imp = c.imp[0].id;
    assert.equal(c.st, 'pe'); assert.equal(c.imp[0].tipo, 'documentos'); assert.equal(c.imp[0].resolve, ids.tc1);
  });

  await t.test('8. pedido de documentos fica ligado à obrigação em espera', async () => {
    const ob = await env.DB.prepare('SELECT id FROM obrigacoes WHERE cliente = ? AND ano = ? AND mes = ? AND def = ?').bind(cliente.id, Y, M, 'efat').first();
    assert.ok(ob);
    s.pedido = (await post('/api/pedidos', { acao: 'criar', cliente: cliente.id, obrigacao: ob.id, titulo: 'Documentos para e-fatura', prazo: prazoTarefa }, 'cc1')).pedido;
    assert.equal(s.pedido.estado, 'aberto'); assert.equal(s.pedido.obrigacao, ob.id);
    // O pedido abre sozinho o seu impedimento "Documentos", ao lado do registado à mão no passo 7.
    assert.deepEqual((await celula('cc1')).imp.map((i) => i.motivo), ['Faltam faturas', 'Documentos para e-fatura']);
    assert.ok((await get('/api/arranque', 'cc1')).pedidos.some(p => p.id === s.pedido.id && p.obrigacao === ob.id));
    s.pedidoOutro = (await post('/api/pedidos', { acao: 'criar', cliente: outro.id, titulo: 'Faturas de outra empresa', prazo: prazoTarefa }, 'cc2')).pedido;
  });

  await t.test('9. comunicação associada ao pedido aparece na ficha', async () => {
    const { contacto } = await post('/api/contactos', { acao: 'criar', cliente: cliente.id, canal: 'telefone', tipo: 'contacto', assunto: 'Solicitar documentos', nota: 'Contacto sintético', pedido: s.pedido.id }, 'cc1');
    assert.equal(contacto.pedido, s.pedido.id);
    assert.ok((await get('/api/arranque', 'cc1')).contactos.some(c => c.id === contacto.id && c.cliente === cliente.id));
    assert.ok(!(await get('/api/arranque', 'cc2')).contactos.some(c => c.id === contacto.id));
  });

  await t.test('10. cliente entra no portal com sessão própria', async () => {
    const { palavra } = await post('/api/portal-contas', { cliente: cliente.id, email: 'cliente-jornada@exemplo.test', nome: 'Cliente de Ensaio' }, 'cc1');
    const entrada = await tratar(pedido('POST', '/api/portal/entrar', { email: 'cliente-jornada@exemplo.test', palavra }), env);
    assert.equal(entrada.status, 200); assert.match(entrada.headers.get('set-cookie'), /^rd_portal=/);
    s.portal = entrada.headers.get('set-cookie').split(';')[0];
    assert.equal(await falha(tratar(pedido('GET', '/api/arranque', null, s.portal), env)), 401);
    assert.equal(await falha(tratar(pedido('GET', '/api/portal/resumo', null, ck.cc1), env)), 401);
    assert.equal((await tratar(pedido('POST', '/api/portal/palavra', { atual: palavra, nova: 'Nova-Palavra-Sintetica-42' }, s.portal), env)).status, 200);
  });

  await t.test('11. portal mostra apenas pedidos do próprio cliente', async () => {
    const resumo = await (await tratar(pedido('GET', '/api/portal/resumo', null, s.portal), env)).json();
    assert.deepEqual(resumo.pedidos.map(p => p.id), [s.pedido.id]);
    assert.ok(!JSON.stringify(resumo).includes(s.pedidoOutro.id));
  });

  await t.test('12. entrega do portal associa documento e marca pedido recebido', async () => {
    const enviar = (id) => tratar(new Request(origem + '/api/portal/entregar', { method: 'POST', headers: { origin: origem, cookie: s.portal, 'content-type': 'application/octet-stream', 'x-pedido': id, 'x-nome': 'documento.pdf' }, body: new TextEncoder().encode('%PDF-1.7 documento sintético') }), env);
    assert.equal(await falha(enviar(s.pedidoOutro.id)), 404);
    const resultado = await (await enviar(s.pedido.id)).json();
    assert.equal(resultado.pedido.estado, 'recebido'); assert.equal(ficheiros.size, 1);
    // O portal só recebe id e estado (RD-QA-01 C2-2); a associação confere-se pela API da equipa.
    const daEquipa = (await get('/api/arranque', 'cc1')).pedidos.find((p) => p.id === s.pedido.id);
    assert.equal(daEquipa.documentos[0].documento, resultado.documento.id);
    assert.equal(daEquipa.documentos[0].origem, 'portal');
    s.pedido = daEquipa;
  });

  await t.test('13. contabilista valida o documento recebido', async () => {
    s.pedido = (await post('/api/pedidos', { acao: 'estado', id: s.pedido.id, estado: 'validado', versao: s.pedido.versao }, 'cc1')).pedido;
    assert.equal(s.pedido.estado, 'validado');
    assert.deepEqual((await celula('cc1')).imp.map((i) => i.motivo), ['Faltam faturas'], 'validar fecha o impedimento do pedido; o manual fecha-se à mão');
    await post('/api/obrigacoes/impedimento', { acao: 'fechar', id: s.imp, nota: 'Documentos validados' }, 'cc1');
    const c = await celula('cc1'); s.ver = c.ver; assert.equal(c.imp.length, 0);
  });

  await t.test('14. pedido validado deixa de estar entre pendências abertas', async () => {
    const { pedidos } = await get('/api/arranque', 'af');
    assert.equal(pedidos.find(p => p.id === s.pedido.id).estado, 'validado');
    assert.ok(!pedidos.filter(p => p.estado === 'aberto').some(p => p.id === s.pedido.id));
    assert.ok(pedidos.filter(p => p.estado === 'aberto').some(p => p.id === s.pedidoOutro.id));
  });

  await t.test('15. cofre: credencial guardada e revelada pelo Administrativo, com auditoria', async () => {
    const { acesso } = await post('/api/acessos', { id: 'X-' + crypto.randomUUID(), client: cliente.id, platform: 'Portal das Finanças', type: 'segredo_externo', holder: ids.af, valid: null, state: 'ativo', ref: '' }, 'sg');
    await post('/api/cofre/guardar', { id: acesso.id, utilizador: '999999990', senha: 'Senha-Sintetica#1' }, 'af');
    const revelar = () => tratar(pedido('POST', '/api/cofre/revelar', { id: acesso.id, motivo: 'ver' }, ck.af), env);
    // B03 (C1) vai exigir reautenticação: se a rota existir e o cofre recusar, confirma e repete.
    if (await falha(revelar()) === 403) await tratar(pedido('POST', '/api/auth/confirmar', { palavra: PW }, ck.af), env);
    const r = await revelar();
    assert.equal(r.status, 200);
    assert.equal((await r.json()).p, 'Senha-Sintetica#1');
    const audit = await env.DB.prepare("SELECT COUNT(*) AS n FROM auditoria WHERE acao = 'acesso.revelado'").first();
    assert.ok(audit.n >= 1);
  });

  await t.test('16. executa a obrigação: execução, revisão pelo contabilista, pronta para submeter', async () => {
    await mudar('ex', 'af');
    await mudar('rv', 'af');
    const e = await mudar('ps', 'cc1');
    assert.equal(e.st, 'ps'); assert.equal(e.role, 'CC');
  });

  await t.test('17. comprovativo obrigatório para submeter', async () => {
    assert.equal(await falha(tratar(pedido('POST', '/api/obrigacoes/alterar', { pedidos: [{ y: Y, m: M, c: cliente.id, o: 'efat', st: 'su', ver: s.ver }] }, ck.af), env)), 422);
    const e = await mudar('su', 'af', { evid: 'AT-COMPROVATIVO-SINTETICO-001' });
    assert.equal(e.evid, 'AT-COMPROVATIVO-SINTETICO-001');
  });

  await t.test('18. finalizar cronómetro grava duração da tarefa calculada pelo servidor', async () => {
    const agora = Date.now;
    try {
      Date.now = () => s.inicio + 120000;
      const fim = await post('/api/cronometro', { acao: 'finalizar' }, 'tc1');
      assert.equal(fim.cronometro, null); assert.equal(fim.registo.task, s.tarefa.id);
      assert.equal(fim.registo.client, cliente.id); assert.ok(fim.registo.seconds >= 120);
      s.segundos = fim.registo.seconds;
    } finally { Date.now = agora; }
  });

  await t.test('19. conclui a tarefa e a obrigação', async () => {
    const { tarefa } = await post('/api/tarefas', { acao: 'concluir', id: s.tarefa.id, versao: s.tarefa.versao }, 'af');
    assert.equal(tarefa.col, 'Concluída');
    assert.equal((await mudar('ok', 'af')).st, 'ok');
  });

  await t.test('20b. totais de tarefa e cliente refletem as horas finalizadas', async () => {
    assert.equal((await get('/api/horas/totais?tarefa=' + encodeURIComponent(s.tarefa.id), 'cc1')).segundos, s.segundos);
    assert.equal((await get('/api/horas/totais?cliente=' + encodeURIComponent(cliente.id), 'cc1')).segundos, s.segundos);
    assert.equal(await falha(tratar(pedido('GET', '/api/horas/totais?cliente=' + encodeURIComponent(cliente.id), null, ck.cc2), env)), 404);
    assert.equal((await get('/api/arranque', 'cc1')).tarefas.find(x => x.id === s.tarefa.id).seconds, s.segundos);
  });

  await t.test('20. painel e ficha refletem os estados finais', async () => {
    const c = await celula('cc1');
    assert.equal(c.st, 'ok'); assert.equal(c.evid, 'AT-COMPROVATIVO-SINTETICO-001');
    const a = await get('/api/arranque', 'af');
    assert.equal(a.tarefas.find((x) => x.id === s.tarefa.id).col, 'Concluída');
    const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM obrigacoes_eventos').first();
    assert.equal(n, 9, 'cinco etapas, mais abrir e resolver o impedimento manual e o do pedido');
  });
});

test('jornada integrada: cronómetro, pedido, comunicação, portal, validação e horas', async (t) => {
  const { env, ids, ck, mk } = await ambiente(tratar);
  const mem = new Map();
  env.DOCS = { put: async (k, v) => { mem.set(k, v); }, get: async (k) => (mem.has(k) ? { body: mem.get(k) } : null), delete: async (k) => { mem.delete(k); } };
  const chamar = (m, c, b, cookie) => tratar(pedido(m, c, b, cookie), env);
  const get = async (c, k) => (await chamar('GET', c, null, ck[k])).json();
  const post = async (c, b, k) => (await chamar('POST', c, b, ck[k])).json();
  const A = await mk({ name: 'Alfa Sintética, Lda' });
  const B = await mk({ name: 'Beta Sintética, Lda', nif: '502000007', cc: ids.cc2, tc: ids.tc2 });
  const { tarefa } = await post('/api/tarefas', { acao: 'criar', id: 'A-' + crypto.randomUUID(), client: A.id, title: 'Recolher extratos', owner: ids.tc1, due: prazoTarefa, priority: 'Alta' }, 'af');
  const abertos = async (k) => (await get('/api/arranque', k)).pedidos.filter((p) => p.estado === 'aberto');
  const s = {};

  await t.test('6. cronómetro fica ativo no servidor e ligado à tarefa', async () => {
    const { cronometro } = await post('/api/cronometro', { acao: 'iniciar', task: tarefa.id, activity: 'IVA' }, 'tc1');
    assert.equal(cronometro.task, tarefa.id);
    assert.equal((await get('/api/cronometro', 'tc1')).cronometro.registo, cronometro.registo);
  });

  await t.test('8. obrigação a aguardar documentos com pedido ligado', async () => {
    const cel = (await get(`/api/periodo?y=${Y}&m=${M}`, 'af')).linhas.find((l) => l.c === A.id).celulas.efat;
    await post('/api/obrigacoes/impedimento', { acao: 'abrir', pedidos: [{ y: Y, m: M, c: A.id, o: 'efat', ver: cel.ver }], tipo: 'documentos', motivo: 'Faltam extratos' }, 'af');
    const obrigacao = `${Y}-${M}-${A.id}-efat`;
    s.pedido = (await post('/api/pedidos', { acao: 'criar', cliente: A.id, obrigacao, titulo: 'Extratos de novembro', prazo: prazoTarefa }, 'af')).pedido;
    assert.equal(s.pedido.estado, 'aberto'); assert.equal(s.pedido.obrigacao, obrigacao);
    assert.deepEqual((await abertos('tc1')).map((p) => p.id), [s.pedido.id]);
  });

  await t.test('9. comunicação registada aparece no arranque', async () => {
    const { contacto } = await post('/api/contactos', { acao: 'criar', cliente: A.id, canal: 'telefone', tipo: 'contacto', assunto: 'Pedido de extratos', nota: '' }, 'af');
    assert.ok((await get('/api/arranque', 'tc1')).contactos.some((k) => k.id === contacto.id && k.cliente === A.id));
    assert.ok(!(await get('/api/arranque', 'tc2')).contactos.some((k) => k.id === contacto.id));
  });

  // Conta do portal com a palavra temporária já trocada.
  const entrar = async (cliente, email) => {
    const { palavra } = await post('/api/portal-contas', { cliente, email, nome: 'Contacto' }, 'sg');
    const r = await chamar('POST', '/api/portal/entrar', { email, palavra });
    const cookie = r.headers.get('set-cookie').split(';')[0];
    await chamar('POST', '/api/portal/palavra', { atual: palavra, nova: 'Nova-Palavra-Cliente-42' }, cookie);
    return cookie;
  };
  const resumo = async (cookie) => (await chamar('GET', '/api/portal/resumo', null, cookie)).json();

  await t.test('10. cliente entra no portal com sessão separada da equipa', async () => {
    s.pa = await entrar(A.id, 'a@cliente.test'); s.pb = await entrar(B.id, 'b@cliente.test');
    assert.match(s.pa, /^rd_portal=/);
    assert.equal(await falha(chamar('GET', '/api/arranque', null, s.pa)), 401);
  });

  await t.test('11. portal mostra o pedido criado pela equipa só ao próprio cliente', async () => {
    assert.deepEqual((await resumo(s.pa)).pedidos.map((p) => p.id), [s.pedido.id]);
    assert.equal((await resumo(s.pb)).pedidos.length, 0);
  });

  await t.test('12. entrega no portal passa o pedido da equipa a recebido, com o documento', async () => {
    const r = await tratar(new Request('http://x.test/api/portal/entregar', { method: 'POST', body: new TextEncoder().encode('%PDF-1.7 a'),
      headers: { origin: 'http://x.test', cookie: s.pa, 'content-type': 'application/octet-stream', 'x-pedido': s.pedido.id, 'x-nome': 'extratos.pdf' } }), env);
    assert.equal(r.status, 200);
    const a = await get('/api/arranque', 'tc1');
    s.recebido = a.pedidos.find((p) => p.id === s.pedido.id);
    assert.equal(s.recebido.estado, 'recebido'); assert.equal(s.recebido.documentos[0].origem, 'portal');
    assert.ok(a.documentos.some((d) => d.id === s.recebido.documentos[0].documento));
  });

  await t.test('13 e 14. contabilista valida e a pendência sai da lista de abertos', async () => {
    const v = (await post('/api/pedidos', { acao: 'estado', id: s.pedido.id, estado: 'validado', versao: s.recebido.versao }, 'cc1')).pedido;
    assert.equal(v.estado, 'validado');
    assert.equal((await abertos('af')).length, 0);
    assert.equal((await resumo(s.pa)).pedidos[0].estado, 'validado');
  });

  await t.test('18 e 20b. tempo finalizado no servidor soma na tarefa e no cliente', async () => {
    const real = Date.now; const agora = real() + 600000; Date.now = () => agora;
    try {
      const { registo } = await post('/api/cronometro', { acao: 'finalizar' }, 'tc1');
      assert.equal(registo.task, tarefa.id); assert.ok(registo.seconds >= 600 && registo.seconds < 660, String(registo.seconds));
      for (const q of ['tarefa=' + tarefa.id, 'cliente=' + A.id]) assert.equal((await get('/api/horas/totais?' + q, 'cc1')).segundos, registo.seconds);
      assert.equal((await get('/api/cronometro', 'tc1')).cronometro, null);
    } finally { Date.now = real; }
  });
});
