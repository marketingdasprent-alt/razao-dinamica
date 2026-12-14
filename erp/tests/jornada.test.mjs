// B43: jornada principal de homologação ao nível da API, com dados sintéticos e D1 simulada.
// Passos com rotas que ainda não existem ficam em test.todo com o contrato de docs/MVP_BACKLOG.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, pedido, falha } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';

const PW = 'Palavra-Segura-123';
const Y = 2026, M = 10; // período de referência fixo (novembro de 2026)
const prazoTarefa = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);

test('jornada de homologação: login, painel, obrigação, ficha, tarefa, cofre e conclusão', async (t) => {
  const { env, ids, ck, mk } = await ambiente();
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

  await t.test('7. documentação em falta: obrigação passa a "Aguardar docs"', async () => {
    const e = await mudar('ad', 'af');
    assert.equal(e.from, 'pe'); assert.equal(e.st, 'ad');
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

  await t.test('19. conclui a tarefa e a obrigação', async () => {
    const { tarefa } = await post('/api/tarefas', { acao: 'concluir', id: s.tarefa.id, versao: s.tarefa.versao }, 'af');
    assert.equal(tarefa.col, 'Concluída');
    assert.equal((await mudar('ok', 'af')).st, 'ok');
  });

  await t.test('20. painel e ficha refletem os estados finais', async () => {
    const c = await celula('cc1');
    assert.equal(c.st, 'ok'); assert.equal(c.evid, 'AT-COMPROVATIVO-SINTETICO-001');
    const a = await get('/api/arranque', 'af');
    assert.equal(a.tarefas.find((x) => x.id === s.tarefa.id).col, 'Concluída');
    const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM obrigacoes_eventos').first();
    assert.equal(n, 6, 'histórico só de inserção com as seis transições');
  });
});

// Passos que dependem de rotas futuras (contratos em docs/MVP_BACKLOG.md). O Maestro ativa-os na integração.
test.todo('6. cronómetro: POST /api/cronometro {acao:"iniciar", tarefa} cria o ativo do colaborador; GET /api/cronometro devolve-o (Agente A)');
test.todo('8. pedido de documentos: POST /api/pedidos {acao:"criar", cliente, obrigacao, titulo, prazo} com estado "aberto"; obrigação em "ad" mostra o pedido ligado (Agente B)');
test.todo('9. comunicação: POST /api/contactos {acao:"criar", cliente, canal, assunto, nota, tipo} aparece na lista do cliente em /api/arranque (Agente B)');
test.todo('10. cliente entra no portal: sessão com cookie rd_portal separado, só em /api/portal/* (Agente C2)');
test.todo('11. portal: cliente consulta o pedido aberto; cliente A não vê nada do cliente B (Agente C2)');
test.todo('12. portal: entrega do documento grava via documentos.carregar com pedido e passa o pedido a "recebido" (Agentes C2 e B)');
test.todo('13. contabilista valida: POST /api/pedidos {acao:"estado", estado:"validado"} (Agente B)');
test.todo('14. pendência atualizada: o painel deixa de contar o pedido em "aberto" (Agentes B e A)');
test.todo('18. finaliza sessão de tempo: POST /api/cronometro {acao:"finalizar"} grava em horas com tarefa; duração calculada no servidor (Agente A)');
test.todo('20b. horas: GET /api/horas/totais?tarefa= e ?cliente= refletem a sessão finalizada na ficha (Agentes A e B)');
