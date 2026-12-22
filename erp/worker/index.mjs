import { Falha, json, corpo } from './util.mjs';
import { listar, gravar, previa, prever, importar } from './clientes.mjs';
import { periodo, alterar, impedir, manter, validarRegra, confirmarRegime, registarManual } from './obrigacoes.mjs';
import * as geracao from './geracao.mjs';
import * as tarefas from './tarefas.mjs';
import * as horas from './horas.mjs';
import * as acessos from './acessos.mjs';
import * as auditoria from './auditoria.mjs';
import * as cofre from './cofre.mjs';
import * as documentos from './documentos.mjs';
import * as leads from './leads.mjs';
import * as pedidos from './pedidos.mjs';
import * as contactos from './contactos.mjs';
import * as portal from './portal.mjs';
import * as utilizadores from './utilizadores.mjs';
import { entrar, sair, sessaoDe, mudarPalavra, confirmar, publico } from './auth.mjs';
import { accessAtivo, isento, verificarAccess } from './access.mjs';
import * as cargos from './cargos.mjs';
import { tem, carregarAcesso, lugarResponsavel } from './permissoes.mjs';

// D03: módulos fora do âmbito do MVP. A API responde 404 e o arranque omite-os; retirar daqui reverte.
// POST /api/publico/lead (formulário do site) mantém-se ativo.
export const MODULOS_OCULTOS = new Set([]);

const CABECALHOS = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'sha256-2zUKuuNVl7emdei5JuCftho2B4k5QDFJu55AwUfHwtw='; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};

