// Editar uma credencial guardada nunca pode perder, sem aviso, os campos que ficaram em branco.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, pedido, confirmar } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';

async function montar() {
  const a = await ambiente(); const c = await a.mk();
  const post = async (c2, b) => { try { const r = await tratar(pedido('POST', c2, b, a.ck.af), a.env); return { status: r.status, ...(await r.json()) }; } catch (e) { return { status: e.status, erro: e.message }; } };
  const { acesso } = await post('/api/acessos', { id: 'X-' + crypto.randomUUID(), client: c.id, platform: 'Portal das Finanças', type: 'segredo_externo', holder: a.ids.af, valid: null, state: 'ativo', ref: '' });
  await confirmar(a.env, a.ck.af);
  const guardar = (b) => post('/api/cofre/guardar', { id: acesso.id, ...b });
  const ver = async () => { const { u, p, c: cod } = await post('/api/cofre/revelar', { id: acesso.id }); return { u, p, c: cod }; };
  assert.equal((await guardar({ utilizador: 'u1', senha: 'Antiga#1', codigo: '77' })).status, 200);
  return { ...a, acesso, guardar, ver };
}

test('cofre: cada campo em branco mantém o valor guardado', async () => {
  const { guardar, ver } = await montar();
  assert.equal((await guardar({ utilizador: 'u2', senha: '', codigo: '' })).status, 200);
  assert.deepEqual(await ver(), { u: 'u2', p: 'Antiga#1', c: '77' });
  assert.equal((await guardar({ senha: 'Nova#2' })).status, 200);
  assert.deepEqual(await ver(), { u: 'u2', p: 'Nova#2', c: '77' });
});

test('cofre: só apaga o campo pedido; apagar tudo retira a credencial', async () => {
  const { env, acesso, guardar, ver } = await montar();
  const r = await guardar({ apagar: ['codigo'] });
  assert.deepEqual([r.status, r.segredo], [200, true]);
  assert.deepEqual(await ver(), { u: 'u1', p: 'Antiga#1', c: '' });
  assert.equal((await guardar({ senha: 'x', apagar: ['senha'] })).status, 422, 'escrever e apagar o mesmo campo');
  assert.equal((await guardar({ apagar: ['outro'] })).status, 422);
  assert.equal((await guardar({})).status, 422);
  const fim = await guardar({ apagar: ['utilizador', 'senha', 'codigo'] });
  assert.deepEqual([fim.status, fim.segredo], [200, false]);
  assert.equal(await env.DB.prepare('SELECT 1 AS x FROM segredos WHERE acesso = ?').bind(acesso.id).first(), null);
  const ev = await env.DB.prepare("SELECT detalhe FROM auditoria WHERE acao = 'acesso.segredo_guardado' ORDER BY id DESC").first();
  assert.deepEqual(JSON.parse(ev.detalhe).apagados, ['utilizador', 'senha', 'codigo']);
  assert.ok(!ev.detalhe.includes('Antiga#1'));
});

test('cofre: alteração simultânea recusada em vez de perder a outra', async () => {
  const { env, acesso, guardar, ver } = await montar();
  const original = env.DB.prepare; let uma = true;
  env.DB.prepare = (sql) => {
    if (uma && /INSERT INTO segredos/.test(sql)) { uma = false; // outra pessoa grava entre a leitura e a escrita
      const s = original('UPDATE segredos SET iv = ? WHERE acesso = ?').bind('outro', acesso.id);
      return { bind: (...a) => ({ run: async () => { await s.run(); return original(sql).bind(...a).run(); } }) }; }
    return original(sql);
  };
  const antes = await original('SELECT iv FROM segredos').first();
  assert.equal((await guardar({ utilizador: 'u9' })).status, 409);
  env.DB.prepare = original;
  await original('UPDATE segredos SET iv = ?').bind(antes.iv).run();
  assert.deepEqual(await ver(), { u: 'u1', p: 'Antiga#1', c: '77' });
});

