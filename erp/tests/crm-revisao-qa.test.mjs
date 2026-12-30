import test from 'node:test';
import assert from 'node:assert/strict';
import {ambiente,ambienteLeads,falha} from './_helpers.mjs';
import {operar,listar} from '../worker/leads.mjs';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('CRM: assignment rejects unsupported/inactive; denied mutations leave free lead unchanged',async()=>{
 const {env,ids}=await ambienteLeads(),db=env.DB,sg={id:ids.sg,perfil:'SG'};
 const {lead}=await operar(db,sg,{acao:'criar',lead:{nome:'QA',email:'qa@teste.pt'}});
 for(const id of [ids.tc1,ids.au]) assert.equal(await falha(operar(db,sg,{acao:'atribuir',id:lead.id,versao:1,utilizador:id})),422);
 await db.prepare('UPDATE utilizadores SET ativo=0 WHERE id=?').bind(ids.cc2).run();
 assert.equal(await falha(operar(db,sg,{acao:'atribuir',id:lead.id,versao:1,utilizador:ids.cc2})),422);
 await db.prepare('UPDATE leads SET atribuido_a=NULL WHERE id=?').bind(lead.id).run();
 const before=await db.prepare('SELECT * FROM leads WHERE id=?').bind(lead.id).first();
 for(const [id,perfil] of [[ids.af,'AF'],[ids.cc1,'CC']]) {
  const s={id,perfil};
  for(const acao of ['estado','nota','conversa','converter','atribuir','permissao']) assert.equal(await falha(operar(db,s,{acao,id:lead.id,versao:1,estado:'Contactado',corpo:'Negada',utilizador:id,permitir:true,cliente:{}})),403);
  assert.equal(await falha(operar(db,s,{acao:'criar',lead:{nome:'Negado',email:'negado@teste.pt'}})),403);
 }
 assert.deepEqual(await db.prepare('SELECT * FROM leads WHERE id=?').bind(lead.id).first(),before);
 assert.equal((await db.prepare('SELECT count(*) n FROM lead_registos').first()).n,0);
 await operar(db,sg,{acao:'estado',id:lead.id,versao:1,estado:'Contactado'});
 assert.equal((await listar(db,{id:ids.cc1,perfil:'CC'})).length,0);
});
test('CLI simulation counts four exports without writing or claiming a file',()=>{
 const dir=mkdtempSync(join(tmpdir(),'crm-cli-'));try {
 const id='00000000-0000-4000-8000-000000000001',row={id,lead_id:id,corpo:'QA',criado_em:'2026-12-18'};
 const data={leads:[{id,nome:'QA',email:'qa@teste.pt',criado_em:row.criado_em}],notas:[row],conversas:[row],eventos:[{...row,acao:'QA'}]};
 const args=Object.entries(data).map(([k,v])=>{const f=join(dir,k+'.json');writeFileSync(f,JSON.stringify(v));return '--'+k+'='+f;});
 const output=join(dir,'sim.sql'),r=spawnSync(process.execPath,['scripts/importar-leads.mjs',...args,'--simular','--saida='+output],{encoding:'utf8'});
 assert.equal(r.status,0,r.stderr);assert.equal(existsSync(output),false);assert.match(r.stdout,/1 lead, 1 nota, 1 conversa e 1 evento/);assert.doesNotMatch(r.stdout,/sim.sql|SQL gravado/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
