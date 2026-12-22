import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, pedido, falha } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';

// D1 (UX parcial): «Registar obrigação» numa ficha recém-criada, sem ampliar permissões.
test('D1: registar obrigação manual respeita cargo e carteira', async () => {
  const a = await ambiente();
  const c = await a.mk();
  const corpo = { cliente: c.id, y: 2025, m: 3, nome: 'Obrigação sintética', prazo: '2025-03-31', nota: '' };
  const estado = async (k, b = corpo) => { try { return (await tratar(pedido('POST', '/api/obrigacoes/manual', b, a.ck[k]), a.env)).status; } catch (e) { return e.status; } };
  for (const k of ['sg', 'ad', 'af', 'cc1', 'tc1']) assert.equal(await estado(k), 200, k);
  // Fora da carteira: não revela a existência do cliente (404) e nada é gravado.
  for (const k of ['cc2', 'tc2']) assert.equal(await estado(k), 404, k);
  // Cargo só de leitura continua bloqueado.
  assert.equal(await estado('au'), 403);
  // Cliente inexistente e dados em falta.
  assert.equal(await estado('sg', { ...corpo, cliente: 'inexistente' }), 404);
  assert.equal(await estado('sg', { ...corpo, nome: '' }), 400);
  const n = await a.env.DB.prepare('SELECT COUNT(*) n FROM obrigacoes_manuais').first();
  assert.equal(n.n, 5);
});
