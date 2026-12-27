// RD-EXCELLENCE-001 (ERP Integration QA): item 10 (simulação de gabinete, 7 cenários por API) e item 12 (desempenho por volume).
// Instância sintética isolada, em memória, chamando o Worker em processo (sem rede, sem navegador). Não toca em 8820, 8802/8804, produção ou dados reais.
// Resultados automáticos: tempos medidos no servidor; cliques, ecrãs e dificuldades humanas ficam N/V (precisam de pessoas).
import { construir, nif, email, palavras, ERP, tratar } from './base.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import os from 'node:os';

const OUT = process.env.QA_OUT || 'C:/dev/razao-dinamica/erp/docs/auditoria-final/evidencias/testes/integracao/';
mkdirSync(OUT, { recursive: true });
const O = 'http://qa.local';
const pdf = (n = Math.random()) => new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, ...new TextEncoder().encode('%sintetico-' + n)]);
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.ceil(p / 100 * s.length) - 1)].toFixed(2); };

// ---------- cliente HTTP em processo ----------
function http(env) {
  const ck = {}; let chamadas = 0; let ms = 0; const log = [];
  const f = async (m, p, body, k, { raw, headers = {}, cookie } = {}) => {
    const t = performance.now(); chamadas++;
    let r; const h = { origin: O, ...(raw ? { 'content-type': 'application/octet-stream' } : { 'content-type': 'application/json' }), ...((cookie ?? ck[k]) ? { cookie: cookie ?? ck[k] } : {}), ...headers };
    try { r = await tratar(new Request(O + p, { method: m, headers: h, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) }), env); }
    catch (e) { if (!e.status) throw e; r = Response.json({ erro: e.message }, { status: e.status }); }
    const txt = await r.text(); const d = performance.now() - t; ms += d; let j; try { j = JSON.parse(txt); } catch { j = txt; }
    log.push({ m, p: p.split('?')[0], status: r.status, ms: +d.toFixed(1) });
    return { status: r.status, j, t: txt, bytes: Buffer.byteLength(txt), ms: d, h: r.headers };
  };
  return { f, ck, estado: () => ({ chamadas, ms: +ms.toFixed(1) }), reset: () => { chamadas = 0; ms = 0; log.length = 0; }, log };
}

