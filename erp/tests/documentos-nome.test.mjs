// Classificação automática pelo nome do ficheiro (cliente_tipo_mês_ano).
import test from 'node:test';
import assert from 'node:assert/strict';
import { classificar } from '../worker/documentos-nome.mjs';

const carteira = [
  { id: 'c1', nome: 'Razão Dinâmica, Lda', nif: '501 442 600' },
  { id: 'c2', nome: 'Padaria Nova Unipessoal', nif: '502000007' },
];
const hoje = new Date(2026, 11, 14);

test('nome da convenção separa cliente, tipo e período', () => {
  assert.deepEqual(classificar('razao_dinamica_iva_12_26.pdf', carteira, hoje), { cliente: 'c1', tipo: 'iva', rotulo: 'IVA', pasta: 'Fiscal', mes: 12, trimestre: null, ano: 2026 });
  assert.equal(classificar('Padaria-Nova_extrato_03_2026.PDF', carteira, hoje).pasta, 'Financeiro');
  assert.equal(classificar('501442600_ss_11_26.pdf', carteira, hoje).cliente, 'c1');
  assert.deepEqual(classificar('razao_dinamica_seguranca_social_t4_26.pdf', carteira, hoje).trimestre, 4);
  assert.equal(classificar('razao_dinamica_ies_2025.pdf', carteira, hoje).mes, null);
});

test('nomes fora da convenção são recusados com motivo', () => {
  assert.match(classificar('scan0001.pdf', carteira, hoje).erro, /convenção/);
  assert.match(classificar('razao_dinamica_xpto_12_26.pdf', carteira, hoje).erro, /Tipo/);
  assert.match(classificar('outra_empresa_iva_12_26.pdf', carteira, hoje).erro, /não encontrado/);
  assert.match(classificar('razao_dinamica_iva_12_31.pdf', carteira, hoje).erro, /Ano/);
  assert.match(classificar('razao_dinamica_iva_12.pdf', carteira, hoje).erro, /ano|Tipo|cliente/i);
});
