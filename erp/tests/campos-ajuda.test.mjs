import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// O módulo de browser é carregado isoladamente sem DOM para testar o catálogo.
import vm from 'node:vm';
const box = { module: { exports: {} } };
vm.runInNewContext(readFileSync(new URL('../backoffice/campos-ajuda.js', import.meta.url), 'utf8'), box);
const { explicar } = box.module.exports;
test('campos estáticos da aplicação têm explicação própria', () => {
  const source = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');
  const nomes = [...source.matchAll(/<label[^>]*>([^<$]+)</g)].map((m) => m[1].trim()).filter((n) => !n.includes("' +"));
  nomes.push(...[...source.matchAll(/(?:input|select)\('[^']+', '([^']+)'/g)].map((m) => m[1]));
  const semAjuda = [...new Set(nomes.filter((n) => !['Campo de texto', 'Campo com erro'].includes(n) && !explicar(n)))];
  assert.deepEqual(semAjuda, []);
});
test('explicações distinguem tempo, período, cliente, tarefa e comprovativo', () => {
  assert.match(explicar('Duração (1:30 ou 1,5 horas)'), /Exclua as pausas/);
  assert.match(explicar('Tarefa (opcional)'), /suas tarefas gravadas e ainda abertas/);
  assert.match(explicar('Período'), /diferente do mês do prazo/);
  assert.notEqual(explicar('Cliente'), explicar('Tarefa'));
  assert.match(explicar('Número do comprovativo'), /Não substitui o documento/);
});
