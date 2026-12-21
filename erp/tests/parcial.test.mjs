import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, pedido, falha } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';
await import('../backoffice/perfis.js');
const ui = globalThis.RDUI;
test('distribuição parcial', async()=>{
 const a=await ambiente(); await a.mk();
 for(const role of Object.keys(a.ck)){
 const d=await a.api('GET','/api/arranque',null,role);
 assert.ok(Array.isArray(d.clientes)&&Array.isArray(d.acessos));
 for(const k of ['tarefas','documentos','pedidos','contactos','leads'])assert.deepEqual(d[k]??[],[]);
 for(const path of ['tarefas','periodo','horas','cronometro','documentos/ficheiro','portal/entrar','publico/lead','auditoria','utilizadores','leads','notas','pedidos','contactos','cargos','desconhecido']){
 for(const m of ['GET','POST'])assert.equal(await falha(tratar(pedido(m,'/api/'+path,null,a.ck[role]),a.env)),404);
 }
 }
 for(const r of ui.ALL){
 assert.equal(ui.inicio(r),'s04-clientes');
 for(const g of ui.navegacao(r,true))for(const item of g.items)assert.ok(['s04-clientes','s07-cofre-acessos'].includes(item.slug))
 }
});
