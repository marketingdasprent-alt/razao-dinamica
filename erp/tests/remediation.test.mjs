import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, ambienteLeads, ambienteConfirmado, pedido } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';
import { emFalta, mesesDoCliente } from '../worker/geracao.mjs';

async function base(crm) {
  const {env,ck,ids,mk}=await ambienteLeads(), db=env.DB;
  const path=crm?'/api/leads':'/api/tarefas', actor=crm?'af':'cc1';
  async function send(body, user=actor, DB=db) {
    try {
      const r=await tratar(pedido('POST',path,body,ck[user]),{...env,DB});
      return {code:r.status,...await r.json()};
    } catch(e) { if(!e.status) throw e; return {code:e.status}; }
  }
  let b;
  if(crm) {
    await db.prepare('INSERT INTO crm_permissoes VALUES (?,1)').bind(ids.af).run();
    const {lead}=await send({acao:'criar',lead:{nome:'Teste',apelido:'Ensaio',email:'qa@exemplo.test',empresa:'Ensaio',ddi:'+351',telefone:'912 345 678',servico:'Contabilidade',mensagem:'Ensaio',consentimento:true,origem:'home',device_type:'mobile'}});
    b={acao:'converter',id:lead.id,versao:1,cliente:{name:'Ensaio',nif:'501442600',type:'Coletiva',status:'Em onboarding',regime:'mensal',firstMonth:'2024-01',cc:ids.cc1,tc:ids.tc1,tags:[]}};
  } else {
    const c=await mk();
    b={acao:'criar',id:'A-'+crypto.randomUUID(),client:c.id,title:'Teste',owner:ids.tc1,due:new Date(Date.now()+432000000).toISOString().slice(0,10),priority:'Normal'};
  }
  const one=sql=>db.prepare(sql).first();
  async function verify(n) {
    const api=await (await tratar(pedido('GET','/api/arranque',null,ck[actor]),env)).json();
    const counts=crm?['clientes','clientes_enquadramento','leads WHERE cliente IS NOT NULL',"lead_registos WHERE corpo='Convertido em cliente'","auditoria WHERE acao='cliente.criado'","auditoria WHERE acao='lead.convertido'"]:['tarefas','tarefas_eventos',"auditoria WHERE acao='tarefa.criada'"];
    for(const t of counts)assert.equal((await one('SELECT count(*) n FROM '+t)).n,n,t);
    assert.equal((await db.prepare('PRAGMA foreign_key_check').all()).results.length,0);
    if(crm){
      assert.equal(api.clientes.length,n);
      const c=await one('SELECT * FROM clientes');
      const obs=(await db.prepare('SELECT id FROM obrigacoes').all()).results.map(x=>x.id).sort();
      assert.deepEqual(obs,c?emFalta(c,[],new Set(),mesesDoCliente(c)).map(x=>x.id).sort():[]);
      if(n){
        assert.ok(obs.length);
        assert.equal(api.clientes[0].id,c.id);
        assert.equal(api.leads.find(l=>l.id===b.id).cliente,c.id);
        assert.equal((await one("SELECT cliente FROM leads WHERE estado='Ganho'")).cliente,c.id);
        assert.equal((await one("SELECT entidade_id FROM auditoria WHERE acao='lead.convertido'")).entidade_id,b.id);
      }
    }else{
      assert.equal(api.tarefas.length,n);
      if(n){
        assert.equal(api.tarefas[0].id,b.id);
        assert.equal((await one("SELECT entidade_id FROM auditoria WHERE acao='tarefa.criada'")).entidade_id,b.id);
        const hist=await (await tratar(pedido('GET','/api/tarefas/eventos?id='+b.id,null,ck[actor]),env)).json();
        assert.equal(hist.eventos.length,1);
      }
    }
  }
  return {db,send,b,verify,mk,one};
}

