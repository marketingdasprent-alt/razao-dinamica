import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { criarRegisto } from '../server/registo.mjs';

test('tarefas avulsas persistem e respeitam carteira, perfil e versão', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rd-t02-'));
  const db = join(dir, 'tarefas.sqlite');
  let store;
  try {
    store = criarRegisto(db);
    const c = store.carteira.listar('AD').find(c => c.tc !== 'u4' && c.cc === 'u2');
    const data = { acao: 'criar', id: 'A-' + randomUUID(), client: c.id, owner: c.cc,
      title: 'Rever reconciliação de teste', due: '2027-01-15', priority: 'Alta' };
    assert.throws(() => store.tarefas.operar('AD', { ...data, due: '2027-02-31' }), { status: 400 });
    assert.throws(() => store.tarefas.operar('TC', data), { status: 403 });
    assert.throws(() => store.tarefas.operar('AU', data), { status: 403 });
    const criada = store.tarefas.operar('AD', data);
    assert.deepEqual(store.tarefas.operar('AD', data), criada);
    assert.equal(store.tarefas.listar('AD').length, 1);
    assert.equal(store.tarefas.listar('AF').length, 1);
    store.fechar();
    store = criarRegisto(db);
    assert.deepEqual(store.tarefas.listar('AD'), [criada]);
    assert.throws(() => store.tarefas.operar('AD', { id: criada.id, acao: 'concluir', versao: 0 }), { status: 409 });
    const concluida = store.tarefas.operar('AD', { id: criada.id, acao: 'concluir', versao: 1 });
    assert.equal(concluida.col, 'Concluída');
    assert.equal(store.tarefas.operar('AD', { id: criada.id, acao: 'reabrir', versao: 2 }).col, 'A fazer');
  } finally {
    store?.fechar();
    unlinkSync(db);
    rmdirSync(dir);
  }
});
