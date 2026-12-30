import { Falha } from './util.mjs';
import { auditar, registoAuditoria, registoAuditoriaSeAlterou, lote, exigirPalavraCofre } from './auth.mjs';
import { podeLer } from './clientes.mjs';
import { urlSegura } from './acessos.mjs';
import { exigir } from './permissoes.mjs';

const enc = new TextEncoder(); const dec = new TextDecoder();
const b64 = (u8) => btoa(String.fromCharCode(...u8));
const deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
// Teto anti-extração em massa, folgado para o uso normal (consulta rápida sem justificação). env.LIMITE_REVELACOES_HORA sobrepõe.
const LIMITE_HORA = 300;
// Alerta de anomalia: mais de 30 revelações em 10 min auditam cofre.anomalia (uma vez por janela). env.ANOMALIA_REVELACOES_10MIN sobrepõe.
const ANOMALIA_10MIN = 30;
const inteiro = (v, omissao) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : omissao);

async function chave(env) {
  const hex = env.CHAVE_COFRE;
  if (typeof hex !== 'string' || !/^[0-9a-f]{64}$/i.test(hex)) throw new Error('CHAVE_COFRE em falta ou inválida');
  return crypto.subtle.importKey('raw', Uint8Array.from(hex.match(/../g), (h) => parseInt(h, 16)), 'AES-GCM', false, ['encrypt', 'decrypt']);
}

// O id do acesso entra como dados autenticados: um segredo copiado para outro acesso deixa de decifrar.
export async function cifrar(env, acessoId, valores) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(acessoId) }, await chave(env), enc.encode(JSON.stringify(valores)));
  return { iv: b64(iv), cifra: b64(new Uint8Array(c)) };
}
export async function decifrar(env, acessoId, { iv, cifra }) {
  const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(iv), additionalData: enc.encode(acessoId) }, await chave(env), deB64(cifra));
  return JSON.parse(dec.decode(p));
}

const limpar = (v, n) => (typeof v === 'string' ? v.trim() : '').slice(0, n);

async function acessoVisivel(db, sessao, id) {
  const a = typeof id === 'string' ? await db.prepare('SELECT * FROM acessos WHERE id = ?').bind(id).first() : null;
  const c = a ? await db.prepare('SELECT id,cc,tc FROM clientes WHERE id = ?').bind(a.cliente).first() : null;
  if (!a || !c || !podeLer(sessao, c)) throw new Falha(404, 'Acesso indisponível.');
  return a;
}

