const a=require(process.argv[2]).ficheiros,b=require(process.argv[3]).ficheiros;
const d=[];for(const k of new Set([...Object.keys(a),...Object.keys(b)]))if(a[k]!==b[k])d.push(k+(a[k]?'':' (novo)')+(b[k]?'':' (removido)'));
console.log('v9',Object.keys(a).length,'v10',Object.keys(b).length,'diferem',d);
