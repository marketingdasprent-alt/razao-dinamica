import { Falha, aleatorio } from './util.mjs';
import { planear } from './mudancas.mjs';
import { gerar, gerarCliente, mesesDoCliente, emFalta, inserir } from './geracao.mjs';
import { auditar, registoAuditoria } from './auth.mjs';
import { tem, exigir, podeLer as leCarteira, carregarAcesso, lugarResponsavel } from './permissoes.mjs';

const ESTADOS = ['Ativo', 'Em onboarding', 'Suspenso'];
const REGIMES = ['mensal', 'trimestral', 'isento53'];
const TIPOS = ['Coletiva', 'Singular', 'Sem fins lucrativos'];
const COLUNAS = { nome: 'name', nif: 'nif', tipo: 'type', estado: 'status', regime: 'regime', cc: 'cc', tecnico: 'tc', cae: 'cae', email: 'email', telefone: 'phone', servicos: 'tags', primeiro_mes: 'firstMonth' };

export const nifLimpo = (v) => String(v ?? '').replace(/[ .-]/g, '');
// NIF português: prefixos válidos e dígito de controlo módulo 11.
export function nifValido(nif) {
  if (!/^\d{9}$/.test(nif)) return false;
  if (!(/^[12356789]/.test(nif) || /^(45|70|71|72|74|75|77|78|79|90|91|98|99)/.test(nif))) return false;
  const soma = [...nif.slice(0, 8)].reduce((s, d, i) => s + Number(d) * (9 - i), 0);
  const c = 11 - (soma % 11);
  return Number(nif[8]) === (c >= 10 ? 0 : c);
}

// Âmbito do cargo (todos os clientes ou só a carteira); permissoes.mjs decide.
export const podeLer = (sessao, c) => leCarteira(sessao, c);
const podeEditar = (sessao, c) => tem(sessao, 'clientes.editar') && podeLer(sessao, c);

// Forma esperada pelo front-end (nomes curtos herdados do protótipo).
export const paraFront = (l, verAvenca = true) => ({
  id: l.id, name: l.nome, nif: l.nif.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3'), type: l.tipo, status: l.estado, regime: l.regime,
  cc: l.cc, tc: l.tc, cae: l.cae, caeLabel: l.cae_label, email: l.email, phone: l.telefone, tags: JSON.parse(l.servicos),
  workers: l.trabalhadores, contab: l.contab, intracom: !!l.intracom, selo: !!l.selo, naoRes: !!l.nao_res, fee: verAvenca ? l.honorario : undefined, since: l.desde, firstMonth: l.primeiro_mes, lastMonth: l.ultimo_mes, suspendedWhy: l.suspenso_motivo, regimePending: !!l.regime_por_definir, debt: 0, ver: l.ver,
  extra: JSON.parse(l.dados || '{}'),
});

// Campos complementares da ficha: chave do formulário -> limite de caracteres.
export const EXTRA = { morada: 300, site: 200, irc: 60, rep_nome: 130, rep_nif: 20, rep_funcao: 60, rep_contacto: 160, capital: 30, forma: 60, conservatoria: 120, registo: 40, constituicao: 10 };

// Omitido (CSV, versões antigas do formulário) mantém o valor anterior.
function extra(entrada, anterior) {
  const antes = JSON.parse(anterior?.dados || '{}'), out = {};
  for (const [k, max] of Object.entries(EXTRA)) {
    const v = entrada?.[k] === undefined ? (antes[k] ?? '') : entrada[k];
    if (typeof v !== 'string' || v.length > max) throw new Falha(422, 'Verifique o campo ' + k + '.');
    if (v.trim()) out[k] = v.trim();
  }
  if (out.rep_nif && !nifValido(out.rep_nif = nifLimpo(out.rep_nif))) throw new Falha(422, 'NIF do representante inválido.');
  if (out.site && !/^(https?:\/\/)?[^\s/]+\.[^\s]+$/i.test(out.site)) throw new Falha(422, 'Verifique o sítio web.');
  if (out.constituicao && !/^\d{4}-\d{2}-\d{2}$/.test(out.constituicao)) throw new Falha(422, 'Verifique a data de constituição.');
  return JSON.stringify(out);
}

export async function listar(db, sessao) {
  const { results } = await db.prepare('SELECT * FROM clientes ORDER BY nome COLLATE NOCASE').all();
  return results.filter((c) => podeLer(sessao, c)).map((c) => paraFront(c, tem(sessao, 'clientes.avenca')));
}