const liberadas = new Set([
  'publico/lead','leads','auth/entrar','auth/eu','auth/prazo','auth/sair','auth/palavra','auth/confirmar','arranque',
  'clientes','clientes/previa','clientes/prever','clientes/importar','acessos','acessos/pedido',
  'cofre/guardar','cofre/utilizadores','cofre/procurar','cofre/revelar','cofre/registo',
  // Prévia local (A1): tarefas, horas e documentos para o painel do cliente.
  'tarefas','tarefas/eventos','horas','horas/totais','cronometro','documentos','documentos/acompanhamento','documentos/pasta','documentos/classificar','documentos/carregar','documentos/ficheiro','periodo','obrigacoes/manual',
  // Equipa: cadastro de colaboradores e cargos (só o Administrador gere; ver permissoes.mjs).
  'utilizadores','utilizadores/cargo','utilizadores/editar','utilizadores/trabalho','utilizadores/desativar','utilizadores/reativar','utilizadores/repor','utilizadores/cofre','utilizadores/sessoes/terminar','cargos','cargos/editar','cargos/eliminar'
]);
export async function tratar(req, env) {
  const url = new URL(req.url); const https = url.protocol === 'https:';
  if (!url.pathname.startsWith('/api/')) return null;
  if (!liberadas.has(url.pathname.slice(5))) throw new Falha(404, 'Módulo em desenvolvimento.');
  // Formulário do site: outra origem, sem sessão; regras próprias em leads.publico.
  if (url.pathname === '/api/publico/lead') {
    if (env.HOMOLOGACAO === '1') throw new Falha(404, 'Endereço indisponível.');
    return leads.publico(req, env, url);
  }
  // CSRF: pedidos que alteram dados só da própria origem (e cookie SameSite=Strict).
  if (req.method !== 'GET' && req.headers.get('origin') !== url.origin) throw new Falha(403, 'Pedido de origem inválida.');
  // Portal do cliente (C2): sessão própria (cookie rd_portal); nunca usa a sessão da equipa.
  if (url.pathname.startsWith('/api/portal/')) return portal.tratar(req, env, url);
  const db = env.DB; const rota = req.method + ' ' + url.pathname;
  if (rota === 'POST /api/auth/entrar') {
    const r = await entrar(db, env.PEPPER, await corpo(req), https, req.headers.get('user-agent'), req.headers.get('cf-connecting-ip') || '');
    return json(200, { utilizador: r.utilizador }, { 'Set-Cookie': r.cookie });
  }
  const prazo = rota === 'GET /api/auth/prazo';
  const sessao = await sessaoDe(db, req, prazo);
  if (!sessao) throw new Falha(401, 'Sessão inválida.');
  if (prazo) return json(200, sessao);
  if (rota === 'GET /api/notas') return json(200, await db.prepare('SELECT texto,ver FROM notas_rapidas WHERE utilizador = ?').bind(sessao.id).first() || { texto: '', ver: 0 });
  if (rota === 'POST /api/notas') {
    const p = await corpo(req);
    if (typeof p.texto !== 'string' || p.texto.length > 20000 || !Number.isInteger(p.ver)) throw new Falha(422, 'A nota deve ter até 20 000 caracteres.');
    const r = await db.prepare(`INSERT INTO notas_rapidas(utilizador,texto,ver) SELECT ?,?,1 WHERE ? = 0
      ON CONFLICT(utilizador) DO UPDATE SET texto=excluded.texto,ver=notas_rapidas.ver+1 WHERE notas_rapidas.ver = ?`).bind(sessao.id,p.texto,p.ver,p.ver).run();
    if (!(r.meta?.changes ?? r.changes)) {
      if (p.ver > 0) {
        const u = await db.prepare('UPDATE notas_rapidas SET texto=?,ver=ver+1 WHERE utilizador=? AND ver=?').bind(p.texto,sessao.id,p.ver).run();
        if (!(u.meta?.changes ?? u.changes)) throw new Falha(409, 'A nota mudou noutra janela. Copie o seu texto antes de voltar a abrir.');
      } else throw new Falha(409, 'A nota mudou noutra janela. Copie o seu texto antes de voltar a abrir.');
    }
    return json(200, { ok: true });
  }
  if (rota === 'GET /api/auth/eu') return json(200, { utilizador: publico(sessao) });
  if (rota === 'POST /api/auth/sair') return json(200, { ok: true }, { 'Set-Cookie': await sair(db, sessao, https) });
  if (rota === 'POST /api/auth/palavra') { await mudarPalavra(db, env.PEPPER, sessao, await corpo(req)); return json(200, { ok: true }); }
  if (sessao.deve_mudar_pw) throw new Falha(403, 'Altere a palavra-passe temporária antes de continuar.');
  if (rota === 'POST /api/auth/confirmar') return json(200, await confirmar(db, env.PEPPER, sessao, await corpo(req)));
  // Ver a equipa: equipa.consultar; gerir contas e cargos: só o Administrador (worker/permissoes.mjs).
  if (rota === 'GET /api/cargos') return json(200, await cargos.listar(db, sessao));
  if (rota === 'POST /api/cargos') return json(201, await cargos.criar(db, sessao, await corpo(req)));
  if (rota === 'POST /api/cargos/editar') return json(200, await cargos.editar(db, sessao, await corpo(req)));
  if (rota === 'POST /api/cargos/eliminar') return json(200, await cargos.eliminar(db, sessao, await corpo(req)));
  if (rota === 'POST /api/utilizadores/cargo') return json(200, await cargos.atribuir(db, sessao, await corpo(req)));
  if (rota === 'GET /api/utilizadores') return json(200, await utilizadores.listar(db, sessao));
  if (rota === 'POST /api/utilizadores') return json(201, await utilizadores.criar(db, env.PEPPER, sessao, await corpo(req)), { 'Cache-Control': 'no-store, max-age=0' });
  if (rota === 'POST /api/utilizadores/editar') return json(200, await utilizadores.editar(db, env.PEPPER, sessao, await corpo(req)), { 'Cache-Control': 'no-store, max-age=0' });
  if (rota === 'POST /api/utilizadores/trabalho') return json(200, await utilizadores.trabalho(db, sessao, await corpo(req)));
  if (rota === 'POST /api/utilizadores/desativar') return json(200, await utilizadores.desativar(db, sessao, await corpo(req)));
  if (rota === 'POST /api/utilizadores/reativar') return json(200, await utilizadores.reativar(db, sessao, await corpo(req)));
  if (rota === 'POST /api/utilizadores/repor') return json(200, await utilizadores.repor(db, env.PEPPER, sessao, await corpo(req)), { 'Cache-Control': 'no-store, max-age=0' });
  if (rota === 'POST /api/utilizadores/cofre') return json(200, await utilizadores.exigirNoCofre(db, sessao, await corpo(req)));
  if (rota === 'POST /api/utilizadores/sessoes/terminar') return json(200, await utilizadores.terminarSessoes(db, sessao, await corpo(req)));
  if (rota === 'GET /api/arranque') {
    const { results } = await db.prepare('SELECT id,nome,perfil,email,cargo FROM utilizadores WHERE ativo = 1 ORDER BY nome').all();
    // Por pessoa, só o necessário para as listas de responsáveis (o servidor volta a validar ao gravar).
    const acc = new Map(); for (const u of results) acc.set(u.id, { id: u.id, ...(await carregarAcesso(db, u)) });
    const iniciais = (n) => n.split(/\s+/).filter(Boolean).map((p) => p[0]).join('').slice(0, 3).toUpperCase();
    return json(200, { eu: publico(sessao), utilizadores: results.map((u) => ({ id: u.id, name: u.nome, role: u.perfil, cargo: acc.get(u.id).cargoInfo?.nome || '', ambito: acc.get(u.id).ambito, tarefas: tem(acc.get(u.id), 'tarefas.editar'), resp: lugarResponsavel(acc.get(u.id)),
      email: tem(sessao, 'equipa.consultar') ? u.email : undefined, initials: iniciais(u.nome), cap: 0 })), clientes: await listar(db, sessao), tarefas: await tarefas.listar(db, sessao), acessos: await acessos.listar(db, sessao), documentos: await documentos.listar(db, sessao), pastas: await documentos.listarPastas(db, sessao), pedidos: [], contactos: [], leads: await leads.listar(db, sessao) });
  }
  if (rota === 'POST /api/clientes') { const b = await corpo(req); return json(200, { cliente: await gravar(db, sessao, b?.cliente, b?.mudanca, b?.marca) }); }
  if (rota === 'POST /api/clientes/previa') { const b = await corpo(req); return json(200, await previa(db, sessao, b?.cliente, b?.mudanca)); }
  if (rota === 'POST /api/clientes/prever') return json(200, { linhas: await prever(db, sessao, (await corpo(req))?.csv) });
  if (rota === 'POST /api/clientes/importar') return json(200, { importados: await importar(db, sessao, (await corpo(req))?.csv) });
  if (rota === 'GET /api/periodo') {
    // Parâmetro ausente valia 0 (janeiro) e gerava obrigações sem pedido explícito (RD-QA-01 A-6).
    const num = (k) => { const v = url.searchParams.get(k); return v === null || v.trim() === '' ? NaN : Number(v); };
    return json(200, await periodo(db, sessao, num('y'), num('m')));
  }
  if (rota === 'POST /api/obrigacoes/regras/validar') { const c = await corpo(req); return json(200, await validarRegra(db, sessao, c?.id, c?.nota)); }
  if (rota === 'POST /api/obrigacoes/regime/confirmar') return json(200, await confirmarRegime(db, sessao, (await corpo(req))?.cliente));
  if (rota === 'POST /api/obrigacoes/alterar') return json(200, { eventos: await alterar(db, sessao, (await corpo(req))?.pedidos) });
  if (rota === 'POST /api/obrigacoes/impedimento') return json(200, await impedir(db, sessao, await corpo(req)));
  if (rota === 'POST /api/obrigacoes/manual') return json(200, await registarManual(db, sessao, await corpo(req)));
  if (rota === 'POST /api/obrigacoes/manter') return json(200, await manter(db, sessao, await corpo(req)));
  if (rota === 'GET /api/geracao') return json(200, await geracao.estado(db, sessao));
  if (rota === 'POST /api/geracao') return json(200, await geracao.operar(db, sessao, await corpo(req)));
  if (rota === 'POST /api/leads' && !MODULOS_OCULTOS.has('leads')) return json(200, await leads.operar(db, sessao, await corpo(req)));
  if (rota === 'POST /api/tarefas') return json(200, { tarefa: await tarefas.operar(db, sessao, await corpo(req)) });
  if (rota === 'GET /api/horas') return json(200, { horas: await horas.listar(db, sessao, url.searchParams.get('de') || '', url.searchParams.get('ate') || '', url.searchParams.get('utilizador') || '') });
  if (rota === 'POST /api/horas') return json(200, { registo: await horas.registar(db, sessao, await corpo(req)) });
  if (rota === 'POST /api/horas/apagar') { await horas.apagar(db, sessao, (await corpo(req))?.id); return json(200, { ok: true }); }
  // Agente A (RD-MVP-01): histórico de tarefas, cronómetro no servidor, totais e correção de horas.
  if (rota === 'GET /api/tarefas/eventos') return json(200, { eventos: await tarefas.eventos(db, sessao, url.searchParams.get('id') || '') });
  if (rota === 'GET /api/cronometro') return json(200, { cronometro: await horas.cronometro(db, sessao) });
  if (rota === 'POST /api/cronometro') return json(200, await horas.cronometrar(db, sessao, await corpo(req)));
  if (rota === 'GET /api/horas/totais') return json(200, await horas.totais(db, sessao, { cliente: url.searchParams.get('cliente') || '', tarefa: url.searchParams.get('tarefa') || '' }));
  if (rota === 'POST /api/horas/corrigir') return json(200, { registo: await horas.corrigir(db, sessao, await corpo(req)) });
  if (rota === 'POST /api/acessos') return json(200, { acesso: await acessos.gravar(db, sessao, await corpo(req)) });
  if (rota === 'POST /api/acessos/pedido') return json(200, await acessos.pedir(db, sessao, await corpo(req)));
  if (rota === 'POST /api/cofre/guardar') return json(200, await cofre.guardar(db, env, sessao, await corpo(req)));
  if (rota === 'GET /api/cofre/utilizadores') return json(200, await cofre.utilizadores(db, env, sessao), { 'Cache-Control': 'no-store, max-age=0', Pragma: 'no-cache' });
  if (rota === 'POST /api/cofre/procurar') return json(200, await cofre.procurar(db, sessao, await corpo(req)), { 'Cache-Control': 'no-store, max-age=0' });
  if (rota === 'POST /api/cofre/revelar') return json(200, await cofre.revelar(db, env, sessao, await corpo(req)), { 'Cache-Control': 'no-store, max-age=0', Pragma: 'no-cache' });
  if (rota === 'GET /api/auditoria') { const q = url.searchParams; return json(200, await auditoria.listar(db, sessao, { utilizador: q.get('utilizador') || '', acao: q.get('acao') || '', de: q.get('de') || '', ate: q.get('ate') || '' })); }
  if (rota === 'GET /api/documentos/acompanhamento') return json(200, await documentos.acompanhamento(db, sessao, Number(url.searchParams.get('ano'))));
  if (rota === 'POST /api/documentos/classificar') return json(200, { ficheiros: await documentos.classificarNomes(db, sessao, (await corpo(req))?.nomes) });
  if (rota === 'POST /api/documentos/carregar') {
    if (Number(req.headers.get('content-length') || 0) > documentos.MAXIMO) throw new Falha(413, 'Ficheiro acima de 15 MB.');
    // B: com X-Pedido o documento liga-se ao pedido (mesmo cliente) e o pedido passa a 'recebido'.
    const idPedido = req.headers.get('x-pedido');
    if (idPedido) return json(200, await pedidos.carregarComPedido(db, env, sessao, idPedido, req.headers.get('x-nome'), await req.arrayBuffer()));
    return json(200, { documento: await documentos.carregar(db, env, sessao, req.headers.get('x-nome'), await req.arrayBuffer(), req.headers.get('x-cliente') ? { cliente: req.headers.get('x-cliente'), tipo: req.headers.get('x-tipo'), mes: req.headers.get('x-mes'), trimestre: req.headers.get('x-trimestre'), ano: req.headers.get('x-ano'), pasta: req.headers.get('x-pasta') } : undefined) });
  }
  if (rota === 'POST /api/documentos/pasta') return json(200, await documentos.gerirPastas(db, sessao, await corpo(req)));
  if (rota === 'GET /api/documentos/ficheiro') return documentos.descarregar(db, env, sessao, url.searchParams.get('id'));
  /* B: pedidos de documentos e comunicação */
  if (rota === 'POST /api/pedidos') return json(200, { pedido: await pedidos.operar(db, sessao, await corpo(req)) });
  if (rota === 'POST /api/contactos') return json(200, { contacto: await contactos.operar(db, sessao, await corpo(req)) });
  if (rota === 'GET /api/cofre/registo') return json(200, await cofre.registo(db, sessao));
  if (url.pathname === '/api/portal-contas' || url.pathname === '/api/portal-contas/desativar' || url.pathname === '/api/portal-contas/repor') return portal.contas(req, env, url, sessao); // C2: contas do portal geridas pela equipa
  throw new Falha(404, 'Endereço indisponível.');
}

