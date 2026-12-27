// Regras de interface por perfil (backoffice/perfis.js) e recusa no servidor dos módulos restritos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, falha, pedido } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';

await import('../backoffice/perfis.js');
const UI = globalThis.RDUI;
const slugs = (papel, real) => UI.navegacao(papel, real).flatMap((g) => g.items.map((i) => i.slug));

test('entrada por cargo e menu completo: módulos pendentes só como prévia, o resto aberto', () => {
  for (const papel of UI.ALL) {
    assert.equal(UI.inicio(papel), papel === 'AD' ? 's03-dashboard' : 'meu-trabalho');
    const itens = UI.navegacao(papel, true).flatMap(g => g.items);
    // A prévia só mostra módulos que o cargo poderia abrir: nunca revela nem concede o que o perfil não tem.
    // Painel só no menu do Administrador; Fecho mensal fora de todos os menus.
    const esperados = Object.keys(UI.ECRAS).filter(s => UI.ECRAS[s][2].includes(papel) && s !== 's14-fecho-mensal' && (papel === 'AD' || s !== 's03-dashboard'));
    assert.deepEqual(itens.map(i => i.slug).sort(), esperados.sort());
    // Em construção: só os módulos ainda por concluir (OCULTOS_MVP); tudo o resto abre.
    assert.deepEqual(itens.filter(i => i.construcao).map(i => i.slug).sort(), esperados.filter(s => UI.OCULTOS_MVP.includes(s)).sort());
    for (const i of itens) assert.equal(UI.disponivel(i.slug, true), !i.construcao);
    for (const g of UI.navegacao(papel, true)) assert.ok(g.flat || g.items.length > 1);
    assert.ok(!slugs(papel, true).includes('motor'));
  }
  assert.ok(!slugs('AF', false).includes('s03-dashboard'));
  assert.ok(slugs('AD', false).includes('s03-dashboard'));
  assert.ok(!UI.navegacao('AF', true, 'AF', new Set()).some(g => g.items.some(i => i.slug === 's07-cofre-acessos')));
});

test('acesso direto: a mesma regra vale para ecrãs filhos', () => {
  for (const x of ['s16-honorarios', 's20-rentabilidade', 's23-permissoes', 's25-auditoria']) assert.equal(UI.permitido(x, 'AF'), false, x);
  for (const x of ['s13-detalhe-tarefa', 's09-detalhe-obrigacao', 's06-ficha-cliente', 's27-configuracoes', 's07-cofre-acessos']) assert.equal(UI.permitido(x, 'AF'), true, x);
  assert.equal(UI.disponivel('s16-honorarios', true), false);
  assert.equal(UI.disponivel('s16-honorarios', false), true);
  assert.equal(UI.disponivel('s13-detalhe-tarefa', true), true);
});

test('próxima ação descreve as transições existentes, sem inventar estados', () => {
  assert.equal(UI.proximaAcao('Obrigação', 'pe'), 'Iniciar execução');
  assert.equal(UI.proximaAcao('Obrigação', 'ex'), 'Enviar para revisão');
  assert.equal(UI.proximaAcao('Obrigação', 'rv'), 'Rever e aprovar');
  assert.equal(UI.proximaAcao('Obrigação', 'bl'), 'Resolver o impedimento');
  assert.equal(UI.proximaAcao('Tarefa', 'A fazer'), 'Concluir tarefa');
});

test('hoje no fuso de Lisboa e período de trabalho', () => {
  assert.equal(UI.hojeEm('Europe/Lisbon', new Date('2026-07-31T23:30:00Z')).getDate(), 1); // verão: UTC+1
  assert.equal(UI.hojeEm('Europe/Lisbon', new Date('2026-12-31T23:30:00Z')).getMonth(), 11); // inverno: UTC
  assert.deepEqual(UI.periodoPadrao(new Date(2026, 11, 14)), { y: 2026, m: 10 });
  assert.deepEqual(UI.periodoPadrao(new Date(2027, 0, 5)), { y: 2026, m: 11 });
});

test('servidor: Administrativo não cria contas nem lê auditoria; configurações e honorários não têm endpoint', async () => {
  const { env, ck } = await ambiente();
  const post = (c, b) => tratar(pedido('POST', c, b, ck.af), env);
  const get = (c) => tratar(pedido('GET', c, null, ck.af), env);
  assert.equal(await falha(post('/api/utilizadores', { email: 'x@t.pt', nome: 'X', perfil: 'AF', palavra: 'Palavra-Segura-123' })), 403);
  assert.equal(await falha(get('/api/auditoria')), 403);
  assert.equal(await falha(get('/api/cofre/registo')), 403);
  for (const c of ['/api/configuracoes', '/api/honorarios', '/api/rentabilidade', '/api/permissoes']) {
    assert.equal(await falha(get(c)), 404, 'GET ' + c);
    assert.equal(await falha(post(c, {})), 404, 'POST ' + c);
  }
});

