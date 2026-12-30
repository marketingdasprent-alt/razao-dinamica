import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, ambienteLeads, falha } from './_helpers.mjs';
import { listar, operar } from '../worker/leads.mjs';
import { criarUtilizador } from '../worker/auth.mjs';
import { garantirCargosPadrao, carregarAcesso, INICIAIS } from '../worker/permissoes.mjs';

// Contas com cargo novo guardam o código de perfil «AU» (coluna antiga): o CRM tem de decidir pelo cargo, não por esse código.
async function conta(db, cargo, nome) {
  const id = await criarUtilizador(db, 'p', { email: nome.replace(/ /g, '').toLowerCase() + '@t.pt', nome, perfil: 'AF', palavra: 'Palavra-Segura-123', deveMudar: false });
  await db.prepare("UPDATE utilizadores SET cargo = ?, perfil = 'AU' WHERE id = ?").bind(cargo, id).run();
  const u = await db.prepare('SELECT * FROM utilizadores WHERE id = ?').bind(id).first();
  return { id, nome, sessao: { ...u, ...(await carregarAcesso(db, u)) } };
}

test('CRM segue o cargo: contabilista trabalha leads, técnico não vê, auditor só lê, mesmo com perfil AU', async () => {
  const { env, ids } = await ambienteLeads(); const db = env.DB;
  await garantirCargosPadrao(db);
  // Os pré-definidos são só três; o CRM decide pelas permissões do cargo, por isso ensaia-se com cargos personalizados equivalentes.
  for (const [id, nome, legado] of [['contabilista', 'Contabilista', 'legado-cc'], ['tecnico', 'Técnico', 'legado-tc'], ['auditor', 'Auditor', 'legado-au']]) {
    await db.prepare('INSERT OR IGNORE INTO cargos (id,nome,sistema,legado,ambito,permissoes,ver,criado_em,atualizado_em) VALUES (?,?,0,NULL,?,?,1,1,1)')
      .bind(id, nome, INICIAIS[legado].ambito, JSON.stringify(id === 'contabilista' ? [...INICIAIS[legado].permissoes, 'leads.gerir'] : INICIAIS[legado].permissoes)).run();
  }
  const adm = { id: ids.sg, perfil: 'SG' };
  const ct = await conta(db, 'contabilista', 'Ct Novo'), tc = await conta(db, 'tecnico', 'Tc Novo'), au = await conta(db, 'auditor', 'Au Novo');
  const { lead } = await operar(db, adm, { acao: 'criar', lead: { nome: 'Sintético', email: 'qa@teste.pt' } });
  // Atribuição e configuração usam o cargo: só o contabilista aparece como possível destino; técnico e auditor não.
  assert.equal(await falha(operar(db, adm, { acao: 'atribuir', id: lead.id, versao: 1, utilizador: tc.id })), 422);
  assert.equal(await falha(operar(db, adm, { acao: 'atribuir', id: lead.id, versao: 1, utilizador: au.id })), 422);
  await operar(db, adm, { acao: 'atribuir', id: lead.id, versao: 1, utilizador: ct.id });
  const cfg = await operar(db, adm, { acao: 'configuracao' });
  assert.ok(cfg.utilizadores.some((u) => u.id === ct.id));
  assert.ok(!cfg.utilizadores.some((u) => u.id === tc.id || u.id === au.id));
  // Sem autorização de edição o contabilista vê o lead atribuído mas não o altera; com ela, altera.
  assert.equal((await listar(db, ct.sessao)).length, 1);
  assert.equal(await falha(operar(db, ct.sessao, { acao: 'nota', id: lead.id, corpo: 'Antes' })), 403);
  await operar(db, adm, { acao: 'permissao', utilizador: ct.id, permitir: true });
  await operar(db, ct.sessao, { acao: 'nota', id: lead.id, corpo: 'Depois' });
  // Técnico: nada. Auditor: lê (só leads sem dono) e nunca escreve.
  assert.deepEqual(await listar(db, tc.sessao), []);
  assert.equal(await falha(operar(db, tc.sessao, { acao: 'nota', id: lead.id, corpo: 'x' })), 403);
  assert.equal(await falha(operar(db, au.sessao, { acao: 'nota', id: lead.id, corpo: 'x' })), 403);
  assert.equal((await listar(db, au.sessao)).length, 0);
});