// Logs sem segredos: só nome, mensagem e 3 linhas da pilha, com valores sensíveis e cadeias longas omitidos.
const SENSIVEL = /\b((?:palavra|senha|password|segredo|cifra|token|hash|sal|iv|chave|cookie|authorization|pepper)[a-z_]*"?\s*[:=]\s*)("[^"]*"|'[^']*'|[^\s,;)}]+)/gi;
export const limparLog = (t) => String(t ?? '').replace(SENSIVEL, '$1[omitido]').replace(/[A-Za-z0-9+/_-]{24,}={0,2}/g, '[omitido]');
export function registarErro(e) {
  console.error('Erro interno', limparLog(e?.name || 'Error') + ': ' + limparLog(e?.message), limparLog(String(e?.stack || '').split('\n').slice(1, 4).join(' | ')));
}

export default {
  async fetch(req, env) {
    let resposta;
    try {
      const url = new URL(req.url);
      if (accessAtivo(env) && !isento(url, req.method) && !(await verificarAccess(req, env))) resposta = json(403, { erro: 'Acesso negado.' });
      else resposta = (await tratar(req, env)) || await env.ASSETS.fetch(req);
    } catch (e) {
      if (!e.status) registarErro(e);
      resposta = json(e.status || 500, e.status ? { ...(e.extra || {}), erro: e.message } : { erro: 'Não foi possível concluir o pedido.' });
    }
    const r = new Response(resposta.body, resposta);
    for (const [k, v] of Object.entries(CABECALHOS)) r.headers.set(k, v);
    if (env.HOMOLOGACAO === '1') r.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    return r;
  },
  // Geração diária (triggers.crons em wrangler.jsonc). As falhas por cliente ficam na base; um erro geral fica nos registos do Worker.
  async scheduled(_evento, env) {
    // Geração diária suspensa nesta distribuição.
  },
};
