import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, pedido, falha } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';
await import('../backoffice/perfis.js');
const ui = globalThis.RDUI;
const estado = async (p) => { try { return (await p).status; } catch (e) { return e.status; } };
test('distribuição parcial', async()=>{
 const a=await ambiente(); await a.mk();
 for(const role of Object.keys(a.ck)){
 const d=await a.api('GET','/api/arranque',null,role);
 assert.ok(Array.isArray(d.clientes)&&Array.isArray(d.acessos));
 for(const k of ['tarefas','documentos','pedidos','contactos','leads'])assert.deepEqual(d[k]??[],[]);
 // Rotas partilhadas pelas fichas e pelo cronómetro já publicados localmente.
 assert.equal((await tratar(pedido('GET','/api/cronometro',null,a.ck[role]),a.env)).status,200);
 for(const [m,path] of [['POST','tarefas'],['GET','periodo'],['GET','horas'],['POST','horas'],['POST','cronometro']]){
   const status=await falha(tratar(pedido(m,'/api/'+path,null,a.ck[role]),a.env));
   assert.ok([400,403,422].includes(status),role+' '+m+' '+path+' '+status);
 }
 // Equipa e cargos entraram no âmbito parcial: leitura só com equipa.consultar; escrever exige Administrador (ver perfis-ui).
 const leitura=['sg','ad','af'].includes(role)?200:403;
 for(const path of ['utilizadores','cargos'])assert.equal(await estado(tratar(pedido('GET','/api/'+path,null,a.ck[role]),a.env)),leitura,role+' GET '+path);
 // Leads: só POST validado; o formulário público responde por si, sem expor leitura nem aceitar pedidos vazios.
 assert.equal(await estado(tratar(pedido('GET','/api/publico/lead',null,a.ck[role]),a.env)),405);
 assert.ok(await estado(tratar(pedido('POST','/api/publico/lead',null,a.ck[role]),a.env))>=400);
 assert.equal(await falha(tratar(pedido('GET','/api/leads',null,a.ck[role]),a.env)),404);
 assert.ok([400,403,422].includes(await falha(tratar(pedido('POST','/api/leads',null,a.ck[role]),a.env))));
 for(const path of ['documentos/ficheiro','portal/entrar','auditoria','notas','pedidos','contactos','desconhecido']){
 for(const m of ['GET','POST'])assert.equal(await falha(tratar(pedido(m,'/api/'+path,null,a.ck[role]),a.env)),404);
 }
 }
 for(const r of ui.ALL){
 assert.equal(ui.inicio(r),'s04-clientes');
 for(const g of ui.navegacao(r,true))for(const item of g.items)assert.equal(item.construcao,!['s04-clientes','s07-cofre-acessos','s11-tarefas-lista','s17-documentos','s21-leads','s23-permissoes'].includes(item.slug))
 }
});
