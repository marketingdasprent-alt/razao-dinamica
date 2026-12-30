import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, ambienteLeads, falha } from './_helpers.mjs';
import { listar, operar } from '../worker/leads.mjs';
import { paraSql } from '../scripts/importar-leads.mjs';
test('CRM: dono, autorização de edição e histórico não ampliam acesso', async()=>{
 const {env,ids}=await ambienteLeads(); const db=env.DB;
 const sg={id:ids.sg,perfil:'SG'}, a={id:ids.cc1,perfil:'CC'}, b={id:ids.cc2,perfil:'CC'};
 const {lead}=await operar(db,sg,{acao:'criar',lead:{nome:'Sintético',email:'qa@teste.pt'}});
 await operar(db,sg,{acao:'atribuir',id:lead.id,versao:1,utilizador:a.id});
 assert.equal((await listar(db,b)).length,0); assert.equal((await listar(db,a)).length,1);
 assert.equal(await falha(operar(db,a,{acao:'nota',id:lead.id,corpo:'Restrita'})),403);
 await db.prepare('INSERT INTO crm_permissoes VALUES (?,1)').bind(a.id).run();
 await operar(db,a,{acao:'conversa',id:lead.id,corpo:'Resumo simulado'});
 assert.equal((await listar(db,a))[0].registos[0].simulado,1);
 assert.equal((await listar(db,b)).length,0);
 assert.equal(await falha(operar(db,b,{acao:'conversa',id:lead.id,corpo:'Não permitido'})),404);
});
test('CRM: quatro exports repetidos preservam IDs e restringem dono não mapeado', async()=>{
 const {env,ids}=await ambienteLeads(); const id='00000000-0000-4000-8000-000000000001';
 const lead={id,nome:'Teste',email:'qa@teste.pt',criado_em:'2026-12-18',estado:'Qualificado',atribuido_a:'origem-remota'};
 const row={id,lead_id:id,corpo:'Histórico',criado_em:'2026-12-18'};
 const r=paraSql([lead],[row],[row],[{...row,acao:'atribuido'}]); assert.deepEqual(r.erros,[]);
 for(let i=0;i<2;i++)for(const sql of r.sql.split(';\n').filter(Boolean))await env.DB.prepare(sql).run();
 assert.equal((await env.DB.prepare('SELECT count(*) n FROM lead_registos').first()).n,2);
 assert.equal((await listar(env.DB,{id:ids.af,perfil:'AF'})).length,0);
 assert.equal((await listar(env.DB,{id:ids.sg,perfil:'SG'}))[0].notas.length,1);
});