const CAMPOS = { utilizador: 'u', senha: 'p', contabilidade: 'k', codigo: 'c' };
// Campo em branco mantém o valor guardado; só sai o que vier em `apagar`.
export async function guardar(db, env, sessao, p) {
  exigir(sessao, 'acessos.editar', 'Sem permissão para guardar credenciais.');
  const a = await acessoVisivel(db, sessao, p?.id);
  const nomes = Object.keys(CAMPOS); const novos = Object.fromEntries(nomes.map((k) => [k, limpar(p[k], 200)]));
  const apagados = p.apagar ?? []; const alterados = nomes.filter((k) => novos[k]);
  if (!Array.isArray(apagados) || apagados.some((k) => !nomes.includes(k) || novos[k])) throw new Falha(422, 'Em cada campo, escreva um valor novo ou apague o guardado.');
  const adicionar = p.adicionar ?? [], remover = p.remover ?? [];
  if (!Array.isArray(adicionar) || !Array.isArray(remover) ||
      adicionar.some(x => typeof x?.senha !== 'string' || !x.senha.trim() || x.senha.length > 200 ||
        typeof x.nome !== 'string' || !x.nome.trim() || x.nome.length > 60))
    throw new Falha(422, 'Indique um nome e uma senha para cada campo adicional.');
  if (!adicionar.length && !remover.length && !alterados.length && !apagados.length) throw new Falha(422, 'Indique pelo menos um valor.');
  const antes = await db.prepare('SELECT iv,cifra FROM segredos WHERE acesso = ?').bind(a.id).first();
  let valores = { u: '', p: '', c: '' };
  if (antes) {
    try { valores = { ...valores, ...await decifrar(env, a.id, antes) }; }
    catch {
      if (adicionar.length || remover.length || nomes.some(k => k !== 'contabilidade' && !novos[k] && !apagados.includes(k)))
        throw new Falha(409, 'A credencial guardada não se consegue ler. Para a substituir, escreva ou apague os três campos.');
    }
  }
  const antigas = valores.extras || [];
  if (remover.some(id => !antigas.some(x => x.id === id))) throw new Falha(409, 'Atualize as senhas deste acesso.');
  const extras = antigas.filter(x => !remover.includes(x.id));
  for (const x of adicionar) {
    const nome = x.nome.trim();
    if (extras.some(y => y.nome.toLowerCase() === nome.toLowerCase())) throw new Falha(422, 'Use nomes diferentes para as senhas.');
    extras.push({ id: crypto.randomUUID(), nome, senha: x.senha });
  }
  if (extras.length > 30) throw new Falha(422, 'Limite de 30 senhas adicionais por acesso.');
  if (extras.length) valores.extras = extras;
  else delete valores.extras;
  for (const k of alterados) valores[CAMPOS[k]] = novos[k];
  for (const k of apagados) valores[CAMPOS[k]] = '';
  const segredo = !!(extras.length || valores.k || valores.u || valores.p || valores.c);
  // A escrita só entra se a credencial ainda for a que foi lida; senão perdia-se a alteração de outra pessoa.
  const ivAntes = antes?.iv ?? ''; let escrita;
  if (segredo) {
    const { iv, cifra } = await cifrar(env, a.id, valores);
    escrita = db.prepare('INSERT INTO segredos (acesso,iv,cifra,atualizado_em) VALUES (?,?,?,?) ON CONFLICT(acesso) DO UPDATE SET iv=excluded.iv, cifra=excluded.cifra, atualizado_em=excluded.atualizado_em WHERE segredos.iv = ?')
      .bind(a.id, iv, cifra, Date.now(), ivAntes);
  } else escrita = db.prepare('DELETE FROM segredos WHERE acesso = ? AND iv = ?').bind(a.id, ivAntes);
  // Credencial e rasto no mesmo lote. Se a credencial já não é a que foi lida, a auditoria recua tudo e responde 409.
  const detalhe = { cliente: a.cliente, plataforma: a.plataforma, alterados, apagados, adicionadas: adicionar.length, removidas: remover.length };
  await lote(db, [escrita, (segredo || antes ? registoAuditoriaSeAlterou : registoAuditoria)(db, sessao.id, 'acesso.segredo_guardado', 'acesso', a.id, detalhe)],
    () => new Falha(409, 'A credencial foi alterada por outra pessoa. Tente novamente.'));
  return { ok: true, segredo };
}

// Consulta rápida (decisão de 14/12): sem justificação; cada carregamento fica auditado com quem, o quê e como (ver/copiar).
export async function revelar(db, env, sessao, p) {
  exigir(sessao, 'cofre.revelar', 'Sem permissão para revelar credenciais.');
  exigirPalavraCofre(sessao);
  const a = await acessoVisivel(db, sessao, p?.id);
  const just = limpar(p.justificacao, 300);
  const motivo = ['ver', 'copiar'].includes(p?.motivo) ? p.motivo : 'ver';
  // Revogado: a credencial fica guardada, mas só volta a ver-se se o acesso for reativado (decisão de 2026-12-15).
  if (a.estado === 'revogado') {
    await auditar(db, sessao.id, 'acesso.revelacao_bloqueada', 'acesso', a.id, { cliente: a.cliente, plataforma: a.plataforma, motivo: 'revogado' });
    throw new Falha(403, 'Este acesso está revogado. Para ver a senha, é preciso reativá-lo.');
  }
  const s = await db.prepare('SELECT iv,cifra FROM segredos WHERE acesso = ?').bind(a.id).first();
  if (!s) throw new Falha(404, 'Este acesso não tem credenciais guardadas.');
  // Limite por utilizador/hora: trava a extração em massa com uma sessão roubada (sem MFA, esta defesa pesa mais).
  const lim = inteiro(env.LIMITE_REVELACOES_HORA, LIMITE_HORA);
  const { n } = await db.prepare("SELECT COUNT(*) AS n FROM auditoria WHERE utilizador = ? AND acao = 'acesso.revelado' AND em > ?").bind(sessao.id, Date.now() - 3600000).first();
  if (n >= lim) {
    await auditar(db, sessao.id, 'acesso.revelacao_bloqueada', 'acesso', a.id, { cliente: a.cliente, plataforma: a.plataforma, motivo: 'limite_hora' });
    throw new Falha(429, 'Atingiu o limite de revelações por hora. Tente mais tarde ou contacte o administrador.');
  }
  await auditar(db, sessao.id, 'acesso.revelado', 'acesso', a.id, { cliente: a.cliente, plataforma: a.plataforma, motivo, ...(just ? { justificacao: just } : {}) });
  await vigiarAnomalia(db, env, sessao);
  try { return await decifrar(env, a.id, s); } catch { throw new Falha(500, 'Não foi possível decifrar as credenciais.'); }
}

