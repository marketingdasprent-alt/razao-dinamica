import { Falha, json, corpo, aleatorio, sha256 } from './util.mjs';
import { registoAuditoria, registoAuditoriaSeAlterou, lote } from './auth.mjs';
import { gravar } from './clientes.mjs';
import { tem, carregarAcesso } from './permissoes.mjs';

export const ESTADOS = ['Novo', 'Contactado', 'Qualificado', 'Proposta enviada', 'Ganho', 'Perdido'];
// O acesso ao CRM decide-se pelo cargo (permissões), não pelo código de perfil antigo: o administrador gere tudo;
// quem pode criar clientes (o lead converte-se em cliente) trabalha leads; quem só consulta a auditoria apenas lê.
const eAdmin = (s) => ['SG', 'AD'].includes(s.perfil) || !!s.cargoInfo?.sistema;
// Sessões reais trazem sempre as permissões do cargo; sem elas (simulações internas) vale o perfil antigo.
const PERFIS_ESCRITA = ['SG', 'AD', 'AF', 'CC'];
const escreve = (s) => eAdmin(s) || (s.permissoes ? tem(s, 'leads.gerir') : PERFIS_ESCRITA.includes(s.perfil));
const le = (s) => escreve(s);
// Contas ativas que trabalham leads, pelo cargo atual de cada conta (soEditores: sem administradores).
async function contasCrm(db, soEditores) {
  const { results } = await db.prepare('SELECT id,nome,perfil,cargo FROM utilizadores WHERE ativo=1 ORDER BY nome').all();
  const out = [];
  for (const u of results) { const a = await carregarAcesso(db, u); const s = { ...a, perfil: u.perfil }; if (escreve(s) && (!soEditores || !eAdmin(s))) out.push(u); }
  return out;
}

// Formulário público: limites por hora (por IP e no total) e tamanho do pedido.
export const LIMITE_IP = 5, LIMITE_TOTAL = 100, MAXIMO_PUBLICO = 8192;
const HORA = 3600000;
const SITE = ['https://razaodinamica.pt', 'https://www.razaodinamica.pt'];

export const verLead = (s, l) => le(s) && (eAdmin(s) || l.atribuido_a === s.id || (!l.atribuido_a && !l.dono_origem && l.estado === 'Novo'));
export const autorizado = async (db,s) => eAdmin(s) || (escreve(s) && !!(await db.prepare('SELECT pode_editar_leads FROM crm_permissoes WHERE utilizador = ?').bind(s.id).first())?.pode_editar_leads);
const editarLead = async (db,s,l) => eAdmin(s) || (escreve(s) && l.atribuido_a === s.id && !!(await db.prepare('SELECT pode_editar_leads FROM crm_permissoes WHERE utilizador = ?').bind(s.id).first())?.pode_editar_leads);
const paraFront = (l, notas = []) => ({
  id: l.id, nome: l.nome, apelido: l.apelido, email: l.email, empresa: l.empresa, ddi: l.ddi, telefone: l.telefone,
  servico: l.servico, mensagem: l.mensagem, consentimento: !!l.consentimento, origem: l.origem, dispositivo: l.dispositivo,
  estado: l.estado, cliente: l.cliente, versao: l.ver, criadoEm: l.criado_em, atualizadoEm: l.atualizado_em, notas, atribuidoA: l.atribuido_a,
});

// Validação comum ao site, ao registo interno e ao script de importação.
export function normalizar(e, { exigirConsentimento = false, origem = 'manual' } = {}) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) throw new Falha(422, 'Indique os dados do contacto.');
  const txt = (k, max, nome) => {
    const v = e[k] ?? '';
    if (typeof v !== 'string' || v.trim().length > max) throw new Falha(422, 'Verifique o campo ' + nome + '.');
    return k === 'mensagem' ? v.trim() : v.trim().replace(/\s+/g, ' ');
  };
  const l = {
    nome: txt('nome', 80, 'nome'), apelido: txt('apelido', 80, 'apelido'), email: txt('email', 160, 'email').toLowerCase(),
    empresa: txt('empresa', 130, 'empresa'), ddi: txt('ddi', 5, 'indicativo') || '+351', telefone: txt('telefone', 20, 'telefone'),
    servico: txt('servico', 80, 'serviço'), mensagem: txt('mensagem', 2000, 'mensagem'),
  };
  if (!l.nome) throw new Falha(422, 'Indique o nome.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(l.email)) throw new Falha(422, 'Indique um email válido.');
  if (!/^\+\d{1,4}$/.test(l.ddi)) throw new Falha(422, 'Verifique o indicativo do telefone.');
  if (l.telefone && !/^[\d ]{6,20}$/.test(l.telefone)) throw new Falha(422, 'Verifique o telefone.');
  const consentimento = e.consentimento === true;
  if (exigirConsentimento && !consentimento) throw new Falha(422, 'É necessário aceitar o tratamento dos dados para enviar o contacto.');
  const disp = e.device_type ?? e.dispositivo ?? null;
  return { ...l, consentimento: consentimento ? 1 : 0, origem, dispositivo: ['mobile', 'desktop'].includes(disp) ? disp : null };
}