test('cofre: credencial ilegível não é substituída em silêncio', async () => {
  const { env, guardar, ver } = await montar();
  await env.DB.prepare("UPDATE segredos SET cifra = 'AAAA'").run();
  assert.equal((await guardar({ utilizador: 'u2' })).status, 409);
  assert.equal((await guardar({ utilizador: 'u2', senha: 'Nova#2', apagar: ['codigo'] })).status, 200);
  assert.deepEqual(await ver(), { u: 'u2', p: 'Nova#2', c: '' });
});

test('cofre: acesso revogado não mostra a senha, fica auditado e volta ao reativar', async () => {
  const { env, ids, acesso, ver, guardar, ck } = await montar();
  const revelar = async () => { try { const r = await tratar(pedido('POST', '/api/cofre/revelar', { id: acesso.id, motivo: 'ver' }, ck.af), env); return { status: r.status, texto: await r.text() }; } catch (e) { return { status: e.status, texto: e.message }; } };
  const estado = async (state, versao) => (await (await tratar(pedido('POST', '/api/acessos', { ...acesso, holder: ids.af, valid: null, state, versao }, ck.af), env)).json()).acesso;
  const rev = await estado('revogado', acesso.versao);
  assert.equal(rev.state, 'revogado');
  const r = await revelar();
  assert.equal(r.status, 403); assert.match(r.texto, /revogado/); assert.ok(!r.texto.includes('Antiga#1'));
  const ev = await env.DB.prepare("SELECT acao,detalhe FROM auditoria ORDER BY id DESC").first();
  assert.equal(ev.acao, 'acesso.revelacao_bloqueada'); assert.equal(JSON.parse(ev.detalhe).motivo, 'revogado');
  assert.equal((await guardar({ utilizador: 'u2' })).status, 200, 'a credencial continua guardada e editável');
  await estado('ativo', rev.versao);
  assert.deepEqual(await ver(), { u: 'u2', p: 'Antiga#1', c: '77' });
});

test('senhas adicionais cifradas preservam os campos originais e podem ser removidas', async () => {
  const { guardar, env, ck, acesso } = await montar();
  const revelar = async () => (await tratar(pedido('POST','/api/cofre/revelar',{id:acesso.id},ck.af),env)).json();
  const adicionar = [{nome:'PIN',senha:'exemplo-extra'}, {nome:'Portal',senha:'outro'}];
  assert.equal((await guardar({adicionar})).status,200);
  assert.equal((await guardar({adicionar})).status,422);
  const a = await revelar();
  assert.equal(a.p,'Antiga#1');
  assert.equal(a.extras[0].senha,'exemplo-extra');
  await guardar({utilizador:'novo',senha:'nova',codigo:'11'});
  assert.equal((await revelar()).extras.length,2);
  assert.equal((await guardar({remover:[a.extras[0].id]})).status,200);
  assert.deepEqual((await revelar()).extras,[a.extras[1]]);
  const logs = await env.DB.prepare('SELECT detalhe FROM auditoria').all();
  assert.doesNotMatch(JSON.stringify(logs),/exemplo-extra/);
});

test('senhas de cliente e contabilidade independentes, sem exposição na listagem', async () => {
  const {guardar,env,ck,acesso} = await montar();
  const ver = async () => (await tratar(pedido('POST','/api/cofre/revelar',{id:acesso.id},ck.af),env)).json();
  assert.equal((await guardar({contabilidade:'teste-conta-1'})).status,200);
  assert.equal((await ver()).p,'Antiga#1');
  await guardar({senha:'teste-cliente-2'});
  assert.equal((await ver()).k,'teste-conta-1');
  const lista = await (await tratar(pedido('GET','/api/cofre/utilizadores',null,ck.af),env)).json();
  assert.equal(lista.campos[acesso.id].k,true);
  assert.doesNotMatch(JSON.stringify(lista),/teste-conta|teste-cliente/);
  await guardar({apagar:['senha','utilizador','codigo']});
  assert.equal((await ver()).k,'teste-conta-1');
  assert.equal((await guardar({apagar:['contabilidade']})).segredo,false);
});