// Utilizadores (nunca senhas nem códigos) dos acessos visíveis, para a lista do cofre. Um registo por consulta.
// Estado da confirmação de palavra-passe (sem segredos): deixa o ecrã decidir se pede a confirmação em vez de provocar um 403.
export function confirmacao(sessao) {
  exigir(sessao, 'cofre.revelar', 'Sem permissão para consultar o cofre.');
  const ate = Number(sessao?.sessao_reaut) || 0;
  return { exigida: sessao?.exigir_palavra_cofre !== 0, confirmada: sessao?.exigir_palavra_cofre === 0 || ate > Date.now() };
}

// INT-05: com `ids` só decifra os acessos pedidos (os que o ecrã mostra), em vez de todos os que o utilizador pode ler.
// ids === null: sem parâmetro (compatibilidade). Lista explícita, mesmo vazia ou inválida: nunca amplia, devolve só o que for válido.
export async function utilizadores(db, env, sessao, ids = null) {
  exigir(sessao, 'cofre.revelar', 'Sem permissão para consultar o cofre.');
  exigirPalavraCofre(sessao);
  const explicito = Array.isArray(ids);
  const lista = !explicito ? [] : [...new Set(ids)].filter((i) => /^[A-Za-z0-9_-]{1,80}$/.test(i)).slice(0, 300);
  const { results } = explicito && !lista.length ? { results: [] } : lista.length
    ? await db.prepare(`SELECT s.acesso,s.iv,s.cifra,c.id AS cid,c.cc,c.tc FROM segredos s JOIN acessos a ON a.id = s.acesso JOIN clientes c ON c.id = a.cliente WHERE s.acesso IN (${lista.map(() => '?').join(',')})`).bind(...lista).all()
    : await db.prepare('SELECT s.acesso,s.iv,s.cifra,c.id AS cid,c.cc,c.tc FROM segredos s JOIN acessos a ON a.id = s.acesso JOIN clientes c ON c.id = a.cliente').all();
  const saida = {}, campos = {};
  for (const r of results) {
    if (!podeLer(sessao, { id: r.cid, cc: r.cc, tc: r.tc })) continue;
    try { const v = await decifrar(env, r.acesso, r); if (v.u) saida[r.acesso] = v.u; campos[r.acesso] = { p: !!v.p, k: !!v.k, extras: !!v.extras?.length }; } catch { /* segredo ilegível: fica sem utilizador na lista */ }
  }
  await auditar(db, sessao.id, 'cofre.consultado', 'acesso', null, { total: Object.keys(saida).length });
  return { utilizadores: saida, campos };
}