// Devolve o id e a instrução (ainda não executada): quem chama junta a auditoria no mesmo lote.
function prepararLead(db, l, extra) {
  const id = 'l_' + aleatorio(8); const agora = Date.now();
  const stmt = db.prepare(`INSERT INTO leads (id,nome,apelido,email,empresa,ddi,telefone,servico,mensagem,consentimento,origem,dispositivo,ip_hash,criado_por,criado_em,atualizado_em,atribuido_a)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id, l.nome, l.apelido, l.email, l.empresa, l.ddi, l.telefone, l.servico, l.mensagem, l.consentimento, l.origem, l.dispositivo, extra.ip ?? null, extra.autor ?? null, agora, agora, extra.autor ?? null);
  return { id, stmt };
}

export async function listar(db, sessao) {
  if (!le(sessao)) return [];
  const { results } = await db.prepare('SELECT * FROM leads ORDER BY criado_em DESC, id').all();
  const { results: notas } = await db.prepare('SELECT n.id, n.lead, n.corpo, n.criado_em, u.nome FROM lead_notas n LEFT JOIN utilizadores u ON u.id = n.autor ORDER BY n.criado_em, n.id').all();
  const por = new Map();
  for (const n of notas) (por.get(n.lead) || por.set(n.lead, []).get(n.lead)).push({ id: n.id, corpo: n.corpo, autor: n.nome || 'CRM anterior', em: n.criado_em });
  // A3: um só pedido para todos os registos (antes: um por lead).
  const { results: todos } = await db.prepare('SELECT * FROM lead_registos ORDER BY criado_em, id').all();
  const regs = new Map();
  for (const r of todos) (regs.get(r.lead) || regs.set(r.lead, []).get(r.lead)).push(r);
  const out = [];
  for (const l of results.filter(l => verLead(sessao,l))) {
    out.push({...paraFront(l, por.get(l.id) || []), podeEditar:await editarLead(db,sessao,l), registos:regs.get(l.id) || []});
  }
  return out;
}

const ler = (db, id) => db.prepare('SELECT * FROM leads WHERE id = ?').bind(id).first();
async function devolver(db, id, sessao) {
  const { results } = await db.prepare('SELECT n.id, n.corpo, n.criado_em, u.nome FROM lead_notas n LEFT JOIN utilizadores u ON u.id = n.autor WHERE n.lead = ? ORDER BY n.criado_em, n.id').bind(id).all();
  return {podeEditar:await editarLead(db,sessao,await ler(db,id)), ...paraFront(await ler(db, id), results.map((n) => ({ id: n.id, corpo: n.corpo, autor: n.nome || 'CRM anterior', em: n.criado_em }))), registos:(await db.prepare('SELECT * FROM lead_registos WHERE lead=? ORDER BY criado_em,id').bind(id).all()).results};
}
const versaoOk = (atual, v) => { if (!Number.isSafeInteger(v) || v !== atual.ver) throw new Falha(409, 'O lead foi alterado. Atualize a página e tente novamente.'); };

export async function operar(db, sessao, p) {
  if (!escreve(sessao)) throw new Falha(403, 'Sem permissão para alterar leads.');
  if (!p || !['criar', 'estado', 'nota', 'conversa', 'atribuir', 'permissao', 'configuracao', 'converter'].includes(p.acao)) throw new Falha(400, 'Ação inválida.');
  if (p.acao === 'configuracao') {
    if (!eAdmin(sessao)) throw new Falha(403,'Acesso reservado a administradores.');
    const lista = await contasCrm(db, true);
    const { results: perm } = await db.prepare('SELECT utilizador, pode_editar_leads FROM crm_permissoes').all();
    const mapa = new Map(perm.map((r) => [r.utilizador, r.pode_editar_leads]));
    return {utilizadores: lista.map((u) => ({ id: u.id, nome: u.nome, perfil: u.perfil, permitir: mapa.get(u.id) || 0 }))};
  }
  if (p.acao === 'permissao') {
    if (!eAdmin(sessao) || typeof p.permitir !== 'boolean') throw new Falha(403,'Apenas administradores configuram edição.');
    const u = (await contasCrm(db, true)).find((x) => x.id === p.utilizador);
    if (!u) throw new Falha(422,'Utilizador indisponível.');
    await db.batch([
      db.prepare('INSERT INTO crm_permissoes VALUES (?,?) ON CONFLICT(utilizador) DO UPDATE SET pode_editar_leads=excluded.pode_editar_leads').bind(u.id,Number(p.permitir)),
      registoAuditoria(db,sessao.id,'lead.permissao','utilizador',u.id,{permitir:p.permitir}),
    ]);
    return {ok:true};
  }
  if (p.acao === 'criar') {
    if (!await autorizado(db,sessao)) throw new Falha(403,'Sem autorização para editar leads. Peça acesso à administração.');
    const { id, stmt } = prepararLead(db, normalizar(p.lead), { autor: sessao.id });
    await db.batch([stmt, registoAuditoria(db, sessao.id, 'lead.criado', 'lead', id, { origem: 'manual' })]);
    return { lead: await devolver(db, id, sessao) };
  }
  const atual = typeof p.id === 'string' ? await ler(db, p.id) : null;
  if (!atual || !verLead(sessao,atual)) throw new Falha(404, 'Lead indisponível.');
  if (p.acao === 'atribuir') {
    if (!eAdmin(sessao)) throw new Falha(403,'Apenas administradores atribuem leads.');
    const u = (await contasCrm(db, false)).find((x) => x.id === p.utilizador);
    if (!u) throw new Falha(422,'Utilizador indisponível.');
    versaoOk(atual,p.versao);
    await lote(db, [
      db.prepare('UPDATE leads SET atribuido_a=?, atribuido_em=?, dono_origem=NULL, ver=ver+1 WHERE id=? AND ver=?').bind(u.id,Date.now(),atual.id,atual.ver),
      registoAuditoriaSeAlterou(db,sessao.id,'lead.atribuido','lead',atual.id,{utilizador:u.id}),
    ], () => new Falha(409,'O lead mudou. Atualize e tente novamente.'));
    return {lead:await devolver(db,atual.id,sessao)};
  }
  const assumir = p.acao === 'estado' && !atual.atribuido_a && !atual.dono_origem && atual.estado === 'Novo';
  if (!(assumir ? await autorizado(db,sessao) : await editarLead(db,sessao,atual))) throw new Falha(403,'Sem permissão para editar este lead.');
  const agora = Date.now();
  if (p.acao === 'conversa') {
    const texto = typeof p.corpo === 'string' ? p.corpo.trim() : '';
    if (!texto || texto.length > 2000) throw new Falha(422,'Indique um resumo até 2000 caracteres.');
    await db.batch([
      db.prepare("INSERT INTO lead_registos (id,lead,tipo,corpo,autor,criado_em) VALUES (?,?,'conversa',?,?,?)").bind('r_'+aleatorio(8),atual.id,texto,sessao.id,agora),
      registoAuditoria(db,sessao.id,'lead.conversa','lead',atual.id),
    ]);
    return {lead:await devolver(db,atual.id,sessao)};
  }
  if (p.acao === 'nota') {
    const texto = typeof p.corpo === 'string' ? p.corpo.trim() : '';
    if (!texto || texto.length > 2000) throw new Falha(422, 'Escreva uma nota até 2000 caracteres.');
    const id = 'n_' + aleatorio(8);
    await db.batch([
      db.prepare('INSERT INTO lead_notas (id,lead,corpo,autor,criado_em) VALUES (?,?,?,?,?)').bind(id, atual.id, texto, sessao.id, agora),
      registoAuditoria(db, sessao.id, 'lead.nota', 'lead', atual.id), // sem o texto: pode ter dados pessoais
    ]);
    return { lead: await devolver(db, atual.id,sessao) };
  }
  if (atual.cliente) throw new Falha(409, 'Este lead já foi convertido em cliente.');
  versaoOk(atual, p.versao);
  if (p.acao === 'estado') {
    if (!ESTADOS.includes(p.estado)) throw new Falha(422, 'Estado inválido.');
    if (p.estado === atual.estado) return { lead: await devolver(db, atual.id,sessao) };
    // Estado, evento e auditoria no mesmo lote; sem alteração (versão mudou) a auditoria recua tudo e responde 409.
    await lote(db, [
      db.prepare('UPDATE leads SET atribuido_a = COALESCE(atribuido_a, ?), estado = ?, ver = ver + 1, atualizado_em = ? WHERE id = ? AND ver = ? AND cliente IS NULL').bind(sessao.id, p.estado, agora, atual.id, atual.ver),
      registoAuditoriaSeAlterou(db, sessao.id, 'lead.estado', 'lead', atual.id, { de: atual.estado, para: p.estado }),
      db.prepare("INSERT INTO lead_registos (id,lead,tipo,corpo,autor,criado_em) VALUES (?,?,'evento',?,?,?)").bind('e_'+aleatorio(8),atual.id,p.estado,sessao.id,agora),
    ], () => new Falha(409, 'O lead foi alterado. Atualize a página e tente novamente.'));
    return { lead: await devolver(db, atual.id,sessao) };
  }
  // Converter: cria o cliente com as regras da carteira (sem id, nunca edita um existente) e liga-o ao lead.
  if (!p.cliente || typeof p.cliente !== 'object') throw new Falha(422, 'Indique os dados do cliente.');
  const { id: _ignorado, ver: _v, ...dados } = p.cliente;
  // Um UPDATE sem correspondência não é erro SQL. A coluna lead NOT NULL
  // obriga o lote inteiro a recuar se o cliente novo não ficou ligado.
  const vincular = (id) => [
    db.prepare("UPDATE leads SET estado = 'Ganho', cliente = ?, ver = ver + 1, atualizado_em = ? WHERE id = ? AND ver = ? AND cliente IS NULL")
      .bind(id, agora, atual.id, atual.ver),
    db.prepare(`INSERT INTO lead_registos (id,lead,tipo,corpo,autor,criado_em)
      VALUES (?,(SELECT id FROM leads WHERE id=? AND cliente=? AND ver=? AND estado='Ganho'),
        'evento','Convertido em cliente',?,?)`).bind('e_'+aleatorio(8), atual.id, id, atual.ver+1, sessao.id, agora),
    registoAuditoria(db, sessao.id, 'lead.convertido', 'lead', atual.id, { cliente: id }),
  ];
  let cliente;
  try {
    cliente = await gravar(db, sessao, dados, null, null, vincular);
  } catch (e) {
    if (/NOT NULL constraint failed: lead_registos[.]lead/i.test(String(e.message)))
      throw new Falha(409, 'O lead foi alterado. Atualize a página e reveja os dados antes de converter.');
    if (/UNIQUE constraint failed: clientes[.]nif/i.test(String(e.message)))
      throw new Falha(409, 'Já existe um cliente com este NIF.');
    throw e;
  }
  return { lead: await devolver(db, atual.id,sessao), cliente };
}

// Formulário do site: sem sessão, só cria, nunca devolve dados guardados.
export async function publico(req, env, url) {
  const origemPedido = req.headers.get('origin');
  const permitidas = new Set([url.origin, ...(env.ORIGENS_SITE ? String(env.ORIGENS_SITE).split(',').map((s) => s.trim()) : SITE)]);
  const cors = origemPedido && permitidas.has(origemPedido)
    ? { 'Access-Control-Allow-Origin': origemPedido, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : {};
  if (origemPedido && !cors['Access-Control-Allow-Origin']) throw new Falha(403, 'Origem não autorizada.');
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return json(405, { erro: 'Método não suportado.' }, { Allow: 'POST, OPTIONS', ...cors });
  const responder = (estado, c) => json(estado, c, cors);
  try {
    if (Number(req.headers.get('content-length') || 0) > MAXIMO_PUBLICO) throw new Falha(413, 'Pedido demasiado longo.');
    const b = await corpo(req, MAXIMO_PUBLICO);
    // Honeypot: campo escondido no site. Quem o preenche recebe a mesma resposta, sem gravar.
    if (b && typeof b === 'object' && typeof b.website === 'string' && b.website.trim()) return responder(201, { ok: true });
    const l = normalizar(b, { exigirConsentimento: true, origem: ['home', 'landing-page'].includes(b?.origem) ? b.origem : 'site' });
    const db = env.DB; const agora = Date.now();
    const ip = await sha256((env.PEPPER || '') + ':' + (req.headers.get('cf-connecting-ip') || 'sem-ip'));
    const porIp = await db.prepare('SELECT count(*) n FROM leads WHERE ip_hash = ? AND criado_em > ?').bind(ip, agora - HORA).first();
    const total = await db.prepare('SELECT count(*) n FROM leads WHERE ip_hash IS NOT NULL AND criado_em > ?').bind(agora - HORA).first();
    if (porIp.n >= LIMITE_IP || total.n >= LIMITE_TOTAL) throw new Falha(429, 'Recebemos muitos pedidos. Tente novamente mais tarde.');
    // Duplo clique ou reenvio: o mesmo email nos últimos 10 minutos não cria outro lead.
    const repetido = await db.prepare('SELECT id FROM leads WHERE email = ? AND ip_hash = ? AND criado_em > ?').bind(l.email, ip, agora - 600000).first();
    if (repetido) return responder(201, { ok: true });
    const { id, stmt } = prepararLead(db, l, { ip });
    await db.batch([stmt, registoAuditoria(db, null, 'lead.criado', 'lead', id, { origem: l.origem })]);
    return responder(201, { ok: true });
  } catch (e) {
    if (!e.status) throw e;
    return responder(e.status, { erro: e.message });
  }
}
