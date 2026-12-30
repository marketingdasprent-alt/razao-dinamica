const fs=require('fs'),c=require('crypto');const m=require(process.argv[2]).ficheiros;const raiz=process.argv[3];
let ok=0,dif=[],falta=[],ign=0;for(const[k,h]of Object.entries(m)){if(k.startsWith('tests/')){ign++;continue}const p=raiz+'/'+k;if(!fs.existsSync(p)){falta.push(k);continue}const x=c.createHash('sha256').update(fs.readFileSync(p)).digest('hex');x===h?ok++:dif.push(k)}
console.log({ok,dif,falta,testes_ignorados:ign});
