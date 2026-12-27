import { readFileSync, existsSync } from 'node:fs'; import { createHash } from 'node:crypto';
const M = process.argv[2], RAIZ = 'C:/dev/razao-dinamica/erp/';
const m = JSON.parse(readFileSync(M,'utf8')); let bad=0, falta=0, n=0;
for (const [f,h] of Object.entries(m.ficheiros)) { n++; if(!existsSync(RAIZ+f)){falta++;console.log('FALTA',f);continue;} const x=createHash('sha256').update(readFileSync(RAIZ+f)).digest('hex'); if(x!==h){bad++;console.log('DIFERE',f);} }
console.log('manifesto',m.candidato,'ficheiros',n,'total_declarado',m.total_ficheiros,'diferem',bad,'em falta',falta);
// delta == repositório
import { readdirSync, statSync } from 'node:fs';
const D = M.replace('MANIFESTO.json','delta/'); let dd=0, dn=0;
(function w(p){for(const e of readdirSync(p)){const q=p+e;if(statSync(q).isDirectory())w(q+'/');else{dn++;const rel=q.slice(D.length);const a=createHash('sha256').update(readFileSync(q)).digest('hex');const b=createHash('sha256').update(readFileSync(RAIZ+rel)).digest('hex');if(a!==b){dd++;console.log('DELTA!=REPO',rel)}}}})(D);
console.log('delta ficheiros',dn,'diferem do repo',dd);