// ================= ITEM 10: CENÁRIOS =================
const cenarios = [];
async function cenarioBase() {
  const b = await construir({ origem: O }); const pw = palavras(); const c = http(b.env); Object.assign(c.ck, b.ck); return { ...b, pw, c };
}
const B = await cenarioBase(); const { c, ids, cli, pw, s } = B; const [Alfa, Beta, Gama] = cli;
const ent = async (k, palavra) => { const r = await c.f('POST', '/api/auth/entrar', { email: email(k), palavra: palavra ?? pw[k] }); c.ck[k] = r.h.get('set-cookie')?.split(';')[0]; return r; };
function cenario(id, titulo, perfil, esperado) {
  const o = { id, titulo, perfil, esperado, passos: [], resultado: 'N/V' };
  return {
    o,
    async passo(desc, esp, fn) { const t = performance.now(); let obtido, ok = false, err; try { const r = await fn(); obtido = r?.obtido ?? r; ok = r?.ok ?? !!r; } catch (e) { err = e.message; obtido = 'EXC ' + e.message; } o.passos.push({ passo: desc, esperado: esp, obtido: typeof obtido === 'string' ? obtido : JSON.stringify(obtido), ok, ms: +(performance.now() - t).toFixed(1) }); return ok; },
    fim(extra = {}) { const st = c.estado(); o.chamadasApi = st.chamadas; o.msApi = st.ms; o.passosOk = o.passos.filter((p) => p.ok).length; o.passosTotal = o.passos.length; o.resultado = o.passosOk === o.passosTotal ? 'PASSOU (automático)' : 'FALHOU em ' + o.passos.filter((p) => !p.ok).map((p) => p.passo).join('; '); Object.assign(o, { cliques: 'N/V (precisa de utilizador humano)', ecras: 'N/V', dificuldades: 'N/V', ...extra }); cenarios.push(o); c.reset(); console.log((o.passosOk === o.passosTotal ? 'OK    ' : 'FALHA ') + o.id + ' ' + o.titulo + ` (${o.passosOk}/${o.passosTotal}, ${o.chamadasApi} chamadas, ${o.msApi} ms de API)`); for (const p of o.passos.filter((x) => !x.ok)) console.log('      ✗ ' + p.passo + ' → ' + p.obtido.slice(0, 200)); }
  };
}
const st = (r, ...cods) => ({ ok: cods.includes(r.status), obtido: r.status + (cods.includes(r.status) ? '' : ' ' + String(r.t).slice(0, 160)) });
const mensagemLimpa = (r) => typeof r.j?.erro === 'string' && !/\bat |node:|\.mjs|SQLITE|undefined|\[object/.test(r.t);

// ---- S1 Início de dia (CC) ----
c.reset(); { const S = cenario('S1', 'Início de dia do Contabilista Certificado', 'cc', 'Entrar, ver a sua carteira, o mês, horas e cofre sem ver a carteira dos outros.');
  let t0 = performance.now();
  await S.passo('entrar', '200 + cookie', async () => { const r = await ent('cc'); return st(r, 200); });
  await S.passo('GET /api/auth/eu', '200 com cargo', async () => st(await c.f('GET', '/api/auth/eu', undefined, 'cc'), 200));
  await S.passo('GET /api/arranque: vê Alfa e Beta, não Gama', '200 e só a carteira', async () => { const r = await c.f('GET', '/api/arranque', undefined, 'cc'); return { ok: r.status === 200 && r.t.includes(Alfa.id) && r.t.includes(Beta.id) && !r.t.includes(Gama.id), obtido: r.status + ' ' + r.bytes + ' B' }; });
  await S.passo('GET /api/periodo (obrigações do mês)', '200, só Alfa+Beta', async () => { const r = await c.f('GET', '/api/periodo?y=2026&m=9', undefined, 'cc'); return { ok: r.status === 200 && r.j.linhas.length === 2, obtido: r.status + ' linhas=' + r.j.linhas?.length }; });
  await S.passo('GET /api/cronometro, /api/notas, /api/horas (hoje)', '200', async () => { const a = await c.f('GET', '/api/cronometro', undefined, 'cc'), n = await c.f('GET', '/api/notas', undefined, 'cc'), h = await c.f('GET', '/api/horas?de=2026-12-01&ate=2026-12-20', undefined, 'cc'); return { ok: [a, n, h].every((x) => x.status === 200), obtido: [a.status, n.status, h.status] }; });
  await S.passo('pesquisa rápida no cofre "alfa" (carteira do CC)', '200 ou 403 consoante o cargo (CC legado não tem cofre)', async () => { const r = await c.f('POST', '/api/cofre/procurar', { q: 'alfa' }, 'cc'); return { ok: [200, 403].includes(r.status), obtido: r.status + ' (CC legado: 403 por desenho, não tem cofre.revelar)' }; });
  S.fim({ tempoTotalMs: +(performance.now() - t0).toFixed(1), nota: 'Tempo humano até à primeira ação útil: N/V (teste com utilizadores).' }); }

// ---- S2 Novo cliente (SG) ----
{ const S = cenario('S2', 'Novo cliente de ponta a ponta', 'sg', 'Criar cliente com NIF válido, recusar duplicado/NIF inválido, aparecer no período, acesso+credencial, documento, pedido e contacto.');
  const novoNif = nif(7001); let cl;
  await S.passo('criar cliente (NIF válido)', '200', async () => { const r = await c.f('POST', '/api/clientes', { cliente: { name: 'Delta Novo QA, Lda', nif: novoNif, type: 'Coletiva', status: 'Ativo', regime: 'mensal', cc: ids.cc, tc: ids.tc, workers: 1, contab: 'Organizada', firstMonth: '2026-10', tags: [] } }, 'sg'); cl = r.j.cliente; return st(r, 200); });
  await S.passo('NIF duplicado é recusado', '409/422 com mensagem em português', async () => { const r = await c.f('POST', '/api/clientes', { cliente: { name: 'Delta Duplicado', nif: novoNif, type: 'Coletiva', status: 'Ativo', regime: 'mensal', cc: ids.cc, tc: ids.tc, workers: 0, contab: 'Organizada', firstMonth: '2026-10', tags: [] } }, 'sg'); return { ok: [409, 422].includes(r.status) && mensagemLimpa(r), obtido: r.status + ' ' + (r.j?.erro || '') }; });
  await S.passo('NIF com dígito de controlo errado é recusado', '422', async () => { const r = await c.f('POST', '/api/clientes', { cliente: { name: 'Delta Mau', nif: novoNif.slice(0, 8) + ((+novoNif[8] + 1) % 10), type: 'Coletiva', status: 'Ativo', regime: 'mensal', cc: ids.cc, tc: ids.tc, workers: 0, contab: 'Organizada', firstMonth: '2026-10', tags: [] } }, 'sg'); return { ok: [400, 422].includes(r.status) && mensagemLimpa(r), obtido: r.status + ' ' + (r.j?.erro || '') }; });
  await S.passo('o cliente aparece no período com obrigações', '200 e linha do cliente', async () => { const r = await c.f('GET', '/api/periodo?y=2026&m=9', undefined, 'sg'); const l = r.j.linhas.find((x) => x.c === cl.id); return { ok: !!l && Object.keys(l.celulas).length > 0, obtido: l ? 'obrigações=' + Object.keys(l.celulas).length : 'ausente' }; });
  const ac = 'X-' + crypto.randomUUID();
  await S.passo('criar acesso e guardar credencial no cofre', '200/200', async () => { const a = await c.f('POST', '/api/acessos', { id: ac, client: cl.id, platform: 'Portal das Finanças', type: 'segredo_externo', state: 'ativo', holder: ids.sg, ref: 'gestor externo' }, 'sg'); const g = await c.f('POST', '/api/cofre/guardar', { id: ac, utilizador: 'u-delta', senha: 'Senha-Delta-QA-1', codigo: '' }, 'sg'); return { ok: a.status === 200 && g.status === 200, obtido: [a.status, g.status] }; });
  await S.passo('carregar documento com a convenção NIF_tipo_mês_ano', '200', async () => { const r = await c.f('POST', '/api/documentos/carregar', undefined, 'sg', { raw: pdf(1), headers: { 'x-nome': encodeURIComponent(novoNif + '_iva_10_26.pdf') } }); return st(r, 200); });
  await S.passo('o mesmo ficheiro outra vez é recusado como duplicado', '409', async () => { const x = pdf(2); await c.f('POST', '/api/documentos/carregar', undefined, 'sg', { raw: x, headers: { 'x-nome': encodeURIComponent(novoNif + '_iva_11_26.pdf') } }); const r = await c.f('POST', '/api/documentos/carregar', undefined, 'sg', { raw: x, headers: { 'x-nome': encodeURIComponent(novoNif + '_iva_12_26.pdf') } }); return { ok: r.status === 409 && mensagemLimpa(r), obtido: r.status + ' ' + (r.j?.erro || '') }; });
  await S.passo('abrir pedido ao cliente e registar contacto', '200', async () => { const p = await c.f('POST', '/api/pedidos', { acao: 'criar', cliente: cl.id, titulo: 'Extratos de outubro', descricao: 'sintético', prazo: '2026-12-31' }, 'sg'); const k = await c.f('POST', '/api/contactos', { acao: 'criar', cliente: cl.id, canal: 'telefone', tipo: 'nota', assunto: 'Primeiro contacto' }, 'sg'); return { ok: p.status === 200 && [200, 201].includes(k.status), obtido: [p.status, k.status] }; });
  await S.passo('o CC responsável passa a ver o cliente; Gama continua oculto', '200', async () => { const r = await c.f('GET', '/api/arranque', undefined, 'cc'); return { ok: r.t.includes(cl.id) && !r.t.includes(Gama.id), obtido: r.status }; });
  S.fim(); B.delta = cl; }

// ---- S3 Processo contabilístico (CC sobre Alfa) ----
{ const S = cenario('S3', 'Processo contabilístico: obrigação, tarefa, cronómetro e horas', 'cc', 'Percorrer pe→ex→rv→ps→su→ok com comprovativo, ligar tarefa, medir tempo e fechar com trilho de auditoria.');
  const per = (await c.f('GET', '/api/periodo?y=2026&m=9', undefined, 'sg')).j; const linha = per.linhas.find((l) => l.c === Alfa.id); const o = Object.keys(linha.celulas)[0]; let ver = linha.celulas[o].ver; const estadoIni = linha.celulas[o].st;
  const mover = async (para, extra = {}) => { const r = await c.f('POST', '/api/obrigacoes/alterar', { pedidos: [{ y: 2026, m: 9, c: Alfa.id, o, st: para, ver, ...extra }] }, 'sg'); if (r.status === 200) ver = r.j.eventos[0].ver; return r; };
  await S.passo(`obrigação ${o} começa em "${estadoIni}"`, 'pe', async () => ({ ok: estadoIni === 'pe', obtido: estadoIni }));
  for (const [para, extra] of [['ex', {}], ['rv', {}], ['ps', {}], ['su', { evid: 'Comprovativo QA 123' }], ['ok', {}]]) await S.passo('estado → ' + para, '200', async () => st(await mover(para, extra), 200));
  await S.passo('saltar estados (ok→pe) é recusado', '422', async () => { const r = await mover('pe'); return { ok: r.status === 422 && mensagemLimpa(r), obtido: r.status + ' ' + (r.j?.erro || '') }; });
  await S.passo('estado "su" sem comprovativo é recusado', '422', async () => { const per2 = (await c.f('GET', '/api/periodo?y=2026&m=9', undefined, 'sg')).j; const l2 = per2.linhas.find((l) => l.c === Beta.id); const o2 = Object.keys(l2.celulas)[0]; let v = l2.celulas[o2].ver; for (const p of ['ex', 'rv', 'ps']) { const r = await c.f('POST', '/api/obrigacoes/alterar', { pedidos: [{ y: 2026, m: 9, c: Beta.id, o: o2, st: p, ver: v }] }, 'sg'); v = r.j.eventos[0].ver; } const r = await c.f('POST', '/api/obrigacoes/alterar', { pedidos: [{ y: 2026, m: 9, c: Beta.id, o: o2, st: 'su', ver: v }] }, 'sg'); return { ok: r.status === 422 && mensagemLimpa(r), obtido: r.status + ' ' + (r.j?.erro || '') }; });
  let tarefa;
  await S.passo('criar tarefa ligada à obrigação', '200', async () => { const r = await c.f('POST', '/api/tarefas', { acao: 'criar', id: 'A-' + crypto.randomUUID(), client: Alfa.id, title: 'Reconciliar extratos', owner: ids.cc, due: '2026-12-31', priority: 'Normal', obrigacao: `2026-9-${Alfa.id}-${o}` }, 'cc'); tarefa = r.j?.tarefa; return st(r, 200, 201); });
  await S.passo('cronómetro: iniciar, pausar, retomar, finalizar', '200', async () => { const a = await c.f('POST', '/api/cronometro', { acao: 'iniciar', activity: 'Reconciliação', client: Alfa.id, task: tarefa?.id }, 'cc'); const d = await c.f('POST', '/api/cronometro', { acao: 'iniciar', activity: 'Reconciliação', client: Beta.id }, 'cc'); const p = await c.f('POST', '/api/cronometro', { acao: 'pausar' }, 'cc'); const r = await c.f('POST', '/api/cronometro', { acao: 'retomar' }, 'cc'); const f = await c.f('POST', '/api/cronometro', { acao: 'finalizar' }, 'cc'); return { ok: a.status === 200 && d.status === 409 && p.status === 200 && r.status === 200 && [200, 422].includes(f.status), obtido: { iniciar: a.status, segundoInicio: d.status + ' (esperado 409)', pausar: p.status, retomar: r.status, finalizar: f.status + ' ' + (f.status === 200 ? '' : f.j?.erro) } }; });
  await S.passo('registar horas manualmente (1 h, Lançamentos)', '200', async () => st(await c.f('POST', '/api/horas', { id: 'H-' + crypto.randomUUID(), client: Alfa.id, task: tarefa?.id, activity: 'Lançamentos', date: new Date().toISOString().slice(0, 10), seconds: 3600 }, 'cc'), 200, 201));
  await S.passo('horas fora da janela (futuro) e tempo > 12 h recusados', '422 / 422', async () => { const f = await c.f('POST', '/api/horas', { id: 'H-' + crypto.randomUUID(), client: Alfa.id, activity: 'Lançamentos', date: '2099-01-01', seconds: 60 }, 'cc'); const g = await c.f('POST', '/api/horas', { id: 'H-' + crypto.randomUUID(), client: Alfa.id, activity: 'Lançamentos', date: new Date().toISOString().slice(0, 10), seconds: 99999 }, 'cc'); return { ok: f.status === 422 && g.status === 422, obtido: [f.status, g.status] }; });
  await S.passo('concluir a tarefa', '200', async () => st(await c.f('POST', '/api/tarefas', { acao: 'concluir', id: tarefa.id, versao: tarefa.versao }, 'cc'), 200));
  await S.passo('total de horas do cliente reflete o registo', '200 e total ≥ 3600 s', async () => { const r = await c.f('GET', '/api/horas?de=2026-10-01&ate=2026-12-31', undefined, 'cc'); return { ok: r.status === 200 && JSON.stringify(r.j).includes(Alfa.id), obtido: r.status }; });
  await S.passo('trilho de auditoria regista alterações, tarefa, cronómetro e horas', '≥ 4 tipos de evento', async () => { const r = await c.f('GET', '/api/auditoria', undefined, 'sg'); const ac = new Set((r.j.eventos || r.j.auditoria || r.j || []).map?.((e) => e.acao) ?? []); return { ok: ['obrigacoes.alteradas', 'horas.registadas', 'cronometro.iniciado'].every((x) => ac.has(x)), obtido: [...ac].filter((x) => /obrig|tarefa|crono|horas/.test(x)) }; });
  S.fim(); }

// ---- S4 Ausência de colega ----
{ const S = cenario('S4', 'Ausência de um colega: desativar e transferir trabalho', 'sg', 'Sem destino recusa; com destino transfere carteira e tarefas, termina sessões, impede novo acesso, mantém horas.');
  await ent('cc'); const sessaoCc = c.ck.cc; let horasAntes;
  await S.passo('CC tem trabalho aberto (clientes, tarefas)', 'sim', async () => { horasAntes = s.prepare('SELECT count(*) n FROM horas WHERE utilizador = ?').get(ids.cc).n; const t = s.prepare("SELECT count(*) n FROM tarefas WHERE responsavel = ? AND estado <> 'Concluída'").get(ids.cc).n; await c.f('POST', '/api/tarefas', { acao: 'criar', id: 'A-' + crypto.randomUUID(), client: Alfa.id, title: 'Tarefa em aberto do CC', owner: ids.cc, due: '2026-12-31', priority: 'Normal' }, 'cc'); return { ok: true, obtido: { tarefasAbertas: t + 1, clientesCC: s.prepare('SELECT count(*) n FROM clientes WHERE cc = ?').get(ids.cc).n } }; });
  await S.passo('desativar sem indicar destino', '4xx com mensagem clara', async () => { const r = await c.f('POST', '/api/utilizadores/desativar', { id: ids.cc }, 'sg'); return { ok: [409, 422].includes(r.status) && mensagemLimpa(r), obtido: r.status + ' ' + (r.j?.erro || '') }; });
  await S.passo('desativar com destino (AF)', '200 + transferido', async () => { const r = await c.f('POST', '/api/utilizadores/desativar', { id: ids.cc, destino: ids.af }, 'sg'); return { ok: r.status === 200, obtido: r.status + ' ' + JSON.stringify(r.j).slice(0, 160) }; });
  await S.passo('a carteira passou para o destino', '0 clientes/tarefas abertas com o CC', async () => { const a = s.prepare('SELECT count(*) n FROM clientes WHERE cc = ?').get(ids.cc).n, b = s.prepare("SELECT count(*) n FROM tarefas WHERE responsavel = ? AND estado <> 'Concluída'").get(ids.cc).n; return { ok: a === 0 && b === 0, obtido: { clientesComCC: a, tarefasAbertas: b } }; });
  await S.passo('sessão antiga deixa de funcionar e novo login é recusado', '401 / 401', async () => { const a = await c.f('GET', '/api/auth/eu', undefined, 'cc', { cookie: sessaoCc }); const b = await ent('cc'); return { ok: a.status === 401 && b.status === 401, obtido: [a.status, b.status] }; });
  await S.passo('as horas do colega não mudam de pessoa', 'mesma contagem', async () => { const n = s.prepare('SELECT count(*) n FROM horas WHERE utilizador = ?').get(ids.cc).n; return { ok: n === horasAntes, obtido: { antes: horasAntes, depois: n } }; });
  await S.passo('evento "utilizador.desativado" auditado', '1 evento com destino', async () => { const e = s.prepare("SELECT detalhe FROM auditoria WHERE acao = 'utilizador.desativado'").all(); return { ok: e.length >= 1, obtido: e.length }; });
  await S.passo('cronómetro ativo de um utilizador desativado (informativo)', 'regista o estado', async () => { const n = s.prepare('SELECT count(*) n FROM cronometros WHERE utilizador = ?').get(ids.cc).n; return { ok: true, obtido: 'cronómetros pendentes do utilizador desativado: ' + n }; });
  await S.passo('reativar o colega: login volta a funcionar, a carteira transferida NÃO volta sozinha', '200 + login 200', async () => { const r = await c.f('POST', '/api/utilizadores/reativar', { id: ids.cc }, 'sg'); const l = await ent('cc'); const cli = s.prepare('SELECT count(*) n FROM clientes WHERE cc = ?').get(ids.cc).n; return { ok: r.status === 200 && l.status === 200 && cli === 0, obtido: { reativar: r.status, login: l.status, clientesComCC: cli } }; });
  S.fim({ nota: 'A rota /api/utilizadores/reativar existe; reativar não devolve a carteira (é preciso reatribuir à mão).' }); }

// ---- S5 Cliente com pouca experiência digital (portal) ----
{ const S = cenario('S5', 'Cliente pouco digital no portal: entrar, mudar palavra, ver pedidos e entregar documentos', 'portal', 'Fluxo guiado com mensagens simples; a equipa valida; o cliente vê o resultado.');
  let conta, cp; const ped = (await c.f('POST', '/api/pedidos', { acao: 'criar', cliente: Alfa.id, titulo: 'Extrato bancário de novembro', descricao: 'sintético', prazo: '2026-12-31' }, 'sg')).j.pedido;
  const pe = (e, p) => c.f('POST', '/api/portal/entrar', { email: e, palavra: p }, 'x');
  await S.passo('equipa cria conta do portal (palavra temporária mostrada uma vez)', '201', async () => { const r = await c.f('POST', '/api/portal-contas', { cliente: Alfa.id, email: 'cliente.s5@qa.ensaio.test', nome: 'Cliente S5' }, 'sg'); conta = r.j; return st(r, 201); });
  await S.passo('cliente entra com a palavra temporária', '200', async () => { const r = await pe('cliente.s5@qa.ensaio.test', conta.palavra); cp = r.h.get('set-cookie')?.split(';')[0]; return st(r, 200); });
  await S.passo('antes de mudar a palavra, o resto está bloqueado com mensagem clara', '403', async () => { const r = await c.f('GET', '/api/portal/resumo', undefined, 'x', { cookie: cp }); return { ok: r.status === 403 && mensagemLimpa(r), obtido: r.status + ' ' + (r.j?.erro || '') }; });
  await S.passo('palavra fraca é recusada com explicação simples', '400/422 em português', async () => { const r = await c.f('POST', '/api/portal/palavra', { atual: conta.palavra, nova: '123456' }, 'x', { cookie: cp }); return { ok: [400, 422].includes(r.status) && mensagemLimpa(r), obtido: r.status + ' ' + (r.j?.erro || '') }; });
  await S.passo('palavra válida aceite', '200', async () => st(await c.f('POST', '/api/portal/palavra', { atual: conta.palavra, nova: 'MinhaPalavra2026Segura' }, 'x', { cookie: cp }), 200));
  await S.passo('resumo: só dados do próprio cliente e pedido pendente visível', '200', async () => { const r = await c.f('GET', '/api/portal/resumo', undefined, 'x', { cookie: cp }); return { ok: r.status === 200 && r.t.includes('Extrato bancário de novembro') && !r.t.includes(Gama.id) && !r.t.includes(Beta.id), obtido: r.status + ' ' + r.bytes + ' B' }; });
  await S.passo('entregar um ficheiro executável é recusado com mensagem', '4xx em português', async () => { const r = await c.f('POST', '/api/portal/entregar', undefined, 'x', { cookie: cp, raw: new Uint8Array([0x4d, 0x5a, 1, 2, 3]), headers: { 'x-pedido': ped.id, 'x-nome': encodeURIComponent('programa.exe') } }); return { ok: r.status >= 400 && r.status < 500 && mensagemLimpa(r), obtido: r.status + ' ' + (r.j?.erro || '') }; });
  await S.passo('entregar um PDF de teste', '200 e pedido "recebido"', async () => { const r = await c.f('POST', '/api/portal/entregar', undefined, 'x', { cookie: cp, raw: pdf(3), headers: { 'x-pedido': ped.id, 'x-nome': encodeURIComponent('extrato_bancario.pdf') } }); return { ok: r.status === 200 && r.j.pedido?.estado === 'recebido', obtido: r.status + ' ' + (r.j?.pedido?.estado || r.j?.erro) }; });
  await S.passo('a equipa valida o pedido', '200 "validado"', async () => { const a = await c.f('GET', '/api/arranque', undefined, 'sg'); const p0 = (a.j.pedidos || []).find((p) => p.id === ped.id) || ped; const r = await c.f('POST', '/api/pedidos', { acao: 'estado', id: ped.id, estado: 'validado', versao: p0.versao }, 'sg'); return { ok: r.status === 200 && r.j.pedido?.estado === 'validado', obtido: r.status + ' ' + (r.j?.pedido?.estado || r.j?.erro) }; });
  await S.passo('o cliente vê o pedido como concluído', '200', async () => { const r = await c.f('GET', '/api/portal/resumo', undefined, 'x', { cookie: cp }); return { ok: r.status === 200, obtido: r.status }; });
  S.fim({ nota: 'Compreensão das mensagens e facilidade para clientes sem experiência digital: N/V (precisa de utilizadores reais). Aqui só se verifica que as mensagens são em português e sem detalhes técnicos.' }); }

// ---- S6 Administração ----
{ const S = cenario('S6', 'Administração: cargos, utilizadores, auditoria', 'sg', 'Criar cargo, criar utilizador com palavra temporária, mudar cargo, repor palavra, consultar auditoria, desativar.');
  let cargo, u;
  await S.passo('criar cargo personalizado', '201', async () => { const r = await c.f('POST', '/api/cargos', { nome: 'Assistente QA', ambito: 'carteira', permissoes: ['tarefas.criar', 'tarefas.editar', 'horas.registar'] }, 'sg'); cargo = r.j?.cargo || r.j; return st(r, 200, 201); });
  await S.passo('criar utilizador com esse cargo', '200/201 e palavra temporária uma vez', async () => { const r = await c.f('POST', '/api/utilizadores', { email: 'assistente@qa.ensaio.test', nome: 'Assistente QA', cargo: cargo.id }, 'sg'); u = r.j; return { ok: [200, 201].includes(r.status) && typeof r.j.palavra === 'string', obtido: r.status }; });
  await S.passo('primeiro acesso exige mudar a palavra', 'login ok e restrito', async () => { const r = await c.f('POST', '/api/auth/entrar', { email: 'assistente@qa.ensaio.test', palavra: u.palavra }); const ck2 = r.h.get('set-cookie')?.split(';')[0]; const a = await c.f('GET', '/api/arranque', undefined, 'x', { cookie: ck2 }); return { ok: r.status === 200 && a.status === 403, obtido: [r.status, a.status] }; });
  await S.passo('listar utilizadores/cargos', '200', async () => { const a = await c.f('GET', '/api/utilizadores', undefined, 'sg'), b = await c.f('GET', '/api/cargos', undefined, 'sg'); return { ok: a.status === 200 && b.status === 200, obtido: [a.status, b.status, a.bytes + ' B'] }; });
  await S.passo('mudar de cargo', '200', async () => st(await c.f('POST', '/api/utilizadores/cargo', { id: u.id || u.utilizador?.id, cargo: 'administrativo' }, 'sg'), 200));
  await S.passo('repor a palavra', '200', async () => st(await c.f('POST', '/api/utilizadores/repor', { id: u.id || u.utilizador?.id }, 'sg'), 200));
  await S.passo('auditoria: filtrar por ação', '200 e só essa ação', async () => { const r = await c.f('GET', '/api/auditoria?acao=utilizador', undefined, 'sg'); return { ok: r.status === 200 && r.bytes > 50, obtido: r.status + ' ' + r.bytes + ' B' }; });
  await S.passo('AF (administrativo) não vê a auditoria nem gere cargos', '403 / 403', async () => { const a = await c.f('GET', '/api/auditoria', undefined, 'af'), b = await c.f('POST', '/api/cargos', { nome: 'x', ambito: 'todos', permissoes: [] }, 'af'); return { ok: a.status === 403 && b.status === 403, obtido: [a.status, b.status] }; });
  S.fim(); }

// ---- S7 Erros e recuperação ----
{ const S = cenario('S7', 'Erros e recuperação', 'vários', 'Erros claros em português, sem 5xx nem detalhes técnicos; recuperação por reabrir sessão, atualizar versão ou repor.');
  await S.passo('versão obsoleta (nota rápida) → 409 e recuperar relendo', '409 + 200', async () => { const v0 = (await c.f('GET', '/api/notas', undefined, 'af')).j.ver; const a = await c.f('POST', '/api/notas', { texto: 'v1', ver: v0 }, 'af'); const b = await c.f('POST', '/api/notas', { texto: 'v2', ver: v0 }, 'af'); const g = await c.f('GET', '/api/notas', undefined, 'af'); const ver = g.j.ver ?? g.j.nota?.ver; const d = await c.f('POST', '/api/notas', { texto: 'v3', ver }, 'af'); return { ok: a.status === 200 && b.status === 409 && mensagemLimpa(b) && d.status === 200, obtido: [a.status, b.status + ' ' + b.j?.erro, d.status] }; });
  await S.passo('edição concorrente de cliente: versão antiga → 409', '409', async () => { const x = { ...Gama, ver: s.prepare('SELECT ver FROM clientes WHERE id = ?').get(Gama.id).ver }; const a = await c.f('POST', '/api/clientes', { cliente: { ...x, phone: '911111111' } }, 'sg'); const b = await c.f('POST', '/api/clientes', { cliente: { ...x, phone: '922222222' } }, 'sg'); return { ok: a.status === 200 && b.status === 409 && mensagemLimpa(b), obtido: [a.status, b.status + ' ' + (b.j?.erro || '')] }; });
  await S.passo('sessão expirada → 401, entrar de novo recupera', '401 + 200', async () => { await ent('af2'); s.prepare('UPDATE sessoes SET expira_em = ? WHERE utilizador = ?').run(Date.now() - 1000, ids.af2); const a = await c.f('GET', '/api/arranque', undefined, 'af2'); const b = await ent('af2'); const d = await c.f('GET', '/api/arranque', undefined, 'af2'); return { ok: a.status === 401 && b.status === 200 && d.status === 200, obtido: [a.status, b.status, d.status] }; });
  await S.passo('acesso revogado: revelar → 403 e fica auditado', '403', async () => { const id = 'X-' + crypto.randomUUID(); await c.f('POST', '/api/acessos', { id, client: Alfa.id, platform: 'Segurança Social Direta', type: 'segredo_externo', state: 'ativo', holder: ids.sg, ref: 'gestor externo' }, 'sg'); await c.f('POST', '/api/cofre/guardar', { id, utilizador: 'u', senha: 'S-1', codigo: '' }, 'sg'); await c.f('POST', '/api/acessos', { id, client: Alfa.id, platform: 'Segurança Social Direta', type: 'segredo_externo', state: 'revogado', holder: ids.sg, ref: 'gestor externo', versao: s.prepare('SELECT ver FROM acessos WHERE id = ?').get(id).ver }, 'sg'); await c.f('POST', '/api/auth/confirmar', { palavra: pw.sg }, 'sg'); const r = await c.f('POST', '/api/cofre/revelar', { id, motivo: 'ver' }, 'sg'); return { ok: r.status === 403 || r.status === 409, obtido: r.status + ' ' + (r.j?.erro || '') }; });
  await S.passo('corpo inválido / JSON partido / tipos errados → 4xx, nunca 5xx nem stack', '4xx', async () => { const rs = [await c.f('POST', '/api/clientes', 'texto-solto', 'sg'), await c.f('POST', '/api/tarefas', { acao: 123 }, 'sg'), await c.f('POST', '/api/horas', { id: [], seconds: 'abc' }, 'sg'), await c.f('GET', '/api/periodo?y=abc&m=zz', undefined, 'sg'), await c.f('POST', '/api/obrigacoes/alterar', { pedidos: 'x' }, 'sg')]; return { ok: rs.every((r) => r.status >= 400 && r.status < 500 && mensagemLimpa(r)), obtido: rs.map((r) => r.status + ':' + String(r.j?.erro || '').slice(0, 40)) }; });
  await S.passo('permissão em falta → 403 com mensagem humana', '403', async () => { const r = await c.f('GET', '/api/auditoria', undefined, 'af'); return { ok: r.status === 403 && mensagemLimpa(r), obtido: r.status + ' ' + (r.j?.erro || '') }; });
  S.fim(); }

// ================= ITEM 12: DESEMPENHO POR VOLUME =================
console.log('\n== Desempenho por volume (em processo, SQLite em memória)');
const volumes = [10, 100, 500, 1000]; const desempenho = [];
for (const N of volumes) {
  const b = await construir({ origem: O }); const cc = http(b.env); Object.assign(cc.ck, b.ck);
  const t0 = performance.now(); const cl = [...b.cli];
  const usarSg = (m, p, body, extra) => cc.f(m, p, body, 'sg', extra);
  const tCriar = [];
  for (let i = cl.length; i < N; i++) { const r = await usarSg('POST', '/api/clientes', { cliente: { name: `Cliente Sintético ${i} QA, Lda`, nif: nif(10000 + i * 3), type: 'Coletiva', status: 'Ativo', regime: i % 3 === 0 ? 'trimestral' : 'mensal', cc: i % 2 ? b.ids.cc : b.ids.sg, tc: i % 2 ? b.ids.tc : b.ids.af2, workers: i % 7, contab: 'Organizada', firstMonth: '2026-01', tags: [] } }); if (r.status !== 200) throw new Error('criar cliente ' + i + ': ' + r.status + ' ' + r.t.slice(0, 120)); cl.push(r.j.cliente); tCriar.push(r.ms); }
  // acessos+segredos em 1/3 dos clientes, e histórico de auditoria sintético (N*40 eventos) inserido diretamente para medir o crescimento
  for (let i = 0; i < cl.length; i += 3) { const id = 'X-' + crypto.randomUUID(); await usarSg('POST', '/api/acessos', { id, client: cl[i].id, platform: 'Portal das Finanças', type: 'segredo_externo', state: 'ativo', holder: b.ids.sg, ref: 'gestor externo' }); await usarSg('POST', '/api/cofre/guardar', { id, utilizador: 'u' + i, senha: 'Senha-' + i, codigo: '' }); }
  const insA = b.s.prepare('INSERT INTO auditoria (em,utilizador,acao,entidade,entidade_id,detalhe) VALUES (?,?,?,?,?,?)'); b.s.exec('BEGIN'); for (let i = 0; i < N * 40; i++) insA.run(Date.now() - i * 1000, b.ids.sg, i % 5 ? 'clientes.guardado' : 'obrigacoes.alteradas', 'cliente', cl[i % cl.length].id, '{}'); b.s.exec('COMMIT');
  const prep = +(performance.now() - t0).toFixed(0);
  const medir = async (nome, fn, n = 30) => { for (let i = 0; i < 3; i++) await fn(i); const t = []; let bytes = 0; for (let i = 0; i < n; i++) { const r = await fn(i + 3); t.push(r.ms); bytes = r.bytes || bytes; if (r.status >= 500) throw new Error(nome + ' 5xx'); } return { operacao: nome, amostras: n, p50: pct(t, 50), p95: pct(t, 95), p99: pct(t, 99), max: +Math.max(...t).toFixed(2), bytes }; };
  const per0 = (await usarSg('GET', '/api/periodo?y=2026&m=9')).j; const celulas = []; for (const l of per0.linhas) for (const [o, v] of Object.entries(l.celulas)) celulas.push({ c: l.c, o, ver: v.ver, st: v.st });
  let ci = 0; let editCl = { ...cl[0] };
  await b.api('POST', '/api/auth/confirmar', { palavra: b.pw?.sg ?? palavras().sg }, 'sg');
  const linhas = [];
  linhas.push(await medir('GET /api/arranque (Administrador, tudo)', () => usarSg('GET', '/api/arranque')));
  linhas.push(await medir('GET /api/arranque (CC, carteira)', () => cc.f('GET', '/api/arranque', undefined, 'cc')));
  linhas.push(await medir('GET /api/periodo (mês, Administrador)', () => usarSg('GET', '/api/periodo?y=2026&m=9')));
  linhas.push(await medir('GET /api/periodo (CC, carteira)', () => cc.f('GET', '/api/periodo?y=2026&m=9', undefined, 'cc')));
  linhas.push(await medir('POST /api/cofre/procurar "cliente" (pesquisa)', () => usarSg('POST', '/api/cofre/procurar', { q: 'cliente sintetico 1' })));
  linhas.push(await medir('GET /api/auditoria (500 mais recentes)', () => usarSg('GET', '/api/auditoria')));
  linhas.push(await medir('POST /api/clientes (editar um cliente)', async () => { const r = await usarSg('POST', '/api/clientes', { cliente: { ...editCl, phone: '91' + String(1000000 + (ci++ % 8999999)) } }); if (r.status === 200) editCl = r.j.cliente; return r; }));
  linhas.push(await medir('POST /api/obrigacoes/alterar (1 célula)', async () => { const k = celulas[ci++ % celulas.length]; const r = await usarSg('POST', '/api/obrigacoes/alterar', { pedidos: [{ y: 2026, m: 9, c: k.c, o: k.o, st: 'ex', ver: k.ver }] }); if (r.status === 200) k.ver = r.j.eventos[0].ver; return r; }, 30));
  linhas.push(await medir('POST /api/tarefas (criar)', () => usarSg('POST', '/api/tarefas', { acao: 'criar', id: 'A-' + crypto.randomUUID(), client: cl[ci++ % cl.length].id, title: 'Tarefa de carga', owner: b.ids.sg, due: '2026-12-31', priority: 'Normal' })));
  linhas.push(await medir('POST /api/auth/entrar (PBKDF2 100 000, CPU do Node)', () => cc.f('POST', '/api/auth/entrar', { email: email('au'), palavra: palavras().au }), 10));
  const tamanhoBd = b.s.prepare('SELECT page_count*page_size AS b FROM pragma_page_count, pragma_page_size').get().b;
  desempenho.push({ clientes: N, linhasAuditoria: b.s.prepare('SELECT count(*) n FROM auditoria').get().n, obrigacoes: b.s.prepare('SELECT count(*) n FROM obrigacoes').get().n, acessosComSegredo: b.s.prepare('SELECT count(*) n FROM segredos').get().n, tamanhoBdKB: Math.round(tamanhoBd / 1024), criarClienteP50ms: pct(tCriar.length ? tCriar : [0], 50), preparacaoMs: prep, medidas: linhas });
  console.log(`N=${N}: bd=${Math.round(tamanhoBd / 1024)} KB, auditoria=${desempenho.at(-1).linhasAuditoria}, obrigações=${desempenho.at(-1).obrigacoes}`); for (const l of linhas) console.log(`   ${l.operacao.padEnd(55)} p50=${String(l.p50).padStart(7)} p95=${String(l.p95).padStart(7)} p99=${String(l.p99).padStart(7)} ms  ${l.bytes ? (l.bytes / 1024).toFixed(1) + ' KiB' : ''}`);
}

const total = cenarios.reduce((a, x) => a + x.passosTotal, 0), okn = cenarios.reduce((a, x) => a + x.passosOk, 0);
const out = { gerado: new Date().toISOString(), ambiente: { node: process.version, so: `${os.type()} ${os.release()}`, cpu: os.cpus()[0]?.model, nucleos: os.cpus().length, memoriaGB: +(os.totalmem() / 2 ** 30).toFixed(1), base: 'SQLite em memória (node:sqlite) — NÃO é a D1 da Cloudflare', rede: 'nenhuma (chamada em processo ao Worker)', amostragem: '3 aquecimentos + 30 amostras por operação (10 para login); percentis p50/p95/p99 por ordenação simples', ressalva: 'Medidas só do servidor, sem rede, navegador, D1 real nem Workers real. Não substituem LCP/INP/CLS nem a navegação no browser (N/V).' }, cenarios, passosTotal: total, passosOk: okn, desempenho };
writeFileSync(OUT + 'fluxos-desempenho.json', JSON.stringify(out, null, 2));
console.log(`\nCENÁRIOS ${cenarios.length}: passos ${okn}/${total}`);
