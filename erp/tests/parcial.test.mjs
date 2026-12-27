import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, pedido, falha } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';
await import('../backoffice/perfis.js');
const ui = globalThis.RDUI;
const estado = async (p) => { try { return (await p).status; } catch (e) { return e.status; } };
test('distribuição final: módulos abertos, sem rotas fechadas por versão', async()=>{
 const a=await ambiente(); await a.mk();
 for(const role of Object.keys(a.ck)){
 const d=await a.api('GET','/api/arranque',null,role);
 assert.ok(Array.isArray(d.clientes)&&Array.isArray(d.acessos));
 for(const k of ['tarefas','documentos','pedidos','contactos','leads'])assert.ok(Array.isArray(d[k]??[]),role+' '+k);
 assert.equal((await tratar(pedido('GET','/api/cronometro',null,a.ck[role]),a.env)).status,200);
 for(const [m,path] of [['POST','tarefas'],['GET','periodo'],['GET','horas'],['POST','horas'],['POST','cronometro']]){
   const status=await falha(tratar(pedido(m,'/api/'+path,null,a.ck[role]),a.env));
   assert.ok([400,403,422].includes(status),role+' '+m+' '+path+' '+status);
 }
 // Equipa e cargos: leitura só com equipa.consultar; escrever exige Administrador (ver perfis-ui).
 const leitura=['sg','ad','af'].includes(role)?200:403;
 for(const path of ['utilizadores','cargos'])assert.equal(await estado(tratar(pedido('GET','/api/'+path,null,a.ck[role]),a.env)),leitura,role+' GET '+path);
 // Nenhuma destas rotas é fechada pela versão: respondem 2xx ou recusam por permissão/pedido, nunca 404 "em desenvolvimento".
 for(const path of ['auditoria'])for(const m of ['GET'])assert.notEqual(await estado(tratar(pedido(m,'/api/'+path,null,a.ck[role]),a.env)),404,role+' '+m+' '+path);
 // Leads: o formulário público responde por si, sem expor leitura nem aceitar pedidos vazios.
 assert.equal(await estado(tratar(pedido('GET','/api/publico/lead',null,a.ck[role]),a.env)),405);
 assert.ok(await estado(tratar(pedido('POST','/api/publico/lead',null,a.ck[role]),a.env))>=400);
 }
 for(const r of ui.ALL){
 for(const g of ui.navegacao(r,true))for(const item of g.items)assert.equal(item.construcao,ui.OCULTOS_MVP.includes(item.slug),r+' '+item.slug)
 }
});
