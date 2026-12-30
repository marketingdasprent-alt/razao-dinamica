import test from 'node:test';
import assert from 'node:assert/strict';
import {ambiente, ambienteLeads} from './_helpers.mjs';
import {operar,listar,autorizado} from '../worker/leads.mjs';
import {readFileSync} from 'node:fs';
test('UI contract: effective lead edit permission follows grant, owner, revoke and admin',async()=>{
 const {env,ids}=await ambienteLeads(),db=env.DB,s={id:ids.sg,perfil:'SG'},a={id:ids.af,perfil:'AF'},b={id:ids.cc1,perfil:'CC'};
 const {lead}=await operar(db,s,{acao:'criar',lead:{nome:'QA',email:'qa@teste.pt'}});
 await operar(db,s,{acao:'atribuir',id:lead.id,versao:1,utilizador:a.id});
 assert.equal((await listar(db,a))[0].podeEditar,false);assert.equal(await autorizado(db,a),false);
 await operar(db,s,{acao:'permissao',utilizador:a.id,permitir:true});
 assert.equal((await listar(db,a))[0].podeEditar,true);assert.equal(await autorizado(db,a),true);assert.deepEqual(await listar(db,b),[]);
 assert.equal((await operar(db,a,{acao:'nota',id:lead.id,corpo:'QA'})).lead.podeEditar,true);
 await operar(db,s,{acao:'permissao',utilizador:a.id,permitir:false});assert.equal((await listar(db,a))[0].podeEditar,false);
 assert.equal((await listar(db,s))[0].podeEditar,true);
});
test('UI consumes effective permission for every lead form and uses real profile label',()=>{
 const s=readFileSync(new URL('../backoffice/app.js',import.meta.url),'utf8');
 const detail=s.slice(s.indexOf('  function fichaLead(l)'),s.indexOf("  S['s21-leads']"));
 assert.doesNotMatch(detail,/podeLeads\(\)/);assert.equal((detail.match(/podeLeads\(l\)/g)||[]).length,4);assert.match(detail,/leitura:/);
 assert.match(s,/R\.crm = d\.crm/);assert.match(s,/u-role">\$\{esc\(nomeCargo\(\)\)\}/);
});
