// RD-EXCELLENCE-002 v11 RC2: comportamento no worker (D1 em memória) e regressões de fonte dos achados da revisão UX final.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ambiente, pedido, falha, confirmar } from './_helpers.mjs';
import { tratar } from '../worker/index.mjs';

const app = readFileSync(new URL('../backoffice/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../backoffice/styles.css', import.meta.url), 'utf8');
const post = (env, ck, c, b) => tratar(pedido('POST', c, b, ck), env);
const get = (env, ck, c) => tratar(pedido('GET', c, null, ck), env);

test('F-E RC2: tarefa editada devolve atualizadaEm posterior à criação e horas devolvem registadoEm', async () => {
  const { env, ck, ids, mk } = await ambiente(); const c = await mk();
  const id = 'A-' + crypto.randomUUID();
  const cr = await post(env, ck.sg, '/api/tarefas', { acao: 'criar', id, client: c.id, title: 'Tarefa RC2', owner: ids.cc1, priority: 'Normal', due: '2026-12-31' });
  const t = (await cr.json()).tarefa;
  assert.ok(t.criadaEm && t.atualizadaEm, 'traz as duas datas');
  await new Promise((r) => setTimeout(r, 5));
  const ed = await post(env, ck.sg, '/api/tarefas', { acao: 'editar', id, versao: t.versao, title: 'Tarefa RC2 editada', priority: 'Alta' });
  assert.ok(ed.status < 300);
  const t2 = (await ed.json()).tarefa;
  assert.ok(t2.atualizadaEm > t2.criadaEm, 'a edição avança atualizadaEm');
  const h = await post(env, ck.sg, '/api/horas', { id: 'H-' + crypto.randomUUID(), client: c.id, task: id, activity: 'Outra', seconds: 600, date: new Date().toISOString().slice(0, 10), note: 'rc2' });
  assert.ok(h.status < 300, 'regista horas');
  assert.ok((await h.json()).registo.registadoEm, 'o registo traz a hora em que foi registado');
});

test('F-E RC2: a ficha mostra edição de tarefa e usa a hora de registo das horas', () => {
  assert.match(app, /'Tarefa atualizada: '/);
  assert.match(app, /h\.registadoEm \? new Date\(h\.registadoEm\) : h\.date/);
});

test('F-I RC2: cronómetro ativo na lista de tarefas não alarga a tabela', () => {
  assert.match(app, /class="crono-run" data-a-crono-caixa/);
  assert.match(css, /\.crono-run \.timer-face \{[^}]*font-size: 16px/);
  assert.match(css, /\.dt td:has\(> \.crono-run\) \{ white-space: normal/);
});

test('Cliente no resumo de erros RC2: texto que não é cliente da lista invalida o campo', () => {
  assert.match(app, /input\.setCustomValidity\(input\.value\.trim\(\) && !c \? 'escolha um cliente da lista\.' : ''\)/);
});

test('Redirecionamentos RC2: aviso permanente na página e filtro ?cliente= inválido assinalado', () => {
  // Módulos por concluir já não redirecionam: abrem uma prévia "em construção" (sem funções nem dados).
  assert.match(app, /Módulo ainda não disponível/);
  assert.match(app, /data-aviso-pagina/);
  assert.match(app, /O cliente indicado no endereço não existe ou não está na sua carteira/);
});

test('AF2 RC2: prazos por confirmar ordenam depois dos confirmados sem mexer nos filtros', () => {
  assert.match(app, /it\.regime \? 2 : it\.porValidar \? 4 : 3/);
  const perfis = readFileSync(new URL('../backoffice/perfis.js', import.meta.url), 'utf8');
  assert.match(perfis, /if \(f === 'atraso'\) return it\.atraso \|\| d < 0 && !it\.porValidar;/);
});

test('Cofre RC2: sem reconfirmação o servidor continua a recusar; o cliente reconfirma antes do pedido', async () => {
  const { env, ck } = await ambiente();
  assert.equal(await falha(get(env, ck.sg, '/api/cofre/utilizadores?ids=u_x')), 403, 'a exigência do servidor mantém-se');
  assert.match(app, /antesReaut \? reautenticarC1\(\) : Promise\.resolve\(\)/);
});

test('Alvos RC2: topo a 360 e caixas do Mapa com alvo mínimo de 24 px', () => {
  assert.match(css, /@media \(max-width: 420px\) \{ \.topbar \{ gap: 4px; \}/);
  assert.match(css, /\.toolbar input\[type="checkbox"\] \{ width: 24px; height: 24px; flex: none; \}/);
});