// Busca rápida (O meu trabalho): cliente, serviço e URL dos acessos da carteira. Nunca lê a cifra nem devolve utilizador ou senha.
const MAX_PROCURA = 8; const JANELA_PROCURA_MS = 5 * 60 * 1000;
const simples = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export async function procurar(db, sessao, p) {
  exigir(sessao, 'cofre.revelar', 'Sem permissão para consultar credenciais.');
  if (p?.q !== undefined && typeof p.q !== 'string') throw new Falha(422, 'Pesquisa inválida.');
  const termos = simples(limpar(p?.q, 80)).split(/\s+/).filter(Boolean);
  const { results } = await db.prepare(`SELECT a.id, a.cliente, a.plataforma, a.link, c.nome, c.cc, c.tc, EXISTS(SELECT 1 FROM segredos s WHERE s.acesso = a.id) AS segredo
    FROM acessos a JOIN clientes c ON c.id = a.cliente`).all();
  const achados = results.filter((a) => podeLer(sessao, { id: a.cliente, cc: a.cc, tc: a.tc }))
    .filter((a) => { const alvo = simples(a.nome + ' ' + a.plataforma); return termos.every((t) => alvo.includes(t)); })
    .sort((a, b) => b.segredo - a.segredo || a.nome.localeCompare(b.nome, 'pt-PT') || a.plataforma.localeCompare(b.plataforma, 'pt-PT'));
  // Regista que houve pesquisa, sem o termo (podia conter uma senha colada por engano) e no máximo uma vez em 5 minutos.
  if (termos.length) {
    const ja = await db.prepare("SELECT 1 AS x FROM auditoria WHERE utilizador = ? AND acao = 'cofre.pesquisado' AND em > ?").bind(sessao.id, Date.now() - JANELA_PROCURA_MS).first();
    if (!ja) await auditar(db, sessao.id, 'cofre.pesquisado', 'acesso', null, { total: achados.length });
  }
  return { total: achados.length, resultados: achados.slice(0, MAX_PROCURA).map((a) => ({ id: a.id, cliente: a.cliente, nome: a.nome, servico: a.plataforma, url: urlSegura(a), segredo: !!a.segredo })) };
}

// Ritmo anormal de revelações: não bloqueia (o teto horário bloqueia), deixa alerta no registo e na Auditoria.
async function vigiarAnomalia(db, env, sessao) {
  const agora = Date.now(); const lim = inteiro(env.ANOMALIA_REVELACOES_10MIN, ANOMALIA_10MIN);
  const { n } = await db.prepare("SELECT COUNT(*) AS n FROM auditoria WHERE utilizador = ? AND acao = 'acesso.revelado' AND em > ?").bind(sessao.id, agora - 600000).first();
  if (n <= lim) return;
  const ja = await db.prepare("SELECT 1 AS x FROM auditoria WHERE utilizador = ? AND acao = 'cofre.anomalia' AND em > ?").bind(sessao.id, agora - 600000).first();
  if (!ja) await auditar(db, sessao.id, 'cofre.anomalia', 'utilizador', sessao.id, { revelacoes10min: n, limite: lim });
}

// Registo de revelações e alterações de credenciais, só para o Administrador. Nunca inclui cifra nem valores.
export async function registo(db, sessao) {
  exigir(sessao, 'cofre.registo', 'Sem permissão para consultar o registo do cofre.');
  const { results } = await db.prepare(`SELECT a.em, a.utilizador, u.nome, a.acao, a.entidade_id, a.detalhe FROM auditoria a LEFT JOIN utilizadores u ON u.id = a.utilizador
    WHERE a.acao IN ('acesso.revelado','cofre.consultado','acesso.pedido','acesso.segredo_guardado','acesso.revelacao_bloqueada','acessos.segredos_importados','cofre.anomalia') ORDER BY a.id DESC LIMIT 200`).all();
  const cl = new Map((await db.prepare('SELECT id,nome FROM clientes').all()).results.map((c) => [c.id, c.nome]));
  return { eventos: results.map((r) => {
    let d = {}; try { d = JSON.parse(r.detalhe || '{}'); } catch { /* detalhe ilegível: ignora */ }
    return { em: r.em, utilizador: r.nome || r.utilizador, acao: r.acao, cliente: cl.get(d.cliente) || '', plataforma: d.plataforma || '', motivo: d.motivo || '', total: d.total ?? null, justificacao: d.justificacao || '', revelacoes10min: d.revelacoes10min ?? null };
  }) };
}
