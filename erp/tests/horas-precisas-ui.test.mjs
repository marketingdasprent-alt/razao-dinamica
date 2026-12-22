import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../backoffice/app.js',import.meta.url),'utf8');
test('registos e totais mostram segundos e milissegundos sem arredondar minutos',()=>{
 const body=source.match(/const fmtHM = (.*);\r?\n/)[1];
 const fmt=vm.runInNewContext('('+body+')');
 assert.match(fmt(0.25),/0,25 s$/);
 assert.match(fmt(24),/00 min 24 s$/);
 assert.match(fmt(102),/01 min 42 s$/);
 assert.match(fmt(60.25),/01 min 0,25 s$/);
});
test('aviso explícito no cronómetro e nas duas vistas de horas',()=>{
 const aviso='O tempo das obrigações fica registado por cliente e atividade. A obrigação e o período não são identificados no registo de horas.';
 assert.equal(source.split(aviso).length-1,3);
 assert.match(source,/const hm = h.seconds \+ 's'/);
});
