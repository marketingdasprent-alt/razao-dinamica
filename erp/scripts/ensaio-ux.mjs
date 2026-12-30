// Ensaio visual isolado: Worker real sobre D1 em memória, com dados descartáveis. Nada é gravado em disco.
// Uso: node scripts/ensaio-ux.mjs [--porta=8791] [--vazio]   (--vazio: contas sem clientes)
// Contas: administrativo@ (AF), administrador@ (SG), e proprietario@ensaio.test (Proprietário, só leitura); palavra-passe abaixo, só para este ensaio.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { d1 } from '../tests/_helpers.mjs';
import { tratar, MODULOS_OCULTOS } from '../worker/index.mjs';
import { rotinaDiaria } from '../worker/geracao.mjs';
import { criarUtilizador } from '../worker/auth.mjs';
import { garantirCargosPadrao } from '../worker/permissoes.mjs';
import { aleatorio, derivar, ITERACOES } from '../worker/util.mjs';

const arg = (k, v) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').split('=')[1] || v;
const PORTA = Number(arg('porta', 8791)); const VAZIO = process.argv.includes('--vazio');
const ORIGEM = 'http://127.0.0.1:' + PORTA; const PALAVRA = 'Ensaio-Local-2026';
// R2 em memória para os documentos (descartável, como a D1).
const mem = new Map();
const DOCS = { put: async (k, v) => { mem.set(k, v); }, get: async (k) => (mem.has(k) ? { body: mem.get(k) } : null), delete: async (k) => { mem.delete(k); } };
const env = { DB: d1(), PEPPER: 'ensaio', CHAVE_COFRE: 'cd'.repeat(32), DOCS, EMAIL_ENSAIO_CAIXA: '1' };
const raiz = fileURLToPath(new URL('../backoffice/', import.meta.url));

const chamar = async (m, c, b, ck) => {
  const r = await tratar(new Request(ORIGEM + c, { method: m, headers: { origin: ORIGEM, 'content-type': 'application/json', ...(ck ? { cookie: ck } : {}) }, body: b ? JSON.stringify(b) : undefined }), env);
  return r;
};
const json = async (...a) => (await chamar(...a)).json();
// NIF fictício com dígito de controlo válido (prefixo 5, pessoa coletiva).
const nif = (n) => { const b = '5' + String(n).padStart(7, '0'); const s = [...b].reduce((t, d, i) => t + Number(d) * (9 - i), 0); const r = 11 - (s % 11); return b + (r >= 10 ? 0 : r); };
const iso = (d) => d.toISOString().slice(0, 10);
const emDias = (n) => { const d = new Date(); d.setUTCHours(12, 0, 0, 0); d.setUTCDate(d.getUTCDate() + n); return iso(d); };

const ids = {};
for (const [k, perfil, nome] of [['administrativo', 'AF', 'Beatriz Ensaio'], ['administrador', 'SG', 'Helena Ensaio']]) {
  ids[k] = await criarUtilizador(env.DB, env.PEPPER, { email: k + '@ensaio.test', nome, perfil, palavra: PALAVRA, deveMudar: false });
}
// Proprietário (só leitura), para ensaiar o acompanhamento da produção. Conta fictícia, só neste ensaio.
await garantirCargosPadrao(env.DB);
ids.proprietario = await criarUtilizador(env.DB, env.PEPPER, { email: 'proprietario@ensaio.test', nome: 'Paula Direção Ensaio', cargo: 'proprietario', palavra: PALAVRA, deveMudar: false });
const ck = {};
for (const k of Object.keys(ids)) ck[k] = (await chamar('POST', '/api/auth/entrar', { email: k + '@ensaio.test', palavra: PALAVRA })).headers.get('set-cookie').split(';')[0];