for(const crm of [false,true]){
  const nome=crm?'J13':'J08';
  test(nome+' • cada fronteira do lote, duas repetições, permissões e persistência',async()=>{
    let size;
    for(let i=0;i===0||i<=size;i++){
      const {db,b,send,verify}=await base(crm);
      let hit=false;
      const faulty={...db,batch:async stmts=>{
        size=stmts.length;
        hit=true;
        const copy=[...stmts];
        copy.splice(i,0,db.prepare('INSERT INTO falha_injetada VALUES (?)').bind(1));
        return db.batch(copy);
      }};
      await assert.rejects(send(b,undefined,faulty),/falha_injetada/);
      assert.ok(hit && size>=(crm?7:3));
      await verify(0);
      for(const expected of [200,crm?409:200]){
        assert.equal((await send(b,'au')).code,403);
        assert.equal((await send(b)).code,expected);
        await verify(1);
      }
    }
    console.log(nome,'escritas',size);
  });
  test(nome+' • resposta perdida após commit e reenvio',async()=>{
    const {db,b,send,verify}=await base(crm);
    const lost={...db,batch:async list=>{await db.batch(list);throw Error('resposta perdida')}};
    await assert.rejects(send(b,undefined,lost),/resposta perdida/);
    await verify(1);
    for(let i=0;i<2;i++)assert.equal((await send(b)).code,crm?409:200);
    await verify(1);
  });
  test(nome+' • dois pedidos em paralelo',async()=>{
    const {b,send,verify}=await base(crm);
    const rs=await Promise.all([send(b),send(b)]);
    assert.deepEqual(rs.map(x=>x.code).sort(),[200,crm?409:200]);
    await verify(1);
  });
}
test('J08 • A/B indisponibilidade da auditoria, identidade e carteira',async()=>{
  const {db,b,send,verify}=await base(false);
  const broken={...db,prepare(sql){if(/INSERT INTO auditoria/i.test(sql))throw Error('auditoria indisponível');return db.prepare(sql)}};
  await assert.rejects(send(b,undefined,broken),/indisponível/);
  await verify(0);
  assert.equal((await send(b)).code,200);
  assert.equal((await send({...b,title:'Outro'})).code,409);
  assert.equal((await send(b,'tc2')).code,404);
  assert.equal((await send(b)).code,200);
  await verify(1);
});
test('J13 • D1/D2 atualização entre leitura e conversão, nova prévia e ordem inversa',async()=>{
  const {db,b,send,verify,one}=await base(true);
  const change={acao:'estado',id:b.id,versao:1,estado:'Contactado'};
  let done=false;
  async function interleave(){if(!done){done=true;assert.equal((await send(change)).code,200)}}
  const race={...db,prepare(sql){
    const s=db.prepare(sql);
    if(!sql.startsWith("UPDATE leads SET estado = 'Ganho'"))return s;
    return {bind(...args){const bound=s.bind(...args);return {...bound,run:async()=>{await interleave();return bound.run()}}}};
  },batch:async l=>{if(l.some(s=>s._sql.includes('UPDATE leads')))await interleave();return db.batch(l)}};
  assert.equal((await send(b,undefined,race)).code,409);
  assert.ok(done);await verify(0);
  assert.equal((await send(b)).code,409);
  assert.equal((await send({...b,versao:2})).code,200);
  assert.equal((await send({...change,versao:3,estado:'Perdido'})).code,409);
  assert.equal((await one("SELECT count(*) n FROM lead_registos WHERE corpo='Contactado'")).n,1);
  await verify(1);
});
test('J13 • NIF preexistente nunca é ligado',async()=>{
  const {b,send,mk,one}=await base(true);
  const c=await mk();
  assert.equal((await send(b)).code,409);
  assert.equal((await one('SELECT cliente FROM leads')).cliente,null);
  assert.equal((await one('SELECT id FROM clientes')).id,c.id);
  assert.equal((await one('SELECT count(*) n FROM clientes')).n,1);
});