test('prioridades do dia: até cinco, alternando atraso, bloqueio e vence hoje', () => {
  const atrasos = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'], bloq = ['b1'], hoje = ['h1', 'h2'];
  assert.deepEqual(UI.intercalar([atrasos, bloq, hoje], 5), ['a1', 'b1', 'h1', 'a2', 'h2']);
  assert.deepEqual(UI.intercalar([[], [], []], 5), []);
  assert.deepEqual(UI.intercalar([['a1'], [], []], 5), ['a1']);
  assert.equal(atrasos.length, 6, 'não altera os grupos recebidos');
});

test('MVP: módulos pendentes têm apenas uma prévia e ecrãs internos ficam ocultos', () => {
  const fora = ['s15-contratos', 's16-honorarios', 's20-rentabilidade', 's22-equipa', 's24-relatorios', 's26-integracoes', 'navegacao', 'guia-estilo', 'estados', 'index', 'motor'];
  assert.deepEqual([...UI.OCULTOS_MVP].sort(), [...fora].sort());
  for (const papel of ['AD', 'AF']) {
    const s = slugs(papel, true);
    for (const x of fora) {
      assert.equal(s.includes(x), Object.hasOwn(UI.ECRAS,x) && UI.ECRAS[x][2].includes(papel), papel + ' ' + x);
      assert.equal(UI.ocultoMvp(x, true), true, x);
      assert.equal(UI.disponivel(x, true), false, x);
      assert.equal(UI.ocultoMvp(x, false), false, 'protótipo mantém ' + x);
    }
  }
  // Ficam: registo de horas, configurações e, para o Administrador, permissões e auditoria.
  for (const x of ['s19-registo-horas', 's27-configuracoes']) for (const papel of ['AD', 'AF']) assert.ok(slugs(papel, true).includes(x), papel + ' ' + x);
  for (const x of ['s23-permissoes', 's25-auditoria']) assert.ok(slugs('AD', true).includes(x), x);
  // Registo de horas, auditoria, configurações, obrigações e portal já são reais: não têm marca de construção.
  for (const x of ['s19-registo-horas', 's25-auditoria', 's27-configuracoes', 's09-detalhe-obrigacao', 's29-portal-documentos']) assert.equal(UI.emConstrucao(x, true), false, x);
  for (const x of ['s15-contratos', 's16-honorarios', 's24-relatorios']) assert.equal(UI.emConstrucao(x, true), true, x);
  assert.equal(UI.emConstrucao('s13-detalhe-tarefa',true),false);
  // Leads entrou no âmbito parcial: abre em modo real e continua no protótipo.
  assert.ok(slugs('AD', false).includes('s21-leads'));
  assert.equal(UI.disponivel('s21-leads', true), true);
});

test('D3: em modo real, ecrã fora do menu do cargo não abre por URL', () => {
  const adm = new Set(['equipa.gerir', 'cargos.gerir', 'auditoria.consultar', 'cofre.revelar']);
  const af = new Set(['cofre.revelar', 'acessos.editar']);
  assert.equal(UI.permitido('s03-dashboard', 'AF', 'AF', af), false); // Painel só no menu do Administrador
  assert.equal(UI.permitido('s14-fecho-mensal', 'AF', 'AF', af), false); // fora de todos os menus
  assert.equal(UI.permitido('s14-fecho-mensal', 'AD', 'SG', adm), false);
  assert.equal(UI.permitido('s03-dashboard', 'AD', 'SG', adm), true);
  for (const s of ['meu-trabalho', 's06-ficha-cliente', 's09-detalhe-obrigacao', 's13-detalhe-tarefa', 's07-cofre-acessos']) assert.equal(UI.permitido(s, 'AF', 'AF', af), true, s);
  assert.equal(UI.permitido('s25-auditoria', 'AF', 'AU', new Set(['auditoria.consultar'])), true);
  assert.equal(UI.permitido('s23-permissoes', 'AF', 'AF', af), false);
  // Tudo o que o menu mostra continua a abrir.
  for (const [papel, perm] of [['AD', adm], ['AF', af]]) for (const g of UI.navegacao(papel, true, null, perm)) for (const it of g.items) if (it.construcao) assert.equal(UI.disponivel(it.slug,true),false); else assert.ok(UI.permitido(it.slug, papel, null, perm), it.slug);
  // Protótipo (sem permissões) mantém o comportamento anterior.
  assert.equal(UI.permitido('s03-dashboard', 'AF'), true);
});
