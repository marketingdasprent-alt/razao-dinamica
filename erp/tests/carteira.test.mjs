import test from 'node:test';
import assert from 'node:assert/strict';
import { criarRegisto } from '../server/registo.mjs';

const cliente = { name: 'Cliente fictício Alfa', nif: '999 900 101', type: 'Coletiva', status: 'Ativo', regime: 'mensal', cc: 'u2', tc: 'u4', cae: '74100', email: 'alfa@exemplo.invalid' };
test('grava, edita e verifica versões, duplicados e carteira no servidor', () => {
  const db = criarRegisto(':memory:');
  try {
    const criado = db.carteira.gravar('AD', cliente);
    assert.equal(criado.nif, '999900101');
    assert.equal(db.carteira.listar('AF').find(c => c.id === criado.id).name, cliente.name);
    const edit = db.carteira.gravar('AF', { ...criado, tags: '', name: 'Cliente fictício Beta' });
    assert.equal(edit.ver, 2);
    assert.throws(() => db.carteira.gravar('AD', criado), { status: 409 });
    assert.throws(() => db.carteira.gravar('AD', cliente), { status: 409 });
    assert.throws(() => db.carteira.gravar('AU', cliente), { status: 403 });
  } finally { db.fechar(); }
});
test('prévia aceita CSV com aspas, acusa duplicados e não grava', () => {
  const db = criarRegisto(':memory:');
  try {
    const before = db.carteira.listar('AD').length;
    const csv = 'nome;nif;tipo;estado;regime;cc;tecnico;cae;email\r\n"Cliente, Alfa";999900101;Coletiva;Ativo;mensal;u2;u4;74100;alfa@exemplo.invalid\r\nCliente Beta;999900101;Coletiva;Ativo;mensal;u2;u4;;\r\nCliente Inválido;xxx;Coletiva;Ativo;mensal;u2;u4;;';
    const preview = db.carteira.prever('AD', csv);
    assert.deepEqual(preview.map(linha => Boolean(linha.erro)), [false, true, true]);
    assert.equal(preview[0].cliente.name, 'Cliente, Alfa');
    assert.equal(db.carteira.listar('AD').length, before);
    assert.throws(() => db.carteira.prever('AD', 'nome;nif;senha\nX;999900099;x'), { status: 422 });
  } finally { db.fechar(); }
});