if (!VAZIO) {
  const mesRef = iso(new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth() - 1, 15))).slice(0, 7); // mês de referência
  const nomes = ['Padaria Ensaio, Lda', 'Oficina Teste, Lda', 'Clínica Fictícia, Lda', 'Têxteis Exemplo, SA', 'Café Demonstração, Lda', 'Gráfica Ensaio, Unip. Lda'];
  const cli = [];
  for (const [i, name] of nomes.entries()) {
    const tc = i < 4 ? ids.administrativo : ids.administrador; // 4 clientes com o Administrativo como técnico
    const { cliente } = await json('POST', '/api/clientes', { cliente: { name, nif: nif(1000 + i * 37), type: 'Coletiva', status: 'Ativo', regime: 'mensal', cc: ids.administrador, tc, workers: i % 2 ? 0 : 3, contab: 'Organizada', firstMonth: mesRef, tags: [] } }, ck.administrador);
    cli.push(cliente);
  }
  // Conta de portal descartável para o ensaio visual local.
  const salPortal = aleatorio(16);
  await env.DB.prepare('INSERT INTO portal_utilizadores (id,cliente,email,nome,sal,hash,iteracoes,deve_mudar_pw,criado_em) VALUES (?,?,?,?,?,?,?,0,?)')
    .bind('pu_ensaio', cli[0].id, 'portal@ensaio.test', 'Cliente Ensaio', salPortal, await derivar(PALAVRA, salPortal, env.PEPPER), ITERACOES, Date.now()).run();
  await env.DB.prepare("UPDATE clientes SET email = 'cliente@ensaio.test' WHERE id = ?").bind(cli[0].id).run();
  // Regras validadas menos o SAF-T, para ver lado a lado atrasos e prazos por validar.
  for (const id of ['ivad', 'ivap', 'dmr', 'ret', 'ssdr', 'ssp']) await json('POST', '/api/obrigacoes/regras/validar', { id, nota: 'Ensaio' }, ck.administrador);
  // Regime por confirmar: sem obrigações de IVA até alguém confirmar (RD-FLUXOS-01, B09).
  await env.DB.prepare('UPDATE clientes SET regime_por_definir = 1 WHERE id = ?').bind(cli[3].id).run();
  await env.DB.prepare("DELETE FROM obrigacoes WHERE cliente = ? AND def IN ('efat','ivad','ivap')").bind(cli[3].id).run();
  // Acompanhamento (dono): pedidos de documentos (um em atraso, um com prazo esta semana) e horas desta semana, tudo sintético.
  const dd = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); }; const ag = Date.now();
  for (const [pid, i, tit, prazo] of [['pe1', 0, 'Extratos bancários de novembro', dd(-6)], ['pe2', 1, 'Faturas de fornecedores', dd(-2)], ['pe3', 2, 'Mapa de férias', dd(1)]])
    await env.DB.prepare("INSERT INTO pedidos (id,cliente,titulo,descricao,prazo,estado,criado_por,ver,criado_em,atualizado_em) VALUES (?,?,?,'',?,'aberto',?,1,?,?)").bind(pid, cli[i].id, tit, prazo, ids.administrador, ag, ag).run();
  for (const [hid, u, seg] of [['H-ens1', ids.administrador, 9000], ['H-ens2', ids.administrativo, 14400]])
    await env.DB.prepare("INSERT INTO horas (id,utilizador,cliente,atividade,dia,segundos,faturavel,nota,origem,criado_em) VALUES (?,?,?,'Lançamentos',?,?,1,'','manual',?)").bind(hid, u, cli[0].id, dd(0), seg, ag).run();
  await rotinaDiaria(env.DB);
  // Estados variados no período de referência (mês anterior): execução, revisão, pronta e duas com impedimento.
  const hoje = new Date(); const ref = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1); const y = ref.getFullYear(), m = ref.getMonth();
  const per = await json('GET', `/api/periodo?y=${y}&m=${m}`, null, ck.administrador);
  const cel = (c, o) => per.linhas.find((l) => l.c === c)?.celulas[o];
  const passo = async (c, o, st, extra = {}, quem = 'administrador') => {
    const x = cel(c, o); if (!x) return;
    const [e] = (await json('POST', '/api/obrigacoes/alterar', { pedidos: [{ y, m, c, o, st, ver: x.ver, ...extra }] }, ck[quem])).eventos || [];
    if (e) { x.st = st; x.ver = e.ver; }
  };
  const impedir = (c, o, tipo, motivo) => json('POST', '/api/obrigacoes/impedimento', { acao: 'abrir', pedidos: [{ y, m, c, o, ver: cel(c, o).ver }], tipo, motivo }, ck.administrador);
  await passo(cli[0].id, 'ivad', 'ex');
  await passo(cli[1].id, 'ivad', 'ex'); await passo(cli[1].id, 'ivad', 'rv');
  await impedir(cli[2].id, 'dmr', 'acesso', 'Cliente sem acesso ao portal (ensaio)');
  await impedir(cli[0].id, 'ssp', 'documentos', 'Falta o mapa de férias (ensaio)');
  await passo(cli[4].id, 'ivad', 'ex'); await passo(cli[4].id, 'ivad', 'rv'); await passo(cli[4].id, 'ivad', 'ps');
  await passo(cli[5].id, 'efat', 'ex'); await passo(cli[5].id, 'efat', 'rv');
  // Entregas desta semana (submetida e concluída), por duas pessoas, para ver as listas preenchidas.
  await passo(cli[4].id, 'ivad', 'su', { evid: 'Comprovativo ENS-1' }); await passo(cli[4].id, 'ivad', 'ok');
  await passo(cli[0].id, 'dmr', 'ex', {}, 'administrativo'); await passo(cli[0].id, 'dmr', 'rv', {}, 'administrativo'); await passo(cli[0].id, 'dmr', 'ps', {}, 'administrativo'); await passo(cli[0].id, 'dmr', 'su', { evid: 'Comprovativo ENS-2' }, 'administrativo');
  await passo(cli[1].id, 'ret', 'ex', {}, 'administrativo'); await passo(cli[1].id, 'ret', 'rv', {}, 'administrativo'); await passo(cli[1].id, 'ret', 'ps', {}, 'administrativo'); await passo(cli[1].id, 'ret', 'su', { evid: 'Comprovativo ENS-3' }, 'administrativo');
  // Tarefas: atrasada, hoje, esta semana e mais tarde; uma da equipa.
  const tarefas = [[0, 'Pedir extratos bancários de novembro', -3, 'administrativo'], [1, 'Conferir faturas de fornecedores', 0, 'administrativo'],
    [2, 'Atualizar dados de contacto', 2, 'administrativo'], [3, 'Preparar reunião de fecho', 12, 'administrativo'], [4, 'Rever avença anual', 5, 'administrador']];
  for (const [c, title, d, quem] of tarefas) {
    await json('POST', '/api/tarefas', { acao: 'criar', id: 'A-' + crypto.randomUUID(), client: cli[c].id, title, owner: ids[quem], due: emDias(d), priority: 'Normal' }, ck.administrador);
  }
  // Tarefas concluídas (com histórico real), uma reaberta e reconcluída, e uma editada depois de concluída.
  const concluidas = [[0, 'Enviar declaração periódica', 'administrativo', 'administrativo'], [1, 'Validar retenções na fonte', 'administrativo', 'administrador'], [3, 'Arquivar documentos de outubro', 'administrador', 'administrador']];
  for (const [c, title, owner, quem] of concluidas) {
    const { tarefa: t } = await json('POST', '/api/tarefas', { acao: 'criar', id: 'A-' + crypto.randomUUID(), client: cli[c].id, title, owner: ids[owner], due: emDias(1), priority: 'Normal' }, ck.administrador);
    await json('POST', '/api/tarefas', { acao: 'concluir', id: t.id, versao: t.versao }, ck[quem]);
  }
  { const { tarefa: t } = await json('POST', '/api/tarefas', { acao: 'criar', id: 'A-' + crypto.randomUUID(), client: cli[2].id, title: 'Reconciliar extrato (reaberta e refechada)', owner: ids.administrativo, due: emDias(2), priority: 'Normal' }, ck.administrador);
    const { tarefa: t1 } = await json('POST', '/api/tarefas', { acao: 'concluir', id: t.id, versao: t.versao }, ck.administrativo);
    const { tarefa: t2 } = await json('POST', '/api/tarefas', { acao: 'reabrir', id: t.id, versao: t1.versao }, ck.administrador);
    await json('POST', '/api/tarefas', { acao: 'concluir', id: t.id, versao: t2.versao }, ck.administrador); }
  // Documentos recebidos esta semana (registos sintéticos, sem ficheiro real).
  for (const [i, [c, nome, pasta, quem]] of [[0, 'Extratos bancários novembro.pdf', 'Financeiro', 'administrativo'], [1, 'Faturas fornecedores.pdf', 'Fiscal', 'administrativo'], [4, 'Contrato avença.pdf', 'Contratos', 'administrador']].entries()) {
    await env.DB.prepare("INSERT INTO documentos (id,cliente,nome,tipo,pasta,mes,trimestre,ano,tamanho,mime,sha256,chave,criado_por,criado_em) VALUES (?,?,?,'PDF',?,NULL,NULL,?,1024,'application/pdf',?,?,?,?)").bind('D-ens' + i, cli[c].id, nome, pasta, new Date().getFullYear(), 'ens' + i, 'ensaio/' + i, ids[quem], Date.now()).run();
  }
  // Leads são semeados só quando o módulo está ativo.
  if (!MODULOS_OCULTOS.has('leads')) {
  await env.DB.prepare('INSERT OR IGNORE INTO crm_permissoes VALUES (?,1)').bind(ids.administrativo).run();
  // Pedido do Luiz (29/12): leads só para cargos com a permissão; no ensaio o Administrativo recebe-a para se ver o módulo.
  await env.DB.prepare("UPDATE cargos SET permissoes = json_insert(permissoes,'$[#]','leads.gerir') WHERE id = 'administrativo' AND permissoes NOT LIKE '%leads.gerir%'").run();
  for (const [nome, email, servico] of [['Marta Ensaio', 'marta@ensaio.test', 'Contabilidade'], ['Rui Teste', 'rui@ensaio.test', 'IRS']]) {
    await chamar('POST', '/api/publico/lead', { nome, email, servico, telefone: '912 000 000', mensagem: 'Pedido de proposta (ensaio).', consentimento: true, origem: 'home', device_type: 'mobile' });
  }
  for (const [nome, empresa, estado] of [['Sofia Exemplo', 'Exemplo Gama, Lda', 'Qualificado'], ['Paulo Fictício', 'Fictícia Delta, SA', 'Proposta enviada']]) {
    const { lead } = await json('POST', '/api/leads', { acao: 'criar', lead: { nome, empresa, email: nome.split(' ')[0].toLowerCase() + '@ensaio.test', servico: 'Contabilidade organizada' } }, ck.administrativo);
    await json('POST', '/api/leads', { acao: 'estado', id: lead.id, versao: lead.versao, estado }, ck.administrativo);
  }
  }
}

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
createServer(async (req, res) => {
  try {
    const corpo = ['GET', 'HEAD'].includes(req.method) ? undefined : await new Promise((ok) => { const b = []; req.on('data', (x) => b.push(x)); req.on('end', () => ok(Buffer.concat(b))); });
    const pedidoW = new Request(ORIGEM + req.url, { method: req.method, headers: req.headers, body: corpo });
    let r;
    try { r = await tratar(pedidoW, env); } catch (e) { r = Response.json({ ...(e.extra || {}), erro: e.status ? e.message : 'Erro interno.' }, { status: e.status || 500 }); if (!e.status) console.error(e); }
    if (r) { res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer())); return; }
    const caminho = normalize(join(raiz, decodeURIComponent(new URL(req.url, ORIGEM).pathname === '/' ? 'index.html' : new URL(req.url, ORIGEM).pathname)));
    if (!caminho.startsWith(normalize(raiz))) { res.writeHead(403).end(); return; }
    const dados = await readFile(caminho);
    res.writeHead(200, { 'Content-Type': TIPOS[extname(caminho)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(dados);
  } catch { res.writeHead(404).end('Não encontrado.'); }
}).listen(PORTA, '127.0.0.1', () => console.log(`Ensaio UX em ${ORIGEM}${VAZIO ? ' (sem clientes)' : ''}. Contas administrativo@ensaio.test e administrador@ensaio.test.`));