// Primeiro mês de referência a tratar: AAAA-MM do formulário ou MM/AAAA das folhas. Devolve '' se for inválido.
export function mesInicial(v, hoje = new Date()) {
  const t = String(v ?? '').trim(), iso = /^(\d{4})-(\d{2})$/.exec(t), pt = /^(\d{1,2})\/(\d{4})$/.exec(t);
  const ano = Number(iso?.[1] ?? pt?.[2]), mes = Number(iso?.[2] ?? pt?.[1]);
  return ano >= 2000 && ano <= hoje.getFullYear() + 1 && mes >= 1 && mes <= 12 ? ano + '-' + String(mes).padStart(2, '0') : '';
}

// Um cliente pode ter vários emails (geral, RH, contas): até 5, separados por "; ".
export function emails(v) {
  const lista = String(v ?? '').split(/[;,\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
  if (lista.length > 5 || lista.some((x) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))) throw new Falha(422, 'Email inválido. Separe vários emails com ponto e vírgula (máximo 5).');
  return [...new Set(lista)].join('; ');
}

async function validar(db, sessao, entrada, anterior) {
  const txt = (k, max) => { const v = entrada?.[k] ?? ''; if (typeof v !== 'string' || v.length > max) throw new Falha(422, 'Verifique o campo ' + k + '.'); return v.trim(); };
  const nome = txt('name', 130), nif = nifLimpo(txt('nif', 20)), tipo = txt('type', 30), estado = txt('status', 30), regime = txt('regime', 20);
  const cc0 = txt('cc', 160), tc0 = txt('tc', 160), cae = txt('cae', 5), email = emails(txt('email', 400)), telefone = txt('phone', 40);
  const tags = (Array.isArray(entrada?.tags) ? entrada.tags.filter((t) => typeof t === 'string') : txt('tags', 200).split('|')).map((v) => v.trim()).filter(Boolean).slice(0, 12);
  if (!nome) throw new Falha(422, 'Indique o nome do cliente.');
  if (!nifValido(nif)) throw new Falha(422, 'NIF inválido. Verifique os nove algarismos.');
  if (!TIPOS.includes(tipo) || !ESTADOS.includes(estado) || !REGIMES.includes(regime)) throw new Falha(422, 'Verifique o tipo, o estado e o regime de IVA.');
  // O responsável pode vir como id (formulário) ou como email (folhas CSV).
  // Responsável: conta ativa cujo cargo trabalha obrigações (permissoes.lugarResponsavel); cargos antigos mantêm o seu lugar.
  const achar = async (v, lugar) => {
    // Responsável que não mudou: uma conta entretanto desativada não trava a edição dos outros campos.
    if (anterior && v === anterior[lugar]) return v;
    let u = await db.prepare('SELECT id, cargo FROM utilizadores WHERE (id = ? OR email = ?) AND ativo = 1').bind(v, v.toLowerCase()).first();
    // Folhas exportadas por quem não vê emails trazem o nome: aceita-se só se for único entre as contas ativas.
    if (!u) { const { results: n } = await db.prepare('SELECT id, cargo FROM utilizadores WHERE nome = ? COLLATE NOCASE AND ativo = 1 LIMIT 2').bind(v.trim()).all(); if (n.length === 1) u = n[0]; }
    const l = u ? lugarResponsavel(await carregarAcesso(db, u)) : '';
    return l === 'ambos' || l === lugar ? u.id : undefined;
  };
  const cc = await achar(cc0, 'cc'), tc = await achar(tc0, 'tc');
  if (!cc || !tc) throw new Falha(422, 'Selecione um contabilista e um técnico válidos.');
  const podeGravar = (c) => anterior ? podeEditar(sessao, c) : tem(sessao, 'clientes.criar') && podeLer(sessao, c);
  if (!podeGravar({ cc, tc }) || (anterior && !podeEditar(sessao, anterior))) throw new Falha(403, 'Sem permissão para alterar esta carteira.');
  if (cae && !/^\d{5}$/.test(cae)) throw new Falha(422, 'O CAE deve ter cinco algarismos.');
  if (telefone && !/^[+\d ().-]{5,40}$/.test(telefone)) throw new Falha(422, 'Verifique o telefone.');
  // Enquadramento fiscal (decide as obrigações aplicáveis). Em folhas CSV vem omitido e assume os valores de origem.
  const trabalhadores = entrada?.workers === undefined || entrada.workers === '' ? (anterior?.trabalhadores ?? 0) : Number(entrada.workers);
  if (!Number.isInteger(trabalhadores) || trabalhadores < 0 || trabalhadores > 9999) throw new Falha(422, 'O número de trabalhadores deve ser um inteiro entre 0 e 9999.');
  const contab = entrada?.contab ?? anterior?.contab ?? 'Por definir';
  if (!['Organizada', 'Simplificado', 'Por definir'].includes(contab)) throw new Falha(422, 'Verifique o tipo de contabilidade.');
  const bool = (k, antigo) => entrada?.[k] === undefined ? (antigo ?? 0) : (entrada[k] === true || entrada[k] === 'true' || entrada[k] === 1 || entrada[k] === 'on' ? 1 : 0);
  // Avença: só quem tem a permissão própria altera; os restantes preservam o valor.
  const feeIn = entrada?.fee;
  const honorario = tem(sessao, 'clientes.avenca') && feeIn !== undefined && feeIn !== '' ? Number(feeIn) : (anterior?.honorario ?? 0);
  if (!Number.isFinite(honorario) || honorario < 0 || honorario > 100000) throw new Falha(422, 'A avença deve estar entre 0 e 100 000 €.');
  const desde = entrada?.since === undefined || entrada.since === '' ? (anterior?.desde ?? new Date().getFullYear()) : Number(entrada.since);
  if (!Number.isInteger(desde) || desde < 1900 || desde > new Date().getFullYear()) throw new Falha(422, 'Indique o ano de início como cliente.');
  // Decide a partir de quando há obrigações: obrigatório ao criar, para ninguém nascer com atrasos anteriores à entrada.
  const primeiro_mes = entrada?.firstMonth === undefined && anterior ? anterior.primeiro_mes : mesInicial(entrada?.firstMonth);
  if (!primeiro_mes && !(anterior && anterior.primeiro_mes === '' && !entrada?.firstMonth)) throw new Falha(422, 'Indique o primeiro mês a tratar (mês e ano).');
  return { nome, nif, tipo, estado, regime, cc, tc, cae, email, telefone, servicos: JSON.stringify(tags), trabalhadores, contab, honorario, desde, primeiro_mes, dados: extra(entrada, anterior),
    intracom: bool('intracom', anterior?.intracom), selo: bool('selo', anterior?.selo), nao_res: bool('naoRes', anterior?.nao_res) };
}

const ENQUADRAMENTO = `INSERT INTO clientes_enquadramento (cliente,desde,tipo,regime,trabalhadores,contab,intracom,selo,nao_res,autor,em)
  SELECT id,'',tipo,regime,trabalhadores,contab,intracom,selo,nao_res,?,? FROM clientes WHERE id IN (SELECT value FROM json_each(?))`;

// Prévia de uma edição: diz o que é preciso decidir e o que vai acontecer. Não grava nada.
export async function previa(db, sessao, entrada, mudanca) {
  exigir(sessao, 'clientes.editar', 'O seu cargo tem acesso só de leitura à carteira.');
  const anterior = typeof entrada?.id === 'string' ? await db.prepare('SELECT * FROM clientes WHERE id = ?').bind(entrada.id).first() : null;
  if (!anterior || !podeEditar(sessao, anterior)) throw new Falha(404, 'Cliente indisponível.');
  if (entrada.ver !== anterior.ver) throw new Falha(409, 'O cliente foi alterado. Volte à ficha e tente novamente.');
  const { pede, faltam, plano, marca } = await planear(db, sessao, anterior, await validar(db, sessao, entrada, anterior), mudanca || {});
  return { pede, faltam, plano, marca };
}

// O cliente já está guardado e auditado. Gerar o plano é um passo seguinte e repetível (rotina diária e "Repetir" no Painel):
// se falhar, isso não pode transformar um cliente criado em resposta de erro nem duplicá-lo numa repetição do utilizador.
async function geracaoSecundaria(db, id) {
  try { await gerarCliente(db, id); } catch (e) { console.error('geração das obrigações adiada', id, String(e?.message || e)); }
}

export async function gravar(db, sessao, entrada, mudanca = null, marca = null, conversao = null) {
  if (!entrada || typeof entrada !== 'object') throw new Falha(422, 'Indique os dados do cliente.');
  exigir(sessao, entrada.id ? 'clientes.editar' : 'clientes.criar', 'O seu cargo tem acesso só de leitura à carteira.');
  const agora = Date.now();
  const anterior = entrada.id ? await db.prepare('SELECT * FROM clientes WHERE id = ?').bind(entrada.id).first() : null;
  if (entrada.id && (!anterior || !podeEditar(sessao, anterior))) throw new Falha(404, 'Cliente indisponível.');
  if (anterior && entrada.ver !== anterior.ver) throw new Falha(409, 'O cliente foi alterado. Volte à ficha e tente novamente.');
  const c = await validar(db, sessao, entrada, anterior);
  const repetido = await db.prepare('SELECT id FROM clientes WHERE nif = ? AND id <> ?').bind(c.nif, anterior?.id ?? '').first();
  if (repetido) throw new Falha(409, 'Já existe um cliente com este NIF.');
  if (anterior) {
    const p = await planear(db, sessao, anterior, c, mudanca || {});
    if (Object.values(p.pede).some(Boolean)) {
      if (p.faltam.length || !marca) throw new Falha(422, 'Esta alteração mexe em trabalho existente. Veja a prévia e confirme.', { previa: true });
      if (marca !== p.marca) throw new Falha(409, 'Os dados mudaram desde a prévia. Reveja a nova prévia antes de confirmar.', { previa: true });
    }
    // O rótulo do CAE só se mantém se o CAE não mudou. Versão diferente dá NULL em "ver" e desfaz o lote inteiro.
    const dados = db.prepare(`UPDATE clientes SET nome=?,nif=?,tipo=?,estado=?,regime=?,cc=?,tc=?,cae=?,cae_label=?,email=?,telefone=?,servicos=?,trabalhadores=?,contab=?,honorario=?,intracom=?,selo=?,nao_res=?,desde=?,primeiro_mes=?,dados=?,regime_por_definir=?,ultimo_mes=?,suspenso_motivo=?,ver=CASE WHEN ver=? THEN ver+1 END,atualizado_em=?
      WHERE id=?`).bind(c.nome, c.nif, c.tipo, c.estado, c.regime, c.cc, c.tc, c.cae, c.cae === anterior.cae ? anterior.cae_label : '', c.email, c.telefone, c.servicos, c.trabalhadores, c.contab, c.honorario, c.intracom, c.selo, c.nao_res, c.desde, c.primeiro_mes, c.dados, c.regime_por_definir, c.ultimo_mes, c.suspenso_motivo, anterior.ver, agora, anterior.id);
    // Alteração, plano de obrigações e auditoria no mesmo lote (cobre mudança de regime e suspensão).
    const rasto = registoAuditoria(db, sessao.id, 'cliente.alterado', 'cliente', anterior.id, { campos: Object.keys(c).filter((k) => String(c[k]) !== String(anterior[k])), ...p.resumo });
    try { await db.batch([dados, ...p.stmts, rasto]); } catch (e) {
      if (/NOT NULL/i.test(String(e.message))) throw new Falha(409, 'O cliente foi alterado. Volte à ficha e tente novamente.', { previa: true });
      throw e;
    }
    // Sem decisões em jogo, uma falha a gerar fica registada e não impede de guardar.
    if (!p.gerado) await geracaoSecundaria(db, anterior.id);
    return paraFront(await db.prepare('SELECT * FROM clientes WHERE id = ?').bind(anterior.id).first(), tem(sessao, 'clientes.avenca'));
  }
  const id = 'c_' + aleatorio(8);
  const criar = db.prepare(`INSERT INTO clientes (id,nome,nif,tipo,estado,regime,cc,tc,cae,email,telefone,servicos,trabalhadores,contab,honorario,intracom,selo,nao_res,desde,primeiro_mes,dados,criado_em,atualizado_em)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id, c.nome, c.nif, c.tipo, c.estado, c.regime, c.cc, c.tc, c.cae, c.email, c.telefone, c.servicos, c.trabalhadores, c.contab, c.honorario, c.intracom, c.selo, c.nao_res, c.desde, c.primeiro_mes, c.dados, agora, agora);
  const enquadrar = db.prepare(ENQUADRAMENTO).bind(sessao.id, agora, JSON.stringify([id]));
  if (conversao) {
    // Cliente novo, sem histórico anterior. Gerar com as mesmas regras da admissão.
    const novo = { ...c, id, regime_por_definir: 0, ultimo_mes: '' };
    const linhas = emFalta(novo, [], new Set(), mesesDoCliente(novo, new Date(agora)));
    const lote = [criar, ...conversao(id), enquadrar,
      registoAuditoria(db, sessao.id, 'cliente.criado', 'cliente', id)];
    for (let i = 0; i < linhas.length; i += 1000) lote.push(inserir(db, linhas.slice(i, i + 1000)));
    await db.batch(lote);
  } else {
    await db.batch([criar, enquadrar, registoAuditoria(db, sessao.id, 'cliente.criado', 'cliente', id)]);
    await geracaoSecundaria(db, id);
  }
  return paraFront(await db.prepare('SELECT * FROM clientes WHERE id = ?').bind(id).first(), tem(sessao, 'clientes.avenca'));
}

function lerCsv(texto) {
  if (typeof texto !== 'string' || texto.length > 45000) throw new Falha(422, 'Utilize um CSV UTF-8 de até 45 000 caracteres.');
  const raw = texto.replace(/^\uFEFF/, ''); const sep = raw.split(/\r?\n/, 1)[0].includes(';') ? ';' : ',';
  const regs = []; let row = [], campo = '', aspas = false, fechado = false, linha = 1, inicio = 1;
  const add = () => { row.push(campo); campo = ''; fechado = false; };
  const fim = () => { add(); if (row.some((c) => c.trim())) regs.push({ linha: inicio, row }); row = []; };
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (aspas) { if (c === '"' && raw[i + 1] === '"') { campo += '"'; i++; } else if (c === '"') { aspas = false; fechado = true; } else { campo += c; if (c === '\n') linha++; } }
    else if (c === sep) add();
    else if (c === '\r' || c === '\n') { if (c === '\r' && raw[i + 1] === '\n') i++; fim(); inicio = ++linha; }
    else if (c === '"' && !campo && !fechado) aspas = true;
    else if (c === '"' || fechado) throw new Falha(422, 'Aspas inválidas na linha ' + linha + '.');
    else campo += c;
  }
  if (aspas) throw new Falha(422, 'Aspas por fechar no CSV.');
  fim();
  if (regs.length > 201) throw new Falha(422, 'A prévia aceita até 200 registos.');
  return regs;
}

// Prévia: valida tudo e não grava. A importação definitiva reutiliza este resultado.
export async function prever(db, sessao, csv) {
  exigir(sessao, 'clientes.criar', 'Sem permissão para preparar importações.');
  const [cab, ...regs] = lerCsv(csv);
  const campos = cab?.row.map((c) => c.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''));
  if (!campos || !regs.length || !['nome', 'nif', 'tipo', 'estado', 'regime', 'cc', 'tecnico', 'primeiro_mes'].every((c) => campos.includes(c)) || campos.some((c) => !Object.hasOwn(COLUNAS, c)) || new Set(campos).size !== campos.length) {
    throw new Falha(422, 'Cabeçalho inválido. Use o modelo e retire colunas não suportadas.');
  }
  const { results } = await db.prepare('SELECT nif FROM clientes').all();
  const nifs = new Set(results.map((r) => r.nif)); const linhas = [];
  for (const { linha, row } of regs) {
    try {
      if (row.length !== campos.length) throw new Falha(422, 'Número de colunas diferente do cabeçalho.');
      const cliente = await validar(db, sessao, Object.fromEntries(campos.map((c, i) => [COLUNAS[c], row[i]])));
      if (nifs.has(cliente.nif)) throw new Falha(422, 'NIF repetido na carteira ou no ficheiro.');
      nifs.add(cliente.nif); linhas.push({ linha, cliente });
    } catch (e) { if (!e.status) throw e; linhas.push({ linha, erro: e.message }); }
  }
  return linhas;
}

// Importação atómica: só avança se a prévia não tiver erros.
export async function importar(db, sessao, csv) {
  const linhas = await prever(db, sessao, csv);
  if (linhas.some((l) => l.erro)) throw new Falha(422, 'Corrija os erros da prévia antes de importar.');
  const agora = Date.now(); const ano = new Date().getFullYear();
  const ids = linhas.map(() => 'c_' + aleatorio(8));
  await db.batch([...linhas.map(({ cliente: c }, i) => db.prepare(`INSERT INTO clientes (id,nome,nif,tipo,estado,regime,cc,tc,cae,email,telefone,servicos,trabalhadores,contab,honorario,intracom,selo,nao_res,desde,primeiro_mes,criado_em,atualizado_em)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(ids[i], c.nome, c.nif, c.tipo, c.estado, c.regime, c.cc, c.tc, c.cae, c.email, c.telefone, c.servicos, c.trabalhadores, c.contab, c.honorario, c.intracom, c.selo, c.nao_res, ano, c.primeiro_mes, agora, agora)),
    db.prepare(ENQUADRAMENTO).bind(sessao.id, agora, JSON.stringify(ids)),
    registoAuditoria(db, sessao.id, 'clientes.importados', 'cliente', null, { total: linhas.length })]);
  const { results } = await db.prepare('SELECT * FROM clientes WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(ids)).all();
  await gerar(db, results, (c) => mesesDoCliente(c));
  return linhas.length;
}
