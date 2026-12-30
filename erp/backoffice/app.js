/* Razão Dinâmica ERP, protótipo navegável. Router por hash, sem dependências. Dados: data.js (sintéticos). */
(function () {
  'use strict';
  const R = window.RD;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const listaEmails = (v) => String(v || '').split(/[;,\s]+/).filter((x) => x.includes('@'));
  const ic = (id, cls) => `<svg class="i ${cls || ''}" aria-hidden="true" focusable="false"><use href="#${id}"/></svg>`;
  const fmtD = (d) => (d ? d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
  const fmtDs = (d) => (d ? d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' }) : '');
  const eur = (n) => n.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });
  const U = (id) => R.users.find((u) => u.id === id) || { name: 'Sem responsável', initials: '?' };
  const C = (id) => fluxo.clientes?.find(c => c.id === id) || R.clients.find(c => c.id === id);
  // "Bloqueada" (bl) deixou de existir: um valor antigo mostra-se como "Com impedimento" (opção A).
  const ST = (id) => R.STATES.find((s) => s.id === (id === 'bl' ? 'ad' : id));
  const OB = (id) => R.OBLIGATIONS.find((o) => o.id === id);
  const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  const app = {
    role: 'AD', perfil: null, density: 'normal', real: true, me: null, deveMudarPw: false,
    map: { y: 2026, m: 10, q: '', owner: '', regime: '', st: null, risk: false, hidden: new Set(['m30']), sel: new Set(), undo: null },
    clients: { q: '', status: '', owner: '', page: 1, sort: 'name' },
    lastFocus: null
  };

  const navStateKey = 'rd-ux02-nav';
  const mapPositionKey = 'rd-ux02-map';
  function lerPreferencia(key, fallback) {
    try { return JSON.parse(sessionStorage.getItem(key)) || fallback; }
    catch { return fallback; }
  }
  function guardarPreferencia(key, data) {
    try { sessionStorage.setItem(key, JSON.stringify(data)); } catch { /* Modo privado. */ }
  }
  const navState = lerPreferencia(navStateKey, {});
  // Referência temporal única: hoje (fuso do gabinete em modo real) e período de trabalho (mês anterior).
  const referencia = window.RDUI.periodoPadrao(R.TODAY);
  app.map.y = referencia.y; app.map.m = referencia.m;
  const rotuloPeriodo = (y, m) => MONTHS[m].toLowerCase() + ' de ' + y;
  const refPeriodos = () => window.RDUI.periodosComPrazos(R.TODAY);
  const filtroCarteira = (item) => {
    return carteiraVisivel().some(cliente => cliente.id === item.client);
  };
  const busca = (valor) => String(valor ?? '').normalize('NFD')
    .replace(/\p{M}/gu, '').toLocaleLowerCase('pt-PT').trim();
  const soDigitos = (valor) => String(valor ?? '').replace(/\D/g, '');

  const fluxo = { eventos: [], pronto: false, pendente: false };
  const podeVer = () => true;
  const eventosDaCelula = (y, m, c, o) => fluxo.eventos.filter(e => e.y === y && e.m === m && e.c === c && e.o === o);
  const dataEvento = (e) => new Date(e.at).toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon' });
  const TIPO_EVENTO = { impedimento: 'Impedimento registado', desimpedimento: 'Impedimento resolvido', transferencia: 'Transferência' };
  const entradaHistorico = (e) => TIPO_EVENTO[e.tipo] || e.from === e.st && e.motivo ? [(TIPO_EVENTO[e.tipo] ? TIPO_EVENTO[e.tipo] + '. ' : '') + e.motivo, e.actor + ' (' + e.role + ')', dataEvento(e)] : [
    (e.tipo === 'comentario' ? 'Comentário: ' + e.comentario :
      (e.tipo === 'anulacao' ? 'Anulação: ' : '') + ST(e.from).label + ' → ' + ST(e.st).label) +
      (e.motivo ? ' · ' + e.motivo : ''),
    e.actor + ' (' + e.role + ')', dataEvento(e)
  ];
  function periodo(y, m) {
    const visiveis = new Map(carteiraVisivel().map(c => [c.id, c]));
    return R.getMonth(y, m).filter(row => visiveis.has(row.client.id)).map(row => {
      row = { ...row, client: visiveis.get(row.client.id) };
      const novos = fluxo.eventos.filter(e => e.y === y && e.m === m && e.c === row.client.id);
      if (!novos.length) return row;
      const cells = { ...row.cells };
      for (const e of novos) {
        // Em modo real a célula já traz o estado do servidor: só contam eventos mais recentes do que ela.
        if (app.real && !(e.ver > cells[e.o]?.ver)) continue;
        const cell = { ...cells[e.o], st: e.st, prev: e.prev, evid: e.evid, ver: e.ver, fluxoVer: true,
          phases: R.phasesFor(e.st, OB(e.o), e.prev) };
        cells[e.o] = R.derive(cell);
      }
      return { ...row, cells };
    });
  }
  function url(rota, parametros) {
    return '#/' + rota + '?' + new URLSearchParams(parametros);
  }
  function mapParams() {
    const { y, m, q, owner, regime, st, risk, soon, pv, hidden, obligation, due, vista } = app.map;
    return { y, m, q, vista: vista || 'todas', owner, regime, st: st || '', risk: risk ? '1' : '0', soon: soon ? '1' : '0', pv: pv ? '1' : '0',
      cols: [...hidden].join(','), obligation: obligation || '', due: due || '' };
  }
  const linkMapa = () => url('s08-mapa-mensal', mapParams());
  const linkObrigacao = (c, o) => url('s09-detalhe-obrigacao', { ...mapParams(), c, o });
  function guardarMapaNaUrl() {
    if (parse().slug === 's08-mapa-mensal') history.replaceState(null, '', linkMapa());
  }
  const VISTAS_MAPA = { todas: ['Todas as colunas', null], declaracoes: ['Declarações', ['efat', 'ivad', 'recap', 'dmr', 'ssdr', 'dmis', 'm30']], pagamentos: ['Pagamentos', ['ivap', 'ret', 'ssp', 'dmis']], pessoal: ['Pessoal e SS', ['dmr', 'ret', 'ssdr', 'ssp']] };
  function lerMapa(q) {
    const y = /^20\d{2}$/.test(q.y) ? Number(q.y) : referencia.y;
    const m = /^(?:[0-9]|1[01])$/.test(q.m) ? Number(q.m) : referencia.m;
    Object.assign(app.map, { y, m, q: q.q || '', st: ST(q.st) ? q.st : null,
      risk: q.risk === '1', soon: q.soon === '1', pv: q.pv === '1',
      owner: R.users.some(u => u.id === q.owner) ? q.owner : '',
      regime: ['mensal', 'trimestral', 'isento53'].includes(q.regime) ? q.regime : '',
      vista: VISTAS_MAPA[q.vista] ? q.vista : 'todas',
      obligation: OB(q.obligation)?.id || '', due: /^20\d{2}-\d{2}-\d{2}$/.test(q.due) ? q.due : '',
      hidden: q.cols === undefined ? new Set(['m30']) : new Set(q.cols.split(',').filter(id => OB(id))) });
  }
  let relogioSessao, aSair = false, aConsultar = false, limiteSessao = 0;
  function terminarSessaoLocal() {
    if (aSair || !app.me || !app.real) return;
    aSair = true;
    clearTimeout(relogioSessao);
    app.me = null;
    cvSeg.clear(); invalidarCofre();
    try { pipFechar(); sessionStorage.removeItem('rd-crono-ui'); } catch {}
    document.body.replaceChildren();
    history.replaceState(null, '', '#/s01-login');
    location.reload();
  }
  async function pedidoEquipa(url, opcoes) {
    const resposta = await fetch(url, opcoes);
    if (resposta.status === 401 && !url.startsWith('/api/portal/') && url !== '/api/auth/entrar' && url !== '/api/auth/sair') {
      terminarSessaoLocal();
    }
    return resposta;
  }
  async function verificarSessao() {
    if (!app.me || !app.real || aSair || aConsultar) return;
    aConsultar = true;
    clearTimeout(relogioSessao);
    const inicio = Date.now();
    try {
      const r = await pedidoEquipa('/api/auth/prazo', { cache: 'no-store', signal: AbortSignal.timeout(6000) });
      if (!r.ok) throw new Error();
      const { id, restante } = await r.json();
      if (id !== app.me || !(restante > 0)) return terminarSessaoLocal();
      limiteSessao = inicio + restante;
    } catch {
      if (!limiteSessao) limiteSessao = inicio + 1800000;
      if (Date.now() >= limiteSessao) return terminarSessaoLocal();
    } finally { aConsultar = false; }
    if (!aSair) relogioSessao = setTimeout(verificarSessao, Math.max(250, Math.min(60000, limiteSessao - Date.now())));
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) verificarSessao(); });
  window.addEventListener('pageshow', e => { if (e.persisted) verificarSessao(); });

  async function pedir(path, body) {
    const resposta = await pedidoEquipa('/api/' + path, body === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    let dados;
    try { dados = await resposta.json(); } catch {
      // Corpo que não é JSON (por exemplo uma página de erro do proxy): mantém o código de estado para a interface decidir.
      if (resposta.ok) throw new Error('Resposta inválida do servidor.');
      dados = { erro: 'O servidor não conseguiu concluir o pedido.' };
    }
    if (!resposta.ok) throw Object.assign(new Error(dados.erro), { status: resposta.status, extra: dados });
    return dados;
  }
  async function carregarFluxo(body) {
    const dados = await pedir(body ? 'perfil' : 'fluxo', body);
    app.role = ['AD', 'AF'].includes(dados.role) ? dados.role : 'AD';
    fluxo.eventos = dados.eventos;
    fluxo.clientes = dados.clientes;
    fluxo.tarefas = dados.tarefas;
    fluxo.pronto = true;
  }
  let tarefasDesatualizadas = false; // lista de tarefas recarregada com a janela de criação aberta
  // Recarrega do servidor só o que muda depois de um conflito ou de uma resposta perdida (tarefas, leads e clientes).
  async function recarregarDoServidor(...partes) {
    const d = await pedir('arranque');
    if (partes.includes('tarefas')) fluxo.tarefas = d.tarefas || [];
    if (partes.includes('leads')) { R.leads.splice(0, R.leads.length, ...(d.leads || [])); R.crm = d.crm || R.crm; }
    if (partes.includes('clientes')) { fluxo.clientes = d.clientes; R.clients.splice(0, R.clients.length, ...d.clientes); }
    return d;
  }
  async function gravar(pedidos) {
    if (!fluxo.pronto || fluxo.pendente) return null;
    fluxo.pendente = true;
    try {
      const { eventos } = await pedir(app.real ? 'obrigacoes/alterar' : 'fluxo', { pedidos });
      fluxo.eventos.push(...eventos);
      // "Não aplicável" fecha impedimentos e anular devolve-os: o servidor diz como ficou.
      if (app.real && eventos.some((e) => e.st === 'na' || e.from === 'na')) await Promise.all([...new Set(eventos.map((e) => chavePer(e.y, e.m)))].map((k) => carregarPeriodo(...k.split('-').map(Number)))).catch(() => {});
      return eventos;
    } catch (error) {
      if (error.status === 409) {
        try { await (app.real ? recarregarPeriodos() : carregarFluxo()); render(); } catch { fluxo.pronto = false; }
      }
      toast(error.status ? error.message : 'Servidor local indisponível. Volte a carregar a página.', { error: true });
      return null;
    } finally { fluxo.pendente = false; }
  }
  // Só quem pode alterar obrigações vê os controlos de escrita do mapa; o servidor continua a recusar o resto.
  const mapaEscreve = () => !app.real || podeP('obrigacoes.editar');
  function destino(cell) {
    if (!cell.due) return [];
    return (R.TRANSITIONS[cell.st] || []).map(st => st === 'prev' ? cell.prev : st)
      .filter(st => st && !roleBlocks(st));
  }
  function pedido(c, o, cell, st, extras = {}) {
    return { c, o, st, y: app.map.y, m: app.map.m, ver: app.real || cell.fluxoVer ? cell.ver : 0, ...extras };
  }
  function oferecerAnulacao(eventos, mensagem) {
    toast(mensagem, { undo: async () => {
      const anulados = await gravar(eventos.map(e => ({ y: e.y, m: e.m, c: e.c, o: e.o, st: e.from, ver: e.ver, anular: true })));
      if (anulados) { render(); toast('Alteração anulada e registada no histórico.'); }
    } });
  }

  /* ---------- Componentes base ---------- */
  // Resumo da Ficha: etiqueta principal (atraso ou impedimento) e o aviso de prazo por validar, como na aba Obrigações.
  // Tipo e motivo de cada impedimento aberto, sempre ao lado de "Com impedimento".
  const impItem = (i) => (IMP_TIPOS[i.tipo] || 'Outro') + ': ' + i.motivo + (i.resolve || i.desde ? ' (' + [i.resolve ? 'resolve ' + U(i.resolve).name : '', i.desde ? 'desde ' + fmtDs(new Date(i.desde)) : ''].filter(Boolean).join(', ') + ')' : '');
  const impTxt = (c) => c && c.trava ? (c.imp || []).map(impItem).join('; ') : '';
  const impNota = (c) => impTxt(c) ? `<span class="imp-nota">${esc(impTxt(c))}</span>` : '';
  const atBadge = (c) => `<span class="badge st-at">${ic(ST('at').icon)}${esc('Em atraso · trabalho: ' + ST(c.st).label)}</span>`;
  // Impedimento num selo com o tipo (ex.: Com impedimento · Cliente); a etapa continua visível ao lado.
  const impBadge = (c) => { const t = [...new Set((c.imp || []).map((i) => IMP_TIPOS[i.tipo] || 'Outro'))].join(', '); return `<span class="badge st-ad">${ic(ST('ad').icon)}${esc('Com impedimento' + (t ? ' · ' + t : ''))}</span>`; };
  const etapaBadge = (c) => (['ad', 'bl'].includes(c.st) ? '' : badge(c.st) + (c.trava ? ' ' : '')) + (c.trava ? impBadge(c) : '');
  const resumoBadge = (c) => (c.shown === 'at' ? atBadge(c) + (c.trava ? ' ' + impBadge(c) : '') : c.trava ? etapaBadge(c) : badge(c.shown || c.st)) + (c.porValidar && c.shown !== 'at' && !['ok', 'na', 'su'].includes(c.st) ? ' ' + tone('Prazo por validar', 'warning', 'i-clock') : '');
  // Linha compacta da Ficha: um só selo principal; o resto (impedimento, prazo por validar) vai para a sub-linha.
  const resumoPrincipal = (c) => c.shown === 'at' ? atBadge(c) : c.trava ? impBadge(c) : badge(c.shown || c.st);
  const resumoSub = (c) => { const t = [impTxt(c), c.porValidar && c.shown !== 'at' && !['ok', 'na', 'su'].includes(c.st) ? 'Prazo por validar' : ''].filter(Boolean).join(' · '); return t ? `<span class="imp-nota" title="${esc(t)}">${esc(t)}</span>` : ''; };
  const cellBadge = (c) => c.shown === 'at' ? atBadge(c) + (c.trava ? ' ' + impBadge(c) : '') : (c.trava ? etapaBadge(c) : badge(c.st)) + (c.porValidar && !['ok', 'na', 'su'].includes(c.st) ? ' ' + tone('Prazo por validar', 'warning', 'i-clock') : '') + (c.decidir ? ' ' + tone('Decidir se se mantém', 'warning', 'i-alert') : '') + (c.lateInt ? ' ' + tone('Fora do prazo interno', 'warning', 'i-clock') : '');
  const badge = (st, opts) => { const s = ST(st); return `<span class="badge st-${s.id}">${ic(s.icon)}${esc((opts && opts.short) ? s.code : s.label)}</span>`; };
  const tone = (text, t, icon) => `<span class="badge b-${t}">${icon ? ic(icon) : ''}${esc(text)}</span>`;
  const avatar = (uid, sm) => { const u = U(uid); return `<span class="who"><span class="avatar ${sm ? 'sm' : ''}" aria-hidden="true">${esc(u.initials)}</span>${esc(u.name)}</span>`; };
  let fict = '<span class="tag-fict" title="Dado fictício">fictício</span>';
  // RD-UX-03: único componente «Como funciona» (um ícone, um texto, altura e comportamento iguais em todas as páginas).
  const btnAjuda = (action) => `<button type="button" class="btn btn-ghost btn-sm rd-help-action ajuda-painel" data-action="${action || 'painel-ajuda'}" aria-haspopup="dialog">${ic('i-info')}<span>Como funciona</span></button>`;
  const btn = (label, o) => { o = o || {}; return `<button type="button" class="btn ${o.cls || ''}" ${o.action ? `data-action="${o.action}"` : ''} ${o.attrs || ''}>${o.icon ? ic(o.icon) : ''}${label ? esc(label) : ''}</button>`; };
  const link = (href, label, cls, icon) => `<a class="btn ${cls || ''}" href="${href}">${icon ? ic(icon) : ''}${esc(label)}</a>`;
  const clientLink = (c) => `<a class="cli-nome" href="#/s06-ficha-cliente?id=${c.id}" title="${esc(c.name)}">${esc(c.name)}</a>`;
  function page(title, sub, actions, body) {
    return `<div class="page-head"><div class="titles"><h1 tabindex="-1" id="ptitle">${esc(title)}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${actions ? `<div class="actions">${actions}</div>` : ''}</div>${body}`;
  }
  function table(cols, rows, o) {
    o = o || {};
    const head = cols.map((c, i) => `<th scope="col" class="${c.cls || ''} ${i === 0 && o.sticky ? 'sticky-col' : ''}">${c.h}</th>`).join('');
    const body = rows.length ? rows.map((r) => `<tr ${o.rowAttr ? o.rowAttr(r) : ''}>${cols.map((c, i) => i === 0 && o.sticky ? `<th scope="row" class="sticky-col ${c.cls || ''}" style="font-weight:400">${c.f(r)}</th>` : `<td class="${c.cls || ''}">${c.f(r)}</td>`).join('')}</tr>`).join('')
      : `<tr class="linha-vazia"><td colspan="${cols.length}">${stateBox('empty', { compact: true, icon: o.emptyIcon, title: o.emptyTitle, text: o.empty, actions: o.emptyActions || '' })}</td></tr>`;
    return `<div class="table-wrap" ${o.label ? `role="region" aria-label="${esc(o.label)}" tabindex="0"` : ''}><table class="dt ${o.cls || ''}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>${o.pager || ''}</div>`;
  }
  function panel(title, body, actions, noPad) {
    return `<section class="panel"><div class="panel-head"><h2>${esc(title)}</h2><span class="spacer"></span>${actions || ''}</div>${noPad ? body : `<div class="panel-body">${body}</div>`}</section>`;
  }
  function pager(total, pageN, per) {
    const pages = Math.max(1, Math.ceil(total / per));
    let b = '';
    for (let i = 1; i <= pages; i++) b += `<button type="button" data-action="page" data-page="${i}" ${i === pageN ? 'aria-current="page"' : ''} aria-label="Página ${i}">${i}</button>`;
    const from = total ? (pageN - 1) * per + 1 : 0;
    return `<nav class="pager" aria-label="Paginação"><span>${from} a ${Math.min(total, pageN * per)} de ${total}</span><span class="pages">${b}</span></nav>`;
  }
  const SYS = {
    loading: { icon: 'i-refresh', t: 'A carregar', p: 'Estrutura da página visível enquanto os dados chegam. Esqueleto com a forma real da tabela.' },
    empty: { icon: 'i-search', t: 'Nenhum resultado para estes filtros', p: 'Altere a pesquisa ou limpe os filtros.' },
    error: { icon: 'i-alert', t: 'Não foi possível carregar os dados', p: 'O servidor não respondeu (código de referência RD-503-sintético). Tente novamente; se persistir, contacte o administrador.', cls: 's-error' },
    denied: { icon: 'i-lock', t: 'Sem permissão para este ecrã', p: 'O seu papel não inclui acesso a este módulo. Pode pedir um acesso temporário ao administrador, com motivo e prazo.', cls: 's-warn' },
    confirm: { icon: 'i-alert', t: 'Confirmar ação', p: 'Ações irreversíveis ou com efeito em terceiros pedem confirmação explícita, com o objeto e as consequências escritos no botão.', cls: 's-warn' },
    success: { icon: 'i-check', t: 'Fecho de novembro aprovado', p: 'O período ficou bloqueado para edição. A reabertura exige motivo e aprovação do sócio-gestor.', cls: 's-success' },
    unavailable: { icon: 'i-cloud-off', t: 'Dados indisponíveis', p: 'A integração com o gestor de segredos não está a responder. Os metadados continuam visíveis; a revelação está suspensa até a ligação voltar.', cls: 's-warn' },
    expired: { icon: 'i-clock', t: 'A sessão terminou', p: 'Por segurança, a sessão termina após 30 minutos sem atividade [Proposta]. As alterações não guardadas ficaram neste dispositivo.', cls: '' }
  };
  function stateBox(kind, o) {
    o = o || {};
    const s = SYS[kind];
    const acts = { empty: btn('Limpar filtros', { action: 'clear-filters' }), error: btn('Tentar novamente', { cls: 'btn-primary', icon: 'i-refresh', action: 'repetir-arranque' }), denied: link('#/s23-permissoes', 'Pedir acesso temporário', 'btn-primary'), confirm: '', success: link('#/s14-fecho-mensal', 'Ver fecho mensal'), unavailable: btn('Verificar ligação', { icon: 'i-refresh', action: 'repetir-arranque' }), expired: link('#/s01-login', 'Iniciar sessão novamente', 'btn-primary'), loading: '' };
    if (kind === 'loading') return `<div aria-busy="true" aria-live="polite"><span class="sr-only">A carregar</span>${[80, 60, 72, 50, 66].map((w) => `<div style="display:flex;gap:16px;padding:10px 0;border-bottom:1px solid var(--line)"><div class="skel" style="width:24%"></div><div class="skel" style="width:${w / 2}%"></div><div class="skel" style="width:12%"></div></div>`).join('')}</div>`;
    const h = 'h2', acoes = o.actions != null ? o.actions : acts[kind];
    return `<div class="state-box ${s.cls || ''}${o.compact ? ' compacta' : ''}" role="${kind === 'error' ? 'alert' : 'status'}"><div class="st-ico">${ic(o.icon || s.icon)}</div><${h}>${esc(o.title || s.t)}</${h}><p>${esc(o.text || s.p)}</p>${acoes ? `<div class="actions">${acoes}</div>` : ''}</div>`;
  }
  // Estado vazio dentro de um cartão ou lista: ícone, título curto, uma frase e, quando há, a ação real.
  const vazio = (icon, title, text, actions = '') => stateBox('empty', { compact: true, icon, title, text, actions });
  // Superfície de listagem: filtros em cima, lista a ocupar o resto, contagem e páginas em baixo.
  const superficie = (barra, corpo, cls = '') => `<section class="sup ${cls}">${barra ? `<div class="sup-barra">${barra}</div>` : ''}${corpo}</section>`;
  const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);

  /* ---------- Camadas: toast, drawer, modal ---------- */
  function toast(msg, o) {
    o = o || {};
    const el = document.createElement('div');
    el.className = 'toast' + (o.error ? ' t-error' : '');
    el.innerHTML = `${ic(o.error ? 'i-alert' : 'i-check')}<div class="t-body">${esc(msg)}</div>${o.undo ? '<button type="button" data-undo>Anular</button>' : ''}<button type="button" aria-label="Fechar notificação" data-x>${ic('i-x', 'i-sm')}</button>`;
    $('#toasts').appendChild(el);
    el.addEventListener('click', (e) => { if (e.target.closest('[data-undo]')) { o.undo(); el.remove(); } if (e.target.closest('[data-x]')) el.remove(); });
    setTimeout(() => el.remove(), o.undo ? 9000 : 5000);
  }
  function trap(el) {
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const f = $$('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea,[tabindex="0"]', el).filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
  }
  // Não deixar o clique chegar ao fundo nem retirar o foco de um formulário aberto.
  function bloquearFundo(e) {
    const janela = $('#layer [role="dialog"]') || app.pop;
    if (!janela || janela.contains(e.target)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }
  for (const evento of ['pointerdown', 'mousedown', 'click', 'auxclick', 'dblclick']) {
    window.addEventListener(evento, bloquearFundo, true);
  }

  function openLayer(kind, title, body, foot, onMount) {
    closeLayer(true);
    app.lastFocus = document.activeElement;
    const L = $('#layer');
    const id = 'dlg-' + Date.now();
    L.innerHTML = `<div class="scrim" aria-hidden="true"></div><div class="${kind}" role="dialog" aria-modal="true" aria-labelledby="${id}"><div class="${kind}-head"><h2 id="${id}">${esc(title)}</h2><button type="button" class="btn btn-ghost btn-icon" data-action="close-layer" aria-label="Fechar">${ic('i-x')}</button></div><div class="${kind}-body">${body}</div>${foot ? `<div class="${kind}-foot">${foot}</div>` : ''}</div>`;
    const d = $('[role="dialog"]', L);
    trap(d);
    const first = $('input,select,textarea', d) || $('.' + kind + '-foot .btn-primary', d) || $('button', d);
    if (first) first.focus();
    if (onMount) onMount(d);
  }
  function closeLayer(silent) {
    const L = $('#layer');
    if (!L.innerHTML) return;
    L.innerHTML = '';
    if (!silent && app.lastFocus && document.contains(app.lastFocus)) app.lastFocus.focus();
  }
  const confirmModal = (title, text, okLabel, onOk, danger) => {
    openLayer('modal', title, `<p>${esc(text)}</p>`, `${btn('Cancelar', { action: 'close-layer' })}${btn(okLabel, { cls: danger ? 'btn-danger' : 'btn-primary', attrs: 'data-ok' })}`, (d) => {
      $('[data-ok]', d).addEventListener('click', () => { closeLayer(); onOk(); });
    });
  };

  /* ---------- Navegação e permissões ---------- */
  // Regras por perfil centralizadas em perfis.js (também testadas em Node).
  const UI = window.RDUI;
  const { ALL, GESTAO } = UI;
  const entrada = () => app.real && app.cargo?.id === 'proprietario' && podeP('acompanhamento.consultar') ? 'acompanhamento-producao' : UI.inicio(app.role);
  const inicio = () => '#/' + entrada();
  const navParent = (slug) => UI.ecraPai(slug);
  const allowed = (slug) => !UI.ocultoMvp(slug, true) && UI.permitido(slug, app.role, app.perfil, app.real ? app.perm : null);
  const podeP = (k) => !!app.perm?.has(k);
  // Módulo sem dados reais quando ligado ao servidor: o ecrã explica em vez de mostrar zeros ou exemplos.
  const disponivel = (slug) => UI.disponivel(slug, app.real);
  const ME = () => app.real ? app.me : ({ AF: 'u7', AD: 'u8' }[app.role]);
  // Em modo real mostra a prioridade gravada; a estimativa por prazo só serve o protótipo.
  const prioReal = (t) => [{ Alta: 'alta', Baixa: 'baixa' }[t.priority] || 'media', t.priority || 'Normal'];
  const podeOrganizar = () => ALL.includes(app.role);
  const podeNovaTarefa = () => podeOrganizar() && (!app.real || podeP('tarefas.criar'));
  const navCount = { 's11-tarefas-lista': () => { const n = tarefasVisiveis().filter(t => filtroCarteira(t) && t.col !== 'Concluída' && (t.due - R.TODAY) / 86400000 <= 2).length; return n ? `<span class="count" aria-label="${n} urgentes">${n}</span>` : ''; }, 's08-mapa-mensal': () => { const n = countMonth(periodo(referencia.y, referencia.m)).at; return n ? `<span class="count alert" aria-label="${n} em atraso">${n}</span>` : ''; }, 's18-pedidos-documentos': () => `<span class="count">${R.requests.filter(r => filtroCarteira(r) && r.status !== 'Respondido').length}</span>` };

  // Quarto elemento: permissão do cargo exigida em modo real (o servidor volta a verificar).
  const atalhos = [
    ['#/s05-novo-cliente', 'i-plus', 'Novo cliente', 'clientes.criar'],
    ['#/s11-tarefas-lista?acao=nova', 'i-tasks', 'Nova tarefa', 'tarefas.criar'],
    ['#/s18-pedidos-documentos?new=1', 'i-inbox', 'Pedir documentos', 'pedidos.criar'],
    ['#/s17-documentos', 'i-file', 'Registar documento', 'documentos.criar']
  ];
  // Atalhos só para o que o perfil pode abrir, com dados reais e, no caso de tarefas, com clientes.
  const atalhosPermitidos = () => atalhos.filter(([href, , , perm]) => allowed(href.slice(2).split('?')[0]) && disponivel(href.slice(2).split('?')[0]) && (!app.real || podeP(perm)) &&
    (podeOrganizar() || !/[?]/.test(href)) && (!href.includes('acao=nova') || carteiraVisivel().length > 0));
  // Acesso rápido: + Cliente, + Documento, + Credencial, + Tarefa (só o que o perfil pode fazer).
  const atalhosRapidos = () => [
    podeEditarCliente() && allowed('s05-novo-cliente') ? ['link', '#/s05-novo-cliente', 'Cliente'] : null,
    allowed('s17-documentos') && disponivel('s17-documentos') && (!app.real || podeP('documentos.criar')) ? ['link', '#/s17-documentos', 'Documento'] : null,
    allowed('s07-cofre-acessos') && disponivel('s07-cofre-acessos') && podeGerirAcessos() ? ['acao', 'acesso-novo', 'Credencial'] : null,
    podeOrganizar() && (!app.real || podeP('tarefas.criar')) && carteiraVisivel().length > 0 ? ['acao', 'new-task', 'Tarefa'] : null
  ].filter(Boolean);
  // D4: um só nome de cargo no cabeçalho e nas mensagens (o servidor chama «(antigo)» aos cargos herdados).
  const nomeCargo = () => app.real && app.cargo?.nome ? app.cargo.nome.replace(/\s*\(antigo\)\s*$/i, '') : (R.ROLES.find((r) => r.id === app.role) || {}).label;
  // D2: a prévia «Em construção» só abre a quem o cargo permite (menu e endereço direto).
  const previaPermitida = (slug) => UI.emConstrucao(slug, app.real) && UI.permitido(slug, app.role, app.perfil, app.real ? app.perm : null);
  function telaConstrucao(slug) {
    const [nome, icone] = UI.ECRAS[navParent(slug)];
    return `<section class="modulo-construcao" aria-labelledby="ptitle">
      <span aria-hidden="true">${ic(icone)}</span>
      <h1 id="ptitle" tabindex="-1">${esc(nome)}</h1>
      <p>EM CONSTRUÇÃO</p>
    </section>`;
  }
  function shell(slug, crumbs, inner, wide) {
    // Módulos «Em construção» saem dos grupos e ficam numa área secundária no fim do menu.
    const gruposNav = UI.navegacao(app.role, app.real, app.perfil, app.real ? app.perm : null);
    const breve = gruposNav.flatMap((g) => g.items.filter((it) => it.construcao));
    const navLinha = (it) => `<li><a class="nav-link" href="#/${it.slug}" ${navParent(slug) === it.slug ? 'aria-current="page"' : ''}>${ic(it.icon)}${it.label}<span class="nav-em-construcao">Breve</span></a></li>`;
    const navBreve = breve.length ? `<details class="nav-group nav-breve" data-nav-group="Em breve" ${breve.some((it) => navParent(slug) === it.slug) || navState.manualmente?.['Em breve'] === true ? 'open' : ''}><summary>${ic('i-clock')}Em breve</summary><ul role="list" aria-label="Módulos em construção">${breve.map(navLinha).join('')}</ul></details>` : '';
    const nav = gruposNav.map((g) => ({ ...g, items: g.items.filter((it) => !it.construcao) })).filter((g) => g.items.length).map((g) => {
      const active = g.items.some((it) => navParent(slug) === it.slug);
      const links = g.items.map((it) => `<li><a class="nav-link" href="#/${it.slug}" ${navParent(slug) === it.slug ? 'aria-current="page"' : ''}>${ic(it.icon)}${it.label}${it.construcao ? '<span class="nav-em-construcao">Em construção</span>' : navCount[it.slug] ? navCount[it.slug]() : ''}</a></li>`).join('');
      if (g.flat) return `<ul class="nav-top" role="list" aria-label="${g.g}">${links}</ul>`;
      return `<details class="nav-group" data-nav-group="${esc(g.g)}" ${active || navState.manualmente?.[g.g] === true ? 'open' : ''}><summary>${g.icon ? ic(g.icon) : ''}${g.g}</summary><ul role="list" aria-label="${g.g}">${links}</ul></details>`;
    }).join('') + navBreve;
    const roleOpts = R.ROLES.map((r) => `<option value="${r.id}" ${r.id === app.role ? 'selected' : ''}>${r.label}</option>`).join('');
    const me = ME();
    return `<div class="shell ${navState.recolhida ? 'sidebar-recolhida' : ''}">
      <aside class="sidebar" id="sidebar" aria-label="Navegação principal">
        <div class="brand"><a href="${inicio()}"><img src="assets/logo-rd-compacta-cor-fundo-escuro.svg" width="769" height="204" alt="Razão Dinâmica, ir para o início"></a><button type="button" class="btn btn-ghost btn-icon close-nav" data-action="nav-close" aria-label="Fechar menu">${ic('i-x')}</button></div>
        <nav aria-label="Áreas de trabalho">
          ${nav}
        </nav>
        ${atalhosRapidos().length ? `<div class="nav-quick"><h2>Acesso rápido</h2>
          ${atalhosRapidos().map(([tipo, alvo, label]) => tipo === 'link' ? `<a href="${alvo}">${ic('i-plus')}${label}</a>` : `<button type="button" class="nav-quick-btn" data-action="${alvo}">${ic('i-plus')}${label}</button>`).join('')}
        </div>` : ''}
        ${app.real ? '' : `<details class="nav-reference"><summary>Protótipo</summary><a class="nav-link" href="#/s28-portal-dashboard">${ic('i-building')}Portal do cliente</a><a class="nav-link" href="#/navegacao">${ic('i-map')}Mapa de navegação</a><a class="nav-link" href="#/guia-estilo">${ic('i-grid')}Componentes</a></details>`}
        <div class="sidebar-foot"><span>${app.real ? 'Razão Dinâmica ERP' : 'Protótipo RD-01 · dados sintéticos de 09/12/2026'}</span><a class="legal-link" href="#/s02-legal">Informação legal</a></div>
      </aside>
      <div class="main">
        <header class="topbar">
          <button type="button" class="btn btn-ghost btn-icon menu-btn" data-action="nav-open" aria-label="Abrir menu" aria-controls="sidebar" aria-expanded="false">${ic('i-menu')}</button>
          <button type="button" class="btn btn-ghost btn-icon desktop-menu" data-action="nav-toggle" aria-label="${navState.recolhida ? 'Mostrar navegação lateral' : 'Recolher navegação lateral'}" aria-controls="sidebar" aria-expanded="${!navState.recolhida}">${ic('i-menu')}</button>
          <nav class="crumbs" aria-label="Localização" ${['s03-dashboard', 's04-clientes', 's06-ficha-cliente'].includes(slug) ? 'hidden' : ''}>${crumbs.map((c, i) => i === crumbs.length - 1 ? `<span class="cur" aria-current="page">${esc(c[0])}</span>` : `<a href="${c[1]}">${esc(c[0])}</a><span aria-hidden="true">/</span>`).join('')}</nav>
          <button type="button" class="search-global" data-action="cmdk" aria-label="Procurar cliente ou NIF (Ctrl K)">${ic('i-search')}<span>Procurar cliente ou NIF...</span><kbd>Ctrl K</kbd></button>
          <span class="spacer"></span>
          
          ${cronoBotaoTopo()}
          <button type="button" class="btn btn-ghost btn-icon theme-toggle" data-action="tema" aria-label="Alternar entre tema claro e escuro" title="Tema claro / escuro">${ic('i-sun')}${ic('i-moon')}</button>
          ${app.real ? '' : `<button type="button" class="btn btn-ghost btn-icon bell" data-action="toast" data-msg="Sem notificações novas (simulação)." aria-label="Notificações">${ic('i-bell')}<span class="bell-dot" aria-hidden="true"></span></button>`}
          <div class="user-chip" title="${app.real ? 'Sessão iniciada' : 'Utilizador fictício. Clique para mudar de perfil (simulação).'}"><span class="avatar" aria-hidden="true">${esc(U(me).initials)}</span><span class="u-txt"><div class="u-name">${esc(U(me).name)}</div><div class="u-role">${esc(nomeCargo())}</div></span>${app.real ? '' : `<span class="chev" aria-hidden="true">${ic('i-down')}</span><select class="role-select" data-action="role" aria-label="Simular papel (ver como)">${roleOpts}</select>`}</div>
          ${app.real ? `<button type="button" class="btn btn-sm" data-action="sair">Terminar sessão</button>` : ''}
        </header>
        <main id="conteudo" class="content ${wide ? 'wide' : ''}" data-ecra="${slug}">${previaPermitida(slug) ? telaConstrucao(slug) : !allowed(slug) && UI.foraDoMenu(slug)
          ? page(TITLES[navParent(slug)] || TITLES[slug] || 'Módulo', '', '', `<div class="panel">${stateBox('unavailable', { title: 'Módulo fora desta versão', text: 'Este ecrã não faz parte desta versão do ERP e não aparece no menu de nenhum cargo.', actions: link(inicio(), 'Voltar ao início', 'btn-primary') })}</div>`)
          : !allowed(slug)
          ? page('Sem permissão', '', '', `<div class="panel">${stateBox('denied', { ...(app.real ? { actions: link(inicio(), 'Voltar ao início', 'btn-primary') } : {}), text: app.real ? `O seu cargo${app.cargo ? ' (' + nomeCargo() + ')' : ''} não tem acesso a este ecrã.` : `O perfil ${R.ROLES.find((r) => r.id === app.role).label} não tem acesso a este ecrã.`, actions: link(inicio(), 'Voltar ao início', 'btn-primary') })}</div>`)
          : !disponivel(slug)
            ? page(TITLES[navParent(slug)] || TITLES[slug] || 'Módulo', '', '', `<div class="panel">${stateBox('unavailable', { title: 'Módulo ainda não disponível', text: 'Este módulo ainda não faz parte desta versão e não está ligado aos dados do gabinete. Aparece no menu quando estiver pronto.', actions: link(inicio(), 'Voltar ao início', 'btn-primary') })}</div>`)
            : inner()}</main>
      </div>
    </div>`;
  }

  /* ---------- Ecrãs de autenticação ---------- */
  function authLayout(inner, mod) {
    // RD-EXEX-LOGIN-002: só o login (mod='rd2') usa o fundo contínuo e a marca à esquerda; os restantes ecrãs ficam como estavam.
    if (mod === 'rd2') return `<div class="auth auth--rd2"><div class="auth-cena" aria-hidden="true"><img class="auth-cena-img" src="assets/login-rd2-fundo.svg" alt="" width="1672" height="941" decoding="async"></div><div class="rd2-marca"><img class="rd2-simbolo" src="assets/login-rd2-simbolo.png" width="720" height="738" alt="" decoding="async"><p class="rd2-nome">Razão Dinâmica</p><p class="rd2-lema">Consultoria e Contabilidade</p></div><main id="conteudo" class="auth-main"><div class="auth-card">${inner}</div></main></div>`;
    // RD-UI-LOGIN-001: cenário único (SVG estático + camada de brilho animada), logótipo oficial e cartão real por cima.
    return `<div class="auth"><div class="auth-cena" aria-hidden="true"><img class="auth-cena-img" src="assets/login-cena.svg" alt="" width="1672" height="941" decoding="async"></div><img class="auth-logo" src="assets/logo-3d-vertical.svg" width="1040" height="830" alt="Razão Dinâmica, consultoria e contabilidade"><main id="conteudo" class="auth-main"><div class="auth-card">${inner}</div></main></div>`;
  }
  const S = {};
  // S01: só credenciais. O segundo fator foi retirado por decisão do Luiz (2026-12-14).
  S['s01-login'] = () => authLayout(`<h1 tabindex="-1" id="ptitle"><svg class="auth-h1-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5"/></svg>Acesso ao sistema</h1><p class="sub">Use o email profissional do gabinete.</p>
    <form data-form="login" novalidate>
      <div class="field campo-ico campo-email"><label for="em">Email</label><input class="input input-lg" id="em" type="email" autocomplete="username" placeholder="nome@empresa.pt" aria-describedby="em-err"><span class="err" id="em-err" hidden>${ic('i-alert', 'i-sm')}Indique um email válido.</span></div>
      <div class="field campo-ico campo-pw"><label for="pw">Palavra-passe</label><input class="input input-lg" id="pw" type="password" autocomplete="current-password" aria-describedby="pw-err"><span class="err" id="pw-err" hidden>${ic('i-alert', 'i-sm')}Indique a palavra-passe.</span></div>
      ${app.real ? '<div class="auth-aviso"><p class="muted auth-dica">Esqueceu-se da palavra-passe? <a href="#/s02-recuperacao-acesso?tipo=equipa">Recuperar por e-mail</a>.</p><span class="err" id="login-err" role="alert" hidden></span></div>' : '<div class="auth-aviso"><div class="row"><label class="check"><input type="checkbox"> Manter sessão neste dispositivo</label><a href="#/s02-recuperacao-acesso">Esqueci-me da palavra-passe</a></div></div>'}
      <button class="btn btn-primary btn-block btn-entrar" type="submit"><span class="btn-rotulo">${app.real ? 'Entrar' : 'Continuar'}</span><span class="btn-roda" aria-hidden="true"></span></button>
    </form>
    <div class="auth-rodape">
      <p class="muted legal-login">Ao entrar, aceita as regras de uso interno e fica ciente do registo de ações.</p>
      <p class="muted legal-login"><a href="#/s02-legal">Informação legal e privacidade</a>.</p>
    </div>`, 'rd2');
  S['s02-alterar-palavra'] = () => authLayout(`<h1 tabindex="-1" id="ptitle">${app.deveMudarPw ? 'Defina a sua palavra-passe' : 'Alterar palavra-passe'}</h1><p class="sub">${app.deveMudarPw ? 'A palavra-passe temporária só serve para o primeiro acesso. ' : ''}Escolha uma nova, com 12 ou mais caracteres, letras e números.</p>
    <form data-form="mudar-pw" novalidate>
      <div class="field"><label for="pw0">Palavra-passe atual</label><input class="input input-lg" id="pw0" type="password" autocomplete="current-password"></div>
      <div class="field"><label for="pw1">Nova palavra-passe</label><input class="input input-lg" id="pw1" type="password" autocomplete="new-password"></div>
      <div class="field"><label for="pw2">Repita a nova palavra-passe</label><input class="input input-lg" id="pw2" type="password" autocomplete="new-password"></div>
      <span class="err" id="mudar-err" role="alert" hidden></span>
      <button class="btn btn-primary btn-block" type="submit">Guardar e continuar</button>${app.deveMudarPw ? '' : link('#/s27-configuracoes', 'Cancelar', 'btn-block mt-2')}
    </form>`);
  S['s02-recuperacao-acesso'] = (q) => app.real ? recuperarReal(q) : authLayout(`<h1 tabindex="-1" id="ptitle">Recuperar acesso</h1><p class="sub">Enviamos uma ligação de redefinição válida por 30 minutos [Proposta].</p>
    <form data-form="recover" novalidate><div class="field"><label for="rem">Email</label><input class="input input-lg" id="rem" type="email" autocomplete="username"></div><button class="btn btn-primary btn-block" type="submit">Enviar ligação</button></form>
    <div id="recover-ok" hidden class="alert a-success mt-4" role="status">${ic('i-check')}<p>Se o email pertencer a uma conta ativa, recebe a ligação dentro de minutos. Por segurança, a resposta é igual para qualquer email.</p></div>
    <p class="mt-4" style="font-size:13px"><a href="#/s01-login">Voltar a iniciar sessão</a></p>`);

  // Recuperação de palavra-passe por e-mail (equipa e portal). A resposta do servidor é sempre a mesma; o ecrã também.
  const tipoRec = (q) => (q && q.tipo === 'portal' ? 'portal' : 'equipa');
  function recuperarReal(q) {
    const tipo = tipoRec(q);
    return authLayout(`<h1 tabindex="-1" id="ptitle">Recuperar palavra-passe</h1><p class="sub">Indique o e-mail da conta${tipo === 'portal' ? ' do portal do cliente' : ''}. Se existir, enviamos uma ligação de uso único, válida 30 minutos.</p>
    <form data-form="recuperar-real" data-tipo="${tipo}" novalidate><div class="field"><label for="rem">E-mail</label><input class="input input-lg" id="rem" type="email" autocomplete="username" required></div>
    <span class="err" id="rec-err" role="alert" hidden></span><button class="btn btn-primary btn-block" type="submit">Enviar ligação</button></form>
    <div id="recover-ok" hidden class="alert a-success mt-4" role="status" tabindex="-1">${ic('i-check')}<p>Se existir uma conta com este e-mail, enviámos instruções para redefinir a palavra-passe. Verifique também o correio não solicitado.</p></div>
    <p class="mt-4" style="font-size:13px"><a href="${tipo === 'portal' ? '#/portal-entrar' : '#/s01-login'}">Voltar a iniciar sessão</a></p>`);
  }
  S['s02-redefinir-palavra'] = (q) => {
    const tipo = tipoRec(q); const token = /^[0-9a-f]{64}$/.test(q.token || '') ? q.token : '';
    if (!token) return authLayout(`<h1 tabindex="-1" id="ptitle">Ligação inválida</h1><p class="sub">Esta ligação não é válida. Peça uma nova.</p><p class="mt-4"><a class="btn btn-primary btn-block" href="#/s02-recuperacao-acesso?tipo=${tipo}">Pedir nova ligação</a></p>`);
    return authLayout(`<h1 tabindex="-1" id="ptitle">Nova palavra-passe</h1><p class="sub">Escolha uma palavra-passe com 12 ou mais caracteres, letras e números. Todas as sessões abertas desta conta serão terminadas.</p>
    <form data-form="redefinir-real" data-tipo="${tipo}" data-token="${token}" novalidate>
      <div class="field"><label for="rp1">Nova palavra-passe</label><input class="input input-lg" id="rp1" type="password" autocomplete="new-password" required minlength="12"></div>
      <div class="field"><label for="rp2">Repita a nova palavra-passe</label><input class="input input-lg" id="rp2" type="password" autocomplete="new-password" required></div>
      <span class="err" id="red-err" role="alert" hidden></span><button class="btn btn-primary btn-block" type="submit">Guardar palavra-passe</button></form>`);
  };

  /* ---------- Painel (S04) ---------- */
  function countMonth(rows) {
    const n = {}; R.STATES.forEach((s) => (n[s.id] = 0));
    rows.forEach((r) => Object.values(r.cells).forEach((c) => n[c.shown]++));
    return n;
  }
  // Estado dos dados: distingue falha, carregamento e ausência de clientes de "sem trabalho".
  const semClientesTexto = () => !app.real || app.cap?.carteiraToda ? 'Ainda não existem clientes registados.' : 'Não tem clientes atribuídos na sua carteira.';
  function estadoDados() {
    if (!app.real) return 'ok';
    const chaves = refPeriodos().map(([y, m]) => chavePer(y, m));
    if (chaves.some((k) => falhados.has(k))) return 'erro';
    if (!carteiraVisivel().length) return 'sem-clientes';
    if (chaves.some((k) => !periodos.has(k))) return 'a-carregar';
    return 'ok';
  }
  const acaoSemClientes = () => podeEditarCliente() ? link('#/s05-novo-cliente', 'Criar cliente', 'btn-primary', 'i-plus') : '<p class="muted">Peça ao administrador para lhe atribuir clientes.</p>';
  const caixaEstado = (estado) => estado === 'erro'
    ? stateBox('error', { title: 'Não foi possível carregar o trabalho', text: 'O servidor não respondeu. Tente novamente; se persistir, avise o administrador.', actions: btn('Tentar novamente', { cls: 'btn-primary', icon: 'i-refresh', action: 'recarregar-dados' }) })
    : estado === 'sem-clientes' ? stateBox('empty', { icon: 'i-building', title: semClientesTexto().replace(/\.$/, ''), text: 'Sem clientes não há obrigações nem tarefas para acompanhar.', actions: acaoSemClientes() })
      : stateBox('loading');
  // Cronómetro global (2026-12-15): ícone na barra do topo abre um painel flutuante fora do #app,
  // por isso continua aberto ao mudar de ecrã; fechado, o tempo continua a contar.
  const podeCrono = () => !app.real || aPodeCronometrar();
  const cronoUi = (() => { try { return JSON.parse(sessionStorage.getItem('rd-crono-ui')) || {}; } catch { return {}; } })();
  const cronoGuardarUi = () => { try { sessionStorage.setItem('rd-crono-ui', JSON.stringify(cronoUi)); } catch { /* sem armazenamento: só nesta página */ } };
  const cronoEstado = () => { if (app.real) { const c = aCrono.estado; return { ativo: !!c, conta: !!c?.running, ms: aCronoSeg() * 1000 }; } const t = tmGet(); const ms = tmMs(t); return { ativo: t.run || ms > 0, conta: t.run, ms }; };
  function cronoBotaoTopo() {
    if (!podeCrono()) return '';
    return `<button type="button" class="btn btn-ghost crono-topo" data-action="crono" aria-controls="crono-painel" aria-expanded="${!!cronoUi.aberto}" aria-label="Cronómetro" title="Cronómetro">${ic('i-clock')}<span class="crono-mini" data-crono-mini aria-hidden="true"></span></button>`;
  }
  function ajudaPainel() {
    const g = window.RDAjuda.conteudo(document);
    const lista = (itens) => '<dl class="ajuda-lista">' + itens.map(([a,b]) => `<div class="ajuda-item"><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('') + '</dl>';
    openLayer('modal', 'Como funciona', `<div class="ajuda-corpo"><p class="ajuda-intro">${ic('i-info')}<span>${esc(g.objetivo)}</span></p>${g.partes.length ? `<h3>O que aparece neste ecrã</h3>${lista(g.partes)}` : ''}${g.botoes.length ? `<h3>O que fazem os comandos</h3>${lista(g.botoes)}` : ''}</div>`);
  }
  async function notasRapidas() {
    openLayer('drawer', 'Registo rápido por empresa', `<p>Nota: anotação interna. Conversa: resumo de um contacto. Solicitação: pedido que fica em aberto até ser tratado. Os registos ficam no histórico de comunicação da empresa, visíveis à equipa com acesso.</p>
      <form id="registo-empresa">
      <div class="field"><label for="rn-cliente">Empresa (obrigatório)</label><select class="select" id="rn-cliente" name="cliente" required><option value="">Escolha explicitamente a empresa</option>${carteiraVisivel().map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></div>
      <div class="field"><label for="rn-tipo">Tipo de registo</label><select class="select" id="rn-tipo" name="tipo"><option value="nota">Nota</option><option value="conversa">Conversa</option><option value="solicitacao">Solicitação</option></select></div>
      <div class="field"><label for="rn-canal">Canal da conversa</label><select class="select" id="rn-canal" name="canal">${opcoes(Object.entries(B_CANAIS),'telefone')}</select></div>
      <div class="field"><label for="rn-assunto">Assunto (obrigatório)</label><input class="input" id="rn-assunto" name="assunto" required maxlength="160"></div>
      <div class="field"><label for="rn-texto">Texto</label><textarea class="input" id="rn-texto" name="nota" maxlength="4000" rows="6"></textarea></div>
      <p class="err" role="alert" id="rn-erro"></p></form>
      <p>As notas privadas antigas continuam privadas, sem empresa atribuída.</p><button class="btn" id="rn-antigas">Abrir notas privadas antigas (sem empresa)</button>`,
      '<button class="btn btn-primary" type="submit" form="registo-empresa">Guardar no histórico da empresa</button>', () => {
        const form=$('#registo-empresa'), tipo=$('#rn-tipo'), canal=$('#rn-canal');
        const ajustar=()=>{canal.disabled=tipo.value==='nota';}; ajustar(); tipo.addEventListener('change',ajustar);
        $('#rn-antigas').addEventListener('click',notasPrivadasAntigas);
        form.addEventListener('submit',async e=>{
          e.preventDefault(); if (!form.reportValidity()) return;
          if (!app.real) { $('#rn-erro').textContent='Pré-visualização: guardar requer ligação ao servidor.'; return; }
          const bot=document.querySelector('[form="registo-empresa"]'); bot.disabled=true;
          try {
            const b=Object.fromEntries(new FormData(form));
            const {contacto}=await pedir('contactos',{...b,acao:'criar',canal:b.tipo==='nota'?'outro':b.canal});
            bDados.contactos.unshift(contacto); closeLayer(); render(); toast('Registo guardado no histórico da empresa escolhida.');
          } catch(x) { $('#rn-erro').textContent=x.message; } finally {bot.disabled=false;}
        });
      });
  }
  async function notasPrivadasAntigas() {
    let n;
    const chave = 'rd-notas-demo';
    try { n = app.real ? await pedir('notas') : { texto: localStorage.getItem(chave) || '', ver: 0 }; }
    catch { toast('Não foi possível abrir as notas.', { error: true }); return; }
    openLayer('drawer', 'Notas privadas antigas (sem empresa)', `<p>Notas privadas, só suas. ${app.real ? 'Guardadas no servidor ao carregar em Guardar.' : 'Demonstração: guardadas neste navegador.'}</p><form id="notas-form"><label for="notas-texto">Anotações</label><textarea class="input" id="notas-texto" rows="16" maxlength="20000">${esc(n.texto)}</textarea><p role="status" id="notas-estado"></p></form>`, `<button class="btn btn-primary" type="submit" form="notas-form">Guardar notas</button>`, () => {
      $('#notas-form').addEventListener('submit', async (e) => {
        e.preventDefault(); const b = document.querySelector('[form="notas-form"]'); b.disabled = true;
        try { const texto = $('#notas-texto').value; if (app.real) await pedir('notas', { texto, ver: n.ver }); else localStorage.setItem(chave,texto); closeLayer(); toast('Notas guardadas.'); }
        catch (x) { $('#notas-estado').textContent = x.status ? x.message : 'Não foi possível guardar. O texto continua aqui; tente novamente.'; }
        finally { if (b) b.disabled = false; }
      });
    });
  }
  function cronoCorpo() {
    const face = '<div class="timer-face" id="tm-face" role="timer" aria-live="off">00:00:00</div>';
    const botoes = `<div class="timer-btns"><button type="button" class="btn btn-primary btn-sm" data-tm-act="toggle" id="tm-toggle">${ic('i-clock', 'i-sm')}<span>Iniciar</span></button><button type="button" class="btn btn-sm" data-tm-act="save" id="tm-save" disabled>${app.real ? 'Finalizar' : 'Guardar'}</button><button type="button" class="btn btn-ghost btn-sm" data-tm-act="reset" id="tm-reset" disabled>${app.real ? 'Descartar' : 'Repor'}</button></div>`;
    const tarefa = app.real ? `<div class="field"><label for="tm-task">Tarefa</label><select class="select" id="tm-task" data-tm="task">${cronoOpcoesTarefa(aSel.client)}</select></div>` : '';
    const campos = `<div class="timer-fields"><div class="field"><label for="tm-cli">Cliente</label><select class="select" id="tm-cli" data-tm="client"><option value="">Interno (sem cliente)</option>${carteiraVisivel().map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
      <div class="timer-par${tarefa ? '' : ' so1'}">${tarefa}<div class="field"><label for="tm-act">Atividade</label><select class="select" id="tm-act" data-tm="activity">${(app.real ? ATIVIDADES : ['Lançamentos', 'Reconciliação', 'Salários', 'IVA', 'Atendimento', 'Fecho', 'Outra']).map((a) => `<option>${a}</option>`).join('')}</select></div></div></div>`;
    return face + campos + '<p class="crono-limite muted">O tempo das obrigações fica registado por cliente e atividade. A obrigação e o período não são identificados no registo de horas.</p>' + (app.real ? '<p class="muted">Troque o cliente, tarefa ou atividade para pausar este trabalho e retomar o escolhido. O tempo em pausa fica guardado.</p>' : '') + botoes + '<p class="muted timer-today" id="tm-today"></p>';
  }
  // Tarefas que o cronómetro pode associar: as minhas em aberto, gravadas no servidor, do cliente escolhido.
  const cronoTarefas = (cli) => tarefasVisiveis().filter((t) => t.persisted && t.owner === ME() && t.col !== 'Concluída' && (!cli || t.client === cli));
  const cronoOpcoesTarefa = (cli) => '<option value="">Sem tarefa</option>' + cronoTarefas(cli).map((t) => `<option value="${esc(t.id)}">${esc(t.title)}${cli ? '' : ' · ' + esc(C(t.client)?.name || 'Interno')}</option>`).join('');
  function cronoPainel() {
    let el = document.getElementById('crono-painel');
    if (!el) {
      el = document.createElement('section'); el.id = 'crono-painel'; el.className = 'crono-flutuante'; el.hidden = true;
      el.setAttribute('aria-labelledby', 'crono-titulo'); document.body.appendChild(el);
    }
    return el;
  }
  function cronoMontar() {
    // Com o relógio a contar, começa recolhido.
    const el = cronoPainel(); const min = cronoUi.min ?? cronoEstado().ativo;
    el.classList.toggle('min', min);
    el.innerHTML = `<div class="crono-cab"><button type="button" class="ico crono-mover" aria-label="Mover o cronómetro com as setas do teclado" title="Arraste para mover">${ic('i-clock', 'i-sm')}</button><div class="crono-tit"><h2 id="crono-titulo">Cronómetro</h2><span class="crono-est" data-crono-est></span><span class="crono-alvo" data-crono-alvo></span></div><span class="spacer"></span>
      ${pipPode() ? '<button type="button" class="btn btn-ghost btn-sm" data-action="crono-pip" title="Abre uma janela que fica por cima dos outros programas">Janela flutuante</button>' : ''}
      <button type="button" class="btn btn-ghost btn-icon btn-sm crono-min" data-action="crono-min" aria-expanded="${!min}" aria-controls="crono-corpo" aria-label="${min ? 'Expandir o cronómetro' : 'Recolher o cronómetro'}" title="${min ? 'Expandir' : 'Recolher'}">${ic('i-down', 'i-sm')}</button>
      <button type="button" class="btn btn-ghost btn-icon btn-sm" data-action="crono-fechar" aria-label="Fechar o cronómetro (o tempo continua a contar)" title="Fechar">${ic('i-x', 'i-sm')}</button></div>
      <div class="crono-corpo" id="crono-corpo">${cronoCorpo()}</div>`;
    el.dataset.dono = app.me || '';
    tmPaint(); cronoPosicionar();
  }
  // Depois de cada render: mostra o painel só com a barra da equipa visível e refaz o conteúdo se o foco não estiver nele.
  function cronoSincronizar() {
    if (!$('.crono-topo')) pipFechar();
    // Sem escolha feita nesta sessão, aparece quando há tempo a contar.
    const el = cronoPainel(); const visivel = !!(cronoUi.aberto ?? cronoEstado().ativo) && !pip && !!$('.crono-topo');
    if (visivel && !el.contains(document.activeElement)) cronoMontar();
    el.hidden = !visivel; cronoPosicionar();
    if (visivel) $('.crono-topo').setAttribute('aria-expanded', 'true');
    if (!$('.crono-topo')) el.innerHTML = '';
  }
  // O relógio do topo abre sempre o painel na página; a janela flutuante abre-se a partir dele.
  // Com a janela flutuante aberta, o mesmo botão traz o cronómetro de volta para a página.
  function cronoAbrir(focar) {
    if (!podeCrono()) return;
    if (pip) { pipParaPagina(); return; }
    cronoAbrirPainel(focar);
  }
  function cronoAbrirPainel(focar) {
    cronoUi.aberto = true; cronoGuardarUi(); cronoPainel().hidden = false; cronoMontar();
    $('.crono-topo')?.setAttribute('aria-expanded', 'true');
    if (focar) $('#tm-toggle')?.focus();
  }
  function cronoFechar(devolverFoco) {
    cronoUi.aberto = false; cronoGuardarUi(); cronoPainel().hidden = true; cronoPosicionar();
    const b = $('.crono-topo'); if (b) { b.setAttribute('aria-expanded', 'false'); if (devolverFoco) b.focus(); }
  }
  /* Janela flutuante (Document Picture-in-Picture, Chrome e Edge): fica por cima dos outros programas e muda de ecrã.
     Sem suporte, ou se o navegador recusar, abre o painel na página. Fechar a janela não para o tempo. */
  let pip = null, pipEspera = false, pipAvisoAte = 0, pipDescarte = 0, saindo = false;
  const pipPode = () => app.real && 'documentPictureInPicture' in window;
  const PIP_TAM = { normal: [336, 282], min: [280, 110] }; // com a moldura da janela
  function pipFechar() { if (pip) pip.close(); }
  // Fechar a janela flutuante (botão "Voltar à página", o relógio do topo ou o X da janela) devolve o cronómetro à página.
  function pipParaPagina() { if (!pip) return; pipFechar(); window.focus(); }
  async function pipAbrir(focar) {
    if (pip || pipEspera) return; pipEspera = true;
    let w;
    try { w = await documentPictureInPicture.requestWindow({ width: 320, height: 240, preferInitialWindowPlacement: true }); }
    catch { cronoAbrirPainel(focar); return; } finally { pipEspera = false; }
    pip = w; const d = w.document;
    d.documentElement.lang = 'pt-PT'; d.documentElement.dataset.theme = document.documentElement.dataset.theme || 'dark'; d.title = 'Cronómetro';
    const css = d.createElement('link'); css.rel = 'stylesheet'; css.href = $('link[rel="stylesheet"]').href; d.head.append(css);
    d.body.className = 'crono-pip';
    d.body.innerHTML = `<main aria-label="Cronómetro"><div class="pip-topo"><span data-pip="estado"></span><span class="pip-acoes"><button type="button" class="btn btn-ghost btn-sm" data-pip-act="pagina" title="Fecha esta janela e mostra o cronómetro dentro do ERP">Voltar à página</button><button type="button" class="btn btn-ghost btn-sm" data-pip-act="min">Reduzir</button></span></div>
      <div class="timer-face" data-pip="face" role="timer" aria-live="off">00:00:00</div><p class="pip-alvo" data-pip="alvo"></p>
      <div class="timer-fields" data-pip="campos"><select class="select" aria-label="Cliente" data-pip-campo="client"><option value="">Cliente (opcional: interno)</option>${carteiraVisivel().map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select>
      <select class="select" aria-label="Atividade" data-pip-campo="activity">${ATIVIDADES.map((a) => `<option>${a}</option>`).join('')}</select></div>
      <div class="timer-btns"><button type="button" class="btn btn-primary btn-sm" data-pip-act="toggle">Iniciar</button><button type="button" class="btn btn-sm" data-pip-act="save">Finalizar</button><button type="button" class="btn btn-ghost btn-sm" data-pip-act="reset">Descartar</button></div>
      <p class="pip-aviso" data-pip="aviso" role="status"></p></main>`;
    d.addEventListener('click', (e) => { const x = e.target.closest('[data-pip-act]'); if (x && !x.disabled) pipAcao(x.dataset.pipAct); });
    d.addEventListener('change', (e) => { const k = e.target.dataset.pipCampo; if (k) aSel[k] = e.target.value; });
    // Relógio da própria janela: o da página abranda quando o separador está escondido.
    w.setInterval(pipPintar, 1000);
    // O navegador reabre no último tamanho e a pessoa pode redimensionar: a vista reduzida segue a altura real.
    const ajustar = () => { if (pip === w && w.innerHeight) pipReduzir(w.innerHeight < 150); };
    w.addEventListener('resize', ajustar); ajustar();
    w.addEventListener('pagehide', () => {
      pip = null; if (saindo) return;
      if ($('.crono-topo') && podeCrono()) cronoAbrirPainel(false);
      else { cronoUi.aberto = false; cronoGuardarUi(); }
    });
    // Alguns navegadores (Edge) reabrem a janela com o último tamanho ou maior do que o pedido.
    if (w.innerWidth > 480 || w.innerHeight > 360) { try { w.resizeTo(...PIP_TAM.normal); } catch { /* sem gesto: fica o tamanho do navegador */ } }
    cronoUi.aberto = true; cronoGuardarUi(); cronoPainel().hidden = true; cronoPosicionar(); $('.crono-topo')?.setAttribute('aria-expanded', 'true');
    pipPintar();
  }
  window.addEventListener('pagehide', () => { saindo = true; pipFechar(); });
  window.addEventListener('pageshow', () => { saindo = false; });
  function pipReduzir(min) {
    pip.document.body.classList.toggle('min', min); $('[data-pip-act="min"]', pip.document).textContent = min ? 'Expandir' : 'Reduzir';
  }
  function pipAcao(a) {
    const c = aCrono.estado;
    if (a === 'pagina') { pipParaPagina(); return; }
    if (a === 'min') {
      const min = !pip.document.body.classList.contains('min'); pipReduzir(min);
      try { pip.resizeTo(...PIP_TAM[min ? 'min' : 'normal']); } catch { /* o navegador pode recusar: fica só o conteúdo reduzido */ }
      return;
    }
    if (a === 'reset' && c) {
      if (Date.now() > pipDescarte) { pipDescarte = Date.now() + 5000; pipPintar(); return; }
      pipDescarte = 0; aCronoAcao('descartar'); return;
    }
    pipDescarte = 0;
    if (a === 'toggle') aCronoAcao(c ? (c.running ? 'pausar' : 'retomar') : 'iniciar', c ? {} : { client: aSel.client || null, activity: aSel.activity });
    if (a === 'save' && c) aCronoAcao('finalizar', { registo: c.registo });
  }
  function pipAviso(msg, erro) {
    if (!pip) return; const el = $('[data-pip="aviso"]', pip.document);
    el.textContent = msg; el.classList.toggle('erro', !!erro); pipAvisoAte = Date.now() + 8000;
  }
  function pipPintar() {
    if (!pip) return; if (!$('.crono-topo')) { pipFechar(); return; }
    const d = pip.document, c = aCrono.estado, q = (k) => $(`[data-pip="${k}"]`, d), act = (k) => $(`[data-pip-act="${k}"]`, d);
    const por = (el, txt) => { if (el.textContent !== txt) el.textContent = txt; };
    const tema = document.documentElement.dataset.theme; if (tema && d.documentElement.dataset.theme !== tema) d.documentElement.dataset.theme = tema;
    por(q('face'), tmFmt(aCronoSeg() * 1000)); q('face').classList.toggle('on', !!c?.running);
    por(q('estado'), c ? (c.running ? 'A contar' : 'Em pausa') : 'Parado');
    const tarefa = c?.task && tarefasVisiveis().find((x) => x.id === c.task);
    por(q('alvo'), c ? [tarefa?.title, c.client ? C(c.client)?.name : 'Interno', tarefa ? '' : c.activity].filter(Boolean).join(' · ') : '');
    q('campos').hidden = !!c;
    for (const k of ['client', 'activity']) { const el = $(`[data-pip-campo="${k}"]`, d); if (d.activeElement !== el) el.value = aSel[k]; }
    por(act('toggle'), c ? (c.running ? 'Pausar' : 'Retomar') : 'Iniciar');
    act('toggle').disabled = aCrono.ocupado; act('save').disabled = act('reset').disabled = !c || aCrono.ocupado;
    por(act('reset'), c && Date.now() < pipDescarte ? 'Confirmar descarte' : 'Descartar');
    if (pipAvisoAte && Date.now() > pipAvisoAte) { pipAvisoAte = 0; por(q('aviso'), ''); }
  }
  /* Painel na página: arrasta-se pelo cabeçalho ou move-se com as setas; a posição fica guardada nesta sessão. */
  function cronoPosicionar() {
    const el = cronoPainel(); const pos = Number.isFinite(cronoUi.x) && Number.isFinite(cronoUi.y);
    el.classList.toggle('movido', pos);
    // Só no canto de origem a página lhe reserva espaço; arrastado, fica onde a pessoa o pôs.
    // Sobreposto: sem modificar medidas ou listas do fundo.
    if (!pos) return;
    const lim = (v, max) => Math.max(8, Math.min(v, Math.max(8, max)));
    el.style.setProperty('--crono-x', lim(cronoUi.x, innerWidth - (el.offsetWidth || 320) - 8) + 'px'); el.style.setProperty('--crono-y', lim(cronoUi.y, innerHeight - (el.offsetHeight || 60) - 8) + 'px');
  }
  function cronoMover(x, y) { cronoUi.x = x; cronoUi.y = y; cronoPosicionar(); }
  document.addEventListener('pointerdown', (e) => {
    const cab = e.button === 0 && e.target.closest?.('.crono-cab'); if (!cab || e.target.closest('[data-action]') || innerWidth <= 640) return;
    const r = cronoPainel().getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    e.preventDefault(); cab.setPointerCapture(e.pointerId);
    const mover = (m) => cronoMover(m.clientX - dx, m.clientY - dy);
    const fim = () => { cab.removeEventListener('pointermove', mover); cronoGuardarUi(); };
    cab.addEventListener('pointermove', mover); cab.addEventListener('lostpointercapture', fim, { once: true });
  });
  document.addEventListener('keydown', (e) => {
    const d = e.target.closest?.('.crono-mover') && { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key]; if (!d) return;
    const r = cronoPainel().getBoundingClientRect(); e.preventDefault(); cronoMover(r.left + d[0], r.top + d[1]);
    const n = cronoPainel().getBoundingClientRect(); cronoUi.x = n.left; cronoUi.y = n.top; cronoGuardarUi();
  });
  window.addEventListener('resize', cronoPosicionar);
  // Atividade sugerida ao cronometrar a partir de uma obrigação.
  const atividadeDe = (o) => ['ivad', 'ivap', 'recap'].includes(o) ? 'IVA' : ['dmr', 'ret', 'ssdr', 'ssp'].includes(o) ? 'Salários' : o === 'fecho' ? 'Fecho' : o === 'efat' ? 'Lançamentos' : '';

  const saudacao = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 20 ? 'Boa tarde' : 'Boa noite'; };
  // Linhas partilhadas pelo Painel e por O meu trabalho.
  const soDia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diasAte = (d) => Math.round((soDia(d) - soDia(R.TODAY)) / 86400000);
  const dataCurta = (d) => diasAte(d) === 0 ? 'Hoje' : `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3).toLowerCase()}`;
  const pedidoHa = (d) => { const n = -diasAte(d); return n <= 0 ? 'Pedido hoje' : n === 1 ? 'Pedido ontem' : `Pedido há ${n} dias`; };
  const prazoLinha = (d, atraso) => `<span class="od-q${atraso ? ' risco' : diasAte(d) === 0 ? ' hoje' : ''}">${atraso ? '<span class="sr-only">Em atraso, </span>' : ''}${dataCurta(d)}</span>`;
  // A prioridade só aparece quando não é Normal.
  function linhaTarefa(t, href, [cor, nome], extra = '') {
    const cli = C(t.client)?.name || '';
    return `<li>${podeAlterarTarefa(t) ? `<button type="button" class="box" data-action="mudar-tarefa" data-id="${esc(t.id)}" data-acao="concluir" aria-label="Concluir: ${esc(t.title)}" title="Concluir"></button>` : `<span class="od-ic">${ic('i-tasks', 'i-sm')}</span>`}<span class="od-t"><a href="${esc(href)}" title="${esc(t.title)}">${esc(t.title)}</a><small title="${esc(cli)}">${esc(cli)}</small></span>${['Normal', 'Média'].includes(nome) ? '' : `<span class="prio ${cor}">${nome}</span>`}${prazoLinha(t.due, diasAte(t.due) < 0)}${extra}</li>`;
  }
  /* Tempo de hoje por cliente: registos guardados mais a sessão aberta, que só entra em R.hours ao finalizar (não conta duas vezes).
     A sessão conta no dia em que começou, como no servidor. Minutos arredondados em cadeia, para a soma bater com o total. */
  function tempoHoje() {
    const por = new Map(), soma = (c, s) => por.set(c || '', (por.get(c || '') || 0) + s);
    R.hours.filter((h) => h.user === ME() && diasAte(h.date) === 0).forEach((h) => soma(h.client, h.seconds));
    const c = aCrono.estado, curso = c && diasAte(new Date(c.startedAt)) === 0 ? aCronoSeg() : 0;
    if (curso) soma(c.client, curso);
    const linhas = [...por].sort((a,b) => b[1]-a[1]).map(([id,s]) => ({id, min:s/60, curso:!!curso && (c.client || '')===id}));
    return {min:[...por.values()].reduce((a,b)=>a+b,0)/60, curso:curso/60, conta:!!c?.running, linhas};
  }
  function tempoCorpo(t) {
    if (!t.linhas.length) return '<p class="od-vazio-compacto muted">Ainda não registou tempo hoje. Inicie o cronómetro na barra do topo ou registe o tempo no Registo de horas.</p>';
    const nome = (id) => id ? C(id)?.name || 'Cliente' : 'Interno';
    return `<p class="od-total"><b>${fmtHM(t.min * 60)}</b>${t.curso ? `<span>inclui ${fmtHM(t.curso * 60)} ${t.conta ? 'em curso' : 'em pausa'}</span>` : ''}</p>
      <div class="od-barra" aria-hidden="true">${t.linhas.map((l, i) => `<span class="s${Math.min(i, 5)}" style="flex-grow:${Math.max(l.min, .1)}"></span>`).join('')}</div>
      <ul class="od-lista od-tempos rola corta">${t.linhas.map((l, i) => `<li><i class="s${Math.min(i, 5)}" aria-hidden="true"></i><span class="od-t" title="${esc(nome(l.id))}">${esc(nome(l.id))}</span>${l.curso ? `<small class="muted">${t.conta ? 'em curso' : 'em pausa'}</small>` : ''}<span class="od-q">${fmtHM(l.min * 60)}</span></li>`).join('')}</ul>`;
  }
  // Chamado pelo relógio do cronómetro: só redesenha quando muda um minuto ou o estado.
  function tempoPintar() {
    const el = $('[data-tempo]'); if (!el) return;
    const t = tempoHoje(), k = JSON.stringify(t); if (el.dataset.k === k) return;
    el.dataset.k = k; el.innerHTML = tempoCorpo(t); const v = $('[data-tempo-kpi]'); if (v) v.textContent = fmtHM(t.min * 60);
    acertarListas();
  }
  /* O meu trabalho como posto de trabalho (17/12): a fila do dia à esquerda e o trabalho escolhido à direita, com todas as ações.
     Os outros módulos ficam para consulta e configuração. O endereço guarda o filtro (f), o âmbito (a) e o trabalho aberto (sel),
     para que cada gravação volte a desenhar o mesmo trabalho. */
  const posto = { busca: '', focar: false, mais: false };
  const postoUrl = ({ f, a, sel }) => url('meu-trabalho', Object.fromEntries(Object.entries({ f: f === 'todas' ? '' : f, a: a === 'eu' ? '' : a, sel }).filter(([, v]) => v)));
  const postoChave = (it) => it.tipo === 'Tarefa' ? 't:' + it.tarefa.id : it.tipo === 'Pedido' ? 'p:' + it.pedido.id : it.regime ? 'r:' + it.cliente : `o:${it.y}:${it.m}:${it.cliente}:${it.o}`;
  S['meu-trabalho'] = (q) => {
    const filtros = { todas: 'Tudo', prioridades: 'Para fazer primeiro', atraso: 'Em atraso', hoje: 'Vence hoje', impedimento: 'Com impedimento', resposta: 'A aguardar resposta', tarefas: 'Tarefas', proximos: 'Próximos prazos', semana: 'Esta semana', espera: 'A aguardar terceiros', 'tarefas-hoje': 'Tarefas de hoje' };
    const filtro = Object.hasOwn(filtros, q.f) ? q.f : 'todas';
    const ambito = q.a === 'carteira' ? 'carteira' : 'eu';
    const dia = 86400000;
    const hoje = R.TODAY.getTime();
    const me = ME();
    const qtdDias = date => Math.round((date - hoje) / dia);
    const meu = (owner) => ambito === 'carteira' || owner === me;
    const item = (tipo, titulo, cliente, prazo, estado, extra) =>
      ({ tipo, titulo, cliente, prazo, estado, espera: false, bloqueio: false, atraso: false, ...extra });
    const tarefas = tarefasVisiveis().filter(t => meu(t.owner) && filtroCarteira(t) && t.col !== 'Concluída')
      .map(t => item('Tarefa', t.title, t.client, t.due, t.col, { tarefa: t, owner: t.owner, atraso: qtdDias(t.due) < 0 }));
    // Do mês corrente entra só o que vence nos próximos 30 dias; o resto ainda não é trabalho em aberto.
    const mesAtual = (y, m) => y === R.TODAY.getFullYear() && m === R.TODAY.getMonth();
    const obrigacoes = refPeriodos().flatMap(([y, m]) => aSemFecho(periodo(y, m)).flatMap(({ client, cells }) =>
      Object.entries(cells).filter(([, cell]) => cell.due && !['ok', 'su', 'na'].includes(cell.st) && (meu(cell.owner) || cell.decidir && meu(client.cc) || (cell.imp || []).some((i) => meu(i.resolve))) && (!mesAtual(y, m) || qtdDias(cell.due) <= 30))
        .map(([o, cell]) => item('Obrigação', OB(o).name, client.id, cell.due, cell.st,
          { cell, o, y, m, periodoTxt: MONTHS[m].toLowerCase(), owner: cell.owner, espera: !!cell.trava && (cell.imp || []).some((i) => ['documentos', 'cliente'].includes(i.tipo)), bloqueio: !!cell.trava, atraso: cell.shown === 'at', decidir: !!cell.decidir, porValidar: !!cell.porValidar }))));
    // Regime de IVA por confirmar: sem prazo próprio, mas enquanto existir o cliente não tem obrigações de IVA (B09).
    const regimes = !app.real ? [] : carteiraVisivel().filter((c) => c.regimePending && c.status !== 'Suspenso' && meu(c.cc))
      .map((c) => item('Cliente', 'Confirmar regime de IVA', c.id, R.TODAY, '', { regime: true, owner: c.cc }));
    // «Atribuído a mim»: pedidos que criei ou de clientes por que respondo (o pedido não tem responsável próprio).
    const meuPedido = (r) => ambito === 'carteira' || !app.real || r.criadoPor === me || [C(r.client)?.cc, C(r.client)?.tc].includes(me);
    const pendencias = R.requests.filter(r => filtroCarteira(r) && r.status !== 'Respondido' && meuPedido(r))
      .map(r => item('Pedido', r.title, r.client, r.due, r.status, { espera: r.status !== POR_VALIDAR, conferir: r.status === POR_VALIDAR, pedido: r }));
    const semana = new Date(R.TODAY);
    semana.setDate(semana.getDate() - (semana.getDay() + 6) % 7);
    const inicioSemana = qtdDias(semana);
    // Regras dos filtros em perfis.js (UI.passaTrabalho), testadas em Node.
    const passa = (it, f) => UI.passaTrabalho(it, f, qtdDias(it.prazo), inicioSemana);
    const todos = [...tarefas, ...obrigacoes, ...pendencias, ...regimes];
    // Atrasos e bloqueios primeiro; depois o que pede decisão; depois por prazo.
    // RC2 (AF2): os prazos ainda por confirmar não passam à frente dos confirmados; as regras e os filtros não mudam, só a ordem.
    const peso = (it) => (it.atraso ? 0 : it.bloqueio ? 1 : it.conferir || it.decidir || it.regime ? 2 : it.porValidar ? 4 : 3);
    const items = todos.filter(it => passa(it, filtro)).sort((a, b) => peso(a) - peso(b) || a.prazo - b.prazo);
    const estado = estadoDados();
    const periodosTxt = refPeriodos().map(([y, m]) => MONTHS[m].toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' e $1');
    const conta = (f) => todos.filter(it => passa(it, f)).length;
    const atrasado = (it) => !it.conferir && (it.atraso || qtdDias(it.prazo) < 0 && !it.porValidar);
    const sel = q.sel || (items[0] ? postoChave(items[0]) : '');

    // Cabeçalho: data, âmbito e o que se cria daqui sem sair do posto.
    const data = R.TODAY.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });
    const podeCriarTarefa = podeOrganizar() && carteiraVisivel().length > 0 && (!app.real || podeP('tarefas.criar'));
    const ambitos = `<div class="seg mt-ambito" role="group" aria-label="Âmbito">${[['eu', 'Atribuído a mim'], ['carteira', 'Toda a carteira']].map(([id, label]) =>
      `<a href="${esc(postoUrl({ f: filtro, a: id }))}" class="${ambito === id ? 'on' : ''}"${ambito === id ? ' aria-current="true"' : ''}>${label}</a>`).join('')}</div>`;
    const criar = (podeCriarTarefa ? btn('Criar tarefa', { cls: 'btn-primary', icon: 'i-plus', action: 'new-task' }) : '') +
      (bPode() && allowed('s18-pedidos-documentos') ? btn('Pedir documentos', { icon: 'i-mail', attrs: 'data-b="pedido-novo"' }) : '');
    const cab = `<div class="dash-head"><div class="dh-left"><div><h1 tabindex="-1" id="ptitle">O meu trabalho</h1><p class="sub">${data[0].toUpperCase() + data.slice(1)}${app.real ? '' : '. Dados de demonstração.'}</p></div></div><div class="od-acoes">${ambitos}${criar}${btn('Notas', { action: 'notas-rapidas' })}${btnAjuda('posto-ajuda')}</div></div>`;
    if (estado !== 'ok') return `<div class="dash posto">${cab}<div class="panel od-vazio"><div class="panel-body">${caixaEstado(estado)}</div></div></div>`;

    // Filtros da fila, com contagem: cada um é também o indicador do dia.
    const visiveis = ['todas', 'prioridades', 'atraso', 'hoje', 'impedimento', ...(allowed('s18-pedidos-documentos') ? ['resposta'] : []), 'tarefas', 'proximos'];
    if (!visiveis.includes(filtro)) visiveis.push(filtro);
    const risco = { atraso: ' risco', impedimento: ' aviso', hoje: ' aviso' };
    const chips = `<nav class="pf-filtros" aria-label="Filtrar a fila">${visiveis.map((f) => { const n = conta(f);
      return `<a class="pf-chip${filtro === f ? ' on' : ''}${n ? risco[f] || '' : ' zero'}" href="${esc(postoUrl({ f, a: ambito }))}" title="${esc(UI.DICA_FILTRO[f] || '')}"${filtro === f ? ' aria-current="page"' : ''}>${filtros[f]}<span class="n">${n}</span></a>`; }).join('')}</nav>`;

    // Fila: linhas compactas, agrupadas pelo motivo da urgência.
    const icone = (it) => it.tipo === 'Tarefa' ? 'i-tasks' : it.tipo === 'Pedido' ? (it.conferir ? 'i-inbox' : 'i-mail') : it.regime ? 'i-building' : it.bloqueio ? 'i-lock' : 'i-cal';
    const nome = (it) => it.tipo === 'Obrigação' ? OB(it.o).short + ' de ' + it.periodoTxt : it.titulo;
    const sinal = (it) => it.regime ? tone('Por confirmar', 'warning') : it.conferir ? tone('Conferir', 'info') : it.bloqueio ? '<span class="sr-only">Com impedimento</span>' : it.decidir ? tone('Decidir', 'warning')
      : it.tipo === 'Obrigação' && it.porValidar && qtdDias(it.prazo) < 0 ? `<span class="pf-pv" title="Prazo ainda por confirmar pelo gabinete">${ic('i-clock', 'i-sm')}<span class="sr-only">Prazo por confirmar</span></span>` : it.tipo === 'Pedido' ? tone('A aguardar', 'neutral') : it.tarefa?.col === 'Em curso' ? tone('Em curso', 'info') : '';
    const GRUPOS = ['Em atraso', 'Com impedimento', 'Para decidir ou conferir', 'Por prazo', 'Prazo por confirmar'];
    // Menos linhas à vista: em «Por prazo» só as 5 mais próximas; o resto abre com «Ver mais» (ou ao procurar).
    const VISTOS = 5, porPrazo = items.filter((x) => peso(x) >= 3), selExtra = porPrazo.findIndex((x) => postoChave(x) === sel) >= VISTOS;
    const extra = (it) => !posto.mais && !selExtra && peso(it) >= 3 && porPrazo.indexOf(it) >= VISTOS;
    const mais = porPrazo.length > VISTOS && !posto.mais && !selExtra ? `<li class="pf-mais"><button type="button" class="btn btn-sm btn-ghost" data-posto-mais>Ver mais ${porPrazo.length - VISTOS} com prazo mais à frente</button></li>` : '';
    let grupo = -1;
    const linha = (it) => {
      const k = postoChave(it), cli = C(it.cliente)?.name || '', g = peso(it);
      const rotulo = g !== grupo ? `<li class="pf-grupo" aria-hidden="true">${GRUPOS[(grupo = g)]}</li>` : '';
      const quem = ambito === 'carteira' && it.owner ? ' · ' + U(it.owner).name : '';
      return `${rotulo}<li class="pf-item${k === sel ? ' on' : ''}${atrasado(it) ? ' risco' : it.bloqueio ? ' aviso' : ''}${extra(it) ? ' pf-extra' : ''}" data-texto="${esc((nome(it) + ' ' + cli + ' ' + it.tipo).toLowerCase())}">
        <a href="${esc(postoUrl({ f: filtro, a: ambito, sel: k }))}" data-posto-sel="${esc(k)}"${k === sel ? ' aria-current="true"' : ''} title="${esc(it.titulo + (it.periodoTxt ? ' de ' + it.periodoTxt : '') + ', ' + cli)}">
        <span class="pf-ic"${it.bloqueio ? ' title="Com impedimento"' : ''}>${ic(icone(it), 'i-sm')}</span><span class="pf-t"><b>${esc(nome(it))}</b><small>${esc(cli)} · ${esc(it.tipo === 'Obrigação' ? OB(it.o).name : it.tipo)}${esc(quem)}</small></span>
        <span class="pf-meta">${sinal(it)}${it.regime ? '' : prazoLinha(it.prazo, atrasado(it))}</span></a></li>`;
    };
    const semNada = ambito === 'eu'
      ? vazio('i-flag', 'Sem trabalho atribuído a si', `Não há tarefas nem obrigações em aberto em seu nome nos períodos de ${periodosTxt}.`, link(postoUrl({ a: 'carteira' }), 'Ver toda a carteira', 'btn-sm'))
      : vazio('i-flag', 'Sem trabalho em aberto na carteira', `Todas as obrigações dos períodos de ${periodosTxt} estão submetidas, concluídas ou não se aplicam.`);
    const listaFila = !todos.length ? semNada : !items.length
      ? vazio('i-funnel', 'Nada neste filtro', `Há ${plural(todos.length, 'trabalho', 'trabalhos')} em aberto fora de «${filtros[filtro]}».`, link(postoUrl({ a: ambito }), 'Ver tudo', 'btn-sm'))
      : `<ul class="pf-lista" aria-label="Fila: ${esc(filtros[filtro])}">${items.map(linha).join('')}${mais}</ul>`;
    const fila = `<section class="panel posto-fila" aria-labelledby="pf-h"><div class="pf-cab"><h2 id="pf-h">Fila<span class="pill">${items.length}</span></h2>
      ${items.length > 1 ? `<label class="sr-only" for="pf-busca">Procurar na fila</label><input class="input" id="pf-busca" type="search" placeholder="Procurar cliente ou trabalho" autocomplete="off" spellcheck="false" value="${esc(posto.busca)}" data-posto-busca>` : ''}</div>
      ${UI.DICA_FILTRO[filtro] ? `<p class="pf-dica">${esc(UI.DICA_FILTRO[filtro])}</p>` : ''}${listaFila}<p class="pf-pe" role="status" data-posto-conta></p></section>`;

    const det = `<section class="panel posto-det" aria-labelledby="pd-h" data-posto-det="${esc(sel)}">${postoDetalhe(sel, todos, items, { filtro, ambito, filtros, nome, sinal })}</section>`;

    // Apoio: credenciais para entrar nos portais e o tempo de hoje.
    const verTempo = aPodeCronometrar() && allowed('s19-registo-horas');
    const tempoCard = verTempo ? `<section class="card" aria-labelledby="h-op-tempo"><div class="card-head"><span class="ico">${ic('i-clock')}</span><div><h2 id="h-op-tempo">Tempo de hoje</h2></div><a class="more" href="#/s19-registo-horas" aria-label="Ver registos: tempo de hoje">Ver registos →</a></div><div class="od-tempo" data-tempo>${tempoCorpo(tempoHoje())}</div></section>` : '';
    const apoio = bcPainel() + tempoCard + audFeedCard();
    return `<div class="dash posto${apoio ? ' com-apoio' : ''}">${cab}${chips}<div class="posto-corpo">${fila}${det}${apoio ? `<aside class="posto-apoio" aria-label="Apoio">${apoio}</aside>` : ''}</div></div>`;
  };
  // Painel do trabalho escolhido: o mesmo conteúdo da página própria, sem sair do posto.
  function postoDetalhe(sel, todos, items, { filtro, ambito, filtros, nome, sinal }) {
    if (!sel) return `<div class="pd-corpo">${vazio('i-check', 'Nada a fazer aqui', 'Escolha outro filtro ou âmbito para ver mais trabalho.')}</div>`;
    const [tipo, ...k] = sel.split(':');
    const it = todos.find((x) => postoChave(x) === sel);
    const ctx = { origem: 'trabalho', f: filtro, a: ambito };
    const seguinte = items.find((x) => postoChave(x) !== sel);
    const fora = !it || !items.includes(it) ? `<div class="alert a-info pd-aviso">${ic('i-info')}<p>${it ? `Este trabalho não está no filtro «${esc(filtros[filtro])}».` : 'Este trabalho já saiu da fila.'}${seguinte ? ` <a href="${esc(postoUrl({ f: filtro, a: ambito, sel: postoChave(seguinte) }))}" data-posto-sel="${esc(postoChave(seguinte))}">Abrir o seguinte: ${esc(nome(seguinte))}</a>` : ''}</p></div>` : '';
    const crono = (cli, act, tarefa, rotulo) => app.real && !aPodeCronometrar() ? '' : btn('Cronometrar', { cls: 'btn-sm', icon: 'i-clock', action: 'tm-contexto',
      attrs: `data-cli="${esc(cli)}" ${tarefa ? `data-tarefa="${esc(tarefa)}"` : ''} data-act="${esc(act || '')}" aria-label="Cronometrar: ${esc(rotulo)}"` });
    const ficha = (cid) => allowed('s06-ficha-cliente') ? link(url('s06-ficha-cliente', { id: cid }), 'Ficha do cliente', 'btn-sm', 'i-user') : '';
    const pagina = (slug, p) => allowed(slug) ? link(url(slug, { ...p, ...ctx }), 'Abrir página', 'btn-sm btn-ghost', 'i-link') : '';
    const cliLink = (cid) => { const c = C(cid); return c ? (allowed('s06-ficha-cliente') ? `<a href="${esc(url('s06-ficha-cliente', { id: c.id }))}">${esc(c.name)}</a>` : esc(c.name)) : ''; };
    // Próximo passo em palavras simples, no topo do trabalho: a fila diz o quê, este painel diz o como.
    const g = it && UI.guiaTrabalho({ ...it, imp: it.cell?.imp });
    // RD-UX-06: quando o próximo passo é conferir documentos, o acesso aos documentos do cliente fica logo ao lado.
    const guiaCliente = tipo === 'o' ? k[2] : (it?.client || it?.cliente || '');
    const guiaDocs = g && /document/i.test(g.titulo + ' ' + g.texto) && guiaCliente && C(guiaCliente) && allowed('s06-ficha-cliente') ? `<a class="btn btn-sm rd-guia-docs" href="${esc(url('s06-ficha-cliente', { id: guiaCliente, tab: 'documentacao' }))}">${ic('i-file', 'i-sm')}Ver documentos do cliente</a>` : '';
    const guia = g ? `<div class="pd-guia g-${g.tom}" role="note" aria-label="Próximo passo">${ic(g.tom === 'risco' ? 'i-alert' : g.tom === 'aviso' ? 'i-flag' : 'i-check')}<div><b>Próximo passo: ${esc(g.titulo)}</b><p>${esc(g.texto)}</p>${guiaDocs}</div></div>` : '';
    const ponto = ' <span class="pd-sep" aria-hidden="true">·</span> ';
    const montar = (rotulo, titulo, sub, acoes, corpo, attrs = '') => `<header class="pd-cab"><div class="pd-tit"><span class="pd-tipo">${rotulo}</span><h2 id="pd-h" tabindex="-1">${esc(titulo)}</h2><p class="sub">${sub}</p></div><div class="pd-acoes">${acoes}</div></header>${fora}<div class="pd-corpo"${attrs}>${guia}${corpo}</div>`;
    const duas = (a, b) => `<div class="pd-grelha"><div class="grid">${a}</div><div class="grid">${b}</div></div>`;
    if (tipo === 'o') {
      const [y, m, c, o] = k; const p = obrigacaoPartes(Number(y), Number(m), c, o);
      if (!p) return `<div class="pd-corpo">${vazio('i-alert', 'Obrigação indisponível', 'Já não está nos períodos de trabalho carregados.')}</div>`;
      // Primeiro o que se faz agora (decidir, impedimentos, mudar o estado); depois prazos, evidência e o que é só consulta.
      const x = p.pecas;
      return montar('Obrigação', p.ob.name, cliLink(c) + ponto + 'Referente a ' + esc(p.period) + `<span class="pd-estados">${estadosPosto(p.cell)}</span>`, crono(c, atividadeDe(o), '', p.ob.name + ' de ' + p.period + ', ' + p.c.name) + ficha(c) + pagina('s09-detalhe-obrigacao', { y, m, c, o }),
        duas(x.decidir + x.imp + x.mudar + x.fases, x.coment + x.tarefas + x.pedidos + camada(x.evidT, x.evidC) + camada(x.histT, x.histC)));
    }
    if (tipo === 't') {
      const t = tarefasVisiveis().find((x) => x.id === k[0]);
      if (!t) return `<div class="pd-corpo">${vazio('i-tasks', 'Tarefa indisponível', 'A tarefa foi removida ou deixou de estar visível para si.')}</div>`;
      const sub = `${cliLink(t.client)}${ponto}Prazo ${fmtD(t.due)}${aAtrasada(t) ? ' ' + tone('Atrasada', 'danger', 'st-at') : ''}${ponto}${tone(t.col, aTom(t.col))}`;
      if (t.persisted && app.real) { const p = tarefaPartes(t); return montar('Tarefa', t.title, sub, aBotoesEstado(t, true) + ficha(t.client) + pagina('s13-detalhe-tarefa', { id: t.id }), duas(p.principal, p.lateral)); }
      const concluir = podeAlterarTarefa(t) && t.col !== 'Concluída' ? btn('Concluir', { cls: 'btn-sm btn-primary', action: 'mudar-tarefa', attrs: `data-id="${esc(t.id)}" data-acao="concluir"` }) : '';
      return montar('Tarefa', t.title, sub, concluir + crono(t.client, '', '', t.title) + ficha(t.client) + pagina('s13-detalhe-tarefa', { id: t.id }),
        panel('Detalhes da tarefa', `<dl class="dl"><dt>Cliente</dt><dd>${cliLink(t.client)}</dd><dt>Responsável</dt><dd>${avatar(t.owner, true)}</dd><dt>Prazo</dt><dd>${fmtD(t.due)}</dd><dt>Prioridade</dt><dd>${esc(t.priority || 'Normal')}</dd><dt>Estado</dt><dd>${esc(t.col)}</dd></dl>`));
    }
    if (tipo === 'p') {
      const p = R.requests.find((x) => x.id === k[0]);
      if (!p) return `<div class="pd-corpo">${vazio('i-mail', 'Pedido indisponível', 'O pedido foi removido ou deixou de estar visível para si.')}</div>`;
      const sub = `${cliLink(p.client)}${ponto}Prazo ${fmtD(p.due)}${it ? ' ' + sinal(it) : ''}`;
      const ver = allowed('s18-pedidos-documentos') ? link(url('s18-pedidos-documentos', { c: p.client, f: 'abertos' }), 'Pedidos do cliente', 'btn-sm btn-ghost', 'i-link') : '';
      const corpo = app.real ? `<section class="panel" data-posto-pedido="${esc(p.id)}"><div class="panel-head"><h2>Pedido e documentos</h2></div><div class="panel-body">${bPedidoCorpo(p)}</div></section>`
        : panel('Pedido', `<dl class="dl"><dt>Cliente</dt><dd>${cliLink(p.client)}</dd><dt>Prazo</dt><dd>${fmtD(p.due)}</dd><dt>Estado</dt><dd>${esc(p.status)}</dd></dl>`);
      return montar('Pedido de documentos', p.title, sub, ficha(p.client) + ver, corpo);
    }
    if (tipo === 'r') {
      const c = C(k[0]);
      if (!c) return `<div class="pd-corpo">${vazio('i-building', 'Cliente indisponível', 'O cliente deixou de estar visível para si.')}</div>`;
      const aviso = avisosCliente(c) || `<div class="alert a-success">${ic('i-check')}<p>Regime de IVA confirmado.</p></div>`;
      return montar('Cliente', 'Confirmar regime de IVA', cliLink(c.id) + ponto + 'NIF ' + esc(c.nif || ''), ficha(c.id),
        aviso + panel('Enquadramento', `<dl class="dl"><dt>Regime indicado</dt><dd>${esc(regimeTxt(c))}</dd><dt>Contabilista</dt><dd>${c.cc ? avatar(c.cc, true) : '<span class="muted">Por atribuir</span>'}</dd></dl><p class="muted mt-2">Enquanto o regime não for confirmado, o cliente não tem obrigações de IVA no Mapa.</p>`));
    }
    return `<div class="pd-corpo">${vazio('i-alert', 'Trabalho indisponível', 'O endereço não corresponde a nenhum trabalho.')}</div>`;
  }
  // Camada recolhida: o que é só consulta (evidência, histórico) fica fechado, com o resumo no título.
  const camada = (titulo, corpo) => `<details class="panel pd-camada"><summary class="panel-head"><h2>${titulo}</h2><span class="spacer"></span>${ic('i-down', 'pd-seta')}</summary><div class="panel-body">${corpo}</div></details>`;
  // Estado da obrigação no posto em pares curtos: o prazo e o trabalho não se misturam numa frase.
  function estadosPosto(cell) {
    const par = (r, html) => `<span class="pd-par"><span class="pd-rot">${r}</span>${html}</span>`;
    const prazo = cell.shown === 'at' ? `<span class="badge st-at">${ic(ST('at').icon)}Em atraso</span>` : `<span>${fmtD(cell.due)}</span>`;
    const trabalho = ['ad', 'bl'].includes(cell.st) ? '' : par('Trabalho', badge(cell.st));
    const extras = [cell.trava ? impBadge(cell) : '', cell.porValidar && !['ok', 'na', 'su'].includes(cell.st) ? tone('Prazo por confirmar', 'warning', 'i-clock') : '',
      cell.decidir ? tone('Decidir se se mantém', 'warning', 'i-alert') : '', cell.lateInt ? tone('Fora do prazo interno', 'warning', 'i-clock') : ''].join('');
    return par('Prazo', prazo) + trabalho + extras;
  }
  // «Como funciona»: três passos para quem chega pela primeira vez. Cada zona do ecrã tem um papel e não repete as outras.
  function postoAjuda() {
    openLayer('modal', 'Como funciona «O meu trabalho»', `<ol class="pa-passos">
      <li><b>Escolha o que ver.</b> Os botões do topo filtram a lista. Comece por <b>Em atraso</b> e depois <b>Vence hoje</b>. O número diz quantos há.</li>
      <li><b>Escolha um trabalho na lista da esquerda.</b> O mais urgente está em cima. Pode procurar pelo nome do cliente ou usar as setas ↑ ↓.</li>
      <li><b>Trate-o à direita.</b> O quadro <b>Próximo passo</b> diz o que fazer. Mude o estado, comente, registe um impedimento ou cronometre, sem sair desta página.</li></ol>
      <p class="muted">Só precisa de outros menus para consultar (ficha do cliente, Mapa mensal) ou para configurar.</p>
      <dl class="dl pa-termos"><dt>Com impedimento</dt><dd>Falta algo para avançar, por exemplo documentos do cliente.</dd><dt>Não aplicável</dt><dd>A obrigação não existe para este cliente.</dd><dt>Cronometrar</dt><dd>Conta o tempo gasto e liga-o ao cliente.</dd></dl>`,
      btn('Percebi', { cls: 'btn-primary', action: 'close-layer' }));
  }
  // Antes de redesenhar: posição da fila e do painel, para voltar ao mesmo sítio depois de gravar.
  function postoMedir() {
    const det = $('[data-posto-det]');
    return det ? { chave: location.hash.replace(/[?&]sel=[^&]*/, ''), sel: det.dataset.postoDet, fila: $('.pf-lista')?.scrollTop || 0, det: $('.pd-corpo')?.scrollTop || 0, foco: det.contains(document.activeElement) && document.activeElement.id } : null;
  }
  function postoRepor(antes) {
    const det = $('[data-posto-det]'); if (!det) return;
    postoFiltrar();
    const lista = $('.pf-lista'), corpo = $('.pd-corpo'), mesmaFila = antes && antes.chave === location.hash.replace(/[?&]sel=[^&]*/, '');
    if (lista && mesmaFila) lista.scrollTop = antes.fila;
    if (corpo && antes && antes.sel === det.dataset.postoDet) corpo.scrollTop = antes.det;
    $('.pf-item.on')?.scrollIntoView({ block: 'nearest' });
    if (posto.focar) {
      posto.focar = false;
      const h = $('#pd-h'); if (h) { h.focus({ preventScroll: true }); if (!ECRA_FIXO.matches) det.scrollIntoView({ block: 'start' }); }
    }
    // Repintura sem mudar de trabalho (ex.: o histórico acabou de carregar): o foco fica onde estava.
    else if (antes?.foco && antes.sel === det.dataset.postoDet && document.activeElement === document.body) document.getElementById(antes.foco)?.focus({ preventScroll: true });
  }
  // Procurar na fila: esconde as linhas que não correspondem, sem redesenhar.
  function postoFiltrar() {
    const termo = posto.busca.trim().toLowerCase(), itens = $$('.pf-item');
    itens.forEach((li) => { li.hidden = termo ? !li.dataset.texto.includes(termo) : li.classList.contains('pf-extra') && !posto.mais; });
    const mais = $('.pf-mais'); if (mais) mais.hidden = !!termo || posto.mais;
    $$('.pf-grupo').forEach((g) => { let n = g.nextElementSibling, ve = false; while (n && !n.matches('.pf-grupo')) { if (!n.hidden) ve = true; n = n.nextElementSibling; } g.hidden = !ve; });
    const pe = $('[data-posto-conta]'); if (pe) pe.textContent = termo ? `${itens.filter((li) => !li.hidden).length} de ${itens.length}` : '';
  }
  document.addEventListener('input', (e) => { if (!e.target.matches?.('[data-posto-busca]')) return; posto.busca = e.target.value; postoFiltrar(); });
  document.addEventListener('click', (e) => { if (e.target.closest?.('[data-posto-sel]')) posto.focar = true; });
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-posto-mais]'); if (!b) return;
    const primeiro = $$('.pf-extra > a')[0]; posto.mais = true; postoFiltrar(); primeiro?.focus();
  });
  // Setas para cima e para baixo percorrem a fila.
  document.addEventListener('keydown', (e) => {
    if (!['ArrowDown', 'ArrowUp'].includes(e.key) || !e.target.matches?.('.pf-item > a, [data-posto-busca]')) return;
    const links = $$('.pf-item:not([hidden]) > a'); if (!links.length) return;
    const i = links.indexOf(e.target), j = e.key === 'ArrowDown' ? Math.min(i + 1, links.length - 1) : i <= 0 ? 0 : i - 1;
    e.preventDefault(); links[j].focus();
  });
  S['s03-dashboard'] = () => {
    const rows = aSemFecho(periodo(referencia.y, referencia.m)); const n = countMonth(rows);
    const risks = [];
    rows.forEach((r) => Object.entries(r.cells).forEach(([ob, c]) => { if (c.shown === 'at' || c.shown === 'ad') risks.push({ r, ob, c }); }));
    const honorarios = allowed('s16-honorarios') ? R.fees.filter(filtroCarteira) : [];
    const totalFees = honorarios.reduce((a, f) => a + f.value, 0);
    const debt = honorarios.reduce((a, f) => a + f.debt, 0);
    const received = totalFees - debt;
    const debtors = honorarios.filter((f) => f.debt).length;
    const pedidosAbertos = R.requests.filter(q => filtroCarteira(q) && q.status !== 'Respondido');
    const missing = pedidosAbertos.length, foraPrazo = pedidosAbertos.filter((p) => p.due < R.TODAY && p.status !== POR_VALIDAR).length;
    // À parte dos atrasos: a data já passou, mas o gabinete ainda não confirmou essa regra.
    const porValidar = rows.reduce((a, r) => a + Object.values(r.cells).filter((c) => c.passouPorValidar).length, 0);
    // Impedimentos abertos por tipo (documentos à parte, o resto junto), como nos mockups.
    const impCel = rows.flatMap((r) => Object.values(r.cells)).filter((c) => c.shown === 'ad');
    const impDocs = impCel.filter((c) => (c.imp || []).some((i) => i.tipo === 'documentos')).length;
    const impPorTipo = impCel.length ? [impDocs ? impDocs + ' por documentos' : '', impCel.length - impDocs ? (impCel.length - impDocs) + (impCel.length - impDocs === 1 ? ' outro' : ' outros') : ''].filter(Boolean).join(' · ') : '';
    const me = U(ME());
    const hello = saudacao();

    const applicable = Object.values(n).reduce((a, b) => a + b, 0) - n.na;
    const pct = applicable ? Math.round(((n.su + n.ok) / applicable) * 100) : 0;
    const eurG = (v) => v.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR', useGrouping: 'always' }).replace(/\u00a0/g, ' ');
    const kpi = (cls, icon, label, value, chip, note, href) => `<a class="kpi-card ${cls}${value === 0 ? ' zero' : ''}" href="${href}"><span class="ico">${ic(icon)}</span><span><span class="lbl">${label}</span><span class="val">${value}${chip ? `<small>${chip}</small>` : ''}</span>${note ? `<span class="note">${note}</span>` : ''}</span></a>`;
    // Administrador: risco primeiro (atrasos, bloqueios, revisões). Módulos sem dados reais não entram com zeros.
    const verHonorarios = allowed('s16-honorarios') && disponivel('s16-honorarios');
    const kpis = `<div class="kpi-row">
      ${porValidar ? `<div class="kpi-card danger kpi-duplo${n.at ? '' : ' zero'}"><span class="ico">${ic('i-alert')}</span><span><a class="lbl kpi-base" href="#/s08-mapa-mensal?st=at">Obrigações em atraso</a><span class="val">${n.at}<a class="kpi-alerta kpi-pv" href="#/s08-mapa-mensal?pv=1&cols=" title="Prazos já passados que o gabinete ainda não validou: não contam como atraso">${porValidar} por validar</a></span></span></div>` : kpi('danger', 'i-alert', 'Obrigações em atraso', n.at, '', '', '#/s08-mapa-mensal?st=at')}
      ${kpi('doc', 'st-ad', 'Com impedimento', n.ad, impPorTipo, '', '#/s08-mapa-mensal?st=ad')}
      ${kpi('ok', 'st-ps', 'Prontas para submissão', n.ps, '', '', '#/s08-mapa-mensal?st=ps')}
      ${kpi('ok', 'st-rv', 'Em revisão', n.rv, 'a aprovar', '', '#/s08-mapa-mensal?st=rv')}
      ${disponivel('s18-pedidos-documentos') ? `<div class="kpi-card doc kpi-duplo${missing ? '' : ' zero'}"><span class="ico">${ic('i-file')}</span><span><a class="lbl kpi-base" href="#/s18-pedidos-documentos?f=abertos">Pedidos de documentos</a><span class="val">${missing}${foraPrazo ? `<a class="kpi-alerta" href="#/s18-pedidos-documentos?e=aberto&at=1">${foraPrazo} fora do prazo</a>` : ''}</span></span></div>` : kpi('ok', 'st-ps', 'Prontas para submissão', n.ps, '', '', '#/s08-mapa-mensal?st=ps')}
      ${verHonorarios ? kpi('fee', 'i-euro', 'Honorários em dívida', eurG(debt), '', `${debtors} clientes${fict}`, '#/s16-honorarios?f=vencidos') : ''}</div>`;
    const tile = (cls, icon, v, label, href) => `<a class="stat-tile ${cls}" href="#/s08-mapa-mensal?${href}">${ic(icon)}<span><b>${v}</b><span>${label}</span></span></a>`;
    // Todos os clientes com trabalho em aberto, do mais urgente para o menos: atraso, impedimento, revisão, pronta, execução, pendente
    const ordem = ['at', 'ad', 'rv', 'ps', 'ex', 'pe'];
    const top = rows.map((r) => {
      const open = Object.entries(r.cells).filter(([, c]) => ordem.includes(c.shown));
      if (!open.length) return null;
      const worst = ordem.find((st) => open.some(([, c]) => c.shown === st));
      const mine = open.filter(([, c]) => c.shown === worst);
      const dues = mine.map(([, c]) => c.due).filter(Boolean).sort((x, y) => x - y);
      return { client: r.client, obs: mine.map(([ob]) => OB(ob).short), st: worst, due: dues[0] || null, rank: ordem.indexOf(worst), n: mine.length, owner: mine[0][1].owner, cell: mine.length === 1 ? mine[0][1] : null };
    }).filter(Boolean).sort((x, y) => (x.rank - y.rank) || (y.n - x.n) || ((x.due || 0) - (y.due || 0)));
    const mapRows = top.slice(0, 20).map((e) => `<tr><td><a class="cli" href="#/s06-ficha-cliente?id=${e.client.id}" title="${esc(e.client.name)}"><span>${esc(e.client.name)}</span></a></td><td class="ob">${esc(e.obs.slice(0, 2).join(', '))}${e.obs.length > 2 ? ` +${e.obs.length - 2}` : ''}</td><td>${e.cell ? resumoBadge(e.cell) : badge(e.st)}</td><td class="num">${e.due ? fmtDs(e.due) : ''}</td></tr>`).join('');
    // Três contadores, um por estado real. Com impedimento e Em revisão ficam só nos indicadores de cima.
    const mapa = `<section class="card" aria-labelledby="h-mapa"><div class="card-head"><span class="ico">${ic('i-map')}</span><div><h2 id="h-mapa">Mapa de obrigações</h2><div class="sub">${rows.length} ${rows.length === 1 ? 'cliente' : 'clientes'}</div></div><div class="map-progress"><b>${pct}% entregues</b><div class="bar" role="img" aria-label="${pct}% das obrigações aplicáveis submetidas ou concluídas"><span style="width:${pct}%"></span></div></div><a class="more" href="#/s08-mapa-mensal" aria-label="Ver tudo: mapa de obrigações">Ver tudo →</a></div>
      <div class="stat-tiles">${tile('', 'st-pe', n.pe, 'Por iniciar', 'st=pe&cols=')}${tile('t-ex', 'st-ex', n.ex, 'Em curso', 'st=ex&cols=')}${tile(n.ok > 0 ? 't-su' : 't-su-zero', 'st-ok', n.ok, 'Concluídas', 'st=ok&cols=')}</div>
      ${mapRows ? `<div class="table-scroll rd-map-preview"><table class="mini-table"><caption class="mini-cap">Clientes com trabalho em aberto, do mais urgente para o menos (${top.length})</caption><thead><tr><th scope="col">Cliente</th><th scope="col">Obrigação</th><th scope="col">Estado</th><th scope="col" class="num">Prazo</th></tr></thead><tbody>${mapRows}</tbody></table></div>` : vazio('i-check', 'Sem obrigações em aberto', `O período de ${MONTHS[referencia.m].toLowerCase()} não tem obrigações por tratar.`)}</section>`;

    const day = 86400000;
    const open = tarefasVisiveis().filter(t => filtroCarteira(t) && t.col !== 'Concluída' && true).sort((a, b) => a.due - b.due);
    const prio = (t) => { if (app.real) return prioReal(t); const d = (t.due - R.TODAY) / day; return d <= 2 ? ['alta', 'Alta'] : d <= 6 ? ['media', 'Média'] : ['baixa', 'Baixa']; };
    const mine = open.filter((t) => t.owner === ME());
    const tkView = mine.length ? 'mine' : 'team';
    const TK_MAX = 6;
    const tkList = (k, list) => `<ul class="od-lista rd-lista-curta" data-tk-list="${k}" ${tkView === k ? '' : 'hidden'}>${list.length ? list.slice(0, TK_MAX).map((t) => linhaTarefa(t, url('s13-detalhe-tarefa', { id: t.id }), prio(t))).join('') + (list.length > TK_MAX ? `<li class="rd-mais"><a href="#/s11-tarefas-lista" data-restantes="${list.length - TK_MAX}">Mais ${list.length - TK_MAX} em Tarefas →</a></li>` : '') : `<li class="li-vazia">${k === 'mine' ? vazio('i-tasks', 'Sem tarefas em seu nome', 'As tarefas que lhe forem atribuídas aparecem aqui.') : vazio('i-tasks', 'Sem tarefas em aberto', 'A equipa não tem tarefas por concluir.')}</li>`}</ul>`;
    const tasks = `<section class="card" aria-labelledby="h-tar"><div class="card-head rd-task-head"><div class="rd-task-title"><span class="ico">${ic('i-tasks')}</span><h2 id="h-tar">Tarefas</h2></div><div class="seg" role="group" aria-label="Âmbito das tarefas"><button type="button" data-tk="mine" aria-pressed="${tkView === 'mine'}">Minhas <span class="n">${mine.length}</span></button><button type="button" data-tk="team" aria-pressed="${tkView === 'team'}">Equipa <span class="n">${open.length}</span></button></div><a class="more" href="#/s11-tarefas-lista" aria-label="Ver tudo: tarefas">Ver tudo →</a></div>
      ${tkList('mine', mine)}${tkList('team', open)}</section>`;

    const quickA = atalhosPermitidos();

    const agMap = new Map();
    refPeriodos().forEach(([yy, mm]) => aSemFecho(periodo(yy, mm)).forEach((r) => { if (!filtroCarteira({ client: r.client.id })) return; Object.entries(r.cells).forEach(([oid, c]) => {
      if (!c.due || c.due.getFullYear() !== R.TODAY.getFullYear() || c.due.getMonth() !== R.TODAY.getMonth() || c.due < R.TODAY) return;
      const k = c.due.getDate() + oid + mm; const e = agMap.get(k) || { d: c.due, oid, yy, mm, n: 0 }; e.n++; agMap.set(k, e);
    }); }));
    const upcoming = [...agMap.values()].sort((x, y) => x.d - y.d);
    const AG_MAX = 5;
    const agenda = `<section class="card" aria-labelledby="h-ag"><div class="card-head"><span class="ico">${ic('i-cal')}</span><div><h2 id="h-ag">Agenda fiscal</h2></div><a class="more" href="#/s10-calendario-fiscal" aria-label="Ver tudo: agenda fiscal">Ver tudo →</a></div>
      ${upcoming.length ? `<ol class="od-lista od-prazos rd-lista-curta">${upcoming.slice(0, AG_MAX).map((e) => `<li><span class="when">${dataCurta(e.d)}</span><a class="od-t" href="${esc(url('s08-mapa-mensal', { y: e.yy, m: e.mm, obligation: e.oid, due: diaIso(e.d) }))}" title="${esc(OB(e.oid).name)}, período de ${MONTHS[e.mm].toLowerCase()}">${esc(OB(e.oid).short)}<small>${e.n} ${e.n === 1 ? 'cliente' : 'clientes'}</small></a></li>`).join('')}${upcoming.length > AG_MAX ? `<li class="rd-mais"><a href="#/s10-calendario-fiscal" data-restantes="${upcoming.length - AG_MAX}">Mais ${upcoming.length - AG_MAX} na agenda →</a></li>` : ''}</ol>` : vazio('i-cal', 'Sem prazos por cumprir', `Nenhum prazo até ao fim de ${MONTHS[R.TODAY.getMonth()].toLowerCase()}.`)}</section>`;

    // Série: novembro vem dos honorários; Jun a Out são ilustrativos (identificados no gráfico)
    const months = ['Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov']; const f = [0.78, 0.86, 0.82, 0.93, 0.97, 1]; const r = [0.7, 0.8, 0.78, 0.9, 0.94, totalFees ? received / totalFees : 0];
    const maxV = Math.max(10000, Math.ceil(totalFees / 10000) * 10000); const W = 440; const H = 190; const x0 = 8; const y0 = 14; const ph = H - y0 - 24; const bw = 15; const step = (W - x0 - 6) / 6;
    const bars = `<line x1="${x0}" x2="${W}" y1="${y0 + ph}" y2="${y0 + ph}" class="axis"/>` + months.map((m, i) => { const cx = x0 + step * i + step / 2; const h1 = (totalFees * f[i] / maxV) * ph; const h2 = (totalFees * f[i] * r[i] / maxV) * ph; return `<rect class="bar-f" x="${cx - bw - 1}" y="${y0 + ph - h1}" width="${bw}" height="${h1}" rx="2" opacity="${i < 5 ? 0.8 : 1}"/><rect class="bar-r" x="${cx + 1}" y="${y0 + ph - h2}" width="${bw}" height="${h2}" rx="2" opacity="${i < 5 ? 0.8 : 1}"/><text x="${cx}" y="${H - 6}" text-anchor="middle">${m}</text>`; }).join('');
    const finTile = (cls, icon, label, v) => `<div class="fin-tile ${cls}"><span class="ico">${ic(icon)}</span><div><div class="l">${label}</div><div class="v">${eurG(v)}</div></div></div>`;
    const fin = `<section class="card fin-card" aria-labelledby="h-fin"><div class="card-head"><span class="ico">${ic('i-euro')}</span><div><h2 id="h-fin">Visão financeira do gabinete</h2><div class="sub" title="Dados fictícios">Últimos 6 meses</div></div></div>
      <div class="fin-wrap"><div class="chart-col"><div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Honorários faturados e recebidos, de junho a novembro. Junho a outubro são valores ilustrativos.">${bars}</svg></div><div class="legend"><span><i class="lg-f"></i>Faturado</span><span><i class="lg-r"></i>Recebido</span><span class="muted">Jun a Out: ilustrativo</span></div></div>
      <div class="fin-tiles">${finTile('', 'i-file', 'Honorários faturados', totalFees)}${finTile('', 'i-card', 'Recebimentos', received)}${finTile('open', 'i-clock', 'Pendente', debt)}</div></div></section>`;

    const whenTxt = (d) => { const dd = Math.round((new Date(R.TODAY.getFullYear(), R.TODAY.getMonth(), R.TODAY.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000); const hm = d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }); return (dd === 0 ? 'Hoje' : dd === 1 ? 'Ontem' : d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' })) + ', ' + hm; };
    const recentAcc = R.audit.filter((a) => a.action === 'Pediu revelação de acesso' && filtroCarteira({ client: a.client })).sort((x, y) => y.at - x.at).slice(0, 4).map((a) => { const ac = R.accesses.find((x) => x.client === a.client && x.platform !== 'Banco (consulta)'); return ac ? { a, plat: ac.platform } : null; }).filter(Boolean);
    const acessosCard = allowed('s07-cofre-acessos') ? `<section class="card acc-card" aria-labelledby="h-acc"><div class="card-head"><span class="ico">${ic('i-key')}</span><div><h2 id="h-acc">Consulta de acessos</h2><div class="sub">Últimos acessos de clientes à plataforma</div></div><a class="more" href="#/s07-cofre-acessos">Ver todos →</a></div>
      <ul class="acc-recent" aria-label="Últimos acessos">${recentAcc.map(({ a, plat }) => `<li><span class="ic">${ic('i-user')}</span><a href="#/s06-ficha-cliente?id=${a.client}">${esc(C(a.client).name)}</a><span class="pill">${esc(plat)}</span><span class="when">${whenTxt(a.at)}</span></li>`).join('') || '<li class="muted">Sem consultas recentes.</li>'}</ul></section>` : '';
    // Responsáveis com obrigações em risco no período: onde o Administrador precisa de intervir.
    const porResp = new Map();
    rows.forEach((r) => Object.values(r.cells).forEach((c) => {
      const imp = c.st !== 'na' && (c.trava || (c.imp || []).length > 0 || ['ad', 'bl'].includes(c.shown));
      const outro = ['at', 'rv', 'ps'].includes(c.shown);
      if (!imp && !outro) return;
      const k = c.owner || ''; const e = porResp.get(k) || { at: 0, ad: 0, bl: 0, rv: 0, ps: 0 }; if (outro) e[c.shown]++; if (imp) e.bl++; porResp.set(k, e);
    }));
    const numResp = (u, st, v) => v ? `<a href="${esc(url('s08-mapa-mensal', { st, owner: u, cols: '' }))}">${v}</a>` : '<span class="muted">0</span>';
    const RESP_MAX = 5;
    const respCard = `<section class="card" aria-labelledby="h-resp"><div class="card-head"><span class="ico">${ic('i-users')}</span><div><h2 id="h-resp">Por responsável</h2></div></div>
      ${porResp.size ? `<div class="rd-resp-wrap"><table class="mini-table"><thead><tr><th scope="col">Responsável</th><th scope="col" class="num">Em atraso</th><th scope="col" class="num">Com impedimento</th><th scope="col" class="num">Em revisão</th><th scope="col" class="num">Prontas</th></tr></thead><tbody>${[...porResp].sort((a, b) => (b[1].at + b[1].bl) - (a[1].at + a[1].bl) || b[1].rv - a[1].rv).slice(0, RESP_MAX).map(([u, e]) => `<tr><td>${u ? avatar(u, true) : '<span class="muted">Sem responsável</span>'}</td><td class="num">${numResp(u, 'at', e.at)}</td><td class="num">${numResp(u, 'bl', e.bl)}</td><td class="num">${numResp(u, 'rv', e.rv)}</td><td class="num">${numResp(u, 'ps', e.ps)}</td></tr>`).join('')}</tbody></table>${porResp.size > RESP_MAX ? `<p class="rd-mais"><a href="${esc(url('s08-mapa-mensal', { cols: '' }))}">Ver os ${porResp.size} responsáveis no mapa mensal →</a></p>` : ''}</div>` : '<p class="muted">Sem atrasos, bloqueios nem revisões neste período.</p>'}</section>`;
    const audCard = audFeedCard();
    const quickBar = `<nav class="quick-bar" aria-label="Ações rápidas">${quickA.map((a) => `<a class="btn btn-sm" href="${a[0]}">${ic(a[1], 'i-sm')}${a[2]}</a>`).join('')}</nav>`;
    return `<div class="dash">
      <div class="dash-head"><div class="dh-left"><div><h1 tabindex="-1" id="ptitle">${hello}, <strong>${esc(me.name.split(' ')[0])}</strong> <span aria-hidden="true">👋</span></h1><p class="sub">${MONTHS[referencia.m]} de ${referencia.y}</p></div>${link('#/meu-trabalho', 'O meu trabalho', 'btn-sm', 'i-tasks')}</div>
        ${quickBar}</div>
      ${estadoDados() !== 'ok' ? `<div class="panel">${caixaEstado(estadoDados())}</div></div>` : `${avisoGeracao()}${kpis}
      <div class="painel-grelha tres dash-colunas"><div class="dash-col dc-1">${mapa}${app.real ? aExpirarCard() : acessosCard}${verHonorarios ? fin : ''}</div><div class="dash-col dc-2">${agenda}${tasks}${app.real ? respCard : ''}${audCard}</div></div></div>`}`;
  };
  function loadData() { return R.users.filter((u) => ['TC', 'CC'].includes(u.role)).map((u, i) => ({ id: u.id, h: [41, 29, 36, 44, 31][i], cap: u.cap })); }
  function hbar(label, v, cap) {
    const max = 50; const over = v > cap;
    return `<div class="hbar"><span>${esc(label)}</span><span class="track" role="img" aria-label="${v} de ${cap} horas${over ? ', acima da capacidade' : ''}"><span class="fill ${over ? 'over' : ''}" style="width:${(v / max) * 100}%;display:block"></span><span class="cap" style="left:${(cap / max) * 100}%"></span></span><span class="num">${v} h ${over ? ic('i-alert', 'i-sm') : ''}</span></div>`;
  }

  /* ---------- Clientes (S05) ---------- */
  const estadosCliente = ['Ativo', 'Em onboarding', 'Suspenso'];
  const tiposCliente = ['Coletiva', 'Singular', 'Sem fins lucrativos'];
  const opcoesIva = [['mensal', 'Normal mensal'], ['trimestral', 'Normal trimestral'], ['isento53', 'Isento art. 53.º']];
  // Em modo real o servidor indica o lugar possível de cada pessoa (permissoes.lugarResponsavel).
  const podeSer = (u, role) => u.resp === 'ambos' || u.resp === role.toLowerCase();
  // Responsável de tarefa: pode trabalhar tarefas e vê o cliente (mesma regra que worker/tarefas.mjs).
  const responsavelTarefa = (u, c) => !!c && (app.real ? u.tarefas && (u.ambito === 'todos' || c.cc === u.id || c.tc === u.id) : ['SG', 'AF'].includes(u.role) || c.cc === u.id || c.tc === u.id);
  const opcoesEquipa = role => R.users.filter(u => app.real ? podeSer(u, role) : u.role === role).map(u => [u.id, u.name]);
  const opcoes = (items, valor) => items.map(item => {
    const [id, label] = Array.isArray(item) ? item : [item, item];
    return '<option value="' + esc(id) + '"' + (id === valor ? ' selected' : '') + '>' + esc(label) + '</option>';
  }).join('');
  // Responsável com a conta desativada: continua escolhido e identificado, para não travar a edição de outros campos.
  const comAtual = (lista, id) => !app.real || !id || lista.some(([x]) => x === id) ? lista : [[id, R.users.some((u) => u.id === id) ? U(id).name + ' (cargo atual não permite)' : 'Conta desativada, escolha quem a substitui'], ...lista];
  const podeEditarCliente = c => fluxo.pronto && ALL.includes(app.role) && (!c || podeVer(c)) && (!app.real || podeP(c ? 'clientes.editar' : 'clientes.criar'));
  const filtrosClientes = ['q', 'status', 'owner', 'tc', 'regime', 'type', 'servico', 'vista'];
  // «Inativo» é o estado interno «Suspenso»: o cliente nunca é eliminado, fica arquivado para consulta.
  const rotuloEstado = (s) => s === 'Suspenso' ? 'Inativo' : s;
  const estaInativo = (c) => c.status === 'Suspenso';
  const destinoCarteira = () => url('s04-clientes', Object.fromEntries(filtrosClientes.map(k => [k, app.clients[k] || ''])));
  const carteiraVisivel = () => fluxo.clientes || R.clients.filter(podeVer);

  function formularioCliente(q) {
    if (q.modelo === '1') return clienteModelo();
    const c = q.id ? carteiraVisivel().find(cliente => cliente.id === q.id) : null;
    const x = c?.extra || {};
    // Conversão de lead: mesmo formulário, valores iniciais vindos do lead.
    const lead = !c && q.lead ? R.leads.find(l => l.id === q.lead && !l.cliente && podeLeads(l)) : null;
    if (q.lead && !lead) return page('Lead indisponível', 'O lead não existe ou já foi convertido.', link('#/s21-leads', 'Voltar aos leads', '', 'i-left'), '');
    const v = c || (lead ? { name: lead.empresa || nomeLead(lead), email: lead.email, phone: lead.telefone ? lead.ddi + ' ' + lead.telefone : '', tags: lead.servico ? [lead.servico] : [] } : null);
    if (q.id && !c) return page('Registo indisponível', 'O cliente não existe ou não está na sua carteira.', link(destinoCarteira(), 'Voltar à carteira'), '');
    if (!podeEditarCliente(c)) return page('Sem permissão', 'O seu cargo' + (app.real && app.cargo ? ' (' + nomeCargo() + ')' : '') + ' não permite ' + (c ? 'editar' : 'criar') + ' clientes.', link(destinoCarteira(), 'Voltar à carteira'), '');
    const input = (key, label, max, value, attrs = '') =>
      '<label class="field">' + label + '<input class="input" name="' + key + '" maxlength="' + max + '" value="' +
      esc(value || '') + '" ' + attrs + '></label>';
    const select = (key, label, values, value) =>
      '<label class="field">' + label + ' <select class="select" name="' + key + '" required><option value="">Selecione</option>' +
      opcoes(values, value) + '</select></label>';
    const maisPreenchidos = c ? ['cae', 'irc', 'since'].filter((k) => c[k] && !(k === 'since' && String(c[k]) === String(new Date().getFullYear()))).length + ['morada', 'site', 'rep_nome', 'rep_nif', 'rep_funcao', 'rep_contacto', 'capital', 'forma', 'conservatoria', 'registo', 'constituicao'].filter((k) => x[k]).length + (c.tags?.length ? 1 : 0) + (c.workers ? 1 : 0) + (c.fee ? 1 : 0) : 0;
    return page(c ? 'Editar cliente' : lead ? 'Converter lead em cliente' : 'Novo cliente', lead ? 'Dados do lead já preenchidos. Complete o NIF, o enquadramento e os responsáveis.' : (app.real ? 'Preencha os campos obrigatórios.' : 'Preencha os campos obrigatórios com dados fictícios.'),
      lead ? link(url('s21-leads', { id: lead.id }), 'Voltar ao lead', '', 'i-left') : link(destinoCarteira(), 'Voltar à carteira', '', 'i-left'),
      '<form data-carteira-form data-id="' + (c?.id || '') + '" data-ver="' + (c?.ver || 0) + '"' + (lead ? ' data-lead="' + esc(lead.id) + '" data-lead-ver="' + lead.versao + '"' : '') + '>' +
      // UX-002 (v11): o essencial (campos obrigatórios) fica à vista e Guardar cabe no ecrã de 1280×720; o resto está em «Mais dados».
      '<div class="cf-essencial"><div class="cf-grupo cf-g1">' + panel('Identificação e contactos', '<div class="grid g-2">' +
        input('name', 'Nome do cliente (obrigatório)', 130, v?.name, 'required') +
        input('nif', (app.real ? 'NIF (obrigatório)' : 'NIF fictício (obrigatório)'), 20, c?.nif, 'required inputmode="numeric"') +
        select('type', 'Tipo de pessoa (obrigatório)', tiposCliente, c?.type) +
        select('status', 'Estado (obrigatório)', estadosCliente.map((e) => [e, rotuloEstado(e)]), c?.status || 'Em onboarding') +
        input('email', (app.real ? 'Emails (separe vários com ;)' : 'Email fictício'), 400, v?.email, 'type="text" inputmode="email" autocomplete="off"') +
        input('phone', (app.real ? 'Telefone' : 'Telefone fictício'), 40, v?.phone, 'type="tel"') + '</div>') + '</div>' +
      '<div class="cf-grupo cf-g2">' + panel('Enquadramento e responsáveis', '<div class="grid g-2">' +
        select('regime', 'Regime de IVA (obrigatório)', opcoesIva, c?.regime) +
        select('cc', 'Contabilista responsável (obrigatório)', comAtual(opcoesEquipa('CC'), c?.cc), c?.cc || '') +
        select('tc', 'Técnico responsável (obrigatório)', comAtual(opcoesEquipa('TC'), c?.tc), c?.tc) +
        select('contab', 'Contabilidade (obrigatório)', ['Organizada', 'Simplificado'], c?.contab === 'Simplificado' ? 'Simplificado' : (c ? (c.contab === 'Organizada' ? 'Organizada' : '') : 'Organizada')) +
        // Sem valor sugerido: a escolha decide que prazos o gabinete controla.
        '<div class="cf-mes">' + (app.real ? '<label class="field">Primeiro mês a tratar (obrigatório)<input class="input" name="firstMonth" type="month" min="2000-01" max="' + (new Date().getFullYear() + 1) + '-12" value="' + esc(c?.firstMonth || '') + '" required aria-describedby="fm-ajuda" placeholder="AAAA-MM"><span class="sub" id="fm-ajuda">' + (c ? 'Antecipar cria as obrigações em falta. Adiar não apaga as que já existem.' : 'Mês de referência. Não são criadas obrigações anteriores: se começar em novembro, o IVA de outubro fica de fora.') + '</span></label>' : '') + '</div></div>') + '</div></div>' +
      '<details class="cf-mais"><summary><span class="cf-mais-t">Mais dados <span class="muted">(opcionais)</span></span><span class="muted cf-mais-d">CAE, serviços, trabalhadores, IRC, obrigações adicionais, morada, representante e empresa' + (maisPreenchidos ? ' · ' + maisPreenchidos + ' preenchidos' : '') + '</span></summary>' +
      '<div class="cf-colunas cf-mais-grelha"><div class="cf-grupo">' + panel('Enquadramento adicional', '<div class="grid g-2">' +
        input('cae', 'CAE', 5, c?.cae, 'inputmode="numeric"') +
        input('tags', 'Serviços ou etiquetas (separe com |)', 200, v?.tags.join(' | ')) +
        input('workers', 'Número de trabalhadores', 4, c?.workers ?? 0, 'type="number" min="0" max="9999" inputmode="numeric"') +
        (app.real && podeP('clientes.avenca') ? input('fee', 'Avença mensal (€)', 8, c?.fee ?? 0, 'type="number" min="0" max="100000" step="0.01" inputmode="decimal"') : '') +
        input('irc', 'Regime de IRC', 60, x.irc) +
        input('since', 'Cliente desde (ano)', 4, c?.since ?? new Date().getFullYear(), 'type="number" min="1900" max="' + new Date().getFullYear() + '" inputmode="numeric"') +
        '<fieldset class="field cf-adic" style="border:0;padding:0;margin:0"><legend class="label">Obrigações adicionais</legend>' +
        [['intracom', 'Operações intracomunitárias'], ['selo', 'Imposto do selo'], ['naoRes', 'Pagamentos a não residentes']].map(([k, t]) =>
          '<label class="check"><input type="checkbox" name="' + k + '"' + (c?.[k] ? ' checked' : '') + '> ' + t + '</label>').join('') + '</fieldset></div>') + '</div>' +
      '<div class="cf-grupo">' + panel('Morada e sítio web', '<div class="grid g-2">' +
        input('morada', 'Morada', 300, x.morada) + input('site', 'Sítio web', 200, x.site, 'type="text" inputmode="url" placeholder="www.exemplo.pt"') + '</div>') + '</div>' +
      '<div class="cf-grupo">' + panel('Representante legal', '<div class="grid g-2">' +
        input('rep_nome', 'Nome', 130, x.rep_nome) + input('rep_nif', 'NIF', 20, x.rep_nif, 'inputmode="numeric"') +
        input('rep_funcao', 'Função', 60, x.rep_funcao, 'placeholder="Gerente"') + input('rep_contacto', 'Contacto', 160, x.rep_contacto) + '</div>') + '</div>' +
      '<div class="cf-grupo">' + panel('Detalhes da empresa', '<div class="grid g-2">' +
        input('capital', 'Capital social', 30, x.capital, 'placeholder="5 000 €"') + input('forma', 'Forma jurídica', 60, x.forma, 'placeholder="Sociedade por quotas"') +
        input('conservatoria', 'Conservatória', 120, x.conservatoria) + input('registo', 'N.º de registo', 40, x.registo) +
        input('constituicao', 'Data de constituição', 10, x.constituicao, 'type="date"') + '</div>') + '</div></div></details>' +
      '<p class="mt-2" role="alert" data-carteira-feedback></p><div class="form-pe"><button class="btn btn-primary" type="submit">Guardar cliente</button></div></form>');
  }
  function previaCarteira() {
    if (!podeEditarCliente()) return;
    const cab = 'nome;nif;tipo;estado;regime;cc;tecnico;cae;email;telefone;servicos' + (app.real ? ';primeiro_mes' : '');
    const ccEx = app.real ? (R.users.find((u) => podeSer(u, 'CC')) ? (R.users.find((u) => podeSer(u, 'CC')).email || R.users.find((u) => podeSer(u, 'CC')).name) : 'cc@gabinete.pt') : 'u2', tcEx = app.real ? (R.users.find((u) => podeSer(u, 'TC')) ? (R.users.find((u) => podeSer(u, 'TC')).email || R.users.find((u) => podeSer(u, 'TC')).name) : 'tc@gabinete.pt') : 'u4';
    const amostra = cab + '\r\n' + (app.real ? 'Exemplo Alfa, Lda;501442600' : 'Cliente fictício Alfa;999900101') + ';Coletiva;Ativo;mensal;' + ccEx + ';' + tcEx + ';74100;;;Contabilidade' + (app.real ? ';' + diaIso(R.TODAY).slice(0, 7) : '');
    openLayer('drawer', 'Prévia da importação', '<p>Exporte a folha no Excel como CSV UTF-8. Use o modelo' + (app.real ? '. Contabilista e técnico indicam-se pelo email (ou pelo nome, se for único); o primeiro mês a tratar, como 2026-11 ou 11/2026.' : ' e apenas dados fictícios.') + ' A prévia valida os registos sem os gravar.</p>' +
      '<p class="mt-2"><a download="modelo-clientes.csv" href="data:text/csv;charset=utf-8,' + encodeURIComponent('\uFEFF' + amostra) + '">Descarregar modelo CSV</a></p>' +
      '<form data-carteira-preview><label class="field">Ficheiro CSV<input class="input" type="file" name="ficheiro" accept=".csv,text/csv" required></label>' +
      '<button class="btn btn-primary" type="submit">Validar ficheiro</button><div class="mt-4" aria-live="polite" data-previa-resultado></div></form>');
  }
  const mesTxt = (v) => { const [a, m] = String(v || '').split('-'); return m ? MONTHS[m - 1] + ' de ' + a : ''; };
  const regimeCurto = { mensal: 'Mensal', trimestral: 'Trimestral', isento53: 'Isento' };
  const iniciais = (n) => n.replace(/[,.]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  S['s04-clientes'] = (params) => {
    if (Object.keys(params).length) {
      for (const k of filtrosClientes) app.clients[k] = params[k] || '';
    }
    const f = app.clients;
    const filtro = (k, label, all, items) => '<label class="field">' + label + '<select class="select" data-cl="' + k + '"><option value="">' +
      all + '</option>' + opcoes(items, f[k]) + '</select></label>';
    const servicos = [...new Set(carteiraVisivel().flatMap(c => c.tags))].sort((a,b) => a.localeCompare(b, 'pt-PT'));
    const ativos = filtrosClientes.some(k => !['q', 'vista'].includes(k) && f[k]);
    const nIn = carteiraVisivel().filter(estaInativo).length, nAt = carteiraVisivel().length - nIn, vi = f.vista === 'inativos';
    return `<div class="cl-page">
      <div class="cl-head"><div><h1 tabindex="-1" id="ptitle">Carteira de clientes</h1><p class="sub" ${app.real ? '' : 'title="Dados fictícios"'}>${plural(carteiraVisivel().length, 'cliente registado', 'clientes registados')}</p></div>${podeEditarCliente() ? `<div class="cl-head-act">${link('#/s05-novo-cliente', 'Adicionar cliente', 'btn-primary', 'i-plus')}</div>` : ''}</div>
      <section class="sup"><div class="cl-toolbar"><label class="cl-search">${ic('i-search')}<span class="sr-only">Pesquisar clientes</span><input class="input" type="search" data-cl="q" placeholder="Pesquisar nome ou NIF..." value="${esc(f.q)}" autocomplete="off"></label>
        <div class="seg" role="group" aria-label="Clientes ativos ou inativos"><button type="button" class="seg-b" data-action="cl-vista" data-v="" aria-pressed="${!vi}">Ativos <span class="seg-n">${nAt}</span></button><button type="button" class="seg-b" data-action="cl-vista" data-v="inativos" aria-pressed="${vi}">Inativos <span class="seg-n">${nIn}</span></button></div>
        <button type="button" class="btn cl-btn" data-action="cl-filtros" aria-expanded="${ativos}" aria-controls="cl-filtros">${ic('i-funnel')}Filtros</button>
        <button type="button" class="btn cl-btn cl-export" data-b="cl-exportar" title="Descarrega um CSV com os clientes da lista e os filtros atuais">${ic('i-download')}Exportar</button></div>
      <div class="cl-filtros" id="cl-filtros" aria-label="Filtros da carteira" ${ativos ? '' : 'hidden'}>
        <div class="cl-filtros-grid">${filtro('status', 'Estado do cliente', 'Todos os estados', estadosCliente.filter((e) => e !== 'Suspenso')) +
          filtro('owner', 'Contabilista responsável', 'Todos os contabilistas', opcoesEquipa('CC')) +
          filtro('tc', 'Técnico responsável', 'Todos os técnicos', opcoesEquipa('TC')) +
          filtro('regime', 'Regime de IVA', 'Todos os regimes', opcoesIva) +
          filtro('type', 'Tipo de pessoa', 'Todos os tipos', tiposCliente) +
          filtro('servico', 'Serviço ou etiqueta', 'Todos os serviços', servicos)}</div>
        <div class="cl-filtros-foot"><span class="muted" id="cl-count" aria-live="polite"></span><span class="spacer"></span>${podeEditarCliente() ? btn('Prévia da importação', { icon: 'i-upload', action: 'import', cls: 'btn-sm' }) : ''}${btn('Limpar filtros', { action: 'limpar-carteira', cls: 'btn-sm' })}</div></div>
      <div id="cl-table"></div></section></div>`;
  };
  // Lista com os filtros e a ordem atuais (tabela e exportação usam a mesma).
  function clientesFiltrados() {
    const f = app.clients; const q = busca(f.q).replace(/\s/g, '');
    const key = f.sort || 'name'; const dir = f.dir || 1;
    const val = { name: (c) => c.name, regime: (c) => regimeCurto[c.regime] || '', owner: (c) => U(c.cc).name, status: (c) => c.status };
    return carteiraVisivel().filter(c => (!q || busca(c.name).replace(/\s/g, '').includes(q) || soDigitos(c.nif).includes(q)) && (f.vista === 'inativos' ? estaInativo(c) : !estaInativo(c)) && (!f.status || c.status === f.status) && (!f.owner || c.cc === f.owner) && (!f.tc || c.tc === f.tc) && (!f.regime || c.regime === f.regime) && (!f.type || c.type === f.type) && (!f.servico || c.tags.includes(f.servico)))
      .sort((a, b) => dir * String(val[key](a)).localeCompare(String(val[key](b)), 'pt-PT') || a.name.localeCompare(b.name, 'pt-PT'));
  }
  function clientsTable() {
    if (!$('#cl-table')) return;
    const f = app.clients;
    history.replaceState(null, '', destinoCarteira());
    const key = f.sort || 'name'; const dir = f.dir || 1;
    const list = clientesFiltrados();
    const per = ECRA_FIXO.matches ? Math.max(1, list.length) : 15; const p = Math.min(f.page, Math.max(1, Math.ceil(list.length / per)));
    const rows = list.slice((p - 1) * per, p * per);
    $('#cl-count').textContent = plural(list.length, 'resultado', 'resultados');
    const th = (k, label) => `<th scope="col" aria-sort="${key === k ? (dir === 1 ? 'ascending' : 'descending') : 'none'}"><button type="button" class="cl-sort" data-action="cl-sort" data-k="${k}">${label}${ic('i-sort')}</button></th>`;
    const pill = (c) => `<span class="cl-estado ${c.status === 'Ativo' ? 'ok' : c.status === 'Suspenso' ? 'off' : 'info'}"><i aria-hidden="true"></i>${esc(rotuloEstado(c.status))}</span>`;
    // Situação do mês de referência: atrasos primeiro, depois impedimentos (como nos mockups do RD-UX-10).
    const mesRef = new Map(periodo(referencia.y, referencia.m).map((r) => [r.client.id, Object.values(r.cells)]));
    const situacao = (c) => { const cs = mesRef.get(c.id) || []; const at = cs.filter((x) => x.shown === 'at').length, ad = cs.filter((x) => x.shown === 'ad').length;
      return !cs.some((x) => x.st !== 'na') ? '<span class="muted">Sem obrigações</span>' : at ? `<span class="badge st-at">${ic(ST('at').icon)}${at} em atraso</span>` : ad ? `<span class="badge st-ad">${ic(ST('ad').icon)}${ad} com impedimento</span>` : cs.some((x) => !['na', 'ok', 'su'].includes(x.st)) ? tone(cs.filter((x) => !['na', 'ok', 'su'].includes(x.st)).length + ' por concluir', 'info', 'i-clock') : tone('Em dia', 'success', 'i-check'); }; // F-G: «Em dia» só quando tudo está concluído
    const menu = (c) => `<details class="cl-menu"><summary aria-label="Ações para ${esc(c.name)}">${ic('i-dots')}</summary><ul>
      <li><a href="#/s06-ficha-cliente?id=${c.id}">Abrir ficha</a></li>
      ${podeEditarCliente(c) ? `<li><a href="${esc(url('s05-novo-cliente', { id: c.id }))}">Editar cliente</a></li>` : ''}
      ${podeNovaTarefa() ? `<li><button type="button" data-action="new-task" data-id="${c.id}">Nova tarefa</button></li>` : ''}${podeOrganizar() && (!app.real || podeP('pedidos.criar')) ? `<li><a href="#/s18-pedidos-documentos?new=${c.id}">Pedir documentos</a></li>` : ''}</ul></details>`;
    const body = rows.length ? rows.map((c) => `<tr>
      <td class="cl-nome"><a class="cl-av" href="#/s06-ficha-cliente?id=${c.id}" tabindex="-1" aria-hidden="true">${esc(iniciais(c.name))}</a><span><a class="cl-n" href="#/s06-ficha-cliente?id=${c.id}">${esc(c.name)}</a><span class="cl-nif">${esc(c.nif)}</span></span></td>
      <td>${regimeCurto[c.regime] ? esc(regimeCurto[c.regime]) : '<span class="muted">Por indicar</span>'}</td><td title="Técnico: ${esc(U(c.tc).name)}">${esc(U(c.cc).name)}</td><td>${situacao(c)}</td><td>${pill(c)}</td><td class="cl-act">${menu(c)}</td></tr>`).join('')
      : `<tr class="linha-vazia"><td colspan="6">${carteiraVisivel().length ? stateBox('empty', { compact: true, actions: btn('Limpar filtros', { action: 'limpar-carteira' }) }) : vazio('i-building', 'Ainda não há clientes', podeEditarCliente() ? 'Registe o primeiro cliente para criar obrigações, tarefas e pedidos.' : semClientesTexto(), podeEditarCliente() ? link('#/s05-novo-cliente', 'Adicionar cliente', 'btn-primary', 'i-plus') : '')}</td></tr>`;
    $('#cl-table').innerHTML = `<div class="cl-card" role="region" aria-label="Lista de clientes" tabindex="0"><table class="cl-table"><thead><tr>${th('name', 'Cliente')}${th('regime', 'Regime IVA')}${th('owner', 'Responsável')}<th scope="col">Situação do mês</th>${th('status', 'Estado')}<th scope="col"><span class="sr-only">Ações</span></th></tr></thead><tbody>${body}</tbody></table>${ECRA_FIXO.matches ? '' : pager(list.length, p, per)}</div>`;
  }

  /* ---------- Novo cliente / onboarding (S06) ---------- */
  let wizStep = 1;
  S['s05-novo-cliente'] = formularioCliente;
  function clienteModelo() {
    const steps = ['Dados gerais', 'Enquadramento fiscal', 'Serviços e avença', 'Equipa', 'Acessos e consentimentos', 'Revisão'];
    const stepper = `<ol class="stepper" aria-label="Passos do onboarding">${steps.map((s, i) => `<li class="${i + 1 < wizStep ? 'done' : i + 1 === wizStep ? 'cur' : ''}" ${i + 1 === wizStep ? 'aria-current="step"' : ''}>${s}</li>`).join('')}</ol>`;
    const bodies = {
      1: `<div class="grid g-2"><div class="field"><label for="w-nome">Denominação</label><input class="input" id="w-nome" value="Estúdio Corvalinho, Lda"><span class="hint">Vem da lead L3 convertida (fictícia).</span></div><div class="field"><label for="w-nif">NIF</label><input class="input" id="w-nif" value="999 777 001"><span class="hint">Validação de dígito de controlo ativa no produto; este NIF é fictício.</span></div><div class="field"><label for="w-tipo">Tipo de entidade</label><select class="select" id="w-tipo"><option>Sociedade por quotas</option><option>Sociedade anónima</option><option>Empresário em nome individual</option><option>Trabalhador independente (cat. B)</option><option>Entidade sem fins lucrativos</option></select></div><div class="field"><label for="w-cae">CAE principal</label><input class="input" id="w-cae" value="74100"></div></div>`,
      2: `<div class="grid g-2"><div><div class="field"><label for="w-reg">Regime de IVA</label><select class="select" id="w-reg" data-action="wiz-preview"><option value="mensal">Normal mensal</option><option value="trimestral" selected>Normal trimestral</option><option value="isento53">Isento art. 53.º</option></select></div><div class="field"><label for="w-trab">Trabalhadores por conta de outrem</label><input class="input" id="w-trab" type="number" min="0" value="3" data-action="wiz-preview"></div><label class="check"><input type="checkbox" id="w-intra" data-action="wiz-preview"> Operações intracomunitárias</label><div class="field mt-4"><label for="w-cont">Contabilidade</label><select class="select" id="w-cont"><option>Organizada</option><option>Regime simplificado</option></select></div></div>
        <div>${panel('Obrigações que o motor vai gerar', '<div id="wiz-obs"></div><p class="muted mt-2" style="font-size:12px">Pré-visualização a partir das regras M06 em vigor (ilustrativas, a validar por CC).</p>')}</div></div>`,
      3: `<div class="grid g-2"><fieldset class="panel panel-body" style="margin:0"><legend class="label">Serviços contratados</legend>${['Contabilidade', 'Fiscalidade', 'Processamento salarial', 'Consultoria de gestão', 'Planeamento financeiro'].map((s, i) => `<label class="check" style="display:flex;margin:6px 0"><input type="checkbox" ${i < 3 ? 'checked' : ''}> ${s}</label>`).join('')}</fieldset><div><div class="field"><label for="w-av">Avença mensal (sem IVA)</label><input class="input" id="w-av" value="310,00 €"><span class="hint">Valor da proposta fictícia; contrato gerado em Contratos e avenças.</span></div><div class="field"><label for="w-ini">Início</label><input class="input" id="w-ini" type="date" value="2027-01-01"></div></div></div>`,
      4: `<div class="grid g-2"><div class="field"><label for="w-cc">Contabilista certificado responsável</label><select class="select" id="w-cc">${R.users.filter((u) => u.role === 'CC').map((u) => `<option>${esc(u.name)}</option>`).join('')}</select><span class="hint">Exatamente um CC responsável ativo por cliente.</span></div><div class="field"><label for="w-tc">Técnico</label><select class="select" id="w-tc">${R.users.filter((u) => u.role === 'TC').map((u) => `<option>${esc(u.name)}</option>`).join('')}</select></div></div>`,
      5: `<div class="alert a-info">${ic('i-info')}<p>Preferir representação delegada oficial (nomeação de CC, autorizações de acesso, representação na SS Direta). Guardar senhas é exceção aprovada caso a caso.</p></div><ul class="checklist mt-4">${['Nomeação de contabilista certificado no Portal das Finanças', 'Representação na Segurança Social Direta', 'Autorização escrita do cliente para tratamento de dados (RGPD)', 'Convite do administrador do cliente para o portal'].map((t, i) => `<li>${i < 2 ? tone('A pedir', 'warning', 'st-ad') : tone('Pendente', 'neutral', 'st-pe')}<span>${t}</span><span class="spacer"></span>${btn('Registar', { cls: 'btn-sm', action: 'toast', attrs: 'data-msg="Registo simulado."' })}</li>`).join('')}</ul>`,
      6: `<div class="alert a-success">${ic('i-check')}<p>Revisão concluída. Ao criar, o cliente passa a "Em onboarding", as obrigações aparecem no mapa a partir de janeiro de 2027 e é criada a tarefa recorrente de recolha documental.</p></div><dl class="dl mt-4"><dt>Cliente</dt><dd>Estúdio Corvalinho, Lda ${fict}</dd><dt>Regime IVA</dt><dd>Normal trimestral</dd><dt>Serviços</dt><dd>Contabilidade, Fiscalidade, Processamento salarial</dd><dt>Equipa</dt><dd>Rui Carvalho (CC), Tiago Freitas (técnico)</dd></dl>`
    };
    return page('Novo cliente', 'Conversão de lead em cliente com onboarding guiado (M17, M02)', '', `${stepper}<div class="panel"><div class="panel-body">${bodies[wizStep]}</div><div class="drawer-foot">${wizStep > 1 ? btn('Anterior', { action: 'wiz-prev' }) : link('#/s21-leads', 'Cancelar')}${wizStep < 6 ? btn('Seguinte', { cls: 'btn-primary', action: 'wiz-next' }) : btn('Criar cliente', { cls: 'btn-primary', action: 'wiz-done' })}</div></div>`);
  };
  function wizPreview() {
    const box = $('#wiz-obs'); if (!box) return;
    const c = { regime: $('#w-reg').value, workers: +$('#w-trab').value || 0, intracom: $('#w-intra').checked, contab: 'Organizada', selo: false, naoRes: false };
    const obs = R.OBLIGATIONS.filter((o) => o.applies(c, 2));
    box.innerHTML = `<ul class="checklist">${obs.map((o) => `<li>${ic('i-check', 'i-sm')}<span>${esc(o.name)}</span><span class="spacer"></span><span class="muted">${o.ref}</span></li>`).join('')}</ul>`;
  }

  /* ---------- Ficha 360 (S07) ---------- */
  // B23: a ficha é o núcleo do cliente. Ids antigos ficam como sinónimos para links já existentes.
  const fichaTabsTodas = [
    ['visao-geral', 'Resumo', 'i-home', ['resumo']],
    ['ficha-do-cliente', 'Dados', 'i-building', ['dados-gerais', 'fiscal', 'contactos']],
    ['obrigacoes', 'Obrigações', 'i-cal', ['operacao']],
    ['tarefas', 'Tarefas e horas', 'i-tasks', ['horas']],
    ['documentacao', 'Documentos e pedidos', 'i-file', ['documentos', 'pedidos']],
    ['acessos', 'Acessos', 'i-key', ['acessos-e-comunicacao']],
    ['comunicacao', 'Comunicação', 'i-msg', ['comunicacoes']],
    ['historico', 'Histórico', 'i-history', []],
    ['financeiro', 'Financeiro', 'i-euro', ['contratos', 'honorarios']]
  ];
  // Financeiro só onde há honorários (protótipo e perfil com acesso); em modo real não há dados reais.
  // Prévia local (A1): abas do painel do cliente visíveis; os dados vêm do que o servidor local devolve.
  const fichaTabsVisiveis = () => fichaTabsTodas.filter(([id]) => ['visao-geral', 'ficha-do-cliente', 'obrigacoes', 'tarefas', 'documentacao'].includes(id) || (id === 'acessos' && allowed('s07-cofre-acessos')));
  const moeda = (v) => v.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR', useGrouping: 'always' }).replace(/ /g, ' ');
  const diasRel = (d) => { const n = Math.round((new Date(R.TODAY.getFullYear(), R.TODAY.getMonth(), R.TODAY.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000); return n <= 0 ? 'Hoje' : n === 1 ? 'Ontem' : 'Há ' + n + ' dias'; };
  S['s06-ficha-cliente'] = (q) => {
    const c = carteiraVisivel().find(cliente => cliente.id === (q.id || 'C002'));
    if (!c || !podeVer(c)) return page('Ficha indisponível', '', link(linkMapa(), 'Voltar ao mapa'), '');
    if (app.real && bDados.estado === 'pronto' && !app.fichaOk?.[c.id]) setTimeout(() => fichaCarregar(c.id), 0); // lista completa deste cliente
    if (q.y !== undefined) lerMapa(q);
    const fichaTabs = fichaTabsVisiveis();
    const tabId = (fichaTabs.find(t => t[0] === q.tab || t[3].includes(q.tab)) || fichaTabs[0])[0];
    const tabUrl = (id) => esc(url('s06-ficha-cliente', { ...q, id: c.id, tab: id }));
    const rows = periodo(app.map.y, app.map.m).find((r) => r.client.id === c.id);
    const obsRows = R.OBLIGATIONS.filter((o) => rows?.cells[o.id] && rows.cells[o.id].st !== 'na');
    const mapaCliente = esc(url('s08-mapa-mensal', { y: app.map.y, m: app.map.m, q: c.name }));
    const regimeLongo = { mensal: 'Mensal', trimestral: 'Trimestral', isento53: 'Isento art. 53.º' }[c.regime] || 'Por indicar';
    const day = 86400000;
    const prio = (t) => { if (app.real) return prioReal(t); const d = (t.due - R.TODAY) / day; return d <= 2 ? ['alta', 'Alta'] : d <= 6 ? ['media', 'Média'] : ['baixa', 'Baixa']; };
    const tarefas = tarefasVisiveis().filter((t) => empresasTarefa(t).includes(c.id)).sort((a, b) => a.due - b.due);
    const abertas = tarefas.filter((t) => t.col !== 'Concluída');
    const card = (cls, icon, title, sub, more, inner, foot) => `<section class="fc-card ${cls}"><div class="fc-card-head"><span class="ico">${ic(icon)}</span><div><h2>${title}</h2>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${more || ''}</div>${inner}${foot ? `<div class="fc-foot">${foot}</div>` : ''}</section>`;
    const kpi = (cls, icon, label, value) => `<div class="fc-kpi ${cls}"><span class="ico">${ic(icon)}</span><div><div class="l">${label}</div><div class="v">${value}</div></div></div>`;

    const verTudo = (href, de) => `<a class="more" href="${href}" aria-label="Ver tudo: ${de}">Ver tudo →</a>`;
    const atividadeRecente = (n) => {
      const atividade = [...R.audit.filter((a) => a.client === c.id).map((a) => ({ t: a.action, d: a.at })),
        ...fluxo.eventos.filter((e) => e.c === c.id).map((e) => ({ t: OB(e.o).short + ': ' + entradaHistorico(e)[0], d: new Date(e.at) }))].sort((x, y) => y.d - x.d).slice(0, n);
      return atividade.length ? `<ul class="fc-tl rola">${atividade.map((a) => `<li><span class="dot" aria-hidden="true"></span><span class="t" title="${esc(a.t)}">${esc(a.t)}</span><span class="w">${diasRel(a.d)}</span></li>`).join('')}</ul>` : vazio('i-history', 'Sem atividade registada', 'As alterações a este cliente aparecem aqui.');
    };
    // Só quem pode carregar documentos vê a ação; o envio faz-se na Gestão documental, já com o cliente escolhido.
    const enviarDocsLink = podeOrganizar() && (!app.real || podeP('documentos.criar')) ? btn('Enviar documentos', { cls: 'btn-sm', icon: 'i-upload', action: 'docs-enviar', attrs: 'data-id="' + esc(c.id) + '"' }) : '';
    const visaoGeral = () => {
      const kpis = `<div class="fc-kpis">${allowed('s15-contratos') ? kpi('fee', 'i-euro', 'Avença mensal', app.real && !c.fee ? 'Por definir' : moeda(c.fee || 0)) : ''}${kpi('', 'i-users', 'Trabalhadores', esc(c.workers))}${kpi('', 'i-contract', 'Regime de IVA', esc(regimeLongo))}${kpi('team', 'i-users', 'Equipa responsável', (() => { const ps = [...new Set([c.cc, c.tc].filter(Boolean))]; const ini = (id) => `<span class="avatar sm" aria-hidden="true">${esc(U(id).initials)}</span>`; const nomes = c.cc && c.cc === c.tc ? 'Contabilista e técnico: ' + U(c.cc).name : ['Contabilista: ' + U(c.cc).name, 'Técnico: ' + U(c.tc).name].join(' · '); return `<span class="eq" title="${esc(nomes)}"><span class="eq-av" aria-hidden="true">${ps.map(ini).join('')}</span>${ps.length > 1 ? ps.length + ' pessoas' : esc(U(ps[0]).name)}<span class="sr-only">. ${esc(nomes)}</span></span>`; })())}</div>`;
      const obrig = card('', 'i-cal', 'Obrigações do mês', `${MONTHS[app.map.m]} ${app.map.y}`, verTudo(mapaCliente, 'obrigações do mês'),
        `<ul class="fc-ob">${obsRows.length ? obsRows.map((o) => `<li><a href="${esc(linkObrigacao(c.id, o.id))}">${esc(o.short)}</a><span class="fc-st">${resumoPrincipal(rows.cells[o.id])}</span><span class="d">${fmtDs(rows.cells[o.id].due)}</span>${resumoSub(rows.cells[o.id])}</li>`).join('') : `<li class="li-vazia">${vazio('i-cal', 'Sem obrigações neste período', 'Nenhuma obrigação se aplica a este cliente no mês escolhido.')}</li>`}</ul>`);
      const chip = (k, label, n, on) => `<button type="button" class="fc-chip" data-action="fc-tk" data-k="${k}" aria-pressed="${on}">${label}${n === null ? '' : ` <span class="n">${n}</span>`}</button>`;
      const tks = card('', 'i-tasks', 'Tarefas do cliente', '', verTudo(esc(app.real ? url('s11-tarefas-lista', { c: c.id }) : '#/s11-tarefas-lista'), 'tarefas do cliente'),
        `<div class="fc-chips fc-chips-l" role="group" aria-label="Filtrar tarefas">${chip('all', 'Todas', null, false)}${chip('open', 'Em aberto', abertas.length, true)}${chip('done', 'Concluídas', null, false)}</div>
        <ul class="fc-tk">${tarefas.length ? tarefas.map((t) => { const p = prio(t); const done = t.col === 'Concluída'; return `<li data-col="${done ? 'done' : 'open'}" ${done ? 'hidden' : ''}><span class="box" aria-hidden="true"></span><a href="${esc(url('s13-detalhe-tarefa', { id: t.id }))}">${esc(t.title)}</a>${done || p[1] === 'Normal' ? '' : `<span class="prio ${p[0]}">${p[1]}</span>`}<span class="d">${fmtDs(t.due)}</span></li>`; }).join('') : ''}<li class="li-vazia fc-empty" ${abertas.length ? 'hidden' : ''}>${vazio('i-tasks', 'Sem tarefas em aberto', 'As tarefas deste cliente aparecem aqui.')}</li></ul>`);
      const alertas = [];
      if (!app.real && allowed('s16-honorarios')) alertas.push(c.debt ? ['danger', 'i-euro', `Honorários vencidos: ${moeda(c.debt || 0)}`] : ['ok', 'i-check', 'Sem honorários vencidos.']);
      // Os estados das obrigações já estão em Obrigações do mês: aqui fica só o que falta tratar com o cliente.
      if (!app.real) obsRows.forEach((o) => { const st = rows.cells[o.id].shown || rows.cells[o.id].st; if (st === 'ad') alertas.push(['warn', 'i-info', `${o.short} com impedimento`]); else if (st === 'at') alertas.push(['danger', 'i-alert', `${o.short} em atraso`]); else if (st === 'bl') alertas.push(['danger', 'i-lock', `${o.short} bloqueada`]); });
      const pedidosAbertos = R.requests.filter((r) => r.client === c.id && r.status !== 'Respondido').sort((a, b) => a.due - b.due);
      if (!app.real && pedidosAbertos.length) alertas.push(['warn', 'i-inbox', `${pedidosAbertos.length} pedido${pedidosAbertos.length > 1 ? 's' : ''} de documentos em aberto`]);
      // Pendências reais (B23): cada pedido aberto com prazo; atrasado a vermelho.
      if (app.real) pedidosAbertos.forEach((r) => alertas.push(r.status === POR_VALIDAR ? ['warn', 'i-inbox', `${r.title}, recebido por validar`] : [r.due < R.TODAY ? 'danger' : 'warn', 'i-inbox', `${r.title}, ${r.due < R.TODAY ? 'atrasado desde' : 'até'} ${fmtDs(r.due)}`]));
      const solicitacoes = app.real ? bContactosDe(c.id).filter((k) => k.tipo === 'solicitacao' && k.estado !== 'resolvido').length : 0;
      if (solicitacoes) alertas.push(['warn', 'i-msg', `${solicitacoes} solicitaç${solicitacoes > 1 ? 'ões' : 'ão'} do cliente por resolver`]);
      const alertCard = card('', 'i-inbox', app.real ? 'Pedidos e solicitações' : 'Alertas e pendências', '', pedidosAbertos.length || solicitacoes ? verTudo(tabUrl(pedidosAbertos.length ? 'documentacao' : 'comunicacao'), 'pendências') : '', alertas.length ? `<ul class="fc-al">${alertas.map(([k, i, t]) => `<li class="${k}">${ic(i)}<span title="${esc(t)}">${esc(t)}</span></li>`).join('')}</ul>` : vazio('i-inbox', 'Sem pedidos em aberto', 'Os pedidos e as solicitações por tratar aparecem aqui.'));
      const ativ = card('fc-ativ', 'i-history', 'Atividade recente', '', verTudo(tabUrl('historico'), 'histórico'), atividadeRecente(5));
      const info = card('', 'i-info', 'Informações principais', '', '',
        `<dl class="fc-dl"><dt>CAE</dt><dd>${c.cae ? esc(c.cae + ' – ' + c.caeLabel) : 'Por indicar'}</dd><dt>Tipo</dt><dd>${esc(c.type)}</dd><dt>Cliente desde</dt><dd>${esc(c.since)}</dd><dt>Etiquetas</dt><dd>${c.tags.length ? c.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join(' ') : 'Sem etiquetas'}</dd></dl>`);
      const docs = R.docs.filter((d) => d.client === c.id).slice(0, 8);
      const docCard = card('', 'i-file', 'Documentos recentes', '', docs.length ? verTudo('#/s17-documentos?c=' + c.id, 'documentos') : '', !docs.length ? vazio('i-folder', 'Sem documentos arquivados', 'Os documentos deste cliente aparecem aqui.', enviarDocsLink) :
        `<ul class="fc-docs rola">${docs.map((d) => `<li><span class="pdf" aria-hidden="true">PDF</span><a href="#/s17-documentos?c=${c.id}">${esc(d.kind)} – ${esc(d.period)}</a><span class="d">${esc(d.status)}</span></li>`).join('')}</ul>`);
      // Três colunas que empilham pela altura do conteúdo: sem cartões esticados nem buracos entre linhas.
      // A atividade recente fica por baixo das obrigações: a coluna esquerda era a mais curta e deixava um vazio.
      return `${kpis}<div class="fc-grelha resumo fc-colunas"><div class="fc-col">${obrig}</div><div class="fc-col">${tks}${info}</div><div class="fc-col">${alertCard}${docCard}${ativ}</div></div>`;
    };

    const dl = (pares) => `<dl class="dl">${pares.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
    const pi = '<span class="fc-pi">Por indicar</span>';
    const val = (v) => (v === undefined || v === null || v === '' ? pi : esc(v));
    const kv = (pares) => `<dl class="fc-dl">${pares.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
    // O separador ativo já diz onde se está: o título fica só para leitores de ecrã.
    const sec = (title) => `<h2 class="sr-only">${title}</h2>`;
    const editarDados = (rot, cls) => podeEditarCliente(c) ? `<a class="${cls}" href="${esc(url('s05-novo-cliente', { id: c.id }))}">${rot}</a>` : '';
    const copiar = (t, rot) => `<button type="button" class="fc-ib" data-action="fc-copy" data-v="${esc(t)}" aria-label="Copiar ${rot}">${ic('i-copy')}</button>`;
    const pasta = (k) => ({ 'Extrato bancário': 'Financeiro', 'Faturas de compra': 'Financeiro', 'Comprovativo de submissão': 'Fiscal', 'Mapa de férias': 'Segurança Social', 'Contrato de prestação de serviços': 'Contratos' }[k] || 'Outros');
    const dateBlock = (d) => `<span class="fc-dt"><b>${String(d.getDate()).padStart(2, '0')}</b>${MONTHS[d.getMonth()].slice(0, 3).toUpperCase()}</span>`;

    const fichaTab = () => {
      const x = c.extra || {};
      const retem = R.OBLIGATIONS.some((o) => /reten/i.test(o.name) && o.applies(c, 2));
      const adicionais = [c.intracom && 'Operações intracomunitárias', c.selo && 'Imposto do selo', c.naoRes && 'Pagamentos a não residentes'].filter(Boolean);
      const dados = card('', 'i-building', 'Dados gerais', '', editarDados('Editar dados', 'more'), kv([['Denominação', esc(c.name)], ['NIF', esc(c.nif)], ['Tipo de pessoa', esc(c.type)], ['Estado', esc(c.status)], ['Cliente desde', val(c.since)], ...(app.real ? [['Primeiro mês a tratar', c.firstMonth ? mesTxt(c.firstMonth) : 'Por definir'], ...(c.status === 'Suspenso' ? [['Último mês tratado', c.lastMonth ? mesTxt(c.lastMonth) : 'Por definir'], ['Motivo da inativação', val(c.suspendedWhy)]] : [])] : []), ['Etiquetas', c.tags.length ? c.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join(' ') : 'Sem etiquetas']]));
      const fiscal = card('', 'i-contract', 'Informação fiscal', '', '', kv([['CAE', c.cae ? esc(c.cae + (c.caeLabel ? ' – ' + c.caeLabel : '')) : pi], ['Regime de IVA', esc(regimeLongo)], ['Regime de IRC', val(x.irc)], ['Contabilidade', val(c.contab)], ['Retenções na fonte', retem ? 'Sim' : 'Não'], ['Trabalhadores', esc(c.workers || 0)], ['Obrigações adicionais', adicionais.length ? esc(adicionais.join(', ')) : 'Nenhuma']]));
      const linhaCt = (ico, v, rot) => `<li>${ic(ico)}<span>${v ? esc(v) : pi}</span>${v ? copiar(v, rot) : ''}</li>`;
      const temContactos = c.phone || x.site || listaEmails(c.email).length;
      const contactos = card('', 'i-users', 'Contactos', '', '', !temContactos ? vazio('i-phone', 'Contactos por preencher', 'Faltam o telefone, o email e o sítio web.', editarDados('Preencher contactos', 'btn btn-sm')) : `<ul class="fc-ct">${linhaCt('i-phone', c.phone, 'o telefone')}${(listaEmails(c.email).length ? listaEmails(c.email) : ['']).map((e) => linhaCt('i-mail', e, 'o email')).join('')}${linhaCt('i-link', x.site, 'o sítio web')}</ul>`);
      const morada = card('', 'i-pin', 'Morada', '', '', x.morada ? `<div class="fc-addr">${esc(x.morada)}</div>` : vazio('i-pin', 'Morada por preencher', 'Ainda não há morada registada.', editarDados('Preencher morada', 'btn btn-sm')));
      const repres = card('', 'i-user', 'Representante legal', '', '', kv([['Nome', val(x.rep_nome)], ['NIF', val(x.rep_nif)], ['Função', val(x.rep_funcao)], ['Contacto', val(x.rep_contacto)]]));
      const empresa = card('', 'i-building', 'Detalhes da empresa', '', '', kv([['Capital social', val(x.capital)], ['Forma jurídica', val(x.forma)], ['Conservatória', val(x.conservatoria)], ['N.º de registo', val(x.registo)], ['Data de constituição', x.constituicao ? esc(x.constituicao.split('-').reverse().join('/')) : pi]]));
      return sec('Ficha do cliente') + `<div class="fc-grelha dados">${dados}${fiscal}${contactos}${repres}${empresa}${morada}</div>`;
    };

    const operacaoTab = (vista) => {
      const n = obsRows.length, st = (o) => rows.cells[o.id].st;
      const conc = obsRows.filter((o) => ['ok', 'su'].includes(st(o))).length, exec = obsRows.filter((o) => ['ex', 'rv', 'ps'].includes(st(o))).length, pend = n - conc - exec;
      const pct = n ? Math.round(conc / n * 100) : 0;
      const k = `<div class="fc-kpis fc-kpis5">${kpi('', 'i-cal', 'Obrigações do mês', n)}${kpi('ok', 'i-check', 'Concluídas', conc)}${kpi('ex', 'i-clock', 'Em execução', exec)}${kpi('warn', 'i-alert', 'Pendentes', pend)}<div class="fc-kpi ring"><span class="fc-ring" style="--p:${pct}"><b>${pct}%</b></span><div><div class="l">Progresso mensal</div><div class="s">${conc} de ${n}</div></div></div></div>`;
      const per = []; for (let i = 0; i < 6; i++) { const d = new Date(R.TODAY.getFullYear(), R.TODAY.getMonth() - i, 1); per.push([d.getFullYear(), d.getMonth()]); }
      if (!per.some(([y, m]) => y === app.map.y && m === app.map.m)) per.push([app.map.y, app.map.m]);
      const sel = `<label class="sr-only" for="fc-per">Período</label><select class="fc-sel" id="fc-per" data-fc-per data-id="${esc(c.id)}">${per.map(([y, m]) => `<option value="${y}-${m}" ${y === app.map.y && m === app.map.m ? 'selected' : ''}>${MONTHS[m]} ${y}</option>`).join('')}</select>`;
      // Registos manuais (controle): vêm de GET /api/periodo, só em modo real.
      const manuais = app.real ? (periodos.get(chavePer(app.map.y, app.map.m))?.manuais || []).filter((x) => x.c === c.id) : [];
      const linhaManual = (x) => `<li><span>${esc(x.nome)}</span><span class="fc-st"><span class="chip">Manual</span></span><span class="d">${fmtDs(dia(x.prazo))}</span><span class="muted" title="Responsável">${esc(x.responsavelNome || '')}</span></li>`;
      const registarManual = app.real && podeP('obrigacoes.editar') ? btn('Registar obrigação', { cls: 'btn-sm', icon: 'i-plus', action: 'obrigacao-manual', attrs: 'data-id="' + c.id + '"' }) : '';
      const obrig = card('', 'i-cal', 'Obrigações fiscais', '', sel + registarManual, `<ul class="fc-ob fc-ob2">${n || manuais.length ? obsRows.map((o) => `<li><a href="${esc(linkObrigacao(c.id, o.id))}">${esc(o.short)}</a><span class="fc-st" style="display:inline-flex;flex-wrap:wrap;gap:4px;align-items:center;justify-content:flex-end">${cellBadge(rows.cells[o.id])}</span><span class="d">${fmtDs(rows.cells[o.id].due)}</span><a class="doc" href="${esc(linkObrigacao(c.id, o.id))}" aria-label="Abrir ${esc(o.short)}">${ic('i-file')}</a>${impNota(rows.cells[o.id])}</li>`).join('') + manuais.map(linhaManual).join('') : `<li class="li-vazia">${vazio('i-cal', 'Sem obrigações neste período', 'Escolha outro mês para ver as obrigações deste cliente.')}</li>`}</ul>`);
      const chip = (kk, label, nn, on) => `<button type="button" class="fc-chip" data-action="fc-tk" data-k="${kk}" aria-pressed="${on}">${label} <span class="n">${nn}</span></button>`;
      const feitas = tarefas.length - abertas.length;
      const tks = card('', 'i-tasks', 'Tarefas do cliente', '', podeNovaTarefa() ? btn('Criar tarefa', { cls: 'btn-primary btn-sm', icon: 'i-plus', action: 'new-task', attrs: 'data-id="' + c.id + '"' }) : '',
        `<div class="fc-chips fc-chips-l" role="group" aria-label="Filtrar tarefas">${chip('all', 'Todas', tarefas.length, false)}${chip('open', 'Em aberto', abertas.length, true)}${chip('done', 'Concluídas', feitas, false)}</div>
        <ul class="fc-tk">${tarefas.map((t) => { const p = prio(t); const done = t.col === 'Concluída'; return `<li data-col="${done ? 'done' : 'open'}" ${done ? 'hidden' : ''}><span class="box ${done ? 'on' : ''}" aria-hidden="true"></span><a href="${esc(url('s13-detalhe-tarefa', { id: t.id }))}">${esc(t.title)}</a>${done || p[1] === 'Normal' ? '' : `<span class="prio ${p[0]}">${p[1]}</span>`}<span class="d">${fmtDs(t.due)}</span></li>`; }).join('')}<li class="li-vazia fc-empty" ${abertas.length ? 'hidden' : ''}>${vazio('i-tasks', 'Sem tarefas em aberto', 'Crie uma tarefa para acompanhar trabalho deste cliente.')}</li></ul>`,
        `<a href="${esc(app.real ? url('s11-tarefas-lista', { c: c.id }) : '#/s11-tarefas-lista')}">Ver todas as tarefas →</a>`);
      const prox = [...abertas.map((t) => ({ d: t.due, t: t.title, s: 'Tarefa interna' })), ...obsRows.filter((o) => !['ok', 'su'].includes(st(o)) && rows.cells[o.id].due >= R.TODAY).map((o) => ({ d: rows.cells[o.id].due, t: o.name, s: 'Obrigação fiscal' }))].filter((x) => x.d >= R.TODAY).sort((a, b) => a.d - b.d).slice(0, 3);
      const cal = card('fc-cal', 'i-cal', 'Próximos prazos', '', `<a class="more" href="#/s10-calendario-fiscal">Ver agenda fiscal →</a>`,
        `<ul class="fc-cal-l rola">${prox.length ? prox.map((x) => `<li>${dateBlock(x.d)}<span><b title="${esc(x.t)}">${esc(x.t)}</b><i>${x.s}</i></span></li>`).join('') : `<li class="li-vazia">${vazio('i-cal', 'Sem prazos próximos', 'Nenhuma tarefa ou obrigação por vencer neste período.')}</li>`}</ul>`);
      const ult = card('', 'i-history', 'Última atividade', '', '', atividadeRecente(8));
      if (vista === 'tarefas') return `${sec('Tarefas e horas')}<div class="fc-grelha oito-quatro">${tks}${horasCard()}</div>`;
      return `${sec('Obrigações')}${k}<div class="fc-grelha oito-quatro alta fc-colunas"><div class="fc-col">${obrig}</div><div class="fc-col">${cal}${ult}</div></div>`;
    };
    // Horas do cliente. /* B: trocar por totais */ quando GET /api/horas/totais?cliente= (Agente A) existir.
    const horasCard = () => {
      const regs = R.hours.filter((h) => h.client === c.id).sort((a, b) => b.date - a.date);
      const seg = regs.reduce((t, h) => t + (h.seconds ?? Math.round(h.h * 3600)), 0);
      const desde = new Date(R.TODAY.getFullYear(), R.TODAY.getMonth() - 1, 1);
      const sub = app.real ? `desde ${fmtD(desde)}` : 'em dezembro';
      return card('', 'i-clock', 'Horas do cliente', '', allowed('s19-registo-horas') ? `<a class="more" href="#/s19-registo-horas">Registo de horas →</a>` : '',
        (regs.length ? `<p class="fc-horas-total"><b>${fmtHM(seg)}</b> em ${regs.length} registo${regs.length === 1 ? '' : 's'} ${sub}</p>` : '') +
        (regs.length ? `<ul class="fc-tk corta">${regs.map((h) => `<li><span>${esc(h.activity)}</span><span class="muted">${esc(U(h.user).name)}</span><span class="d">${fmtDs(h.date)} · ${fmtHM(h.seconds ?? Math.round(h.h * 3600))}</span></li>`).join('')}</ul>` : vazio('i-clock', 'Sem horas neste período', 'O tempo registado para este cliente aparece aqui.')));
    };

    const documentacaoTab = () => {
      const ds = R.docs.filter((d) => d.client === c.id);
      const pedidos = R.requests.filter((r) => r.client === c.id && r.status !== 'Respondido').sort((a, b) => a.due - b.due);
      const validos = ds.filter((d) => d.status === 'Validado').length, rev = ds.length - validos;
      const k = `<div class="fc-kpis fc-kpis4">${kpi('', 'i-file', 'Documentos', ds.length)}${kpi('warn', 'i-upload', 'Pedidos pendentes', pedidos.length)}${kpi('ok', 'i-check', 'Documentos válidos', validos)}${kpi('', 'i-clock', 'Em revisão', rev)}</div>`;
      const nomes = pastasDe(c.id);
      const pastaDe = (d) => { const v = d.pasta || pasta(d.kind); return (nomes.find((p) => p.id === v) || nomes.find((p) => p.nome === v) || { id: v }).id; };
      const pastas = card('', 'i-folder', 'Pastas do cliente', '', app.real && podeP('documentos.criar') ? btn('Editar pastas', { cls: 'btn-sm', icon: 'i-pencil', action: 'pastas-editar', attrs: 'data-id="' + c.id + '"' }) : '',
        `<div class="fc-folders">${nomes.map(({id:nm,nome}) => `<button type="button" data-action="fc-pasta" data-p="${esc(nm)}"><i>${ic('i-folder')}</i><b>${esc(nome)}</b><span>${plural(ds.filter((d) => pastaDe(d) === nm).length, 'documento', 'documentos')}</span></button>`).join('')}</div>`);
      const estado = (d) => d.status === 'Validado' ? tone('Válido', 'success', 'i-check') : tone('Em revisão', 'warning', 'i-clock');
      const recentes = card(app.real && podeP('documentos.criar') ? 'fc-dropzone' : '', 'i-file', 'Documentos recentes', '', `<a class="more" href="#/s17-documentos?c=${c.id}">Ver todos →</a>`,
        `<div class="fc-tools"><label class="field"><span class="sr-only">Pesquisar documentos</span><input class="input" type="search" data-fc-doc="q" placeholder="Pesquisar documentos..."></label><label class="field"><span class="sr-only">Pasta</span><select class="select" data-fc-doc="p"><option value="">Todas as pastas</option>${opcoes(nomes.map(p => [p.id,p.nome]), "")}</select></label><a class="btn" href="#/s17-documentos?c=${c.id}">${ic('i-funnel')}Filtros</a></div>
        <div class="fc-tw"><table class="fc-tbl"><thead><tr><th>Documento</th><th>Pasta</th><th>Período</th><th>Estado</th></tr></thead><tbody>${ds.length ? ds.map((d) => `<tr data-fc-row data-q="${esc(busca(d.name))}" data-p="${esc(pastaDe(d))}"><td><span class="pdf" aria-hidden="true">${esc((d.name.match(/\.([a-z0-9]+)$/i) || [, 'PDF'])[1].toUpperCase())}</span>${app.real ? linkFicheiro(d) : `<a href="#/s17-documentos?c=${c.id}">${esc(d.kind)} – ${esc(d.period)}</a>`}</td><td>${esc(nomePasta(d))} ${moverDoc(d)}</td><td>${esc(d.period)}</td><td>${estado(d)}</td></tr>`).join('') : ''}<tr class="linha-vazia fc-none" ${ds.length ? 'hidden' : ''}><td colspan="4">${ds.length ? vazio('i-search', 'Nenhum resultado para estes filtros', 'Altere a pesquisa ou a pasta.') : vazio('i-folder', 'O arquivo está pronto para receber documentos', 'Arraste ficheiros para aqui ou use o botão. Ficam organizados por pasta e período.', enviarDocsLink.replace('btn-sm', 'btn-primary'))}</td></tr></tbody></table></div>`);
      const pedCard = app.real ? card('', 'i-inbox', 'Pedidos', '', bPode() ? btn('Novo pedido', { cls: 'btn-primary btn-sm', icon: 'i-plus', attrs: `data-b="pedido-novo" data-c="${esc(c.id)}"` }) : '', bPedidosFicha(c.id),
        `<a href="${esc(url('s18-pedidos-documentos', { c: c.id }))}">Ver todos os pedidos →</a>`) : card('', 'i-inbox', 'Pedidos de documentos', '', pedidos.length ? `<span class="fc-pill">${pedidos.length} pendente${pedidos.length > 1 ? 's' : ''}</span>` : '',
        `<ul class="fc-tk">${pedidos.length ? pedidos.slice(0, 3).map((r) => { const p = prio({ due: r.due }); return `<li><span class="box" aria-hidden="true"></span><a href="#/s18-pedidos-documentos?c=${c.id}&f=abertos">${esc(r.title)}</a><span class="prio ${p[0]}">${p[1]}</span><span class="d">${fmtDs(r.due)}</span></li>`; }).join('') : `<li class="li-vazia">${vazio('i-inbox', 'Sem pedidos pendentes', 'Os pedidos a este cliente aparecem aqui.')}</li>`}</ul>`,
        `<a href="#/s18-pedidos-documentos?c=${c.id}&f=abertos">Ver todos os pedidos →</a>`);
      const tamanhoTxt = (b) => b >= 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
      const ultimo = [...ds].sort((a, b) => (b.at || 0) - (a.at || 0))[0];
      const espaco = ds.reduce((t, d) => t + (Number(d.size) || 0), 0);
      const comPasta = nomes.filter((p) => ds.some((d) => pastaDe(d) === p.id)).length;
      const up = card('', 'i-file', 'Resumo dos documentos', '', '', `<ul class="fc-resumo-docs"><li><span>Total de ficheiros</span><b>${ds.length}</b></li><li><span>Espaço ocupado</span><b>${ds.length ? tamanhoTxt(espaco) : '—'}</b></li><li><span>Pastas com documentos</span><b>${comPasta} de ${nomes.length}</b></li><li><span>Último envio</span><b>${ultimo ? (ultimo.at ? fmtD(new Date(ultimo.at)) : esc(ultimo.period)) : 'Ainda nenhum'}</b></li>${ultimo ? `<li class="fc-resumo-nome"><span>Ficheiro mais recente</span><b>${esc(ultimo.name)}</b></li>` : ''}</ul>`);
      return `${sec('Documentos e pedidos')}${k}<div class="fc-grelha docs">${pastas}${pedCard}${recentes}${up}</div>`;
    };

    const financeiroTab = () => {
      const horasCli = R.hours.filter((h) => h.client === c.id).reduce((a, h) => a + h.h, 0);
      const horas = card('', 'i-clock', 'Horas registadas', '', `<a class="more" href="#/s19-registo-horas">Abrir registo de horas →</a>`, `<p>${horasCli} h registadas em dezembro.</p>`);
      if (!allowed('s16-honorarios')) return horas;
      const fs = R.fees.filter((f) => f.client === c.id);
      const pagos = fs.filter((f) => f.paid), abertos = fs.filter((f) => !f.paid);
      const soma = (l) => l.reduce((a, f) => a + f.value, 0);
      const k = `<div class="fc-kpis fc-kpis5">${allowed('s15-contratos') ? kpi('fee', 'i-euro', 'Avença mensal', app.real && !c.fee ? 'Por definir' : moeda(c.fee || 0)) : ''}${kpi('', 'i-cal', 'Faturas do ano', fs.length)}${kpi('', 'i-card', 'Pagamentos', pagos.length)}${kpi('fee', 'i-clock', 'Em dívida', moeda(c.debt || 0))}${kpi('', 'i-chart', 'Recebido (ano)', moeda(soma(pagos)))}</div>`;
      const fest = (f) => f.paid ? tone('Paga', 'success', 'i-check') : tone('Em aberto', 'warning', 'i-card');
      const fat = card('', 'i-file', 'Faturação', 'Referências ao software de faturação certificado', '', `<table class="fc-tbl"><thead><tr><th>Fatura</th><th>Período</th><th class="num">Valor</th><th>Estado</th></tr></thead><tbody>${fs.length ? fs.map((f) => `<tr><td>${esc(f.doc)}</td><td>${esc(f.period)}</td><td class="num">${moeda(f.value)}</td><td>${fest(f)}</td></tr>`).join('') : '<tr><td colspan="4" class="muted">Sem honorários registados.</td></tr>'}</tbody></table>`, `<a href="#/s16-honorarios">Ver todos os honorários →</a>`);
      const fat0 = soma(fs), rec = soma(pagos), div = soma(abertos);
      const max = Math.max(fat0, 1);
      const meses = []; for (let i = 5; i >= 0; i--) meses.push(MONTHS[(R.TODAY.getMonth() - 1 - i + 12) % 12].slice(0, 3));
      const bar = (i) => { const last = i === 5; const h = (v) => Math.round(v / max * 100); return last && fs.length ? `<rect x="${i * 44 + 8}" y="${110 - h(fat0)}" width="14" height="${h(fat0)}" class="b1"/><rect x="${i * 44 + 24}" y="${110 - h(rec)}" width="14" height="${h(rec)}" class="b2"/>${div ? `<rect x="${i * 44 + 24}" y="${110 - h(div)}" width="14" height="${h(div)}" class="b3"/>` : ''}` : ''; };
      const resumo = card('', 'i-chart', 'Resumo financeiro', 'Só há dados do último mês no cadastro', '',
        `<div class="fc-res"><ul class="fc-leg"><li><i class="b1"></i>Faturado<b>${moeda(fat0)}</b></li><li><i class="b2"></i>Recebido<b>${moeda(rec)}</b></li><li><i class="b3"></i>Em dívida<b>${moeda(div)}</b></li></ul><svg class="fc-bars" viewBox="0 0 270 134" role="img" aria-label="Faturado, recebido e em dívida do último mês"><line x1="0" y1="110" x2="270" y2="110" class="ax"/>${meses.map((m, i) => `<text x="${i * 44 + 23}" y="127" text-anchor="middle">${m}</text>${bar(i)}`).join('')}</svg></div>`);
      const pag = card('', 'i-card', 'Pagamentos', '', '', `<table class="fc-tbl"><thead><tr><th>Vencimento</th><th>Descrição</th><th class="num">Valor</th><th>Estado</th></tr></thead><tbody>${fs.length ? fs.map((f) => `<tr><td>${fmtD(f.due)}</td><td>${esc(f.doc.split(' (')[0])}</td><td class="num">${moeda(f.value)}</td><td>${f.paid ? tone('Recebido', 'success', 'i-check') : tone('Por receber', 'warning', 'i-clock')}</td></tr>`).join('') : '<tr><td colspan="4" class="muted">Sem pagamentos registados.</td></tr>'}</tbody></table>`);
      const prox = fs.length ? new Date(fs[0].issued.getFullYear(), fs[0].issued.getMonth() + 1, 1) : null;
      const saldos = card('', 'i-euro', 'Saldos e pendências', '', '', kv([['Saldo atual', `<b class="fc-gold">${moeda(c.debt || 0)}</b>`], ['Faturas em aberto', abertos.length], ['Valor em aberto', `<b>${moeda(div)}</b>`], ['Próxima faturação', prox ? MONTHS[prox.getMonth()] + ' ' + prox.getFullYear() : pi]]));
      const avenca = card('', 'i-contract', 'Informações da avença', '', '', kv([['Valor mensal', moeda(c.fee || 0)], ['Início', pi], ['Periodicidade', 'Mensal'], ['Condições', 'Serviços de contabilidade']]), podeEditarCliente(c) ? `<a href="${esc(url('s05-novo-cliente', { id: c.id }))}">${ic('i-pencil', 'i-sm')} Editar avença</a>` : '');
      return `${k}<div class="fc-g2 fc-g2-fin"><div class="fc-g2a">${fat}</div><div class="fc-g2b">${resumo}</div></div><div class="fc-g3 fc-g3-fin">${pag}${saldos}${avenca}</div>${horas}`;
    };

    // Acessos às plataformas: credenciais que o gabinete usa em nome do cliente (Finanças, Segurança Social, ...).
    const acessosTab = () => {
      const meus = R.accesses.filter((a) => a.client === c.id);
      const corpo = !allowed('s07-cofre-acessos') ? stateBox('denied', { compact: true, title: 'Sem permissão para ver acessos', text: 'O seu cargo não consulta o cofre. Fale com o Administrador se precisar.', actions: '' }) : app.real
        ? (meus.length ? `${cvCab('Plataforma')}<ul class="cv-lista cv-ficha">${meus.sort((x, y) => x.platform.localeCompare(y.platform, 'pt-PT')).map((a) => cvLinha(a, true)).join('')}</ul><p class="sub cv-nota">Cada senha vista ou copiada fica registada.</p>` : vazio('i-key', 'Ainda não há acessos registados', 'Os acessos deste cliente às plataformas aparecem aqui.', podeGerirAcessos() ? btn('Registar acesso', { cls: 'btn-primary', icon: 'i-plus', action: 'acesso-novo' }) : ''))
        : accessTable(meus);
      const portal = '';
      return panel('Acessos às plataformas', corpo, allowed('s07-cofre-acessos') && app.real && podeGerirAcessos() && meus.length ? btn('Registar acesso', { icon: 'i-plus', action: 'acesso-novo' }) : '', true) + portal;
    };
    const historicoTab = () => {
      // Obrigações, pedidos, documentos e comunicação do cliente, do mais recente para o mais antigo.
      const ev = fluxo.eventos.filter((e) => e.c === c.id).map((e) => { const [texto, actor] = entradaHistorico(e); return { em: new Date(e.at), t: OB(e.o).short + ': ' + texto, a: actor }; });
      const outrosEv = app.real ? bHistorico(c.id) : [];
      const todos = [...ev, ...outrosEv].sort((a, b) => b.em - a.em);
      const linkAud = app.real && podeP('auditoria.consultar') ? `<p class="sub">${link(url('s25-auditoria', { cliente: c.id }), 'Ver também o registo de auditoria deste cliente', '', 'i-audit')}</p>` : '';
      return panel('Histórico do cliente', linkAud + (todos.length ? timeline(todos.map((x) => [x.t, x.a, dataEvento({ at: x.em })]), 'tl-larga') : vazio('i-history', 'Sem alterações registadas', 'Obrigações, pedidos, documentos e contactos deste cliente ficam aqui por ordem de data.')), todos.length ? `<span class="muted">${plural(todos.length, 'registo', 'registos')}</span>` : '');
    };
    const outros = { 'ficha-do-cliente': fichaTab, 'obrigacoes': () => operacaoTab('obrigacoes'), 'tarefas': () => operacaoTab('tarefas'), 'documentacao': documentacaoTab, 'financeiro': financeiroTab, 'acessos': acessosTab, 'comunicacao': () => bComunicacaoTab(c), 'historico': historicoTab };
    const estado = `<span class="cl-estado ${c.status === 'Ativo' ? 'ok' : c.status === 'Suspenso' ? 'off' : 'info'}"><i aria-hidden="true"></i>${esc(rotuloEstado(c.status))}</span>`;
    const pedirDocs = app.real ? (bPode() ? btn('Pedir documentos', { icon: 'i-inbox', attrs: `data-b="pedido-novo" data-c="${esc(c.id)}"` }) : '') : link('#/s18-pedidos-documentos?new=' + c.id, 'Pedir documentos', '', 'i-inbox');
    const acoes = `${link(destinoCarteira(), 'Voltar à carteira', '', 'i-left')}${podeNovaTarefa() ? btn('Nova tarefa', { icon: 'i-plus', action: 'new-task', attrs: 'data-id="' + c.id + '"' }) : ''}${podeOrganizar() ? pedirDocs : ''}${podeEditarCliente(c) ? link(url('s05-novo-cliente', { id: c.id }), 'Editar', '', 'i-gear') : ''}${link(mapaCliente, 'Ver no mapa', 'btn-primary', 'i-map')}`;
    return `<div class="fc">
      <nav class="fc-crumbs" aria-label="Localização"><a href="${esc(destinoCarteira())}">Clientes</a><span aria-hidden="true">${ic('i-right', 'i-sm')}</span><span aria-current="page">${esc(c.name)}</span></nav>
      <div class="fc-head"><div class="fc-tit"><h1 tabindex="-1" id="ptitle">${esc(c.name)}</h1><div class="fc-meta">${app.real ? '' : `<span>${esc(c.id)}</span>`}<span>NIF ${esc(c.nif)}</span><span>${esc(c.type)}</span>${estado}</div></div><div class="fc-actions">${acoes}</div></div>
      ${q.guardado === '1' ? '<p role="status">Cliente guardado.</p>' : ''}${avisosCliente(c)}
      <nav class="fc-tabs" aria-label="Secções do cliente">${fichaTabs.map(([id, label, icon]) => `<a href="${tabUrl(id)}" ${id === tabId ? 'aria-current="page"' : ''}>${ic(icon)}${label}</a>`).join('')}</nav>
      <section class="fc-body" data-sep="${tabId}" aria-label="${esc((fichaTabs.find((t) => t[0] === tabId) || [])[1] || '')}">${tabId === 'visao-geral' ? visaoGeral() : outros[tabId]()}</section></div>`;
  };
  const slugNome = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').split(' ').filter((p) => p && !['lda', 'sa', 'unipessoal', 'ltd', 'limitada'].includes(p)).join('_');
  const slugify = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-');
  function timeline(items, cls = '') { return `<ol class="timeline ${cls}">${items.map((i) => `<li><span class="tl-dot" aria-hidden="true"></span><div class="tl-t">${esc(i[0])}</div><div class="tl-meta"><span>${esc(i[1])}</span><span class="tl-v">, </span><time>${esc(i[2])}</time></div></li>`).join('')}</ol>`; }
  const cofreSlug = 's07-cofre-acessos';
  const podeRevelar = () => app.real && !!app.cap?.revelar;
  const senhaVisivel = (a) => !!a.segredo && a.state !== 'revogado'; // o servidor também recusa
  const precisaCredencial = (a) => ['segredo_externo', 'subutilizador_at', 'utilizador_proprio'].includes(a.type) && a.state !== 'revogado';
  // B33: o pedido de acesso é só demonstração do protótipo; em modo real não aparece (?pedido=1 dá indisponível).
  const acessoSolicitavel = a => !app.real && ['segredo_externo', 'subutilizador_at'].includes(a.type) &&
    ALL.includes(app.role);
  function cofreContexto(q = parse().q) {
    const campos = ['q', 'plataforma', 'tipo', 'titular', 'estado', 'validade', 'cred', 'pagina'];
    return Object.fromEntries(campos.filter(k => q[k] !== undefined).map(k => [k, q[k]]));
  }
  function linkAcesso(a, modo) {
    return url(cofreSlug, { ...cofreContexto(), c: a.client, p: a.platform, [modo]: '1' });
  }
  function accessTable(list, o = {}) {
    return '<div class="cofre-tabela">' + table([
      { h: 'Cliente', f: (a) => clientLink(C(a.client)) },
      { h: 'Plataforma', f: (a) => `<a href="${esc(linkAcesso(a, 'detalhe'))}">${esc(a.platform)}</a>` },
      { h: 'Titular no gabinete', f: (a) => avatar(a.holder, true) },
      { h: 'Válido até', f: (a) => (a.valid ? fmtD(a.valid) : '<span class="muted">Sem data</span>') },
      { h: 'Estado', f: (a) => esc(a.state) +
        `<span class="cofre-validade-compacta">Validade: ${fmtD(a.valid) || 'sem data'}</span>` },
      ...(app.real ? [{ h: 'Credencial', f: (a) => a.segredo ? tone('Guardada', 'success', 'i-key') : (precisaCredencial(a) ? tone('Sem credencial', 'warning', 'st-ad') : '<span class="muted">Não aplicável</span>') }] : []),
      { h: 'Pedido', f: (a) => app.real && senhaVisivel(a) && podeRevelar()
        ? link(linkAcesso(a, 'detalhe'), 'Revelar', 'btn-sm btn-primary', 'i-eye')
        : acessoSolicitavel(a) ? link(linkAcesso(a, 'pedido'), 'Pedir acesso', 'btn-sm', 'i-eye')
        : '<span class="muted">Indisponível para este acesso</span>' }
    ], list, { label: 'Acessos', ...o }) + '</div>';
  }

  /* ---------- Mapa mensal (S08) ---------- */
  const isDueSoon = (cell) => cell.due && cell.due >= R.TODAY && cell.due <= new Date(R.TODAY.getTime() + 7 * 86400000) && !['ok', 'na', 'su'].includes(cell.st);
  const diaIso = d => d ? [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-') : '';
  function colunasMapa() {
    // As anuais só ocupam coluna no mês em que existem.
    return R.OBLIGATIONS.filter(o => app.map.obligation ? o.id === app.map.obligation : !app.map.hidden.has(o.id) && (!VISTAS_MAPA[app.map.vista]?.[1] || VISTAS_MAPA[app.map.vista][1].includes(o.id)) && (!o.meses || o.meses.includes(app.map.m)));
  }
  const celulaCorresponde = (cell) => { const f = app.map; return (!f.due || diaIso(cell.due) === f.due) && (!f.st || cell.shown === f.st) && (!f.soon || isDueSoon(cell)) && (!f.risk || ['at', 'ad'].includes(cell.shown)) && (!f.pv || !!cell.passouPorValidar); };
  function mapRows() {
    const f = app.map; const q = f.q.toLowerCase().replace(/\s/g, '');
    return periodo(f.y, f.m).filter((r) => {
      const c = r.client;
      if (q && !(c.name.toLowerCase().replace(/\s/g, '').includes(q) || c.nif.replace(/\s/g, '').includes(q))) return false;
      if (f.owner && c.tc !== f.owner && c.cc !== f.owner) return false;
      if (f.regime && c.regime !== f.regime) return false;
      const vis = colunasMapa().map(o => r.cells[o.id]).filter(cell => !f.due || diaIso(cell.due) === f.due);
      if ((f.obligation || f.due) && !vis.some(cell => cell.due)) return false;
      if (f.risk && !vis.some(x => x.shown === 'at' || x.shown === 'ad')) return false;
      if (f.soon && !vis.some(isDueSoon)) return false;
      if (f.pv && !vis.some((x) => x.passouPorValidar)) return false;
      if (f.st && !vis.some(x => x.shown === f.st)) return false;
      return true;
    });
  }
  function chipMapa(filtro, rotulo, valor) {
    return `<button type="button" class="filter-chip" data-action="map-remove-filter" data-filter="${filtro}" aria-label="Remover filtro: ${esc(rotulo)}">${esc(rotulo)}: ${esc(valor)}${ic('i-x', 'i-sm')}</button>`;
  }
  S['s08-mapa-mensal'] = (q) => {
    if (Object.keys(q).length) lerMapa(q);
    guardarMapaNaUrl();
    const f = app.map;
    const owners = app.real ? R.users.filter((u) => u.resp) : R.users.filter((u) => ['CC', 'TC'].includes(u.role));
    return page('Mapa mensal de obrigações', '',
      `${btn('Colunas', { icon: 'i-cols', action: 'map-cols', attrs: 'aria-haspopup="dialog"' })}${btn(app.density === 'compact' ? 'Densidade normal' : 'Densidade compacta', { action: 'density' })}${app.real ? btn('Exportar CSV', { icon: 'i-download', attrs: 'data-b="mapa-exportar" title="Descarrega as linhas visíveis, com os filtros atuais. Abre no Excel."' }) : btn('Exportar Excel', { icon: 'i-download', action: 'toast', attrs: 'data-msg="Exportação simulada."' })}`,
      `<div class="map-head">
        <div class="month-nav" role="group" aria-label="Mês de referência"><button type="button" data-action="month" data-d="-1" aria-label="Mês anterior">${ic('i-left')}</button><span class="m-label" aria-live="polite">${MONTHS[f.m]} ${f.y}</span><button type="button" data-action="month" data-d="1" aria-label="Mês seguinte">${ic('i-right')}</button></div>
        <button type="button" class="btn btn-sm" data-action="month-atual" ${f.y === referencia.y && f.m === referencia.m ? 'hidden' : ''}>Mês atual</button>
        <button type="button" class="btn btn-sm" data-ger="mes" hidden>Gerar este mês</button>
        <div class="seg map-vistas" role="group" aria-label="Vista do mapa">${Object.entries(VISTAS_MAPA).map(([id, [nome]]) => `<button type="button" data-action="map-vista" data-v="${id}" aria-pressed="${(f.vista || 'todas') === id}">${nome}</button>`).join('')}</div>
        <div class="map-progress" id="map-progress"></div>
      </div>
      <div class="toolbar">
        <span class="search-input">${ic('i-search', 'i-sm')}<input class="input" type="search" placeholder="Cliente ou NIF" aria-label="Pesquisar no mapa" data-map="q" value="${esc(f.q)}"></span>
        <select class="select" data-map="owner" aria-label="Responsável"><option value="">Toda a equipa</option>${owners.map((u) => `<option value="${u.id}" ${f.owner === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>
        <select class="select" data-map="regime" aria-label="Regime de IVA"><option value="">Todos os regimes</option><option value="mensal" ${f.regime === 'mensal' ? 'selected' : ''}>IVA mensal</option><option value="trimestral" ${f.regime === 'trimestral' ? 'selected' : ''}>IVA trimestral</option><option value="isento53" ${f.regime === 'isento53' ? 'selected' : ''}>Isento art. 53.º</option></select>
        <label class="check"><input type="checkbox" data-map="risk" ${f.risk ? 'checked' : ''}> Só com atraso ou impedimento</label>
        <span class="spacer"></span><span class="muted" id="map-count" aria-live="polite"></span>
        <details class="map-ajuda"><summary aria-label="Ajuda do mapa" title="Ajuda do mapa">?</summary><div><p id="map-count-scope">O progresso e os totais por estado contam todos os clientes da sua carteira, nas colunas visíveis, antes dos filtros de linhas.</p><p>Teclado: setas movem entre células, Enter abre o detalhe, Esc fecha.</p><p>${app.real ? 'Prazos legais ajustados a fins de semana e feriados nacionais.' : 'Prazos de demonstração, sem ajuste de feriados.'}</p></div></details>
      </div>
      ${f.obligation || f.due ? `<div class="filter-chips map-filter-chips" role="group" aria-label="Filtros de obrigação e prazo">
        ${f.obligation ? chipMapa('obligation', 'Obrigação', OB(f.obligation).name) : ''}
        ${f.due ? chipMapa('due', 'Prazo', f.due.split('-').reverse().join('/')) : ''}
      </div>` : ''}
      ${f.pv ? '<p class="filter-chip">Prazos já passados mas ainda por validar pelo gabinete (não contam como atraso)</p>' : ''}
      ${f.soon ? `<p class="filter-chip">Prazos de ${fmtDs(R.TODAY)} a ${fmtDs(new Date(R.TODAY.getTime() + 7 * 86400000))}</p>` : ''}
      <p class="map-hint">Deslize a tabela para ver mais obrigações. Toque numa célula para abrir o detalhe.</p>
      <div class="legend" id="map-legend" role="group" aria-label="Filtrar por estado" aria-describedby="map-count-scope"></div>
      <ul class="map-marcas" aria-label="Cantos das células">${UI.MARCAS_CELULA.map((mk) => `<li><i class="mk mk-${mk.id}" aria-hidden="true"></i>${mk.label}<span class="sr-only">: ${mk.canto}</span></li>`).join('')}</ul>
      <div id="map-table"></div><div id="map-faixa" class="map-faixa" aria-live="polite"></div><div id="bulk"></div>`);
  };
  // Texto do contexto do mapa (mês e filtros) para o botão «Voltar ao mapa»; o estado vive em app.map e não se perde ao navegar.
  function mapCtx() {
    const f = app.map; const parts = [MONTHS[f.m].toLowerCase() + ' ' + f.y];
    if (f.st) parts.push('estado ' + ST(f.st).label.toLowerCase());
    if (f.soon) parts.push('prazos próximos');
    if (f.pv) parts.push('prazos por validar');
    if (f.risk) parts.push('só atrasos e impedimentos');
    if (f.owner) parts.push(U(f.owner).name);
    if (f.regime) parts.push('regime ' + f.regime);
    if (f.obligation) parts.push(OB(f.obligation).short);
    if (f.q) parts.push('«' + f.q + '»');
    return parts.join(', ');
  }
  function renderMap() {
    if (!$('#map-table')) return;
    guardarMapaNaUrl();
    const f = app.map;
    const atual = $('[data-action="month-atual"]'); if (atual) atual.hidden = f.y === referencia.y && f.m === referencia.m;
    // Fora da janela da rotina diária, só o Administrador cria as obrigações do mês (B05).
    const gerar = $('[data-ger="mes"]'); if (gerar) gerar.hidden = !podeP('equipa.gerir') || periodos.get(chavePer(f.y, f.m))?.naJanela !== false;
    const pos = guardarPosicao() || lerPreferencia(mapPositionKey, {});
    const rows = mapRows();
    const cols = colunasMapa();
    const all = periodo(f.y, f.m);
    const n = {}; R.STATES.forEach((s) => (n[s.id] = 0));
    all.forEach((r) => cols.forEach((o) => n[r.cells[o.id].shown]++));
    const appl = Object.keys(n).filter((k) => k !== 'na').reduce((a, k) => a + n[k], 0);
    const pct = appl ? Math.round((n.ok / appl) * 100) : 0;
    $('#map-progress').innerHTML = `<span class="pct">${pct}%</span><span style="font-size:12px" class="muted">concluídas</span><div class="progress" role="progressbar" aria-label="Progresso do mês" aria-describedby="map-count-scope" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-valuetext="${n.ok} concluídas, ${n.su} submetidas, ${n.at} em atraso, de ${appl} aplicáveis"><span class="p-ok" style="width:${appl ? (n.ok / appl) * 100 : 0}%"></span><span class="p-su" style="width:${appl ? (n.su / appl) * 100 : 0}%"></span><span class="p-at" style="width:${appl ? (n.at / appl) * 100 : 0}%"></span></div><span style="font-size:12px" class="muted nowrap">${n.ok} concluídas, ${n.su} submetidas, ${n.at} em atraso, ${appl} aplicáveis</span>`;
    $('#map-legend').innerHTML = R.STATES.map((s) => `<button type="button" class="badge st-${s.id}" data-action="map-st" data-st="${s.id}" aria-pressed="${f.st === s.id}">${ic(s.icon)}${s.label}<span class="n">${n[s.id]}</span></button>`).join('') + (f.st || f.q || f.owner || f.regime || f.risk || f.soon || f.obligation || f.due ? btn('Limpar filtros', { cls: 'btn-sm btn-ghost', action: 'clear-filters' }) : '');
    $('#map-count').textContent = `${rows.length} de ${all.length} clientes`;
    if (!rows.length) { $('#map-table').innerHTML = `<div class="table-wrap vazia">${all.length ? stateBox('empty') : vazio('i-map', 'Ainda não há clientes no mapa', 'As obrigações aparecem aqui depois de existirem clientes na carteira.', podeEditarCliente() ? link('#/s05-novo-cliente', 'Adicionar cliente', 'btn-primary', 'i-plus') : '')}</div>`; renderBulk(); return; }
    const allSel = rows.every((r) => f.sel.has(r.client.id));
    const head = `<tr><th scope="col" class="sticky-col">${mapaEscreve() ? `<label class="check"><input type="checkbox" data-action="sel-all" ${allSel ? 'checked' : ''} aria-label="Selecionar todos os clientes visíveis"> Cliente</label>` : 'Cliente'}</th>${cols.map((o) => `<th scope="col" title="${esc(o.name)}">${esc(o.short)}<span class="oc">${o.ref} | ${o.ent}</span></th>`).join('')}</tr>`;
    const body = rows.map((r, ri) => {
      const c = r.client; const sel = f.sel.has(c.id);
      const ap = cols.filter((o) => r.cells[o.id].st !== 'na'); const done = ap.filter((o) => r.cells[o.id].st === 'ok').length;
      return `<tr aria-selected="${sel}"><th scope="row" class="sticky-col" style="font-weight:400"><div class="cli">${mapaEscreve() ? `<input type="checkbox" data-action="sel-row" data-id="${c.id}" ${sel ? 'checked' : ''} aria-label="Selecionar ${esc(c.name)}">` : ''}<span style="min-width:0"><a class="nm" href="${esc(url('s06-ficha-cliente', { ...mapParams(), id: c.id }))}" title="${esc(c.name)}">${esc(c.name)}</a><span class="meta">${c.nif} | ${U(c.tc).initials}</span></span><span class="rowprog" title="${done} de ${ap.length} concluídas">${done}/${ap.length}</span></div></th>${cols.map((o, ci) => {
        const cell = r.cells[o.id]; const s = ST(cell.shown);
        const match = celulaCorresponde(cell);
        // Cantos: sinais extra (atraso, impedimento, prazo por validar), ditos também no rótulo e na dica.
        const marcas = UI.marcasCelula(cell);
        const sinais = marcas.length ? 'Sinais: ' + marcas.map((mk) => mk.label).join(', ') : '';
        const dica = [sinais, impTxt(cell)].filter(Boolean).join('. ');
        const label = `${c.name}, ${o.short}: ${s.label}${cell.due ? ', prazo ' + fmtD(cell.due) : ''}${cell.decidir ? ', decidir se se mantém' : ''}${sinais ? '. ' + sinais : ''}${impTxt(cell) ? '. ' + impTxt(cell) : ''}`;
        const ph = cell.phases ? `<span class="ph" style="grid-template-columns:repeat(${cell.phases.length},1fr)" aria-hidden="true">${cell.phases.map((p) => `<i class="${p.done ? 'on' : ''}"></i>`).join('')}</span>` : '';
        return `<td class="cell ${match ? '' : 'cell-muted'}"><button type="button" class="cellbtn st-${s.id}" data-cell="${c.id}|${o.id}" data-r="${ri}" data-c="${ci}"${marcas.length ? ` data-marcas="${marcas.map((mk) => mk.id).join(' ')}"` : ''} tabindex="${ri === 0 && ci === 0 ? 0 : -1}" aria-label="${esc(label)}"${dica ? ` title="${esc(dica)}"` : ''} aria-haspopup="dialog">${ic(s.icon)}${s.code}<span class="nome" aria-hidden="true">${esc(s.label)}</span>${cell.due && cell.st !== 'ok' && cell.st !== 'na' ? `<span class="due">${fmtDs(cell.due)}</span>` : ''}${ph}${marcas.map((mk) => `<i class="mk mk-${mk.id}" aria-hidden="true"></i>`).join('')}</button></td>`;
      }).join('')}</tr>`;
    }).join('');
    // Poucas obrigações (ex.: filtro por uma): a tabela ocupa a largura e cada célula diz o estado por extenso.
    $('#map-table').innerHTML = `<div class="table-wrap map-wrap${cols.length <= 4 ? ' map-largo' : ''}${cols.length >= 9 ? ' map-denso' : ''}" data-pos="${esc(chavePosicao())}" role="region" tabindex="0" aria-label="Mapa de ${MONTHS[f.m]} ${f.y}"><table class="dt map" role="grid" aria-rowcount="${rows.length + 1}"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
    const tabela = $('.map-wrap');
    if (pos.key === tabela.dataset.pos) {
      tabela.scrollTop = pos.top;
      tabela.scrollLeft = pos.left;
    }
    renderBulk();
  }
  function faixaCelula(b) {
    const alvo = $('#map-faixa'); if (!alvo) return;
    const [cid, oid] = b.dataset.cell.split('|'); const row = periodo(app.map.y, app.map.m).find(r => r.client.id === cid); const o = OB(oid);
    if (!row || !o) return; const cell = row.cells[oid]; const c = row.client; const s = ST(cell.shown);
    const resp = [...new Set([c.tc, c.cc])].filter(Boolean).map(id => U(id)?.name).filter(Boolean).join(', ') || 'Sem responsável';
    alvo.innerHTML = `<span class="badge st-${s.id}">${ic(s.icon)}${esc(s.label)}</span><strong>${esc(c.name)}</strong><span>${esc(o.name)}</span><span>Prazo: ${cell.due ? fmtD(cell.due) : 'sem prazo'}</span><span>Entidade: ${esc(o.ent || '')}</span><span>Responsável: ${esc(resp)}</span>${impTxt(cell) ? '<span>' + esc(impTxt(cell)) + '</span>' : ''}${link(linkObrigacao(cid, oid), 'Abrir obrigação', 'btn-sm')}`;
  }
  function chavePosicao() {
    return app.role + ':' + linkMapa();
  }
  function guardarPosicao() {
    const tabela = $('.map-wrap');
    if (!tabela) return null;
    const pos = { key: tabela.dataset.pos, left: tabela.scrollLeft, top: tabela.scrollTop, page: window.scrollY };
    guardarPreferencia(mapPositionKey, pos);
    return pos;
  }
  function renderBulk() {
    const f = app.map; const el = $('#bulk'); if (!el) return;
    if (!f.sel.size || !mapaEscreve()) { el.innerHTML = ''; return; }
    const cols = colunasMapa();
    el.innerHTML = `<div class="bulkbar" role="region" aria-label="Ação em lote"><strong>${f.sel.size} ${f.sel.size === 1 ? 'cliente selecionado' : 'clientes selecionados'}</strong>
      <label class="sr-only" for="b-ob">Obrigação</label><select class="select" id="b-ob">${cols.map((o) => `<option value="${o.id}">${esc(o.short)}</option>`).join('')}</select>
      <label class="sr-only" for="b-st">Novo estado</label><select class="select" id="b-st">${R.STATES.filter((s) => s.id !== 'na').map((s) => `<option value="${s.id}" ${roleBlocks(s.id) ? 'disabled' : ''}>${s.label}${roleBlocks(s.id) ? ' (sem permissão)' : ''}</option>`).join('')}</select>
      <label class="sr-only" for="b-ev">Evidência</label><input class="input" id="b-ev" placeholder="Evidência (obrigatória para Submetida)" style="width:240px">
      <label class="sr-only" for="b-motivo">Motivo</label><input class="input" id="b-motivo" placeholder="Motivo da alteração" maxlength="500">
      ${btn('Aplicar', { cls: 'btn-primary', action: 'bulk-apply' })}${btn('Limpar seleção', { cls: 'btn-ghost', action: 'bulk-clear' })}</div>`;
  }
  function roleBlocks(st) {
    return !ALL.includes(app.role);
  }
  function openCellPop(btnEl) {
    closePop();
    guardarPosicao();
    const [cid, oid] = btnEl.dataset.cell.split('|');
    const row = periodo(app.map.y, app.map.m).find((r) => r.client.id === cid);
    const cell = row.cells[oid]; const ob = OB(oid); const c = row.client;
    const next = fluxo.pronto && mapaEscreve() ? destino(cell) : [];
    const eventos = eventosDaCelula(app.map.y, app.map.m, cid, oid);
    const pedidoDoc = (app.real ? bPode() : podeOrganizar()) && cell.trava
      ? btn('Pedir documentos', { cls: 'btn-sm', action: 'pedido-da-celula', attrs: 'data-id="' + cid + '" data-ob="' + oid + '"' }) : '';
    const pop = document.createElement('div');
    pop.className = 'popover contexto-mapa'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', `${c.name}, ${ob.short}`);
    pop.innerHTML = `<div class="popover-head"><div class="t"><strong>${esc(ob.name)}</strong><div class="muted" style="font-size:12px">${esc(c.name)} | ${ob.ref} | ${MONTHS[app.map.m]} ${app.map.y}</div></div><button type="button" class="btn btn-ghost btn-icon btn-sm" data-action="pop-close" aria-label="Fechar">${ic('i-x', 'i-sm')}</button></div>
      <div class="popover-body">${cellBadge(cell)}
      ${cell.st === 'na' ? '<p class="mt-2 muted">Esta obrigação não se aplica ao enquadramento deste cliente no período.</p>' : `
        <dl class="dl mt-2" style="grid-template-columns:110px 1fr"><dt>Prazo legal</dt><dd>${fmtD(cell.due)}</dd><dt>Prazo interno</dt><dd>${fmtD(cell.internal)}</dd><dt>Responsável</dt><dd>${avatar(cell.owner, true)}</dd><dt>Evidência</dt><dd>${cell.evid ? `${ic('i-paperclip', 'i-sm')} ${esc(cell.evid)}` : '<span class="muted">Sem evidência</span>'}</dd>${cell.note ? `<dt>Nota</dt><dd>${esc(cell.note)}</dd>` : ''}</dl>
        ${(cell.imp || []).length || app.real && cell.decidir ? `<ul class="checklist">${(cell.imp || []).map((i) => `<li>${ic('i-lock', 'i-sm')}<span>${esc(impItem(i))}</span></li>`).join('')}${cell.decidir ? `<li>${ic('i-alert', 'i-sm')}<span>${esc(cell.decidir)}</span></li>` : ''}</ul>` : ''}
        <ul class="phase-list" aria-label="Fases">${cell.phases.map((p) => `<li class="${p.done ? 'on' : ''}"><strong>${p.label}</strong>${p.done ? 'Feita' : 'Por fazer'}</li>`).join('')}</ul>
        ${next.length ? `<div class="field"><label for="pop-st">Mudar estado para</label><select class="select" id="pop-st"><option value="" selected disabled>Escolher o novo estado…</option>${next.map((s) => `<option value="${s}" ${roleBlocks(s) ? 'disabled' : ''}>${ST(s).label}${roleBlocks(s) ? ' (sem permissão)' : ''}</option>`).join('')}</select></div><div class="field" id="pop-ev-f"><label for="pop-ev">Evidência (obrigatória para Submetida)</label><input class="input" id="pop-ev" maxlength="200" placeholder="ex.: REF-2026-001"></div><div class="field"><label for="pop-motivo">Motivo da alteração</label><input class="input" id="pop-motivo" maxlength="500"></div>` : `<p class="muted">${mapaEscreve() ? 'Sem transições disponíveis a partir deste estado.' : 'O seu cargo tem acesso só de leitura: consulta sem alterar.'}</p>`}`}
      ${eventos.length ? panel('Histórico recente', timeline(eventos.slice(-3).reverse().map(entradaHistorico))) : ''}
      ${cell.evid ? '<p>Referência de documento: ' + esc(cell.evid) + '</p>' : ''}
      </div><div class="popover-foot">${pedidoDoc}${podeImpedir(cell) ? btn('Impedimento', { cls: 'btn-sm', attrs: `data-imp="novo" ${attrsCel(app.map.y, app.map.m, cid, oid)}` }) : ''}<a class="btn btn-sm" href="${esc(linkObrigacao(cid, oid))}">${ic('i-history', 'i-sm')}Histórico e detalhe</a>${next.length && cell.st !== 'na' ? btn('Aplicar', { cls: 'btn-primary btn-sm', action: 'pop-apply' }) : ''}</div>`;
    document.body.appendChild(pop);


    pop._origin = btnEl; app.pop = pop;
    trap(pop);
    ($('#pop-st', pop) || $('button', pop)).focus();
    pop.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closePop(true); } });
    const applyBtn = $('[data-action="pop-apply"]', pop);
    if (applyBtn) applyBtn.addEventListener('click', async () => {
      const st = $('#pop-st', pop).value;
      if (!st) { $('#pop-st', pop).setAttribute('aria-invalid', 'true'); $('#pop-st', pop).focus(); return; }
      const eventos = await gravar([pedido(cid, oid, cell, st, {
        evid: $('#pop-ev', pop).value, motivo: $('#pop-motivo', pop).value
      })]);
      if (!eventos) return;
      closePop(); renderMap(); pulse(cid, oid);
      oferecerAnulacao(eventos, c.name + ': ' + ST(st).label + '.');
    });
  }
  function pulse(cid, oid) { const b = $(`[data-cell="${cid}|${oid}"]`); if (b) { b.classList.add('pulse'); b.focus({ preventScroll: true }); } }
  function closePop(refocus) { if (app.pop) { const o = app.pop._origin; app.pop.remove(); app.pop = null; if (refocus && o && document.contains(o)) o.focus(); } }

  /* ---------- Detalhe da obrigação (S09) ---------- */
  S['s09-detalhe-obrigacao'] = (q) => {
    if (q.y !== undefined) lerMapa(q);
    const p = obrigacaoPartes(app.map.y, app.map.m, q.c || 'C002', q.o || 'ivad');
    const back = link(linkMapa(), 'Voltar ao mapa de ' + mapCtx(), '', 'i-left');
    if (!p) return page('Obrigação indisponível', '', back, '');
    const retornoTrabalho = q.origem === 'trabalho' ? link(url('meu-trabalho', { f: q.f || 'todas', a: q.a || 'eu' }), 'Voltar ao meu trabalho') : '';
    const ficha = '<a href="' + esc(url('s06-ficha-cliente', { ...mapParams(), id: p.c.id })) + '">' + esc(p.c.name) + '</a>';
    return page(p.ob.name, ficha + ' | ' + p.sub, retornoTrabalho + back + link(url('s06-ficha-cliente', { ...mapParams(), id: p.c.id }), 'Abrir ficha do cliente', '', 'i-user'),
      '<div class="grid g-main-side"><div class="grid">' + p.principal + '</div><div class="grid">' + p.lateral + '</div></div>');
  };
  /* Partes do detalhe de uma obrigação: a página própria e o posto de trabalho (O meu trabalho) montam-nas da mesma forma.
     Os formulários levam o período, para gravarem na obrigação certa fora do Mapa. */
  function obrigacaoPartes(y, m, cid, oid) {
    const period = MONTHS[m].toLowerCase() + ' de ' + y;
    const row = periodo(y, m).find(r => r.client.id === cid);
    const ob = OB(oid);
    if (!row || !ob || !row.cells[oid]) return null;
    const c = row.client;
    const cell = row.cells[oid];
    const hist = eventosDaCelula(y, m, cid, oid);
    const next = mapaEscreve() ? destino(cell) : [];
    const editar = fluxo.pronto && ALL.includes(app.role) && mapaEscreve();
    const form = (tipo, fields, label) => '<form data-acao-obrigacao="' + tipo + '" data-c="' + cid + '" data-o="' + oid + '" data-y="' + y + '" data-m="' + m + '">' + fields + '<button class="btn btn-primary" type="submit">' + label + '</button></form>';
    const estados = next.map(st => '<option value="' + st + '">' + esc(ST(st).label) + '</option>').join('');
    const mudar = editar && next.length ? panel('Atualizar obrigação', form('estado',
      '<div class="field"><label for="ob-st">Novo estado</label><select class="select" name="st" id="ob-st" required><option value="">Escolher estado</option>' + estados +
      '</select></div><div class="field"><label for="ob-ref">Número do comprovativo</label><input class="input" id="ob-ref" name="evid" maxlength="200"></div>' +
      '<div class="field"><label for="ob-motivo">Motivo da alteração</label><textarea class="input" id="ob-motivo" name="motivo" maxlength="500"></textarea></div>',
      'Guardar estado')) : panel('Atualizar obrigação', '<p>' + (fluxo.pronto ? 'Não existem transições disponíveis para este perfil e estado.' : 'Servidor local indisponível. Volte a carregar a página.') + '</p>');
    const fases = cell.due
      ? '<ul class="phase-list">' + cell.phases.filter(p => p.done !== null).map(p => '<li class="' + (p.done ? 'on' : '') + '"><strong>' + esc(p.label) + '</strong>' + esc(p.value) + '</li>').join('') +
        '</ul><dl class="dl mt-4"><dt>Etapa do trabalho</dt><dd>' + badge(cell.st) + '</dd><dt>Prazo legal</dt><dd>' + fmtD(cell.due) + (cell.shown === 'at' && diasAte(cell.due) < 0 ? ' ' + tone('há ' + plural(-diasAte(cell.due), 'dia', 'dias'), 'danger') : '') + '</dd><dt>Prazo interno</dt><dd>' + fmtD(cell.internal) + '</dd><dt>Responsável</dt><dd>' + avatar(cell.owner, true) + '</dd></dl>'
      : '<p>Esta obrigação não se aplica ao enquadramento do cliente neste período.</p>';
    const comentario = editar && cell.due ? form('comentario',
      '<div class="field"><label for="cm">Novo comentário</label><textarea class="input" id="cm" name="comentario" maxlength="500" required></textarea></div>', 'Comentar') : '';
    // Peças soltas: a página segue a ordem do processo; o posto põe primeiro o que se faz agora (a ação) e no fim o que é consulta.
    const nHist = hist.length;
    const pecas = { evidT: 'Evidência' + (cell.evid ? '' : ' <span class="muted">· sem comprovativo</span>'), evidC: cell.evid ? '<p>' + esc(cell.evid) + '</p>' : '<p>Sem número de comprovativo.</p>',
      histT: 'Histórico' + (nHist ? ` <span class="muted">· ${nHist}</span>` : ''), histC: nHist ? timeline(hist.slice().reverse().map(entradaHistorico)) : '<p>Sem alterações registadas neste período.</p>',
      decidir: painelDecidir(y, m, cid, oid, cell), fases: panel('Fases e prazos', fases), imp: painelImpedimentos(y, m, cid, oid, cell),
      evid: panel('Evidência', cell.evid ? '<p>' + esc(cell.evid) + '</p>' : '<p>Sem referência de comprovativo.</p>'), mudar,
      hist: panel('Histórico da obrigação', hist.length ? timeline(hist.slice().reverse().map(entradaHistorico)) : '<p>Sem alterações registadas neste período.</p>'),
      coment: comentario ? panel('Comentários', comentario) : '', tarefas: aTarefasLigadas(y, m, cid, oid, cell), pedidos: bPedidosLigados(y, m, cid, oid, cell) };
    return { ob, c, cell, period, pecas, sub: ob.ref + ' | Referência: ' + period + ' | ' + cellBadge(cell),
      principal: pecas.decidir + pecas.fases + pecas.imp + pecas.evid + pecas.mudar,
      lateral: pecas.hist + pecas.coment + pecas.tarefas + pecas.pedidos };
  }
  // B22: tarefas ligadas a esta obrigação e criação de uma tarefa já ligada.
  function aTarefasLigadas(y, m, cid, oid, cell) {
    if (!app.real || !cell.due) return '';
    const id = aObrId({ y, m, c: cid, o: oid });
    const ligadas = tarefasVisiveis().filter((t) => t.obrigacao === id);
    const criar = podeOrganizar() && podeP('tarefas.criar') ? btn('Criar tarefa ligada', { cls: 'btn-sm', icon: 'i-plus', attrs: `data-a-nova-ligada="${esc(id)}" data-y="${y}" data-m="${m}" data-c="${esc(cid)}" data-o="${esc(oid)}"` }) : '';
    return panel('Tarefas ligadas', ligadas.length ? `<ul class="checklist">${ligadas.map((t) => `<li>${tone(t.col, aTom(t.col))}<span style="flex:1"><a href="#/s13-detalhe-tarefa?id=${esc(t.id)}">${esc(t.title)}</a><span class="sub"> ${esc(U(t.owner).name)}, ${fmtD(t.due)}</span></span></li>`).join('')}</ul>` : '<p class="muted">Sem tarefas ligadas a esta obrigação.</p>', criar);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a-nova-ligada]'); if (!b) return;
    abrirNovaTarefa(b.dataset.c, { y: Number(b.dataset.y), m: Number(b.dataset.m), c: b.dataset.c, o: b.dataset.o });
  });

  /* ---------- Motor de obrigações (S10) ---------- */
  S.motor = () => page('Motor de obrigações', 'Regras versionadas por vigência. Nenhuma regra entra em produção sem validação por um contabilista certificado diferente de quem a propôs.', btn('Nova regra', { cls: 'btn-primary', icon: 'i-plus', action: 'toast', attrs: 'data-msg="Editor de regra simulado."' }),
    `<div class="alert a-warn">${ic('i-alert')}<p>Regras ilustrativas baseadas em FISCAL_OBLIGATIONS_RESEARCH.md. Prazos marcados [Por validar] nesse documento não devem ser usados em produção.</p></div><div class="mt-4">${table([
      { h: 'Obrigação', f: (o) => `<strong>${esc(o.name)}</strong><div class="sub">${o.ref} | ${o.ent}</div>` },
      { h: 'Condição de aplicação', f: (o) => esc({ efat: 'Pratica operações sujeitas a IVA', ivad: 'Regime normal (mensal ou trimestral)', ivap: 'Imposto a entregar', recap: 'Operações intracomunitárias', dmr: 'Trabalhadores dependentes', ret: 'Retenções na fonte', ssdr: 'Entidade empregadora', ssp: 'Entidade empregadora', dmis: 'Atos sujeitos a selo', m30: 'Pagamentos a não residentes', fecho: 'Contabilidade organizada' }[o.id]) },
      { h: 'Prazo legal', f: (o) => o.due[1] === 0 ? 'Fim do ' + o.due[0] + '.º mês seguinte' : `Dia ${o.due[1]} de M+${o.due[0]}` },
      { h: 'Prazo interno', f: () => 'Legal menos 3 dias' },
      { h: 'Fases', f: (o) => o.phases.map((p) => R.PHASE_LABEL[p]).join(', ') },
      { h: 'Versão', f: (o, i) => 'v2' },
      { h: 'Vigência', f: () => 'desde 01/01/2026' },
      { h: 'Validação', f: (o) => (['m30', 'dmis'].includes(o.id) ? tone('Por validar', 'warning', 'st-ad') : tone('Validada por CC', 'success', 'i-check')) },
      { h: '<span class="sr-only">Ações</span>', f: (o) => btn('Versões', { cls: 'btn-sm', action: 'rule-versions', attrs: `data-id="${o.id}"` }) }
    ], R.OBLIGATIONS, { sticky: true, label: 'Regras do motor' })}</div>`);

  /* ---------- Regras fiscais: confirmação única dos prazos ---------- */
  const regrasPorValidar = () => (regrasFiscais || []).filter((r) => r.confirmado && !r.parada && r.estado !== 'validada');
  function avisoRegras() {
    return ''; // Regras confirmadas pelo gabinete (RD-REGRAS): o aviso de validação já não se aplica.
  }
  S['regras-fiscais'] = () => {
    if (!app.real) return S.motor();
    const titulo = 'Regras fiscais';
    if (!regrasFiscais) return page(titulo, '', '', `<div class="panel">${stateBox('error', { title: 'Não foi possível carregar as regras', text: 'O servidor não respondeu. Tente novamente.', actions: btn('Tentar novamente', { cls: 'btn-primary', icon: 'i-refresh', action: 'recarregar-dados' }) })}</div>`);
    const pode = UI.validaRegras(app.perm);
    const porValidar = regrasPorValidar(), validadas = regrasFiscais.filter((r) => r.estado === 'validada' && !r.parada), paradas = regrasFiscais.filter((r) => r.parada), semData = regrasFiscais.filter((r) => !r.confirmado);
    const linha = (r) => {
      const sel = pode && r.confirmado && !r.parada && r.estado !== 'validada';
      const texto = `<span class="rf-nome">${esc(r.nome)}</span><span class="muted">${esc(r.aplica[0].toUpperCase() + r.aplica.slice(1))}</span>`;
      return `<li class="rf-row">${sel ? `<label class="rf-id check"><input type="checkbox" data-regra="${esc(r.id)}"><span>${texto}</span></label>` : `<span class="rf-id"><span>${texto}</span></span>`}
        <span class="rf-prazo"><b>${esc(UI.prazoRegra(r, OB(r.id)?.meses))}</b>${r.duvida && r.estado !== 'validada' ? `<span class="rf-duvida">${ic('i-alert', 'i-sm')}${esc(r.duvida)}</span>` : ''}</span>
        <span class="rf-fonte muted">${r.estado === 'validada' ? `Validada por ${esc(r.validadoPor)} em ${fmtD(new Date(r.validadoEm))}${r.nota ? '. ' + esc(r.nota) : ''}` : esc(r.fonte)}</span></li>`;
    };
    const grupo = (t, sub, l, acao) => l.length ? `<section class="rf-grupo"><div class="rf-cab"><div><h2>${esc(t)} (${l.length})</h2><p class="muted">${esc(sub)}</p></div>${acao || ''}</div><ul class="rf-lista">${l.map(linha).join('')}</ul></section>` : '';
    return page(titulo, 'Confirme cada prazo uma vez, com o contabilista certificado. Se estiver errado, não o valide: peça a correção da regra.', '',
      (porValidar.length ? '' : `<div class="alert a-success mb-2">${ic('i-check')}<p>Todas as regras em uso estão validadas.</p></div>`) +
      superficie('', '<div class="rf-grupos" role="region" aria-label="Regras fiscais" tabindex="0">' + grupo('Por validar', pode ? 'Já criam prazos na agenda. Selecione as que o contabilista confirmou.' : 'Já criam prazos na agenda. Para as validar, o seu cargo precisa dessa permissão.', porValidar,
        pode ? btn('Validar selecionadas', { cls: 'btn-primary', icon: 'i-check', action: 'regras-validar', attrs: 'disabled' }) : '') +
      grupo('Sem data confirmada', 'Não criam prazos na agenda. Controle estas obrigações fora do ERP.', semData) +
      grupo('Validadas', 'Só voltam a pedir confirmação se a regra mudar.', validadas) +
      grupo('Fora da agenda', 'Deixaram de criar prazos. Os registos antigos mantêm-se.', paradas) + '</div>') + '<p class="muted rf-nota">Fins de semana e feriados nacionais passam para o dia útil seguinte.</p>');
  };
  const regrasMarcadas = () => $$('[data-regra]:checked').map((c) => c.dataset.regra);
  document.addEventListener('change', (e) => {
    if (!e.target.matches('[data-regra]')) return;
    const b = $('[data-action="regras-validar"]'); if (b) b.disabled = !regrasMarcadas().length;
  });
  function abrirValidacaoRegras() {
    const ids = regrasMarcadas(); if (!ids.length) return;
    const escolhidas = regrasFiscais.filter((r) => ids.includes(r.id));
    openLayer('modal', 'Validar regras fiscais', `<form id="regras-form" data-regras-form="${esc(ids.join(','))}"><p>Confirma que estes prazos estão certos?</p>
      <ul class="rf-conf">${escolhidas.map((r) => `<li><b>${esc(r.nome)}</b><br>${esc(UI.prazoRegra(r, OB(r.id)?.meses))}</li>`).join('')}</ul>
      <div class="field"><label for="rf-nota">Quem confirmou (opcional)</label><input class="input" id="rf-nota" name="nota" maxlength="300" autocomplete="off" aria-describedby="rf-ajuda"><span class="sub" id="rf-ajuda">Por exemplo, o nome do contabilista certificado.</span></div>
      <p class="muted">Fica registado com o seu nome e a data. Não se pode anular.</p><p role="alert" data-regras-erro></p></form>`,
      `${btn('Cancelar', { action: 'close-layer' })}<button type="submit" class="btn btn-primary" form="regras-form">Validar</button>`);
  }
  /* D6: erros dos campos obrigatórios no próprio formulário (em vez do balão nativo do browser).
     O evento `invalid` não borbulha: captura-se no documento, mostra-se a mensagem junto ao campo e foca-se o primeiro inválido. */
  const textoInvalido = (el) => {
    const v = el.validity;
    if (v.valueMissing) return el.type === 'checkbox' || el.type === 'radio' ? 'Marque esta opção para continuar.' : el.tagName === 'SELECT' ? 'Escolha uma opção.' : 'Preencha este campo.';
    if (v.typeMismatch || v.patternMismatch || v.badInput) return 'Valor inválido. ' + (el.title || 'Confirme o formato.');
    if (v.rangeUnderflow || v.rangeOverflow) return 'Valor fora do intervalo permitido' + (el.min || el.max ? ' (' + (el.min || '…') + ' a ' + (el.max || '…') + ').' : '.');
    if (v.tooShort || v.tooLong) return 'Comprimento fora do permitido.';
    return el.validationMessage || 'Valor inválido.';
  };
  document.addEventListener('invalid', (e) => {
    const el = e.target; const form = el.form; if (!form || form.noValidate) return;
    e.preventDefault();
    if (!el.id) el.id = 'cmp-' + Math.random().toString(36).slice(2, 8);
    let msg = document.getElementById(el.id + '-erro');
    if (!msg) { msg = document.createElement('span'); msg.className = 'campo-erro'; msg.id = el.id + '-erro'; msg.setAttribute('role', 'alert'); el.insertAdjacentElement('afterend', msg); }
    msg.textContent = textoInvalido(el);
    el.setAttribute('aria-invalid', 'true');
    const d = (el.getAttribute('aria-describedby') || '').split(' ').filter(Boolean); if (!d.includes(msg.id)) el.setAttribute('aria-describedby', [...d, msg.id].join(' '));
    if (!form.dataset.invalidoFocado) { form.dataset.invalidoFocado = '1'; el.focus(); el.scrollIntoView?.({ block: 'center' }); setTimeout(() => { delete form.dataset.invalidoFocado; }, 0); }
    const limpar = () => { if (el.validity.valid) { el.removeAttribute('aria-invalid'); msg.remove(); el.removeEventListener('input', limpar); el.removeEventListener('change', limpar); } };
    el.addEventListener('input', limpar); el.addEventListener('change', limpar);
  }, true);
  document.addEventListener('submit', async (e) => {
    const form = e.target; if (!form.matches('[data-regras-form]')) return;
    e.preventDefault();
    const botao = $('[form="regras-form"]'); if (!botao || botao.disabled) return;
    botao.disabled = true; const ids = form.dataset.regrasForm.split(','); const nota = form.elements.nota.value;
    try {
      for (const id of ids) {
        const nova = await pedir('obrigacoes/regras/validar', { id, nota });
        regrasFiscais = regrasFiscais.map((r) => (r.id === id ? nova : r));
      }
      render(); toast(ids.length === 1 ? 'Regra validada.' : ids.length + ' regras validadas.');
    } catch (x) {
      // O que já ficou validado sai da lista; repetir só tenta as que faltam.
      const faltam = ids.filter((id) => regrasFiscais.find((r) => r.id === id)?.estado !== 'validada');
      form.dataset.regrasForm = faltam.join(',');
      $('[data-regras-erro]', form).textContent = (x.status ? x.message : 'Servidor indisponível.') + ` Falta validar: ${faltam.length}.`; botao.disabled = false;
    }
  });

  /* ---------- Calendário fiscal (S11) ---------- */
  S['s10-calendario-fiscal'] = () => {
    const y = R.TODAY.getFullYear(), m = R.TODAY.getMonth(); const first = new Date(y, m, 1); const start = (first.getDay() + 6) % 7; const days = new Date(y, m + 1, 0).getDate();
    const ev = {}; // eventos por dia: agrega as obrigações dos períodos carregados com prazo neste mês
    refPeriodos().forEach(([yy, mm]) => aSemFecho(periodo(yy, mm)).forEach((r) => Object.entries(r.cells).forEach(([oid, c]) => {
      if (!c.due || c.due.getMonth() !== m || c.due.getFullYear() !== y) return;
      const d = c.due.getDate();
      ev[d] ||= {};
      const item = ev[d][oid + ':' + mm] ||= { oid, y: yy, m: mm, due: diaIso(c.due), n: 0 };
      item.n++;
    })));
    let cells = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d) => `<div class="dow" aria-hidden="true">${d}</div>`).join('');
    for (let i = 0; i < start; i++) cells += '<div class="day off" aria-hidden="true"></div>';
    for (let d = 1; d <= days; d++) {
      const list = Object.values(ev[d] || {});
      const hojeAqui = d === R.TODAY.getDate();
      cells += `<div class="day ${hojeAqui ? 'today' : ''}" role="group" aria-label="${d} de ${MONTHS[m].toLowerCase()}${hojeAqui ? ', hoje' : ''}${list.length ? ', ' + plural(list.length, 'prazo', 'prazos') : ''}"><span class="dn">${d}${hojeAqui ? ' <span class="muted" style="font-weight:400">hoje</span>' : ''}</span>${list.map(({ oid, n, y, m, due }) => `<a class="ev ${OB(oid).phases.includes('pag') && !OB(oid).phases.includes('sub') ? 'pay' : ''}" href="${esc(url('s08-mapa-mensal', { y, m, obligation: oid, due }))}" title="${esc(OB(oid).name)}">${esc(OB(oid).short)}: ${plural(n, 'cliente', 'clientes')}</a>`).join('')}</div>`;
    }
    const tail = (7 - ((start + days) % 7)) % 7; for (let i = 0; i < tail; i++) cells += '<div class="day off" aria-hidden="true"></div>';
    const proximos = Object.entries(ev).sort((x, y) => x[0] - y[0]).flatMap(([d, o]) => Object.values(o).map((it) => ({ d: Number(d), ...it })));
    const proximosPrazos = `<aside class="panel cal-prox" aria-label="Próximos prazos"><h2 class="cal-prox-t">Prazos do mês</h2>${proximos.length ? '<ul>' + proximos.map(({ d, oid, n, y, m, due }) => `<li><a href="${esc(url('s08-mapa-mensal', { y, m, obligation: oid, due }))}"><b>${due.slice(8)}/${due.slice(5, 7)}</b> <span>${esc(OB(oid).name)}</span> <small>${plural(n, 'cliente', 'clientes')}</small></a></li>`).join('') + '</ul>' : '<p class="muted">Sem prazos neste mês.</p>'}<p class="muted cal-prox-n">Prazos ajustados a fins de semana e feriados nacionais.</p></aside>`;
    const vazioCal = app.real && !carteiraVisivel().length ? `<div class="alert a-info mt-2">${ic('i-info')}<p>${semClientesTexto()}</p></div>` : '';
    return page('Agenda fiscal', `${MONTHS[m]} de ${y}`, app.real ? '' : `${btn('Exportar iCal', { icon: 'i-download', action: 'toast', attrs: 'data-msg="Exportação iCal simulada."' })}`,
      vazioCal + avisoRegras() +
      `<div class="toolbar"><span class="chip"><span style="width:10px;height:10px;background:var(--petrol-700);display:inline-block;border-radius:2px"></span> Declaração</span><span class="chip"><span style="width:10px;height:10px;background:var(--rd-gold-700);display:inline-block;border-radius:2px"></span> Pagamento</span><span class="muted">${app.real ? 'Prazos ajustados a fins de semana e feriados nacionais.' : 'Sem ajuste de fins de semana e feriados neste protótipo.'}</span></div><div class="cal-corpo"><div class="cal">${cells}</div>${proximosPrazos}</div>`);
  };

  /* ---------- Tarefas (S12) ---------- */
  const empresasTarefa = t => t.clients || [t.client];
  const nomesTarefa = t => empresasTarefa(t).map(id => C(id)?.name).filter(Boolean).join(' · ');
  const tarefasVisiveis = () => [
    ...(fluxo.tarefas || []).map(t => ({ ...t,
      due: new Date(t.due + 'T00:00:00'),
      est: 0, checklist: [0, 0], recurring: false })),
    ...R.tasks.filter(filtroCarteira)
  ];
  // Em modo real segue worker/tarefas.mjs: SG e AF alteram todas; CC e TC só as suas (responsável ou autor).
  const podeAlterarTarefa = (t) => t.persisted && podeOrganizar() && (app.real
    ? podeP('tarefas.editar') && (podeP('tarefas.editar_todas') || t.owner === ME() || t.author === ME())
    : GESTAO.includes(app.role) || t.owner === ME() || t.author === ME());

  function abrirNovaTarefa(idCliente, obr) {
    if (!podeNovaTarefa() || !fluxo.pronto) return;
    const clientes = carteiraVisivel();
    if (!clientes.length) {
      toast('A carteira não tem clientes disponíveis.', { error: true });
      return;
    }
    const etiqueta = (c) => c.name + ' (NIF ' + c.nif + ')';
    const inicial = clientes.find(c => c.id === idCliente);
    // Criada a partir de uma obrigação (S09): fica ligada a ela e o cliente não muda.
    const ligada = obr && inicial ? `<input type="hidden" name="obrigacao" value="${esc(aObrId(obr))}"><p class="muted">Ligada à obrigação ${esc(aObrRotulo(obr))}.</p>` : '';
    openLayer('drawer', ligada ? 'Nova tarefa ligada à obrigação' : 'Nova tarefa avulsa', `<form id="tarefa-avulsa" data-tarefa-avulsa="${crypto.randomUUID()}">${ligada}
      <div class="field"><label for="ta-titulo">Título</label><input id="ta-titulo" class="input" name="title" maxlength="120" required></div>
      <div class="field"><label for="ta-cliente">Empresa principal</label><input id="ta-cliente" class="input" name="cliente" list="ta-clientes" value="${esc(inicial ? etiqueta(inicial) : '')}" placeholder="Pesquise pelo nome" required ${ligada ? 'readonly' : ''}><datalist id="ta-clientes">${clientes.map(c => `<option value="${esc(etiqueta(c))}"></option>`).join('')}</datalist></div>
      <details class="field"><summary style="cursor:pointer">+ Adicionar empresas <span id="ta-total"></span></summary>
        <input type="search" class="input" id="ta-busca" placeholder="Pesquisar empresa ou NIF" aria-label="Pesquisar outras empresas">
        <div style="max-height:180px;overflow:auto">${clientes.map(c => `<label class="check" style="padding:6px"><input type="checkbox" name="empresaExtra" value="${esc(c.id)}"> ${esc(etiqueta(c))}</label>`).join('')}</div>
      </details>
      <div class="field"><label for="ta-responsavel">Responsável</label><select class="select" id="ta-responsavel" name="owner" required></select></div>
      <div class="field"><label for="ta-prazo">Prazo</label><input id="ta-prazo" class="input" name="due" type="date" required></div>
      <div class="field"><label for="ta-prioridade">Prioridade</label><select id="ta-prioridade" class="select" name="priority"><option>Baixa</option><option selected>Normal</option><option>Alta</option></select></div>
      <p class="muted">Uma tarefa para todas as empresas selecionadas. As horas e a obrigação ficam na empresa principal.${app.real ? '' : ' Os exemplos de recorrência continuam disponíveis nas tarefas de demonstração.'}</p>
      <p role="alert" class="erro-tarefa" data-tarefa-erro></p>
      </form>`, `${btn('Cancelar', { action: 'close-layer' })}<button type="submit" class="btn btn-primary" form="tarefa-avulsa">Criar tarefa</button>`, () => {
        const input = $('#ta-cliente');
        const select = $('#ta-responsavel');
        const checks = [...input.form.querySelectorAll('[name="empresaExtra"]')];
        const busca = $('#ta-busca');
        const preencher = () => {
          const c = clientes.find(item => etiqueta(item) === input.value);
          // RC2: texto escrito que não é um cliente da lista entra no resumo de erros como «Cliente».
          if (!input.readOnly) input.setCustomValidity(input.value.trim() && !c ? 'escolha um cliente da lista.' : '');
          const anterior = select.value;
          for (const el of checks) {
            el.disabled = el.value === c?.id;
            if (el.disabled) el.checked = false;
            el.parentElement.style.display = el.disabled || !el.parentElement.textContent.toLowerCase().includes(busca.value.toLowerCase()) ? 'none' : 'flex';
          }
          const outras = checks.filter(el => el.checked).map(el => C(el.value));
          $('#ta-total').textContent = outras.length ? '(' + outras.length + ')' : '';
          select.innerHTML = c ? R.users.filter(u => [c, ...outras].every(emp => responsavelTarefa(u, emp)))
            .map(u => `<option value="${esc(u.id)}">${esc(u.name)}</option>`).join('') : '<option value="">Selecione um cliente</option>';
          if (!select.options.length) select.innerHTML = '<option value="">Sem responsável comum às empresas</option>';
          if ([...select.options].some(o => o.value === anterior)) select.value = anterior;
          else if ([...select.options].some(o => o.value === ME())) select.value = ME();
        };
        for (const el of [input, busca, ...checks]) el.addEventListener('input', preencher);
        preencher();
      });
  }
  const catalogos = new Map();
  const pastasDe = id => catalogos.get(id)?.pastas || PASTAS.map(nome => ({id:nome,nome}));
  const nomePasta = d => pastasDe(d.client).find(p => p.id === d.pasta)?.nome || d.pasta || 'Outros';
  const moverDoc = d => app.real && podeP('documentos.criar') ? btn('Mover', { cls:'btn-sm btn-ghost', action:'doc-mover', attrs:'data-id="' + esc(d.id) + '"' }) : '';
  function moverDocumento(id) {
    const d = R.docs.find(x => x.id === id);
    if (!d || !podeP('documentos.criar')) return;
    const destinos = pastasDe(d.client).filter(p => p.id !== d.pasta).map(p => [p.id,p.nome]);
    janelaForm('Mover documento', `<p>${esc(d.name)} · ${esc(nomePasta(d))}</p><div class="field"><label for="destino-doc">Pasta de destino</label><select class="select" id="destino-doc" name="destino" required><option value="">Escolher pasta</option>${opcoes(destinos,'')}</select></div>`, 'Mover', async ({destino}) => {
      const r = await pedir('documentos/pasta',{acao:'mover',cliente:d.client,documento:id,destino});
      d.pasta = r.pasta;
      app.aviso = 'Documento movido para ' + nomePasta(d) + '.';
      render();
    });
  }
  function abrirPastasCliente(idCliente) {
    const c = carteiraVisivel().find(x => x.id === idCliente);
    if (!c || !app.real || !podeP('documentos.criar')) return;
    const itens = pastasDe(c.id);
    const linhas = itens.map(p => `<div class="pasta-nome">${ic('i-folder')}<input class="input" aria-label="Renomear ${esc(p.nome)}" name="nome" value="${esc(p.nome)}" maxlength="80" required><button type="button" class="btn btn-sm btn-ghost pasta-remover" data-action="pasta-remover" data-id="${esc(c.id)}" data-pasta="${esc(p.id)}" data-nome="${esc(p.nome)}" aria-label="Remover pasta ${esc(p.nome)}" title="Remover pasta">${ic('i-trash')}</button></div>`).join('');
    openLayer('drawer','Editar pastas',`<form id="pastas-cliente" data-pastas-cliente="${esc(c.id)}" data-versao="${catalogos.get(c.id)?.versao || 0}">
      <p>${esc(c.name)}</p><div class="field"><label for="nova-pasta">Criar pasta</label><div class="pasta-add"><input id="nova-pasta" class="input" name="nova" maxlength="80" placeholder="Nome da nova pasta"><button type="submit" class="btn btn-primary">${ic('i-plus')}Adicionar pasta</button></div><p class="muted">Escreva o nome e clique em Adicionar pasta (ou em Guardar pastas).</p></div>
      <h3>Renomear pastas</h3><p class="muted">Os documentos permanecem na mesma pasta.</p>${linhas}
      <p role="alert" class="err" data-pastas-erro></p></form>`,btn('Cancelar',{action:'close-layer'}) + '<button type="submit" class="btn btn-primary" form="pastas-cliente">Guardar pastas</button>');
  }
  // Registo manual de obrigação (controle): não altera as obrigações geradas pelas regras.
  function abrirObrigacaoManual(idCliente) {
    const c = carteiraVisivel().find((x) => x.id === idCliente);
    if (!c || !app.real || !podeP('obrigacoes.editar')) return;
    const { y, m } = app.map;
    const opcoes = R.users.filter((u) => responsavelTarefa(u, c)).map((u) => `<option value="${esc(u.id)}" ${u.id === ME() ? 'selected' : ''}>${esc(u.name)}</option>`).join('');
    openLayer('drawer', 'Registar obrigação', `<form id="obrigacao-manual" data-obrigacao-manual>
      <input type="hidden" name="cliente" value="${esc(c.id)}"><input type="hidden" name="y" value="${y}"><input type="hidden" name="m" value="${m}">
      <p class="muted">Para ${esc(c.name)}, ${esc(MONTHS[m])} ${y}. Serve de controle: não altera as obrigações geradas pelas regras.</p>
      <div class="field"><label for="om-nome">Nome da obrigação</label><input id="om-nome" class="input" name="nome" maxlength="120" required></div>
      <div class="field"><label for="om-prazo">Prazo</label><input id="om-prazo" class="input" name="prazo" type="date" required></div>
      <div class="field"><label for="om-resp">Responsável</label><select id="om-resp" class="select" name="responsavel" required>${opcoes}</select></div>
      <div class="field"><label for="om-nota">Nota (opcional)</label><textarea id="om-nota" class="input" name="nota" maxlength="300" rows="3"></textarea></div>
      <p role="alert" data-om-erro></p>
      </form>`, `${btn('Cancelar', { action: 'close-layer' })}<button type="submit" class="btn btn-primary" form="obrigacao-manual">Registar</button>`);
  }
  // Envio de documentos direto na ficha do cliente: cliente, tipo, período e pasta vêm do formulário.
  const TIPOS_ENVIO = [['iva', 'IVA'], ['irc', 'IRC'], ['irs', 'IRS'], ['ies', 'IES'], ['saft', 'SAF-T'], ['dmr', 'DMR'], ['retencoes', 'Retenções na fonte'], ['selo', 'Imposto do selo'], ['modelo22', 'Modelo 22'], ['ss', 'Segurança Social'], ['salarios', 'Salários'], ['ferias', 'Mapa de férias'], ['extrato', 'Extrato bancário'], ['faturas', 'Faturas'], ['recibos', 'Recibos'], ['contrato', 'Contrato']];
  function abrirEnvioDocs(idCliente, pastaId) {
    const c = carteiraVisivel().find((x) => x.id === idCliente);
    if (!c || !app.real || !podeP('documentos.criar')) return;
    const hoje = R.TODAY;
    const meses = MONTHS.map((m, i) => `<option value="${i + 1}" ${i === hoje.getMonth() ? 'selected' : ''}>${esc(m)}</option>`).join('');
    openLayer('drawer', 'Enviar documentos', `<form id="envio-docs" data-envio-docs="${esc(c.id)}">
      <p>${esc(c.name)}</p>
      <div class="field"><label for="ed-ficheiros">Ficheiros</label><input id="ed-ficheiros" class="input" type="file" name="ficheiros" multiple required accept=".pdf,.png,.jpg,.jpeg,.xls,.xlsx,.docx,.csv,.xml"><p class="muted">Até 15 MB por ficheiro. PDF, imagens, Excel, Word, CSV ou XML.</p></div>
      <div class="field"><label for="ed-tipo">Tipo de documento</label><select id="ed-tipo" class="select" name="tipo" required>${TIPOS_ENVIO.map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join('')}</select></div>
      <div class="field"><label for="ed-mes">Mês</label><select id="ed-mes" class="select" name="mes"><option value="">Anual (sem mês)</option>${meses}</select></div>
      <div class="field"><label for="ed-ano">Ano</label><input id="ed-ano" class="input" type="number" name="ano" min="2000" max="${hoje.getFullYear() + 1}" value="${hoje.getFullYear()}" required></div>
      <div class="field"><label for="ed-pasta">Pasta</label><select id="ed-pasta" class="select" name="pasta"><option value="">Automática, pelo tipo</option>${pastasDe(c.id).map((p) => `<option value="${esc(p.id)}" ${p.id === pastaId ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></div>
      <p role="alert" class="err" data-envio-erro></p><div data-envio-estado aria-live="polite"></div>
      </form>`, `${btn('Cancelar', { action: 'close-layer' })}<button type="submit" class="btn btn-primary" form="envio-docs">${ic('i-upload')}Enviar</button>`);
  }
  // Arrastar ficheiros para o cartão "Documentos recentes" da ficha abre o envio com os ficheiros já escolhidos.
  const clienteDaFicha = () => new URLSearchParams(location.hash.split('?')[1] || '').get('id');
  document.addEventListener('dragover', (e) => { const z = e.target.closest && e.target.closest('.fc-dropzone'); if (z && e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); z.classList.add('fc-dropzone-ativo'); } });
  document.addEventListener('dragleave', (e) => { const z = e.target.closest && e.target.closest('.fc-dropzone'); if (z && !z.contains(e.relatedTarget)) z.classList.remove('fc-dropzone-ativo'); });
  document.addEventListener('drop', (e) => {
    const z = e.target.closest && e.target.closest('.fc-dropzone'); if (!z) return;
    e.preventDefault(); z.classList.remove('fc-dropzone-ativo');
    const ficheiros = e.dataTransfer?.files, id = clienteDaFicha();
    if (!ficheiros?.length || !id) return;
    abrirEnvioDocs(id);
    const campo = $('#ed-ficheiros'); if (campo) { const dt = new DataTransfer(); [...ficheiros].forEach((f) => dt.items.add(f)); campo.files = dt.files; }
  });
  document.addEventListener('submit', async (e) => {
    const form = e.target;
    if (form.matches('[data-envio-docs]')) {
      e.preventDefault();
      const botao = $('[form="envio-docs"]');
      if (!botao || botao.disabled) return;
      const fich = [...form.elements.ficheiros.files];
      const erro = $('[data-envio-erro]', form), estado = $('[data-envio-estado]', form);
      erro.textContent = '';
      if (!fich.length) { erro.textContent = 'Escolha pelo menos um ficheiro.'; return; }
      botao.disabled = true;
      const d = new FormData(form);
      let ok = 0; const falhas = [];
      for (let i = 0; i < fich.length; i++) {
        estado.textContent = `A enviar ${i + 1} de ${fich.length}…`;
        try {
          if (fich[i].size > 15 * 1024 * 1024) throw new Error('Acima de 15 MB.');
          const h = { 'Content-Type': 'application/octet-stream', 'X-Nome': encodeURIComponent(fich[i].name), 'X-Cliente': form.dataset.envioDocs, 'X-Tipo': d.get('tipo'), 'X-Ano': d.get('ano') };
          if (d.get('mes')) h['X-Mes'] = d.get('mes');
          if (d.get('pasta')) h['X-Pasta'] = d.get('pasta');
          const res = await pedidoEquipa('/api/documentos/carregar', { method: 'POST', headers: h, body: fich[i] });
          const r = await res.json().catch(() => ({})); if (!res.ok) throw new Error(r.erro || 'Falhou.');
          R.docs.unshift(r.documento); ok++;
        } catch (err) { falhas.push(`${fich[i].name}: ${err.message || 'Falhou.'}`); }
      }
      botao.disabled = false; estado.textContent = '';
      if (falhas.length) { erro.textContent = (ok ? `${ok} enviado(s). ` : '') + 'Não enviado: ' + falhas.join(' · '); if (ok) render(); return; }
      closeLayer(); app.aviso = ok === 1 ? 'Documento enviado.' : `${ok} documentos enviados.`; render();
      return;
    }
    if (form.matches('[data-pastas-cliente]')) {
      e.preventDefault();
      const botao = $('[form="pastas-cliente"]');
      if (!botao || botao.disabled) return;
      const feedback = $('[data-pastas-erro]', form);
      const dados = new FormData(form);
      const cliente = form.dataset.pastasCliente;
      botao.disabled = true;
      try {
        const r = await pedir('documentos/pasta', {cliente,versao:Number(form.dataset.versao),nomes:dados.getAll('nome'),nova:dados.get('nova').trim()});
        catalogos.set(cliente,r);
        const rota = parse();
        if (rota.slug === 's17-documentos' && rota.q.p) {
          delete rota.q.p;
          history.replaceState(null,'',url(rota.slug,rota.q));
        }
        closeLayer(); app.aviso = 'Pastas atualizadas.'; render();
      } catch (erro) {
        feedback.textContent = erro.message;
        botao.disabled = false;
      }
      return;
    }
    if (form.matches('[data-obrigacao-manual]')) {
      e.preventDefault();
      const botao = $('[form="obrigacao-manual"]');
      if (!botao || botao.disabled) return;
      const feedback = $('[data-om-erro]', form);
      const d = Object.fromEntries(new FormData(form));
      botao.disabled = true;
      try {
        await pedir('obrigacoes/manual', { cliente: d.cliente, y: Number(d.y), m: Number(d.m), nome: d.nome, prazo: d.prazo, responsavel: d.responsavel, nota: d.nota });
        await recarregarPeriodos();
        closeLayer(); app.aviso = 'Obrigação registada.'; render();
      } catch (erro) {
        feedback.textContent = erro.message;
        botao.disabled = false;
      }
      return;
    }
    if (!form.matches('[data-tarefa-avulsa]')) return;
    e.preventDefault();
    const botao = $('[form="tarefa-avulsa"]');
    if (!botao || botao.disabled) return;
    const feedback = $('[data-tarefa-erro]', form);
    const dados = Object.fromEntries(new FormData(form));
    const cliente = carteiraVisivel().find(c => c.name + ' (NIF ' + c.nif + ')' === dados.cliente);
    if (!cliente) {
      feedback.textContent = 'Escolha um cliente da lista.';
      return;
    }
    form.querySelectorAll('.resumo-erros').forEach((n) => n.remove());
    botao.disabled = true;
    try {
      const { tarefa } = await pedir('tarefas', { acao: 'criar', id: 'A-' + form.dataset.tarefaAvulsa,
        client: cliente.id, clients: [cliente.id, ...new FormData(form).getAll('empresaExtra')], title: dados.title, owner: dados.owner, due: dados.due, priority: dados.priority, ...(dados.obrigacao ? { obrigacao: dados.obrigacao } : {}) });
      fluxo.tarefas = [...(fluxo.tarefas || []).filter(t => t.id !== tarefa.id), tarefa];
      closeLayer(); app.aviso = 'Tarefa criada.';
      // Fica no ecrã de origem. Sem "acao=nova" no endereço, para a janela não reabrir ao repintar.
      const { slug, q: { acao, ...resto } } = parse(); if (acao === 'nova') history.replaceState(null, '', url(slug, resto));
      aRepintar('#conteudo [data-a-nova-ligada], #conteudo [data-action="new-task"]');
      // F-B: a tarefa nova pode cair numa página seguinte da lista; leva-se a vista até ela e destaca-se.
      const linha = $(`#conteudo [data-href="#/s13-detalhe-tarefa?id=${CSS.escape(tarefa.id).replace(/"/g, '')}"]`);
      if (linha) { pgMostrar(linha); const l2 = $(`#conteudo [data-href="#/s13-detalhe-tarefa?id=${CSS.escape(tarefa.id)}"]`) || linha; l2.classList.add('linha-nova'); l2.scrollIntoView({ block: 'nearest' }); }
    } catch (erro) {
      // RD-REMEDIATION-001 (J08): a criação é atómica no servidor. O mesmo identificador serve para repetir sem duplicar.
      const semResposta = !erro.status || erro.status >= 500;
      if (erro.status === 409) {
        // Identificador já usado com outros dados: novo identificador e rever a lista antes de criar.
        form.dataset.tarefaAvulsa = crypto.randomUUID();
        botao.textContent = 'Criar tarefa';
        feedback.textContent = 'Já existe uma tarefa com este identificador. Atualizámos a lista de tarefas: feche esta janela para a rever e, se ainda fizer falta, crie a tarefa de novo (será usado um novo identificador).';
        recarregarDoServidor('tarefas').then(() => { tarefasDesatualizadas = true; }).catch(() => {});
      } else if (semResposta) {
        botao.textContent = 'Tentar novamente';
        feedback.textContent = erro.status ? 'O servidor não conseguiu concluir o pedido. Pode tentar novamente: se a tarefa já tiver sido criada, não fica duplicada.' : 'Sem ligação ao servidor, por isso não sabemos se a tarefa foi criada. Pode tentar novamente: se já tiver sido criada, não fica duplicada.';
      } else {
        botao.textContent = 'Criar tarefa';
        feedback.textContent = erro.message;
      }
      botao.disabled = false;
      feedback.scrollIntoView({ block: 'nearest' });
    }
  });

  async function mudarTarefa(el) {
    const actual = tarefasVisiveis().find(t => t.id === el.dataset.id);
    if (!actual || !podeAlterarTarefa(actual) || el.disabled) return;
    el.disabled = true;
    try {
      const { tarefa } = await pedir('tarefas', { acao: el.dataset.acao, id: actual.id, versao: actual.versao, ...(el.dataset.para ? { para: el.dataset.para } : {}) });
      fluxo.tarefas = fluxo.tarefas.map(t => t.id === tarefa.id ? tarefa : t);
      if (app.real) aRepintar(); else render();
      toast(tarefa.col === 'Concluída' ? 'Tarefa concluída.' : tarefa.col === 'Em curso' ? 'Tarefa em curso.' : 'Tarefa reaberta.');
    } catch (erro) {
      toast(erro.message, { error: true });
      el.disabled = false;
    }
  }

  const taskScreen = (taskView, q = {}) => {
    if (app.real) {
      // Modo real: só os três estados gravados na D1 e filtros operacionais no endereço.
      const todas = tarefasVisiveis().filter(filtroCarteira), lista = aFiltrarTarefas(todas, q);
      const semCli = podeOrganizar() && !carteiraVisivel().length;
      const aviso = semCli ? `<div class="alert a-info">${ic('i-info')}<div><p>Para criar tarefas é preciso pelo menos um cliente. ${esc(semClientesTexto())}</p><div class="actions mt-2">${acaoSemClientes()}</div></div></div>` : '';
      const separadores = `<div class="tabs" role="tablist" style="margin:0;border:0">${['Quadro', 'Lista'].map((v) => `<button type="button" role="tab" class="tab" aria-selected="${taskView === v}" data-action="task-view" data-v="${v}">${v}</button>`).join('')}</div>`;
      const nova = podeOrganizar() && !semCli && podeP('tarefas.criar') ? btn('Nova tarefa', { cls: 'btn-primary', icon: 'i-plus', action: 'new-task', attrs: q.c ? 'data-id="' + esc(q.c) + '"' : '' }) : '';
      const barra = aBarraFiltros(q, todas, lista.length);
      return page('Tarefas', 'Ano e mês seguem o período da obrigação. Nas tarefas sem obrigação, seguem o prazo.', separadores + nova, aviso + (taskView === 'Quadro' ? barra + aQuadro(lista) : superficie(barra, aLista(lista))));
    }
    const cols = ['A fazer', 'Em curso', 'Em revisão', 'Concluída'];
    const kan = `<div class="kanban">${cols.map((col) => { const list = tarefasVisiveis().filter((t) => t.col === col && filtroCarteira(t)); return `<section class="k-col" aria-label="${col}"><h2>${col}<span class="muted">${list.length}</span></h2>${list.slice(0, 7).map((t) => `<article class="k-card"><div><a href="#/s13-detalhe-tarefa?id=${t.id}">${esc(t.title)}</a></div><div class="sub muted" style="font-size:12px">${esc(C(t.client).name)}</div><div class="meta"><span class="avatar sm" title="${esc(U(t.owner).name)}">${U(t.owner).initials}</span>${ic('i-cal', 'i-sm')}${fmtDs(t.due)}<span>${ic('i-check-sq', 'i-sm')} ${t.checklist[0]}/${t.checklist[1]}</span>${t.recurring ? `<span title="Recorrente">${ic('i-refresh', 'i-sm')}<span class="sr-only">Recorrente</span></span>` : ''}</div></article>`).join('')}${list.length > 7 ? `<p class="muted" style="font-size:12px;padding:4px">Mais ${list.length - 7}</p>` : ''}</section>`; }).join('')}</div>`;
    const lst = table([{ h: 'Tarefa', f: (t) => `<a href="#/s13-detalhe-tarefa?id=${t.id}">${esc(t.title)}</a>${t.recurring ? ' <span class="chip">Recorrente</span>' : ''}` }, { h: 'Empresas', f: (t) => empresasTarefa(t).map(id => clientLink(C(id))).join(' · ') }, { h: 'Responsável', f: (t) => avatar(t.owner, true) }, { h: 'Prazo', f: (t) => fmtD(t.due) }, { h: 'Estimativa', f: (t) => t.est + ' h', cls: 'num' }, { h: 'Checklist', f: (t) => `${t.checklist[0]}/${t.checklist[1]}`, cls: 'num' }, { h: 'Estado', f: (t) => tone(t.col, t.col === 'Concluída' ? 'success' : t.col === 'Em revisão' ? 'info' : 'neutral') }], tarefasVisiveis().filter(filtroCarteira), { sticky: true, label: 'Tarefas', emptyTitle: 'Sem tarefas', empty: carteiraVisivel().length ? 'Ainda não há tarefas registadas na carteira.' : 'As tarefas aparecem aqui depois de existirem clientes.' });
    const semClientes = podeOrganizar() && !carteiraVisivel().length;
    const avisoTarefas = semClientes ? `<div class="alert a-info">${ic('i-info')}<div><p>Para criar tarefas é preciso pelo menos um cliente. ${esc(semClientesTexto())}</p><div class="actions mt-2">${acaoSemClientes()}</div></div></div>` : '';
    return page('Tarefas', (app.real ? 'Tarefas avulsas por cliente.' : 'Tarefas avulsas guardadas e exemplos de tarefas recorrentes.'), `<div class="tabs" role="tablist" style="margin:0;border:0">${['Quadro', 'Lista'].map((v) => `<button type="button" role="tab" class="tab" aria-selected="${taskView === v}" data-action="task-view" data-v="${v}">${v}</button>`).join('')}</div>${podeNovaTarefa() && !semClientes ? btn('Nova tarefa', { cls: 'btn-primary', icon: 'i-plus', action: 'new-task' }) : ''}`, avisoTarefas + (taskView === 'Quadro' ? kan : lst));
  };

  S['s11-tarefas-lista'] = (q) => {
    if (q.acao === 'nova') setTimeout(() => $('[data-action="new-task"]')?.click(), 0);
    return taskScreen('Lista', q);
  };
  S['s12-tarefas-kanban'] = (q) => taskScreen('Quadro', q);
  S['s13-detalhe-tarefa'] = (q) => {
    const visiveis = tarefasVisiveis().filter(filtroCarteira);
    const t = q.id ? visiveis.find(x => x.id === q.id) : visiveis[0];
    if (!t) return page('Tarefa indisponível', '', link('#/s11-tarefas-lista', 'Voltar às tarefas'), '');
    if (t.persisted && app.real) return aDetalheTarefa(t, q);
    if (t.persisted) {
      const voltar = q.origem === 'trabalho' ? link(url('meu-trabalho', { f: q.f || 'todas', a: q.a || 'eu' }), 'Voltar ao meu trabalho') : link('#/s11-tarefas-lista', 'Voltar às tarefas');
      const acao = t.col === 'Concluída' ? 'reabrir' : 'concluir';
      return page(t.title, 'Tarefa avulsa', voltar +
        (podeAlterarTarefa(t) ? btn(acao === 'reabrir' ? 'Reabrir tarefa' : 'Concluir tarefa',
          { cls: 'btn-primary', action: 'mudar-tarefa', attrs: `data-id="${esc(t.id)}" data-acao="${acao}"` }) : ''),
        panel('Detalhes da tarefa', `<dl class="dl"><dt>Cliente</dt><dd>${clientLink(C(t.client))}</dd><dt>Responsável</dt><dd>${avatar(t.owner, true)}</dd><dt>Prazo</dt><dd>${fmtD(t.due)}</dd><dt>Prioridade</dt><dd>${esc(t.priority)}</dd><dt>Estado</dt><dd>${esc(t.col)}</dd></dl>`));
    }
    const steps = ['Reunir documentos do cliente', 'Preparar o trabalho', 'Rever internamente', 'Registar evidência'];
    return page('Tarefa ' + t.id, esc(t.title) + fict, q.origem === 'trabalho' ? link(url('meu-trabalho', { f: q.f || 'todas', a: q.a || 'eu' }), 'Voltar ao meu trabalho') : link('#/s12-tarefas-kanban', 'Voltar às tarefas', 'btn'),
      `<div class="grid g-main-side">${panel('Checklist', `<ul class="checklist">${steps.map((x, i) => `<li>${i < t.checklist[0] ? tone('Feito', 'success', 'i-check') : tone('Por fazer', 'neutral', 'st-pe')}<span>${x}</span></li>`).join('')}</ul><p class="muted mt-2" style="font-size:12px">Subtarefas e dependências ligam-se às obrigações do mapa mensal (M08). Conteúdo ilustrativo.</p>`)}
      ${panel('Dados', `<dl class="dl"><dt>Cliente</dt><dd>${clientLink(C(t.client))}</dd><dt>Responsável</dt><dd>${avatar(t.owner, true)}</dd><dt>Prazo</dt><dd>${fmtD(t.due)}</dd><dt>Estimativa</dt><dd>${t.est} h</dd><dt>Estado</dt><dd>${tone(t.col, t.col === 'Concluída' ? 'success' : t.col === 'Em revisão' ? 'info' : 'neutral')}</dd><dt>Recorrência</dt><dd>${t.recurring ? 'Mensal' : 'Pontual'}</dd></dl>`)}</div>`);
  };

  /* ---------- Equipa e carga (S22) ---------- */
  S['s22-equipa'] = () => {
    const ld = loadData();
    return page('Carga da equipa', 'Horas planeadas a partir de tarefas e obrigações, contra a capacidade semanal de cada pessoa.', '',
      `<div class="grid g-main-side">${panel('Semana de 07/12 a 11/12/2026', ld.map((u) => hbar(U(u.id).name, u.h, u.cap)).join('') + '<p class="muted mt-2" style="font-size:12px">Vermelho e ícone de alerta: acima da capacidade.</p>')}
      ${panel('Carteiras', table([{ h: 'Pessoa', f: (u) => avatar(u.id, true) }, { h: 'Papel', f: (u) => u.role }, { h: 'Clientes', f: (u) => R.clients.filter((c) => c.cc === u.id || c.tc === u.id).length, cls: 'num' }], R.users.filter((u) => ['CC', 'TC'].includes(u.role))), '', true)}</div>
      <div class="mt-4">${table([{ h: 'Pessoa', f: (u) => avatar(u.id, true) }].concat(['Seg 07', 'Ter 08', 'Qua 09', 'Qui 10', 'Sex 11'].map((d, i) => ({ h: d, cls: 'num', f: (u) => { const v = [7, 8, 9, 10, 6][(i + u.h) % 5]; return v > 8 ? `<strong style="color:var(--danger)">${v} h</strong>` : v + ' h'; } }))), ld, { label: 'Horas por dia' })}</div>`);
  };

  /* ---------- Fecho mensal (S14) ---------- */
  const closeState = {};
  S['s14-fecho-mensal'] = (q) => {
    const list = R.clients.filter(c => podeVer(c) && c.contab === 'Organizada' && c.status === 'Ativo').slice(0, 14);
    list.forEach((c, i) => { if (!closeState[c.id]) closeState[c.id] = i % 5 === 0 ? 'Aprovado' : i % 4 === 1 ? 'Pronto para aprovação' : i === 6 ? 'Reaberto' : 'Em curso'; });
    const pendentes = list.filter(c => closeState[c.id] !== 'Aprovado');
    const porFechar = q.f === 'pendentes';
    const visiveis = porFechar ? pendentes : list;
    const sel = visiveis.find(c => c.id === q.id) || visiveis[0];
    const filtro = (activa, href, label) => `<a class="btn ${activa ? 'btn-primary' : ''}" href="${href}" ${activa ? 'aria-current="page"' : ''}>${esc(label)}</a>`;
    const filtros = `<nav class="actions" aria-label="Filtrar fechos">${filtro(!porFechar, '#/s14-fecho-mensal', 'Todos')}${filtro(porFechar, '#/s14-fecho-mensal?f=pendentes', 'Por fechar (' + pendentes.length + ')')}</nav>`;
    const simulacao = '<div class="alert a-info"><p><strong>Demonstração de novembro de 2026.</strong> Aprovar ou reabrir altera apenas o exemplo nesta sessão. Os dados reais e a auditoria não são alterados.</p></div>';
    const total = `<p class="muted mt-2" role="status">${visiveis.length} de ${list.length} fechos visíveis</p>`;
    if (!sel) return page('Fecho mensal', '', filtros, simulacao + total + '<p>Sem fechos neste filtro para a sua carteira.</p>');
    const items = ['Lançamentos do período fechados', 'Reconciliação bancária (todas as contas)', 'Reconciliação de clientes e fornecedores', 'Salários processados e conferidos', 'Apuramento de IVA conferido', 'Evidências anexadas no arquivo do período'];
    const st = closeState[sel.id];
    const done = st === 'Aprovado' || st === 'Pronto para aprovação' ? items.length : 3;
    const tones = { 'Aprovado': ['success', 'i-check'], 'Pronto para aprovação': ['info', 'st-ps'], 'Em curso': ['neutral', 'st-ex'], 'Reaberto': ['warning', 'i-refresh'] };
    const canApprove = GESTAO.includes(app.role);
    return page('Fecho mensal', 'Checklist, aprovação e reabertura por cliente.', filtros,
      simulacao + total + `<div class="grid g-main-side mt-2"><div>${table([
        { h: 'Cliente', f: (c) => `<a href="${esc(url('s14-fecho-mensal', { id: c.id, f: q.f || '' }))}" ${c.id === sel.id ? 'aria-current="true"' : ''}>${esc(c.name)}</a>` },
        { h: 'Responsável', f: (c) => avatar(c.cc, true) },
        { h: 'Checklist', f: (c) => { const d = ['Aprovado', 'Pronto para aprovação'].includes(closeState[c.id]) ? 6 : 3; return `<span class="nowrap">${d}/6</span>`; }, cls: 'num' },
        { h: 'Estado', f: (c) => tone(closeState[c.id], tones[closeState[c.id]][0], tones[closeState[c.id]][1]) }
      ], visiveis, { label: 'Fechos por cliente' })}</div>
      ${panel(sel.name, `<p>${tone(st, tones[st][0], tones[st][1])}</p><ul class="checklist">${items.map((t, i) => `<li><input type="checkbox" id="ck${i}" ${i < done ? 'checked' : ''} ${st === 'Aprovado' ? 'disabled' : ''}><label for="ck${i}">${t}</label></li>`).join('')}</ul>
        <div class="mt-4" style="display:flex;gap:8px;flex-wrap:wrap">${st === 'Aprovado' ? btn('Simular reabertura', { action: 'reopen', attrs: `data-id="${sel.id}"` }) : btn('Simular aprovação', { cls: 'btn-primary', action: 'approve-close', attrs: `data-id="${sel.id}" ${canApprove && st === 'Pronto para aprovação' ? '' : 'disabled'}` })}</div>
        ${!canApprove ? '<p class="muted mt-2" style="font-size:12px">Só CC ou sócio-gestor aprovam. Quem preparou não aprova o próprio trabalho.</p>' : st !== 'Pronto para aprovação' && st !== 'Aprovado' ? '<p class="muted mt-2" style="font-size:12px">A aprovação fica disponível com a checklist completa.</p>' : ''}`)}</div>`);
  };

  /* ---------- Cofre de acessos (S15) e pedido de revelação (S16) ---------- */

  const validadeCofre = {
    valida: 'Em vigor',
    expirada: 'Expirada',
    'sem-data': 'Sem data'
  };
  const camposCofre = ['q', 'plataforma', 'titular', 'estado', 'validade', 'cred'];

  function validarAcesso(a) {
    return a.valid ? (a.valid < R.TODAY ? 'expirada' : 'valida') : 'sem-data';
  }

  function filtrarCofre(acessos, filtros) {
    const termo = busca(filtros.q);
    const nif = /^[\d .-]+$/.test(termo) ? soDigitos(termo) : '';
    return acessos.filter(a => {
      const cliente = C(a.client);
      const corresponde = !termo || busca(cliente?.name).includes(termo) ||
        busca(a.platform).includes(termo) || (nif && soDigitos(cliente?.nif).includes(nif));
      return corresponde &&
        (!filtros.plataforma || a.platform === filtros.plataforma) &&
        (!filtros.titular || a.holder === filtros.titular) &&
        (!filtros.estado || a.state === filtros.estado) &&
        (!filtros.validade || validarAcesso(a) === filtros.validade) &&
        (!filtros.cred || (filtros.cred === 'sem' ? precisaCredencial(a) && !a.segredo : !!a.segredo));
    });
  }

  function urlCofre(filtros, pagina = 1) {
    const params = new URLSearchParams(camposCofre.filter(k => filtros[k]).map(k => [k, filtros[k]]));
    if (pagina > 1) params.set('pagina', pagina);
    return '#/s07-cofre-acessos' + (params.size ? '?' + params : '');
  }

  document.addEventListener('submit', (e) => {
    if (!e.target.matches('[data-cofre-filtros]')) return;
    e.preventDefault();
    if ($('[data-cofre-res]')) { filtrarJa(e.target); return; }
    const filtros = Object.fromEntries(new FormData(e.target));
    const destino = urlCofre(filtros);
    if (location.hash !== destino) location.hash = destino;
  });

  // Cofre real: troca só a contagem e a lista, para o campo de pesquisa não perder o foco a meio da escrita.
  let cofreEspera = 0;
  function filtrarJa(form) {
    clearTimeout(cofreEspera); if (!form.isConnected) return;
    const destino = urlCofre(Object.fromEntries(new FormData(form))); if (location.hash === destino) return;
    history.replaceState(null, '', destino);
    const novo = document.createElement('div'); novo.innerHTML = S['s07-cofre-acessos'](parse().q);
    const [conta, lista] = $$('[data-cofre-res]'), [contaNova, listaNova] = $$('[data-cofre-res]', novo);
    conta.innerHTML = contaNova.innerHTML; lista.replaceWith(listaNova); preencherCofre();
  }
  for (const ev of ['input', 'change']) document.addEventListener(ev, (e) => {
    const form = e.target.closest?.('[data-cofre-filtros]'); if (!form || !$('[data-cofre-res]')) return;
    clearTimeout(cofreEspera); cofreEspera = setTimeout(filtrarJa, ev === 'input' && e.target.name === 'q' ? 200 : 0, form);
  });

  S['s07-cofre-acessos'] = (q) => {
    const acessos = R.accesses.filter(filtroCarteira);
    const valores = (campo) => [...new Set(acessos.map(a => a[campo]).filter(Boolean))];
    const lista = (campo, legenda = v => v) => valores(campo)
      .map(v => [v, legenda(v)]).sort((a, b) => a[1].localeCompare(b[1], 'pt-PT'));
    const opcoes = {
      plataforma: lista('platform'),
      titular: lista('holder', v => U(v).name),
      estado: lista('state'),
      validade: Object.entries(validadeCofre),
      cred: app.real ? [['sem', 'Sem credencial'], ['com', 'Com credencial']] : []
    };
    const filtros = { q: String(q.q || '').trim().slice(0, 120) };
    for (const [k, items] of Object.entries(opcoes)) filtros[k] = items.some(([valor]) => valor === q[k]) ? q[k] : '';
    const resultados = filtrarCofre(acessos, filtros);
    const tamanho = 15;
    const totalPaginas = Math.max(1, Math.ceil(resultados.length / tamanho));
    const paginaPedida = /^\d+$/.test(q.pagina || '') ? Number(q.pagina) : 1;
    const pagina = Math.min(totalPaginas, Math.max(1, paginaPedida));
    const primeiro = (pagina - 1) * tamanho;
    const list = resultados.slice(primeiro, primeiro + tamanho);
    const select = (k, label, todos) => `<label class="field">${label}<select class="select" name="${k}"><option value="">${todos}</option>${opcoes[k].map(([valor, texto]) => `<option value="${esc(valor)}" ${filtros[k] === valor ? 'selected' : ''}>${esc(texto)}</option>`).join('')}</select></label>`;
    const paginacao = totalPaginas > 1 ? `<nav class="pager" aria-label="Paginação do cofre"><span>Página ${pagina} de ${totalPaginas}</span><span class="pages">${pagina > 1 ? link(urlCofre(filtros, pagina - 1), 'Anterior', 'btn-sm') : ''}${pagina < totalPaginas ? link(urlCofre(filtros, pagina + 1), 'Seguinte', 'btn-sm') : ''}</span></nav>` : '';
    if (app.real) return cofreRapido(acessos, resultados, filtros, select);
    return page('Cofre de acessos', 'Selecione o nome da plataforma para ver os detalhes. Use «Pedir acesso» quando essa opção estiver disponível.', (app.real ? (podeGerirAcessos() ? btn('Registar acesso', { cls: 'btn-primary', icon: 'i-plus', action: 'acesso-novo' }) : '') : btn('Registar acesso', { cls: 'btn-primary', icon: 'i-plus', action: 'toast', attrs: 'data-msg="Formulário simulado. Nenhum campo aceita senhas."' })),
      `
      <form class="toolbar mt-4" aria-label="Filtros de acessos" data-cofre-filtros>
        <label class="field">Pesquisar acessos<input class="input" type="search" name="q" maxlength="120" placeholder="Cliente, NIF ou plataforma" value="${esc(filtros.q)}"></label>
        ${select('plataforma', 'Plataforma', 'Todas as plataformas')}
        ${select('titular', 'Titular', 'Todos os titulares')}
        ${select('estado', 'Estado', 'Todos os estados')}
        ${select('validade', 'Validade', 'Todas as validades')}
        ${app.real ? select('cred', 'Credencial', 'Todas') : ''}
        <div class="actions"><button type="submit" class="btn btn-primary">Aplicar filtros</button>${link(urlCofre({}), 'Limpar filtros', 'btn-ghost')}</div>
      </form>
      ${app.real ? `<p class="muted" role="status">${acessos.filter((a) => precisaCredencial(a) && !a.segredo).length} acessos sem credencial guardada. ${acessos.filter((a) => a.segredo).length} com credencial cifrada.</p>` : ''}
      <p class="muted" role="status">${resultados.length} de ${acessos.length} acessos ${resultados.length ? '(' + (primeiro + 1) + ' a ' + (primeiro + list.length) + ')' : ''}</p>
      <div class="mt-4">${accessTable(list, { empty: 'Nenhum acesso corresponde aos filtros.' })}</div>${paginacao}${app.real && app.cap?.administrar ? '<div class="mt-4" data-cofre-registo></div>' : ''}`);
  };
  const cvCab = (um) => `<div class="cv-cab" aria-hidden="true"><span>${um}</span><span>Endereço</span><span>Utilizador</span><span>Senha do cliente</span><span>Senha da contabilidade</span><span>Ações</span></div>`;
  const cvIb = (ico, rot, attrs) => `<button type="button" class="fc-ib" aria-label="${esc(rot)}" title="${esc(rot)}" ${attrs}>${ic(ico)}</button>`;
  // Linha do cofre: na ficha do cliente a 1.ª coluna é a plataforma; no cofre é o cliente.
  const cvLinha = (a, naFicha = false) => {
    const c = C(a.client) || {};
    const senha = (campo, titulo) => {
      if (!a.segredo || !senhaVisivel(a)) return '<span class="cv-f cv-p"></span>';
      const attrs = `data-id="${esc(a.id)}" data-campo="${campo}"`;
      const rotulo = titulo + ' · ' + a.platform + ', ' + (c.name || '');
      return `<span class="cv-f cv-p" data-titulo="${titulo}"><code data-cv-p="${campo}">••••••••</code>
        ${cvIb('i-eye', 'Ver ' + rotulo, `data-action="cv-ver" ${attrs} aria-pressed="false"`)}
        ${cvIb('i-copy', 'Copiar ' + rotulo, `data-action="cv-copiar" ${attrs}`)}</span>`;
    };
    const cred = (a.segredo
      ? `<span class="cv-f cv-u" data-titulo="Utilizador"><code data-cv-u="${esc(a.id)}" class="muted">…</code>${cvIb('i-copy', 'Copiar utilizador de ' + a.platform + ', ' + (c.name || ''), `data-action="cv-copiar-u" data-id="${esc(a.id)}"`)}</span>`
      : `<span class="cv-f cv-vazio">${tone('Sem credencial', 'warning', 'st-ad')}</span>`)
      + (a.segredo && !senhaVisivel(a) ? `<span>${tone('Revogado', 'neutral', 'st-bl')}</span><span></span>`
        : senha('p', 'Senha do cliente') + senha('k', 'Senha da contabilidade'));
    // Link de entrada: abre noutro separador sem passar a origem; o domínio fica visível para confirmar o destino.
    let dominio = ''; try { dominio = a.url ? new URL(a.url).hostname.replace(/^www\./, '') : ''; } catch { /* link inválido: não mostra */ }
    const lk = dominio ? `<a class="cv-link" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer" title="Abrir ${esc(a.platform)} (${esc(dominio)})">${ic('i-link', 'i-sm')}<span>${esc(dominio)}</span></a>` : '';
    return `<li class="cv-row" data-cv-id="${esc(a.id)}"><span class="cv-id">${naFicha ? `<b>${esc(a.platform)}</b>` : `<a href="${esc(url('s06-ficha-cliente', { id: a.client }))}">${esc(c.name || a.client)}</a><span class="muted">NIF ${esc(c.nif || '')}</span>`}</span><span class="cv-d">${lk || '<span class="muted">Sem endereço</span>'}</span>${cred}
      <span class="cv-acts">${senhaVisivel(a) ? cvIb('i-key', 'Outras senhas', `data-action="cv-extras" data-id="${esc(a.id)}" hidden`) : ''}${podeGerirAcessos() ? cvIb('i-pencil', 'Editar acesso', `data-action="acesso-editar" data-id="${esc(a.id)}"`) : ''}<a class="fc-ib" href="${esc(linkAcesso(a, 'detalhe'))}" aria-label="Detalhes do acesso" title="Detalhes">${ic('i-info')}</a></span></li>`;
  };
  // Consulta rápida (modelo Realize): agrupado por plataforma, utilizador visível, senha mascarada com ver e copiar.
  // Cada carregamento de senha fica auditado no servidor; não há justificação nem passos intermédios.
  function cofreRapido(acessos, resultados, filtros, select) {
    const grupos = new Map();
    for (const a of resultados) { if (!grupos.has(a.platform)) grupos.set(a.platform, []); grupos.get(a.platform).push(a); }
    const ordem = [...grupos.entries()].sort((x, y) => y[1].length - x[1].length || x[0].localeCompare(y[0], 'pt-PT'));
    const semCred = acessos.filter((a) => precisaCredencial(a) && !a.segredo).length;
    return page('Cofre de acessos', 'Cada senha vista ou copiada fica registada.', podeGerirAcessos() ? btn('Registar acesso', { cls: 'btn-primary', icon: 'i-plus', action: 'acesso-novo' }) : '',
      superficie(`<form class="toolbar cv-filtros" aria-label="Filtros de acessos" data-cofre-filtros>
        <label class="field">Pesquisar<input class="input" type="search" name="q" maxlength="120" placeholder="Cliente, NIF ou plataforma" value="${esc(filtros.q)}"></label>
        ${select('plataforma', 'Plataforma', 'Todas as plataformas')}${select('cred', 'Credencial', 'Todas')}
        <div class="actions">${link(urlCofre({}), 'Limpar filtros', 'btn-ghost')}</div>
      </form>
      <p class="muted" role="status" data-cofre-res>${resultados.length} de ${plural(acessos.length, 'acesso', 'acessos')}${semCred ? ` · ${semCred} sem credencial guardada` : ''}</p>`,
      `${ordem.length ? `<div class="cv-grupos" data-cofre-res>${cvCab('Cliente')}${ordem.map(([pl, l]) => `<details class="cv-grupo"><summary><b>${esc(pl)}</b><span class="cv-n">${l.length}</span>${ic('i-down', 'cv-seta')}</summary><ul class="cv-lista">${l.sort((x, y) => (C(x.client)?.name || '').localeCompare(C(y.client)?.name || '', 'pt-PT')).map((a) => cvLinha(a)).join('')}</ul></details>`).join('')}</div>`
        : `<div class="cv-grupos vazia" data-cofre-res>${acessos.length ? stateBox('empty', { compact: true, actions: link(urlCofre({}), 'Limpar filtros') }) : vazio('i-key', 'Ainda não há acessos registados', 'Registe os acessos dos clientes às plataformas para os consultar aqui.', podeGerirAcessos() ? btn('Registar acesso', { cls: 'btn-primary', icon: 'i-plus', action: 'acesso-novo' }) : '')}</div>`}`) +
      `${app.cap?.administrar ? '<div class="mt-4" data-cofre-registo></div>' : ''}`);
  }
  // Utilizadores vêm de uma consulta auditada; guardam-se só em memória durante 5 minutos.
  let cvCampos = {}, cvUtil = null, cvUtilEm = 0, cvUtilPedido = null, cvUtilRecusado = false, cvUtilForcar = false, cvUtilVistos = new Set();
  let cvVersao = 0;
  function invalidarCofre(id) {
    cvVersao++;
    cvUtilPedido = null;
    cvUtil = null; cvUtilVistos = new Set();
    cvCampos = {};
    cvSeg.delete(id);
    bc.seq++;
    clearTimeout(bc.espera);
    Object.assign(bc, { estado: 'novo', lista: [], total: 0, em: 0 });
  }

  function mostrarAcessoSalvo(a) {
    const { slug, q } = parse();
    if (slug === cofreSlug && !q.detalhe && !q.pedido && !filtrarCofre([a], { ...q, q: q.q || '' }).length) {
      history.replaceState(history.state, '', urlCofre({}));
    }
    render();
    const linha = $$('[data-cv-id]').find(el => el.dataset.cvId === a.id);
    if (!linha) return;
    const grupo = linha.closest('.cv-grupo');
    if (grupo) grupo.open = true;
    requestAnimationFrame(() => {
      if (!linha.isConnected) return;
      paginarListas();
      pgMostrar(linha);
      linha.scrollIntoView({ block: 'nearest' });
    });
  }

  async function preencherCofre() {
    const versao = cvVersao;
    const alvos = document.querySelectorAll('[data-cv-u]'); if (!alvos.length) return;
    $('[data-cv-aviso]')?.remove();
    if (cvUtilRecusado) {
      alvos.forEach((el) => { el.textContent = 'oculto'; });
      (alvos[0].closest('.cv-grupos') || alvos[0].closest('ul'))?.insertAdjacentHTML('beforebegin', `<div class="alert a-info cv-aviso" data-cv-aviso>${ic('i-lock')}<p>Os utilizadores estão ocultos até confirmar a sua palavra-passe.</p><button type="button" class="btn btn-sm" data-cv-confirmar>Confirmar palavra-passe</button></div>`);
      return;
    }
    const ids = [...alvos].map((el) => el.dataset.cvU).filter(Boolean);
    const faltam = !cvUtil || Date.now() - cvUtilEm > 300000 || ids.some((i) => !(i in cvUtil) && !cvUtilVistos.has(i));
    if (faltam) {
      // F-M: sem confirmação válida não se provoca um 403 nem se abre o diálogo sozinho; mostra-se o aviso com o botão (a reautenticação mantém-se igual).
      let ok = true; try { const r = await fetch('/api/cofre/confirmacao'); ok = r.ok ? (await r.json()).confirmada : true; } catch { ok = true; }
      if (!cvUtilForcar && !ok) { cvUtilRecusado = true; await preencherCofre(); return; }
      // RC2: pedido explícito sem confirmação válida: abre-se primeiro a reconfirmação (o servidor continua a exigi-la), sem pedido 403 prévio.
      const antesReaut = cvUtilForcar && !ok;
      cvUtilForcar = false;
      const expirou = !cvUtil || Date.now() - cvUtilEm > 300000;
      cvUtilPedido = cvUtilPedido || (antesReaut ? reautenticarC1() : Promise.resolve()).then(() => pedirC1('cofre/utilizadores?ids=' + encodeURIComponent(ids.join(',')))).then((r) => { if (versao !== cvVersao) return; cvUtil = expirou ? (r.utilizadores || {}) : { ...cvUtil, ...(r.utilizadores || {}) }; cvCampos = expirou ? (r.campos || {}) : { ...cvCampos, ...(r.campos || {}) }; if (expirou) cvUtilVistos = new Set(); ids.forEach((i) => cvUtilVistos.add(i)); cvUtilEm = Date.now(); }).finally(() => { if (versao === cvVersao) cvUtilPedido = null; });
      try { await cvUtilPedido; if (versao !== cvVersao) return; } catch {
        if (versao !== cvVersao) return;
        // Cancelar a confirmação também cai aqui: mostra o botão para confirmar de novo e dá-lhe o foco (RD-QA-01 D-4).
        if (cvUtilRecusado) { await preencherCofre(); setTimeout(() => $('[data-cv-confirmar]')?.focus(), 0); return; }
        alvos.forEach((el) => { el.textContent = 'indisponível'; }); return;
      }
    }
    document.querySelectorAll('[data-cv-u]').forEach(el => {
      const row = el.closest('.cv-row'), campos = cvCampos[el.dataset.cvU];
      if (!row || !campos) return;
      const extras = $('[data-action="cv-extras"]', row);
      if (extras) extras.hidden = !campos.extras;
      for (const code of $$('[data-cv-p]', row)) {
        const existe = campos[code.dataset.cvP];
        if (!existe) code.textContent = '—';
        else if (code.textContent === '—') code.textContent = '••••••••';
        for (const b of $$('button', code.parentElement)) b.hidden = !existe;
      }
    });
    document.querySelectorAll('[data-cv-u]').forEach((el) => { const u = cvUtil[el.dataset.cvU]; el.textContent = u || '(sem utilizador)'; el.classList.toggle('muted', !u); });
  }
  // Senhas reveladas ficam 30 s em memória para ver e copiar sem novo pedido; depois voltam a ser pedidas (e registadas).
  const cvSeg = new Map();
  async function segredoCofre(id, motivo) {
    const c = cvSeg.get(id); if (c && Date.now() - c.em < 30000) return c.v;
    const v = await pedirC1('cofre/revelar', { id, motivo }); if (!v.extras?.length) {
      const entrada = { v, em: Date.now() };
      cvSeg.set(id, entrada);
      setTimeout(() => { if (cvSeg.get(id) === entrada) cvSeg.delete(id); }, 30000);
    }
    return v;
  }
  function gerirExtras(alvo, id, extras) {
    for (const x of extras) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn btn-sm'; b.textContent = 'Remover ' + x.nome;
      b.onclick = async () => {
        if (!confirm('Remover a senha «' + x.nome + '» deste acesso?')) return;
        b.disabled = true;
        try {
          const r = await pedir('cofre/guardar', { id, remover: [x.id] });
          const a = R.accesses.find(item => item.id === id);
          if (a) a.segredo = r.segredo;
          invalidarCofre(id);
          if (alvo.isConnected) { closeLayer(); if (a) mostrarAcessoSalvo(a); else render(); }
          toast('Senha removida.');
        } catch (err) { b.disabled = false; toast(err.message); }
      };
      alvo.append(b);
    }
  }
  async function acaoCofre(tipo, botao) {
    const id = botao.dataset.id; botao.disabled = true;
    try {
      if (tipo === 'cv-copiar-u') { const u = cvUtil?.[id]; if (!u) { toast('Sem utilizador guardado.'); return; } await navigator.clipboard.writeText(u); toast('Utilizador copiado.'); return; }
      const v = await segredoCofre(id, tipo === 'cv-copiar' ? 'copiar' : 'ver'); const valor = v[botao.dataset.campo];
      if (tipo === 'cv-extras') {
        openLayer('modal', 'Senhas do acesso', '<div data-varias-senhas></div>', btn('Fechar', { action: 'close-layer' }), dlg => {
          const alvo = $('[data-varias-senhas]', dlg);
          mostrarSegredo(alvo, { extras: v.extras }, () => { if (alvo.isConnected) closeLayer(); });
          if (podeGerirAcessos()) gerirExtras(alvo, id, v.extras || []);
        });
        return;
      }
      if (!valor) { toast('Sem senha guardada neste acesso.'); return; }
      if (tipo === 'cv-copiar') { await navigator.clipboard.writeText(valor); toast('Senha copiada.'); return; }
      const alvo = $('[data-cv-p]', botao.closest('.cv-p')); if (!alvo) return;
      const aberto = botao.getAttribute('aria-pressed') === 'true';
      alvo.textContent = aberto ? '••••••••' : valor; botao.setAttribute('aria-pressed', String(!aberto));
      if (!aberto) setTimeout(() => { if (alvo.isConnected) { alvo.textContent = '••••••••'; botao.setAttribute('aria-pressed', 'false'); } }, 30000);
    } catch (x) { toast(x.status ? x.message : 'Não foi possível obter a credencial.'); }
    finally { botao.disabled = false; }
  }
  let revStep = 1;
  function abrirCofre(q) {
    if (q.pedido !== '1' && q.detalhe !== '1') return S[cofreSlug](q);
    const volta = link(url(cofreSlug, cofreContexto(q)), 'Voltar ao cofre', '', 'i-left');
    const a = R.accesses.find(item => item.client === q.c && item.platform === q.p && filtroCarteira(item));
    if (!a || (q.pedido === '1' && !acessoSolicitavel(a))) {
      return page('Acesso indisponível', 'Selecione um acesso autorizado na lista do cofre.', volta, '');
    }
    if (q.pedido === '1') return S.pedido(q, a);
    return page(a.platform, esc(C(a.client).name), volta +
      (podeGerirAcessos() ? btn('Editar acesso', { action: 'acesso-editar', attrs: 'data-id="' + esc(a.id) + '"' }) : '') + (acessoSolicitavel(a) ? link(linkAcesso(a, 'pedido'), 'Pedir acesso', 'btn-primary', 'i-eye') : ''),
      panel('Detalhes do acesso', `<dl class="dl">
        <dt>Titular</dt><dd>${avatar(a.holder, true)}</dd><dt>Validade</dt><dd>${fmtD(a.valid) || 'Sem data'}</dd>
        <dt>Estado</dt><dd>${esc(a.state)}</dd></dl>`) +
      (podeRevelar() && a.segredo && !senhaVisivel(a) ? `<div class="alert a-info mt-4">${ic('i-info')}<p>Acesso revogado: a credencial continua guardada, mas não pode ser vista. Para a ver, reative o acesso em Editar acesso.</p></div>` : '') +
      (podeRevelar() && senhaVisivel(a) ? `<div class="mt-4">${panel('Credenciais', `<form data-cofre-revelar="${esc(a.id)}" style="max-width:560px"><p role="alert" data-acesso-erro></p><button type="submit" class="btn btn-primary">${ic('i-eye')}Ver credenciais</button><p class="sub">Fica registado quem viu. Os valores desaparecem ao fim de 30 segundos.</p><div data-revelado aria-live="polite"></div></form>`)}</div>` : ''));
  }
  S.pedido = (q, a) => {
    if (!a) return abrirCofre({ ...q, pedido: '1' });
    if (app.real) return page('Pedido de acesso', `${esc(C(a.client).name)} | ${esc(a.platform)}`, link(url(cofreSlug, cofreContexto(q)), 'Cancelar'),
      panel('Justificação', `<form data-acesso-pedido="${esc(a.id)}" style="max-width:560px"><div class="field"><label for="pj">Para que obrigação ou tarefa precisa deste acesso?</label><textarea class="input" id="pj" name="justificacao" rows="3" minlength="10" maxlength="300" required></textarea></div><p role="alert" data-acesso-erro></p><button type="submit" class="btn btn-primary">Registar pedido</button></form>`));
    const c = C(a.client); const plat = a.platform;
    const inCarteira = filtroCarteira(a);
    const volta = url(cofreSlug, cofreContexto(q));
    const steps = ['Verificação de carteira', 'Justificação', 'Acesso registado'];
    const bodies = {
      1: inCarteira ? `<div class="alert a-success">${ic('i-check')}<p>Cliente na sua carteira. Pode continuar.</p></div>` : `<div class="alert a-warn">${ic('i-alert')}<p>Este cliente não está na sua carteira. O pedido gera um acesso temporário para aprovação do sócio-gestor (4 h, proposta).</p></div>`,
      2: `<div class="field"><label for="j-ob">Para que obrigação ou tarefa?</label><select class="select" id="j-ob">${R.OBLIGATIONS.slice(0, 6).map((o) => `<option>${esc(o.name)}, novembro 2026</option>`).join('')}<option>Tarefa: Responder a pedido do cliente</option></select></div><div class="field"><label for="j-tx">Detalhe (opcional)</label><textarea class="input" id="j-tx" placeholder="ex.: conferir faturas comunicadas"></textarea><span class="hint">Não escreva senhas neste campo. O texto fica no registo de auditoria.</span></div>`,
      3: `<div class="alert a-success">${ic('i-check')}<p>Pedido demonstrativo concluído. A abertura do gestor externo requer uma integração configurada.</p></div><p class="mt-4">${btn('Ver informação sobre o gestor externo', { cls: 'btn-primary', icon: 'i-key', action: 'toast', attrs: 'data-msg="Gestor externo por configurar. Nenhuma plataforma foi aberta."' })}</p><p class="muted" style="font-size:12px">Referência: col-${c.id}/item (sem valores). O gestor regista a visualização; o ERP cruza o registo com esta justificação.</p>`
    };
    return page('Pedido de acesso', `${esc(c.name)} ${fict} | ${esc(plat)} | Simulação`, link(volta, 'Cancelar'),
      `<ol class="stepper">${steps.map((s, i) => `<li class="${i + 1 < revStep ? 'done' : i + 1 === revStep ? 'cur' : ''}" ${i + 1 === revStep ? 'aria-current="step"' : ''}>${s}</li>`).join('')}</ol><div class="panel" style="max-width:640px"><div class="panel-body">${bodies[revStep]}</div><div class="drawer-foot">${revStep > 1 && revStep < 3 ? btn('Anterior', { action: 'rev-prev' }) : ''}${revStep < 3 ? btn(revStep === 2 ? 'Registar e continuar' : 'Continuar', { cls: 'btn-primary', action: 'rev-next' }) : link(volta, 'Concluir')}</div></div>`);
  };

  /* ---------- Contratos (S17) e honorários (S18) ---------- */
  S['s15-contratos'] = () => page('Contratos e avenças', 'Contratos versionados por cliente. Valores fictícios.', btn('Novo contrato', { cls: 'btn-primary', icon: 'i-plus', action: 'toast', attrs: 'data-msg="Formulário simulado."' }),
    table([{ h: 'Cliente', f: (c) => clientLink(c) }, { h: 'Serviços', f: (c) => c.type === 'Singular' ? 'Fiscalidade' : 'Contabilidade, Fiscalidade' + (c.workers ? ', Salários' : '') }, { h: 'Avença mensal', f: (c) => eur(c.fee), cls: 'num' }, { h: 'Versão', f: (c) => 'v' + (1 + (c.since % 3)), cls: 'num' }, { h: 'Início', f: (c) => '01/01/' + c.since }, { h: 'Renovação', f: () => '01/01/2027' }, { h: 'Estado', f: (c) => c.status === 'Suspenso' ? tone('Suspenso', 'neutral', 'st-na') : c.status === 'Em onboarding' ? tone('Por assinar', 'warning', 'st-ad') : tone('Em vigor', 'success', 'i-check') }], R.clients, { sticky: true, label: 'Contratos' }));
  S['s16-honorarios'] = (q) => {
    const honorarios = R.fees.filter(filtroCarteira);
    const tot = honorarios.reduce((a, f) => a + f.value, 0); const debt = honorarios.reduce((a, f) => a + f.debt, 0);
    return page('Honorários e cobranças', 'O ERP não emite faturas: regista honorários e referencia o documento emitido no software certificado. Valores fictícios.', `${btn('Exportar conta corrente', { icon: 'i-download', action: 'toast', attrs: 'data-msg="Exportação simulada."' })}`,
      `<div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="kpi"><div class="k-label">Honorários de novembro</div><div class="k-value">${eur(tot)}</div></div><div class="kpi alert"><div class="k-label">Em dívida (vencidos)</div><div class="k-value">${eur(debt)}</div><div class="k-note">${ic('i-alert', 'i-sm')}${honorarios.filter((f) => f.debt).length} clientes</div></div><div class="kpi"><div class="k-label">Recebido em dezembro</div><div class="k-value">${eur(honorarios.filter((f) => f.paid).reduce((a, f) => a + f.value, 0))}</div></div></div>
      ${q.f === 'vencidos' ? `<div class="filter-chip mt-4" role="status">${ic('i-funnel', 'i-sm')}Filtro do painel: só honorários vencidos <a href="#/s16-honorarios">Remover filtro</a> <a href="#/s03-dashboard">Voltar ao painel</a></div>` : ''}
      <div class="mt-4">${table([{ h: 'Cliente', f: (f) => clientLink(C(f.client)) }, { h: 'Período', f: (f) => f.period }, { h: 'Documento (software certificado)', f: (f) => esc(f.doc) }, { h: 'Valor', f: (f) => eur(f.value), cls: 'num' }, { h: 'Vencimento', f: (f) => fmtD(f.due) }, { h: 'Dívida anterior', f: (f) => (f.debt ? `<strong style="color:var(--danger)">${eur(f.debt)}</strong>` : '<span class="muted">0,00 €</span>'), cls: 'num' }, { h: 'Estado', f: (f) => (f.paid ? tone('Pago', 'success', 'i-check') : f.debt ? tone(`Vencido, ${f.reminders} lembrete(s)`, 'danger', 'st-at') : tone('Por vencer', 'neutral', 'st-pe')) }, { h: '<span class="sr-only">Ações</span>', f: (f) => (f.paid ? '' : `${btn('Registar recebimento', { cls: 'btn-sm', action: 'pay', attrs: `data-id="${f.id}"` })} ${f.debt ? btn('Enviar lembrete', { cls: 'btn-sm btn-ghost', action: 'remind', attrs: `data-id="${f.id}"` }) : ''}`) }], q.f === 'vencidos' ? honorarios.filter((f) => f.debt) : honorarios, { sticky: true, label: 'Honorários', empty: 'Sem honorários vencidos.' })}</div>`);
  };

  /* ---------- Documentos (S19) e pedidos (S20) ---------- */
  // Modo real: envio em lote; cada ficheiro vai para o cliente e a pasta do nome (worker/documentos-nome.mjs).
  const docUp = { files: [], linhas: [], enviando: false };
  const PASTAS = ['Fiscal', 'Segurança Social', 'Financeiro', 'Contratos', 'Outros'];
  const linkFicheiro = (d) => `<a href="/api/documentos/ficheiro?id=${encodeURIComponent(d.id)}" download>${esc(d.name)}</a>`;
  function diretorios(q, ano, grupos) {
    const base = {vista:'pastas',ano,mes:q.mes || '',ob:q.ob || ''};
    const caminho = extra => esc(url('s17-documentos',{...base,...extra}));
    const grupo = grupos.find(g => g.c.id === q.c);
    const cliente = grupo?.c;
    const pastas = cliente ? pastasDe(cliente.id) : [];
    const pasta = pastas.find(p => p.id === q.dir);
    const raiz = `<a href="${caminho({})}">Clientes · ${ano}</a>`;
    const trilho = cliente ? ` / <a href="${caminho({c:cliente.id})}">${esc(cliente.name)}</a>${pasta ? ' / ' + esc(pasta.nome) : ''}` : '';
    const acima = cliente ? `<a class="btn btn-sm" href="${caminho(pasta ? {c:cliente.id} : {})}">↑ Subir</a>` : '';
    const linha = (params,nome,tipo,n) => `<a class="dir-item" href="${caminho(params)}"><span>${ic('i-folder')}${esc(nome)}</span><span>${tipo}</span><span>${plural(n,'ficheiro','ficheiros')}</span></a>`;
    let itens;
    if (!cliente) {
      const pode = app.real && podeP('documentos.criar');
      itens = grupos.map(g => `<div class="dir-item"><a href="${caminho({c:g.c.id})}" class="dir-nome">${ic('i-folder')}${esc(g.c.name)}</a><span>Cliente</span><span>${plural(g.docs.length,'ficheiro','ficheiros')} ${pode ? btn('Gerir pastas',{action:'pastas-editar',cls:'btn-sm',icon:'i-pencil',attrs:'data-id="' + esc(g.c.id) + '"'}) : ''}</span></div>`).join('');
    }
    else if (!pasta) itens = pastas.map(p => linha({c:cliente.id,dir:p.id},p.nome,'Pasta',grupo.docs.filter(d => d.pasta === p.id).length)).join('');
    else itens = grupo.docs.filter(d => d.pasta === pasta.id).sort((a,b) => a.name.localeCompare(b.name,'pt')).map(d =>
      `<div class="dir-item"><span>${ic('i-file')}${linkFicheiro(d)}</span><span>${esc(d.kind)}</span><span>${esc(d.period)} ${moverDoc(d)}</span></div>`).join('');
    return `<nav class="dir-path" aria-label="Caminho">${acima}<span>${raiz}${trilho}</span></nav>
      <div class="dir-item dir-head"><span>Nome</span><span>Tipo</span><span>${pasta ? 'Período' : 'Conteúdo'}</span></div>
      ${itens || '<p class="muted mt-2">Sem itens para o período e filtros selecionados.</p>'}`;
  }
  function mapaDocumental(q, ano, linhas) {
    const clientes = [...carteiraVisivel()].sort((a,b) => a.name.localeCompare(b.name, 'pt'));
    const nome = x => x.manual || OB(x.def)?.short || x.def;
    const tipos = [...new Set(linhas.map(nome))].sort((a,b) => a.localeCompare(b, 'pt'));
    const filtro = (k, label, itens, todos) => `<div class="field"><label for="arquivo-${k}">${label}</label><select class="select" id="arquivo-${k}" data-doc-f="${k}">${opcoes(todos ? [['', todos], ...itens] : itens, k === 'ano' ? String(ano) : q[k] || '')}</select></div>`;
    const anoAtual = R.TODAY.getFullYear(), anoMin = R.docs.reduce((min, f) => +f.ano ? Math.min(min, +f.ano) : min, Math.min(anoAtual - 6, ano)), anoMax = Math.max(anoAtual + 1, ano);
    const filtros = filtro('ano', 'Ano', Array.from({length:anoMax - anoMin + 1}, (_,i) => String(anoMax-i))) +
      filtro('c','Cliente', clientes.map(c => [c.id,c.name]), 'Todos os clientes') +
      filtro('mes','Mês', MONTHS.map((m,i) => [String(i+1),m]), 'Todos os meses') +
      filtro('ob','Obrigação', tipos, 'Todas as obrigações') +
      (q.vista === 'pastas' ? '' : filtro('p','Pasta', [...new Set(clientes.filter(c => !q.c || c.id === q.c).flatMap(c => pastasDe(c.id).map(p => p.nome)))], 'Todas as pastas'));
    const grupos = new Map(clientes.filter(c => !q.c || c.id === q.c).map(c => [c.id, {c, obs:[], docs:[]}]));
    for (const x of linhas) {
      if ((!q.mes || +q.mes === x.mes) && (!q.ob || nome(x) === q.ob)) grupos.get(x.cliente)?.obs.push(x);
    }
    for (const f of R.docs) {
      if (+f.ano === ano && (!q.mes || +q.mes === +f.mes) && (!q.p || q.p === nomePasta(f)) && (!q.doc || q.doc === f.id))
        grupos.get(f.client)?.docs.push(f);
    }
    const filtrados = [...grupos.values()].filter(g => (!q.ob || g.obs.length) && (!(q.p || q.doc) || g.docs.length));
    const dirs = q.vista === 'pastas';
    // RD-UX-11: no acompanhamento só aparecem clientes com ficheiros no ano e filtros escolhidos (um cliente escolhido de propósito
    // continua visível). É só apresentação: nada é apagado e a falta de documentos não significa falta de obrigações.
    const visiveis = dirs ? filtrados : filtrados.filter(g => g.docs.length || (q.c && g.c.id === q.c));
    const ocultos = filtrados.length - visiveis.length;
    const totalFicheiros = visiveis.reduce((n, g) => n + g.docs.length, 0);
    const navegar = vista => esc(url('s17-documentos',{vista,ano,c:q.c || '',mes:q.mes || '',ob:q.ob || ''}));
    const topo = `<nav class="tabs" aria-label="Vista documental">
      <a class="tab" aria-selected="${!dirs}" href="${navegar('mapa')}">Acompanhamento</a>
      <a class="tab" aria-selected="${dirs}" href="${navegar('pastas')}">${ic('i-folder')} Diretórios</a></nav>
      <div class="doc-filtros">${filtros}${link(dirs ? '#/s17-documentos?vista=pastas' : '#/s17-documentos','Limpar filtros')}${app.real && podeP('documentos.criar') ? (q.c ? btn('Gerir pastas',{action:'pastas-editar',cls:'btn-primary',icon:'i-folder',attrs:'data-id="' + esc(q.c) + '"'}) : '') : ''}</div>`;
    if (dirs) return topo + diretorios(q,ano,visiveis);
    const blocos = visiveis.map(({c,obs,docs}) => {
      const meses = new Map();
      function grupo(i) {
        if (!meses.has(i)) meses.set(i, {obs:[],docs:[]});
        return meses.get(i);
      }
      for (const x of obs) grupo(x.mes).obs.push(x);
      for (const f of docs) grupo(+f.mes || (f.trimestre ? 12 + Number(f.trimestre) : 17)).docs.push(f);
      const corpo = [...meses].sort(([a],[b]) => a-b).map(([m,g]) => {
        const titulo = MONTHS[m-1] || (m === 17 ? 'Anual' : (m-12) + '.º trimestre');
        const href = url('s06-ficha-cliente',{id:c.id,tab:'obrigacoes',y:ano,m:m-1});
        return `<section><h3>${titulo}</h3>
          ${g.obs.map(x => `<div><a href="${esc(href)}">${esc(nome(x))}</a><span>${esc(x.manual ? 'Manual' : ST(x.estado)?.label || x.estado)}</span><span>${x.prazo ? fmtD(dia(x.prazo)) : 'Sem prazo'}</span></div>`).join('')}
          ${g.docs.map(f => `<div>${linkFicheiro(f)}<span>${esc(f.kind)}</span><span>${esc(nomePasta(f))}</span></div>`).join('')}
          </section>`;
      }).join('');
      return `<details class="rd-doc-group" ${q.c || visiveis.length === 1 ? 'open' : ''}><summary>${esc(c.name)} <span>${plural(obs.length,'obrigação','obrigações')} · ${plural(docs.length,'ficheiro','ficheiros')}</span></summary>
        ${corpo || '<p class="muted">Sem registos no período.</p>'}
        <div class="doc-cli-acoes"><a href="${esc(url('s06-ficha-cliente',{id:c.id,tab:'documentacao'}))}">Abrir ficha do cliente →</a>${app.real && podeP('documentos.criar') ? btn('Gerir pastas',{action:'pastas-editar',cls:'btn-sm',icon:'i-pencil',attrs:'data-id="' + esc(c.id) + '"'}) : ''}</div></details>`;
    }).join('');
    return `${topo}
      <p class="muted rd-doc-resumo" data-doc-resumo>${plural(visiveis.filter(g => g.docs.length).length,'cliente','clientes')} com documentos · ${plural(totalFicheiros,'ficheiro','ficheiros')}. Os ficheiros aparecem pelo período de arquivo. O filtro de obrigação seleciona os clientes e não confirma a entrega.${ocultos ? ` ${plural(ocultos,'cliente sem documentos','clientes sem documentos')} neste período não ${ocultos === 1 ? 'é apresentado' : 'são apresentados'}; a falta de documentos não significa falta de obrigações.` : ''} Pedidos por responder: <a href="#/s18-pedidos-documentos">Pedidos de documentos</a>.</p>
      ${blocos || '<p class="rd-doc-vazio">Nenhum cliente tem documentos para estes filtros. Altere o ano ou os filtros, ou consulte os pedidos de documentos.</p>'}`;
  }
  function documentosReal(q) {
    const ano = /^20\d{2}$/.test(q.ano) ? +q.ano : R.docs.find(f => f.id === q.doc)?.ano || R.TODAY.getFullYear();
    const envio = podeOrganizar() && podeP('documentos.criar') ? panel('Enviar documentos', `<label class="doc-drop" data-doc-drop>${ic('i-upload')}<b>Arraste os ficheiros para aqui ou clique para escolher</b><span>Pode enviar vários de uma vez. O nome indica o cliente, o tipo e o período: <code>razao_dinamica_iva_12_26.pdf</code>. Também aceita o NIF no lugar do nome, <code>t4</code> para trimestre e só o ano com 4 algarismos.</span><input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.xls,.xlsx,.docx,.csv,.xml" data-doc-ficheiros class="sr-only"></label><div data-doc-previa aria-live="polite">${previaDocs()}</div>`) : '';
    queueMicrotask(async () => {
      const box = $('[data-mapa-documental]');
      if (!box) return;
      try {
        const dados = await pedir('documentos/acompanhamento?ano=' + ano);
        if (box.isConnected) box.innerHTML = mapaDocumental(q, ano, dados.linhas);
      } catch {
        box.innerHTML = '<p role="alert">Não foi possível carregar o mapa.</p><button class="btn">Tentar novamente</button>';
        box.querySelector('button').onclick = render;
      }
    });
    return page('Gestão documental', 'Acompanhamento de clientes e obrigações', '',
      envio + '<section class="sup doc-global" data-mapa-documental aria-live="polite">A carregar o mapa…</section>' + barraMais('documentos', R.docs.length + ' documentos'));
  }
  function previaDocs() {
    if (!docUp.linhas.length) return '';
    const ok = docUp.linhas.filter((l) => !l.erro && !l.feito).length;
    const estado = (l) => l.feito ? tone(l.feito, l.falhou ? 'danger' : 'success', l.falhou ? 'i-alert' : 'i-check') : l.erro ? tone(l.erro, 'danger', 'i-alert') : tone('Pronto a enviar', 'neutral', 'i-clock');
    return table([{ h: 'Ficheiro', f: (l) => esc(l.nome) }, { h: 'Cliente', f: (l) => l.cliente && C(l.cliente) ? esc(C(l.cliente).name) : '' }, { h: 'Pasta', f: (l) => esc(l.pasta || '') }, { h: 'Período', f: (l) => l.ano ? (l.mes ? String(l.mes).padStart(2, '0') + '/' : l.trimestre ? l.trimestre + '.º T ' : '') + l.ano : '' }, { h: 'Resultado', f: estado }], docUp.linhas, { label: 'Ficheiros escolhidos' }) +
      `<div class="doc-acoes">${btn(ok ? `Carregar ${ok} documento${ok > 1 ? 's' : ''}` : 'Nada para carregar', { cls: 'btn-primary', icon: 'i-upload', action: 'doc-enviar', attrs: ok && !docUp.enviando ? '' : 'disabled' })}${btn('Limpar', { action: 'doc-limpar' })}</div>`;
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-doc-escolher]')) $('[data-doc-ficheiros]')?.click(); });
  async function escolherDocs(files) {
    docUp.files = [...files].slice(0, 100);
    const r = await pedir('documentos/classificar', { nomes: docUp.files.map((f) => f.name) });
    docUp.linhas = r.ficheiros.map((l, i) => ({ ...l, erro: l.erro || (docUp.files[i].size > 15 * 1024 * 1024 ? 'Acima de 15 MB.' : '') }));
    const box = $('[data-doc-previa]'); if (box) box.innerHTML = previaDocs();
  }
  async function enviarDocs() {
    docUp.enviando = true;
    for (let i = 0; i < docUp.linhas.length; i++) {
      const l = docUp.linhas[i]; if (l.erro || l.feito) continue;
      try {
        const res = await pedidoEquipa('/api/documentos/carregar', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Nome': encodeURIComponent(docUp.files[i].name) }, body: docUp.files[i] });
        const d = await res.json(); if (!res.ok) throw new Error(d.erro);
        R.docs.unshift(d.documento); l.feito = 'Carregado';
      } catch (e) { l.feito = e.message || 'Falhou.'; l.falhou = true; }
      const box = $('[data-doc-previa]'); if (box) box.innerHTML = previaDocs();
    }
    docUp.enviando = false; render();
  }
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches && t.matches('[data-doc-ficheiros]') && t.files.length) escolherDocs(t.files).catch((err) => toast(err.message || 'Não foi possível ler os ficheiros.'));
    if (t.matches && t.matches('[data-doc-f]')) { const q = { ...Object.fromEntries(new URLSearchParams(location.hash.split('?')[1] || '')), [t.dataset.docF]: t.value }; delete q.doc; if (t.dataset.docF === 'c') { delete q.dir; delete q.p; } if (t.dataset.docF === 'ano') delete q.ob; location.hash = url('s17-documentos', q); }
  });
  document.addEventListener('dragover', (e) => { if (e.target.closest && e.target.closest('[data-doc-drop]')) e.preventDefault(); });
  document.addEventListener('drop', (e) => { if (e.target.closest && e.target.closest('[data-doc-drop]')) { e.preventDefault(); escolherDocs(e.dataTransfer.files).catch((err) => toast(err.message || 'Não foi possível ler os ficheiros.')); } });
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('[data-action="doc-enviar"], [data-action="doc-limpar"]'); if (!a) return;
    if (a.dataset.action === 'doc-enviar') enviarDocs(); else { docUp.files = []; docUp.linhas = []; render(); }
  });
  S['s17-documentos'] = (q) => app.real ? documentosReal(q) : page('Documentos', (C(q.c) ? 'Cliente: ' + esc(C(q.c).name) + '. ' : '') + 'Arquivo por cliente e período, com versões e prazo de retenção. Prazos de retenção por validar (GDPR_ASSESSMENT.md).', ((C(q.c) ? link('#/s06-ficha-cliente?id=' + q.c + '&tab=documentos', 'Voltar à ficha', '', 'i-left') : '') + btn('Carregar', { cls: 'btn-primary', icon: 'i-upload', action: 'toast', attrs: 'data-msg="Carregamento simulado."' })),
    `<div class="grid" style="grid-template-columns:minmax(200px,240px) minmax(0,1fr)" id="doc-grid">${panel('Pastas', `<ul class="checklist">${['Todos os clientes', 'Padaria Lumivale, Lda', '2026', 'Novembro', 'Outubro', 'Documentos do gabinete'].map((f, i) => `<li style="padding-left:${[0, 0, 12, 24, 24, 0][i]}px">${ic('i-file', 'i-sm')}<a href="#/s17-documentos">${f}</a></li>`).join('')}</ul>`)}
    <div>${table([{ h: 'Documento', f: (d) => `${ic('i-file', 'i-sm')} ${esc(d.name)}` }, { h: 'Cliente', f: (d) => clientLink(C(d.client)) }, { h: 'Tipo', f: (d) => esc(d.kind) }, { h: 'Período', f: (d) => d.period }, { h: 'Origem', f: (d) => esc(d.by) }, { h: 'Tamanho', f: (d) => d.size, cls: 'num' }, { h: 'Retenção', f: (d) => d.retention }, { h: 'Estado', f: (d) => tone(d.status, d.status === 'Validado' ? 'success' : 'warning', d.status === 'Validado' ? 'i-check' : 'st-ad') }, { h: '<span class="sr-only">Ações</span>', f: (d) => btn('Versões', { cls: 'btn-sm', action: 'doc-versions', attrs: `data-name="${esc(d.name)}"` }) }], R.docs.filter(doc => filtroCarteira(doc) && (!q.c || doc.client === q.c) && (!q.doc || doc.id === q.doc)), { sticky: true, label: 'Documentos' })}</div></div>`);
  S['s18-pedidos-documentos'] = (q) => {
    if (app.real) return bPedidosReal(q); // B10: pedidos reais (helpers no fim do ficheiro)
    const list = R.requests.filter(r => filtroCarteira(r) && (!q.c || r.client === q.c) && (q.f !== 'abertos' || r.status !== 'Respondido'));
    if (q.new) setTimeout(() => openNewRequest(q.new === '1' ? null : q.new), 0);
    const tones = { 'Enviado': ['neutral', 'st-pe'], 'Lembrete 1 enviado': ['warning', 'st-ad'], 'Lembrete 2 enviado': ['warning', 'st-ad'], 'Respondido': ['success', 'i-check'], 'Escalado ao responsável': ['danger', 'st-at'] };
    return page('Pedidos de documentos', 'Pedidos ao cliente com lembretes automáticos (D+3 e D+6, proposta) e escalada após o último lembrete. Um pedido ligado a uma obrigação deixa-a Com impedimento, com o título do pedido como motivo, até ser validado.', podeOrganizar() ? btn('Novo pedido', { cls: 'btn-primary', icon: 'i-plus', action: 'new-request' }) : '',
      (q.f === 'abertos' ? `<div class="filter-chip" role="status">${ic('i-funnel', 'i-sm')}Filtro do painel: só pedidos abertos (${list.length}) <a href="#/s18-pedidos-documentos">Remover filtro</a> <a href="#/s03-dashboard">Voltar ao painel</a></div>` : '') + table([{ h: 'Pedido', f: (p) => `${esc(p.title)}<div class="sub">${p.id}</div>` }, { h: 'Cliente', f: (p) => clientLink(C(p.client)) }, { h: 'Enviado', f: (p) => fmtD(p.sent) }, { h: 'Prazo', f: (p) => fmtD(p.due) }, { h: 'Itens entregues', f: (p) => `${p.status === 'Respondido' ? 3 : p.items[0]}/${p.items[1]}`, cls: 'num' }, { h: 'Estado', f: (p) => tone(p.status, tones[p.status][0], tones[p.status][1]) }], list, { sticky: true, label: 'Pedidos de documentos', empty: 'Sem pedidos abertos. Todos os documentos pedidos foram entregues.' }));
  };
  function openNewRequest(cid, oid) {
    if (!podeOrganizar()) { toast('O perfil tem acesso só de leitura aos pedidos.', { error: true }); return; }
    const clientes = R.clients.filter(podeVer);
    const c = cid ? clientes.find(x => x.id === cid) : clientes[0];
    if (!c) { toast('Cliente indisponível para este perfil.', { error: true }); return; }
    openLayer('drawer', 'Novo pedido de documentos', `<div class="field"><label for="nr-c">Cliente</label><select class="select" id="nr-c">${clientes.map((x) => `<option value="${x.id}" ${x.id === c.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div><div class="field"><label for="nr-t">Assunto</label><input class="input" id="nr-t" value="${esc(oid ? OB(oid).name + ' · ' + MONTHS[app.map.m] + ' ' + app.map.y : 'Documentos de novembro de 2026')}"></div><fieldset class="field" style="border:0;padding:0"><legend class="label">Itens pedidos</legend>${['Extratos bancários', 'Faturas de compra', 'Mapa de horas e faltas', 'Outro (descrever)'].map((t, i) => `<label class="check" style="margin:4px 0"><input type="checkbox" ${i < 2 ? 'checked' : ''}> ${t}</label>`).join('')}</fieldset><div class="field"><label for="nr-d">Prazo</label><input class="input" id="nr-d" type="date" value="2026-12-15"></div><div class="field"><label for="nr-l">Lembretes</label><select class="select" id="nr-l"><option>Automáticos: 3 e 6 dias após envio</option><option>Sem lembretes</option></select></div><div class="alert a-info">${ic('i-info')}<p>Envio simulado. Nenhuma mensagem é enviada ao cliente neste ambiente.</p></div>`,
      `${btn('Cancelar', { action: 'close-layer' })}${btn('Enviar pedido', { cls: 'btn-primary', action: 'send-request' })}`);
  }

  /* ---------- Horas (S21), rentabilidade (S22) ---------- */
  S['s19-registo-horas'] = (q) => {
    if (app.real) return aRegistoHoras(q || {}); /* A: vista diária e mensal (D08) */
    const days = ['Seg 07', 'Ter 08', 'Qua 09', 'Qui 10', 'Sex 11'];
    const lines = [['Padaria Lumivale, Lda', 'Lançamentos', [1.5, 0, 2, 0, 0]], ['Brisamar Têxteis, SA', 'Salários', [0, 3, 0, 0, 0]], ['Clínica Serravento, Lda', 'IVA', [1, 1, 0.5, 0, 0]], ['Interno', 'Formação', [0, 0, 1, 0, 0]]];
    return page('Registo de horas', 'Semana de 07/12 a 11/12/2026, Tiago Freitas (fictício). Horas alimentam a rentabilidade por cliente.', `${btn('Iniciar cronómetro', { icon: 'i-clock', action: 'toast', attrs: 'data-msg="Cronómetro iniciado (simulação)."' })}${btn('Submeter semana', { cls: 'btn-primary', action: 'toast', attrs: 'data-msg="Semana submetida para aprovação do CC (simulação)."' })}`,
      `<div class="table-wrap" role="region" aria-label="Folha de horas" tabindex="0"><table class="dt"><thead><tr><th scope="col" class="sticky-col">Cliente e atividade</th>${days.map((d) => `<th scope="col" class="num">${d}</th>`).join('')}<th scope="col" class="num">Total</th></tr></thead><tbody>${lines.map((l, li) => `<tr><th scope="row" class="sticky-col" style="font-weight:400">${esc(l[0])} <span class="sub">${l[1]}</span></th>${l[2].map((h, i) => `<td class="num"><input class="input" style="width:64px;text-align:right" value="${h ? String(h).replace('.', ',') : ''}" aria-label="${esc(l[0])}, ${days[i]}, horas" inputmode="decimal"></td>`).join('')}<td class="num"><strong>${String(l[2].reduce((a, b) => a + b, 0)).replace('.', ',')} h</strong></td></tr>`).join('')}</tbody></table></div>
      <div class="mt-4">${panel('Registos recentes da equipa', table([{ h: 'Data', f: (h) => fmtD(h.date) }, { h: 'Pessoa', f: (h) => avatar(h.user, true) }, { h: 'Cliente', f: (h) => clientLink(C(h.client)) }, { h: 'Atividade', f: (h) => h.activity }, { h: 'Horas', f: (h) => String(h.h).replace('.', ','), cls: 'num' }, { h: 'Faturável', f: (h) => (h.billable ? 'Sim' : 'Não') }], R.hours.slice(0, 10)), '', true)}</div>`);
  };
  S['s20-rentabilidade'] = () => {
    if (app.real) return rentabilidadeReal();
    const rate = 32; // custo hora fictício
    const rows = R.clients.slice(0, 30).map((c, i) => { const h = 4 + ((i * 7) % 15); const cost = h * rate; return { c, h, cost, margin: c.fee - cost }; }).sort((a, b) => a.margin - b.margin);
    return page('Rentabilidade', `Avença contra custo do tempo registado em novembro. Custo hora fictício de ${eur(rate)}.`, btn('Exportar', { icon: 'i-download', action: 'toast', attrs: 'data-msg="Exportação simulada."' }),
      table([{ h: 'Cliente', f: (r) => clientLink(r.c) }, { h: 'Avença', f: (r) => eur(r.c.fee), cls: 'num' }, { h: 'Horas', f: (r) => r.h, cls: 'num' }, { h: 'Custo do tempo', f: (r) => eur(r.cost), cls: 'num' }, { h: 'Margem', f: (r) => `<span style="color:${r.margin < 0 ? 'var(--danger)' : 'var(--success)'};font-weight:600">${r.margin < 0 ? ic('st-at', 'i-sm') + ' ' : ''}${eur(r.margin)}</span>`, cls: 'num' }, { h: 'Margem %', f: (r) => Math.round((r.margin / r.c.fee) * 100) + '%', cls: 'num' }, { h: 'Sugestão', f: (r) => (r.margin < 0 ? tone('Rever avença', 'danger', 'i-alert') : '') }], rows, { sticky: true, label: 'Rentabilidade por cliente' }));
  };

  /* ---------- Leads (S23), equipa (S24), relatórios (S25), auditoria (S26), integrações (S27), configurações (S28) ---------- */
  /* Leads reais: lista por estado, ficha, notas e conversão em cliente (worker/leads.mjs). */
  const ESTADOS_LEAD = ['Novo', 'Contactado', 'Qualificado', 'Proposta enviada', 'Ganho', 'Perdido'];
  const podeLeads = (l) => app.real ? (l ? l.podeEditar === true : R.crm?.criar === true) : ['SG','AD','AF','CC'].includes(app.perfil);
  const nomeLead = (l) => [l.nome, l.apelido].filter(Boolean).join(' ');
  const toneLead = (e) => tone(e, e === 'Ganho' ? 'success' : e === 'Perdido' ? 'neutral' : e === 'Novo' ? 'warning' : 'info', e === 'Ganho' ? 'i-check' : e === 'Perdido' ? 'st-na' : 'st-ex');
  const ORIGEM_LEAD = { home: 'Site', 'landing-page': 'Landing page', site: 'Site', manual: 'Registo interno' };
  const quando = (ms) => new Date(ms).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' });
  function leadsReal(q) {
    if (q.id) return fichaLead(R.leads.find((l) => l.id === q.id));
    const estado = ESTADOS_LEAD.includes(q.estado) ? q.estado : '';
    const termo = busca(q.q || '');
    const conta = (e) => R.leads.filter((l) => !e || l.estado === e).length;
    const lista = R.leads.filter((l) => (!estado || l.estado === estado) && (!termo || busca([nomeLead(l), l.email, l.empresa, l.telefone].join(' ')).includes(termo)));
    const aba = (e, t) => `<a class="tab" href="${esc(url('s21-leads', { estado: e, q: q.q || '' }))}" ${e === estado ? 'aria-current="true" aria-selected="true"' : ''}>${t}<span class="count">${conta(e)}</span></a>`;
    const novo = podeLeads() ? `<details class="panel lead-novo"><summary class="panel-head"><h2>Registar lead</h2></summary><form class="panel-body" data-lead-novo><div class="grid g-2">
      <label class="field">Nome (obrigatório)<input class="input" name="nome" maxlength="80" required autocomplete="off"></label><label class="field">Apelido<input class="input" name="apelido" maxlength="80" autocomplete="off"></label>
      <label class="field">Email (obrigatório)<input class="input" name="email" type="email" maxlength="160" required autocomplete="off"></label><label class="field">Telefone<input class="input" name="telefone" type="tel" maxlength="20" inputmode="tel" placeholder="912 345 678"></label>
      <label class="field">Empresa<input class="input" name="empresa" maxlength="130"></label><label class="field">Serviço<input class="input" name="servico" maxlength="80"></label></div>
      <label class="field">Mensagem ou contexto<textarea class="input" name="mensagem" maxlength="2000" rows="3"></textarea></label>
      <label class="check"><input type="checkbox" name="consentimento"> O contacto autorizou o tratamento dos dados</label>
      <p class="mt-2" role="alert" data-lead-erro></p><button class="btn btn-primary" type="submit">Guardar lead</button></form></details>` : '';
    return page('Leads', 'Contactos do site e registos diretos. Cada lead avança pelo pipeline até ser convertido em cliente.', ['SG','AD'].includes(app.perfil) ? btn('Autorizar edição de leads', {action:'lead-permissoes'}) : '',
      `${novo}<form class="toolbar mt-4" data-leads-filtro><input type="hidden" name="estado" value="${esc(estado)}"><span class="search-input">${ic('i-search', 'i-sm')}<input class="input" type="search" name="q" value="${esc(q.q || '')}" placeholder="Nome, email, empresa ou telefone" aria-label="Pesquisar leads"></span><button class="btn" type="submit">Pesquisar</button></form>
      <nav class="tabs" aria-label="Estados do pipeline">${aba('', 'Todos')}${ESTADOS_LEAD.map((e) => aba(e, e)).join('')}</nav>` +
      table([{ h: 'Contacto', f: (l) => `<a href="${esc(url('s21-leads', { id: l.id }))}">${esc(nomeLead(l))}</a><div class="sub">${esc(l.email)}</div>` },
        { h: 'Empresa', f: (l) => esc(l.empresa) || '<span class="muted">Sem empresa</span>' }, { h: 'Serviço', f: (l) => esc(l.servico) },
        { h: 'Recebido', f: (l) => quando(l.criadoEm) }, { h: 'Origem', f: (l) => esc(ORIGEM_LEAD[l.origem] || l.origem) }, { h: 'Estado', f: (l) => toneLead(l.estado) }],
      lista, { label: 'Leads', rowAttr: (l) => `data-href="${esc(url('s21-leads', { id: l.id }))}"`, emptyTitle: R.leads.length ? 'Sem leads neste filtro' : 'Sem leads acessíveis', empty: R.leads.length ? 'Escolha outro estado ou limpe a pesquisa.' : 'O seu perfil ou atribuição limita os leads que pode consultar. Peça acesso à administração se precisar.', emptyActions: '' }));
  }
  function fichaLead(l) {
    const voltar = link('#/s21-leads', 'Voltar aos leads', '', 'i-left');
    if (!l) return page('Lead indisponível', 'O lead não existe ou foi removido.', voltar, '');
    const cli = l.cliente && R.clients.find((c) => c.id === l.cliente);
    const aviso = avisoLead && avisoLead.id === l.id ? `<div class="alert a-${avisoLead.tipo}" role="${avisoLead.tipo === 'success' ? 'status' : 'alert'}" data-lead-aviso>${ic(avisoLead.tipo === 'success' ? 'i-check' : 'i-alert')}<p>${esc(avisoLead.texto)}</p></div>` : '';
    const tel = l.telefone ? `<a href="tel:${esc((l.ddi + l.telefone).replace(/\s/g, ''))}">${esc(l.ddi + ' ' + l.telefone)}</a>` : '<span class="muted">Sem telefone</span>';
    const dados = `<dl class="dl"><dt>Email</dt><dd><a href="mailto:${esc(l.email)}">${esc(l.email)}</a></dd><dt>Telefone</dt><dd>${tel}</dd><dt>Empresa</dt><dd>${esc(l.empresa) || '<span class="muted">Sem empresa</span>'}</dd><dt>Serviço</dt><dd>${esc(l.servico) || '<span class="muted">Não indicado</span>'}</dd><dt>Consentimento</dt><dd>${l.consentimento ? 'Aceite' : 'Não registado'}</dd><dt>Origem</dt><dd>${esc(ORIGEM_LEAD[l.origem] || l.origem)}${l.dispositivo ? ' (' + (l.dispositivo === 'mobile' ? 'telemóvel' : 'computador') + ')' : ''}</dd><dt>Recebido</dt><dd>${quando(l.criadoEm)}</dd></dl>`;
    const pipeline = l.cliente
      ? `<div class="alert a-success">${ic('i-check')}<p>Convertido em cliente: ${cli ? clientLink(cli) : 'cliente fora da sua carteira'}.</p></div>`
      : podeLeads(l) ? `<form data-lead-estado="${esc(l.id)}" data-versao="${l.versao}"><label class="field">Estado<select class="select" name="estado">${ESTADOS_LEAD.map((e) => `<option${e === l.estado ? ' selected' : ''}>${e}</option>`).join('')}</select></label><p role="alert" data-lead-erro></p><div class="lead-acoes"><button class="btn" type="submit">Guardar estado</button>${link(url('s05-novo-cliente', { lead: l.id }), 'Converter em cliente', 'btn-primary', 'i-plus')}</div></form>`
      : `<p>${toneLead(l.estado)}</p>`;
    const notas = (l.notas.length ? `<ul class="lead-notas">${l.notas.map((n) => `<li><p>${esc(n.corpo)}</p><span class="muted">${esc(n.autor)}, ${quando(n.em)}</span></li>`).join('')}</ul>` : '<p class="muted">Sem notas.</p>') +
      (podeLeads(l) ? `<form class="mt-2" data-lead-nota="${esc(l.id)}"><label class="field">Nova nota<textarea class="input" name="corpo" maxlength="2000" rows="3" required></textarea></label><p role="alert" data-lead-erro></p><button class="btn" type="submit">Adicionar nota</button></form>` : '');
    return page(nomeLead(l), `${toneLead(l.estado)}`, voltar,
      `${aviso} ${!podeLeads(l) ? `<div class="alert a-info" role="status">${ic('i-info')}<p>Só leitura: não tem autorização para editar este lead.</p></div>` : ''}<div class="grid g-2"><div>${panel('Contacto', dados)}<div class="mt-4">${panel('Mensagem', l.mensagem ? `<p class="lead-msg">${esc(l.mensagem)}</p>` : '<p class="muted">Sem mensagem.</p>')}</div></div><div>${panel('Pipeline', pipeline)}<div class="mt-4">${panel('Notas', notas)}${['SG','AD'].includes(app.perfil) ? `<div class="panel mt-4"><div class="panel-head"><h2>Atribuição</h2></div><div class="panel-body"><form data-lead-atribuir="${esc(l.id)}" data-versao="${l.versao}"><label class="field">Responsável do lead<select name="utilizador" class="select" required><option value="">Escolha explicitamente</option>${R.users.filter(u => ['SG','AD','AF','CC'].includes(u.role)).map(u => `<option value="${esc(u.id)}">${esc(u.name)}</option>`).join('')}</select></label><p data-lead-erro role="alert"></p><button class="btn" type="submit">Atribuir lead</button></form></div></div>` : ''}${podeLeads(l) ? `<div class="panel mt-4"><div class="panel-head"><h2>Conversa</h2></div><div class="panel-body"><form data-lead-conversa="${esc(l.id)}"><label class="field">Resumo da conversa (simulada, sem envio)<textarea class="input" name="corpo" maxlength="2000" required></textarea></label><p data-lead-erro role="alert"></p><button class="btn" type="submit">Registar conversa simulada</button></form></div></div>` : ''}<div class="mt-4">${panel('Conversas e eventos', (l.registos || []).map(n => '<p>'+esc(n.tipo === 'conversa' ? 'Conversa simulada, sem envio: ' : 'Evento: ')+esc(n.corpo)+'<br><small>'+esc(n.autor ? U(n.autor).name : 'CRM anterior')+' · '+esc(quando(n.criado_em))+'</small></p>').join('') || '<p>Sem registos.</p>')}</div></div></div></div>`);
  }
  S['s21-leads'] = (q) => app.real ? (avisoLead && avisoLead.id !== (q || {}).id && (avisoLead = null), leadsReal(q || {})) : page('Leads e onboarding', 'Continuidade do CRM atual: estados Novo, Contactado, Qualificado, Proposta enviada, Ganho, Perdido. Leads fictícias.', link('#/s05-novo-cliente', 'Novo cliente direto', '', 'i-plus'),
    table([{ h: 'Lead', f: (l) => esc(l.name) + fict }, { h: 'Serviço', f: (l) => l.service }, { h: 'Estado', f: (l) => tone(l.stage, l.stage === 'Ganho' ? 'success' : l.stage === 'Perdido' ? 'neutral' : 'info', l.stage === 'Ganho' ? 'i-check' : l.stage === 'Perdido' ? 'st-na' : 'st-ex') }, { h: 'Responsável', f: (l) => avatar(l.owner, true) }, { h: 'Avença proposta', f: (l) => eur(l.value), cls: 'num' }, { h: '<span class="sr-only">Ações</span>', f: (l) => (l.stage === 'Ganho' ? btn('Converter em cliente', { cls: 'btn-sm btn-primary', action: 'convert', attrs: `data-id="${l.id}"` }) : '') }], R.leads, { label: 'Leads' }));
  let teamTab = 'Utilizadores';
  S['s23-permissoes'] = (q) => {
    if (app.real) return q?.cargo ? paginaCargoC1(q.cargo) : permissoesC1();
    const tabs = ['Utilizadores', 'Papéis e permissões', 'Acessos temporários'];
    const body = {
      'Utilizadores': table([{ h: 'Nome', f: (u) => avatar(u.id) + fict }, { h: 'Email', f: (u) => u.email }, { h: 'Função', f: (u) => R.FUNCOES[u.role] }, { h: 'Último acesso', f: (u, i) => '09/12/2026' }, { h: 'Estado', f: () => tone('Ativo', 'success', 'i-check') }], R.users, { label: 'Utilizadores' }),
      'Papéis e permissões': `<p class="muted">Matriz em vigor. V ver, C criar, E editar, A aprovar, X exportar, R revelar; c carteira, * todos.</p>${table([{ h: 'Módulo', f: (r) => r[0] }].concat(['AD', 'AF'].map((k, i) => ({ h: k === 'AD' ? 'Administrador' : 'Administrativo', f: (r) => r[i + 1] }))), [['Cofre de acessos', 'V R*', 'V R*'], ['Mapa mensal', 'V E A X*', 'V E X*'], ['Fecho mensal', 'V A*, reabrir', 'V E*'], ['Honorários', 'V C E A X*', '-'], ['Rentabilidade', 'V X*', '-'], ['Contas e permissões', 'V C E*', '-'], ['Registo de ações', 'V*', '-']], { sticky: true, label: 'Matriz de permissões' })}`,
      'Acessos temporários': `${table([{ h: 'Beneficiário', f: (r) => avatar(r[0], true) }, { h: 'Âmbito', f: (r) => r[1] }, { h: 'Motivo', f: (r) => r[2] }, { h: 'Validade', f: (r) => r[3] }, { h: 'Estado', f: (r) => r[4] }], [['u5', 'M05 V E, 3 clientes', 'Substituição em férias (fictício)', '09/12 a 23/12/2026', tone('Ativo', 'success', 'i-check')], ['u6', 'M04 R, 1 cliente', 'Pedido fora da carteira', '4 h', tone('A aguardar aprovação', 'warning', 'st-ad')]], { label: 'Acessos temporários' })}<p class="mt-2">${btn('Pedir acesso temporário', { cls: 'btn-primary', action: 'toast', attrs: 'data-msg="Pedido enviado ao sócio-gestor (simulação)."' })}</p>`
    };
    return page('Utilizadores e permissões', 'Papéis, carteiras e acessos temporários.', btn('Convidar utilizador', { cls: 'btn-primary', icon: 'i-plus', action: 'toast', attrs: 'data-msg="Convite simulado."' }),
      `<div class="tabs" role="tablist">${tabs.map((t) => `<button type="button" role="tab" class="tab" aria-selected="${t === teamTab}" data-action="team-tab" data-tab="${t}">${t}</button>`).join('')}</div><div role="tabpanel">${body[teamTab]}</div>`);
  };
  S['s24-relatorios'] = () => page('Relatórios', 'Modelos com exportação Excel e PDF. Cada exportação fica registada na auditoria.', '',
    table([{ h: 'Relatório', f: (r) => `<strong>${r[0]}</strong><div class="sub">${r[1]}</div>` }, { h: 'Formatos', f: (r) => r[2] }, { h: 'Última geração', f: (r) => r[3] }, { h: '<span class="sr-only">Ações</span>', f: (r) => btn('Gerar', { cls: 'btn-sm', icon: 'i-download', action: 'toast', attrs: `data-msg="Relatório ${esc(r[0])} gerado (simulação, dados sintéticos)."` }) }],
      [['Mapa mensal de obrigações', 'Estados, fases e evidências por cliente', 'Excel, PDF', '08/12/2026'], ['Obrigações em atraso', 'Por responsável e por cliente', 'Excel, PDF', '09/12/2026'], ['Conta corrente de honorários', 'Dívida e antiguidade', 'Excel', '01/12/2026'], ['Rentabilidade por cliente', 'Avença, horas e margem', 'Excel', '30/11/2026'], ['Carga da equipa', 'Horas planeadas e registadas', 'Excel, PDF', 'Nunca'], ['Registo de revelações de acessos', 'Para auditoria do cofre', 'Excel', '01/12/2026']], { label: 'Relatórios' }));
  /* ---------- Acompanhamento da produção (só leitura, Proprietário e Administrador) ---------- */
  const acomp = { dados: null, erro: false, semana: '', vista: 'atraso' };
  const diaCurto = (iso) => { const [, m, d] = String(iso).split('-'); return d + '/' + m; };
  const atrasoTxt = (n) => n === 1 ? '1 dia' : n + ' dias';
  S['acompanhamento-producao'] = (q) => {
    if (q.semana !== undefined && q.semana !== acomp.semana) { acomp.semana = /^20\d{2}-\d{2}-\d{2}$/.test(q.semana) ? q.semana : ''; acomp.dados = null; }
    return page('Acompanhamento da produção', 'Tudo o que está a acontecer no gabinete: documentos, entregas e atividade de cada colaborador. Só leitura.', '',
      `<div data-acomp>${acomp.dados ? acompHtml(acomp.dados) : stateBox('loading', { title: 'A carregar o acompanhamento' })}</div>`);
  };
  function acompHtml(d) {
    const t = d.totais, de = d.semana.de, ate = d.semana.ate;
    const somaDias = (iso, n) => { const x = new Date(iso + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
    const nav = `<nav class="toolbar acomp-nav rd-semana-nav" aria-label="Semana apresentada"><a class="btn btn-ghost rd-semana-anterior" rel="prev" href="${url('acompanhamento-producao', { semana: somaDias(de, -7) })}">${ic('i-left', 'i-sm')} Semana anterior</a><strong class="sem-intervalo rd-semana-atual" aria-live="polite"><span class="rd-semana-rotulo">${acomp.semana ? 'Semana' : 'Esta semana'}</span> <time datetime="${de}">${diaCurto(de)}</time> a <time datetime="${ate}">${diaCurto(ate)}/${ate.slice(0, 4)}</time></strong><a class="btn btn-ghost rd-semana-seguinte" rel="next" href="${url('acompanhamento-producao', { semana: somaDias(de, 7) })}">Semana seguinte ${ic('i-right', 'i-sm')}</a>${acomp.semana ? `<a class="btn btn-ghost rd-semana-hoje" href="#/acompanhamento-producao">Voltar a esta semana</a>` : ''}</nav>`;
    // Seis cartões, todos botões: levam à lista que gerou o número (nesta mesma página), com nome acessível completo.
    const k = (cls, icon, label, v, note, alvo) => `<button type="button" class="kpi-card ${cls}${v === 0 ? ' zero' : ''}" data-acomp-ir="${alvo}" aria-label="${esc(label + ': ' + v + (note ? '. ' + note : '') + '. Ir para a lista')}"><span class="ico">${ic(icon)}</span><span><span class="lbl">${label}</span><span class="val rd-num">${v}</span>${note ? `<span class="note">${note}</span>` : ''}</span></button>`;
    const docsSemana = t.documentosPrazoSemana + t.documentosRecebidosSemana;
    const kpis = `<div class="kpi-row">
      ${k('danger', 'i-alert', 'Documentos em atraso', t.documentosEmAtraso, 'Pedidos por receber, hoje', 'ac-doc-atraso')}
      ${k('doc', 'i-inbox', 'Documentos da semana', docsSemana, t.documentosPrazoSemana + ' com prazo · ' + t.documentosRecebidosSemana + ' recebidos', 'ac-doc-semana')}
      ${k('danger', 'i-alert', 'Obrigações em atraso', t.obrigacoesAtrasadas, 'Todos os meses, hoje' + (t.obrigacoesPorValidar ? ' · mais ' + t.obrigacoesPorValidar + ' com regra por validar' : ''), 'ac-obr-atraso')}
      ${k('', 'i-check-sq', 'Entregas da semana', t.entregasSemana, 'Submetidas ou concluídas', 'ac-entregas')}
      ${k('danger', 'i-tasks', 'Tarefas em atraso', t.tarefasAtrasadas, t.tarefasConcluidasSemana + ' concluídas na semana', 'ac-tk-atraso')}
      ${k('', 'i-clock', 'Horas registadas', String(t.horasSemana).replace('.', ',') + ' h', 'Toda a equipa, na semana', 'ac-colab')}
    </div>
    <p class="muted acomp-nota">«Em atraso» mostra a situação de hoje (${diaCurto(d.hoje)}) e não muda com a semana escolhida. Documentos, entregas, tarefas concluídas e horas são da semana ${diaCurto(de)} a ${diaCurto(ate)}.</p>`;
    const tab = (cols, rows, vazioT, vazio, label) => table(cols, rows, { label, cls: 'rd-adapt', sticky: true, emptyIcon: 'i-check', emptyTitle: vazioT, empty: vazio });
    const lnkCli = (id, nome) => id ? `<a href="${url('s06-ficha-cliente', { id })}">${esc(nome)}</a>` : esc(nome);
    const nomeOb = (r) => (OB(r.obrigacao)?.name || r.obrigacao) + (r.ano !== undefined ? ' · ' + MONTHS[r.mes].toLowerCase() + ' ' + r.ano : '');
    const sec = (id, titulo, corpo, extra, total, lista) => `<div class="acomp-sec" id="${id}" tabindex="-1">${panel(titulo, corpo + (total > lista.length ? `<p class="muted acomp-corte">A mostrar ${lista.length} de ${total}.</p>` : ''), extra || '', true)}</div>`;
    const colab = tab([
      { h: 'Colaborador', f: (c) => `<strong>${esc(c.nome)}</strong><br><span class="muted">${esc(c.cargo)}</span>${c.perfilAnterior ? ' ' + tone('perfil anterior', 'neutral') : ''}` },
      { h: 'Entregas', cls: 'num', f: (c) => c.entregasSemana },
      { h: 'Tarefas fechadas', cls: 'num', f: (c) => c.tarefasConcluidasSemana },
      { h: 'Documentos', cls: 'num', f: (c) => c.documentosSemana },
      { h: 'Horas', cls: 'num', f: (c) => String(c.horasSemana).replace('.', ',') + ' h' },
      { h: 'Tarefas abertas', cls: 'num', f: (c) => c.tarefasAbertas },
      { h: 'Em atraso hoje', f: (c) => c.tarefasAtrasadas + c.obrigacoesAtrasadas ? tone(c.tarefasAtrasadas + (c.tarefasAtrasadas === 1 ? ' tarefa' : ' tarefas') + ' · ' + c.obrigacoesAtrasadas + (c.obrigacoesAtrasadas === 1 ? ' obrigação' : ' obrigações'), 'danger') : '<span class="muted">Nenhum</span>' },
      { h: 'Última atividade', f: (c) => c.ultimaAtividade ? QUANDO(c.ultimaAtividade) : '<span class="muted">Sem atividade</span>' },
    ], d.colaboradores, 'Sem atividade registada', 'Ainda ninguém registou trabalho nesta semana.', 'Atividade por colaborador');
    const atraso = tab([
      { h: 'Cliente', f: (r) => lnkCli(r.clienteId, r.cliente) }, { h: 'Documento pedido', f: (r) => esc(r.titulo) },
      { h: 'Prazo', f: (r) => diaCurto(r.prazo) }, { h: 'Atraso', f: (r) => tone(atrasoTxt(r.diasAtraso), 'danger') },
    ], d.docsAtraso, 'Nenhum documento em atraso', 'Todos os pedidos aos clientes estão dentro do prazo.', 'Documentos em atraso');
    // Lista única «Documentos da semana»: pedidos com prazo na semana + documentos recebidos na semana (soma igual ao cartão).
    const linhasDocs = [
      ...d.docsSemanaPrazo.map((r) => ({ dia: r.prazo, cliente: r.cliente, clienteId: r.clienteId, doc: r.titulo, quando: 'Prazo ' + diaCurto(r.prazo), sit: r.estado === 'recebido' ? tone('Recebido, por validar', 'warning') : tone('Pedido em aberto', 'neutral') })),
      ...d.docsRecebidos.map((r) => ({ dia: r.dia, cliente: r.cliente, doc: r.nome, quando: 'Recebido ' + diaCurto(r.dia), sit: tone('Recebido' + (r.por ? ' · ' + esc(r.por) : ''), 'success') })),
    ].sort((x, y) => x.dia.localeCompare(y.dia));
    const semanaDocs = tab([
      { h: 'Cliente', f: (r) => lnkCli(r.clienteId, r.cliente) }, { h: 'Documento', f: (r) => esc(r.doc) },
      { h: 'Data', f: (r) => r.quando }, { h: 'Situação', f: (r) => r.sit },
    ], linhasDocs, 'Sem documentos nesta semana', 'Nenhum pedido vence e nenhum documento foi recebido nesta semana.', 'Documentos da semana');
    const obrAtraso = tab([
      { h: 'Cliente', f: (r) => lnkCli(r.clienteId, r.cliente) }, { h: 'Obrigação', f: (r) => esc(nomeOb(r)) }, { h: 'Responsável', f: (r) => esc(r.responsavel) },
      { h: 'Prazo', f: (r) => diaCurto(r.prazo) }, { h: 'Atraso', f: (r) => tone(atrasoTxt(r.diasAtraso), 'danger') + (r.porValidar ? ' ' + tone('Regra por validar', 'warning') : '') },
    ], d.obrigacoesAtraso || [], 'Nenhuma obrigação em atraso', 'Todas as obrigações estão dentro do prazo.', 'Obrigações em atraso');
    const ent = tab([
      { h: 'Dia', f: (r) => diaCurto(r.dia) }, { h: 'Cliente', f: (r) => esc(r.cliente) }, { h: 'Obrigação', f: (r) => esc(nomeOb(r)) }, { h: 'Resultado', f: (r) => tone(r.estado, r.estado === 'Concluída' ? 'success' : 'info') }, { h: 'Por', f: (r) => esc(r.por) },
    ], d.entregas, 'Sem entregas', 'Nenhuma obrigação foi submetida ou concluída nesta semana.', 'Entregas da semana');
    const tkAtraso = tab([
      { h: 'Cliente', f: (r) => esc(r.cliente) }, { h: 'Tarefa', f: (r) => esc(r.titulo) }, { h: 'Responsável', f: (r) => esc(r.responsavel) }, { h: 'Prazo', f: (r) => diaCurto(r.prazo) }, { h: 'Atraso', f: (r) => tone(atrasoTxt(r.diasAtraso), 'danger') },
    ], d.tarefasAtraso, 'Nenhuma tarefa em atraso', 'Todas as tarefas abertas estão dentro do prazo.', 'Tarefas em atraso');
    const tkFeitas = tab([
      { h: 'Dia', f: (r) => diaCurto(r.dia) }, { h: 'Cliente', f: (r) => esc(r.cliente) }, { h: 'Tarefa', f: (r) => esc(r.titulo) }, { h: 'Fechada por', f: (r) => esc(r.por) }, { h: 'Responsável', f: (r) => esc(r.responsavel) },
    ], d.tarefasConcluidas || [], 'Sem tarefas concluídas', 'Nenhuma tarefa foi concluída nesta semana.', 'Tarefas concluídas na semana');
    const movimentos = (d.recente || []).filter(eventoOperacional);
    const recente = movimentos.length ? movimentosHtml(movimentos) : '<p class="muted">Sem movimentos de trabalho recentes. Entradas e saídas de sessão não são apresentadas aqui.</p>';
    const lim = d.limite || 500;
    // Zero Scroll: três vistas, atrasos primeiro; cada lista rola dentro do seu painel.
    const v = acomp.vista || 'atraso';
    const abas = [['atraso', 'Em atraso hoje', t.documentosEmAtraso + t.obrigacoesAtrasadas + t.tarefasAtrasadas], ['semana', 'Semana', docsSemana + t.entregasSemana + t.tarefasConcluidasSemana], ['equipa', 'Equipa e movimentos', null]];
    const tabs = `<div class="seg acomp-abas" role="group" aria-label="Vista do acompanhamento">${abas.map(([id, nomeV, nV]) => `<button type="button" data-acomp-vista="${id}" aria-pressed="${v === id}">${nomeV}${nV === null ? '' : ` <span class="n">${nV}</span>`}</button>`).join('')}</div>`;
    return `${nav}${kpis}${tabs}
      <div class="acomp-vistas" data-vista="${v}">
      <div class="acomp-g acomp-g3" data-g="atraso">${sec('ac-doc-atraso', 'Documentos em atraso hoje (' + t.documentosEmAtraso + ')', atraso, link('#/s18-pedidos-documentos', 'Pedidos', 'btn btn-ghost btn-sm'), t.documentosEmAtraso, d.docsAtraso)}${sec('ac-obr-atraso', 'Obrigações em atraso hoje (' + t.obrigacoesAtrasadas + ')', obrAtraso, link('#/s08-mapa-mensal', 'Mapa mensal', 'btn btn-ghost btn-sm'), t.obrigacoesAtrasadas, d.obrigacoesAtraso || [])}${sec('ac-tk-atraso', 'Tarefas em atraso hoje (' + t.tarefasAtrasadas + ')', tkAtraso, link('#/s11-tarefas-lista', 'Tarefas', 'btn btn-ghost btn-sm'), t.tarefasAtrasadas, d.tarefasAtraso)}</div>
      <div class="acomp-g acomp-g3" data-g="semana">${sec('ac-doc-semana', 'Documentos da semana (' + docsSemana + ')', semanaDocs, '', docsSemana, linhasDocs)}${sec('ac-entregas', 'Entregas da semana (' + t.entregasSemana + ')', ent, '', t.entregasSemana, d.entregas)}${sec('ac-tk-feitas', 'Tarefas concluídas na semana (' + t.tarefasConcluidasSemana + ')', tkFeitas, '', t.tarefasConcluidasSemana, d.tarefasConcluidas || [])}</div>
      <div class="acomp-g acomp-g2" data-g="equipa">${sec('ac-colab', 'Atividade por colaborador', colab, '', 0, [])}${panel('Movimentos recentes', recente, podeP('auditoria.consultar') ? link('#/s25-auditoria', 'Ver registo completo', 'btn btn-ghost btn-sm') : '')}</div>
      </div>
      <p class="muted">Atualizado em ${new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}. Contagens a partir dos registos do ERP; as horas só incluem o que a equipa registou. A conclusão de uma tarefa conta na data em que foi fechada no histórico${d.tarefasSemDataConclusao ? '; ' + d.tarefasSemDataConclusao + (d.tarefasSemDataConclusao === 1 ? ' tarefa concluída sem data no histórico não entra' : ' tarefas concluídas sem data no histórico não entram') + ' na contagem' : ''}. Listas até ${lim} linhas.</p>`;
  }
  // Em ecrãs estreitos cada linha vira um cartão: cada célula leva o nome da coluna.
  function rotularTabelasAcomp(alvo) {
    alvo.querySelectorAll('table.dt').forEach((tb) => {
      const nomes = [...tb.querySelectorAll('thead th')].map((h) => h.textContent.trim());
      tb.querySelectorAll('tbody tr').forEach((tr) => [...tr.children].forEach((c, i) => { if (nomes[i]) c.setAttribute('data-label', nomes[i]); }));
    });
  }
  document.addEventListener('click', (e) => {
    const aba = e.target.closest('[data-acomp-vista]');
    const b = aba || e.target.closest('[data-acomp-ir]'); if (!b) return;
    const MAPA = { 'ac-doc-atraso': 'atraso', 'ac-obr-atraso': 'atraso', 'ac-tk-atraso': 'atraso', 'ac-doc-semana': 'semana', 'ac-entregas': 'semana', 'ac-colab': 'equipa' };
    const vista = aba ? aba.dataset.acompVista : MAPA[b.dataset.acompIr]; if (!vista) return;
    acomp.vista = vista;
    const raiz = b.closest('[data-acomp]'); const vistas = raiz && raiz.querySelector('.acomp-vistas'); if (vistas) vistas.dataset.vista = vista;
    raiz && raiz.querySelectorAll('[data-acomp-vista]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.acompVista === vista)));
    const alvo = aba ? null : document.getElementById(b.dataset.acompIr); if (alvo) alvo.focus({ preventScroll: true });
  });
  async function carregarAcompanhamento() {
    const alvo = document.querySelector('[data-acomp]'); if (!alvo || !app.real) return;
    try { acomp.dados = await pedir('acompanhamento' + (acomp.semana ? '?semana=' + acomp.semana : '')); acomp.erro = false; alvo.innerHTML = acompHtml(acomp.dados); rotularTabelasAcomp(alvo); }
    catch (x) { alvo.innerHTML = x.status === 403 ? stateBox('denied', { title: 'Sem permissão', text: 'O seu cargo não inclui o acompanhamento da produção.', actions: '' }) : stateBox('error', { title: 'Acompanhamento indisponível', text: 'O servidor não respondeu. Tente novamente.', actions: btn('Tentar novamente', { cls: 'btn-primary', icon: 'i-refresh', action: 'recarregar-acompanhamento' }) }); }
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-action="recarregar-acompanhamento"]')) carregarAcompanhamento(); });
  S['s25-auditoria'] = (q) => app.real ? page('Auditoria', 'Ninguém edita nem apaga eventos.', '',
    superficie(`<form class="toolbar" data-auditoria-filtro><select class="select" name="acao" aria-label="Tipo de ação">${[['', 'Todas as ações'], ['cliente', 'Clientes'], ['obrigacoes', 'Obrigações'], ['tarefa', 'Tarefas'], ['horas', 'Horas'], ['acesso', 'Cofre e acessos'], ['cofre', 'Consultas e alertas do cofre'], ['login', 'Sessões'], ['reautenticacao', 'Confirmações de palavra-passe'], ['utilizador', 'Equipa'], ['palavra', 'Palavras-passe']].map(([v, t]) => `<option value="${v}"${(q.acao || '') === v ? ' selected' : ''}>${t}</option>`).join('')}</select><select class="select" name="cliente" aria-label="Cliente"><option value="">Todos os clientes</option>${carteiraVisivel().slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-PT')).map((c) => `<option value="${esc(c.id)}"${(q.cliente || '') === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select><input class="input" type="date" name="de" value="${esc(q.de || '')}" aria-label="Desde"><input class="input" type="date" name="ate" value="${esc(q.ate || '')}" aria-label="Até"><button class="btn" type="submit">Filtrar</button>${q.acao || q.de || q.ate || q.cliente ? link('#/s25-auditoria', 'Limpar filtros', 'btn-ghost') : ''}</form>`, `<div data-auditoria-lista>${stateBox('loading')}</div>`))
  : page('Auditoria', 'Registo imutável de eventos. Ninguém edita ou apaga registos, incluindo o administrador.', btn('Exportar', { icon: 'i-download', action: 'toast', attrs: 'data-msg="Exportação simulada (fica registada)."' }),
    `<div class="toolbar"><span class="search-input">${ic('i-search', 'i-sm')}<input class="input" type="search" placeholder="Utilizador, cliente ou ação" aria-label="Pesquisar eventos"></span><select class="select" aria-label="Tipo de evento"><option>Todos os eventos</option><option>Revelações de acesso</option><option>Alterações de estado</option><option>Exportações</option><option>Sessões</option></select><input class="input" type="date" value="2026-12-09" aria-label="Data"></div>
    ${table([{ h: 'Data e hora', f: (a) => a.at.toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }) }, { h: 'Utilizador', f: (a) => avatar(a.user, true) }, { h: 'Ação', f: (a) => esc(a.action) }, { h: 'Cliente', f: (a) => clientLink(C(a.client)) }, { h: 'IP', f: (a) => a.ip }, { h: 'Detalhe', f: (a) => `<span class="muted">${esc(a.detail)}</span>` }], R.audit, { sticky: true, label: 'Eventos de auditoria' })}`);
  S['s26-integracoes'] = () => {
    const t = { 'Confirmada': ['success', 'i-check'], 'Tecnicamente possível por validar': ['info', 'st-rv'], 'Dependente de autorização': ['warning', 'st-ad'], 'Dependente de fornecedor': ['warning', 'st-ad'], 'Indisponível': ['danger', 'st-bl'], 'Fora do âmbito inicial': ['neutral', 'st-na'] };
    return page('Integrações', 'Classificação M21. Não se assumem APIs públicas sem confirmação.', '', table([{ h: 'Integração', f: (i) => `<strong>${esc(i.name)}</strong>` }, { h: 'Classificação', f: (i) => tone(i.cls, t[i.cls][0], t[i.cls][1]) }, { h: 'Nota', f: (i) => `<span class="muted">${esc(i.note)}</span>` }], R.integrations, { label: 'Integrações' }));
  };
  const ROTULO_EMAIL = { pendente: 'Pendente', simulado: 'Simulado (não enviado)', enviado: 'Enviado', falhou: 'Falhou', cancelado: 'Cancelado' };
  const ROTULO_TIPO = { alerta_prazos: 'Alerta de prazos', alerta_documentos: 'Alerta de documentos', pedido_documentos: 'Pedido de documentos', recuperacao: 'Recuperação de palavra-passe' };
  async function cfgCarregar() {
    if (app.cfgA) return; app.cfgA = true;
    try {
      const { configuracoes } = await pedir('configuracoes'); app.cfg = configuracoes;
      app.filaEmails = podeP('equipa.gerir') ? await pedir('emails').catch(() => null) : null;
      app.priv = podeP('equipa.gerir') ? await pedir('privacidade').catch(() => null) : null;
    } catch { app.cfg = 'erro'; }
    app.cfgA = false; if (parse().slug === 's27-configuracoes') render();
  }
  function cfgFilaPainel() {
    const q = app.filaEmails; if (!q) return '';
    const resumo = Object.entries(q.resumo).map(([e, n]) => `${ROTULO_EMAIL[e] || e}: ${n}`).join(' · ') || 'Fila vazia';
    const aviso = q.modo === 'ensaio' ? `<div class="alert a-warn">${ic('i-alert')}<p><strong>Modo de ensaio.</strong> Nenhum e-mail sai do sistema: ficam como "Simulado". Para enviar a sério é preciso configurar o fornecedor de e-mail no servidor.</p></div>` : '';
    const linhas = table([{ h: 'Quando', f: (e) => quando(e.criadoEm) }, { h: 'Tipo', f: (e) => esc(ROTULO_TIPO[e.tipo] || e.tipo) }, { h: 'Para', f: (e) => esc(e.para) }, { h: 'Assunto', f: (e) => esc(e.assunto) },
      { h: 'Estado', f: (e) => esc(ROTULO_EMAIL[e.estado] || e.estado) + (e.erro ? `<div class="sub">${esc(e.erro)}</div>` : '') },
      { h: '<span class="sr-only">Ações</span>', f: (e) => e.estado === 'pendente' ? btn('Cancelar', { cls: 'btn-sm', attrs: `data-cfg="cancelar" data-id="${esc(e.id)}"` }) : '' }], q.emails, { label: 'Fila de e-mails', emptyTitle: 'Fila vazia', empty: 'Ainda não há e-mails na fila.' });
    return '<div class="mt-4">' + panel('Fila de e-mails', `${aviso}<p class="muted">${esc(resumo)}</p>${linhas}`, btn('Processar fila agora', { attrs: 'data-cfg="processar"' })) + '</div>';
  }
  document.addEventListener('click', async (e) => {
    const a = e.target.closest && e.target.closest('[data-cfg]'); if (!a) return;
    if (a.dataset.cfg === 'recarregar') { app.cfg = null; render(); return; }
    a.disabled = true;
    try {
      await pedir('emails', a.dataset.cfg === 'processar' ? { acao: 'processar' } : { acao: 'cancelar', id: a.dataset.id });
      app.filaEmails = await pedir('emails'); toast(a.dataset.cfg === 'processar' ? 'Fila processada.' : 'E-mail cancelado.'); render();
    } catch (x) { toast(x.status ? x.message : 'Servidor indisponível.', { error: true }); a.disabled = false; }
  });
  /* Privacidade do cliente (RGPD): só o Administrador. Pedido, prévia de impacto, confirmação e execução (desligada por omissão). */
  const ROTULO_PRIV = { pedido: 'Pedido criado', previsto: 'Prévia feita', executado: 'Executado', cancelado: 'Cancelado' };
  function privLista(titulo, itens, comQtd = true) {
    if (!itens.length) return '';
    return '<h4 class="mt-4">' + esc(titulo) + '</h4><ul>' + itens.map((i) => '<li>' + esc(typeof i === 'string' ? i : i.rotulo) + (comQtd && i.quantidade != null ? ' <strong>(' + i.quantidade + ')</strong>' : '') + (i.motivo ? '<div class="sub">' + esc(i.motivo) + '</div>' : '') + '</li>').join('') + '</ul>';
  }
  function privPainel() {
    const q = app.priv; if (!q) return '';
    const ex = q.execucao;
    const aviso = ex.ativo
      ? '<div class="alert a-warn">' + ic('i-alert') + '<p><strong>Modo ' + esc(ex.modo === 'real' ? 'real' : 'de ensaio') + '.</strong> ' + (ex.modo === 'ensaio' ? 'A execução só deve ser usada em bases fictícias.' : 'A execução altera dados reais e não se desfaz.') + '</p></div>'
      : '<div class="alert a-info">' + ic('i-lock') + '<p><strong>Execução desligada.</strong> ' + esc(ex.motivo || '') + ' Pode pedir e ver a prévia de impacto, mas nada é alterado.</p></div>';
    const opcoes = R.clients.map((c) => '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>').join('');
    const novo = '<div class="field"><label for="priv-cliente">Cliente</label><select class="select" id="priv-cliente">' + opcoes + '</select></div>'
      + '<div class="field"><label for="priv-motivo">Motivo do pedido (opcional)</label><input class="input" id="priv-motivo" maxlength="300"></div>'
      + '<label class="check" style="display:flex;margin:6px 0"><input type="checkbox" id="priv-nif"> Substituir também o NIF por um número de substituição</label>'
      + '<p class="sub">Por omissão o NIF fica, por obrigação de conservação fiscal.</p>';
    const tabela = table([{ h: 'Cliente', f: (p) => esc(p.clienteNome || '') }, { h: 'Estado', f: (p) => esc(ROTULO_PRIV[p.estado] || p.estado) + (p.modo ? ' (' + esc(p.modo) + ')' : '') }, { h: 'Criado', f: (p) => quando(p.criadoEm) },
      { h: '<span class="sr-only">Ações</span>', f: (p) => (p.estado === 'executado' ? btn('Ver resultado', { cls: 'btn-sm', attrs: 'data-priv="ver" data-id="' + esc(p.id) + '"' }) : p.estado === 'cancelado' ? '' : btn(p.estado === 'previsto' ? 'Ver prévia' : 'Fazer prévia de impacto', { cls: 'btn-sm', attrs: 'data-priv="previa" data-id="' + esc(p.id) + '"' }) + ' ' + btn('Cancelar pedido', { cls: 'btn-sm', attrs: 'data-priv="cancelar" data-id="' + esc(p.id) + '"' })) }],
      q.pedidos, { label: 'Pedidos de privacidade', emptyTitle: 'Sem pedidos', empty: 'Ainda não há pedidos de privacidade.' });
    return '<div class="mt-4">' + panel('Privacidade do cliente (RGPD)', aviso + '<p class="muted">Desidentifica os dados autorizados do cliente, revoga acessos e cancela e-mails pendentes. É uma desidentificação parcial: o histórico protegido e os dados sujeitos a conservação ficam, e os ficheiros no armazenamento externo não são tocados.</p>' + novo + '<div class="mt-2">' + btn('Criar pedido', { cls: 'btn-primary', attrs: 'data-priv="criar"' }) + '</div><div class="mt-4">' + tabela + '</div>') + '</div>';
  }
  function privModal(p, q) {
    const pv = p.previa, rs = p.resultado;
    let corpo;
    if (rs) corpo = '<div class="alert a-info">' + ic('i-info') + '<p>' + esc(rs.aviso) + ' Execução em modo ' + esc(rs.modo) + '.</p></div>' + privLista('Desidentificado', rs.desidentificado) + privLista('Revogado', rs.revogado) + privLista('Cancelado', rs.cancelado) + privLista('Preservado', rs.preservado) + privLista('Pendências', rs.pendencias, false);
    else if (pv) corpo = '<p><strong>' + esc(pv.cliente.nome) + '</strong> (NIF a terminar em ' + esc(pv.cliente.nifTermina) + ')</p><div class="alert a-warn">' + ic('i-alert') + '<p>' + esc(pv.aviso) + '</p></div>'
      + privLista('Vai ser desidentificado', pv.desidentificar) + privLista('Vai ser revogado', pv.revogar) + privLista('Vai ser cancelado', pv.cancelar) + privLista('Fica preservado', pv.preservar) + privLista('Pendências (não tratadas por este fluxo)', pv.pendencias, false)
      + (q.execucao.ativo ? '<div class="field mt-4"><label for="priv-texto">Para confirmar, escreva ' + esc(q.frase) + '</label><input class="input" id="priv-texto" autocomplete="off"></div>' : '');
    else corpo = '<p>Sem prévia.</p>';
    const exec = !rs && pv && q.execucao.ativo;
    openLayer('modal', rs ? 'Resultado da desidentificação' : 'Prévia de impacto', corpo + '<p role="alert" class="err" data-priv-erro hidden></p>',
      btn('Fechar', { action: 'close-layer' }) + (exec ? btn('Executar desidentificação', { cls: 'btn-primary', attrs: 'data-priv-exec="' + esc(p.id) + '" data-hash="' + esc(p.previaHash || '') + '"' }) : ''));
  }
  async function privRecarregar() { app.priv = await pedir('privacidade'); render(); }
  document.addEventListener('click', async (e) => {
    const a = e.target.closest && e.target.closest('[data-priv],[data-priv-exec]'); if (!a) return;
    const erro = (x) => { const m = x.status ? x.message : 'Servidor indisponível.'; const c = $('[data-priv-erro]'); if (c) { c.textContent = m; c.hidden = false; } else toast(m, { error: true }); };
    a.disabled = true;
    try {
      if (a.dataset.privExec) {
        const r = await pedirC1('privacidade', { acao: 'executar', id: a.dataset.privExec, confirmar: true, texto: ($('#priv-texto') || {}).value || '', previaHash: a.dataset.hash }, 'Para executar a desidentificação, confirme a sua palavra-passe.');
        app.priv = await pedir('privacidade'); closeLayer(); render(); privModal(r.pedido, app.priv); return;
      }
      const acao = a.dataset.priv, id = a.dataset.id;
      if (acao === 'criar') {
        const r = await pedir('privacidade', { acao: 'criar', cliente: $('#priv-cliente').value, motivo: $('#priv-motivo').value.trim(), substituirNif: $('#priv-nif').checked });
        toast(r.repetido ? 'Já existia um pedido em curso para este cliente.' : 'Pedido criado.'); await privRecarregar(); return;
      }
      if (acao === 'cancelar') { await pedir('privacidade', { acao: 'cancelar', id }); toast('Pedido cancelado.'); await privRecarregar(); return; }
      let p = app.priv.pedidos.find((x) => x.id === id);
      if (acao === 'previa') p = (await pedir('privacidade', { acao: 'previa', id })).pedido;
      app.priv = await pedir('privacidade'); render(); privModal(app.priv.pedidos.find((x) => x.id === id) || p, app.priv);
    } catch (x) { erro(x); a.disabled = false; }
  });
  // Pedido de documentos por e-mail: prévia (nada é enviado) e depois confirmação explícita.
  document.addEventListener('click', async (e) => {
    const a = e.target.closest && e.target.closest('[data-b-email]'); if (!a) return;
    const id = a.dataset.bEmail;
    try {
      const pv = await pedir('pedidos/email-previa', { pedido: id });
      const hist = pv.historico.length ? `<p class="sub">Envios anteriores: ${pv.historico.map((h) => esc(ROTULO_EMAIL[h.estado] || h.estado) + ' em ' + esc(quando(h.em))).join('; ')}</p>` : '';
      openLayer('modal', 'Enviar pedido por e-mail', `<dl class="dl"><dt>Para</dt><dd>${esc(pv.para)}</dd><dt>Assunto</dt><dd>${esc(pv.assunto)}</dd><dt>Anexos</dt><dd>Nenhum</dd></dl>
        <pre class="pre-wrap" style="white-space:pre-wrap;margin:12px 0;font:inherit">${esc(pv.corpo)}</pre>${hist}
        ${pv.modo === 'ensaio' ? `<div class="alert a-warn">${ic('i-alert')}<p>Modo de ensaio: o e-mail <strong>não</strong> será enviado ao cliente, apenas registado como simulado.</p></div>` : ''}
        <p role="alert" class="err" data-email-erro hidden></p>`,
        `${btn('Cancelar', { action: 'close-layer' })}${btn('Confirmar e enviar', { cls: 'btn-primary', attrs: `data-b-email-ok="${esc(id)}"` })}`);
    } catch (x) { toast(x.status ? x.message : 'Servidor indisponível.', { error: true }); }
  });
  document.addEventListener('click', async (e) => {
    const a = e.target.closest && e.target.closest('[data-b-email-ok]'); if (!a) return;
    a.disabled = true;
    try {
      const r = await pedir('pedidos/email-enviar', { pedido: a.dataset.bEmailOk, confirmar: true });
      closeLayer();
      toast({ simulado: 'Modo de ensaio: o e-mail NÃO foi enviado (registado como simulado).', enviado: 'E-mail enviado.', pendente: 'E-mail em fila: será enviado no próximo processamento.', falhou: 'O envio falhou. Veja a fila de e-mails nas Configurações.' }[r.estado] || 'Pedido registado.', { error: r.estado === 'falhou' });
    } catch (x) { const c = $('[data-email-erro]'); if (c) { c.textContent = x.status ? x.message : 'Servidor indisponível.'; c.hidden = false; } a.disabled = false; }
  });
  S['s27-configuracoes'] = () => {
    // Sem endpoint de configurações no servidor: em modo real não há gravação, por isso só consulta.
    const ro = !GESTAO.includes(app.role) || app.real;
    if (app.real) {
      const dl = (linhas) => `<dl class="dl">${linhas.map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>`;
      const admin = podeP('equipa.gerir');
      if (!app.cfg) { cfgCarregar(); return page('Configurações', '', '', stateBox('loading')); }
      if (app.cfg === 'erro') return page('Configurações', '', '', stateBox('error', { text: 'Não foi possível carregar as configurações.', actions: btn('Tentar novamente', { cls: 'btn-primary', attrs: 'data-cfg="recarregar"' }) }));
      const c = app.cfg, d = admin ? '' : 'disabled';
      const campo = (k, rotulo, tipo, extra = '') => `<div class="field"><label for="cfg-${k}">${rotulo}</label><input class="input" id="cfg-${k}" data-cfg-chave="${k}" type="${tipo}" value="${esc(String(c[k]))}" ${extra} ${d}></div>`;
      const marca = (k, rotulo) => `<label class="check" style="display:flex;margin:6px 0"><input type="checkbox" data-cfg-chave="${k}" ${c[k] ? 'checked' : ''} ${d}> ${rotulo}</label>`;
      const formulario = `<form data-form="cfg-gravar" novalidate>
        <div class="grid g-2 cfg-grelha"><div class="cfg-col">${panel('Gabinete', campo('gabinete.nome', 'Nome do gabinete', 'text', 'maxlength="120" required') + campo('gabinete.email', 'E-mail de contacto', 'email', 'maxlength="200"') + campo('gabinete.telefone', 'Telefone de contacto', 'tel', 'maxlength="30"'))}</div>
        <div class="cfg-col">${panel('Alertas por e-mail', marca('alertas.prazos_ativo', 'Avisar cada responsável das obrigações com prazo próximo') + campo('alertas.prazos_dias', 'Avisar com quantos dias de antecedência (1 a 30)', 'number', 'min="1" max="30"') + marca('alertas.documentos_ativo', 'Avisar sobre pedidos de documentos pendentes') + campo('alertas.documentos_dias', 'Pendentes há mais de (dias, 1 a 60)', 'number', 'min="1" max="60"'))}</div></div>
        <span class="err" id="cfg-err" role="alert" hidden></span>${admin ? '<div class="mt-4"><button class="btn btn-primary" type="submit">Guardar configurações</button></div>' : ''}</form>`;
      const aviso = admin ? `<div class="alert a-info">${ic('i-info')}<p>As alterações ficam guardadas e registadas na auditoria. Políticas de segurança (sessão, bloqueios, palavras-passe) não se alteram aqui.</p></div>` : `<div class="alert a-info">${ic('i-lock')}<p><strong>Só consulta.</strong> As configurações só podem ser alteradas pelo Administrador.</p></div>`;
      const fila = admin ? cfgFilaPainel() + privPainel() : '';
      return page('Configurações', '', '', aviso + '<div class="mt-4">' + formulario + '</div>' + fila + `<div class="grid g-2 mt-4 cfg-grelha"><div class="cfg-col">${panel('Prazos', dl([['Prazo legal', 'Passa para o dia útil seguinte em fins de semana e feriados nacionais'], ['Prazo interno', '3 dias antes do prazo legal'], ['Fuso horário', 'Lisboa (Europe/Lisbon)']]))}</div>
        <div class="cfg-col">${panel('Segurança (só consulta)', dl([['Duração da sessão', '8 horas a contar da entrada'], ['Tentativas de entrada', '5 falhadas bloqueiam a conta durante 15 minutos']]) + link('#/s02-alterar-palavra', 'Alterar a minha palavra-passe', 'mt-4'))}</div></div>`);
    }
    return page('Configurações', app.real ? 'Consulta. A gravação de configurações ainda não está disponível.' : ro ? 'Só leitura para o seu papel.' : 'Parâmetros do gabinete. Alterações registadas na auditoria.', ro ? '' : btn('Guardar alterações', { cls: 'btn-primary', action: 'toast', attrs: 'data-msg="Configurações guardadas (simulação)."' }),
      `<div class="grid g-2">${panel('Gabinete', `<div class="field"><label for="cf1">Nome</label><input class="input" id="cf1" value="Razão Dinâmica" ${ro ? 'disabled' : ''}></div><div class="field"><label for="cf2">Prazo interno por defeito</label><select class="select" id="cf2" ${ro ? 'disabled' : ''}><option>3 dias antes do prazo legal</option><option>5 dias antes</option></select></div>`)}
      ${panel('Segurança', `<div class="field"><label for="cf3">Fim de sessão por inatividade</label><select class="select" id="cf3" ${ro ? 'disabled' : ''}><option>30 minutos [Proposta]</option><option>15 minutos</option></select></div>`)}
      ${panel('Calendário', `<p>Feriados nacionais e municipais usados no ajuste de prazos.</p>${btn('Gerir feriados', { cls: 'btn-sm', action: 'toast', attrs: 'data-msg="Lista de feriados (simulada)."' })}`)}
      ${panel('Notificações', `${['Resumo diário de prazos por email', 'Alerta imediato de obrigação em atraso', 'Alerta de revelação de acesso sem justificação'].map((t, i) => `<label class="check" style="display:flex;margin:6px 0"><input type="checkbox" ${i !== 0 ? 'checked' : ''} ${ro ? 'disabled' : ''}> ${t}</label>`).join('')}`)}</div>`);
  };

  /* ---------- Portal do cliente (S29 a S32) ---------- */
  const PC = () => R.clients[0];
  function portal(slug, inner) {
    if (app.real) return portalReal(slug, inner); // sessão própria do portal; nunca dados da equipa nem fictícios
    const items = [['s28-portal-dashboard', 'Início'], ['s29-portal-documentos', 'Documentos e pedidos'], ['s30-portal-obrigacoes', 'Obrigações e pagamentos'], ['s31-portal-honorarios', 'Honorários'], ['s32-portal-comunicacoes', 'Mensagens']];
    return `<div class="portal"><header class="portal-top"><div class="inner"><img src="assets/logo-razao-dinamica-colorida.png" alt="Razão Dinâmica" style="height:44px;border-radius:4px"><span class="cl">${esc(PC().name)} ${fict}</span><span style="flex:1"></span><span class="avatar" aria-label="Sessão de contacto principal, fictício">CP</span><a class="btn btn-ghost btn-sm" href="#/s01-login">${ic('i-logout', 'i-sm')}Sair</a></div><nav class="portal-nav" aria-label="Portal do cliente">${items.map((i) => `<a href="#/${i[0]}" ${i[0] === slug ? 'aria-current="page"' : ''}>${i[1]}</a>`).join('')}</nav></header><main id="conteudo" class="portal-main">${inner}</main></div>`;
  }
  const clientView = (st) => ({ na: null, pe: ['Em preparação', 'neutral', 'st-pe'], ad: ['Precisamos de documentos', 'warning', 'st-ad'], ex: ['Em preparação', 'neutral', 'st-ex'], rv: ['Em preparação', 'neutral', 'st-ex'], ps: ['Em preparação', 'neutral', 'st-ex'], su: ['Entregue', 'info', 'st-su'], ok: ['Concluída', 'success', 'i-check'], at: ['O gabinete vai contactar', 'danger', 'st-at'], bl: ['O gabinete vai contactar', 'danger', 'st-at'] }[st]);
  S['portal-entrar'] = () => '';
  S['s28-portal-dashboard'] = () => {
    if (app.real) return portalInicio();
    const row = R.getMonth(2026, 10)[0]; const reqs = portalRequests.map((title, i) => ({ title, i })).filter((r) => !delivered.has(r.i));
    return page('Olá, bem-vindo ao seu portal', 'Resumo de novembro de 2026. Só vê dados da sua empresa.', '',
      `<div class="grid g-3">${panel('O que precisamos de si', `<ul class="checklist">${reqs.map((r) => `<li>${tone('Por entregar', 'warning', 'st-ad')}<span><a href="#/s29-portal-documentos?pedido=${r.i}">${esc(r.title)}</a><br><span class="muted">Até 15/12/2026</span></span></li>`).join('')}</ul>${link('#/s29-portal-documentos', 'Enviar documentos', 'btn-primary mt-4')}`)}
      ${panel('Obrigações do mês', `<ul class="checklist">${R.OBLIGATIONS.filter((o) => row.cells[o.id].st !== 'na' && o.id !== 'fecho').map((o) => { const v = clientView(row.cells[o.id].st); return `<li><span style="flex:1">${esc(o.short)}</span>${tone(v[0], v[1], v[2])}</li>`; }).join('')}</ul>`)}
      ${panel('Conta corrente', `<p style="font-size:24px;font-weight:600;margin:0">${eur(PC().debt)}</p><p class="muted">em dívida (fictício)</p>${link('#/s30-portal-obrigacoes', 'Ver pagamentos')}`)}</div>`);
  };
  const portalRequests = ['Extratos bancários de novembro', 'Faturas de compra de novembro'];
  const delivered = new Set();
  S['s29-portal-documentos'] = (q) => {
    if (app.real) return portalDocumentos(q);
    const selected = ['0', '1'].includes(q.pedido) ? Number(q.pedido) : null;
    return page('Documentos e pedidos', 'Envie os documentos pedidos pelo gabinete. Os ficheiros ficam no arquivo do período.', '',
    `<div class="grid g-main-side"><div class="grid">${panel('Pedidos abertos', `<ul class="checklist">${portalRequests.map((t, i) => `<li>${delivered.has(i) ? tone('Entregue', 'success', 'i-check') : i ? tone('Por entregar', 'warning', 'st-ad') : tone('Entregue parcialmente', 'info', 'st-ex')}<a href="#/s29-portal-documentos?pedido=${i}" ${selected === i ? 'aria-current="true"' : ''}>${t}</a><span class="muted">Até 15/12/2026</span></li>`).join('')}</ul>`)}
      ${selected === null ? '<p class="portal-instruction">Escolha um pedido para entregar documentos.</p>' : panel(portalRequests[selected], `<form data-portal-delivery data-pedido="${selected}"><div class="field"><label for="dz-in">Ficheiros a entregar</label><input id="dz-in" type="file" multiple required accept=".pdf,.jpg,.jpeg,.png,.xlsx,.xml"></div><p class="muted">PDF, JPG, PNG, XLSX ou XML, até 20 MB por ficheiro. Limites por validar. Envio simulado.</p><div id="up-list" role="status">${delivered.has(selected) ? 'Entrega registada nesta sessão de demonstração.' : ''}</div><button class="btn btn-primary" type="submit">Entregar documentos</button></form>`)}</div>
      ${panel('Enviados recentemente', `<ul class="checklist">${R.docs.filter((doc) => doc.client === PC().id).slice(0, 5).map((d) => `<li>${ic('i-file', 'i-sm')}<span style="min-width:0;overflow:hidden;text-overflow:ellipsis">${esc(d.name)}</span><span class="spacer"></span>${tone(d.status, d.status === 'Validado' ? 'success' : 'neutral')}</li>`).join('')}</ul>`)}</div>`);
  };
  S['s30-portal-obrigacoes'] = () => {
    if (app.real) return portalObrigacoes();
    const row = R.getMonth(2026, 10)[0];
    return page('Obrigações e pagamentos', 'Estado simplificado das suas obrigações e guias de pagamento. Os estados internos do gabinete não são mostrados.', '',
      `${table([{ h: 'Obrigação', f: (o) => esc(o.name) }, { h: 'Prazo legal', f: (o) => fmtD(row.cells[o.id].due) }, { h: 'Estado', f: (o) => { const v = clientView(row.cells[o.id].st); return tone(v[0], v[1], v[2]); } }, { h: 'Guia de pagamento', f: (o) => (o.phases.includes('pag') ? btn('Descarregar guia', { cls: 'btn-sm', icon: 'i-download', action: 'toast', attrs: 'data-msg="Guia fictícia (simulação)."' }) : '<span class="muted">Sem pagamento</span>') }], R.OBLIGATIONS.filter((o) => row.cells[o.id].st !== 'na' && o.id !== 'fecho'), { label: 'Obrigações' })}
      <p class="mt-4">${link('#/s31-portal-honorarios', 'Ver honorários do gabinete', 'btn')}</p>`);
  };
  S['s31-portal-honorarios'] = () => {
    if (app.real) return ''; // fora do MVP (D02): em modo real não abre
    const mine = R.fees.filter((f) => f.client === PC().id);
    return page('Honorários', 'Documentos de honorários do gabinete e estado de pagamento. As faturas são emitidas no software certificado do gabinete.', '',
      panel('Honorários do gabinete', table([{ h: 'Documento', f: (f) => esc(f.doc) }, { h: 'Período', f: (f) => f.period }, { h: 'Valor', f: (f) => eur(f.value), cls: 'num' }, { h: 'Vencimento', f: (f) => fmtD(f.due) }, { h: 'Estado', f: (f) => (f.paid ? tone('Pago', 'success', 'i-check') : tone('Por pagar', 'warning', 'st-ad')) }], mine, { label: 'Honorários' }), '', true));
  };
  S['s32-portal-comunicacoes'] = () => app.real ? '' : page('Mensagens', 'Conversa com a equipa do gabinete. Não envie senhas por mensagem.', '',
    `<div class="panel" style="max-width:760px"><div class="panel-body" id="thread" aria-live="polite">
      <div class="msg them">Bom dia. Já conseguimos fechar outubro. Falta apenas o extrato do segundo banco de novembro.<div class="m-meta">Tiago Freitas (fictício), 02/12/2026 09:40</div></div>
      <div class="msg me">Bom dia, envio hoje à tarde pelo portal.<div class="m-meta">Contacto principal (fictício), 02/12/2026 10:05</div></div>
      <div class="msg them">Obrigado. A guia de IVA fica disponível em Obrigações e pagamentos.<div class="m-meta">Tiago Freitas (fictício), 05/12/2026 15:12</div></div>
    </div><form data-form="msg" class="drawer-foot" style="justify-content:stretch"><label for="msg-in" class="sr-only">Mensagem</label><input class="input" id="msg-in" style="flex:1" placeholder="Escreva uma mensagem" autocomplete="off"><button type="submit" class="btn btn-primary">Enviar</button></form></div>`);

  document.addEventListener('click', (event) => {
    if (!event.target.closest('.skip-link')) return;
    event.preventDefault();
    const main = $('#conteudo');
    if (main) {
      main.tabIndex = -1;
      main.focus();
    }
  });

  document.addEventListener('submit', (event) => {
    const form = event.target;
    if (!form.matches('[data-portal-delivery]')) return;
    event.preventDefault();
    if (app.real) { portalEntregar(form); return; }
    const files = Array.from(form.querySelector('input').files);
    const feedback = $('#up-list');
    if (!files.length || files.some((file) => !/\.(pdf|jpe?g|png|xlsx|xml)$/i.test(file.name) || file.size > 20 * 1024 * 1024)) {
      feedback.textContent = 'Escolha ficheiros num dos formatos indicados, até 20 MB cada.';
      return;
    }
    delivered.add(Number(form.dataset.pedido));
    render();
    toast('Entrega registada nesta demonstração.');
  });

  /* ---------- Página de estados e índice ---------- */
  S['estados'] = () => page('Estados de sistema', 'Os 8 padrões de estado usados em todos os ecrãs (DESIGN_SYSTEM.md, secção 5).', '',
    `<div class="grid g-2">${['loading', 'empty', 'error', 'denied', 'confirm', 'success', 'unavailable', 'expired'].map((k, i) => panel(['1. A carregar', '2. Vazio', '3. Erro', '4. Sem permissões', '5. Confirmação', '6. Sucesso', '7. Dados indisponíveis', '8. Sessão expirada'][i], k === 'confirm' ? stateBox('confirm', { actions: `${btn('Cancelar')}${btn('Reabrir novembro de Padaria Lumivale', { cls: 'btn-danger', action: 'demo-confirm' })}` }) : stateBox(k))).join('')}</div>`);
  const SCREENS = [
    ['Autenticação', [['s01-login', 'Iniciar sessão'], ['s02-recuperacao-acesso', 'Recuperar acesso']]],
    ['Operação fiscal', [['s03-dashboard', 'Painel'], ['acompanhamento-producao', 'Acompanhamento da produção'], ['s08-mapa-mensal', 'Mapa mensal de obrigações'], ['s09-detalhe-obrigacao', 'Detalhe da obrigação'], ['s10-calendario-fiscal', 'Calendário fiscal'], ['s11-tarefas-lista', 'Tarefas em lista'], ['s12-tarefas-kanban', 'Tarefas em Kanban'], ['s13-detalhe-tarefa', 'Detalhe de tarefa'], ['s14-fecho-mensal', 'Fecho mensal']]],
    ['Clientes e documentos', [['s04-clientes', 'Clientes'], ['s05-novo-cliente', 'Novo cliente e onboarding'], ['s06-ficha-cliente', 'Ficha 360 do cliente'], ['s07-cofre-acessos', 'Cofre de acessos'], ['s07-cofre-acessos?pedido=1', 'Pedido de acesso'], ['s17-documentos', 'Documentos'], ['s18-pedidos-documentos', 'Pedidos de documentos'], ['s21-leads', 'Leads e onboarding']]],
    ['Financeiro', [['s15-contratos', 'Contratos e avenças'], ['s16-honorarios', 'Honorários e cobranças'], ['s19-registo-horas', 'Registo de horas'], ['s20-rentabilidade', 'Rentabilidade']]],
    ['Equipa e administração', [['s22-equipa', 'Equipa e carga'], ['s23-permissoes', 'Utilizadores e permissões'], ['s24-relatorios', 'Relatórios'], ['s25-auditoria', 'Auditoria'], ['s26-integracoes', 'Integrações'], ['s27-configuracoes', 'Configurações']]],
    ['Portal do cliente', [['s28-portal-dashboard', 'Início do portal'], ['s29-portal-documentos', 'Documentos e pedidos'], ['s30-portal-obrigacoes', 'Obrigações e pagamentos'], ['s31-portal-honorarios', 'Honorários'], ['s32-portal-comunicacoes', 'Mensagens']]],
    ['Referência', [['navegacao', 'Mapa de navegação e correspondência S01 a S32'], ['guia-estilo', 'Guia de estilo e componentes'], ['estados', 'Estados de sistema']]]
  ];
  const TITLES = { 'meu-trabalho': 'O meu trabalho' }; SCREENS.forEach((g) => g[1].forEach((s) => (TITLES[s[0]] = s[1])));
  Object.assign(TITLES, { navegacao: 'Mapa de navegação', 'guia-estilo': 'Componentes' }, Object.fromEntries(Object.entries(UI.ECRAS).map(([k, v]) => [k, v[0]])), { 's12-tarefas-kanban': 'Tarefas' });
  S['index'] = () => `<main id="conteudo" class="content" style="max-width:1100px;margin:0 auto"><div class="page-head"><div class="titles"><img src="assets/logo-razao-dinamica-colorida.png" alt="Razão Dinâmica" style="height:72px;border-radius:4px;margin-bottom:8px"><h1 tabindex="-1" id="ptitle">Mapa de navegação</h1><div class="sub">Correspondência S01 a S32. As variações ficam no respetivo fluxo.</div></div><div class="actions">${link('#/s08-mapa-mensal', 'Abrir mapa mensal', 'btn-primary', 'i-map')}</div></div>
    <div class="idx">${SCREENS.map((g) => `<section><h2>${g[0]}</h2><ol>${g[1].map((s) => `<li><a href="#/${s[0]}"><span class="sid">${s[0].startsWith('s') ? s[0].slice(0, 3).toUpperCase() : ''}</span>${esc(s[1])}</a></li>`).join('')}</ol></section>`).join('')}</div>
    <p class="muted" style="font-size:12px">Use "Ver como" na barra superior para simular papéis (Administrador e Administrativo) e ver o menu e as permissões a mudar.</p></main>`;


  /* ---------- Referência: mapa de navegação (entregável 1) ---------- */
  const SMAP = [
    ['Operação fiscal', 'O que exige ação este mês', [
      ['S03', 's03-dashboard', 'Painel', 'Indicadores ligam ao mapa e aos pedidos filtrados. O atalho de honorários abre os vencidos.'],
      ['S08', 's08-mapa-mensal', 'Mapa mensal', 'Mantido. Mês e filtros ficam guardados ao navegar.'],
      ['S09', 's09-detalhe-obrigacao', 'Detalhe da obrigação', 'Aberto a partir de uma célula; «Voltar ao mapa» repõe mês e filtros.'],
      ['S10', 's10-calendario-fiscal', 'Calendário fiscal', 'Mantido.'],
      ['S11', 's11-tarefas-lista', 'Tarefas (lista)', 'Mesmo item de menu que S12: alternância Lista e Quadro.'],
      ['S12', 's12-tarefas-kanban', 'Tarefas (Kanban)', 'Vista alternativa de S11.'],
      ['S13', 's13-detalhe-tarefa', 'Detalhe de tarefa', 'Aberto a partir de S11 ou S12.'],
      ['S14', 's14-fecho-mensal', 'Fecho mensal', 'Acesso no grupo Operação fiscal.']]],
    ['Clientes e documentos', 'Tudo o que pertence a um cliente', [
      ['S04', 's04-clientes', 'Lista de clientes', 'Mantido. Porta de entrada para a ficha.'],
      ['S05', 's05-novo-cliente', 'Novo cliente', 'Botão de S04 e destino de «Converter lead» em S21.'],
      ['S06', 's06-ficha-cliente?id=C002', 'Ficha do cliente', 'Acessos e arquivo por cliente, resumos de contratos, honorários e horas. O botão «Pedir documentos» abre S18 com o cliente selecionado.'],
      ['S07', 's07-cofre-acessos', 'Cofre de acessos', 'Vista global no menu; vista por cliente no separador Acessos.'],
      ['S17', 's17-documentos', 'Gestão documental', 'Arquivo global no menu. O separador Documentos da ficha abre o arquivo filtrado.'],
      ['S18', 's18-pedidos-documentos', 'Pedidos de documentos', 'Vista global no menu; atalho no Painel.'],
      ['S21', 's21-leads', 'Leads', 'Mantido no grupo por ser a origem de novos clientes.']]],
    ['Financeiro', 'Dinheiro e tempo', [
      ['S15', 's15-contratos', 'Contratos e avenças', 'Mantido.'],
      ['S16', 's16-honorarios', 'Honorários e cobranças', 'Mantido. Aceita o filtro «vencidos» vindo do Painel.'],
      ['S19', 's19-registo-horas', 'Registo de horas', 'Mantido; alimenta S20.'],
      ['S20', 's20-rentabilidade', 'Rentabilidade', 'Mantido.']]],
    ['Equipa e administração', 'Pessoas, regras e controlo', [
      ['S22', 's22-equipa', 'Equipa e carga', 'Mantido.'],
      ['S23', 's23-permissoes', 'Permissões', 'Mantido.'],
      ['S24', 's24-relatorios', 'Relatórios', 'Mantido.'],
      ['S25', 's25-auditoria', 'Auditoria', 'Mantido.'],
      ['S26', 's26-integracoes', 'Integrações', 'Antigo grupo «Sistema» fundido neste grupo.'],
      ['S27', 's27-configuracoes', 'Configurações e regras', 'Inclui o motor de obrigações (separador «Regras»). Por validar: ecrã próprio (DR do inventário).']]],
    ['Acesso (fora do menu)', 'Antes de entrar', [
      ['S01', 's01-login', 'Iniciar sessão', 'Credenciais (email e palavra-passe).'], ['S02', 's02-recuperacao-acesso', 'Recuperar acesso', 'Mantido.']]],
    ['Portal do cliente', 'Área própria, sem menu do gabinete', [
      ['S28', 's28-portal-dashboard', 'Início', 'Linguagem simples: «O que precisamos de si».'],
      ['S29', 's29-portal-documentos', 'Documentos e pedidos', 'Entrega de documentos em resposta a um pedido.'],
      ['S30', 's30-portal-obrigacoes', 'Obrigações e pagamentos', 'Nunca mostra notas internas.'],
      ['S31', 's31-portal-honorarios', 'Honorários', 'Por validar: acesso de utilizadores do portal aos honorários.'],
      ['S32', 's32-portal-comunicacoes', 'Comunicações', 'Aviso fixo: não enviar senhas por mensagem.']]]
  ];
  const JOURNEYS = [
    ['Atenção do dia', ['#/s03-dashboard', 'Painel'], ['#/s08-mapa-mensal?st=at', 'Mapa mensal (atrasos)'], ['#/s09-detalhe-obrigacao?c=C002&o=ivad', 'Detalhe da obrigação']],
    ['Encontrar um cliente', ['#/s04-clientes', 'Lista'], ['#/s06-ficha-cliente?id=C002&tab=documentos', 'Ficha · Documentos'], ['#/s17-documentos?c=C002', 'Arquivo do cliente']],
    ['Trabalho da equipa', ['#/s11-tarefas-lista', 'Tarefas'], ['#/s12-tarefas-kanban', 'Kanban'], ['#/s13-detalhe-tarefa?id=T01', 'Detalhe']],
    ['Cliente externo', ['#/s28-portal-dashboard', 'Portal'], ['#/s29-portal-documentos', 'Pedidos'], ['#/s29-portal-documentos?pedido=0', 'Entregar documentos']]
  ];
  S['navegacao'] = () => page('Mapa de navegação', 'Quatro grupos no menu do gabinete, portal separado, correspondência das 32 ecrãs originais com o mockup. Estado: Proposto.', '',
    `<div class="panel mt-0"><div class="panel-head"><h2>Percursos principais</h2></div><div class="panel-body"><ul class="journeys">${JOURNEYS.map((j) => `<li><strong>${j[0]}</strong><span class="steps">${j.slice(1).map((x) => `<a href="${x[0]}">${x[1]}</a>`).join(`<span aria-hidden="true">${ic('i-right', 'i-sm')}</span>`)}</span></li>`).join('')}</ul></div></div>
    <div class="grid g-2 mt-4">${SMAP.map((g) => panel(g[0], `<p class="muted panel-body">${g[1]}</p>` + table([{ h: 'ID', f: (x) => `<strong>${x[0]}</strong>`, cls: 'nowrap' }, { h: 'Ecrã', f: (x) => `<a href="#/${x[1]}">${esc(x[2])}</a>` }, { h: 'Onde ficou a funcionalidade', f: (x) => esc(x[3]) }], g[2], { label: g[0] }), '', true)).join('')}</div>
    <p class="muted mt-4" style="font-size:12px">Fusões: S11, S12 e S13 partilham um item de menu; A ficha S06 reúne obrigações, documentos, tarefas, acessos, contratos, honorários, horas e comunicações, com ligações para as áreas de trabalho. Itens «Por validar» dependem de decisão do Luiz.</p>`);

  /* ---------- Referência: guia de estilo (entregável 4) ---------- */
  S['guia-estilo'] = () => {
    const sw = (n, v, fg) => `<div class="sw"><span class="chip" style="background:var(${v});${fg ? 'color:' + fg : ''}"></span><strong>${n}</strong><code>${v}</code></div>`;
    const brand = [['Marinho', '--rd-navy'], ['Dourado', '--rd-gold'], ['Verde-petróleo', '--petrol-700'], ['Areia', '--rd-sand'], ['Tinta', '--ink-2']];
    const fb = [['Perigo', '--danger'], ['Aviso', '--warning'], ['Sucesso', '--success'], ['Informação', '--info']];
    return page('Guia de estilo', 'Cores, tipografia e componentes reutilizados em todos os ecrãs. Estado: Proposto.', '',
      `<div class="grid g-2">
      ${panel('Cores da marca', `<div class="swatches">${brand.map((b) => sw(b[0], b[1])).join('')}</div><p class="muted" style="font-size:12px">Marinho para navegação e texto, dourado só como acento, petróleo para ações. Cores fortes reservadas a estados e ações que pedem atenção.</p>`)}
      ${panel('Feedback', `<div class="swatches">${fb.map((b) => sw(b[0], b[1])).join('')}</div><p class="muted" style="font-size:12px">Nunca só cor: cada estado leva ícone e texto.</p>`)}
      ${panel(`Estados do mapa mensal (${R.STATES.length})`, `<div class="legend-grid">${R.STATES.map((s2) => badge(s2.id)).join(' ')}</div><p class="muted" style="font-size:12px">Forma do ícone distinta por estado.</p>`)}
      ${panel('Tipografia', `<p style="font-size:1.875rem;font-weight:600;margin:0">Título de página 30</p><p style="font-size:1.25rem;font-weight:600;margin:6px 0">Título de painel 20</p><p style="font-size:.875rem;margin:6px 0">Corpo 14: texto de tabelas, formulários e descrições, legível e com contraste mínimo 4,5:1.</p><p class="muted" style="font-size:.75rem;margin:6px 0">Apoio 12: notas, legendas e metadados. Números em tabelas alinhados à direita.</p>`)}
      ${panel('Botões', `<div class="row-wrap">${btn('Primário', { cls: 'btn-primary' })}${btn('Secundário')}${btn('Discreto', { cls: 'btn-ghost' })}${btn('Perigo', { cls: 'btn-danger' })}${btn('Com ícone', { icon: 'i-download' })}${btn('Desativado', { attrs: 'disabled' })}</div>`)}
      ${panel('Filtros e pesquisa', `<div class="toolbar"><span class="search-input">${ic('i-search', 'i-sm')}<input class="input" type="search" placeholder="Cliente ou NIF" aria-label="Exemplo de pesquisa"></span><select class="select" aria-label="Exemplo"><option>Toda a equipa</option></select><label class="check"><input type="checkbox"> Só atrasos</label></div><div class="filter-chip">${ic('i-funnel', 'i-sm')}Filtro ativo: novembro 2026, estado em atraso <a href="#/guia-estilo">Remover</a></div>`)}
      ${panel('Formulário', `<div class="field"><label for="g1">Campo de texto</label><input class="input" id="g1" placeholder="Obrigatório"><div class="hint">Texto de ajuda por baixo.</div></div><div class="field"><label for="g2">Campo com erro</label><input class="input" id="g2" aria-invalid="true" aria-describedby="g2e" value="NIF 12"><div class="err" id="g2e">${ic('i-alert', 'i-sm')}O NIF tem 9 dígitos.</div></div>`)}
      ${panel('Etiquetas', `<div class="row-wrap">${tone('Concluído', 'success', 'i-check')}${tone('Atenção', 'warning', 'st-ad')}${tone('Em atraso', 'danger', 'st-at')}${tone('Informação', 'info', 'i-info')}${tone('Por validar', 'warning', 'st-ad')}${fict}</div>`)}
      ${panel('Tabela', table([{ h: 'Cliente', f: (x) => esc(x[0]) }, { h: 'Estado', f: (x) => badge(x[1]) }, { h: 'Prazo', f: (x) => x[2], cls: 'num' }], [['Padaria Lumivale, Lda', 'at', '10/12/2026'], ['Brisamar Têxteis, SA', 'ps', '20/12/2026']], { sticky: true, label: 'Exemplo' }), '', true)}
      ${panel('Navegação', `<ul class="checklist"><li>${ic('i-grid', 'i-sm')} Menu lateral com 4 grupos (telemóvel: gaveta)</li><li>${ic('i-right', 'i-sm')} Migalhas na barra superior</li><li>${ic('i-search', 'i-sm')} Procurar ou ir para (Ctrl K)</li><li>${ic('i-left', 'i-sm')} «Voltar ao mapa de novembro 2026» com contexto</li></ul>`)}
      </div>
      <h2 class="mt-4">Estados de sistema</h2>
      <div class="grid g-2">${['loading', 'empty', 'error', 'denied', 'success'].map((k) => panel(k, stateBox(k, { compact: true }))).join('')}</div>`);
  };

  /* ---------- Router ---------- */
  function parse() {
    const h = location.hash.replace(/^#\/?/, '');
    const [path, qs] = h.split('?');
    const q = Object.fromEntries(new URLSearchParams(qs));
    return { slug: path || entrada(), q };
  }
  function crumbsFor(slug, q) {
    const base = [['Razão Dinâmica', inicio()]];
    if (slug === 's06-ficha-cliente') {
      const cliente = carteiraVisivel().find(c => c.id === (q.id || 'C002'));
      return base.concat([['Carteira de clientes', '#/s04-clientes'], [cliente && podeVer(cliente) ? cliente.name : 'Ficha indisponível']]);
    }
    if (slug === 's09-detalhe-obrigacao') return base.concat([['Mapa mensal', linkMapa()], ['Detalhe da obrigação']]);
    if (slug === 's05-novo-cliente') return base.concat([['Carteira de clientes', destinoCarteira()], [q.id ? 'Editar cliente' : 'Novo cliente']]);
    if (slug === 's13-detalhe-tarefa') return base.concat([['Tarefas', '#/s12-tarefas-kanban'], ['Detalhe de tarefa']]);
    if (slug === 's23-permissoes' && q.cargo) return base.concat([['Utilizadores e permissões', '#/s23-permissoes'], [q.cargo === 'novo' ? 'Novo cargo' : 'Cargo']]);
    if (slug === cofreSlug && (q.pedido === '1' || q.detalhe === '1')) {
      return base.concat([['Cofre de acessos', url(cofreSlug, cofreContexto(q))],
        [q.pedido === '1' ? 'Pedido de acesso' : 'Detalhes do acesso']]);
    }
    return base.concat([[TITLES[slug] || slug]]);
  }
  /* >>> LEGAL (A3): página de informação legal, isolada para facilitar o merge >>> */
  const legalInline = (t) => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>');
  function legalMd(md) {
    const L = md.split('\n'), out = []; let i = 0;
    const cel = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    while (i < L.length) {
      const l = L[i];
      if (!l.trim()) { i++; continue; }
      if (/^Estado:/.test(l)) { out.push(`<p class="legal-estado">${legalInline(l)}</p>`); i++; continue; }
      let m;
      if ((m = l.match(/^(#{1,3}) (.*)/))) { const n = m[1].length; out.push(n === 1 ? `<h1 tabindex="-1" id="ptitle">${legalInline(m[2])}</h1>` : `<h${n}>${legalInline(m[2])}</h${n}>`); i++; continue; }
      if (l.startsWith('|')) {
        const lin = []; while (i < L.length && L[i].startsWith('|')) lin.push(L[i++]);
        const [h, , ...c] = lin;
        out.push(`<div class="legal-tabela" role="region" aria-label="Tabela" tabindex="0"><table><thead><tr>${cel(h).map((x) => `<th scope="col">${legalInline(x)}</th>`).join('')}</tr></thead><tbody>${c.map((r) => `<tr>${cel(r).map((x) => `<td>${legalInline(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
        continue;
      }
      if (/^(- |\d+\. )/.test(l)) {
        const ord = /^\d/.test(l), it = [];
        while (i < L.length && (/^(- |\d+\. )/.test(L[i]) || /^\s+- /.test(L[i]))) {
          if (/^\s+- /.test(L[i])) { it[it.length - 1] += '<ul><li>' + legalInline(L[i].replace(/^\s+- /, '')) + '</li></ul>'; }
          else it.push(legalInline(L[i].replace(/^(- |\d+\. )/, '')));
          i++;
        }
        out.push(`<${ord ? 'ol' : 'ul'}>${it.map((x) => `<li>${x}</li>`).join('')}</${ord ? 'ol' : 'ul'}>`);
        continue;
      }
      const par = []; while (i < L.length && L[i].trim() && !/^(#|\||- |\d+\. )/.test(L[i])) par.push(L[i++]);
      out.push(`<p>${legalInline(par.join(' '))}</p>`);
    }
    return out.join('');
  }
  Object.assign(TITLES, { 's02-legal': 'Informação legal' });
  S['s02-legal'] = (q) => {
    const docs = window.LEGAL_DOCS || [];
    const d = docs.find((x) => x.id === q.d) || docs[0];
    const corpo = d ? legalMd(d.md) : '<p>Textos legais indisponíveis.</p>';
    return `<div class="legal"><header class="legal-top"><a class="legal-logo" href="${app.me || !app.real ? inicio() : '#/s01-login'}"><img src="assets/logo-razao-dinamica-colorida.png" alt="Razão Dinâmica"></a><a class="btn btn-sm" href="${app.me || !app.real ? inicio() : '#/s01-login'}">${app.me || !app.real ? 'Voltar ao ERP' : 'Voltar ao início de sessão'}</a></header>
      <div class="legal-corpo"><nav class="legal-nav" aria-label="Documentos legais"><ul role="list">${docs.map((x) => `<li><a href="#/s02-legal?d=${x.id}" ${x.id === d?.id ? 'aria-current="page"' : ''}>${esc(x.titulo)}</a></li>`).join('')}</ul></nav>
      <main id="conteudo" class="legal-art"><p class="legal-aviso" role="note">Minuta para aprovação do responsável. Nada neste texto constitui parecer jurídico. Os campos [A PREENCHER PELO GABINETE] ainda não têm resposta.</p>${corpo}</main></div></div>`;
  };
  /* <<< LEGAL (A3) <<< */

  function render() {
    guardarPosicao(); closePop(); closeLayer(true);
    // Só limpa avisos ao mudar de ecrã: um novo desenho do mesmo ecrã não apaga a confirmação acabada de mostrar.
    if (app.ultimoEndereco !== location.hash) $('#toasts').replaceChildren();
    app.ultimoEndereco = location.hash;
    const { slug, q } = parse();
    if (app.real && app.falhaArranque) { $('#app').innerHTML = dErroArranque(); document.title = 'Erro ao carregar | Razão Dinâmica ERP'; $('#app h2')?.setAttribute('tabindex', '-1'); $('#app h2')?.focus(); return; }
    if (app.real) {
      const aberta = ['s01-login','s02-legal','s02-recuperacao-acesso','s02-redefinir-palavra','portal-entrar'].includes(slug); // C2: o portal tem sessão própria
      if (!app.me && !aberta) { location.hash = '#/s01-login'; return; }
      if (app.me && app.deveMudarPw && slug !== 's02-alterar-palavra') { location.hash = '#/s02-alterar-palavra'; return; }
      if (app.me && !app.deveMudarPw && slug === 's01-login') { location.hash = inicio(); return; }
      // Intercetar antes dos ecrãs, do portal e das consultas de cada módulo.
      if (app.me && !app.deveMudarPw && UI.emConstrucao(slug, true)) {
        const nome = previaPermitida(slug) ? UI.ECRAS[navParent(slug)][0] : 'Sem permissão';
        $('#app').innerHTML = shell(slug, [['Razão Dinâmica', inicio()], [nome]], null);
        document.title = nome + ' | Razão Dinâmica ERP';
        document.documentElement.dataset.density = app.density;
        $('#ptitle')?.focus({preventScroll:true});
        window.scrollTo(0,0);
        cronoSincronizar(); bcSincronizar();
        return;
      }
      if (app.me && !app.deveMudarPw && UI.ocultoMvp(slug, true)) { app.aviso = 'Módulo em desenvolvimento.'; location.replace(inicio()); return; }
    }
    const fn = slug === cofreSlug ? abrirCofre : S[slug];
    if (['s11-tarefas-lista', 's12-tarefas-kanban'].includes(slug)) { const { acao, ...f } = q; voltarTarefas = url(slug, f); }
    const root = $('#app'), postoAntes = slug === 'meu-trabalho' ? postoMedir() : null;
    if (!fn && (!app.real || app.me)) {
      document.title = 'Ecrã não encontrado | Razão Dinâmica ERP';
      root.innerHTML = shell(slug, [['Razão Dinâmica', inicio()], ['Ecrã não encontrado']], () => `<h1 class="sr-only" tabindex="-1" id="ptitle">Ecrã não encontrado</h1><div class="panel">${stateBox('empty', { title: 'Esta página não existe', text: 'O endereço pode estar incompleto ou ser de uma versão antiga. Use o menu à esquerda ou volte ao início.', actions: link(app.real ? inicio() : '#/index', 'Ir para o início', 'btn-primary') })}</div>`);
      $('#ptitle')?.focus({ preventScroll: true }); cronoSincronizar(); return;
    }
    if (!fn) { document.title = 'Ecrã não encontrado | Razão Dinâmica ERP'; root.innerHTML = `<main id="conteudo" class="content">${stateBox('empty', app.real ? { title: 'Ecrã não encontrado', text: 'O endereço não corresponde a nenhum ecrã.', actions: link(inicio(), 'Ir para o início', 'btn-primary') } : { title: 'Ecrã não encontrado', text: 'O endereço não corresponde a nenhum ecrã do protótipo.', actions: link('#/index', 'Ir para o índice', 'btn-primary') })}</main>`; return; }
    if (slug === 'index') root.innerHTML = fn(q);
    else if (/^s0[1-2]-/.test(slug)) root.innerHTML = fn(q);
    else if (ePortal(slug)) root.innerHTML = portal(slug, fn(q));
    else root.innerHTML = shell(slug, crumbsFor(slug, q), () => fn(q), slug === 's08-mapa-mensal');
    document.documentElement.dataset.density = app.density;
    document.title = (TITLES[slug] || 'Índice') + ' | Razão Dinâmica ERP' + (app.real ? '' : ' (protótipo)');
    if (slug === 's08-mapa-mensal' && allowed(slug)) renderMap();
    if (slug === 's04-clientes' && allowed(slug)) clientsTable();
    if (app.real) setTimeout(preencherCofre, 0); // cofre e ficha do cliente; sai logo se não houver linhas
    if (slug === 's05-novo-cliente' && q.modelo === '1' && wizStep === 2) wizPreview();
    const t = $('#ptitle'); if (t && (app.navigated || slug === 's13-detalhe-tarefa')) t.focus({ preventScroll: true });
    app.navigated = true;
    const pos = lerPreferencia(mapPositionKey, {});
    window.scrollTo(0, slug === 's08-mapa-mensal' && pos.key === chavePosicao() ? pos.page : 0);
    if (slug === 'meu-trabalho') postoRepor(postoAntes);
    if (app.aviso) { toast(app.aviso); app.aviso = null; }
    // RC2 (UX): redirecionamentos e filtros de endereço inválidos deixam um aviso visível na página, não só um aviso passageiro.
    const semCli = app.real && app.me && q.cliente && !['s25-auditoria'].includes(slug) && !carteiraVisivel().some((c) => c.id === q.cliente);
    const msgPagina = app.avisoPagina || (semCli ? 'O cliente indicado no endereço não existe ou não está na sua carteira. O filtro foi ignorado.' : '');
    app.avisoPagina = null;
    if (msgPagina && $('#conteudo')) $('#conteudo').insertAdjacentHTML('afterbegin', `<div class="alert a-info" role="status" data-aviso-pagina>${ic('i-info')}<p>${esc(msgPagina)}</p></div>`);
    window.RDAjuda?.melhorar(document);
    cronoSincronizar(); bcSincronizar();
    ajustarCanalComunicacao();
    if (slug === 's13-detalhe-tarefa') requestAnimationFrame(() => { if (parse().slug === slug) document.getElementById('ptitle')?.focus({preventScroll:true}); });
  }
  // A11Y-01 (WCAG 1.3.1 / técnica H42): os títulos não saltam níveis. Estados vazios e colunas usam h3 mesmo quando o ecrã só tem h1;
  // em vez de reescrever cada ecrã, o nível exposto (aria-level) nunca passa o do título anterior + 1. Corre uma vez por alteração do conteúdo.
  const niveisTitulos = () => {
    const raiz = document.getElementById('conteudo') || document.querySelector('main'); if (!raiz) return;
    let ant = 1;
    for (const h of raiz.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
      const nat = Number(h.tagName[1]);
      if (nat === 1) { ant = 1; continue; }
      const nivel = Math.min(nat, ant + 1);
      if (nivel !== nat) h.setAttribute('aria-level', String(nivel)); else if (h.hasAttribute('aria-level')) h.removeAttribute('aria-level');
      ant = nivel;
    }
  };
  let niveisPendente = 0;
  new MutationObserver(() => { if (niveisPendente) return; niveisPendente = requestAnimationFrame(() => { niveisPendente = 0; niveisTitulos(); }); }).observe(document.body, { childList: true, subtree: true });
  // UX-014 / A11Y-05 (WCAG 3.3.1, 3.3.3; padrão GOV.UK/W3C): em vez do balão nativo, resumo de erros no topo do formulário,
  // com ligações para cada campo, foco no resumo e aria-invalid nos campos. Serve todos os formulários com validação HTML.
  const rotuloCampo = (el) => {
    const l = el.labels?.[0] || el.closest('label'); if (!l) return el.getAttribute('aria-label') || el.name || 'Campo';
    const c = l.cloneNode(true); c.querySelectorAll('input,select,textarea,.sub,.sr-only,option').forEach((n) => n.remove());
    return c.textContent.replace(/\s+/g, ' ').replace(/\(obrigatório\)/i, '').trim() || el.name || 'Campo';
  };
  const mensagemCampo = (el) => {
    if (el.validity.valueMissing) return el.tagName === 'SELECT' ? 'escolha uma opção da lista.' : el.type === 'checkbox' ? 'marque esta opção.' : 'preencha este campo.';
    return (el.validationMessage || 'valor inválido.').replace(/^./, (x) => x.toLowerCase());
  };
  const tituloErros = (n) => n === 1 ? 'Há 1 campo por corrigir' : 'Há ' + n + ' campos por corrigir';
  // REV-01: o mesmo resumo serve formulários com validação própria (novalidate), como o login.
  const montarResumo = (form, itens) => {
    form.querySelectorAll(':scope > .resumo-erros').forEach((n) => n.remove());
    if (!itens.length) return;
    const caixa = document.createElement('div'); caixa.className = 'resumo-erros'; caixa.setAttribute('role', 'alert'); caixa.tabIndex = -1;
    const lis = itens.map(({ el: x, texto }, i) => { x.id ||= 'campo-' + Date.now().toString(36) + i; x.setAttribute('aria-invalid', 'true'); return '<li><a href="#" data-campo="' + x.id + '">' + esc(texto) + '</a></li>'; }).join('');
    caixa.innerHTML = '<h2>' + tituloErros(itens.length) + '</h2><ul>' + lis + '</ul>';
    caixa.addEventListener('click', (ev) => { const a = ev.target.closest('a[data-campo]'); if (!a) return; ev.preventDefault(); document.getElementById(a.dataset.campo)?.focus(); });
    form.prepend(caixa); caixa.focus();
  };
  let resumoPendente = null;
  document.addEventListener('invalid', (e) => {
    const el = e.target, form = el.form; if (!form || el.type === 'hidden') return;
    e.preventDefault();
    const mais = el.closest('details'); if (mais && !mais.open) mais.open = true; // campo opcional inválido dentro de «Mais dados»
    (form._invalidos ||= new Set()).add(el);
    if (resumoPendente) return;
    resumoPendente = setTimeout(() => {
      resumoPendente = null;
      const itens = [...form._invalidos].filter((x) => x.isConnected && !x.validity.valid); form._invalidos = null;
      form.querySelectorAll(':scope > .resumo-erros').forEach((n) => n.remove());
      if (!itens.length) return;
      montarResumo(form, itens.map((x) => ({ el: x, texto: rotuloCampo(x) + ': ' + mensagemCampo(x) })));
    }, 0);
  }, true);
  const limparInvalido = (e) => {
    const el = e.target; if (!el.hasAttribute?.('aria-invalid') || !el.validity?.valid) return;
    el.removeAttribute('aria-invalid');
    const caixa = el.form?.querySelector(':scope > .resumo-erros'); if (!caixa) return;
    caixa.querySelector('a[data-campo="' + el.id + '"]')?.parentElement.remove();
    const n = caixa.querySelectorAll('li').length;
    if (!n) caixa.remove(); else caixa.querySelector('h2').textContent = tituloErros(n);
  };
  document.addEventListener('input', limparInvalido); document.addEventListener('change', limparInvalido);
  window.addEventListener('hashchange', () => { wizStep = /s06/.test(location.hash) ? wizStep : 1; revStep = 1; render(); });

  function closeNavigation() {
    $('#sidebar').classList.remove('open');
    $('#layer').innerHTML = '';
    $('.main').inert = false;
    $('.menu-btn').setAttribute('aria-expanded', 'false');
    $('.menu-btn').focus();
  }

  /* ---------- Eventos ---------- */
  document.addEventListener('click', (e) => {
    const cellB = e.target.closest('.cellbtn');
    if (cellB) { e.preventDefault(); if (app.pop && app.pop._origin === cellB) closePop(true); else openCellPop(cellB); return; }
    const a = e.target.closest('[data-action]'); if (!a) return;
    const act = a.dataset.action; const f = app.map;
    switch (act) {
      case 'close-layer': closeLayer(); if (tarefasDesatualizadas) { tarefasDesatualizadas = false; const { slug, q: { acao, ...resto } } = parse(); if (acao === 'nova') history.replaceState(null, '', url(slug, resto)); render(); } break;
      case 'recarregar-lead': { const id = a.dataset.id; a.disabled = true; recarregarDoServidor('leads', 'clientes').then(() => { const l = R.leads.find((x) => x.id === id); avisoLead = { id, tipo: l?.cliente ? 'success' : 'info', texto: l?.cliente ? 'O lead já está Ganho e ligado a um cliente. A conversão foi concluída.' : 'Lead recarregado com os dados atuais. Nada foi criado.' }; location.hash = url('s21-leads', { id }); render(); }).catch(() => { a.disabled = false; toast('Ainda sem ligação ao servidor. Tente de novo dentro de instantes.', { error: true }); }); break; }
      case 'pop-close': closePop(true); break;
      case 'toast': toast(a.dataset.msg); break;
      case 'fc-copy': navigator.clipboard?.writeText(a.dataset.v).then(() => toast('Copiado.'), () => toast('Não foi possível copiar.')); break;
      case 'fc-scroll': document.getElementById(a.dataset.t)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); break;
      case 'lead-permissoes': configurarEdicaoLeads(); break;
      case 'nav-open': {
        const sidebar = $('#sidebar');
        sidebar.classList.add('open');
        $('.menu-btn').setAttribute('aria-expanded', 'true');
        $('.main').inert = true;
        $('#layer').innerHTML = '<div class="scrim" data-action="nav-close"></div>';
        sidebar.querySelector('.close-nav').focus();
        break;
      }
      case 'nav-close': closeNavigation(); break;
      case 'nav-toggle': navState.recolhida = !navState.recolhida; guardarPreferencia(navStateKey, navState); render(); $('.desktop-menu')?.focus(); break;
      case 'tema': { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; try { localStorage.setItem('rd-tema', t); } catch {} break; }
      case 'sair': pipFechar(); try { sessionStorage.removeItem('rd-crono-ui'); } catch { /* sem armazenamento */ } pedir('auth/sair', {}).catch(() => {}).finally(() => { app.me = null; location.hash = '#/s01-login'; location.reload(); }); break;
      case 'acesso-novo': abrirAcesso(); break;
      case 'acesso-editar': abrirAcesso(a.dataset.id); break;
      case 'cv-extras': case 'cv-ver': case 'cv-copiar': case 'cv-copiar-u': acaoCofre(a.dataset.action, a); break;
      case 'horas-apagar': if (confirm('Apagar este registo de horas?')) pedir('horas/apagar', { id: a.dataset.id }).then(() => { const i = R.hours.findIndex((h) => h.id === a.dataset.id); if (i >= 0) R.hours.splice(i, 1); render(); toast('Registo apagado.'); }).catch((x) => toast(x.message, { error: true })); break;
      case 'cmdk': openCmdk(); break;
      case 'month-atual': { f.y = referencia.y; f.m = referencia.m; f.sel.clear(); $('.m-label').textContent = MONTHS[f.m] + ' ' + f.y; renderMap(); $('.m-label')?.focus(); break; }
      case 'month': { const d = new Date(f.y, f.m + +a.dataset.d, 1); f.y = d.getFullYear(); f.m = d.getMonth(); f.sel.clear(); $('.m-label').textContent = MONTHS[f.m] + ' ' + f.y; renderMap(); break; }
      case 'map-vista': f.vista = a.dataset.v; $$('[data-action="map-vista"]').forEach(b => b.setAttribute('aria-pressed', String(b === a))); renderMap(); break;
      case 'map-st': f.st = f.st === a.dataset.st ? null : a.dataset.st; renderMap(); { const b = $(`[data-action="map-st"][data-st="${a.dataset.st}"]`); if (b) b.focus(); } break;
      case 'map-remove-filter': {
        const filtro = a.dataset.filter;
        if (filtro !== 'obligation' && filtro !== 'due') break;
        f[filtro] = '';
        guardarMapaNaUrl();
        render();
        ($('[data-action="map-remove-filter"]') || $('[data-map="q"]'))?.focus({ preventScroll: true });
        break;
      }
      case 'clear-filters': if (parse().slug === 's08-mapa-mensal') history.replaceState(null, '', '#/s08-mapa-mensal'); Object.assign(f, { q: '', owner: '', regime: '', st: null, risk: false, soon: false, obligation: '', due: '' }); Object.assign(app.clients, { q: '', status: '', owner: '', page: 1 }); render(); break;
      case 'sel-all': { const rows = mapRows(); if (a.checked) rows.forEach((r) => f.sel.add(r.client.id)); else rows.forEach((r) => f.sel.delete(r.client.id)); renderMap(); $('[data-action="sel-all"]').focus(); break; }
      case 'sel-row': if (a.checked) f.sel.add(a.dataset.id); else f.sel.delete(a.dataset.id); a.closest('tr').setAttribute('aria-selected', a.checked); renderBulk(); break;
      case 'bulk-clear': f.sel.clear(); renderMap(); break;
      case 'bulk-apply': {
        const oid = $('#b-ob').value, st = $('#b-st').value;
        const evid = $('#b-ev').value.trim(), motivo = $('#b-motivo').value.trim();
        const escolhidas = periodo(f.y, f.m).filter(r => f.sel.has(r.client.id));
        if (app.real && st === 'ad') {
          const alvo = escolhidas.filter((r) => podeImpedir(r.cells[oid]));
          if (!alvo.length) toast('Nenhuma célula permite esta alteração.', { error: true });
          else abrirImpedimento(alvo.map((r) => ({ y: f.y, m: f.m, c: r.client.id, o: oid, ver: r.cells[oid].ver })), '', motivo);
          break;
        }
        const pedidos = escolhidas.filter(r => destino(r.cells[oid]).includes(st))
          .map(r => pedido(r.client.id, oid, r.cells[oid], st, { evid, motivo }));
        if (!pedidos.length) { toast('Nenhuma célula permite esta alteração.', { error: true }); break; }
        const aplicar = async () => {
          const eventos = await gravar(pedidos);
          if (!eventos) return;
          f.sel.clear();
          renderMap();
          oferecerAnulacao(eventos, eventos.length + ' alteração(ões) guardada(s). ' +
            (escolhidas.length - eventos.length) + ' ignorada(s).');
        };
        if (pedidos.length >= 5) confirmModal('Confirmar atualização em lote',
          'Vai alterar ' + pedidos.length + ' células neste período.', 'Guardar alterações', aplicar);
        else aplicar();
        break;
      }
      case 'map-cols': openLayer('modal', 'Colunas visíveis', `<fieldset style="border:0;padding:0;margin:0"><legend class="sr-only">Obrigações</legend>${R.OBLIGATIONS.map((o) => `<label class="check" style="display:flex;margin:6px 0"><input type="checkbox" data-col="${o.id}" ${f.hidden.has(o.id) ? '' : 'checked'}> ${esc(o.name)} <span class="muted">(${o.ref})</span></label>`).join('')}</fieldset><p class="muted" style="font-size:12px">A configuração fica guardada por utilizador [Proposta].</p>`, `${btn('Fechar', { action: 'close-layer' })}${btn('Aplicar', { cls: 'btn-primary', action: 'cols-apply' })}`); break;
      case 'cols-apply': $$('[data-col]').forEach((c) => (c.checked ? f.hidden.delete(c.dataset.col) : f.hidden.add(c.dataset.col))); closeLayer(); renderMap(); break;
      case 'density': app.density = app.density === 'compact' ? 'normal' : 'compact'; render(); break;
      case 'page': app.clients.page = +a.dataset.page; clientsTable(); break;
      case 'import': previaCarteira(); break;
      case 'cl-sort': { const k = a.dataset.k; const g = app.clients; if ((g.sort || 'name') === k) g.dir = -(g.dir || 1); else { g.sort = k; g.dir = 1; } clientsTable(); break; }
      case 'cl-filtros': { const box = $('#cl-filtros'); if (box) { box.hidden = !box.hidden; a.setAttribute('aria-expanded', String(!box.hidden)); } break; }
      case 'fc-tk': { const k = a.dataset.k; const cardEl = a.closest('.fc-card'); cardEl.querySelectorAll('[data-action="fc-tk"]').forEach((b) => b.setAttribute('aria-pressed', String(b === a))); cardEl.querySelectorAll('.fc-tk li[data-col]').forEach((li) => { li.hidden = (k === 'open' && li.dataset.col === 'done') || (k === 'done' && li.dataset.col === 'open'); }); { const vis = [...cardEl.querySelectorAll('.fc-tk li[data-col]')].some((li) => !li.hidden); const em = cardEl.querySelector('.fc-empty'); em.hidden = vis; em.textContent = k === 'done' ? 'Sem tarefas concluídas.' : 'Sem tarefas em aberto.'; } break; }
      case 'cl-vista': app.clients.vista = a.dataset.v || ''; app.clients.page = 1; history.replaceState(null, '', destinoCarteira()); render(); break;
      case 'limpar-carteira': for (const k of filtrosClientes) app.clients[k] = ''; app.clients.page = 1; history.replaceState(null, '', destinoCarteira()); render(); break;
      case 'wiz-next': wizStep = Math.min(6, wizStep + 1); render(); break;
      case 'wiz-prev': wizStep = Math.max(1, wizStep - 1); render(); break;
      case 'wiz-done': wizStep = 1; toast('Cliente Estúdio Corvalinho, Lda criado em onboarding (simulação).'); location.hash = '#/s06-ficha-cliente?id=C039'; break;
      case 'task-view': { const fq = parse().q; location.hash = url(a.dataset.v === 'Lista' ? 's11-tarefas-lista' : 's12-tarefas-kanban', Object.fromEntries(aFiltrosTarefa.filter((k) => fq[k]).map((k) => [k, fq[k]]))); break; }
      case 'team-tab': teamTab = a.dataset.tab; render(); { const t = $(`[data-tab="${teamTab}"]`); if (t) t.focus(); } break;
      case 'new-task': abrirNovaTarefa(a.dataset.id); break;
      case 'obrigacao-manual': abrirObrigacaoManual(a.dataset.id); break;
      case 'doc-mover': moverDocumento(a.dataset.id); break;
      case 'pastas-editar': abrirPastasCliente(a.dataset.id); break;
      case 'docs-enviar': abrirEnvioDocs(a.dataset.id, a.dataset.pasta); break;
      case 'pasta-remover': {
        const cid = a.dataset.id, form = a.closest('form');
        if (!confirm('Remover a pasta "' + a.dataset.nome + '"? Só é possível se estiver vazia.')) break;
        pedir('documentos/pasta', {acao:'remover',cliente:cid,pasta:a.dataset.pasta,versao:Number(form.dataset.versao)}).then(r => {
          catalogos.set(cid,r);
          const rota = parse();
          if (rota.slug === 's17-documentos' && (rota.q.p || rota.q.dir)) { delete rota.q.p; delete rota.q.dir; history.replaceState(null,'',url(rota.slug,rota.q)); }
          closeLayer(); app.aviso = 'Pasta removida.'; render();
        }).catch(erro => { const fb = $('[data-pastas-erro]', form); if (fb) fb.textContent = erro.message; });
        break;
      }
      case 'fc-pasta': { // Filtra os documentos da ficha pela pasta escolhida (mesmo filtro do cartão Documentos recentes).
        const sel = a.closest('.fc-body')?.querySelector('[data-fc-doc="p"]');
        if (sel) { sel.value = a.dataset.p; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.closest('.fc-card')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
        break;
      }
      case 'campo-ajuda': openLayer('modal', a.dataset.campo, '<p>' + esc(a.dataset.explicacao) + '</p>'); break;
      case 'painel-ajuda': ajudaPainel(); break;
      case 'posto-ajuda': ajudaPainel(); break;
      case 'mudar-tarefa': mudarTarefa(a); break;
      case 'regras-validar': abrirValidacaoRegras(); break;
      case 'mais-pagina': carregarMais(a.dataset.tipo, a); break;
      case 'atualizar-listas': atualizarListas(a); break;
      case 'recarregar-dados': falhados.clear(); Promise.all(refPeriodos().map(([y, m]) => carregarPeriodo(y, m))).then(render, () => { render(); toast('Continua sem ligação ao servidor.', { error: true }); }); break;
      case 'notas-rapidas': notasRapidas(); break;
      case 'crono': if (pip) pipParaPagina(); else if (!cronoPainel().hidden) cronoFechar(); else cronoAbrir(true); break;
      case 'crono-pip': pipAbrir(true); break;
      case 'crono-min': cronoUi.min = !cronoPainel().classList.contains('min'); cronoGuardarUi(); cronoMontar(); $('.crono-min')?.focus(); break;
      case 'crono-fechar': cronoFechar(true); break;
      case 'tm-contexto': {
        // Cronómetro a partir de uma linha: aproveita cliente e atividade; não troca um que já esteja a contar.
        if (app.real) { cronoAbrir(false); aCronoAcao(aCrono.estado ? 'trocar' : 'iniciar', a.dataset.tarefa ? { task: a.dataset.tarefa, activity: a.dataset.act || 'Outra' } : { client: a.dataset.cli || null, activity: a.dataset.act || 'Outra' }); break; }
        const t = tmGet();
        if (t.run) { toast('O cronómetro já está a contar. Pause ou guarde antes de começar outro.', { error: true }); break; }
        if (tmMs(t) > 0 && (t.client !== a.dataset.cli)) { toast('Há tempo por guardar no cronómetro. Guarde ou reponha primeiro.', { error: true }); break; }
        t.client = a.dataset.cli || ''; if (a.dataset.act) t.activity = a.dataset.act; t.start = Date.now(); t.run = true; tmSet(t);
        cronoAbrir(false); tmPaint();
        toast('Cronómetro iniciado para ' + C(t.client).name + '.');
        break;
      }
      case 'approve-close': confirmModal('Simular aprovação de novembro', `Confirme a aprovação demonstrativa de ${C(a.dataset.id).name} para esta sessão.`, 'Confirmar simulação', () => { closeState[a.dataset.id] = 'Aprovado'; render(); toast('Aprovação simulada.'); }); break;
      case 'reopen': openLayer('modal', 'Simular reabertura', `<p>Indique o motivo para simular a reabertura de novembro de ${esc(C(a.dataset.id).name)}. Nenhuma notificação será enviada.</p><div class="field"><label for="ro-m">Motivo (obrigatório)</label><textarea class="input" id="ro-m"></textarea></div>`, `${btn('Cancelar', { action: 'close-layer' })}${btn('Confirmar simulação', { cls: 'btn-danger', action: 'reopen-ok', attrs: `data-id="${a.dataset.id}"` })}`); break;
      case 'reopen-ok': { const m = $('#ro-m'); if (!m.value.trim()) { m.setAttribute('aria-invalid', 'true'); m.focus(); toast('Indique o motivo da reabertura.', { error: true }); break; } closeState[a.dataset.id] = 'Reaberto'; closeLayer(); render(); toast('Reabertura simulada.'); break; }
      case 'rev-next': revStep = Math.min(3, revStep + 1); render(); break;
      case 'rev-prev': revStep = Math.max(1, revStep - 1); render(); break;
      case 'rev-approval': toast('Pedido de acesso temporário enviado ao sócio-gestor (simulação).'); location.hash = '#/s23-permissoes'; teamTab = 'Acessos temporários'; break;
      case 'pay': openLayer('modal', 'Registar recebimento', `<div class="field"><label for="py1">Valor recebido</label><input class="input" id="py1" value="${eur(R.fees.find((x) => x.id === a.dataset.id).value)}"></div><div class="field"><label for="py2">Data</label><input class="input" type="date" id="py2" value="2026-12-09"></div><div class="field"><label for="py3">Referência do recibo no software certificado</label><input class="input" id="py3" placeholder="ex.: RC 2026/..."></div>`, `${btn('Cancelar', { action: 'close-layer' })}${btn('Registar recebimento', { cls: 'btn-primary', action: 'pay-ok', attrs: `data-id="${a.dataset.id}"` })}`); break;
      case 'pay-ok': R.fees.find((x) => x.id === a.dataset.id).paid = true; closeLayer(); render(); toast('Recebimento registado.'); break;
      case 'remind': confirmModal('Enviar lembrete de pagamento', `Vai enviar um email ao contacto financeiro de ${C(R.fees.find((x) => x.id === a.dataset.id).client).name}.`, 'Enviar lembrete', () => toast('Lembrete enviado (simulação).')); break;
      case 'new-request': if (app.real) bNovoPedido('', ''); else openNewRequest(); break;
      case 'pedido-da-celula': closePop(true); if (app.real) bNovoPedido(a.dataset.id, aObrId({ y: app.map.y, m: app.map.m, c: a.dataset.id, o: a.dataset.ob })); else openNewRequest(a.dataset.id, a.dataset.ob); break;
      case 'send-request': if (app.real || !podeOrganizar()) break; closeLayer(); toast('Pedido enviado ao cliente (simulação).'); break;
      case 'convert': confirmModal('Converter lead em cliente', 'A lead passa a cliente em onboarding e abre o assistente com os dados já preenchidos.', 'Converter e abrir onboarding', () => { wizStep = 1; location.hash = '#/s05-novo-cliente'; }); break;
      case 'rule-versions': { const o = OB(a.dataset.id); openLayer('drawer', 'Versões: ' + o.name, `${timeline([['v2 em vigor desde 01/01/2026, validada por Inês Barros (CC)', 'Proposta por Rui Carvalho', '12/12/2025'], ['v1 de 01/01/2025 a 31/12/2025', 'Migração inicial', '05/01/2025']])}<div class="alert a-info mt-4">${ic('i-info')}<p>Alterar uma regra cria nova versão com data de vigência; obrigações já geradas não mudam.</p></div>`); break; }
      case 'doc-versions': openLayer('drawer', 'Versões do documento', `<p style="word-break:break-all">${esc(a.dataset.name)}</p>${timeline([['Versão 2 carregada', 'Portal do cliente', '08/12/2026 14:02'], ['Versão 1 substituída', 'Sofia Neves', '03/12/2026 10:15']])}`); break;
      case 'demo-confirm': toast('Confirmação de exemplo.'); break;
      default: break;
    }
  });
  document.addEventListener('click', e => {
    const grupo = e.target.closest('.nav-group > summary')?.parentElement;
    if (!grupo) return;
    navState.manualmente ||= {};
    navState.manualmente[grupo.dataset.navGroup] = !grupo.open;
    if (!grupo.open) document.querySelectorAll('.sidebar .nav-group[open]').forEach((o) => { if (o !== grupo && !o.querySelector('[aria-current="page"]')) { o.open = false; navState.manualmente[o.dataset.navGroup] = false; } });
    guardarPreferencia(navStateKey, navState);
  });
  document.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.matches('[data-action="role"]')) {
      try { await carregarFluxo({ role: t.value }); app.map.sel.clear(); render(); }
      catch { t.value = app.role; toast('Não foi possível mudar de perfil.', { error: true }); }
      $('[data-action="role"]')?.focus();
      return;
    }
    if (t.matches('[data-map]:not([data-map="q"])')) { const k = t.dataset.map; app.map[k] = t.type === 'checkbox' ? t.checked : t.value; renderMap(); }
    if (t.matches('[data-cl]:not([data-cl="q"])')) { app.clients[t.dataset.cl] = t.value; app.clients.page = 1; clientsTable(); }
    if (t.matches('[data-action="wiz-preview"]')) wizPreview();
    if (t.matches('[data-action="upload"]')) { const names = Array.from(t.files).map((f) => f.name); $('#up-list').innerHTML = `<div class="alert a-success mt-2">${ic('i-check')}<p>${names.length} ficheiro(s) prontos: ${esc(names.join(', '))}. Envio simulado.</p></div>`; }
  });


  /* Painel: mostra tantas linhas quantas cabem em cada cartão, para não deixar espaço vazio nem criar scroll */
  function fitDash() {
    const d = document.querySelector('.dash'); if (!d) { acertarListas(); return; }
    d.querySelectorAll('[data-fit]').forEach((box) => {
      const card = box.closest('.table-scroll') || box.closest('#acc-res') || box; const items = [...box.querySelectorAll(':scope > [data-fit-item]')];
      if (box.hidden) return;
      items.forEach((i) => { i.hidden = false; });
      if (!card) return;
      let n = items.length;
      while (n > 0 && card.scrollHeight > card.clientHeight + 1) { items[--n].hidden = true; }
    });
    acertarListas();
  }
  // Listas que rolam dentro do cartão: a altura acaba numa linha inteira, para nenhuma ficar cortada a meio.
  // Mantém a ordem dos cartões. Em ecrãs baixos, cada coluna tem páginas próprias.
  function ajustarPainel() {
    const grid = document.querySelector('.dash-colunas');
    if (!grid) return;
    const desktop = matchMedia('(min-width:1180px) and (min-height:680px)').matches;
    const limite = innerHeight - 18;
    for (const col of grid.querySelectorAll('.dash-col')) {
      const cards = [...col.children].filter(c => c.matches('.card'));
      if (!cards.length) continue;
      let nav = col.querySelector('.rd-pages');
      if (!nav) {
        nav = document.createElement('div');
        nav.className = 'rd-pages';
        nav.setAttribute('role','group');
        nav.setAttribute('aria-label','Secções do painel');
        col.prepend(nav);
        for (const card of cards) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.textContent = card.querySelector('h2')?.textContent || 'Resumo';
          btn.addEventListener('click', () => { col.dataset.pagina = String(cards.indexOf(card)); ajustarPainel(); });
          nav.append(btn);
        }
      }
      const idx = Number(col.dataset.pagina) || 0;
      nav.hidden = true;
      for (const c of cards) {
        c.hidden = false;
        c.querySelectorAll('[data-restantes]').forEach(a => { a.textContent = a.textContent.replace(/^Mais [0-9]+/, 'Mais ' + a.dataset.restantes); });
        c.querySelectorAll('[data-rd-resumo]').forEach(row => { row.hidden = false; row.removeAttribute('data-rd-resumo'); });
      }
      if (!desktop || cards.at(-1).getBoundingClientRect().bottom <= limite) continue;
      nav.hidden = cards.length === 1;
      cards.forEach((card,i) => {
        card.hidden = i !== idx;
        nav.children[i].setAttribute('aria-pressed',String(i === idx));
      });
      const current = cards[idx];
      if (!current || !current.querySelector('.more')) continue;
      const rows = [...current.querySelectorAll('.rd-map-preview tbody tr, .rd-lista-curta:not([hidden]) > li:not(.rd-mais), .rd-resp-wrap tbody tr, .od-prazos.rola > li, .rd-movimentos > li')].filter(el => el.getClientRects().length);
      for (let i=rows.length-1; i>0 && current.getBoundingClientRect().bottom > limite; i--) {
        rows[i].dataset.rdResumo = '';
        rows[i].hidden = true;
      }
      current.querySelectorAll('[data-restantes]').forEach(a => {
        const n = Number(a.dataset.restantes) + a.closest('ul,ol').querySelectorAll('[data-rd-resumo]').length;
        a.textContent = a.textContent.replace(/^Mais [0-9]+/, 'Mais ' + n);
      });
    }
  }
  function acertarListas() {
    ajustarPainel();
    // Em ecrã estreito os separadores da ficha deslizam: o ativo fica sempre à vista.
    const sep = document.querySelector('.fc-tabs [aria-current="page"]'); if (sep) sep.parentElement.scrollLeft = sep.offsetLeft - sep.parentElement.offsetLeft - 48;
    const caixas = [...document.querySelectorAll(':is(.dash, .extra, .fc-grelha, .posto-apoio) .rola')]; caixas.forEach((b) => { b.style.maxHeight = ''; });
    if (!window.matchMedia('(min-width: 1180px)').matches) return;
    caixas.map((b) => {
      if (b.scrollHeight - b.clientHeight <= 1) return null;
      const topo = b.getBoundingClientRect().top - b.scrollTop, fins = [...b.querySelectorAll('li, tbody > tr')].map((l) => l.getBoundingClientRect().bottom - topo).filter((y) => y <= b.clientHeight + 1);
      return fins.length ? [b, fins.at(-1)] : null;
    }).forEach((x) => { if (x) x[0].style.maxHeight = Math.ceil(x[1]) + 'px'; });
  }
  new MutationObserver(() => requestAnimationFrame(fitDash)).observe(document.getElementById('app') || document.body, { childList: true });
  window.__fitDash = fitDash;
  window.addEventListener('resize', () => requestAnimationFrame(fitDash));
  window.addEventListener('load', () => requestAnimationFrame(fitDash));
  // Linha da lista abre o detalhe; ligações e botões dentro da linha mantêm o seu comportamento.
  document.addEventListener('click', (e) => { const tr = e.target.closest('tr[data-href]'); if (!tr || e.target.closest('a,button,input,select,label,summary')) return; location.hash = tr.dataset.href; });
  // Menu de ações de uma linha: fixo na janela, para o quadro não o cortar; sobe quando não cabe por baixo.
  document.addEventListener('toggle', (e) => {
    const d = e.target; if (!d.matches?.('.cl-menu') || !d.open) return;
    const r = d.firstElementChild.getBoundingClientRect(), ul = d.querySelector('ul');
    ul.style.top = (r.bottom + 4 + ul.offsetHeight <= innerHeight ? r.bottom + 4 : Math.max(8, r.top - 4 - ul.offsetHeight)) + 'px'; ul.style.left = Math.max(8, r.right - ul.offsetWidth) + 'px';
  }, true);
  const fecharMenus = () => { const d = document.querySelector('.cl-menu[open]'); if (d) d.open = false; return d; };
  document.addEventListener('scroll', (e) => { if (!e.target.closest?.('.cl-menu')) fecharMenus(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharMenus()?.firstElementChild.focus(); });
  /* Dica: nome dos botões só com ícone e texto cortado. Com rato, teclado ou toque, sem depender do title do navegador. */
  const dica = document.createElement('div'); dica.id = 'dica'; dica.setAttribute('role', 'tooltip'); dica.hidden = true; document.body.append(dica);
  const cortado = (el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow === 'ellipsis' || el.scrollHeight > el.clientHeight + 1 && el.matches('.txt-2');
  function dicaDe(el) {
    if (!el || el.closest('#crono-painel')) return '';
    if (el.matches('button, a, summary') && !el.textContent.trim()) return el.getAttribute('aria-label') || el.title;
    const c = [el, ...el.querySelectorAll('*')].find(cortado); return c ? c.textContent.trim() : '';
  }
  function dicaMostrar(el) {
    const t = dicaDe(el); dica.hidden = !t; if (!t) return;
    dica.textContent = t; const r = el.getBoundingClientRect(), w = dica.offsetWidth, h = dica.offsetHeight;
    dica.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + (r.width - w) / 2)) + 'px'; dica.style.top = (r.bottom + 6 + h <= innerHeight ? r.bottom + 6 : r.top - h - 6) + 'px';
  }
  document.addEventListener('focusin', (e) => { const cb = e.target.closest?.('.cellbtn[data-cell]'); if (cb) faixaCelula(cb); });
  document.addEventListener('focusin', (e) => { if (e.target.matches('button, a, summary') && e.target.matches(':focus-visible')) dicaMostrar(e.target); else dica.hidden = true; });
  document.addEventListener('focusout', () => { dica.hidden = true; });
  document.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const b = e.target.closest?.('button, a, summary'); if (b && !b.title && !b.textContent.trim()) dicaMostrar(b); else dica.hidden = true; });
  document.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') return; const el = e.target.closest?.('a, button') ? null : e.target.closest?.('#conteudo [title], #conteudo .txt-2'); if (el) dicaMostrar(el); else dica.hidden = true; });
  for (const ev of ['scroll', 'hashchange']) window.addEventListener(ev, () => { dica.hidden = true; }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') dica.hidden = true; });
  document.addEventListener('click', (e) => { document.querySelectorAll('.cl-menu[open], .map-ajuda[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; }); });
  /* ---------- Painel: consulta rápida de acessos e cronómetro ---------- */
  // Cronómetro por utilizador: no mesmo computador, cada sessão tem o seu (cliente e tempo não passam de um para outro).
  const TM_BASE = 'rd-cronometro'; const TM_LOG = 'rd-cronometro-registos';
  const tmKey = () => app.real && app.me ? TM_BASE + ':' + app.me : TM_BASE;
  const tmGet = () => { try { return JSON.parse(localStorage.getItem(tmKey())) || { run: false, start: 0, acc: 0, client: '', activity: 'Lançamentos' }; } catch { return { run: false, start: 0, acc: 0, client: '', activity: 'Lançamentos' }; } };
  const tmSet = (t) => localStorage.setItem(tmKey(), JSON.stringify(t));
  const tmMs = (t) => t.acc + (t.run ? Date.now() - t.start : 0);
  const tmFmt = (ms) => { const s = Math.floor(ms / 1000); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((v) => String(v).padStart(2, '0')).join(':'); };
  const tmLog = () => { try { return JSON.parse(localStorage.getItem(TM_LOG)) || []; } catch { return []; } };
  function cronoEscolha(k) {
    if (k === 'task' && aSel.task) { const t = tarefasVisiveis().find((x) => x.id === aSel.task); if (t) { aSel.client = t.client || ''; aSel.activity = atividadeDe(t.obr?.o) || aSel.activity; } }
    if (k === 'client' && aSel.task) { const t = tarefasVisiveis().find((x) => x.id === aSel.task); if (!t || (t.client || '') !== aSel.client) aSel.task = ''; }
    if (app.real && aCrono.estado) { aCronoAcao('trocar', { client: aSel.client || null, task: aSel.task || null, activity: aSel.activity }); return; }
    tmPaint();
  }
  function tmPaint() {
    if (podeCrono()) {
      const e = cronoEstado(); const txt = e.ativo ? tmFmt(e.ms) : '';
      document.querySelectorAll('[data-crono-mini]').forEach((m) => { m.textContent = txt; const b = m.closest('button'); b.classList.toggle('on', e.conta); b.classList.toggle('pausa', e.ativo && !e.conta); const rot = e.ativo ? (e.conta ? 'Cronómetro, a contar' : 'Cronómetro, em pausa') : 'Cronómetro'; if (b.getAttribute('aria-label') !== rot) b.setAttribute('aria-label', rot); });
    }
    pipPintar();
    if (app.real) { aTmPaint(); return; } /* A: cronómetro do servidor */
    const face = document.getElementById('tm-face'); if (!face) return;
    const t = tmGet(); const ms = tmMs(t);
    face.textContent = tmFmt(ms); face.classList.toggle('on', t.run);
    document.querySelector('#tm-toggle span').textContent = t.run ? 'Pausar' : (ms ? 'Retomar' : 'Iniciar');
    document.getElementById('tm-save').disabled = ms < 1000; document.getElementById('tm-reset').disabled = ms < 1000 && !t.run;
    const cli = document.getElementById('tm-cli'); const act = document.getElementById('tm-act');
    if (cli && document.activeElement !== cli) cli.value = t.client; if (act && document.activeElement !== act) act.value = t.activity;
    if (app.real) { const el = document.getElementById('tm-today'); if (el) { const d0 = new Date(R.TODAY), d1 = new Date(R.TODAY.getTime() + 86400000 - 1); const s = horasDe(ME(), d0, d1); el.textContent = s ? 'Registado hoje: ' + fmtHM(s) : 'Nada registado hoje.'; } return; }
    const hoje = tmLog().filter((r) => r.day === new Date().toDateString()).reduce((a, r) => a + r.ms, 0);
    const el = document.getElementById('tm-today'); if (el) el.textContent = hoje ? `Guardado hoje neste computador: ${tmFmt(hoje).slice(0, 5).replace(':', ' h ')} min` : 'Nada guardado hoje neste computador.';
  }
  setInterval(tmPaint, 1000);
  window.addEventListener('hashchange', () => setTimeout(tmPaint, 50));
  document.addEventListener('change', (e) => { const k = e.target.dataset && e.target.dataset.tm; if (k) { if (app.real) { aSel[k] = e.target.value; cronoEscolha(k); return; } const t = tmGet(); t[k] = e.target.value; tmSet(t); } });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tm-act]'); if (!b) return;
    if (app.real) { aTmClique(b.dataset.tmAct); return; } /* A: cronómetro do servidor */
    const t = tmGet(); const a = b.dataset.tmAct;
    if (a === 'toggle') { if (t.run) { t.acc += Date.now() - t.start; t.run = false; } else { t.start = Date.now(); t.run = true; } tmSet(t); }
    if (a === 'reset') tmSet({ run: false, start: 0, acc: 0, client: t.client, activity: t.activity });
    if (a === 'save') {
      const ms = tmMs(t); if (ms < 1000) return;
      if (app.real) {
        if (ms < 60000) { toast('O registo mínimo é de 1 minuto. Continue a contar ou reponha.', { error: true }); return; }
        t.saveId ||= 'H-' + crypto.randomUUID(); tmSet(t); const id = t.saveId; b.disabled = true;
        pedir('horas', { id, date: diaIso(new Date()), client: t.client || null, activity: t.activity, seconds: Math.round(ms / 1000), billable: !!t.client, origin: 'cronometro' })
          .then(({ registo }) => { R.hours.unshift(paraHora(registo)); tmSet({ run: false, start: 0, acc: 0, client: t.client, activity: t.activity }); toast(`Tempo guardado: ${tmFmt(ms)} em ${t.activity}${t.client ? ' (' + C(t.client).name.split(',')[0] + ')' : ''}.`); tmPaint(); })
          .catch((x) => { toast(x.status ? x.message : 'Servidor indisponível. O tempo continua no cronómetro.', { error: true }); b.disabled = false; });
        return;
      }
      const log = tmLog(); log.push({ day: new Date().toDateString(), ms, client: t.client, activity: t.activity, user: ME() }); localStorage.setItem(TM_LOG, JSON.stringify(log.slice(-200)));
      tmSet({ run: false, start: 0, acc: 0, client: t.client, activity: t.activity });
      toast(`Tempo guardado: ${tmFmt(ms)} em ${t.activity}${t.client ? ' (' + C(t.client).name.split(',')[0] + ')' : ''}. Fica neste computador; ainda não alimenta o registo de horas.`);
    }
    tmPaint();
  });
  function accTable(list, fit) {
    return `<table class="mini-table acc-table"><thead><tr><th scope="col">Cliente</th><th scope="col">Plataforma</th><th scope="col">Titular</th><th scope="col" class="num">Validade</th></tr></thead><tbody ${fit ? 'data-fit' : ''}>${list.map((a) => { const v = validarAcesso(a); return `<tr ${fit ? 'data-fit-item' : ''}><td><a href="#/s06-ficha-cliente?id=${a.client}">${esc(C(a.client).name.split(',')[0])}</a></td><td>${esc(a.platform)}</td><td>${esc(U(a.holder).name)}</td><td class="num">${a.valid ? fmtD(a.valid) + ' ' : ''}<span class="vd ${v}">${validadeCofre[v]}</span></td></tr>`; }).join('') || '<tr><td colspan="4">Sem acessos registados.</td></tr>'}</tbody></table>`;
  }
  function accDefaultHtml() {
    const list = R.accesses.filter((a) => a.valid && filtroCarteira(a)).sort((x, y) => x.valid - y.valid).slice(0, 4);
    return `<p class="acc-hint muted">A mostrar as próximas validades. Escreva um nome ou NIF para ver todos os acessos do cliente.</p>${accTable(list, true)}`;
  }
  // Ficha do cliente: filtro de documentos e seletor de período da Operação
  document.addEventListener('input', (e) => {
    if (!e.target.matches || !e.target.matches('[data-fc-doc]')) return;
    const box = e.target.closest('.fc-card'), q = busca(box.querySelector('[data-fc-doc="q"]').value), p = box.querySelector('[data-fc-doc="p"]').value;
    let n = 0;
    box.querySelectorAll('[data-fc-row]').forEach((tr) => { const ok = tr.dataset.q.includes(q) && (!p || tr.dataset.p === p); tr.hidden = !ok; if (ok) n++; });
    const none = box.querySelector('.fc-none'); if (none && box.querySelector('[data-fc-row]')) none.hidden = n > 0;
  });
  document.addEventListener('change', (e) => {
    const t = e.target; if (!t.matches || !t.matches('[data-fc-per]')) return;
    const [y, m] = t.value.split('-'); location.hash = url('s06-ficha-cliente', { id: t.dataset.id, tab: 'operacao', y, m });
  });
  document.addEventListener('input', (e) => {
    const t = e.target; if (!t.matches || !t.matches('[data-acc-q]')) return;
    const box = document.getElementById('acc-res'); const q = busca(t.value); const nif = /^[\d .-]+$/.test(q) ? soDigitos(q) : '';
    if (q.length < 2) { box.innerHTML = accDefaultHtml(); fitDash(); return; }
    const found = carteiraVisivel().filter((c) => busca(c.name).includes(q) || (nif && soDigitos(c.nif).includes(nif))).slice(0, 8);
    if (!found.length) { box.innerHTML = '<p class="muted acc-hint">Nenhum cliente encontrado na sua carteira.</p>'; return; }
    const ids = new Set(found.map((c) => c.id));
    box.innerHTML = `<p class="acc-hint muted">${found.length} cliente${found.length > 1 ? 's' : ''} · <a href="#/s07-cofre-acessos?q=${encodeURIComponent(t.value.trim())}">ver no cofre (revelar acesso com registo)</a></p>${accTable(R.accesses.filter((a) => ids.has(a.client)), false)}`;
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tk]'); if (!b) return;
    document.querySelectorAll('[data-tk]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    document.querySelectorAll('[data-tk-list]').forEach((l) => { l.hidden = l.dataset.tkList !== b.dataset.tk; }); acertarListas();
    fitDash();
  });
  window.addEventListener('hashchange', () => setTimeout(tmPaint, 0));

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.matches('[data-map="q"]')) { app.map.q = t.value; renderMap(); }
    if (t.matches('[data-cl="q"]')) { app.clients.q = t.value; app.clients.page = 1; clientsTable(); }
    if (t.matches('[data-action="wiz-preview"]')) wizPreview();
  });
  // RD-REMEDIATION-001 (J13): o servidor converte de forma atómica; um 409 significa que nada foi criado.
  let avisoLead = null; // {id, tipo, texto}: mensagem persistente na ficha do lead depois de um conflito ou de uma resposta perdida
  async function falhaConversaoLead(erro, form, feedback) {
    const id = form.dataset.lead;
    const recarregarEIr = async (aviso) => {
      await recarregarDoServidor('leads', 'clientes');
      const l = R.leads.find((x) => x.id === id);
      if (l?.cliente) { const c = R.clients.find((x) => x.id === l.cliente); avisoLead = { id, tipo: 'success', texto: 'O lead já está Ganho e ligado ao cliente' + (c ? ' ' + c.name : '') + '. A conversão foi concluída.' }; }
      else avisoLead = { id, tipo: 'warn', texto: aviso };
      location.hash = url('s21-leads', { id }); render();
    };
    if (erro.status === 409 && /NIF/.test(erro.message || '')) {
      feedback.textContent = 'Já existe um cliente com este NIF. Nada foi criado e o lead não foi ligado. Confirme o NIF; ligar o lead a um cliente existente não é feito automaticamente.';
      feedback.setAttribute('role', 'alert');
      if (form.elements.nif) marcarInvalido(form.elements.nif);
      return true;
    }
    if (erro.status === 409) {
      try { await recarregarEIr('O lead foi alterado ou já foi convertido por outra pessoa. Nada foi criado. Estes são os dados atuais: reveja-os e, se continuar a fazer sentido, converta de novo.'); }
      catch { feedback.textContent = 'O lead foi alterado, mas não foi possível recarregá-lo agora. Nada foi criado. Recarregue o lead antes de repetir.'; feedback.insertAdjacentHTML('beforeend', ' ' + btn('Recarregar lead', { cls: 'btn-sm', action: 'recarregar-lead', attrs: 'data-id="' + esc(id) + '"' })); }
      return true;
    }
    if (!erro.status || erro.status >= 500) {
      try { await recarregarEIr('Não foi possível confirmar a conversão, mas o lead foi recarregado e continua sem cliente: nada foi criado. Reveja os dados e tente novamente.'); }
      catch { feedback.textContent = 'Sem ligação ao servidor: não sabemos se o cliente foi criado. Recarregue o lead antes de repetir, para não criar duplicados.'; feedback.insertAdjacentHTML('beforeend', ' ' + btn('Recarregar lead', { cls: 'btn-sm', action: 'recarregar-lead', attrs: 'data-id="' + esc(id) + '"' })); }
      return true;
    }
    return false;
  }
  function trocarLead(l) { const i = R.leads.findIndex((x) => x.id === l.id); if (i < 0) R.leads.unshift(l); else R.leads[i] = l; }
  document.addEventListener('submit', async e => {
    const form = e.target;
    if (!form.matches('[data-leads-filtro], [data-lead-novo], [data-lead-estado], [data-lead-nota], [data-lead-conversa], [data-lead-atribuir]')) return;
    e.preventDefault();
    const f = new FormData(form);
    if (form.matches('[data-leads-filtro]')) { location.hash = url('s21-leads', { estado: f.get('estado') || '', q: String(f.get('q') || '').trim() }); return; }
    const botao = $('button[type="submit"]', form), erro = $('[data-lead-erro]', form);
    if (botao.disabled) return;
    botao.disabled = true; erro.textContent = '';
    try {
      if (form.matches('[data-lead-novo]')) {
        const lead = Object.fromEntries(['nome', 'apelido', 'email', 'telefone', 'empresa', 'servico', 'mensagem'].map((k) => [k, String(f.get(k) || '')]));
        lead.consentimento = f.has('consentimento');
        const r = await pedir('leads', { acao: 'criar', lead });
        trocarLead(r.lead); location.hash = url('s21-leads', { id: r.lead.id }); toast('Lead registado.');
      } else if (form.matches('[data-lead-atribuir]')) {
        const r = await pedir('leads', {acao:'atribuir',id:form.dataset.leadAtribuir,versao:Number(form.dataset.versao),utilizador:f.get('utilizador')}); trocarLead(r.lead); render();
      } else if (form.matches('[data-lead-estado]')) {
        const r = await pedir('leads', { acao: 'estado', id: form.dataset.leadEstado, versao: Number(form.dataset.versao), estado: f.get('estado') });
        trocarLead(r.lead); render(); toast('Estado atualizado para ' + r.lead.estado + '.');
      } else {
        const r = await pedir('leads', { acao: form.dataset.leadConversa ? 'conversa' : 'nota', id: form.dataset.leadConversa || form.dataset.leadNota, corpo: String(f.get('corpo') || '') });
        trocarLead(r.lead); render(); toast('Nota adicionada.');
      }
    } catch (x) { erro.textContent = x.status ? x.message : 'Servidor indisponível.'; botao.disabled = false; }
  });
  document.addEventListener('submit', async e => {
    const form = e.target;
    if (!form.matches('[data-carteira-form], [data-carteira-preview]')) return;
    e.preventDefault();
    const campos = new FormData(form);
    const botao = $('button[type="submit"]', form);
    if (botao.disabled) return;
    botao.disabled = true;
    const feedback = $('[data-carteira-feedback], [data-previa-resultado]', form);
    feedback.textContent = '';
    try {
      if (form.matches('[data-carteira-form]')) {
        const cliente = Object.fromEntries(campos);
        for (const k of ['intracom', 'selo', 'naoRes']) cliente[k] = campos.has(k);
        if (form.dataset.id) Object.assign(cliente, { id: form.dataset.id, ver: Number(form.dataset.ver) });
        let saved;
        if (form.dataset.lead) {
          const r = await pedir('leads', { acao: 'converter', id: form.dataset.lead, versao: Number(form.dataset.leadVer), cliente });
          saved = r.cliente; trocarLead(r.lead);
          // 200: o lead passou a Ganho com o cliente ligado. Mostra-se o lead, não só o cliente.
          fluxo.clientes = carteiraVisivel().filter(c => c.id !== saved.id).concat(saved);
          R.clients.splice(0, R.clients.length, ...fluxo.clientes); await recarregarPeriodos().catch(() => {});
          avisoLead = { id: r.lead.id, tipo: 'success', texto: 'Lead convertido: ficou Ganho e ligado ao cliente ' + saved.name + '.' };
          location.hash = url('s21-leads', { id: r.lead.id });
          return;
        } else if (app.real && cliente.id) {
          const p = await pedir('clientes/previa', { cliente, mudanca: {} });
          if (Object.values(p.pede).some(Boolean)) { abrirMudanca(cliente, p); return; }
          saved = (await pedir('clientes', { cliente })).cliente;
        } else saved = (await pedir('clientes', { cliente })).cliente;
        await clienteGuardado(saved);
      } else {
        const file = campos.get('ficheiro');
        if (!file || !/\.csv$/i.test(file.name) || file.size > 45000) throw new Error('Selecione um ficheiro CSV UTF-8 até 45 KB.');
        const { linhas } = await pedir('clientes/prever', { csv: new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()) });
        const validas = linhas.filter(l => !l.erro).length;
        feedback.innerHTML = '<p>' + validas + ' válida(s), ' + (linhas.length - validas) + ' com erro. Nenhum registo gravado.</p>' +
          table([{ h: 'Linha', f: l => l.linha }, { h: 'Cliente', f: l => esc(l.cliente?.nome || l.cliente?.name || '') },
            ...(app.real ? [{ h: 'Primeiro mês', f: l => mesTxt(l.cliente?.primeiro_mes) }] : []),
            { h: 'Resultado', f: l => esc(l.erro || 'Válida') }], linhas, { label: 'Resultado da prévia' });
      }
    } catch (error) {
      if (form.dataset.lead && await falhaConversaoLead(error, form, feedback)) return;
      feedback.textContent = error.message || 'Não foi possível concluir o pedido.';
      if (/\bNIF\b/.test(feedback.textContent) && form.elements.nif) marcarInvalido(form.elements[/representante/i.test(feedback.textContent) ? 'rep_nif' : 'nif'] || form.elements.nif);
    } finally { botao.disabled = false; }
  });
  document.addEventListener('submit', async (e) => {
    const form = e.target;
    if (!form.matches('[data-acao-obrigacao]')) return;
    e.preventDefault();
    const campos = new FormData(form);
    const { c, o } = form.dataset;
    const y = form.dataset.y ? Number(form.dataset.y) : app.map.y, m = form.dataset.m ? Number(form.dataset.m) : app.map.m;
    const cell = periodo(y, m).find(r => r.client.id === c)?.cells[o];
    if (!cell) return;
    const texto = String(campos.get('comentario') || '').trim();
    if (form.dataset.acaoObrigacao === 'comentario' && !texto) {
      toast('Escreva um comentário.', { error: true });
      form.elements.namedItem('comentario').focus();
      return;
    }
    const st = form.dataset.acaoObrigacao === 'estado' ? campos.get('st') : cell.st;
    const eventos = await gravar([pedido(c, o, cell, st, {
      y, m, comentario: texto, motivo: campos.get('motivo'), evid: campos.get('evid')
    })]);
    if (eventos) {
      render();
      if (texto) toast('Comentário guardado.');
      else oferecerAnulacao(eventos, 'Estado guardado.');
    }
  });
  document.addEventListener('submit', (e) => {
    const f = e.target.dataset.form; if (!f) return; e.preventDefault();
    if (f === 'login') {
      if (e.target.dataset.enviando) return; // duplo envio: já há um pedido em curso
      const em = $('#em'), pw = $('#pw'); const bad = [];
      const v1 = /.+@.+\..+/.test(em.value); if (v1) em.removeAttribute('aria-invalid'); else em.setAttribute('aria-invalid', 'true'); $('#em-err').hidden = v1; if (!v1) bad.push(em);
      const v2 = !!pw.value; if (v2) pw.removeAttribute('aria-invalid'); else pw.setAttribute('aria-invalid', 'true'); $('#pw-err').hidden = v2; if (!v2) bad.push(pw);
      if (bad.length) { $('#em-err').hidden = true; $('#pw-err').hidden = true; e.target.querySelectorAll('.resumo-erros').forEach((n) => n.remove()); montarResumo(e.target, bad.map((x) => ({ el: x, texto: (x === em ? 'Email: indique um email válido.' : 'Palavra-passe: indique a palavra-passe.') }))); const resumo = e.target.querySelector(':scope > .resumo-erros'), slot = e.target.querySelector('.auth-aviso'); if (resumo && slot) { slot.append(resumo); resumo.focus(); } return; }
      e.target.querySelectorAll('.resumo-erros').forEach((n) => n.remove());
      if (app.real) {
        const caixa = $('#login-err'); caixa.hidden = true;
        const botao = e.target.querySelector('button[type="submit"]');
        const rotulo = botao.querySelector('.btn-rotulo'), textoInicial = rotulo.textContent;
        const ocupado = (sim) => { e.target.dataset.enviando = sim ? '1' : ''; botao.classList.toggle('a-enviar', sim); botao.setAttribute('aria-busy', sim ? 'true' : 'false'); if (sim) botao.setAttribute('aria-disabled', 'true'); else botao.removeAttribute('aria-disabled'); rotulo.textContent = sim ? 'A entrar…' : textoInicial; };
        ocupado(true);
        pedir('auth/entrar', { email: em.value.trim(), palavra: pw.value }).then(async ({ utilizador }) => {
          await arrancar(utilizador); location.hash = utilizador.deveMudarPw ? '#/s02-alterar-palavra' : inicio(); render();
        }).catch((erro) => {
          ocupado(false); caixa.textContent = erro.status ? erro.message : 'Servidor indisponível. Tente novamente.'; caixa.hidden = false; pw.value = '';
          // Credenciais recusadas (401): ambos os campos ficam inválidos, sem indicar qual falhou. Falha de rede/servidor/bloqueio não marca campos.
          const campos = [em, pw];
          if (erro.status === 401) {
            const antes = campos.map((c) => c.getAttribute('aria-describedby'));
            campos.forEach((c) => { c.setAttribute('aria-invalid', 'true'); c.setAttribute('aria-describedby', 'login-err'); });
            const limpar = () => { campos.forEach((c, i) => { c.removeAttribute('aria-invalid'); if (antes[i]) c.setAttribute('aria-describedby', antes[i]); else c.removeAttribute('aria-describedby'); c.removeEventListener('input', limpar); }); caixa.hidden = true; };
            campos.forEach((c) => c.addEventListener('input', limpar));
          }
          pw.focus();
        });
        return;
      }
      location.hash = inicio();
    }
    if (f === 'horas-nova') {
      const d = Object.fromEntries(new FormData(e.target)); const caixa = $('[data-horas-erro]', e.target);
      const erro = (t) => { caixa.textContent = t; caixa.style.display = 'block'; };
      const seg = lerDuracao(d.dur);
      if (!Number.isFinite(seg) || seg < 60) return erro('Indique uma duração válida, de pelo menos 1 minuto.');
      const botao = $('button[type="submit"]', e.target); botao.disabled = true; caixa.style.display = 'none';
      pedir('horas', { id: 'H-' + crypto.randomUUID(), date: d.date, client: d.client || null, activity: d.activity, seconds: seg, billable: e.target.elements.billable.checked, note: d.note, origin: 'manual' })
        .then(({ registo }) => { R.hours.unshift(paraHora(registo)); R.hours.sort((x, y) => y.date - x.date); render(); toast('Horas registadas.'); })
        .catch((x) => { erro(x.status ? x.message : 'Servidor indisponível.'); botao.disabled = false; });
      return;
    }
    if (f === 'mudar-pw') {
      const [a, n, r] = ['#pw0', '#pw1', '#pw2'].map((id) => $(id).value); const caixa = $('#mudar-err');
      const erro = (t) => { caixa.textContent = t; caixa.hidden = false; };
      if (n !== r) return erro('As palavras-passe novas não coincidem.');
      pedir('auth/palavra', { atual: a, nova: n }).then(() => arrancar()).then(() => { app.aviso = 'Palavra-passe alterada.'; const antes = location.hash; location.hash = inicio(); if (location.hash === antes) render(); }).catch((x) => erro(x.status ? x.message : 'Servidor indisponível.'));
      return;
    }
    if (f === 'recuperar-real') {
      const em = $('#rem'), caixa = $('#rec-err'), tipo = e.target.dataset.tipo; caixa.hidden = true;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em.value.trim())) { caixa.textContent = 'Indique um e-mail válido.'; caixa.hidden = false; return; }
      const botao = e.target.querySelector('button[type="submit"]'); botao.disabled = true;
      pedir((tipo === 'portal' ? 'portal' : 'auth') + '/recuperar', { email: em.value.trim() })
        .then(() => { e.target.hidden = true; const ok = $('#recover-ok'); ok.hidden = false; ok.focus(); })
        .catch((x) => { caixa.textContent = x.status ? x.message : 'Servidor indisponível. Tente novamente.'; caixa.hidden = false; botao.disabled = false; });
      return;
    }
    if (f === 'redefinir-real') {
      const [a, b] = ['#rp1', '#rp2'].map((id) => $(id).value); const caixa = $('#red-err'), tipo = e.target.dataset.tipo; caixa.hidden = true;
      const erro = (m) => { caixa.textContent = m; caixa.hidden = false; };
      if (a !== b) return erro('As palavras-passe não coincidem.');
      if (a.length < 12) return erro('A palavra-passe deve ter 12 ou mais caracteres.');
      const botao = e.target.querySelector('button[type="submit"]'); botao.disabled = true;
      pedir((tipo === 'portal' ? 'portal' : 'auth') + '/recuperar/concluir', { token: e.target.dataset.token, nova: a })
        .then(() => { app.aviso = 'Palavra-passe alterada. Entre com a nova palavra-passe.'; history.replaceState(null, '', tipo === 'portal' ? '#/portal-entrar' : '#/s01-login'); render(); })
        .catch((x) => { erro(x.status ? x.message : 'Servidor indisponível. Tente novamente.'); botao.disabled = false; });
      return;
    }
    if (f === 'cfg-gravar') {
      const caixa = $('#cfg-err'); caixa.hidden = true; const form = e.target;
      const v = {}; form.querySelectorAll('[data-cfg-chave]').forEach((el) => { const k = el.dataset.cfgChave; v[k] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? Number(el.value) : el.value; });
      const botao = form.querySelector('button[type="submit"]'); botao.disabled = true;
      pedir('configuracoes', { valores: v }).then((r) => { app.cfg = r.configuracoes; toast(r.alteradas ? 'Configurações guardadas.' : 'Sem alterações.'); render(); })
        .catch((x) => { caixa.textContent = x.status ? x.message : 'Servidor indisponível. Tente novamente.'; caixa.hidden = false; botao.disabled = false; });
      return;
    }
    if (f === 'recover') { $('#recover-ok').hidden = false; $('#recover-ok').focus && $('#recover-ok').setAttribute('tabindex', '-1'); $('#recover-ok').focus(); }
    if (f === 'msg') { const i = $('#msg-in'); if (!i.value.trim()) return; if (/senha|password|pwd/i.test(i.value)) { toast('A mensagem parece conter uma senha. Não envie credenciais por mensagem.', { error: true }); return; } $('#thread').insertAdjacentHTML('beforeend', `<div class="msg me">${esc(i.value)}<div class="m-meta">Contacto principal (fictício), agora</div></div>`); i.value = ''; }
  });
  document.addEventListener('keydown', (e) => {
    if ($('.main') && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmdk(); return; }
    if (e.key === 'Escape' && e.target.closest?.('#crono-painel')) { cronoFechar(true); return; }
    if (e.key === 'Escape') { if (app.pop) { closePop(true); return; } if ($('#sidebar.open')) { closeNavigation(); return; } closeLayer(); return; }
    const cb = e.target.closest && e.target.closest('.cellbtn');
    if (cb && e.key === 'Enter') { e.preventDefault(); openCellPop(cb); return; }
    if (cb && ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      let r = +cb.dataset.r, c = +cb.dataset.c;
      if (e.key === 'ArrowRight') c++; if (e.key === 'ArrowLeft') c--; if (e.key === 'ArrowDown') r++; if (e.key === 'ArrowUp') r--;
      if (e.key === 'Home') c = 0; if (e.key === 'End') c = 99;
      const rowBtns = $$(`.cellbtn[data-r="${Math.max(0, r)}"]`);
      if (!rowBtns.length) return;
      const next = rowBtns[Math.min(Math.max(0, c), rowBtns.length - 1)];
      pgMostrar(next); $$('.cellbtn[tabindex="0"]').forEach((x) => { x.tabIndex = -1; }); next.tabIndex = 0; next.focus();
    }
    const tab = e.target.closest && e.target.closest('[role="tab"]');
    if (tab && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { const all = $$('[role="tab"]', tab.parentElement); const i = all.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : -1); const n = all[(i + all.length) % all.length]; n.focus(); n.click(); }
  });

  /* ---------- Command palette ---------- */
  function openCmdk() {
    if (!$('.main')) return;
    closeLayer(true); app.lastFocus = document.activeElement;
    const modulos = UI.navegacao(app.role, app.real, app.perfil, app.real ? app.perm : null).flatMap(g => g.items.map(it =>
      ({ label: it.label, grp: 'Módulos', href: '#/' + it.slug })));
    const clientes = carteiraVisivel().map(c =>
      ({ label: c.name, grp: 'Clientes', chave: c.nif, nif: soDigitos(c.nif), href: url('s06-ficha-cliente', { id: c.id }) }));
    const tarefas = allowed('s11-tarefas-lista') ? tarefasVisiveis().filter(filtroCarteira).map(t =>
      ({ label: t.title, grp: 'Tarefas', chave: nomesTarefa(t), href: url('s13-detalhe-tarefa', { id: t.id }) })) : [];
    const documentos = allowed('s17-documentos') ? R.docs.filter(filtroCarteira).map(d =>
      ({ label: d.name, grp: 'Documentos', chave: C(d.client).name, href: url('s17-documentos', { c: d.client, doc: d.id }) })) : [];
    const obrigacoes = allowed('s08-mapa-mensal') ? R.OBLIGATIONS.map(o =>
      ({ label: o.name, grp: 'Obrigações', chave: o.short + ' ' + o.ref, href: url('s08-mapa-mensal', { ...(o.meses ? { y: R.TODAY.getFullYear(), m: o.meses[0] } : referencia), obligation: o.id }) })) : [];
    const acoes = atalhosPermitidos().map(([href, , label]) => ({ href, label, grp: 'Ações' }));
    const encontrados = []; let pesquisaEm = 0; // documentos que o servidor encontra e que ainda não estão carregados
    const items = [...clientes, ...obrigacoes, ...tarefas, ...documentos, ...modulos, ...acoes];
    $('#layer').innerHTML = `<div class="scrim" aria-hidden="true"></div><div class="cmdk" role="dialog" aria-modal="true" aria-label="Procurar"><input type="text" role="combobox" aria-expanded="true" aria-controls="cmdk-list" aria-autocomplete="list" placeholder="Procurar por nome, NIF ou referência" aria-label="Procurar ecrã ou cliente"><ul id="cmdk-list" role="listbox"></ul><div class="cmdk-foot">Setas para escolher, Enter para abrir, Esc para fechar</div></div>`;
    const inp = $('.cmdk input'); const ul = $('#cmdk-list'); let sel = 0; let cur = [];
    const draw = () => {
      const q = busca(inp.value);
      const nif = /^[0-9\s.\-]+$/.test(q) ? soDigitos(q) : '';
      cur = (q ? [...items, ...encontrados].filter(i => busca(i.label + ' ' + (i.chave || '')).includes(q) || (nif && i.nif?.includes(nif)) || i.doServidor) : [...acoes, ...modulos]).filter((i, k, todos) => todos.findIndex((j) => j.href === i.href && j.label === i.label) === k).slice(0, 16);
      sel = Math.min(sel, Math.max(0, cur.length - 1));
      ul.innerHTML = cur.length ? cur.map((i, k) => `<li role="option" id="ck-${k}" aria-selected="${k === sel}" data-href="${esc(i.href)}">${esc(i.label)}<span class="grp">${esc(i.grp)}</span></li>`).join('') : '<li role="option" aria-disabled="true">Sem resultados</li>';
      if (cur.length) { inp.setAttribute('aria-activedescendant', 'ck-' + sel); ul.children[sel].scrollIntoView({ block: 'nearest' }); }
      else inp.removeAttribute('aria-activedescendant');
    };
    trap($('.cmdk')); draw(); inp.focus();
    inp.addEventListener('input', () => {
      sel = 0; draw();
      const termo = inp.value.trim(); const n = ++pesquisaEm;
      if (!app.real || termo.length < 2 || !allowed('s17-documentos')) { encontrados.length = 0; return; }
      setTimeout(async () => { // pesquisa no servidor: acha também o que está para lá da primeira página
        if (n !== pesquisaEm) return;
        try {
          const r = await pedir('pagina?tipo=documentos&q=' + encodeURIComponent(termo));
          if (n !== pesquisaEm) return;
          encontrados.splice(0, encontrados.length, ...r.itens.map((d) => ({ label: d.name, grp: 'Documentos', chave: '', doServidor: true, href: url('s17-documentos', { c: d.client, doc: d.id }) })));
          draw();
        } catch { /* a pesquisa local continua a funcionar */ }
      }, 250);
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(cur.length - 1, sel + 1); draw(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
      if (e.key === 'Enter' && cur[sel]) { location.hash = cur[sel].href; closeLayer(true); }
    });
    ul.addEventListener('click', (e) => { const li = e.target.closest('[data-href]'); if (li) { location.hash = li.dataset.href; closeLayer(true); } });
  }

  // Modo real (Worker + D1): o servidor responde a /api/auth/eu. No servidor local antigo dá 404 e mantém-se o protótipo.
  // Obrigações reais: a rotina diária do servidor cria os meses; getMonth é síncrono, por isso lê a cache e carrega o que falta.
  const periodos = new Map(), aCarregar = new Set(), falhados = new Set();
  let regrasFiscais = null; // vêm com cada período
  const chavePer = (y, m) => y + '-' + m;
  const dia = (iso) => { const [a, b, c] = iso.split('-').map(Number); return new Date(a, b - 1, c); };
  async function carregarPeriodo(y, m) {
    const k = chavePer(y, m); aCarregar.add(k);
    try {
      const d = await pedir('periodo?y=' + y + '&m=' + m);
      periodos.set(k, d); falhados.delete(k); regrasFiscais = d.regras || regrasFiscais;
      fluxo.eventos = fluxo.eventos.filter((e) => !(e.y === y && e.m === m)).concat(d.eventos);
    } catch (e) { falhados.add(k); throw e; } finally { aCarregar.delete(k); }
  }
  async function recarregarPeriodos() {
    const chaves = [...periodos.keys()].map((k) => k.split('-').map(Number));
    periodos.clear(); falhados.clear();
    await Promise.all(chaves.map(([y, m]) => carregarPeriodo(y, m)));
  }
  function linhasReais(y, m) {
    const d = periodos.get(chavePer(y, m));
    if (!d) { if (!aCarregar.has(chavePer(y, m)) && !falhados.has(chavePer(y, m))) carregarPeriodo(y, m).then(render, () => toast('Não foi possível carregar o período.', { error: true })); return []; }
    const porCliente = new Map(d.linhas.map((l) => [l.c, l.celulas]));
    return R.clients.map((client) => {
      const cells = {};
      for (const ob of R.OBLIGATIONS) {
        const x = porCliente.get(client.id)?.[ob.id];
        cells[ob.id] = !x ? { st: 'na', shown: 'na', phases: [] } : R.derive({ st: x.st, prev: x.prev, due: dia(x.due), internal: dia(x.internal), owner: x.owner, ver: x.ver, evid: x.evid, note: x.note, imp: x.imp, decidir: x.decidir, porValidar: x.regra !== 'validada', phases: R.phasesFor(x.st, ob, x.prev) });
      }
      return { client, cells };
    });
  }
  // Horas: carrega desde o início do mês anterior (cobre a semana corrente e a rentabilidade do mês).
  const paraHora = (h) => ({ id: h.id, date: dia(h.date), user: h.user, client: h.client, task: h.task || null, activity: h.activity, h: h.h, seconds: h.seconds, billable: h.billable, note: h.note, origin: h.origin, versao: h.versao, registadoEm: h.registadoEm || null });
  async function carregarHoras() {
    const hj = R.TODAY, de = new Date(hj.getFullYear(), hj.getMonth() - 1, 1), ate = new Date(hj.getTime() + 86400000);
    const { horas } = await pedir('horas?de=' + diaIso(de) + '&ate=' + diaIso(ate));
    R.hours.splice(0, R.hours.length, ...horas.map(paraHora));
  }
  const horasDe = (uid, a, b) => R.hours.filter((h) => h.user === uid && h.date >= a && h.date <= b).reduce((t, h) => t + h.seconds, 0);
  const fmtHM = (seg) => { const ms = Math.round(seg * 1000); return Math.floor(ms / 3600000) + ' h ' + String(Math.floor(ms / 60000) % 60).padStart(2, '0') + ' min' + (ms % 60000 ? ' ' + ((ms % 60000) / 1000).toLocaleString('pt-PT', {maximumFractionDigits:3}) + ' s' : ''); };
  const ATIVIDADES = ['Lançamentos', 'Reconciliação', 'Salários', 'IVA', 'Atendimento', 'Fecho', 'Formação', 'Outra'];
  // Aceita "1:30", "1h30", "1,5" (horas) ou "90m".
  function lerDuracao(t) {
    const x = String(t).trim().toLowerCase().replace(',', '.');
    let m;
    if ((m = /^(\d+(?:\.\d{1,3})?)s$/.exec(x))) return Number(m[1]);
    if ((m = /^(\d{1,2}):(\d{2})$/.exec(x)) || (m = /^(\d{1,2})h(\d{1,2})?$/.exec(x))) return (Number(m[1]) * 60 + Number(m[2] || 0)) * 60;
    if ((m = /^(\d{1,3})m(?:in)?$/.exec(x))) return Number(m[1]) * 60;
    if (/^\d{1,2}(\.\d{1,2})?$/.test(x)) return Math.round(Number(x) * 3600);
    return NaN;
  }
  function horasReal(q) {
    const off = Number.isInteger(Number(q.w)) ? Number(q.w) : 0;
    const seg = new Date(R.TODAY); seg.setDate(seg.getDate() - ((seg.getDay() + 6) % 7) + 7 * off);
    const dias = Array.from({ length: 7 }, (_, i) => new Date(seg.getFullYear(), seg.getMonth(), seg.getDate() + i));
    const fim = dias[6]; const me = ME();
    const minhas = R.hours.filter((h) => h.user === me && h.date >= dias[0] && h.date <= fim);
    const linhas = new Map();
    for (const h of minhas) { const k = (h.client || '') + '|' + h.activity; const l = linhas.get(k) || { c: h.client, a: h.activity, d: Array(7).fill(0) }; l.d[Math.round((h.date - dias[0]) / 86400000)] += h.seconds; linhas.set(k, l); }
    const nomes = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
    const hh = (s) => s ? (s / 3600).toFixed(1).replace('.', ',') : '';
    const grelha = `<div class="table-wrap" role="region" aria-label="Folha de horas" tabindex="0"><table class="dt"><thead><tr><th scope="col" class="sticky-col">Cliente e atividade</th>${dias.map((d, i) => `<th scope="col" class="num">${nomes[i]} ${String(d.getDate()).padStart(2, '0')}</th>`).join('')}<th scope="col" class="num">Total</th></tr></thead><tbody>${
      [...linhas.values()].map((l) => `<tr><th scope="row" class="sticky-col" style="font-weight:400">${l.c ? esc(C(l.c)?.name || '') : 'Interno'} <span class="sub">${esc(l.a)}</span></th>${l.d.map((s) => `<td class="num">${hh(s)}</td>`).join('')}<td class="num"><strong>${hh(l.d.reduce((a, b) => a + b, 0))}</strong></td></tr>`).join('') || `<tr><td colspan="9" class="muted">Sem horas registadas nesta semana.</td></tr>`}</tbody>${
      linhas.size ? `<tfoot><tr><th scope="row" class="sticky-col">Total do dia</th>${dias.map((_, i) => `<td class="num">${hh([...linhas.values()].reduce((a, l) => a + l.d[i], 0))}</td>`).join('')}<td class="num"><strong>${hh(minhas.reduce((a, h) => a + h.seconds, 0))}</strong></td></tr></tfoot>` : ''}</table></div>`;
    const nav = `${link(url('s19-registo-horas', { w: off - 1 }), 'Semana anterior', '', 'i-left')}${off ? link(url('s19-registo-horas', { w: 0 }), 'Esta semana') : ''}${link(url('s19-registo-horas', { w: off + 1 }), 'Semana seguinte')}`;
    const visiveis = R.hours.slice(0, 40);
    const podeVerEquipa = R.hours.some((h) => h.user !== me);
    const formulario = `<form data-form="horas-nova" class="grid g-2" novalidate>
      <div class="field"><label for="h-dia">Data</label><input class="input" id="h-dia" name="date" type="date" value="${diaIso(R.TODAY)}" max="${diaIso(R.TODAY)}" required></div>
      <div class="field"><label for="h-cli">Cliente</label><select class="select" id="h-cli" name="client"><option value="">Interno (sem cliente)</option>${carteiraVisivel().map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></div>
      <div class="field"><label for="h-act">Atividade</label><select class="select" id="h-act" name="activity">${ATIVIDADES.map((a) => `<option>${a}</option>`).join('')}</select></div>
      <div class="field"><label for="h-dur">Duração</label><input class="input" id="h-dur" name="dur" placeholder="1:30 ou 1,5" required aria-describedby="h-ajuda"><span class="sub" id="h-ajuda">Horas e minutos (1:30) ou horas decimais (1,5).</span></div>
      <div class="field"><label for="h-nota">Nota (opcional)</label><input class="input" id="h-nota" name="note" maxlength="300"></div>
      <label class="check" style="align-self:end"><input type="checkbox" name="billable" checked> Faturável (só com cliente)</label>
      <p role="alert" data-horas-erro class="err" style="grid-column:1/-1;display:none"></p>
      <div><button class="btn btn-primary" type="submit">Registar horas</button></div></form>`;
    return page('Registo de horas', `Semana de ${fmtDs(dias[0])} a ${fmtD(fim)}, ${esc(U(me).name)}. Total da semana: ${fmtHM(minhas.reduce((a, h) => a + h.seconds, 0))}.`, nav,
      '<p class="horas-limite">O tempo das obrigações fica registado por cliente e atividade. A obrigação e o período não são identificados no registo de horas.</p>' + panel('Nova entrada', formulario) + `<div class="mt-4">${grelha}</div>` +
      `<div class="mt-4">${panel(podeVerEquipa ? 'Registos recentes (âmbito do seu perfil)' : 'Os meus registos recentes', table([{ h: 'Data', f: (h) => fmtD(h.date) }, { h: 'Pessoa', f: (h) => avatar(h.user, true) }, { h: 'Cliente', f: (h) => h.client ? clientLink(C(h.client)) : 'Interno' }, { h: 'Atividade', f: (h) => esc(h.activity) }, { h: 'Horas', f: (h) => String(h.h).replace('.', ','), cls: 'num' }, { h: 'Faturável', f: (h) => (h.billable ? 'Sim' : 'Não') },
        { h: '', f: (h) => (h.user === me || GESTAO.includes(app.role)) ? `<button type="button" class="btn btn-ghost btn-sm" data-action="horas-apagar" data-id="${esc(h.id)}">Apagar</button>` : '' }], visiveis, { label: 'Registos de horas' }), '', true)}</div>`);
  }
  function rentabilidadeReal() {
    const hj = R.TODAY, a = new Date(hj.getFullYear(), hj.getMonth(), 1), b = new Date(hj.getFullYear(), hj.getMonth() + 1, 0);
    const por = new Map();
    for (const h of R.hours) if (h.client && h.date >= a && h.date <= b) por.set(h.client, (por.get(h.client) || 0) + h.seconds);
    const linhas = carteiraVisivel().map((c) => ({ c, s: por.get(c.id) || 0 })).sort((x, y) => y.s - x.s);
    return page('Rentabilidade', `Avença contra o tempo registado em ${MONTHS[hj.getMonth()].toLowerCase()} de ${hj.getFullYear()}. O custo por hora ainda não está definido, por isso a margem não é calculada.`, '',
      table([{ h: 'Cliente', f: (r) => clientLink(r.c) }, { h: 'Avença', f: (r) => r.c.fee ? eur(r.c.fee) : 'Por definir', cls: 'num' }, { h: 'Horas', f: (r) => fmtHM(r.s), cls: 'num' }, { h: 'Avença por hora', f: (r) => r.c.fee && r.s ? eur(r.c.fee / (r.s / 3600)) : '', cls: 'num' }], linhas, { label: 'Rentabilidade por cliente' }));
  }
  // Valor visível 30 s: texto via textContent, cópia por botão e limpeza também ao mudar de página.
  let limparSegredo = null;
  function mostrarSegredo(alvo, v, aoFechar) {
    if (limparSegredo) limparSegredo();
    alvo.textContent = '';
    const dl = document.createElement('dl'); dl.className = 'dl mt-4';
    for (const [t, x] of [['Utilizador', v.u], ['Senha do cliente', v.p], ['Senha da contabilidade', v.k], ...(v.extras || []).map(x => [x.nome, x.senha]), ['Código', v.c]]) {
      if (!x) continue;
      const dt = document.createElement('dt'); dt.textContent = t;
      const dd = document.createElement('dd'); const cod = document.createElement('code'); cod.textContent = x;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-sm'; b.textContent = 'Copiar'; b.setAttribute('aria-label', 'Copiar ' + t.toLowerCase());
      b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(x); b.textContent = 'Copiado'; } catch { b.textContent = 'Não foi possível copiar'; } });
      dd.append(cod, ' ', b); dl.append(dt, dd);
    }
    const info = document.createElement('p'); info.className = 'sub'; let resto = 30;
    const texto = () => { info.textContent = 'Este valor desaparece em ' + resto + ' s.'; };
    texto(); alvo.append(dl, info);
    const fim = () => { clearInterval(rel); window.removeEventListener('hashchange', fim); alvo.textContent = ''; limparSegredo = null; if (aoFechar) aoFechar(); };
    const rel = setInterval(() => { resto--; if (resto <= 0) fim(); else texto(); }, 1000);
    window.addEventListener('hashchange', fim); limparSegredo = fim;
  }
  const NOMES_ACAO = { 'impedimento.aberto': 'Registou impedimento', 'impedimento.resolvido': 'Resolveu impedimento', 'obrigacao.mantida': 'Manteve obrigação', 'obrigacoes.geradas': 'Gerou obrigações', 'cliente.criado': 'Criou cliente', 'cliente.alterado': 'Alterou cliente', 'clientes.importados': 'Importou clientes', 'obrigacoes.alteradas': 'Alterou obrigações', 'obrigacoes.regra_validada': 'Validou regra', 'obrigacoes.regime_confirmado': 'Confirmou regime de IVA', 'tarefa.criada': 'Criou tarefa', 'tarefa.concluida': 'Concluiu tarefa', 'tarefa.reaberta': 'Reabriu tarefa', 'horas.registadas': 'Registou horas', 'horas.apagadas': 'Apagou horas', 'acesso.criado': 'Criou acesso', 'acesso.alterado': 'Alterou acesso', 'acesso.pedido': 'Pediu acesso', 'acesso.segredo_guardado': 'Guardou credenciais', 'acesso.revelado': 'Carregou senha do cofre', 'cofre.consultado': 'Abriu o cofre', 'acesso.revelacao_bloqueada': 'Revelação bloqueada (limite/hora)', 'login.ok': 'Entrou', 'logout': 'Terminou sessão', 'login.falhou': 'Falhou a entrada', 'login.bloqueado': 'Conta bloqueada', 'utilizador.criado': 'Criou utilizador', 'palavra.alterada': 'Alterou a palavra-passe', 'cofre.anomalia': 'Alerta: revelações em excesso', 'reautenticacao.ok': 'Confirmou a palavra-passe', 'reautenticacao.falhou': 'Falhou a confirmação da palavra-passe', 'login.limite_ip': 'Entradas bloqueadas por IP', 'utilizador.desativado': 'Desativou utilizador', 'utilizador.reativado': 'Reativou utilizador', 'utilizador.desbloqueado': 'Desbloqueou conta', 'utilizador.palavra_reposta': 'Repôs palavra-passe', 'utilizador.sessoes_terminadas': 'Terminou sessões', 'utilizador.cargo_alterado': 'Mudou cargo', 'utilizador.exigencia_cofre': 'Alterou a exigência de palavra-passe',
    'cargo.criado': 'Criou cargo', 'cargo.eliminado': 'Eliminou cargo', 'cargo.permissoes_alteradas': 'Alterou permissões do cargo', 'tarefa.editada': 'Editou tarefa', 'tarefa.estado': 'Mudou estado de tarefa',
    'horas.corrigidas': 'Corrigiu horas', 'cronometro.iniciado': 'Iniciou cronómetro', 'cronometro.descartado': 'Descartou cronómetro', 'documento.carregado': 'Carregou documento', 'documento.descarregado': 'Descarregou documento', 'documento.previsualizado': 'Pré-visualizou documento',
    'pedido.criado': 'Criou pedido de documentos', 'pedido.estado': 'Mudou estado do pedido', 'pedido.documento_ligado': 'Ligou documento ao pedido', 'pedido.concluido_sem_anexo': 'Concluiu pedido sem anexo',
    'contacto.criado': 'Registou contacto', 'contacto.estado': 'Mudou estado do contacto', 'cofre.pesquisado': 'Pesquisou credenciais', 'acessos.segredos_importados': 'Importou credenciais', 'palavra.falhou': 'Falhou a alteração da palavra-passe', 'portal.logout': 'Terminou sessão no portal',
    'portal.login.ok': 'Entrou no portal', 'portal.login.falhou': 'Falhou a entrada no portal', 'portal.login.bloqueado': 'Conta do portal bloqueada', 'portal.documento.entregue': 'Entregou documento pelo portal',
    'portal.conta.criada': 'Criou conta do portal', 'portal.conta.desativada': 'Desativou conta do portal', 'portal.conta.palavra_reposta': 'Repôs palavra-passe do portal', 'portal.palavra.alterada': 'Alterou a palavra-passe do portal', 'portal.palavra.falhou': 'Falhou a alteração da palavra-passe do portal' };
  const PERFIS_AUD = { SG: 'Administrador', AD: 'Administrador', AF: 'Administrativo', CC: 'Contabilista', TC: 'Técnico', AU: 'Auditor' };
  const ROTULOS_AUD = { desde: 'Desde', retoma: 'Retoma', ultimo_mes: 'Último mês', periodo: 'Período', criadas: 'Obrigações criadas', nao_aplicaveis: 'Passaram a Não aplicável', transferidos: 'Trabalhos transferidos', destino: 'Recebeu o trabalho', clientes: 'Clientes', obrigacoes: 'Obrigações', tarefas: 'Tarefas', impedimentos: 'Impedimentos', de: 'De', para: 'Para', tipo: 'Tipo', plataforma: 'Plataforma', motivo: 'Motivo', dia: 'Dia', total: 'Total', cargo: 'Cargo', cargoNome: 'Cargo', email: 'Email', conta: 'Conta', estado: 'Estado', nome: 'Nome', titulo: 'Título', perfil: 'Perfil', antes: 'Antes', depois: 'Depois', nota: 'Nota', versao: 'Versão', origem: 'Origem', permissoes: 'Permissões', ambito: 'Clientes visíveis', campos: 'Campos', canal: 'Canal', justificacao: 'Justificação', sessoesTerminadas: 'Sessões terminadas', exigir: 'Exigir palavra-passe', limite: 'Limite', revelacoes10min: 'Senhas em 10 min', ip: 'Origem (código)', autor_tecnico: 'Pedido por' };
  const cargoLegivel = (n) => /\(antigo\)\s*$/i.test(n || '') ? String(n).replace(/\s*\(antigo\)\s*$/i, '') + ' · perfil anterior' : n;
  const quemAud = (e) => e.origem === 'portal' || /^(portal:)?pu_/.test(e.utilizador) ? (/^(portal:)?pu_/.test(e.utilizador) ? 'Cliente' : esc(e.utilizador)) + ' <span class="muted">(portal)</span>' : esc(e.utilizador) + ((e.cargoNome || e.perfil) ? ` <span class="muted">(${esc(cargoLegivel(e.cargoNome) || PERFIS_AUD[e.perfil] || e.perfil)})</span>` : '');
  // Identificadores internos viram nomes ou saem do texto; o detalhe completo fica na dica da célula.
  const detalheAud = (x) => Object.entries(x || {}).map(([k, v]) => {
    if (v == null || v === '' || k === 'cliente' || (k === 'cargo' && x.cargoNome)) return '';
    if (k === 'segundos') return 'Duração: ' + fmtHM(v);
    if (typeof v === 'string' && /^u_/.test(v)) return (k === 'de' ? 'Colaborador' : ROTULOS_AUD[k] || k) + ': ' + (R.users.find((u) => u.id === v)?.name || 'utilizador removido');
    if (typeof v === 'string' && (/^[a-z]{1,2}_[0-9a-f]{8,}$/.test(v) || /^[A-Z]-[0-9a-f-]{30,}$/i.test(v))) return '';
    if (Array.isArray(v)) return (ROTULOS_AUD[k] || k) + ': ' + v.join(', ');
    if (typeof v === 'object') { const t = detalheAud(v); return t ? (ROTULOS_AUD[k] || k) + ': ' + t : ''; }
    if (/^\d{4}-\d\d-\d\d$/.test(v)) v = v.split('-').reverse().join('/');
    return (ROTULOS_AUD[k] || k) + ': ' + (v === true ? 'sim' : v === false ? 'não' : v);
  }).filter(Boolean).join(' · ');
  async function carregarAuditoria() {
    const alvo = document.querySelector('[data-auditoria-lista]'); if (!alvo) return;
    const f = document.querySelector('[data-auditoria-filtro]'); const v = Object.fromEntries(new FormData(f));
    try {
      const { eventos } = await pedir('auditoria?' + new URLSearchParams(v));
      const det = (e) => Object.entries(e.detalhe || {}).map(([k, x]) => k + ': ' + (Array.isArray(x) ? x.join(', ') : typeof x === 'object' ? JSON.stringify(x) : x)).join(' · ');
      alvo.innerHTML = table([
        { h: 'Data e hora', f: (e) => new Date(e.em).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }) },
        { h: 'Utilizador', f: quemAud },
        { h: 'Ação', f: (e) => e.acao === 'cofre.anomalia' ? tone(NOMES_ACAO[e.acao], 'danger', 'i-alert') : esc(NOMES_ACAO[e.acao] || e.acao) }, { h: 'Cliente', f: (e) => `<span class="cli-nome" title="${esc(e.cliente)}">${esc(e.cliente)}</span>` },
        { h: 'Detalhe', cls: 'col-larga', f: (e) => `<span class="muted" title="${esc(det(e))}">${esc(detalheAud(e.detalhe))}</span>` },
      ], eventos, { sticky: true, label: 'Registo de ações (últimos 500)', ...(v.acao || v.de || v.ate || v.cliente ? { emptyActions: link('#/s25-auditoria', 'Limpar filtros') } : { emptyIcon: 'i-audit', emptyTitle: 'Ainda não há ações registadas', empty: 'As ações da equipa ficam aqui por ordem de data.' }) });
    } catch (x) { alvo.innerHTML = x.status === 403 ? stateBox('denied', { title: 'Sem permissão para ver o registo', text: 'Só o administrador consulta o registo de ações.', actions: '' }) : stateBox('error', { title: 'Registo indisponível', text: 'O servidor não respondeu. Tente novamente.', actions: '<button type="button" class="btn btn-primary" data-auditoria-repetir>Tentar novamente</button>' }); }
  }
  const QUANDO = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'agora' : m < 60 ? 'há ' + m + ' min' : m < 1440 ? 'há ' + Math.round(m / 60) + ' h' : new Date(t).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' }); };
  // RD-UX-08: início/fim de sessão e restantes eventos de autenticação não entram nos feeds operacionais.
  // Só a apresentação muda: o registo de auditoria e a vista técnica continuam com todos os eventos.
  const EVENTO_AUTENTICACAO = /^(?:(?:portal|utilizador|conta)\.)*(login|logout|sessao|sessoes|reautenticacao|palavra)(\.|_|$)/;
  const eventoOperacional = (e) => !EVENTO_AUTENTICACAO.test(String(e?.acao || ''));
  const MOV_ICONES = [[/^(tarefa)/, 'i-tasks'], [/^(obrigac|impediment)/, 'i-check-sq'], [/^(documento|pedido)/, 'i-inbox'], [/^(cliente|clientes)/, 'i-users'], [/^horas/, 'i-clock'], [/^(acesso|cofre)/, 'i-key']];
  const iconeMov = (acao) => (MOV_ICONES.find(([re]) => re.test(String(acao || ''))) || [0, 'i-file'])[1];
  // Componente de atividade: ícone do tipo de evento, colaborador, ação, entidade afetada, função e hora.
  function movimentoHtml(e) {
    const portal = e.origem === 'portal' || /^(portal:)?pu_/.test(e.utilizador);
    const nome = portal ? (/^(portal:)?pu_/.test(e.utilizador) ? 'Cliente' : e.utilizador) : e.utilizador;
    const funcao = portal ? 'Portal do cliente' : (cargoLegivel(e.cargoNome) || PERFIS_AUD[e.perfil] || e.perfil || '');
    const acaoTxt = NOMES_ACAO[e.acao] || String(e.acao).replace(/[._]/g, ' ');
    const alerta = /anomalia|falha|erro|bloque/.test(e.acao);
    const quando = new Date(e.em);
    return `<li class="rd-mov${alerta ? ' rd-mov-alerta' : ''}" data-acao="${esc(e.acao)}"><span class="rd-mov-icon" aria-hidden="true">${ic(alerta ? 'i-alert' : iconeMov(e.acao))}</span><div class="rd-mov-body aud-t"><p class="rd-mov-texto"><strong>${esc(nome)}</strong> ${esc(acaoTxt.charAt(0).toLocaleLowerCase('pt-PT') + acaoTxt.slice(1))}${e.cliente ? ' · <strong>' + esc(e.cliente) + '</strong>' : ''}</p>${funcao ? `<small class="rd-mov-funcao muted">${esc(funcao)}</small>` : ''}</div><time datetime="${quando.toISOString()}">${QUANDO(e.em)}</time></li>`;
  }
  const movimentosHtml = (lista) => `<ul class="aud-lista rd-movimentos">${lista.map(movimentoHtml).join('')}</ul>`;
  function audFeedCard() { return app.real && podeP('auditoria.consultar') ? `<section class="card aud-feed" aria-labelledby="h-aud"><div class="card-head"><span class="ico">${ic('i-audit')}</span><div><h2 id="h-aud">Atividade do gabinete</h2></div><span class="led-vivo" title="Atualiza sozinho a cada 30 segundos"><i aria-hidden="true"></i>Ao vivo</span><a class="more" href="#/s25-auditoria">Ver tudo →</a></div><div data-aud-feed>${stateBox('loading')}</div></section>` : ''; }
  async function carregarFeedAud() {
    const alvo = document.querySelector('[data-aud-feed]'); if (!alvo) return;
    try {
      const { eventos } = await pedir('auditoria');
      const lista = eventos.filter(eventoOperacional).slice(0, 8);
      alvo.innerHTML = lista.length ? movimentosHtml(lista) : '<p class="muted">Ainda não há atividade de trabalho registada.</p>';
    } catch { alvo.innerHTML = '<p class="muted">Registo indisponível neste momento.</p>'; }
    if (alvo.isConnected) acertarListas();
  }
  setInterval(() => { if (!document.hidden) carregarFeedAud(); }, 30000);
  document.addEventListener('submit', (e) => { if (!e.target.matches('[data-auditoria-filtro]')) return; e.preventDefault(); location.hash = url('s25-auditoria', Object.fromEntries(new FormData(e.target))); });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-auditoria-repetir]')) carregarAuditoria(); });
  window.addEventListener('hashchange', () => { setTimeout(carregarAuditoria, 0); setTimeout(carregarFeedAud, 0); setTimeout(carregarAcompanhamento, 0); });
  async function carregarRegistoCofre() {
    const alvo = document.querySelector('[data-cofre-registo]'); if (!alvo) return;
    try {
      const { eventos } = await pedir('cofre/registo');
      const nomes = { 'acesso.revelado': 'Carregou senha', 'cofre.consultado': 'Abriu o cofre', 'acesso.pedido': 'Pediu acesso', 'acesso.segredo_guardado': 'Guardou credenciais', 'acesso.revelacao_bloqueada': 'Revelação bloqueada', 'acessos.segredos_importados': 'Importação de credenciais', 'cofre.anomalia': 'Alerta: revelações em excesso' };
      alvo.innerHTML = `<details class="card cv-registo"><summary><b>Registo do cofre</b><span class="muted">Últimos 200 eventos, só o administrador vê</span>${ic('i-down', 'cv-seta')}</summary>${table([
        { h: 'Data e hora', f: (e) => new Date(e.em).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }) },
        { h: 'Utilizador', f: (e) => esc(e.utilizador || '') }, { h: 'Ação', f: (e) => e.acao === 'cofre.anomalia' ? tone(nomes[e.acao], 'danger', 'i-alert') : esc(nomes[e.acao] || e.acao) },
        { h: 'Cliente', f: (e) => `<span class="cli-nome" title="${esc(e.cliente)}">${esc(e.cliente)}</span>` }, { h: 'Plataforma', f: (e) => esc(e.plataforma) }, { h: 'Detalhe', f: (e) => esc([e.motivo === 'copiar' ? 'Copiou' : e.motivo === 'ver' ? 'Viu' : e.motivo === 'limite_hora' ? 'Limite por hora' : e.motivo === 'revogado' ? 'Acesso revogado' : '', e.total != null ? e.total + ' utilizadores' : '', e.revelacoes10min != null ? e.revelacoes10min + ' senhas em 10 min' : '', e.justificacao].filter(Boolean).join(' · ')) },
      ], eventos, { label: 'Registo do cofre', empty: 'Sem eventos.' })}</details>`;
    } catch { alvo.innerHTML = '<p class="muted">Registo do cofre indisponível.</p>'; }
  }
  window.addEventListener('hashchange', () => setTimeout(carregarRegistoCofre, 0));
  const paraAcesso = (a) => ({ ...a, valid: a.valid ? dia(a.valid) : null });
  const podeGerirAcessos = () => app.real && !!app.cap?.guardarCofre;
  const ESTADOS_ACESSO = ['ativo', 'a migrar para delegação', 'revogado'];
  function abrirAcesso(id) {
    const a = R.accesses.find((x) => x.id === id);
    const clientes = carteiraVisivel();
    const rota = parse();
    const clienteAtual = a?.client || (rota.slug === 's06-ficha-cliente' ? rota.q.id : '');
    if (!podeGerirAcessos() || (id && !a)) return;
    const opt = (v, t, sel) => `<option value="${esc(v)}"${sel ? ' selected' : ''}>${esc(t)}</option>`;
    openLayer('drawer', a ? 'Editar acesso' : 'Registar acesso', `<form id="acesso-form" data-acesso-form="${esc(a ? a.id : 'X-' + crypto.randomUUID())}" data-versao="${a ? a.versao : ''}">
      <div class="field"><label for="ac-cli">Cliente</label><select class="select" id="ac-cli" name="client" ${a ? 'disabled' : ''} required>${a ? '' : opt('', 'Selecione o cliente', !clienteAtual)}${clientes.map((c) => opt(c.id, c.name, clienteAtual === c.id)).join('')}</select></div>
      <div class="field"><label for="ac-pl">Plataforma</label><input class="input" id="ac-pl" name="platform" maxlength="80" value="${esc(a ? a.platform : '')}" required></div>
      <div class="field"><label for="ac-ti">Titular no gabinete</label><select class="select" id="ac-ti" name="holder">${R.users.map((u) => opt(u.id, u.name, a ? a.holder === u.id : u.id === ME())).join('')}</select></div>
      <div class="field"><label for="ac-va">Válido até (opcional)</label><input class="input" id="ac-va" name="valid" type="date" value="${a && a.valid ? diaIso(a.valid) : ''}"></div>
      <div class="field"><label for="ac-es">Estado</label><select class="select" id="ac-es" name="state">${ESTADOS_ACESSO.map((e) => opt(e, e, a && a.state === e)).join('')}</select></div>
      <div class="field"><label for="ac-ln">Link de entrada (https)</label><input class="input" id="ac-ln" name="url" type="url" inputmode="url" maxlength="300" placeholder="https://" value="${esc(a ? a.url : '')}" aria-describedby="ac-lnh"><span class="sub" id="ac-lnh">Em branco usa o endereço oficial da plataforma, quando conhecido.</span></div>
      <div class="field"><label for="ac-rf">Referência no gestor externo (opcional)</label><input class="input" id="ac-rf" name="ref" maxlength="120" value="${esc(a ? a.ref : '')}" aria-describedby="ac-aj"><span class="sub" id="ac-aj">Indique onde está o segredo. Nunca escreva aqui a senha.</span></div>
      <fieldset class="field" style="border:1px solid var(--line,#ddd);padding:10px"><legend>Credenciais (cifradas)</legend>
        <div class="field"><label for="ac-ut">Utilizador</label><input class="input" id="ac-ut" name="utilizador" maxlength="200" autocomplete="off">${a && a.segredo ? `<label class="check" style="margin-top:6px"><input type="checkbox" name="apagar" value="utilizador"> Apagar o utilizador guardado</label>` : ''}</div>
        <div class="field"><label for="ac-se">Senha do cliente</label><input class="input" id="ac-se" name="senha" type="password" maxlength="200" autocomplete="new-password">${a && a.segredo ? `<label class="check" style="margin-top:6px"><input type="checkbox" name="apagar" value="senha"> Apagar a senha do cliente</label>` : ''}</div>
        <div class="field"><label for="ac-cont">Senha da contabilidade</label><input class="input" id="ac-cont" name="contabilidade" type="password" maxlength="200" autocomplete="new-password">${a && a.segredo ? `<label class="check"><input type="checkbox" name="apagar" value="contabilidade"> Apagar a senha da contabilidade</label>` : ''}</div>
        <div data-senhas></div>
        <button type="button" class="btn btn-primary btn-sm" data-mais-senha>+ Adicionar senha</button>
        <div class="field"><label for="ac-co">Código (se aplicável)</label><input class="input" id="ac-co" name="codigo" maxlength="200" autocomplete="off">${a && a.segredo ? `<label class="check" style="margin-top:6px"><input type="checkbox" name="apagar" value="codigo"> Apagar o código guardado</label>` : ''}</div>
        <span class="sub">${a && a.segredo ? 'Já existem credenciais guardadas. Só muda o que escrever; cada campo em branco mantém o valor guardado.' : 'Preencha só o que existir.'}</span></fieldset>
      <p role="alert" data-acesso-erro></p></form>`, `${btn('Cancelar', { action: 'close-layer' })}<button type="submit" class="btn btn-primary" form="acesso-form">Guardar</button>`);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-mais-senha]');
    if (!b) return;
    const linha = document.createElement('fieldset');
    linha.className = 'field';
    linha.dataset.extra = '';
    linha.innerHTML = `<legend>Senha adicional</legend>
      <label>Nome<input class="input" placeholder="Ex. Certificado" maxlength="60" required data-nome-extra></label>
      <label>Senha<input class="input" type="password" maxlength="200" autocomplete="new-password" required data-valor-extra></label>
      <button type="button" class="btn btn-sm">Remover campo</button>`;
    $('button', linha).onclick = () => linha.remove();
    $('[data-senhas]', b.form).append(linha);
    $('input', linha).focus();
  });
  // Marcar "Apagar" bloqueia o campo, para não haver valor novo e remoção ao mesmo tempo.
  document.addEventListener('change', (e) => {
    if (!e.target.matches('[data-acesso-form] [name="apagar"]')) return;
    const campo = e.target.form.elements[e.target.value]; campo.disabled = e.target.checked; if (e.target.checked) campo.value = '';
  });
  document.addEventListener('submit', async (e) => {
    const form = e.target;
    if (form.matches('[data-acesso-form]')) {
      e.preventDefault();
      const botao = $('[form="acesso-form"]'); if (!botao || botao.disabled) return;
      const d = Object.fromEntries(new FormData(form)); const caixa = $('[data-acesso-erro]', form);
      const anterior = R.accesses.find((x) => x.id === form.dataset.acessoForm);
      botao.disabled = true;
      try {
        const { acesso } = await pedir('acessos', { id: form.dataset.acessoForm, client: anterior ? anterior.client : d.client, platform: d.platform, type: anterior?.type ?? 'segredo_externo', holder: d.holder, valid: d.valid || null, state: d.state, ref: d.ref, url: d.url || '', versao: form.dataset.versao ? Number(form.dataset.versao) : undefined });
        form.dataset.versao = acesso.versao; // se o cofre recusar, repetir não dá conflito com a própria gravação
        const apagar = new FormData(form).getAll('apagar');
        const adicionar = [...form.querySelectorAll('[data-extra]')].map(el => ({
          nome: $('[data-nome-extra]', el).value, senha: $('[data-valor-extra]', el).value
        }));
        if (adicionar.length || d.utilizador || d.senha || d.contabilidade || d.codigo || apagar.length) acesso.segredo = (await pedir('cofre/guardar', { id: acesso.id, utilizador: d.utilizador, senha: d.senha, contabilidade: d.contabilidade, codigo: d.codigo, adicionar, apagar })).segredo;
        invalidarCofre(acesso.id);
        const i = R.accesses.findIndex((x) => x.id === acesso.id); const novo = paraAcesso(acesso);
        if (i >= 0) R.accesses[i] = novo; else R.accesses.push(novo);
        closeLayer(); mostrarAcessoSalvo(novo); toast('Acesso guardado.');
      } catch (x) { caixa.textContent = x.status ? x.message : 'Servidor indisponível.'; botao.disabled = false; }
    }
    if (form.matches('[data-cofre-revelar]')) {
      e.preventDefault();
      const caixa = $('[data-acesso-erro]', form), saida = $('[data-revelado]', form), botao = $('button[type="submit"]', form);
      botao.disabled = true; caixa.textContent = '';
      try {
        const v = await pedirC1('cofre/revelar', { id: form.dataset.cofreRevelar, motivo: 'ver' });
        mostrarSegredo(saida, v, () => { botao.disabled = false; });
      } catch (x) { caixa.textContent = x.status ? x.message : 'Servidor indisponível.'; botao.disabled = false; }
    }
    if (form.matches('[data-acesso-pedido]')) {
      e.preventDefault();
      const caixa = $('[data-acesso-erro]', form); const botao = $('button[type="submit"]', form);
      botao.disabled = true;
      try {
        await pedir('acessos/pedido', { id: form.dataset.acessoPedido, justificacao: form.elements.justificacao.value });
        form.outerHTML = `<div class="alert a-success">${ic('i-check')}<p>Pedido registado na auditoria. A senha abre-se no gestor externo, que ainda não está ligado ao ERP.</p></div>`;
      } catch (x) { caixa.textContent = x.status ? x.message : 'Servidor indisponível.'; botao.disabled = false; }
    }
  });
  /* >>> RD-FLUXOS-01, fase 1 >>> */
  const IMP_TIPOS = { documentos: 'Documentos', cliente: 'Cliente', acesso: 'Acesso', outro: 'Outro' };
  const attrsCel = (y, m, c, o) => `data-y="${y}" data-m="${m}" data-c="${esc(c)}" data-o="${esc(o)}"`;
  const celulaDe = (d) => periodo(Number(d.y), Number(d.m)).find((r) => r.client.id === d.c)?.cells[d.o];
  const podeImpedir = (cell) => app.real && podeP('obrigacoes.editar') && ['pe', 'ex', 'rv', 'ps'].includes(cell.st);
  const podeDecidir = () => podeP('obrigacoes.editar') && podeP('obrigacoes.concluir');
  function painelImpedimentos(y, m, c, o, cell) {
    if (!cell.due || !podeImpedir(cell) && !(cell.imp || []).length) return '';
    const novo = podeImpedir(cell) ? btn('Registar impedimento', { cls: 'btn-sm', icon: 'i-plus', attrs: `data-imp="novo" ${attrsCel(y, m, c, o)}` }) : '';
    return panel('Impedimentos', (cell.imp || []).length ? `<ul class="checklist">${cell.imp.map((i) => `<li>${tone(IMP_TIPOS[i.tipo], 'warning', i.tipo === 'documentos' ? 'st-ad' : 'i-lock')}<span style="flex:1;min-width:0;overflow-wrap:anywhere">${esc(i.motivo)}<span class="sub" style="display:block">Resolve ${esc(U(i.resolve).name)}, desde ${fmtD(new Date(i.desde))}</span></span>${app.real && (podeP('obrigacoes.editar') || i.resolve === ME()) ? btn('Resolver', { cls: 'btn-sm', attrs: `data-imp="resolver" data-id="${esc(i.id)}" data-y="${y}" data-m="${m}"` }) : ''}</li>`).join('')}</ul>`
      : '<p class="muted">Nada impede esta obrigação de avançar.</p>', ((cell.imp || []).length ? `<span class="muted">${cell.imp.length === 1 ? '1 aberto' : cell.imp.length + ' abertos'}</span> ` : '') + novo);
  }
  function painelDecidir(y, m, c, o, cell) {
    if (!app.real || !cell.decidir) return '';
    return `<div class="alert a-warn">${ic('i-alert')}<div><p><strong>Decidir se se mantém.</strong> ${esc(cell.decidir)}</p>${podeDecidir() ? `<span class="actions">${btn('Manter', { cls: 'btn-sm', attrs: `data-imp="manter" ${attrsCel(y, m, c, o)}` })}${btn('Não aplicável', { cls: 'btn-sm', attrs: `data-imp="na" ${attrsCel(y, m, c, o)}` })}</span>` : '<p>Cabe ao contabilista responsável.</p>'}</div></div>`;
  }
  // Janela curta com um formulário: mostra o erro do servidor sem perder o que foi escrito.
  function janelaForm(titulo, corpo, rotulo, gravarForm) {
    openLayer('modal', titulo, `<form id="rd-janela">${corpo}<p role="alert" class="err" data-erro></p></form>`, `${btn('Cancelar', { action: 'close-layer' })}<button type="submit" class="btn btn-primary" form="rd-janela">${esc(rotulo)}</button>`, (d) => {
      $('form', d).addEventListener('submit', async (e) => {
        e.preventDefault(); e.stopPropagation(); const b = $('[form="rd-janela"]', d); b.disabled = true; $('[data-erro]', d).textContent = '';
        try { await gravarForm(Object.fromEntries(new FormData(e.target))); closeLayer(true); } catch (x) { $('[data-erro]', d).textContent = x.status ? x.message : 'Servidor indisponível.'; b.disabled = false; }
      });
    });
  }
  async function relerMes(y, m) { await carregarPeriodo(Number(y), Number(m)); render(); }
  function abrirImpedimento(pedidos, tipo = '', motivo = '') {
    const clientes = [...new Set(pedidos.map((p) => p.c))].map(C), p0 = pedidos[0];
    const gente = R.users.filter((u) => u.ambito === 'todos' || clientes.every((c) => c.cc === u.id || c.tc === u.id)).map((u) => [u.id, u.name]);
    const dono = pedidos.length === 1 ? celulaDe(p0)?.owner : '';
    janelaForm('Registar impedimento', `<p>${pedidos.length === 1 ? esc(aObrRotulo(p0)) + ', ' + esc(clientes[0].name) : plural(pedidos.length, 'obrigação selecionada', 'obrigações selecionadas')}. A etapa não muda, mas só avança depois de resolvido.</p>
      <div class="field"><label for="im-tipo">Tipo</label><select class="select" id="im-tipo" name="tipo" required><option value="">Escolher tipo</option>${opcoes(Object.entries(IMP_TIPOS), tipo)}</select></div>
      <div class="field"><label for="im-motivo">O que está em falta</label><textarea class="input" id="im-motivo" name="motivo" maxlength="500" rows="2" required>${esc(motivo)}</textarea></div>
      <div class="field"><label for="im-res">Quem resolve</label><select class="select" id="im-res" name="resolve"><option value="">O responsável da obrigação</option>${opcoes(gente, gente.some(([id]) => id === dono) ? dono : '')}</select></div>`, 'Registar', async (v) => {
      await pedir('obrigacoes/impedimento', { acao: 'abrir', pedidos, tipo: v.tipo, motivo: v.motivo, resolve: v.resolve || undefined });
      app.map.sel.clear(); await relerMes(p0.y, p0.m); toast(pedidos.length === 1 ? 'Impedimento registado.' : pedidos.length + ' impedimentos registados.');
    });
  }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-imp]'); if (!b) return;
    const d = { ...b.dataset }; closePop();
    if (d.imp === 'resolver') {
      janelaForm('Resolver impedimento', '<div class="field"><label for="im-nota">O que foi feito</label><textarea class="input" id="im-nota" name="nota" maxlength="500" rows="2" required></textarea></div>', 'Resolver', async (v) => {
        await pedir('obrigacoes/impedimento', { acao: 'fechar', id: d.id, nota: v.nota }); await relerMes(d.y, d.m); toast('Impedimento resolvido.');
      });
      return;
    }
    const cell = celulaDe(d); if (!cell) return;
    const alvo = { y: Number(d.y), m: Number(d.m), c: d.c, o: d.o, ver: cell.ver };
    if (d.imp === 'novo') abrirImpedimento([alvo]);
    if (d.imp === 'na') janelaForm('Marcar Não aplicável', '<div class="field"><label for="im-na">Motivo</label><textarea class="input" id="im-na" name="motivo" maxlength="500" rows="2" required>' + esc(cell.decidir) + '</textarea></div>', 'Marcar Não aplicável', async (v) => {
      await pedir('obrigacoes/alterar', { pedidos: [{ ...alvo, st: 'na', motivo: v.motivo }] }); await relerMes(d.y, d.m); toast('Obrigação marcada como Não aplicável.');
    });
    if (d.imp === 'manter') { b.disabled = true; try { await pedir('obrigacoes/manter', alvo); await relerMes(d.y, d.m); toast('A obrigação mantém-se.'); } catch (x) { b.disabled = false; toast(x.status ? x.message : 'Servidor indisponível.', { error: true }); } }
  });

  /* Regime de IVA por confirmar (B09) */
  const btnRegime = (c, cls = '') => UI.confirmaRegime(app.perm) ? btn('Confirmar', { cls, attrs: `data-regime="${esc(c)}" aria-label="Confirmar o regime de IVA de ${esc(C(c).name)}"` }) : '';
  const regimeTxt = (c) => opcoesIva.find(([id]) => id === c.regime)?.[1] || 'Por indicar';
  function avisosCliente(c) {
    if (!app.real) return '';
    const editar = podeEditarCliente(c) ? link(esc(url('s05-novo-cliente', { id: c.id })), 'Alterar regime', 'btn-sm') : '';
    return (c.regimePending && c.status !== 'Suspenso' ? `<div class="alert a-warn">${ic('i-alert')}<div><p><strong>Confirmar regime de IVA.</strong> Está indicado «${esc(regimeTxt(c))}», mas ninguém confirmou. Até lá não são criadas obrigações de IVA.</p><span class="actions">${btnRegime(c.id, 'btn-sm')}${editar}</span></div></div>` : '') +
      (c.status === 'Suspenso' ? `<div class="alert a-info">${ic('i-info')}<p><strong>Cliente inativo.</strong> Arquivado para consulta; nunca é eliminado. ${c.lastMonth ? 'Último mês a tratar: ' + esc(mesTxt(c.lastMonth).toLowerCase()) + '. ' : ''}${esc(c.suspendedWhy || '')}</p></div>` : '');
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-regime]'); if (!b) return; const c = C(b.dataset.regime);
    confirmModal('Confirmar regime de IVA', c.name + ' fica com o regime «' + regimeTxt(c) + '». São criadas as obrigações de IVA em falta desde ' + (mesTxt(c.firstMonth).toLowerCase() || 'o primeiro mês a tratar') + '.', 'Confirmar regime', async () => {
      try {
        const r = await pedir('obrigacoes/regime/confirmar', { cliente: c.id });
        for (const l of [R.clients, fluxo.clientes]) { const x = l.find((k) => k.id === c.id); if (x) x.regimePending = false; }
        await recarregarPeriodos(); render(); toast('Regime confirmado. ' + plural(r.criadas, 'obrigação criada.', 'obrigações criadas.'));
      } catch (x) { toast(x.status ? x.message : 'Servidor indisponível.', { error: true }); }
    });
  });

  /* Geração diária (B05): avisos só para o Administrador */
  let geracao = null;
  async function carregarGeracao() { geracao = null; if (podeP('equipa.gerir')) { try { geracao = await pedir('geracao'); } catch { geracao = { erro: true }; } } }
  function avisoGeracao() {
    if (!app.real || !geracao) return '';
    if (geracao.erro) return `<div class="alert a-warn">${ic('i-alert')}<p>Não foi possível verificar a criação automática das obrigações.</p></div>`;
    const nomes = (l) => l.slice(0, 3).map((x) => `<a href="#/s06-ficha-cliente?id=${esc(x.cliente)}">${esc(x.nome)}</a>`).join(', ') + (l.length > 3 ? ` e mais ${l.length - 3}` : '');
    const { falhas, parada, ultima, semDono } = geracao;
    return (falhas.length ? `<div class="alert a-danger">${ic('i-alert')}<div><p>Não foi possível criar as obrigações de ${nomes(falhas)}.</p><span class="actions">${btn('Tentar de novo', { cls: 'btn-sm', attrs: 'data-ger="repetir"' })}</span></div></div>`
      : parada ? `<div class="alert a-warn">${ic('i-alert')}<div><p>${ultima ? 'As obrigações não são criadas automaticamente desde ' + new Date(ultima).toLocaleString('pt-PT', { timeZone: UI.FUSO, dateStyle: 'short', timeStyle: 'short' }) + '.' : 'A criação automática das obrigações ainda não correu.'}</p><span class="actions">${btn('Criar agora', { cls: 'btn-sm', attrs: 'data-ger="repetir"' })}</span></div></div>` : '') +
      (semDono.length ? `<div class="alert a-warn">${ic('i-alert')}<p>Com responsável de conta desativada: ${nomes(semDono)}. Edite o cliente para escolher quem o substitui.</p></div>` : '');
  }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-ger]'); if (!b || b.disabled) return; b.disabled = true;
    try {
      const r = await pedir('geracao', b.dataset.ger === 'mes' ? { acao: 'mes', y: app.map.y, m: app.map.m } : { acao: 'repetir' });
      geracao = r; await recarregarPeriodos(); render();
      toast(r.falhas.length ? 'Continua a falhar em ' + plural(r.falhas.length, 'cliente.', 'clientes.') : plural(r.criadas, 'obrigação criada.', 'obrigações criadas.'), { error: r.falhas.length > 0 });
    } catch (x) { b.disabled = false; toast(x.status ? x.message : 'Servidor indisponível.', { error: true }); }
  });

  /* Prévia e confirmação de mudanças no cliente (B06 a B08) */
  async function clienteGuardado(saved) {
    fluxo.clientes = carteiraVisivel().filter(c => c.id !== saved.id).concat(saved);
    if (app.real) { R.clients.splice(0, R.clients.length, ...fluxo.clientes); await recarregarPeriodos(); }
    location.hash = url('s06-ficha-cliente', { id: saved.id });
    app.aviso = 'Cliente guardado.';
  }
  function abrirMudanca(cliente, inicial) {
    let p = inicial, vez = 0; const mud = {}, era = C(cliente.id), { pede } = p;
    const rot = (x) => x.titulo ? esc(x.titulo) : esc(OB(x.o)?.short || x.o) + ' de ' + MONTHS[x.m].toLowerCase() + ' de ' + x.y;
    const mes = (nome, rotulo, ajuda) => `<div class="field"><label for="mu-${nome}">${rotulo}</label><input class="input" type="month" id="mu-${nome}" name="${nome}" min="2000-01" max="${R.TODAY.getFullYear() + 1}-12" placeholder="AAAA-MM" required>${ajuda ? `<span class="sub">${ajuda}</span>` : ''}</div>`;
    const bloco = (titulo, l, nota = '') => l.length ? `<details class="mu-bloco"${l.length <= 6 ? ' open' : ''}><summary>${titulo} (${l.length})</summary>${nota ? `<p class="muted">${nota}</p>` : ''}<ul class="rf-conf">${l.map((x) => `<li>${rot(x)}</li>`).join('')}</ul></details>` : '';
    const marcar = (nome, l, on, trava = () => false) => `<ul class="rf-conf">${l.map((x) => `<li><label class="check"><input type="checkbox" data-mu="${nome}" value="${esc(x.id)}"${on(x) ? ' checked' : ''}${trava(x) ? ' disabled' : ''}> ${rot(x)}${x.para ? ` <span class="muted">para ${esc(U(x.para).name)}</span>` : ''}</label></li>`).join('')}</ul>`;
    const ativo = (id) => R.users.some((u) => u.id === id);
    const resultado = () => {
      const { plano: l } = p, s = l.suspender, t = [...l.transferir.obrigacoes, ...l.transferir.tarefas, ...l.transferir.impedimentos];
      return (pede.suspensao && s.abertas.length ? `<h3>Obrigações em aberto</h3><p class="muted">As marcadas passam a Não aplicável. As outras ficam para terminar.</p>${marcar('na', s.abertas, (x) => x.na)}` : '') +
        (pede.suspensao ? bloco('Pedidos de documentos cancelados', s.pedidos) + bloco('Pedidos recebidos, por conferir', s.recebidos) + bloco('Tarefas abertas', s.tarefas, 'Não são fechadas: conclua-as ou edite-as depois.') : '') +
        (t.length ? `<h3>Trabalho que muda de pessoa</h3><p class="muted">Desmarque o que fica com a pessoa atual. Horas e trabalho concluído não mudam.</p>${marcar('passa', t, (x) => x.passa, (x) => !ativo(x.de))}` : '') +
        (p.faltam.length ? '' : bloco('Passam a Não aplicável', l.na) + bloco('Voltam a Pendente', l.repor) + bloco('Já iniciadas: o contabilista decide se se mantêm', l.decidir) + bloco('Já entregues, sem alteração', l.entregues) +
          bloco('Continuam Não aplicável, por decisão anterior', l.mantemNa) + bloco('Obrigações criadas', l.criar) +
          (!pede.suspensao && !t.length && ![l.na, l.repor, l.decidir, l.criar].some((x) => x.length) ? '<p>Nenhuma obrigação existente muda.</p>' : ''));
    };
    const contas = (n) => plural(n, 'conta', 'contas');
    openLayer('modal', 'Confirmar alterações', `<form id="mu-form"><p>${esc(era?.name || cliente.name)}. Nada é gravado até confirmar.</p>
      ${pede.enquadramento ? mes('desde', 'O novo enquadramento vale a partir de que mês?', 'Mês de referência. Os meses anteriores ficam como estão.') : ''}
      ${pede.retoma ? mes('retoma', 'Retomar o trabalho a partir de que mês?', 'Não são criadas obrigações dos meses em que esteve suspenso.') + (p.plano.retomar.portal ? `<label class="check"><input type="checkbox" name="reabrirPortal" checked> Reabrir o portal (${contas(p.plano.retomar.portal)})</label>` : '') : ''}
      ${pede.suspensao ? `<div class="field"><label for="mu-motivo">Motivo da inativação</label><select class="select" id="mu-motivo" name="motivo" required><option value="">Escolher motivo</option>${opcoes(['Pausa', 'Saída do gabinete'], '')}</select></div>
        <div class="field"><label for="mu-nota">Detalhe (opcional)</label><input class="input" id="mu-nota" name="nota" maxlength="300" autocomplete="off"></div>${mes('ultimoMes', 'Último mês a tratar', 'Depois deste mês não são criadas mais obrigações.')}
        ${p.plano.suspender.portal ? `<label class="check"><input type="checkbox" name="manterPortal"> Manter o portal aberto (${contas(p.plano.suspender.portal)})</label>` : ''}` : ''}
      <div data-mu-res aria-live="polite"></div><p role="alert" class="err" data-mu-erro></p></form>`,
      `${btn('Cancelar', { action: 'close-layer' })}<button type="submit" class="btn btn-primary" form="mu-form">Confirmar e guardar</button>`, (d) => {
        d.classList.add('mu-janela');
        const form = $('form', d), res = $('[data-mu-res]', d), erro = $('[data-mu-erro]', d), botao = $('[form="mu-form"]', d);
        const desenhar = () => {
          const foco = document.activeElement?.dataset?.mu && document.activeElement.value, abertos = $$('details[open] > summary', res).map((x) => x.textContent.replace(/ \(\d+\)$/, ''));
          res.innerHTML = resultado(); botao.disabled = p.faltam.length > 0;
          $$('summary', res).forEach((x) => { if (abertos.includes(x.textContent.replace(/ \(\d+\)$/, ''))) x.parentElement.open = true; });
          if (foco) $$('[data-mu]', res).find((x) => x.value === foco)?.focus({ preventScroll: true });
        };
        const prever = async () => {
          const n = ++vez; botao.disabled = true;
          try { const r = await pedir('clientes/previa', { cliente, mudanca: mud }); if (n !== vez) return; p = r; desenhar(); } catch (x) { if (n === vez) erro.textContent = x.status ? x.message : 'Servidor indisponível.'; }
        };
        form.addEventListener('change', (e) => {
          const el = e.target; erro.textContent = '';
          if (el.dataset.mu === 'na') mud.naoAplicavel = $$('[data-mu="na"]:checked', res).map((x) => x.value);
          else if (el.dataset.mu === 'passa') mud.manter = $$('[data-mu="passa"]:not(:checked)', res).map((x) => x.value);
          else mud[el.name] = el.type === 'checkbox' ? el.checked : el.value;
          if (el.name === 'ultimoMes') delete mud.naoAplicavel; // a proposta volta a seguir o mês escolhido
          prever();
        });
        if ($('[name="reabrirPortal"]', form)) mud.reabrirPortal = true;
        form.addEventListener('submit', async (e) => {
          e.preventDefault(); e.stopPropagation(); if (botao.disabled) return; botao.disabled = true; erro.textContent = '';
          try { const { cliente: saved } = await pedir('clientes', { cliente, mudanca: mud, marca: p.marca }); closeLayer(true); await clienteGuardado(saved); }
          catch (x) { if (x.extra?.previa) await prever(); else botao.disabled = false; erro.textContent = x.status ? x.message : 'Servidor indisponível.'; }
        });
        if (Object.keys(mud).length) prever(); else desenhar();
      });
  }
  /* <<< RD-FLUXOS-01, fase 1 <<< */
  async function arrancar(utilizador) {
    const eu = utilizador || (await pedir('auth/eu')).utilizador;
    app.real = true; app.me = eu.id; app.perfil = eu.perfil; app.cap = eu.capacidades || {}; app.deveMudarPw = !!eu.deveMudarPw;
    verificarSessao();
    // Menu e botões seguem o cargo (o servidor volta a verificar cada operação).
    app.cargo = eu.cargo || null; app.perm = new Set(eu.permissoes || []); app.role = UI.papelDoCargo(app.cargo);
    if (app.deveMudarPw) return; // Só depois de trocar a palavra-passe temporária o servidor entrega dados.
    // Falha do arranque não lança: o render mostra o estado de erro com "Tentar novamente" (B42).
    let d;
    try { d = await pedir('arranque'); } catch (x) { app.falhaArranque = x.status ? x.message : 'O servidor não respondeu.'; return; }
    app.falhaArranque = null;
    // Dados fictícios saem; só entram os reais. Obrigações, tarefas e cofre chegam nas fases 3 a 5.
    for (const k of ['users', 'clients', 'tasks', 'fees', 'docs', 'requests', 'hours', 'leads', 'accesses', 'audit']) R[k].splice(0, R[k].length);
    R.users.push(...d.utilizadores); R.clients.push(...d.clientes);
    R.getMonth = linhasReais;
    R.TRANSITIONS = { pe: ['ex', 'na'], ex: ['rv', 'na'], rv: ['ex', 'ps', 'na'], ps: ['ex', 'su', 'na'], su: ['ex', 'ok'], ok: ['ex'], na: ['pe'] };
    R.OBLIGATIONS.push(...R.OBRIGACOES_ANUAIS.filter((o) => !OB(o.id)));
    R.TODAY = UI.hojeEm(UI.FUSO);
    Object.assign(referencia, UI.periodoPadrao(R.TODAY)); app.map.y = referencia.y; app.map.m = referencia.m;
    R.accesses.splice(0, R.accesses.length, ...(d.acessos || []).map(paraAcesso));
    catalogos.clear(); for (const r of d.pastas || []) catalogos.set(r.cliente,r);
    R.docs.push(...(d.documentos || []));
    R.crm = d.crm || {}; R.leads.push(...(d.leads || []));
    bArranque(d); // B: pedidos e comunicação
    fluxo.clientes = d.clientes; fluxo.eventos = []; fluxo.tarefas = d.tarefas || []; fluxo.pronto = true;
    periodos.clear(); falhados.clear();
    R.pedidos = d.pedidos || [];
    // Períodos em falha ficam em `falhados` e cada ecrã mostra o seu erro; não bloqueiam a aplicação.
    await Promise.allSettled([...refPeriodos().map(([y, m]) => carregarPeriodo(y, m)), carregarHoras(), aCarregarCrono(), carregarGeracao()]);
    fict = '';
  }
  function avisoReal() {
    const banner = document.querySelector('.proto-banner');
    // Dados reais em uso: a faixa de avaliação sai e a altura que ela ocupava volta a zero.
    if (banner) banner.remove();
    document.documentElement.style.setProperty('--banner-h', '0px');
  }
  /* >>> ESTADOS DE ARRANQUE (D, B42) >>> */
  const dCarregar = () => { $('#app').innerHTML = `<main id="conteudo" class="content d-arranque">${stateBox('loading')}</main>`; };
  const dErroArranque = () => `<main id="conteudo" class="content d-arranque">${stateBox('error', {
    text: `${app.falhaArranque} Tente novamente; se persistir, avise o administrador.`,
    actions: btn('Tentar novamente', { cls: 'btn-primary', icon: 'i-refresh', action: 'repetir-arranque' }) + (app.me ? btn('Terminar sessão', { action: 'sair' }) : '')
  })}</main>`;
  // Volta a pedir /api/arranque (ou o arranque inteiro, se nem a sessão foi lida).
  async function dRepetirArranque(botao) {
    if (!app.real || !app.me) { location.reload(); return; }
    botao.disabled = true; botao.setAttribute('aria-busy', 'true'); dCarregar();
    try { await arrancar(); } catch (x) { app.falhaArranque = x.status ? x.message : 'O servidor não respondeu.'; }
    render();
    if (!app.falhaArranque) { setTimeout(carregarRegistoCofre, 0); setTimeout(carregarAuditoria, 0); setTimeout(carregarFeedAud, 0); setTimeout(carregarAcompanhamento, 0); }
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-action="repetir-arranque"]'); if (b) dRepetirArranque(b); });
  /* <<< ESTADOS DE ARRANQUE (D, B42) <<< */

  /* C2: portal do cliente em modo real. Sessão própria (cookie rd_portal) e dados só do cliente da sessão. */
  function ePortal(slug) { return /^(s(2[89]|3[0-2])-|portal-)/.test(slug); }
  const portalEst = { fase: 'inicial', eu: null, dados: null, erro: '', entregas: {} };
  const PORTAL_ECRAS = [['s28-portal-dashboard', 'Início'], ['s29-portal-documentos', 'Documentos e pedidos'], ['s30-portal-obrigacoes', 'Obrigações']];
  const PORTAL_FORMATOS = /\.(pdf|png|jpe?g|xlsx|docx|xls|csv|xml)$/i;
  const PORTAL_MAX = 15 * 1024 * 1024;
  const PORTAL_PEDIDO = { aberto: ['Por entregar', 'warning', 'st-ad'], recebido: ['Recebido', 'info', 'st-su'], validado: ['Validado', 'success', 'i-check'], sem_anexo: ['Concluído sem anexo', 'success', 'i-check'] };
  const PORTAL_OBRIG = { 'Em preparação': ['neutral', 'st-pe'], 'Precisamos de documentos': ['warning', 'st-ad'], 'Entregue': ['info', 'st-su'], 'Concluída': ['success', 'i-check'], 'Prazo ultrapassado': ['danger', 'st-at'] };
  const PORTAL_ATRASO = 'Prazo ultrapassado', PORTAL_TRATAR = 'O gabinete está a tratar.';
  const PORTAL_ENTREGA = { 'a enviar': ['A enviar', 'neutral', 'i-refresh'], recebido: ['Recebido', 'success', 'i-check'], erro: ['Erro', 'danger', 'i-alert'] };
  const dataPt = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '');
  const dataHoraPt = (ms) => new Date(ms).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const tomPedido = (st) => { const v = PORTAL_PEDIDO[st] || [st, 'neutral']; return tone(v[0], v[1], v[2]); };
  const tomObrig = (st) => { const v = PORTAL_OBRIG[st] || ['neutral']; return tone(st, v[0], v[1]); };
  Object.assign(TITLES, { 'portal-entrar': 'Portal do cliente', 's02-alterar-palavra': 'Alterar palavra-passe', 's02-recuperacao-acesso': 'Recuperar palavra-passe', 's02-redefinir-palavra': 'Nova palavra-passe' });

  function portalLimpar(fase) { Object.assign(portalEst, { fase, eu: null, dados: null, erro: '', entregas: {} }); }
  async function portalCarregar() {
    portalEst.fase = 'a-verificar';
    try {
      portalEst.eu = (await pedir('portal/eu')).utilizador;
      if (portalEst.eu.deveMudarPw) portalEst.fase = 'palavra';
      else { portalEst.dados = await pedir('portal/resumo'); portalEst.fase = 'dentro'; }
    } catch (e) {
      if (e.status === 401) portalLimpar('fora');
      else Object.assign(portalEst, { fase: 'erro', erro: e.status ? e.message : 'Servidor indisponível. Tente novamente dentro de momentos.' });
    }
    if (ePortal(parse().slug)) render();
  }

  // Decide o que mostrar: a carregar, login, troca da palavra temporária, erro ou o ecrã pedido.
  function portalReal(slug, inner) {
    const e = portalEst;
    if (e.fase === 'inicial') portalCarregar();
    if (e.fase === 'a-verificar') return portalMoldura(null, stateBox('loading'));
    if (e.fase === 'erro') return portalMoldura(null, stateBox('error', { text: e.erro, actions: '<button type="button" class="btn btn-primary" data-portal-acao="recarregar">Tentar novamente</button>' }));
    if (e.fase === 'fora') return portalMoldura(null, portalLogin());
    if (e.fase === 'palavra') return portalMoldura(null, portalPalavra(), true);
    if (!PORTAL_ECRAS.some((i) => i[0] === slug)) { // portal-entrar com sessão, honorários e mensagens (fora do MVP)
      setTimeout(() => { location.hash = '#/s28-portal-dashboard'; }, 0);
      return portalMoldura(null, stateBox('loading'), true);
    }
    return portalMoldura(slug, inner, true);
  }
  function portalMoldura(slug, inner, sessao) {
    const e = portalEst; const nome = sessao && e.eu ? e.eu.nome : '';
    const ini = nome.split(/\s+/).filter(Boolean).map((p) => p[0]).join('').slice(0, 2).toUpperCase();
    const cliente = (sessao && (e.dados?.cliente?.nome || e.eu?.cliente?.nome)) || 'Portal do cliente';
    return `<div class="portal"><header class="portal-top"><div class="inner"><img src="assets/logo-razao-dinamica-colorida.png" alt="Razão Dinâmica" style="height:44px;border-radius:4px"><span class="cl">${esc(cliente)}</span><span style="flex:1"></span>${sessao ? `<span class="avatar" title="${esc(nome)}" aria-hidden="true">${esc(ini)}</span><span class="sr-only">Sessão de ${esc(nome)}</span><button type="button" class="btn btn-ghost btn-sm" data-portal-acao="sair">${ic('i-logout', 'i-sm')}Sair</button>` : ''}</div>${slug ? `<nav class="portal-nav" aria-label="Portal do cliente">${PORTAL_ECRAS.map((i) => `<a href="#/${i[0]}" ${i[0] === slug ? 'aria-current="page"' : ''}>${i[1]}</a>`).join('')}</nav>` : ''}</header><main id="conteudo" class="portal-main">${inner}</main></div>`;
  }
  const portalLogin = () => `<div class="auth-card" style="margin:0 auto"><h1 tabindex="-1" id="ptitle">Portal do cliente</h1><p class="sub">Entre com o email e a palavra-passe que o gabinete lhe enviou.</p>
    <form data-portal-form="entrar" novalidate>
      <div class="field"><label for="pem">Email</label><input class="input input-lg" id="pem" name="email" type="email" autocomplete="username" required></div>
      <div class="field"><label for="ppw">Palavra-passe</label><input class="input input-lg" id="ppw" name="palavra" type="password" autocomplete="current-password" required></div>
      <p class="muted" style="font-size:13px">Esqueceu-se da palavra-passe? <a href="#/s02-recuperacao-acesso?tipo=portal">Recuperar por e-mail</a>.</p>
      <span class="err" role="alert" hidden></span>
      <button class="btn btn-primary btn-block" type="submit">Entrar</button>
    </form><p class="muted mt-4" style="font-size:13px">É da equipa do gabinete? <a href="#/s01-login">Iniciar sessão no ERP</a></p></div>`;
  const portalPalavra = () => `<div class="auth-card" style="margin:0 auto"><h1 tabindex="-1" id="ptitle">Defina a sua palavra-passe</h1><p class="sub">A palavra-passe temporária só serve para o primeiro acesso. Escolha uma nova, com 12 ou mais caracteres, letras e números.</p>
    <form data-portal-form="palavra" novalidate>
      <div class="field"><label for="ppw0">Palavra-passe atual</label><input class="input input-lg" id="ppw0" name="atual" type="password" autocomplete="current-password" required></div>
      <div class="field"><label for="ppw1">Nova palavra-passe</label><input class="input input-lg" id="ppw1" name="nova" type="password" autocomplete="new-password" required minlength="12"></div>
      <div class="field"><label for="ppw2">Repita a nova palavra-passe</label><input class="input input-lg" id="ppw2" name="repetir" type="password" autocomplete="new-password" required></div>
      <span class="err" role="alert" hidden></span>
      <button class="btn btn-primary btn-block" type="submit">Guardar e continuar</button>
    </form></div>`;

  function portalInicio() {
    const d = portalEst.dados; if (!d) return '';
    const abertos = d.pedidos.filter((p) => p.estado === 'aberto');
    // Documentos em falta sem pedido criado: o cliente não tem onde entregar, por isso contacta o gabinete.
    const semPedido = d.obrigacoes.filter((o) => o.semPedido);
    const faltas = semPedido.length ? `<div class="alert a-warn mt-2">${ic('i-alert')}<div><p><strong>Faltam documentos para:</strong></p><ul>${semPedido.map((o) => `<li>${esc(o.nome)}, ${esc(MONTHS[o.mes] + ' de ' + o.ano)}</li>`).join('')}</ul><p>Contacte o gabinete para saber quais.</p></div></div>` : '';
    const primeiro = (portalEst.eu?.nome || '').split(/\s+/)[0];
    return page(primeiro ? `Olá, ${primeiro}` : 'Olá', 'Só vê dados da sua empresa.', '', `<div class="grid g-2">
      ${panel('O que precisamos de si', abertos.length ? `<ul class="checklist">${abertos.map((p) => `<li>${tomPedido(p.semAnexo ? 'sem_anexo' : p.estado)}<span><a href="#/s29-portal-documentos?pedido=${encodeURIComponent(p.id)}">${esc(p.titulo)}</a><br><span class="muted">Até ${dataPt(p.prazo)}</span></span></li>`).join('')}</ul>${link('#/s29-portal-documentos', 'Entregar documentos', 'btn-primary mt-4')}${faltas}`
        : faltas || stateBox('empty', { compact: true, title: 'Nada em falta', text: 'Não há pedidos de documentos por entregar.', actions: '' }))}
      ${panel('Obrigações', d.obrigacoes.length ? `<ul class="checklist">${d.obrigacoes.slice(0, 8).map((o) => `<li><span style="flex:1">${esc(o.nome)}<br><span class="muted">${esc(MONTHS[o.mes] + ' de ' + o.ano)}${o.estado === PORTAL_ATRASO ? '. ' + PORTAL_TRATAR : ''}</span></span>${tomObrig(o.estado)}</li>`).join('')}</ul>${link('#/s30-portal-obrigacoes', 'Ver todas', 'mt-4')}`
        : stateBox('empty', { compact: true, title: 'Sem obrigações a mostrar', text: portalSemObrigacoes(d), actions: '' }))}</div>`);
  }
  const portalListaEntregas = (lista) => (lista.length ? `<ul class="checklist">${lista.map((x) => { const v = PORTAL_ENTREGA[x.estado]; return `<li>${tone(v[0], v[1], v[2])}<span style="min-width:0;overflow-wrap:anywhere">${esc(x.nome)}</span>${x.msg ? `<span class="muted">${esc(x.msg)}</span>` : ''}</li>`; }).join('')}</ul>` : '');
  function portalDocumentos(q) {
    const d = portalEst.dados; if (!d) return '';
    const sel = d.pedidos.find((p) => p.id === q.pedido) || null;
    const lista = d.pedidos.length ? `<ul class="checklist">${d.pedidos.map((p) => `<li>${tomPedido(p.semAnexo ? 'sem_anexo' : p.estado)}<a href="#/s29-portal-documentos?pedido=${encodeURIComponent(p.id)}" ${sel && sel.id === p.id ? 'aria-current="true"' : ''}>${esc(p.titulo)}</a><span class="muted">Até ${dataPt(p.prazo)}</span></li>`).join('')}</ul>`
      : stateBox('empty', { compact: true, title: 'Sem pedidos', text: 'O gabinete ainda não lhe pediu documentos.', actions: '' });
    let detalhe = '<p class="portal-instruction">Escolha um pedido para entregar documentos.</p>';
    if (!sel && q.pedido) detalhe = stateBox('empty', { compact: true, title: 'Pedido indisponível', text: 'Este pedido não existe ou já não está disponível.', actions: link('#/s29-portal-documentos', 'Ver pedidos') });
    if (sel) {
      const aceita = ['aberto', 'recebido'].includes(sel.estado);
      const docs = sel.documentos.length ? `<ul class="checklist">${sel.documentos.map((x) => `<li>${ic('i-file', 'i-sm')}<span style="min-width:0;overflow-wrap:anywhere">${esc(x.nome)}</span><span class="spacer"></span><span class="muted">${dataHoraPt(x.em)}</span></li>`).join('')}</ul>` : '<p class="muted">Ainda não há documentos neste pedido.</p>';
      detalhe = panel(sel.titulo, `${sel.descricao ? `<p>${esc(sel.descricao)}</p>` : ''}<p class="muted">Prazo: ${dataPt(sel.prazo)}. Estado: ${tomPedido(sel.semAnexo ? 'sem_anexo' : sel.estado)}</p>
        ${aceita ? `<form data-portal-delivery data-pedido="${esc(sel.id)}"><div class="field"><label for="dz-in">Ficheiros a entregar</label><input id="dz-in" type="file" multiple required accept=".pdf,.png,.jpg,.jpeg,.xlsx,.docx,.xls,.csv,.xml"></div><p class="muted">PDF, imagem (JPG ou PNG), Excel, Word, CSV ou XML, até 15 MB por ficheiro.</p><button class="btn btn-primary" type="submit">Entregar documentos</button></form>` : '<p class="muted">Este pedido já foi validado pelo gabinete e não aceita mais documentos.</p>'}
        <div id="up-list" class="mt-2" role="status" aria-live="polite">${portalListaEntregas(portalEst.entregas[sel.id] || [])}</div>
        <h3 class="mt-4" style="font-size:14px">Documentos entregues</h3>${docs}`);
    }
    return page('Documentos e pedidos', 'Envie os documentos pedidos pelo gabinete. O gabinete confirma a receção e a validação.', '', `<div class="grid g-main-side">${panel('Pedidos', lista)}${detalhe}</div>`);
  }
  // Estado vazio: explica a regra (só aparecem prazos já validados pelo gabinete) sem dizer que prazos existem.
  const portalSemObrigacoes = (d) => d.prazosEmValidacao ? 'O gabinete ainda está a confirmar os prazos fiscais deste período. Assim que estiverem confirmados, aparecem aqui. Para saber mais, contacte o gabinete.' : 'Ainda não há obrigações registadas para os últimos períodos.';
  function portalObrigacoes() {
    const d = portalEst.dados; if (!d) return '';
    const per = (o) => MONTHS[o.mes] + ' de ' + o.ano;
    return page('Obrigações', 'Estado resumido das obrigações fiscais dos últimos dois meses de referência. Os detalhes internos do gabinete não são mostrados.', '',
      table([{ h: 'Obrigação', f: (o) => esc(o.nome) }, { h: 'Período', f: (o) => esc(per(o)) }, { h: 'Prazo legal', f: (o) => dataPt(o.prazo) }, { h: 'Estado', f: (o) => tomObrig(o.estado) + (o.estado === PORTAL_ATRASO ? `<div class="sub">${PORTAL_TRATAR}</div>` : '') }], d.obrigacoes,
        { label: 'Obrigações', emptyTitle: 'Sem obrigações a mostrar', empty: portalSemObrigacoes(d), emptyActions: '' }));
  }

  // Entrega ficheiro a ficheiro, com estado visível de cada um (a enviar, recebido, erro).
  async function portalEntregar(form) {
    const id = form.dataset.pedido; const files = Array.from(form.querySelector('input[type=file]').files);
    const pintar = (lista) => { const c = $('#up-list'); if (c) c.innerHTML = portalListaEntregas(lista); };
    if (!files.length) { pintar([{ nome: 'Nenhum ficheiro escolhido', estado: 'erro', msg: 'Escolha pelo menos um ficheiro.' }]); return; }
    const ent = portalEst.entregas[id] = files.map((f) => ({ nome: f.name, estado: 'a enviar', msg: '' }));
    form.querySelector('button[type=submit]').disabled = true; pintar(ent);
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (!PORTAL_FORMATOS.test(f.name)) Object.assign(ent[i], { estado: 'erro', msg: 'Formato não aceite.' });
      else if (f.size > PORTAL_MAX) Object.assign(ent[i], { estado: 'erro', msg: 'Ficheiro acima de 15 MB.' });
      else {
        try {
          const r = await fetch('/api/portal/entregar', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Pedido': id, 'X-Nome': encodeURIComponent(f.name) }, body: f });
          const dados = await r.json().catch(() => ({}));
          if (r.status === 401) { portalLimpar('fora'); render(); return; }
          if (!r.ok) throw Object.assign(new Error(dados.erro || 'Não foi possível entregar.'), { servidor: true });
          ent[i].estado = 'recebido';
        } catch (x) { Object.assign(ent[i], { estado: 'erro', msg: x.servidor ? x.message : 'Servidor indisponível.' }); }
      }
      pintar(ent);
    }
    try { portalEst.dados = await pedir('portal/resumo'); } catch (x) { if (x.status === 401) portalLimpar('fora'); }
    render();
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-portal-acao]'); if (!b) return;
    if (b.dataset.portalAcao === 'sair') { b.disabled = true; pedir('portal/sair', {}).catch(() => {}).finally(() => { portalLimpar('fora'); location.hash = '#/portal-entrar'; render(); }); }
    if (b.dataset.portalAcao === 'recarregar') { portalEst.fase = 'inicial'; render(); }
  });
  document.addEventListener('submit', async (ev) => {
    const form = ev.target; const tipo = form.dataset.portalForm; if (!tipo) return;
    ev.preventDefault();
    const erro = form.querySelector('.err'); const botao = form.querySelector('button[type=submit]');
    const v = (n) => form.elements[n].value;
    const mostrar = (m) => { erro.textContent = m; erro.hidden = false; };
    if (tipo === 'entrar' && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('email').trim()) || !v('palavra'))) return mostrar('Indique o email e a palavra-passe.');
    if (tipo === 'palavra' && v('nova') !== v('repetir')) return mostrar('As duas palavras-passe novas não coincidem.');
    if (tipo === 'palavra' && v('nova').length < 12) return mostrar('A nova palavra-passe deve ter 12 ou mais caracteres.');
    botao.disabled = true; erro.hidden = true;
    try {
      if (tipo === 'entrar') await pedir('portal/entrar', { email: v('email').trim(), palavra: v('palavra') });
      else await pedir('portal/palavra', { atual: v('atual'), nova: v('nova') });
      portalEst.fase = 'a-verificar'; render(); await portalCarregar();
    } catch (x) { mostrar(x.status ? x.message : 'Servidor indisponível. Tente novamente.'); botao.disabled = false; }
  });

  /* Gestão de contas do portal na ficha do cliente. */
  async function pcAbrir(cliente) {
    openLayer('drawer', 'Contas do portal', '<p role="status">A carregar contas…</p>', btn('Fechar', { action: 'close-layer' }));
    try {
      const { contas } = await pedir('portal-contas?cliente=' + encodeURIComponent(cliente));
      const linhas = contas.length ? `<ul class="checklist">${contas.map((u) => `<li><div><strong>${esc(u.nome)}</strong><br><span class="muted">${esc(u.email)} · ${u.ativo ? 'Ativa' : 'Desativada'}</span></div><span class="spacer"></span>${u.ativo ? `<button type="button" class="btn btn-sm" data-pc="repor" data-cliente="${esc(cliente)}" data-id="${esc(u.id)}">Repor palavra-passe</button><button type="button" class="btn btn-sm" data-pc="desativar" data-cliente="${esc(cliente)}" data-id="${esc(u.id)}">Desativar</button>` : ''}</li>`).join('')}</ul>` : '<p class="muted">Ainda não existem contas para este cliente.</p>';
      openLayer('drawer', 'Contas do portal', `${linhas}<h3 class="mt-4">Criar conta</h3><form id="pc-form" data-pc-form data-cliente="${esc(cliente)}"><div class="field"><label for="pc-nome">Nome</label><input class="input" id="pc-nome" name="nome" maxlength="120" required></div><div class="field"><label for="pc-email">Email</label><input class="input" id="pc-email" name="email" type="email" maxlength="200" required></div><p class="muted">A palavra-passe temporária é mostrada uma vez. Envie-a ao cliente por um canal seguro.</p><p role="alert" class="err" data-pc-erro></p><button type="submit" class="btn btn-primary">Criar conta</button></form>`, btn('Fechar', { action: 'close-layer' }));
    } catch (e) {
      openLayer('drawer', 'Contas do portal', `<p role="alert">${esc(e.status ? e.message : 'Servidor indisponível. Tente novamente.')}</p><button type="button" class="btn" data-pc="abrir" data-cliente="${esc(cliente)}">Tentar novamente</button>`, btn('Fechar', { action: 'close-layer' }));
    }
  }
  function pcPalavra(cliente, palavra) {
    openLayer('modal', 'Palavra-passe temporária', `<p>Esta palavra-passe é mostrada apenas agora. Transmita-a ao cliente por um canal seguro.</p><p><strong style="overflow-wrap:anywhere">${esc(palavra)}</strong></p><p>O cliente terá de alterá-la ao entrar.</p>`, `<button type="button" class="btn btn-primary" data-pc="abrir" data-cliente="${esc(cliente)}">Voltar às contas</button>`);
  }
  document.addEventListener('click', (e) => {
    const botao = e.target.closest('[data-pc]'); if (!botao) return;
    const { pc: acao, cliente, id } = botao.dataset;
    if (acao === 'abrir') { pcAbrir(cliente); return; }
    if (!['repor', 'desativar'].includes(acao)) return;
    const repor = acao === 'repor';
    confirmModal(repor ? 'Repor palavra-passe' : 'Desativar conta', repor ? 'A palavra-passe atual deixará de funcionar e as sessões serão terminadas.' : 'A conta deixará de aceder ao portal e as sessões serão terminadas.', repor ? 'Repor' : 'Desativar', async () => {
      try {
        const resultado = await pedir('portal-contas/' + acao, { id });
        if (repor) pcPalavra(cliente, resultado.palavra); else { toast('Conta desativada.'); pcAbrir(cliente); }
      } catch (x) { toast(x.status ? x.message : 'Servidor indisponível.', { error: true }); pcAbrir(cliente); }
    }, !repor);
  });
  document.addEventListener('submit', async (e) => {
    const f = e.target; if (!f.matches('[data-pc-form]')) return;
    e.preventDefault(); const erro = f.querySelector('[data-pc-erro]'); const botao = f.querySelector('button[type=submit]'); botao.disabled = true;
    try {
      const resultado = await pedir('portal-contas', { cliente: f.dataset.cliente, nome: f.elements.nome.value, email: f.elements.email.value });
      pcPalavra(f.dataset.cliente, resultado.palavra);
    } catch (x) { erro.textContent = x.status ? x.message : 'Servidor indisponível.'; botao.disabled = false; }
  });

  /* B: pedidos de documentos (S18), comunicação (D05) e histórico na ficha, exportação da carteira (S04). */
  const bDados = { estado: 'carregando', aCarregar: false, contactos: [] };
  const B_PEDIDO = { aberto: ['Aberto', 'warning', 'st-ad'], recebido: ['Recebido, por validar', 'info', 'i-inbox'], validado: ['Validado', 'success', 'i-check'], sem_anexo: ['Concluído sem anexo', 'success', 'i-check'], cancelado: ['Cancelado', 'neutral', 'st-na'] };
  const bEstadoPedido = (p) => (p.semAnexo ? 'sem_anexo' : p.estado);
  const B_PROXIMOS = { aberto: [['recebido', 'Marcar como recebido'], ['cancelado', 'Cancelar pedido']], recebido: [['validado', 'Validar documentos'], ['aberto', 'Rejeitar com motivo'], ['cancelado', 'Cancelar pedido']], validado: [['aberto', 'Reabrir']], cancelado: [] };
  const B_CANAIS = { telefone: 'Telefone', email: 'Email', presencial: 'Presencial', portal: 'Portal', outro: 'Outro' };
  const B_TIPOS = { nota: 'Nota', conversa: 'Conversa', contacto: 'Contacto', solicitacao: 'Solicitação' };
  const B_ESTADOS_K = { aberto: ['Aberto', 'warning'], 'em curso': ['Em curso', 'info'], resolvido: ['Resolvido', 'success'] };
  // Mesma regra do Worker (documentos.ESCRITA): o auditor só consulta; a carteira já vem filtrada do servidor.
  // Pedidos e comunicação: criar e mudar estado seguem as permissões do cargo.
  function bPode() { return app.real && podeP('pedidos.criar'); }
  // Recebido continua em aberto: alguém tem de conferir.
  const POR_VALIDAR = 'Recebido, por validar';
  // Forma do protótipo (client, title, due, status) para o painel e a ficha contarem pendências sem mudar o código deles.
  function bParaPedido(p) {
    return { ...p, client: p.cliente, title: p.titulo, due: dia(p.prazo), sent: new Date(p.criadoEm), status: p.estado === 'aberto' ? 'Enviado' : p.estado === 'recebido' ? POR_VALIDAR : 'Respondido', items: [p.documentos.length, p.documentos.length] };
  }
  // M3: listas longas chegam por páginas, seguidas por posição (cursor): um registo novo a meio não repete nem omite linhas.
  // O total vem sempre do servidor, por isso os números não dependem do que já está carregado.
  const NOMES_LISTA = { pedidos: 'pedidos', documentos: 'documentos', contactos: 'registos de comunicação' };
  const JA_ABERTO = (p) => p.estado === 'aberto' || p.estado === 'recebido';
  function carregados(tipo) { return tipo === 'pedidos' ? R.requests.length : tipo === 'documentos' ? R.docs.length : bDados.contactos.length; }
  function barraMais(tipo, rotulo) {
    const tot = app.totais?.[tipo]?.total;
    const nome = NOMES_LISTA[tipo] || rotulo;
    const quantos = tot === undefined ? '' : 'A mostrar ' + carregados(tipo) + ' de ' + tot + ' ' + nome + '. ';
    const atualizar = '<button type="button" class="btn btn-sm btn-ghost" data-action="atualizar-listas">Atualizar</button>';
    if (!app.mais?.[tipo]) return '<p class="muted mt-4" role="status" data-lista-total="' + tipo + '">' + esc(quantos) + atualizar + '</p>';
    const ordem = tipo === 'pedidos' ? 'Primeiro os pedidos em aberto, por prazo.' : 'Os mais recentes primeiro.';
    return '<div class="alert a-info mt-4" role="status" data-lista-total="' + tipo + '">' + ic('i-info') + '<p>' + esc(quantos + ordem + ' Há mais para carregar.') + '</p><button type="button" class="btn btn-sm" data-action="mais-pagina" data-tipo="' + tipo + '">Carregar mais</button>' + atualizar + '</div>';
  }
  // Junta itens por id (sem repetidos). 'inicio' põe os novos à frente (registos criados entretanto).
  function juntarItens(tipo, itens, inicio) {
    const lista = tipo === 'pedidos' ? R.requests : tipo === 'documentos' ? R.docs : bDados.contactos;
    const novos = [];
    for (const bruto of itens) {
      const x = tipo === 'pedidos' ? bParaPedido(bruto) : bruto; const i = lista.findIndex((y) => y.id === x.id);
      if (i >= 0) lista[i] = x; else novos.push(x);
    }
    if (inicio) lista.unshift(...novos); else lista.push(...novos);
  }
  function guardarResumo(tipo, r) {
    app.totais = app.totais || {}; app.totais[tipo] = { total: r.total ?? 0, ...(r.abertos !== undefined ? { abertos: r.abertos } : {}) };
  }
  async function carregarMais(tipo, botao) {
    if (botao) botao.disabled = true;
    try {
      const r = await pedir('pagina?tipo=' + tipo + '&depois=' + encodeURIComponent(app.proximo?.[tipo] || ''));
      app.mais[tipo] = !!r.mais; app.proximo[tipo] = r.proximo || null; guardarResumo(tipo, r);
      juntarItens(tipo, r.itens);
      render();
    } catch (x) { if (botao) botao.disabled = false; toast(x.status ? x.message : 'Servidor indisponível.', { error: true }); }
  }
  // Os pedidos em aberto vêm primeiro: carrega páginas até estarem todos (Painel, contadores e filtros ficam certos).
  async function carregarAbertos() {
    try {
      for (let n = 0; n < 40 && app.mais?.pedidos && R.requests.filter(JA_ABERTO).length < (app.totais?.pedidos?.abertos ?? 0); n++) {
        const r = await pedir('pagina?tipo=pedidos&depois=' + encodeURIComponent(app.proximo.pedidos || ''));
        app.mais.pedidos = !!r.mais; app.proximo.pedidos = r.proximo || null; guardarResumo('pedidos', r); juntarItens('pedidos', r.itens);
      }
      render();
    } catch { /* o botão Carregar mais continua disponível */ }
  }
  // Novos registos: relê a primeira página de cada lista e junta só o que falta (não mexe na posição do que já está carregado).
  async function atualizarListas(botao) {
    if (botao) botao.disabled = true;
    try {
      for (const tipo of ['pedidos', 'documentos', 'contactos']) {
        const r = await pedir('pagina?tipo=' + tipo); guardarResumo(tipo, r); juntarItens(tipo, r.itens, true);
      }
      app.fichaOk = {};
      await carregarAbertos(); render(); toast('Listas atualizadas.');
    } catch (x) { if (botao) botao.disabled = false; toast(x.status ? x.message : 'Servidor indisponível.', { error: true }); }
  }
  // Ficha do cliente: traz TODOS os pedidos, documentos e registos deste cliente, venham de que página vierem.
  async function fichaCarregar(cid) {
    app.fichaOk = app.fichaOk || {};
    if (app.fichaOk[cid]) return;
    app.fichaOk[cid] = 'a-carregar';
    try {
      for (const tipo of ['pedidos', 'documentos', 'contactos']) {
        let depois = '';
        for (let n = 0; n < 60; n++) {
          const r = await pedir('pagina?tipo=' + tipo + '&cliente=' + encodeURIComponent(cid) + (depois ? '&depois=' + encodeURIComponent(depois) : ''));
          juntarItens(tipo, r.itens);
          if (!r.mais) break;
          depois = r.proximo;
        }
      }
      app.fichaOk[cid] = 'ok'; render();
    } catch { app.fichaOk[cid] = null; }
  }
  // Na ficha, o histórico do cliente vem completo do servidor; enquanto isso não acontece, diz-se.
  function bFichaNota(cid) {
    const estado = app.fichaOk?.[cid];
    return '<p class="muted mt-4" role="status">' + (estado === 'ok' ? 'Histórico completo deste cliente. ' : 'A carregar todos os registos deste cliente… ') + '<button type="button" class="btn btn-sm btn-ghost" data-action="atualizar-listas">Atualizar</button></p>';
  }
  function bArranque(d) {
    app.mais = d.mais || {}; app.proximo = d.proximo || {}; app.totais = d.totais || {}; app.fichaOk = {};
    R.requests.splice(0, R.requests.length, ...(d.pedidos || []).map(bParaPedido));
    bDados.contactos = d.contactos || []; bDados.estado = 'pronto';
    setTimeout(carregarAbertos, 0);
  }
  async function bRecarregar() {
    if (bDados.aCarregar) return;
    bDados.aCarregar = true;
    try {
      const d = await pedir('arranque');
      R.docs.splice(0, R.docs.length, ...(d.documentos || []));
      bArranque(d);
    } catch { bDados.estado = 'erro'; } finally { bDados.aCarregar = false; }
    render();
  }
  function bCarga() {
    if (bDados.estado === 'erro') return stateBox('error', { text: 'Não foi possível carregar os pedidos e a comunicação. Verifique a ligação e tente novamente.', actions: btn('Tentar novamente', { cls: 'btn-primary', icon: 'i-refresh', attrs: 'data-b="recarregar"' }) });
    if (!bDados.aCarregar) setTimeout(bRecarregar, 0);
    return stateBox('loading');
  }
  function bAtrasado(p) { return p.estado === 'aberto' && p.due < R.TODAY; }
  function bTomPedido(p) { return tone(...B_PEDIDO[bEstadoPedido(p)]) + (bAtrasado(p) ? ' ' + tone('Atrasado', 'danger', 'st-at') : ''); }
  function bContactosDe(cid) { return bDados.contactos.filter((k) => k.cliente === cid); }
  function bGuardarPedido(p) {
    const novo = bParaPedido(p); const i = R.requests.findIndex((x) => x.id === p.id);
    if (i >= 0) R.requests[i] = novo; else R.requests.push(novo);
    // O servidor abre ou fecha sozinho o impedimento "Documentos" da obrigação ligada: o Mapa relê os períodos.
    if (app.real && p.obrigacao && ['aberto', 'validado', 'cancelado'].includes(p.estado)) recarregarPeriodos().then(render, () => {});
    return novo;
  }
  // Pré-visualização de PDF e imagens antes de validar (abre noutro separador, isolada, e fica registada).
  function bPreLink(id) { const d = R.docs.find((x) => x.id === id); return d && /\.(pdf|png|jpe?g)$/i.test(d.name || '') ? `<a class="btn btn-sm btn-ghost" href="/api/documentos/ficheiro?id=${encodeURIComponent(d.id)}&amp;inline=1" target="_blank" rel="noopener">Pré-visualizar<span class="sr-only"> ${esc(d.name)} (abre noutro separador)</span></a>` : ''; }
  function bDocLink(id) { const d = R.docs.find((x) => x.id === id); return d ? linkFicheiro(d) : '<span class="muted">Documento fora da sua carteira</span>'; }
  // Mensagem depois de navegar ou redesenhar (render limpa as notificações).
  function bAvisar(msg, destino) {
    if (destino && location.hash !== destino) { window.addEventListener('hashchange', () => toast(msg), { once: true }); location.hash = destino; return; }
    render(); toast(msg);
  }

  function bPedidosReal(q) {
    const sub = 'O envio ao cliente por e-mail é uma ação à parte, com prévia e confirmação (abra o pedido).';
    const novo = bPode() ? btn('Novo pedido', { cls: 'btn-primary', icon: 'i-plus', attrs: 'data-b="pedido-novo"' }) : '';
    if (bDados.estado !== 'pronto') return page('Pedidos de documentos', sub, '', bCarga());
    const porFechar = q.f === 'abertos';
    const est = porFechar ? '' : (B_PEDIDO[q.e] ? q.e : '');
    const meus = R.requests.filter(filtroCarteira);
    const lista = meus.filter((p) => (!q.c || p.client === q.c) && (!est || bEstadoPedido(p) === est) && (!porFechar || ['aberto', 'recebido'].includes(p.estado)) && (q.at !== '1' || bAtrasado(p)))
      .sort((a, b) => (bAtrasado(b) - bAtrasado(a)) || (a.due - b.due));
    if (q.new && bPode()) setTimeout(() => bNovoPedido(q.new === '1' ? '' : q.new, q.ob || ''), 0);
    const kpi = (cls, label, n, href) => `<a class="kpi ${cls}${n ? '' : ' zero'}" href="${esc(href)}"><div class="k-label">${label}</div><div class="k-value">${n}</div></a>`;
    const kpis = `<div class="kpis">${kpi('', 'Abertos', meus.filter((p) => p.estado === 'aberto').length, url('s18-pedidos-documentos', { e: 'aberto' }))}${kpi('alert', 'Atrasados', meus.filter(bAtrasado).length, url('s18-pedidos-documentos', { e: 'aberto', at: '1' }))}${kpi('missing', 'Por validar', meus.filter((p) => p.estado === 'recebido').length, url('s18-pedidos-documentos', { e: 'recebido' }))}${kpi('', 'Validados', meus.filter((p) => p.estado === 'validado').length, url('s18-pedidos-documentos', { e: 'validado' }))}</div>`;
    const chip = q.f === 'abertos' ? `<div class="filter-chip mt-4" role="status">${ic('i-funnel', 'i-sm')}Filtro do painel: pedidos abertos e recebidos por validar <a href="#/s18-pedidos-documentos">Remover filtro</a> <a href="#/s03-dashboard">Voltar ao painel</a></div>` : '';
    const filtrado = !!(est || porFechar || q.c || q.at === '1');
    const filtros = `<form class="doc-filtros" data-b-filtros aria-label="Filtros dos pedidos"><label class="field">Estado<select class="select" name="e"><option value="">Todos os estados</option>${opcoes(Object.entries(B_PEDIDO).map(([k, v]) => [k, v[0]]), est)}</select></label><label class="field">Cliente<select class="select" name="c"><option value="">Todos os clientes</option>${opcoes(carteiraVisivel().map((x) => [x.id, x.name]), q.c || '')}</select></label><label class="check"><input type="checkbox" name="at" value="1"${q.at === '1' ? ' checked' : ''}> Só atrasados</label>${filtrado ? link('#/s18-pedidos-documentos', 'Limpar filtros', 'btn-ghost') : ''}</form>`;
    const tabela = table([
      { h: 'Pedido', cls: 'col-larga', f: (p) => `<span class="txt-2" title="${esc(p.title)}">${esc(p.title)}</span>${p.descricao ? `<div class="sub" title="${esc(p.descricao)}">${esc(p.descricao.length > 120 ? p.descricao.slice(0, 120) + '…' : p.descricao)}</div>` : ''}` },
      { h: 'Cliente', f: (p) => C(p.client) ? clientLink(C(p.client)) : '' },
      { h: 'Obrigação ligada', f: (p) => { const obr = p.obrigacao && bLerObrigacao(p.obrigacao); return obr ? `<a href="${esc(url('s09-detalhe-obrigacao', obr))}">${esc(bNomeObrigacao(p.obrigacao))}</a><div class="sub">${['validado', 'cancelado'].includes(p.estado) ? 'Impedimento fechado' : 'Com impedimento · Documentos'}</div>` : '<span class="muted">Sem ligação</span>'; } },
      { h: 'Prazo', f: (p) => fmtD(p.due) },
      { h: 'Estado', f: bTomPedido },
      { h: 'Documentos', f: (p) => String(p.documentos.length), cls: 'num' },
      { h: '<span class="sr-only">Ações</span>', f: (p) => btn('Abrir', { cls: 'btn-sm', attrs: `data-b="pedido-ver" data-id="${esc(p.id)}" aria-label="Abrir pedido ${esc(p.title)}"` }) }
    ], lista, { label: 'Pedidos de documentos', ...(meus.length && filtrado ? { emptyActions: link('#/s18-pedidos-documentos', 'Limpar filtros') } : { emptyIcon: 'i-inbox', emptyTitle: 'Ainda não há pedidos de documentos', empty: 'Registe o que falta receber de cada cliente e acompanhe o prazo.', emptyActions: novo }) });
    return page('Pedidos de documentos', sub, novo, kpis + chip + superficie(filtros, tabela) + barraMais('pedidos', R.requests.length + ' pedidos'));
  }

  function bNovoPedido(cid, ob) {
    if (!bPode()) { toast('O seu perfil só consulta pedidos de documentos.', { error: true }); return; }
    const clientes = carteiraVisivel();
    if (!clientes.length) { toast('Não há clientes na sua carteira.', { error: true }); return; }
    const prazo = new Date(R.TODAY); prazo.setDate(prazo.getDate() + 7);
    openLayer('drawer', 'Novo pedido de documentos', `<form id="b-pedido-novo" data-b-form="pedido-novo" novalidate>
      <div class="field"><label for="bp-c">Cliente</label><select class="select" id="bp-c" name="cliente" required><option value="">Selecione o cliente</option>${opcoes(clientes.map((x) => [x.id, x.name]), cid || '')}</select></div>
      <div class="field"><label for="bp-o">Obrigação (opcional)</label><select class="select" id="bp-o" name="obrigacao">${bOpcoesObrigacao(cid, ob)}</select></div>
      <div class="field"><label for="bp-t">Título</label><input class="input" id="bp-t" name="titulo" maxlength="160" value="${esc(ob ? 'Documentos para ' + bNomeObrigacao(ob) : '')}" required></div>
      <div class="field"><label for="bp-d">Descrição (opcional)</label><textarea class="input" id="bp-d" name="descricao" maxlength="2000" rows="4"></textarea></div>
      <div class="field"><label for="bp-p">Prazo</label><input class="input" id="bp-p" name="prazo" type="date" value="${diaIso(prazo)}" required></div>
      <div class="alert a-info">${ic('i-info')}<p>O pedido fica registado no ERP e nada é enviado ao cliente. Para avisar por e-mail, abra o pedido e use "Enviar pedido por e-mail" (com prévia e confirmação).</p></div>
      <p role="alert" class="err" data-b-erro></p></form>`,
      `${btn('Cancelar', { action: 'close-layer' })}<button type="submit" form="b-pedido-novo" class="btn btn-primary">Criar pedido</button>`);
    // O clique que abriu a gaveta devolvia o foco ao botão (RD-QA-01 D-3).
    setTimeout(() => $(ob ? '#bp-t' : '#bp-c')?.focus(), 0);
    // Outro cliente, outras obrigações: a ligação anterior deixa de servir.
    $('#bp-c').addEventListener('change', (e) => { $('#bp-o').innerHTML = bOpcoesObrigacao(e.target.value, ''); if ($('#bp-t').value.startsWith('Documentos para ')) $('#bp-t').value = ''; });
    $('#bp-o').addEventListener('change', (e) => { const t = $('#bp-t'); if (!t.value || t.value.startsWith('Documentos para ')) t.value = e.target.value ? 'Documentos para ' + bNomeObrigacao(e.target.value) : ''; });
  }
  // O id da obrigação é ano-mês(0 a 11)-cliente-regra (worker/obrigacoes.mjs).
  function bLerObrigacao(id) { const r = /^(\d{4})-(\d{1,2})-(.+)-([a-z0-9]+)$/.exec(id || ''); return r && OB(r[4]) ? { y: Number(r[1]), m: Number(r[2]), c: r[3], o: r[4] } : null; }
  function bNomeObrigacao(id) { const x = bLerObrigacao(id); return x ? OB(x.o).name + ', ' + MONTHS[x.m].toLowerCase() + ' de ' + x.y : ''; }
  // Obrigações por entregar do cliente nos meses de trabalho, mais a que veio do ecrã de origem.
  function bOpcoesObrigacao(cid, ob) {
    const ids = !cid ? [] : refPeriodos().flatMap(([y, m]) => aSemFecho(periodo(y, m)).filter((r) => r.client.id === cid)
      .flatMap((r) => Object.entries(r.cells).filter(([, x]) => x.due && !['su', 'ok', 'na'].includes(x.st)).map(([o]) => aObrId({ y, m, c: cid, o }))));
    if (ob && !ids.includes(ob)) ids.unshift(ob);
    return '<option value="">' + (cid ? 'Sem obrigação ligada' : 'Selecione primeiro o cliente') + '</option>' + opcoes(ids.map((id) => [id, bNomeObrigacao(id)]), ob || '');
  }
  function bPedidosLigados(y, m, cid, oid, cell) {
    if (!app.real || !cell.due || !allowed('s18-pedidos-documentos')) return '';
    const id = aObrId({ y, m, c: cid, o: oid }), lista = R.requests.filter((p) => p.obrigacao === id);
    const novo = bPode() && !['su', 'ok', 'na'].includes(cell.st) ? btn('Pedir documentos', { cls: 'btn-sm', icon: 'i-plus', attrs: `data-b="pedido-novo" data-c="${esc(cid)}" data-ob="${esc(id)}"` }) : '';
    return panel('Pedidos de documentos', lista.length ? `<ul class="checklist">${lista.map((p) => `<li>${bTomPedido(p)}<span style="flex:1"><button type="button" class="btn btn-ghost btn-sm" data-b="pedido-ver" data-id="${esc(p.id)}">${esc(p.title)}</button><span class="sub"> Prazo: ${fmtD(p.due)}</span></span></li>`).join('')}</ul>` : '<p class="muted">Sem pedidos ligados a esta obrigação.</p>', novo);
  }

  function bVerPedido(id) {
    const p = R.requests.find((x) => x.id === id);
    if (!p) { toast('Pedido indisponível.', { error: true }); return; }
    openLayer('drawer', p.title, bPedidoCorpo(p), btn('Fechar', { action: 'close-layer' }));
  }
  // Pedido aberto no painel de O meu trabalho: depois de ligar ou carregar, fica ali e não abre a gaveta por cima.
  const bNoPosto = (id) => !!$(`[data-posto-pedido="${CSS.escape(id)}"]`);
  // Corpo do pedido (dados, documentos e ações): a gaveta e o posto de trabalho usam o mesmo.
  function bPedidoCorpo(p) {
    const pode = app.real && podeP('pedidos.editar'), aceita = ['aberto', 'recebido'].includes(p.estado);
    const ligados = new Set(p.documentos.map((d) => d.documento));
    const livres = R.docs.filter((d) => d.client === p.client && !ligados.has(d.id));
    const docs = p.documentos.length ? `<ul class="checklist">${p.documentos.map((d) => `<li>${ic('i-file', 'i-sm')}<span style="min-width:0;overflow-wrap:anywhere">${bDocLink(d.documento)}</span>${bPreLink(d.documento)}<span class="spacer"></span><span class="muted">${d.origem === 'portal' ? 'Portal' : 'Equipa'}, ${fmtD(new Date(d.em))}</span></li>`).join('')}</ul>` : '<p class="muted">Ainda sem documentos.</p>';
    const carregar = pode && aceita ? `<form data-b-form="pedido-carregar" data-id="${esc(p.id)}" class="mt-4"><div class="field"><label for="bp-f">Carregar ficheiro para este pedido</label><input class="input" id="bp-f" type="file" name="ficheiro" required accept=".pdf,.png,.jpg,.jpeg,.xls,.xlsx,.docx,.csv,.xml"><span class="sub">Até 15 MB. Fica no cliente do pedido; um nome na convenção indica a pasta e o período.</span></div><button class="btn btn-sm" type="submit">${ic('i-upload')}Carregar e ligar</button></form>` : '';
    const ligar = pode && aceita && livres.length ? `<form data-b-form="pedido-ligar" data-id="${esc(p.id)}" class="mt-4"><div class="field"><label for="bp-l">Ligar documento já carregado</label><select class="select" id="bp-l" name="documento">${opcoes(livres.map((d) => [d.id, d.name]), '')}</select></div><button class="btn btn-sm" type="submit">Ligar documento</button></form>` : '';
    // D4: validar só com documentos; sem eles, a ação explícita Concluir sem anexo.
    const prox = pode ? B_PROXIMOS[p.estado].filter(([e]) => e !== 'validado' || p.documentos.length) : [];
    const semAnexo = pode && aceita && !p.documentos.length ? `<form data-b-form="pedido-sem-anexo" data-id="${esc(p.id)}" class="mt-4"><div class="field"><label for="bp-sa">Nota para concluir sem anexo (opcional)</label><textarea class="input" id="bp-sa" name="motivo" maxlength="500" rows="2"></textarea><span class="sub">O pedido fica como "Concluído sem anexo" e a ação é registada na auditoria.</span></div><button class="btn btn-sm" type="submit">Concluir sem anexo</button></form>` : '';
    const estado = prox.length ? `<form data-b-form="pedido-estado" data-id="${esc(p.id)}" class="mt-4">${prox.some(([e]) => e === 'aberto') ? `<div class="field"><label for="bp-m">Motivo (obrigatório para rejeitar ou reabrir)</label><textarea class="input" id="bp-m" name="motivo" maxlength="500" rows="2"></textarea></div>` : ''}<div class="lead-acoes">${prox.map(([e, l]) => `<button class="btn btn-sm${['validado', 'recebido'].includes(e) ? ' btn-primary' : ''}" type="submit" name="estado" value="${e}">${esc(l)}</button>`).join('')}</div></form>` : '';
    const c = C(p.client), obr = bLerObrigacao(p.obrigacao);
    const emailBtn = app.real && podeP('pedidos.criar') && p.estado === 'aberto' ? `<button type="button" class="btn btn-sm mt-4" data-b-email="${esc(p.id)}">${ic('i-inbox', 'i-sm')}Enviar pedido por e-mail…</button>` : '';

    return `<dl class="dl"><dt>Cliente</dt><dd>${c ? clientLink(c) : ''}</dd>${obr ? `<dt>Obrigação</dt><dd><a href="${esc(url('s09-detalhe-obrigacao', obr))}">${esc(bNomeObrigacao(p.obrigacao))}</a></dd>` : ''}<dt>Prazo</dt><dd>${fmtD(p.due)}</dd><dt>Estado</dt><dd>${bTomPedido(p)}</dd><dt>Pedido por</dt><dd>${esc(U(p.criadoPor).name)}, ${fmtD(new Date(p.criadoEm))}</dd>${p.descricao ? `<dt>Descrição</dt><dd style="white-space:pre-wrap">${esc(p.descricao)}</dd>` : ''}</dl>
      <h3 class="mt-4">Documentos recebidos</h3>${docs}${emailBtn}${carregar}${ligar}${estado}${semAnexo}<p role="alert" class="err" data-b-erro></p>`;
  }

  function bPedidosFicha(cid) {
    const lista = R.requests.filter((p) => p.client === cid && ['aberto', 'recebido'].includes(p.estado)).sort((a, b) => a.due - b.due);
    if (bDados.estado !== 'pronto') return bCarga();
    return `<ul class="fc-tk fc-pedidos">${lista.length ? lista.map((p) => `<li><button type="button" class="btn btn-ghost btn-sm" data-b="pedido-ver" data-id="${esc(p.id)}" title="${esc(p.title)}">${esc(p.title)}</button>${bTomPedido(p)}<span class="d">${fmtDs(p.due)}</span></li>`).join('') : `<li class="li-vazia">${vazio('i-inbox', 'Sem pedidos em aberto', 'Os pedidos a este cliente aparecem aqui até serem validados.')}</li>`}</ul>`;
  }

  function ajustarCanalComunicacao() {
    const tipo = document.getElementById('bk-tipo'), canal = document.getElementById('bk-canal');
    if (tipo && canal) canal.disabled = tipo.value === 'nota';
  }
  document.addEventListener('change', e => { if (e.target.id === 'bk-tipo') ajustarCanalComunicacao(); });
  async function configurarEdicaoLeads() {
    if (!['SG','AD'].includes(app.perfil)) return;
    try {
      const dados = await pedir('leads', {acao:'configuracao'});
      openLayer('drawer', 'Autorizar edição de leads',
        '<p>A atribuição define os leads que cada pessoa consulta. Esta autorização permite editar apenas os seus leads. Não concede acesso aos leads de outras pessoas. Administradores editam sem esta autorização.</p>' +
        dados.utilizadores.map(u => `<form data-lead-permissao class="panel-body"><h3>${esc(u.nome)} (${esc(u.perfil)})</h3><input type="hidden" name="utilizador" value="${esc(u.id)}"><label class="check"><input type="checkbox" name="permitir" ${u.permitir ? 'checked' : ''}> Permitir editar os seus leads</label><p role="alert" data-feedback></p><button class="btn" type="submit">Guardar autorização</button></form>`).join(''), btn('Fechar', {action:'close-layer'}), () => {
          document.querySelectorAll('[data-lead-permissao]').forEach(form => form.addEventListener('submit',async e => {
            e.preventDefault(); const bot=form.querySelector('button'), msg=form.querySelector('[data-feedback]'); bot.disabled=true; msg.textContent='';
            try { await pedir('leads',{acao:'permissao',utilizador:form.elements.utilizador.value,permitir:form.elements.permitir.checked}); msg.textContent='Autorização guardada.'; }
            catch(x) { msg.textContent=x.message; } finally { bot.disabled=false; }
          }));
        });
    } catch(x) { toast(x.message,{error:true}); }
  }
  function bComunicacaoTab(c) {
    const cab = '<h2 class="sr-only">Comunicação</h2><p class="muted">O histórico do CRM depende do seu acesso ao lead de origem, mesmo depois da conversão em empresa.</p>';
    if (!app.real) return cab + '<div class="panel"><div class="panel-body"><p class="muted">O registo de comunicação está disponível na versão ligada ao servidor.</p></div></div>';
    if (bDados.estado !== 'pronto') return cab + bCarga();
    const lista = bContactosDe(c.id).slice().sort((a, b) => b.em - a.em);
    const pedidos = R.requests.filter((p) => p.client === c.id);
    const form = app.real && podeP('comunicacao.criar') ? `<form data-b-form="contacto-novo" data-c="${esc(c.id)}" novalidate>
      <div class="grid g-2"><div class="field"><label for="bk-canal">Canal</label><select class="select" id="bk-canal" name="canal" disabled>${opcoes(Object.entries(B_CANAIS), 'telefone')}</select></div>
      <div class="field"><label for="bk-tipo">Tipo de registo</label><select class="select" id="bk-tipo" name="tipo">${opcoes(Object.entries(B_TIPOS).filter(([k]) => k !== 'contacto'), 'nota')}</select></div></div>
      <div class="field"><label for="bk-ass">Assunto</label><input class="input" id="bk-ass" name="assunto" maxlength="160" required></div>
      <div class="field"><label for="bk-nota">Texto (opcional)</label><textarea class="input" id="bk-nota" name="nota" maxlength="4000" rows="3"></textarea></div>
      ${pedidos.length ? `<div class="field"><label for="bk-ped">Pedido de documentos relacionado (opcional)</label><select class="select" id="bk-ped" name="pedido"><option value="">Nenhum</option>${opcoes(pedidos.map((p) => [p.id, p.title]), '')}</select></div>` : ''}
      <p class="sub">Notas e conversas ficam resolvidas ao guardar. Uma solicitação fica em aberto até ser tratada.</p>
      <p role="alert" class="err" data-b-erro></p><button class="btn btn-primary" type="submit">Registar</button></form>` : '<p class="muted">O seu perfil só consulta a comunicação.</p>';
    const item = (k) => {
      const [rot, t] = B_ESTADOS_K[k.estado] || [k.estado, 'neutral'];
      const ped = k.pedido ? R.requests.find((p) => p.id === k.pedido) : null;
      const mudar = app.real && podeP('comunicacao.editar') ? `<form data-b-form="contacto-estado" data-id="${esc(k.id)}" class="lead-acoes"><label class="sr-only" for="bk-e-${esc(k.id)}">Estado de ${esc(k.assunto)}</label><select class="select" id="bk-e-${esc(k.id)}" name="estado" style="width:auto">${opcoes(Object.entries(B_ESTADOS_K).map(([v, [l]]) => [v, l]), k.estado)}</select><button class="btn btn-sm" type="submit">Atualizar estado</button></form>` : '';
      return `<li class="bk-item"><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><b>${esc(k.assunto)}</b>${tone(rot, t)}</div><div class="sub">${esc(dataEvento({ at: k.em }))}, ${esc(U(k.autor).name)}, ${esc(B_CANAIS[k.canal] || k.canal)}, ${esc(B_TIPOS[k.categoria === 'legado' || !k.categoria ? k.tipo : k.categoria] || k.tipo)}${ped ? ', pedido: ' + esc(ped.title) : ''}</div>${k.nota ? `<p style="white-space:pre-wrap;margin:6px 0 0">${esc(k.nota)}</p>` : ''}${mudar}</li>`;
    };
    const hist = lista.length ? `<ul class="bk-lista">${lista.map(item).join('')}</ul>${bFichaNota(c.id)}` : vazio('i-msg', 'Ainda não há contactos registados', podeP('comunicacao.criar') ? 'Registe o primeiro no formulário Registo rápido.' : 'Os contactos com este cliente aparecem aqui.');
    return cab + `<div class="fc-grelha oito-quatro">${panel('Histórico de comunicação', hist, '<span class="muted">Registo interno: nada é enviado ao cliente</span>')}${panel('Registo rápido', form)}</div>`;
  }

  // Entradas do histórico da ficha além das obrigações: pedidos, documentos e comunicação.
  function bHistorico(cid) {
    const out = [];
    for (const l of (R.leads || []).filter(l => l.cliente === cid)) {
      for (const n of l.notas || []) out.push({em:new Date(n.em),t:'Nota do lead: '+n.corpo,a:n.autor});
      for (const n of l.registos || []) out.push({em:new Date(n.criado_em),t:(n.tipo === 'conversa' ? 'Conversa simulada do lead (sem envio): ' : 'Evento do lead: ')+n.corpo,a:U(n.autor).name});
    }
    for (const p of R.requests.filter((x) => x.client === cid)) {
      out.push({ em: new Date(p.criadoEm), t: 'Pedido de documentos criado: ' + p.title, a: U(p.criadoPor).name });
      for (const d of p.documentos) out.push({ em: new Date(d.em), t: 'Documento recebido para o pedido: ' + p.title, a: d.origem === 'portal' ? 'Portal do cliente' : 'Equipa' });
    }
    // F-E: validação/receção de pedidos, tarefas criadas e horas registadas também contam para o histórico do cliente.
    for (const p of R.requests.filter((x) => x.client === cid && x.estado && x.estado !== 'aberto' && x.atualizadoEm && x.atualizadoEm !== x.criadoEm)) {
      const [verbo] = { recebido: ['Pedido recebido'], validado: ['Pedido validado'], cancelado: ['Pedido cancelado'] }[p.estado] || ['Pedido atualizado'];
      out.push({ em: new Date(p.atualizadoEm), t: verbo + ': ' + p.title, a: 'Equipa' });
    }
    for (const t of (fluxo.tarefas || []).filter((x) => x.client === cid && x.criadaEm)) out.push({ em: new Date(t.criadaEm), t: 'Tarefa criada: ' + t.title + ' (prazo ' + fmtD(dia(t.due)) + ')', a: U(t.author).name });
    // RC2: edição ou mudança de estado de tarefa (a data vem da última atualização gravada).
    for (const t of (fluxo.tarefas || []).filter((x) => x.client === cid && x.atualizadaEm && x.criadaEm && x.atualizadaEm > x.criadaEm)) out.push({ em: new Date(t.atualizadaEm), t: 'Tarefa atualizada: ' + t.title + ' (' + String(t.col).toLowerCase() + ', prazo ' + fmtD(dia(t.due)) + ')', a: 'Equipa' });
    for (const h of R.hours.filter((x) => x.client === cid)) out.push({ em: h.registadoEm ? new Date(h.registadoEm) : h.date, t: 'Horas registadas: ' + fmtHM(h.seconds) + (h.note ? ' · ' + h.note : ''), a: U(h.user).name });
    for (const d of R.docs.filter((x) => x.client === cid)) out.push({ em: new Date(d.at), t: 'Documento carregado: ' + d.name, a: U(d.by).name });
    for (const k of bContactosDe(cid)) out.push({ em: new Date(k.em), t: (B_TIPOS[k.categoria === 'legado' || !k.categoria ? k.tipo : k.categoria] || 'Contacto') + ' por ' + (B_CANAIS[k.canal] || k.canal).toLowerCase() + ': ' + k.assunto + ' (' + (B_ESTADOS_K[k.estado]?.[0] || k.estado).toLowerCase() + ')', a: U(k.autor).name });
    return out;
  }

  // Campo obrigatório vazio: diz qual é, marca-o e leva-lhe o foco, igual em todos os formulários.
  function marcarInvalido(el) {
    el.setAttribute('aria-invalid', 'true'); el.focus();
    el.addEventListener('input', () => el.removeAttribute('aria-invalid'), { once: true });
  }
  document.addEventListener('submit', (e) => {
    const form = e.target; if (!form.noValidate) return;
    const vazio = [...form.elements].find((el) => el.required && !el.disabled && !String(el.value || '').trim());
    const caixa = vazio && form.querySelector('[role="alert"]'); if (!caixa) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const rot = (vazio.labels?.[0]?.firstChild?.textContent || vazio.getAttribute('aria-label') || '').replace(/\(obrigatório\)/, '').trim();
    caixa.hidden = false; caixa.style.display = ''; caixa.textContent = rot ? 'Preencha o campo «' + rot + '».' : 'Preencha o campo em falta.';
    marcarInvalido(vazio);
  }, true);
  function baixarCsv(nome, linhas) {
    // Fórmulas em folhas de cálculo: prefixo ' em células que começam por = + - @ e não são só números (telefones mantêm-se).
    const csv = UI.csvDeLinhas(linhas);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = nome;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  // Uma linha por obrigação aplicável, com os filtros e as colunas que estão no ecrã.
  function bExportarMapa() {
    const f = app.map; const linhas = [];
    for (const r of mapRows()) for (const o of colunasMapa()) {
      const cell = r.cells[o.id]; if (cell.st === 'na' || !celulaCorresponde(cell)) continue;
      linhas.push([r.client.name, soDigitos(r.client.nif), o.name, ST(cell.shown).label, ST(cell.st).label, fmtD(cell.due), fmtD(cell.internal), U(cell.owner)?.name || '', cell.evid || '']);
    }
    if (!linhas.length) { toast('Não há obrigações para exportar com estes filtros.', { error: true }); return; }
    baixarCsv('mapa-' + f.y + '-' + String(f.m + 1).padStart(2, '0') + '.csv', [['cliente', 'nif', 'obrigação', 'situação', 'estado do trabalho', 'prazo legal', 'prazo interno', 'responsável', 'comprovativo'], ...linhas]);
    toast(`${linhas.length} ${linhas.length > 1 ? 'obrigações exportadas' : 'obrigação exportada'} para CSV.`);
  }
  // CSV gerado no navegador com as colunas do modelo de importação (pode voltar a ser importado).
  function bExportarCarteira() {
    const lista = clientesFiltrados();
    if (!lista.length) { toast('Não há clientes na lista para exportar.', { error: true }); return; }
    const linhas = UI.linhasCarteira(lista, R.users, !!app.real);
    baixarCsv('carteira-clientes-' + diaIso(R.TODAY) + '.csv', linhas);
    toast(`${lista.length} cliente${lista.length > 1 ? 's' : ''} exportado${lista.length > 1 ? 's' : ''} para CSV.`);
  }

  // Cofre: após cancelar a confirmação, o botão volta a pedi-la sem recarregar (RD-QA-01 D-4).
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-cv-confirmar]')) { cvUtilRecusado = false; cvUtilForcar = true; preencherCofre(); } });
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('[data-b]'); if (!a) return;
    if (a.dataset.b === 'cl-exportar') bExportarCarteira();
    else if (a.dataset.b === 'mapa-exportar') bExportarMapa();
    else if (a.dataset.b === 'pedido-novo') bNovoPedido(a.dataset.c || parse().q.c || '', a.dataset.ob || '');
    else if (a.dataset.b === 'pedido-ver') bVerPedido(a.dataset.id);
    else if (a.dataset.b === 'recarregar') { bDados.estado = 'carregando'; bRecarregar(); }
  });
  document.addEventListener('change', (e) => {
    const f = e.target.closest && e.target.closest('[data-b-filtros]'); if (!f) return;
    const d = Object.fromEntries([...new FormData(f)].filter(([, v]) => v));
    location.hash = url('s18-pedidos-documentos', d);
  });
  document.addEventListener('submit', async (e) => {
    const form = e.target.closest && e.target.closest('[data-b-form]'); if (!form) return;
    e.preventDefault();
    const tipo = form.dataset.bForm;
    const caixa = $('[data-b-erro]', form.closest('[role="dialog"], [data-posto-pedido]') || form);
    const botoes = $$('button[type="submit"]', form).concat(form.id ? $$(`button[form="${form.id}"]`) : []);
    const erro = (m) => { if (caixa) caixa.textContent = m; };
    erro(''); botoes.forEach((b) => { b.disabled = true; });
    try {
      if (tipo === 'pedido-novo') {
        const b = Object.fromEntries(new FormData(form));
        if (!b.titulo.trim()) throw new Error('Indique o título do pedido.');
        if (!b.prazo) throw new Error('Indique o prazo.');
        const { pedido } = await pedir('pedidos', { acao: 'criar', cliente: b.cliente, titulo: b.titulo, descricao: b.descricao, prazo: b.prazo, ...(b.obrigacao ? { obrigacao: b.obrigacao } : {}) });
        bGuardarPedido(pedido); closeLayer(true);
        const { slug, q } = parse();
        bAvisar('Pedido criado.', slug === 's18-pedidos-documentos' && q.new ? url('s18-pedidos-documentos', { c: pedido.cliente }) : '');
      } else if (tipo === 'pedido-estado') {
        const p = R.requests.find((x) => x.id === form.dataset.id);
        const estado = e.submitter?.value;
        const motivo = form.elements.motivo?.value || '';
        if (estado === 'aberto' && !motivo.trim()) throw new Error('Indique o motivo para rejeitar ou reabrir o pedido.');
        const { pedido } = await pedir('pedidos', { acao: 'estado', id: p.id, estado, versao: p.versao, ...(estado === 'aberto' ? { motivo } : {}) });
        bGuardarPedido(pedido);
        bAvisar(estado === 'aberto' ? (p.estado === 'recebido' ? 'Documentos rejeitados. O pedido voltou a ficar aberto, com o motivo registado.' : 'Pedido reaberto, com o motivo registado.') : 'Pedido ' + B_PEDIDO[pedido.estado][0].toLowerCase() + '.');
      } else if (tipo === 'pedido-sem-anexo') {
        const p = R.requests.find((x) => x.id === form.dataset.id);
        const { pedido } = await pedir('pedidos', { acao: 'sem_anexo', id: p.id, versao: p.versao, motivo: form.elements.motivo?.value || '' });
        bGuardarPedido(pedido);
        bAvisar('Pedido concluído sem anexo.');
      } else if (tipo === 'pedido-ligar') {
        const p = R.requests.find((x) => x.id === form.dataset.id);
        const { pedido } = await pedir('pedidos', { acao: 'ligar', id: p.id, documento: form.elements.documento.value, versao: p.versao });
        bGuardarPedido(pedido); render(); if (!bNoPosto(pedido.id)) bVerPedido(pedido.id); toast('Documento ligado ao pedido.');
      } else if (tipo === 'pedido-carregar') {
        const file = form.elements.ficheiro.files[0];
        if (!file) throw new Error('Escolha um ficheiro.');
        if (file.size > 15 * 1024 * 1024) throw new Error('Ficheiro acima de 15 MB.');
        const res = await pedidoEquipa('/api/documentos/carregar', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Nome': encodeURIComponent(file.name), 'X-Pedido': form.dataset.id }, body: file });
        const d = await res.json();
        if (!res.ok) throw Object.assign(new Error(d.erro), { status: res.status });
        R.docs.unshift(d.documento); bGuardarPedido(d.pedido); render(); if (!bNoPosto(d.pedido.id)) bVerPedido(d.pedido.id); toast('Documento carregado e ligado ao pedido.');
      } else if (tipo === 'contacto-novo') {
        const b = Object.fromEntries(new FormData(form));
        if (!b.assunto.trim()) throw new Error('Indique o assunto.');
        const { contacto } = await pedir('contactos', { acao: 'criar', cliente: form.dataset.c, canal: b.tipo === 'nota' ? 'outro' : b.canal, tipo: b.tipo, assunto: b.assunto, nota: b.nota, ...(b.pedido ? { pedido: b.pedido } : {}) });
        bDados.contactos.unshift(contacto);
        bAvisar('Registo guardado.');
      } else if (tipo === 'contacto-estado') {
        const k = bDados.contactos.find((x) => x.id === form.dataset.id);
        const { contacto } = await pedir('contactos', { acao: 'estado', id: k.id, estado: form.elements.estado.value, versao: k.versao });
        bDados.contactos = bDados.contactos.map((x) => x.id === contacto.id ? contacto : x);
        bAvisar('Estado atualizado.');
      }
    } catch (x) {
      botoes.forEach((b) => { b.disabled = false; });
      // Erros do servidor e da validação local têm mensagem própria; falhas de rede não.
      const msg = x.status || x.constructor === Error ? x.message : 'Servidor indisponível. Tente novamente.';
      // Versão antiga: recarrega os dados e explica.
      if (x.status === 409) { await bRecarregar(); toast(msg, { error: true }); return; }
      if (caixa && document.contains(caixa)) erro(msg); else toast(msg, { error: true });
    }
  });
  /* A: tarefas reais, cronómetro no servidor, horas e pendências (RD-MVP-01, Agente A) */
  const A_ESTADOS = ['A fazer', 'Em curso', 'Concluída'];
  const aTom = (col) => col === 'Concluída' ? 'success' : col === 'Em curso' ? 'info' : 'neutral';
  const aObrId = (o) => o ? `${o.y}-${o.m}-${o.c}-${o.o}` : '';
  const aObrRotulo = (o) => o ? `${OB(o.o)?.short || o.o} de ${MONTHS[o.m].toLowerCase()} de ${o.y}` : '';
  const aObrLink = (o) => o ? `<a href="${esc(url('s06-ficha-cliente', { id: o.c, tab: 'obrigacoes', y: o.y, m: o.m }))}">${esc(aObrRotulo(o))}</a>` : '';
  const aDur = (s) => s ? fmtHM(s) : '0 h 00 min';
  const aAtrasada = (t) => t.col !== 'Concluída' && t.due < R.TODAY;
  // O prazo interno "fecho" pertence ao Fecho mensal, retirado do MVP: fica fora da agenda, painel e trabalho em modo real.
  const aSemFecho = (rows) => app.real ? rows.map((r) => ({ ...r, cells: Object.fromEntries(Object.entries(r.cells).filter(([o]) => o !== 'fecho')) })) : rows;
  Object.assign(NOMES_ACAO, { 'lead.criado': 'Criou lead', 'lead.estado': 'Mudou estado de lead', 'cofre.pesquisado': 'Pesquisou credenciais', 'utilizador.exigencia_cofre': 'Alterou a exigência de palavra-passe no cofre', 'tarefa.editada': 'Editou tarefa', 'tarefa.estado': 'Mudou estado de tarefa', 'horas.corrigidas': 'Corrigiu horas', 'cronometro.iniciado': 'Iniciou cronómetro', 'cronometro.descartado': 'Descartou cronómetro' });

  // Cronómetro: o servidor guarda e conta; aqui só se mostra o tempo desde a última resposta.
  const aCrono = { estado: null, recebido: 0, ocupado: false };
  const aSel = { client: '', activity: 'Lançamentos', task: '' };
  const aPodeCronometrar = () => app.real && podeP('horas.registar');
  const aCronoSeg = () => { const c = aCrono.estado; return c ? c.seconds + (c.running ? Math.max(0, Math.floor((Date.now() - aCrono.recebido) / 1000)) : 0) : 0; };
  const aDefinirCrono = (c) => { aCrono.estado = c || null; if (c) { aSel.client = c.client || ''; aSel.task = c.task || ''; aSel.activity = c.activity; } aCrono.recebido = Date.now(); };
  async function aCarregarCrono() { try { aDefinirCrono((await pedir('cronometro')).cronometro); } catch { aDefinirCrono(null); } }
  // As listas rolam dentro do ecrã: guarda a posição de cada uma e devolve a função que a repõe.
  const LISTAS_FIXAS = '#conteudo .table-wrap, #conteudo .table-scroll, #conteudo .k-col, #conteudo .cv-grupos, #conteudo .rf-grupos, #conteudo .cl-card, #conteudo .fc-body, #conteudo > .g-main-side, #conteudo .agenda';
  function posicoesListas() {
    const tops = $$(LISTAS_FIXAS).map((el) => el.scrollTop);
    return () => $$(LISTAS_FIXAS).forEach((el, i) => { if (tops[i]) el.scrollTop = tops[i]; });
  }
  /* Listas em páginas (RD-UX-08): no computador, cada lista mostra as linhas que cabem no seu quadro e o resto fica em páginas.
     Nada é cortado: se nem duas linhas couberem, a lista volta a rolar por dentro. */
  const ECRA_FIXO = window.matchMedia('(min-width: 1180px)');
  const PG_LISTAS = [
    ['#conteudo .table-wrap, #conteudo .cl-card, #conteudo .fc-tw, #conteudo .painel-grelha.duas .table-scroll, #conteudo .cv-registo[open]', 'tbody > tr'],
    ['#conteudo .k-col', '.k-card'], ['#conteudo .cv-grupos', '.cv-grupo'], ['#conteudo .rf-grupos', '.rf-grupo'],
    ['#conteudo .fc-body :is(ul.fc-tk, ul.fc-ob, ul.fc-al, ul.cv-lista, ul.bk-lista, ol.timeline)', ':scope > li'],
    ['#conteudo > .g-main-side .timeline', ':scope > li'],
  ];
  const pgPagina = new Map(); let pgCaixas = [];
  const pgChave = (tipo, i) => location.hash + '|' + tipo + '|' + i;
  // Esquece as páginas de todas as pesquisas deste ecrã: os filtros vivem no endereço e repetir um não pode abrir a meio.
  function pgRepor() { const ecra = (h) => h.split(/[?|]/)[0]; for (const k of [...pgPagina.keys()]) if (ecra(k) === ecra(location.hash)) pgPagina.delete(k); }
  function pgNav(box) {
    const nav = document.createElement('nav'); nav.className = 'pager pg-auto'; nav.setAttribute('aria-label', 'Paginação da lista');
    nav.innerHTML = `<span role="status"></span><span class="pages"><button type="button" data-pg="-1" aria-label="Página anterior">${ic('i-left', 'i-sm')}</button><button type="button" data-pg="1" aria-label="Página seguinte">${ic('i-right', 'i-sm')}</button></span>`;
    const pe = box.closest('.bc')?.querySelector('.bc-pe') || (box.matches('[data-acomp] .panel > .table-wrap') ? box.parentElement : null) || box.closest(':is(.dash, .extra) .card')?.querySelector('.card-foot') || (/^[OU]L$/.test(box.tagName) && box.parentElement.querySelector(':scope > .fc-foot'));
    if (pe) pe.append(nav); else if (/^[OU]L$/.test(box.tagName)) box.after(nav); else box.append(nav);
    return nav;
  }
  function pgLimpar(box) {
    box.style.minHeight = ''; box.querySelectorAll('[data-fora]').forEach((el) => el.removeAttribute('data-fora'));
    const tb = box.querySelector('table[data-pg-larg]');
    if (tb) { tb.removeAttribute('data-pg-larg'); tb.style.tableLayout = ''; tb.querySelectorAll('thead th').forEach((th) => { th.style.width = ''; }); }
  }
  function pgAplicar(box, sel, chave) {
    const antes = box._pg; pgLimpar(box);
    // Superfícies de listagem mostram sempre a contagem em baixo, mesmo com uma só página.
    const conta = box.matches('.table-wrap:not(.vazia), .cl-card, .cv-grupos:not(.vazia), .rf-grupos') && !box.closest('.fc-body, .cv-registo, .modal, [data-doc-previa], #c1-cargo') && !box.querySelector(':scope > .pager:not(.pg-auto)');
    const sair = () => {
      if (!conta || !itens.length) { antes?.nav.remove(); delete box._pg; return; }
      const nav = antes?.nav?.isConnected ? antes.nav : pgNav(box); nav.hidden = false; nav.classList.add('so-conta');
      nav.firstChild.textContent = plural(itens.length, 'registo', 'registos'); box._pg = { nav, itens, ini: [0], chave };
    };
    // Listas com grupos (cofre e regras fiscais): pagina-se por linha, com o cabeçalho do grupo à vista.
    const grupos = box.matches('.cv-grupos, .rf-grupos'), LINHA = '.cv-row, .rf-row';
    const todos = grupos ? $$(sel, box).flatMap((g) => g.open === false ? [g] : $$(LINHA, g)) : $$(sel, box);
    const itens = todos.filter((el) => !el.hidden && el.offsetHeight && !el.matches('.linha-vazia'));
    if (!ECRA_FIXO.matches || itens.length < 2) return sair();
    if (conta) sair(); else if (antes) antes.nav.hidden = true;
    if (box.scrollHeight - box.clientHeight <= 1) return sair();
    const nav = (box._pg || antes)?.nav?.isConnected ? (box._pg || antes).nav : pgNav(box); nav.hidden = false; nav.classList.remove('so-conta'); box.scrollTop = 0;
    const r = itens.map((el) => {
      const b = el.getBoundingClientRect(), g = grupos && el.closest(sel);
      if (!g || g === el) return { t: b.top, b: b.bottom };
      const gb = g.getBoundingClientRect(), irm = $$(LINHA, g);
      return { t: el === irm[0] ? gb.top : b.top - (irm[0].getBoundingClientRect().top - gb.top), b: b.bottom + gb.bottom - irm[irm.length - 1].getBoundingClientRect().bottom };
    });
    const util = box.clientHeight - (box.scrollHeight - (r[r.length - 1].b - r[0].t));
    if (util < r[1].b - r[0].t) return sair();
    const ini = [0];
    r.forEach((x, i) => { if (i > ini[ini.length - 1] && x.b - r[ini[ini.length - 1]].t > util + 0.5) ini.push(i); });
    const tb = box.querySelector('table');
    if (tb) { // Larguras fixas: as colunas não saltam de uma página para a outra.
      const ths = [...tb.querySelectorAll('thead th')], l = ths.map((th) => th.getBoundingClientRect().width);
      ths.forEach((th, i) => { th.style.width = l[i] + 'px'; }); tb.style.tableLayout = 'fixed'; tb.setAttribute('data-pg-larg', '');
    }
    const alt = box.getBoundingClientRect().height;
    const p = Math.min(pgPagina.get(chave) || 0, ini.length - 1), de = ini[p], ate = ini[p + 1] ?? itens.length;
    itens.forEach((el, i) => { if (i < de || i >= ate) el.setAttribute('data-fora', ''); else el.removeAttribute('data-fora'); });
    if (grupos) $$(sel, box).filter((g) => g.open !== false).forEach((g) => { if ($$(LINHA, g).every((x) => x.hasAttribute('data-fora'))) g.setAttribute('data-fora', ''); });
    itens.forEach((el, i) => { if (el.tagName === 'TR' || box.matches('.cl-card')) el.classList.toggle('pg-fim', i >= ate - 3 && i - de >= 3); });
    // Reserva a altura da página mais alta: os botões não saltam e não sobra espaço por baixo.
    if (getComputedStyle(box).flexGrow === '0') box.style.minHeight = alt - Math.max(0, util - Math.max(...ini.map((a, k) => r[(ini[k + 1] ?? itens.length) - 1].b - r[a].t))) + 'px';
    nav.firstChild.textContent = `${de + 1} a ${ate} de ${itens.length}`;
    const [b1, b2] = nav.querySelectorAll('button'); const foco = document.activeElement;
    b1.disabled = p === 0; b2.disabled = p === ini.length - 1;
    if (foco === b1 && b1.disabled) b2.focus({ preventScroll: true }); if (foco === b2 && b2.disabled) b1.focus({ preventScroll: true });
    box._pg = { nav, itens, ini, chave };
    // O mapa usa uma só paragem de Tab: tem de estar numa linha visível.
    if (box.matches('.map-wrap') && !$('.cellbtn[tabindex="0"]', itens[de]?.parentElement)?.offsetHeight) {
      $$('.cellbtn[tabindex="0"]', box).forEach((x) => { x.tabIndex = -1; }); const c = $('.cellbtn', itens[de]); if (c) c.tabIndex = 0;
    }
  }
  const pgObs = new MutationObserver((ms) => { if (ms.some((m) => [...m.addedNodes, ...m.removedNodes].some((n) => n.nodeType === 1))) paginarListas(); });
  function paginarListas() {
    pgObs.disconnect(); pgCaixas = [];
    PG_LISTAS.forEach(([caixa, sel], t) => $$(caixa).filter((b) => !b.parentElement.closest('.cv-registo')).forEach((b, i) => { pgAplicar(b, sel, pgChave(t, i)); if (b._pg) pgCaixas.push([b, sel]); }));
    $$('#conteudo .pg-auto').forEach((n) => { if (!pgCaixas.some(([b]) => b._pg.nav === n)) n.remove(); });
    if ($('#app')) pgObs.observe($('#app'), { childList: true, subtree: true });
  }
  // Vai à página onde está o elemento (teclado no mapa, foco depois de repintar).
  function pgMostrar(el) {
    const x = el?.closest('[data-fora]') && pgCaixas.find(([b]) => b.contains(el)); if (!x) return;
    const { itens, ini, chave } = x[0]._pg; const i = itens.findIndex((it) => it.contains(el)); if (i < 0) return;
    pgPagina.set(chave, ini.filter((a) => a <= i).length - 1); paginarListas();
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pg]');
    if (b) { const x = pgCaixas.find(([c]) => c._pg.nav.contains(b)); if (!x) return; const { chave, ini } = x[0]._pg; pgPagina.set(chave, Math.max(0, Math.min(ini.length - 1, Math.min(pgPagina.get(chave) || 0, ini.length - 1) + Number(b.dataset.pg)))); paginarListas(); return; }
  });
  // Botões, ligações e formulários que filtram ou ordenam: repõe antes de o ecrã se redesenhar.
  const PG_FILTROS = ['fc-tk', 'map-st', 'clear-filters', 'map-remove-filter', 'month', 'month-atual', 'limpar-carteira', 'cl-sort'].map((a) => `#conteudo [data-action="${a}"]`).join() + ', #conteudo .toolbar a, #conteudo .doc-filtros a, #conteudo .mt-resumo a, #conteudo .mt-ambito a, #conteudo .kpis a, #conteudo .filter-chip a';
  document.addEventListener('click', (e) => { if (e.target.closest?.(PG_FILTROS)) { pgRepor(); setTimeout(paginarListas, 0); } }, true);
  document.addEventListener('submit', (e) => { if (e.target.matches?.('#conteudo :is([data-cofre-filtros], [data-auditoria-filtro], [data-bc-form])')) { pgRepor(); setTimeout(paginarListas, 0); } }, true);
  // Pesquisar ou filtrar volta à primeira página; mexer dentro da lista mantém a página.
  for (const ev of ['input', 'change']) document.addEventListener(ev, (e) => { if (!e.target.closest?.('#conteudo') || pgCaixas.some(([b]) => b.contains(e.target))) return; pgRepor(); setTimeout(() => { pgRepor(); paginarListas(); }, 0); }, true);
  document.addEventListener('toggle', (e) => { if (e.target.closest?.('#conteudo')) paginarListas(); }, true);
  window.addEventListener('resize', () => requestAnimationFrame(paginarListas));
  window.addEventListener('load', paginarListas);
  ECRA_FIXO.addEventListener('change', () => clientsTable());
  if ($('#app')) pgObs.observe($('#app'), { childList: true, subtree: true });

  // Repinta sem perder a posição nem o foco do botão usado.
  function aRepintar(foco) {
    const y = window.scrollY; const rolar = posicoesListas(); app.navigated = false; render(); window.scrollTo(0, y); rolar();
    paginarListas(); const el = foco && $(foco); if (el) { pgMostrar(el); el.focus({ preventScroll: true }); }
  }
  function aSomarTarefa(reg, delta) {
    const t = reg?.task && (fluxo.tarefas || []).find((x) => x.id === reg.task);
    if (t) t.seconds = (t.seconds || 0) + delta;
  }
  const aFormularioAMeio = () => $$('#conteudo form :is(input, textarea, select)').some((el) => {
    if (el.type === 'checkbox' || el.type === 'radio') return el.checked !== el.defaultChecked;
    if (el.tagName === 'SELECT') return el.selectedIndex !== Math.max(0, [...el.options].findIndex((o) => o.defaultSelected));
    return el.type === 'file' ? el.files.length > 0 : el.value !== el.defaultValue;
  });
  async function aCronoAcao(acao, extra = {}, foco) {
    if (aCrono.ocupado) return; aCrono.ocupado = true; tmPaint();
    let msg = '', erro = false;
    try {
      const r = await pedir('cronometro', { acao, ...(aCrono.estado ? { versao: aCrono.estado.versao, registo: aCrono.estado.registo } : {}), ...extra });
      aDefinirCrono(r.cronometro);
      if (r.registo) { const todos = r.registos || [r.registo]; for (const x of todos) { R.hours.unshift(paraHora(x)); aSomarTarefa(x, x.seconds); aCacheHoras(paraHora(x)); } msg = 'Tempo registado: ' + fmtHM(todos.reduce((s, x) => s + x.seconds, 0)) + (todos.length > 1 ? ', repartido por ' + todos.length + ' dias.' : '.'); }
      else if (acao === 'descartar') msg = 'Cronómetro descartado. O tempo não foi registado.';
    } catch (x) {
      if (x.status === 404 || x.status === 409) await aCarregarCrono();
      msg = x.status ? x.message : 'Servidor indisponível. Tente novamente.'; erro = true;
    } finally { aCrono.ocupado = false; }
    // Com um formulário a meio, atualiza só os botões do cronómetro: redesenhar apagava o que foi escrito.
    if (aFormularioAMeio()) $$('[data-a-crono-caixa]').forEach((el) => { const t = tarefasVisiveis().find((x) => x.id === el.dataset.aCronoCaixa); if (t) el.outerHTML = aCronoBotoes(t); });
    else aRepintar(foco);
    tmPaint();
    if (msg) { toast(msg, { error: erro }); pipAviso(msg, erro); }
  }
  // Botões do cronómetro de uma tarefa (linha da lista, quadro e detalhe).
  function aCronoBotoes(t) {
    if (!aPodeCronometrar() || !t.persisted) return '';
    const c = aCrono.estado;
    const b = (acao, rot, extra = '') => `<button type="button" class="btn btn-sm${acao === 'iniciar' || acao === 'retomar' ? '' : ' btn-ghost'}" data-a-crono="${acao}" data-tarefa="${esc(t.id)}" ${extra}>${acao === 'iniciar' ? ic('i-clock', 'i-sm') : ''}${esc(rot)}</button>`;
    if (c && c.task === t.id) return `<span class="crono-run" data-a-crono-caixa="${esc(t.id)}"><span class="timer-face on" data-a-face role="timer" aria-live="off">${tmFmt(aCronoSeg() * 1000)}</span> ${c.running ? b('pausar', 'Pausar') : b('retomar', 'Retomar')}${b('finalizar', 'Finalizar')}</span>`;
    return `<span data-a-crono-caixa="${esc(t.id)}">${b('iniciar', 'Cronometrar', c ? `disabled title="Já tem um cronómetro ativo. Finalize-o primeiro." aria-label="Cronometrar ${esc(t.title)} (indisponível: já tem um cronómetro ativo)"` : `aria-label="Cronometrar ${esc(t.title)}"`)}</span>`;
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a-crono]'); if (!b || b.disabled) return;
    const t = tarefasVisiveis().find((x) => x.id === b.dataset.tarefa);
    const acao = b.dataset.aCrono;
    const foco = `[data-a-crono][data-tarefa="${b.dataset.tarefa}"]`;
    if (acao === 'iniciar' && t) aCronoAcao('iniciar', { task: t.id, activity: atividadeDe(t.obr?.o) || 'Outra' }, foco);
    else aCronoAcao(acao, acao === 'finalizar' ? { registo: aCrono.estado?.registo } : {}, foco);
  });
  // Widget do painel e de O meu trabalho em modo real (substitui o cronómetro local do protótipo).
  function aTmPaint() {
    $$('[data-a-face]').forEach((el) => { el.textContent = tmFmt(aCronoSeg() * 1000); }); tempoPintar();
    const face = document.getElementById('tm-face'); if (!face) return;
    const c = aCrono.estado, alvo = $('[data-crono-alvo]');
    if (alvo) { const txt = c ? `<b>${c.client ? esc(C(c.client)?.name || 'Cliente') : 'Interno'}</b>${c.running ? 'Registo em curso' : 'Registo em pausa'}` : '<b>Cronómetro</b>Parado'; if (alvo.dataset.t !== txt) { alvo.dataset.t = txt; alvo.innerHTML = txt; } }
    face.textContent = tmFmt(aCronoSeg() * 1000); face.classList.toggle('on', !!c?.running);
    const est = $('[data-crono-est]'); if (est) { const t = c ? (c.running ? 'Em curso' : 'Em pausa') : ''; if (est.textContent !== t) est.textContent = t; est.classList.toggle('on', !!c?.running); }
    document.querySelector('#tm-toggle span').textContent = c ? (c.running ? 'Pausar' : 'Retomar') : 'Iniciar';
    for (const id of ['tm-save', 'tm-reset']) document.getElementById(id).disabled = !c || aCrono.ocupado;
    const cli = document.getElementById('tm-cli'), act = document.getElementById('tm-act');
    if (cli) { cli.disabled = aCrono.ocupado; if (document.activeElement !== cli) cli.value = c ? (c.client || '') : aSel.client; }
    if (act) { act.disabled = aCrono.ocupado; if (document.activeElement !== act) act.value = c ? c.activity : aSel.activity; }
    const tsk = document.getElementById('tm-task');
    if (tsk) {
      const cliT = c ? (c.client || '') : aSel.client;
      if (tsk.dataset.cli !== cliT) { tsk.dataset.cli = cliT; tsk.innerHTML = cronoOpcoesTarefa(cliT); }
      if (c?.task && !tsk.querySelector(`option[value="${CSS.escape(c.task)}"]`)) { const t = tarefasVisiveis().find((x) => x.id === c.task); tsk.insertAdjacentHTML('beforeend', `<option value="${esc(c.task)}">${esc(t?.title || 'Tarefa')}</option>`); }
      tsk.disabled = aCrono.ocupado; if (document.activeElement !== tsk) tsk.value = c ? (c.task || '') : aSel.task;
    }
    const el = document.getElementById('tm-today'); if (!el) return;
    const tarefa = c?.task && tarefasVisiveis().find((x) => x.id === c.task);
    const d0 = new Date(R.TODAY), d1 = new Date(R.TODAY.getTime() + 86400000 - 1); const s = horasDe(ME(), d0, d1);
    el.textContent = (tarefa ? 'Tarefa: ' + tarefa.title + '. ' : '') + (s ? 'Registado hoje: ' + fmtHM(s) + '.' : 'Nada registado hoje.');
  }
  function aTmClique(acao) {
    const c = aCrono.estado;
    if (acao === 'toggle') return aCronoAcao(c ? (c.running ? 'pausar' : 'retomar') : 'iniciar', c ? {} : { client: aSel.client || null, task: aSel.task || null, activity: aSel.activity }, '#tm-toggle');
    if (acao === 'save' && c) return aCronoAcao('finalizar', { registo: c.registo }, '#tm-toggle');
    if (acao === 'reset' && c) confirmModal('Descartar o tempo do cronómetro', 'O tempo contado nesta sessão não fica registado. Esta ação não pode ser anulada.', 'Descartar tempo', () => aCronoAcao('descartar'), true);
  }

  // Avisos do Painel: pedidos em aberto e acessos a expirar em 30 dias.
  // Conta em R.requests, a lista viva: R.pedidos fica como veio no arranque.
  const aPedidos = () => R.requests.filter((p) => filtroCarteira(p) && p.status !== 'Respondido');
  const aPrazoPedido = (p) => { const v = p.prazo || p.due; return v instanceof Date ? v : v ? dia(String(v).slice(0, 10)) : null; };
  function aAvisosDados() {
    const abertos = aPedidos(), atrasados = abertos.filter((p) => { if (p.status === POR_VALIDAR) return false; const d = aPrazoPedido(p); return d && d < R.TODAY; });
    const limite = new Date(R.TODAY.getTime() + 30 * 86400000);
    const expirar = R.accesses.filter((a) => a.valid && a.valid >= R.TODAY && a.valid <= limite && a.state !== 'revogado' && filtroCarteira(a)).sort((x, y) => x.valid - y.valid);
    return { abertos, atrasados, expirar };
  }
  function aExpirarCard() {
    if (!allowed('s07-cofre-acessos')) return '';
    const { expirar } = aAvisosDados();
    return `<section class="card" aria-labelledby="a-h-exp"><div class="card-head"><span class="ico">${ic('i-key')}</span><div><h2 id="a-h-exp">Acessos a expirar</h2><div class="sub">Próximos 30 dias</div></div><a class="more" href="#/s07-cofre-acessos" aria-label="Ver tudo: acessos">Ver tudo →</a></div>
      ${expirar.length ? `<ul class="od-lista od-prazos rola">${expirar.map((a) => `<li><span class="when">${dataCurta(a.valid)}</span><a class="od-t" href="${esc(urlCofre({ q: C(a.client)?.name || '' }))}" title="${esc(C(a.client)?.name || '')}"><span>${esc(C(a.client)?.name || '')}</span><small>${esc(a.platform)}</small></a></li>`).join('')}</ul>` : vazio('i-key', 'Nenhum acesso a expirar', 'Não há acessos com fim de validade nos próximos 30 dias.')}</section>`;
  }

  // Tarefas em modo real: filtros, quadro com três colunas e detalhe com edição, horas e histórico.
  const aFiltrosTarefa = ['ano', 'c', 'mes', 'ob', 'estado', 'resp', 'atraso'];
  const anoTarefa = t => String(t.obr?.y ?? t.due.getFullYear());
  const mesTarefa = t => String(1 + (t.obr?.m ?? t.due.getMonth()));
  function aFiltrarTarefas(lista, q) {
    return lista.filter(t => (!q.ano || anoTarefa(t) === q.ano) && (!q.mes || mesTarefa(t) === q.mes)
      && (!q.ob || (t.obr?.o || 'avulsa') === q.ob) && (!q.c || empresasTarefa(t).includes(q.c))
      && (!q.estado || t.col === q.estado) && (!q.resp || t.owner === q.resp)
      && (q.atraso !== '1' || aAtrasada(t)));
  }
  function aBarraFiltros(q, todas, n) {
    const total = todas.length;
    const sel = (nome, rot, opcoes) => `<label class="sr-only" for="a-f-${nome}">${rot}</label><select class="select" id="a-f-${nome}" data-a-filtro="${nome}"><option value="">${rot}: todos</option>${opcoes.map(([v, l]) => `<option value="${esc(v)}" ${q[nome] === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    const donos = [...new Set(todas.map((t) => t.owner))].map((u) => [u, U(u).name]).sort((a, b) => a[1].localeCompare(b[1]));
    const clientes = carteiraVisivel().map(c => [c.id, c.name]).sort((a,b) => a[1].localeCompare(b[1], 'pt'));
    const anos = [...new Set([String(R.TODAY.getFullYear()), ...todas.map(anoTarefa)])].sort().reverse();
    const obrigacoes = [...new Set(todas.filter(t => t.obr).map(t => t.obr.o))].map(id => [id, OB(id)?.short || id]);
    obrigacoes.sort((a,b) => a[1].localeCompare(b[1], 'pt'));
    obrigacoes.push(['avulsa', 'Sem obrigação ligada']);
    const ativos = aFiltrosTarefa.some((k) => q[k]);
    return `<div class="toolbar" role="group" aria-label="Filtrar tarefas">${sel('ano', 'Ano', anos.map(a => [a,a]))}${sel('c', 'Cliente', clientes)}${sel('mes', 'Mês', MONTHS.map((m,i) => [String(i+1),m]))}${sel('ob', 'Obrigação', obrigacoes)}${sel('estado', 'Estado', A_ESTADOS.map((e) => [e, e]))}${sel('resp', 'Responsável', donos)}
      <label class="check"><input type="checkbox" data-a-filtro="atraso" ${q.atraso === '1' ? 'checked' : ''}> Só em atraso</label><span class="spacer"></span><span class="muted" role="status">${n} de ${plural(total, 'tarefa', 'tarefas')}</span>${ativos ? link(url(parse().slug), 'Limpar filtros', 'btn-ghost') : ''}</div>`;
  }
  document.addEventListener('change', (e) => {
    const f = e.target.dataset?.aFiltro; if (!f) return;
    const { slug, q } = parse(); const novo = { ...q, [f]: f === 'atraso' ? (e.target.checked ? '1' : '') : e.target.value };
    location.hash = url(slug, Object.fromEntries(aFiltrosTarefa.filter((k) => novo[k]).map((k) => [k, novo[k]])));
  });
  // Botões para mudar de estado (gravam no servidor via mudarTarefa).
  const aBotoesEstado = (t, curto) => !podeAlterarTarefa(t) ? '' : A_ESTADOS.filter((e) => e !== t.col).map((e) => btn(curto ? (e === 'Concluída' ? 'Concluir' : e === 'Em curso' ? (t.col === 'Concluída' ? 'Reabrir em curso' : 'Iniciar') : 'Voltar a fazer') : (e === 'Concluída' ? 'Concluir tarefa' : e === 'Em curso' ? 'Passar a Em curso' : 'Voltar a A fazer'),
    { cls: curto ? 'btn-sm' : e === 'Concluída' ? 'btn-primary' : '', action: 'mudar-tarefa', attrs: `data-id="${esc(t.id)}" data-acao="estado" data-para="${esc(e)}" aria-label="${esc(t.title)}: mover para ${esc(e)}"` })).join('');
  function aQuadro(lista) {
    const dica = lista.some(podeAlterarTarefa) ? '<p class="k-dica">Arraste um cartão para outra coluna para mudar o estado, ou use os botões do cartão.</p>' : '';
    return `${dica}<div class="kanban">${A_ESTADOS.map((col) => { const l = lista.filter((t) => t.col === col); return `<section class="k-col" aria-label="${col}" data-k-col="${col}"><h2>${col}<span class="muted">${l.length}</span></h2>${l.map((t) => `<article class="k-card"${podeAlterarTarefa(t) ? ` draggable="true" data-k-id="${esc(t.id)}"` : ''}><div><a href="#/s13-detalhe-tarefa?id=${esc(t.id)}">${esc(t.title)}</a></div><div class="sub muted">${esc(nomesTarefa(t))}${t.obr ? ' · ' + esc(aObrRotulo(t.obr)) : ''}</div>
      <div class="meta"><span class="avatar sm" title="${esc(U(t.owner).name)}">${esc(U(t.owner).initials)}</span>${ic('i-cal', 'i-sm')}${fmtDs(t.due)}${aAtrasada(t) ? ' ' + tone('Atrasada', 'danger', 'st-at') : ''}${t.seconds ? `<span title="Tempo registado">${ic('i-clock', 'i-sm')} ${fmtHM(t.seconds)}</span>` : ''}</div>
      <div class="acoes-linha mt-2">${aBotoesEstado(t, true)}</div></article>`).join('') || vazio('i-tasks', col === 'Concluída' ? 'Nada concluído' : 'Sem tarefas', { 'A fazer': 'As tarefas novas entram aqui.', 'Em curso': 'As tarefas iniciadas ficam aqui.', 'Concluída': 'As tarefas concluídas ficam aqui.' }[col])}</section>`; }).join('')}</div>`;
  }
  // Arrastar um cartão para outra coluna muda o estado. Os botões do cartão continuam a ser a via pelo teclado e no telemóvel.
  // Se a mudança pedir dados (UI.moverTarefa devolve campos), abre uma janela antes de gravar.
  let aArrasto = null;
  const aLimparArrasto = () => { aArrasto = null; document.querySelectorAll('.k-arrasta, .k-alvo').forEach((x) => x.classList.remove('k-arrasta', 'k-alvo')); };
  const aColunaAlvo = (e) => { const col = aArrasto && e.target.closest?.('[data-k-col]'); const t = col && tarefasVisiveis().find((x) => x.id === aArrasto); return t && UI.moverTarefa(t, col.dataset.kCol) ? col : null; };
  document.addEventListener('dragstart', (e) => {
    const c = e.target.closest?.('.k-card[data-k-id]'); if (!c) return;
    aArrasto = c.dataset.kId; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', aArrasto); c.classList.add('k-arrasta');
  });
  document.addEventListener('dragend', aLimparArrasto);
  document.addEventListener('dragover', (e) => {
    const col = aColunaAlvo(e); if (!col) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'move';
    document.querySelectorAll('.k-alvo').forEach((x) => { if (x !== col) x.classList.remove('k-alvo'); }); col.classList.add('k-alvo');
  });
  document.addEventListener('dragleave', (e) => { const col = e.target.closest?.('[data-k-col]'); if (col && !col.contains(e.relatedTarget)) col.classList.remove('k-alvo'); });
  document.addEventListener('drop', (e) => {
    const col = aColunaAlvo(e); if (!col) return;
    e.preventDefault(); const id = aArrasto; aLimparArrasto(); aMoverPara(id, col.dataset.kCol);
  });
  async function aGravarEstado(t, para, extra = {}) {
    const { tarefa } = await pedir('tarefas', { acao: 'estado', id: t.id, versao: t.versao, para, ...extra });
    fluxo.tarefas = fluxo.tarefas.map((x) => x.id === tarefa.id ? tarefa : x);
    aRepintar(); toast(tarefa.col === 'Concluída' ? 'Tarefa concluída.' : tarefa.col === 'Em curso' ? 'Tarefa em curso.' : 'Tarefa reaberta.');
  }
  function aMoverPara(id, para) {
    const t = tarefasVisiveis().find((x) => x.id === id); if (!t || !podeAlterarTarefa(t)) return;
    const m = UI.moverTarefa(t, para); if (!m) return;
    if (!m.campos.length) { aGravarEstado(t, para).catch((x) => toast(x.status ? x.message : 'Servidor indisponível.', { error: true })); return; }
    const campo = (c, i) => `<div class="field"><label for="km-${i}">${esc(c.rotulo)}</label>${c.tipo === 'nota' ? `<textarea class="input" id="km-${i}" name="${esc(c.nome)}" rows="3" maxlength="500" required></textarea>` : `<input class="input" id="km-${i}" name="${esc(c.nome)}" maxlength="300" required>`}</div>`;
    janelaForm('Mover para ' + para, `<p>${esc(t.title)}. Para mudar o estado, preencha:</p>${m.campos.map(campo).join('')}`, 'Mover', (v) => aGravarEstado(t, para, { requisitos: v }));
  }
  function aLista(lista) {
    return table([
      { h: 'Tarefa', cls: 'col-larga', f: (t) => `<a class="txt-2" href="#/s13-detalhe-tarefa?id=${esc(t.id)}">${esc(t.title)}</a>${t.obr ? `<div class="sub">${esc(aObrRotulo(t.obr))}</div>` : ''}` },
      { h: 'Empresas', f: (t) => empresasTarefa(t).map(id => clientLink(C(id))).join(' · ') },
      { h: 'Responsável', f: (t) => avatar(t.owner, true) },
      { h: 'Prazo', f: (t) => fmtD(t.due) + (aAtrasada(t) ? ' ' + tone('Atrasada', 'danger', 'st-at') : '') },
      { h: 'Estado', f: (t) => tone(t.col, aTom(t.col)) },
      { h: 'Tempo', f: (t) => t.seconds ? fmtHM(t.seconds) : '', cls: 'num' },
      { h: '<span class="sr-only">Cronómetro</span>', f: aCronoBotoes }
    ], lista, { sticky: true, label: 'Tarefas', rowAttr: (t) => `data-href="#/s13-detalhe-tarefa?id=${esc(t.id)}"`, ...(tarefasVisiveis().length ? { emptyActions: link(url(parse().slug), 'Limpar filtros') } : { emptyIcon: 'i-tasks', emptyTitle: 'Ainda não há tarefas', empty: carteiraVisivel().length ? 'Crie uma tarefa para acompanhar o trabalho da carteira.' : 'As tarefas aparecem aqui depois de existirem clientes.' }) });
  }
  // Histórico da tarefa: carregado a pedido e guardado por versão.
  const aEventos = new Map();
  const A_CAMPOS = { titulo: 'Título', prazo: 'Prazo', responsavel: 'Responsável', prioridade: 'Prioridade', obrigacao: 'Obrigação', estado: 'Estado' };
  const aValor = (k, v) => v == null || v === '' ? 'nenhuma' : k === 'responsavel' ? U(v).name : k === 'prazo' ? fmtD(dia(v)) : k === 'obrigacao' ? (() => { const m = /^(\d{4})-(\d{1,2})-(.+)-([a-z0-9]+)$/.exec(v); return m ? aObrRotulo({ y: +m[1], m: +m[2], c: m[3], o: m[4] }) : v; })() : String(v);
  function aHistorico(t) {
    const k = t.id + ':' + t.versao, h = aEventos.get(k);
    // Repinta quando chega, se o histórico desta tarefa ainda estiver à vista (página da tarefa ou O meu trabalho).
    const carregando = `<p class="muted" aria-busy="true" data-a-historico="${esc(t.id)}">A carregar o histórico.</p>`;
    if (!h) { aEventos.set(k, 'a-carregar'); pedir('tarefas/eventos?id=' + encodeURIComponent(t.id)).then((r) => { aEventos.set(k, r.eventos); }, () => { aEventos.set(k, 'erro'); }).then(() => { if ($(`[data-a-historico="${CSS.escape(t.id)}"]`)) aRepintar(); }); return carregando; }
    if (h === 'a-carregar') return carregando;
    if (h === 'erro') return '<p class="muted">Não foi possível carregar o histórico.</p>';
    return timeline(h.slice().reverse().map((e) => [e.tipo === 'criada' ? 'Criou a tarefa' : Object.keys(e.depois).map((c) => `${A_CAMPOS[c] || c}: ${aValor(c, e.antes[c])} → ${aValor(c, e.depois[c])}`).join('; '), e.actor, new Date(e.at).toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon' })]));
  }
  // Obrigações do cliente nos períodos carregados, para ligar a tarefa (a já ligada fica sempre na lista).
  function aOpcoesObrigacao(t) {
    const ops = new Map();
    for (const [y, m] of refPeriodos()) for (const r of periodo(y, m)) if (r.client.id === t.client) for (const [o, cell] of Object.entries(r.cells)) if (cell.due && o !== 'fecho') { const obr = { y, m, c: t.client, o }; ops.set(aObrId(obr), aObrRotulo(obr)); }
    if (t.obr) ops.set(aObrId(t.obr), aObrRotulo(t.obr));
    return [...ops];
  }
  let voltarTarefas = '#/s11-tarefas-lista'; // última lista de tarefas vista, com os filtros
  function aDetalheTarefa(t, q) {
    const voltar = q.origem === 'trabalho' ? link(url('meu-trabalho', { f: q.f || 'todas', a: q.a || 'eu' }), 'Voltar ao meu trabalho') : link(voltarTarefas, 'Voltar às tarefas', '', 'i-left');
    const p = tarefaPartes(t);
    return page(t.title, 'Tarefa de ' + esc(nomesTarefa(t)), voltar + aBotoesEstado(t, false),
      `<div class="grid g-main-side td"><div class="grid">${p.principal}</div><div class="grid">${p.lateral}</div></div>`);
  }
  // Partes do detalhe de uma tarefa gravada: a página própria e o posto de trabalho usam as mesmas.
  function tarefaPartes(t) {
    const cli = C(t.client);
    const dados = `<dl class="dl"><dt>Cliente</dt><dd>${clientLink(cli)}</dd><dt>Responsável</dt><dd>${avatar(t.owner, true)}</dd><dt>Prazo</dt><dd>${fmtD(t.due)}${aAtrasada(t) ? ' ' + tone('Atrasada', 'danger', 'st-at') : ''}</dd><dt>Prioridade</dt><dd>${esc(t.priority)}</dd>
      <dt>Estado</dt><dd>${tone(t.col, aTom(t.col))}</dd><dt>Obrigação</dt><dd>${t.obr ? aObrLink(t.obr) : '<span class="muted">Sem obrigação ligada</span>'}</dd><dt>Tempo registado</dt><dd>${aDur(t.seconds)}</dd></dl>`;
    const equipa = R.users.filter((u) => empresasTarefa(t).every(id => responsavelTarefa(u, C(id))));
    const editar = podeAlterarTarefa(t) ? panel('Editar tarefa', `<form class="td-form" data-a-form="editar-tarefa" data-id="${esc(t.id)}" novalidate>
      <div class="field"><label for="a-et-titulo">Título</label><input id="a-et-titulo" class="input" name="title" maxlength="120" required value="${esc(t.title)}"></div>
      <div class="grid g-3"><div class="field"><label for="a-et-prazo">Prazo</label><input id="a-et-prazo" class="input" type="date" name="due" required value="${diaIso(t.due)}"></div>
      <div class="field"><label for="a-et-resp">Responsável</label><select id="a-et-resp" class="select" name="owner">${equipa.map((u) => `<option value="${esc(u.id)}" ${u.id === t.owner ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></div>
      <div class="field"><label for="a-et-obr">Obrigação (opcional)</label><select id="a-et-obr" class="select" name="obrigacao" title="Obrigações deste cliente nos períodos de trabalho"><option value="">Sem obrigação</option>${aOpcoesObrigacao(t).map(([v, l]) => `<option value="${esc(v)}" ${v === t.obrigacao ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div></div>
      <p role="alert" class="err" data-a-erro></p><button class="btn btn-primary" type="submit">Guardar alterações</button></form>`) : '';
    const tempo = aPodeCronometrar() ? panel('Tempo', `<div class="td-tempo-cab">${aCronoBotoes(t)}</div><form class="td-form" data-a-form="horas-tarefa" data-id="${esc(t.id)}" novalidate><h3>Registar tempo manualmente</h3>
      <div class="grid g-2"><div class="field"><label for="a-ht-dia">Data</label><input class="input" id="a-ht-dia" name="date" type="date" value="${diaIso(R.TODAY)}" max="${diaIso(R.TODAY)}" required></div>
      <div class="field"><label for="a-ht-dur">Duração</label><input class="input" id="a-ht-dur" name="dur" placeholder="1:30 ou 1,5" required aria-describedby="a-ht-ajuda"></div></div>
      <p class="td-ajuda" id="a-ht-ajuda">Duração em horas e minutos (1:30) ou horas decimais (1,5).</p>
      <div class="grid g-2"><div class="field"><label for="a-ht-act">Atividade</label><select class="select" id="a-ht-act" name="activity">${ATIVIDADES.map((a) => `<option ${a === (atividadeDe(t.obr?.o) || 'Outra') ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
      <div class="field"><label for="a-ht-nota">Nota (opcional)</label><input class="input" id="a-ht-nota" name="note" maxlength="300"></div></div>
      <p role="alert" class="err" data-a-erro></p><button class="btn" type="submit">Registar tempo</button></form>`) : '';
    return { principal: panel('Detalhes da tarefa', `<div class="td-dados">${dados}</div>`) + editar, lateral: tempo + panel('Histórico', aHistorico(t)) };
  }
  document.addEventListener('submit', async (e) => {
    const f = e.target.dataset?.aForm; if (!f) return;
    e.preventDefault();
    const form = e.target, caixa = $('[data-a-erro]', form), botao = $('button[type="submit"]', form);
    const d = Object.fromEntries(new FormData(form)); caixa.textContent = '';
    const t = (fluxo.tarefas || []).find((x) => x.id === form.dataset.id);
    try {
      botao.disabled = true;
      if (f === 'editar-tarefa' && t) {
        const { tarefa } = await pedir('tarefas', { acao: 'editar', id: t.id, versao: t.versao, title: d.title, due: d.due, owner: d.owner, obrigacao: d.obrigacao || null });
        fluxo.tarefas = fluxo.tarefas.map((x) => x.id === tarefa.id ? tarefa : x);
        aRepintar(); toast('Tarefa atualizada.');
      }
      if (f === 'horas-tarefa' || f === 'a-horas-nova') {
        const seg = lerDuracao(d.dur);
        if (!Number.isFinite(seg) || seg < 60) throw Object.assign(new Error('Indique uma duração válida, de pelo menos 1 minuto.'), { status: 422 });
        const task = f === 'horas-tarefa' ? form.dataset.id : d.task || null;
        const { registo } = await pedir('horas', { id: 'H-' + crypto.randomUUID(), date: d.date, task, client: task ? null : d.client || null, activity: d.activity, seconds: seg, note: d.note, origin: 'manual' });
        R.hours.unshift(paraHora(registo)); R.hours.sort((x, y) => y.date - x.date); aSomarTarefa(registo, registo.seconds); aCacheHoras(paraHora(registo));
        aRepintar(); toast('Tempo registado: ' + fmtHM(registo.seconds) + '.');
      }
    } catch (x) { caixa.textContent = x.status ? x.message : 'Servidor indisponível.'; botao.disabled = false; }
  });

  // Registo de horas (S19): vista diária e mensal por colaborador. Sem custos nem faturação (D08).
  const aHorasCache = new Map();
  // Atualiza as vistas já carregadas sem novo pedido (um novo pedido repintaria e apagaria a notificação).
  function aCacheHoras(novo, remover) {
    for (const [k, v] of aHorasCache) {
      if (!Array.isArray(v)) { aHorasCache.delete(k); continue; }
      const [de, ate, u] = k.split('|'); const i = v.findIndex((x) => x.id === (remover || novo.id));
      if (i >= 0) v.splice(i, 1);
      if (novo && diaIso(novo.date) >= de && diaIso(novo.date) <= ate && (!u || u === novo.user)) v.unshift(novo);
    }
  }
  const aMes = (iso) => { const [y, m] = iso.split('-').map(Number); return [diaIso(new Date(y, m - 1, 1)), diaIso(new Date(y, m, 0))]; };
  function aHorasDe(de, ate, u) {
    const k = de + '|' + ate + '|' + u, v = aHorasCache.get(k);
    if (v === undefined) {
      aHorasCache.set(k, 'a-carregar');
      pedir(`horas?de=${de}&ate=${ate}${u ? '&utilizador=' + encodeURIComponent(u) : ''}`).then((r) => aHorasCache.set(k, r.horas.map(paraHora)), () => aHorasCache.set(k, 'erro')).then(() => { if (parse().slug === 's19-registo-horas') aRepintar(); });
      return 'a-carregar';
    }
    return v;
  }
  // Resumo do mês: soma por cliente e por tarefa dos registos que o perfil vê.
  function aSomarHoras(dados, chave) {
    const m = new Map();
    for (const h of dados) { const k = chave(h), l = m.get(k) || { client: h.client, task: h.task, user: h.user, n: 0, seg: 0 }; l.n++; l.seg += h.seconds; m.set(k, l); }
    return [...m.values()].sort((a, b) => b.seg - a.seg);
  }
  const aNomeCliente = (id) => id ? C(id)?.name || id : 'Interno';
  function aExportarHoras() {
    const { q } = parse(), v = aVistaHoras(q), dados = aHorasDe(v.de, v.ate, v.u);
    if (!Array.isArray(dados) || !dados.length) { toast('Não há horas para exportar nesta seleção.', { error: true }); return; }
    const tarefas = new Map(tarefasVisiveis().map((t) => [t.id, t])), mes = v.d.slice(0, 7);
    const linhas = aSomarHoras(dados, (h) => [h.client, h.task, h.user].join('|'))
      .sort((a, b) => aNomeCliente(a.client).localeCompare(aNomeCliente(b.client), 'pt') || b.seg - a.seg)
      .map((l) => { const t = tarefas.get(l.task); return [mes, aNomeCliente(l.client), l.client ? soDigitos(C(l.client)?.nif || '') : '', l.task ? t?.title || 'Tarefa' : 'Sem tarefa', t?.obr ? aObrRotulo(t.obr) : '', U(l.user).name, l.n, fmtHM(l.seg), (l.seg / 3600).toFixed(2).replace('.', ',')]; });
    baixarCsv('horas-' + mes + '.csv', [['mês', 'cliente', 'nif', 'tarefa', 'obrigação', 'colaborador', 'registos', 'tempo', 'horas decimais'], ...linhas]);
    toast(`${linhas.length} ${linhas.length > 1 ? 'linhas exportadas' : 'linha exportada'} para CSV.`);
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-a-horas-csv]')) aExportarHoras(); });
  // Vista, dia, colaborador e intervalo a partir do URL. O resumo abre com todos os colaboradores que o perfil vê.
  function aVistaHoras(q) {
    const me = ME(), vista = ['mes', 'resumo'].includes(q.v) ? q.v : 'dia';
    const d = /^\d{4}-\d{2}-\d{2}$/.test(q.d || '') ? q.d : diaIso(R.TODAY);
    const u = !podeP('horas.consultar_equipa') ? me : q.u === 'todos' || (!q.u && vista === 'resumo') ? '' : (q.u || me);
    const [de, ate] = vista === 'dia' ? [d, d] : aMes(d);
    return { vista, d, u, de, ate };
  }
  function aRegistoHoras(q) {
    const me = ME(), veOutros = podeP('horas.consultar_equipa');
    const { vista, d, u, de, ate } = aVistaHoras(q);
    const dados = aHorasDe(de, ate, u);
    const nav = (delta) => { const x = dia(d); vista === 'dia' ? x.setDate(x.getDate() + delta) : x.setMonth(x.getMonth() + delta, 1); return url('s19-registo-horas', { v: vista, d: diaIso(x), u: q.u || '' }); };
    const rotulo = vista === 'dia' ? fmtD(dia(d)) : MONTHS[dia(d).getMonth()] + ' de ' + dia(d).getFullYear();
    const pessoas = R.users;
    const seletor = veOutros ? `<label class="sr-only" for="a-h-u">Colaborador</label><select class="select" id="a-h-u" data-a-hu><option value="${esc(me)}" ${u === me ? 'selected' : ''}>${esc(U(me).name)} (eu)</option>${pessoas.filter((x) => x.id !== me).map((x) => `<option value="${esc(x.id)}" ${u === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}<option value="todos" ${!u ? 'selected' : ''}>Todos os colaboradores</option></select>` : '';
    const vistas = `<div class="seg" role="group" aria-label="Vista">${[['dia', 'Diária'], ['mes', 'Mensal'], ['resumo', 'Resumo']].map(([v, l]) => `<a href="${esc(url('s19-registo-horas', { v, d, u: q.u || '' }))}" class="${vista === v ? 'on' : ''}"${vista === v ? ' aria-current="true"' : ''}>${l}</a>`).join('')}</div>`;
    const barra = `<div class="toolbar">${vistas}${seletor}${link(nav(-1), vista === 'dia' ? 'Dia anterior' : 'Mês anterior', '', 'i-left')}<strong>${esc(rotulo)}</strong>${link(nav(1), vista === 'dia' ? 'Dia seguinte' : 'Mês seguinte')}${link(url('s19-registo-horas', { v: vista, u: q.u || '' }), 'Hoje')}</div>`;
    let corpo;
    if (dados === 'a-carregar') corpo = `<div class="panel">${stateBox('loading')}</div>`;
    else if (dados === 'erro') corpo = `<div class="panel">${stateBox('error', { title: 'Não foi possível carregar as horas', text: 'O servidor não respondeu. Tente novamente.', actions: link(url('s19-registo-horas', { v: vista, d, u: q.u || '' }), 'Tentar novamente', 'btn-primary') })}</div>`;
    else {
      const total = dados.reduce((a, h) => a + h.seconds, 0);
      const tarefa = (h) => h.task ? (() => { const t = tarefasVisiveis().find((x) => x.id === h.task); return t ? `<a href="#/s13-detalhe-tarefa?id=${esc(t.id)}">${esc(t.title)}</a>` : '<span class="muted">Tarefa</span>'; })() : '';
      const podeMexer = (h) => h.user === me || podeP('horas.gerir_equipa');
      if (vista === 'dia') {
        corpo = panel(`Registos de ${fmtD(dia(d))}: ${fmtHM(total)}`, table([
          ...(!u ? [{ h: 'Colaborador', f: (h) => avatar(h.user, true) }] : []),
          { h: 'Cliente', f: (h) => h.client ? clientLink(C(h.client) || { id: h.client, name: h.client }) : 'Interno' },
          { h: 'Tarefa', f: tarefa }, { h: 'Atividade', f: (h) => esc(h.activity) },
          { h: 'Duração', f: (h) => fmtHM(h.seconds), cls: 'num' }, { h: 'Nota', cls: 'col-nota', f: (h) => esc(h.note || '') },
          { h: 'Origem', f: (h) => h.origin === 'manual' ? 'Manual' : 'Cronómetro' },
          { h: '<span class="sr-only">Ações</span>', f: (h) => podeMexer(h) ? `<button type="button" class="btn btn-ghost btn-sm" data-a-horas="corrigir" data-id="${esc(h.id)}">Corrigir</button><button type="button" class="btn btn-ghost btn-sm" data-a-horas="apagar" data-id="${esc(h.id)}">Apagar</button>` : '' }
        ], dados, { label: 'Registos do dia', emptyIcon: 'i-clock', emptyTitle: 'Sem horas neste dia', empty: podeP('horas.registar') ? 'Use o cronómetro ou o formulário Registar tempo.' : 'Não há tempo registado para esta seleção.' }), '', true);
      } else if (vista === 'resumo') {
        const csv = dados.length ? `<button type="button" class="btn btn-sm" data-a-horas-csv>${ic('i-download', 'i-sm')}<span>Exportar CSV</span></button>` : '';
        const cliente = (id) => id ? clientLink(C(id) || { id, name: id }) : 'Interno';
        const semHoras = { emptyIcon: 'i-clock', emptyTitle: 'Sem horas neste mês', empty: 'Não há tempo registado para esta seleção.' };
        const registos = { h: 'Registos', f: (l) => l.n, cls: 'num' }, tempo = { h: 'Tempo', f: (l) => fmtHM(l.seg), cls: 'num' };
        corpo = `<div class="grid g-2 rh-resumo">` + panel(`Por cliente: ${fmtHM(total)}`, table([{ h: 'Cliente', f: (l) => cliente(l.client) }, registos, tempo],
          aSomarHoras(dados, (h) => h.client || ''), { label: 'Tempo por cliente', ...semHoras }), csv, true) +
          panel('Por tarefa', table([{ h: 'Tarefa e cliente', f: (l) => `${tarefa(l) || '<span class="muted">Sem tarefa</span>'}<br><span class="sub">${esc(aNomeCliente(l.client))}</span>` }, registos, tempo],
            aSomarHoras(dados, (h) => [h.client, h.task].join('|')), { label: 'Tempo por tarefa', ...semHoras }), '', true) + '</div>';
      } else {
        const porDia = new Map(), porPessoa = new Map();
        for (const h of dados) { const k = diaIso(h.date); porDia.set(k, (porDia.get(k) || 0) + h.seconds); porPessoa.set(h.user, (porPessoa.get(h.user) || 0) + h.seconds); }
        const dias = [...porDia].sort((a, b) => a[0].localeCompare(b[0]));
        corpo = `<div class="grid ${!u ? 'g-2' : ''}">` + panel(`Total do mês: ${fmtHM(total)}`, table([
          { h: 'Dia', f: ([k]) => `<a href="${esc(url('s19-registo-horas', { v: 'dia', d: k, u: q.u || '' }))}">${fmtD(dia(k))}</a>` }, { h: 'Tempo', f: ([, s]) => fmtHM(s), cls: 'num' }
        ], dias, { label: 'Tempo por dia', emptyTitle: 'Sem horas neste mês', empty: 'Não há tempo registado para esta seleção.' }), '', true) +
          (!u ? panel('Por colaborador', table([{ h: 'Colaborador', f: ([p]) => `<a href="${esc(url('s19-registo-horas', { v: 'mes', d, u: p }))}">${esc(U(p).name)}</a>` }, { h: 'Tempo', f: ([, s]) => fmtHM(s), cls: 'num' }],
            [...porPessoa].sort((a, b) => b[1] - a[1]), { label: 'Tempo por colaborador', emptyTitle: 'Sem horas', empty: 'Ninguém registou tempo neste mês.' }), '', true) : '') + '</div>';
      }
    }
    // Também se regista tempo em tarefas concluídas, num grupo à parte.
    const opTarefa = (t) => `<option value="${esc(t.id)}">${esc(t.title)} (${esc(C(t.client)?.name || '')})</option>`;
    const [abertas, feitas] = [false, true].map((x) => tarefasVisiveis().filter((t) => t.persisted && (t.col === 'Concluída') === x).map(opTarefa).join(''));
    const formulario = podeP('horas.registar') && vista !== 'resumo' ? panel('Registar tempo', `<form data-a-form="a-horas-nova" class="grid g-2" novalidate>
      <div class="field"><label for="a-hn-dia">Data</label><input class="input" id="a-hn-dia" name="date" type="date" value="${diaIso(R.TODAY)}" max="${diaIso(R.TODAY)}" required></div>
      <div class="field"><label for="a-hn-tarefa">Tarefa (opcional)</label><select class="select" id="a-hn-tarefa" name="task"><option value="">Sem tarefa</option>${abertas}${feitas ? `<optgroup label="Concluídas">${feitas}</optgroup>` : ''}</select></div>
      <div class="field"><label for="a-hn-cli">Cliente (sem tarefa)</label><select class="select" id="a-hn-cli" name="client"><option value="">Interno</option>${carteiraVisivel().map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select><span class="hint">Com tarefa, o cliente é o da tarefa.</span></div>
      <div class="field"><label for="a-hn-act">Atividade</label><select class="select" id="a-hn-act" name="activity">${ATIVIDADES.map((a) => `<option>${a}</option>`).join('')}</select></div>
      <div class="field"><label for="a-hn-dur">Duração</label><input class="input" id="a-hn-dur" name="dur" placeholder="1:30 ou 1,5" required aria-describedby="a-hn-dur-aj"><span class="hint" id="a-hn-dur-aj">Horas e minutos (1:30) ou horas decimais (1,5).</span></div>
      <div class="field"><label for="a-hn-nota">Nota (opcional)</label><input class="input" id="a-hn-nota" name="note" maxlength="300"></div>
      <p role="alert" class="err" data-a-erro style="grid-column:1/-1"></p><div><button class="btn btn-primary" type="submit">Registar tempo</button></div></form>`) : '';
    return page('Registo de horas', '', '',
      `<p class="horas-limite">O tempo das obrigações fica registado por cliente e atividade. A obrigação e o período não são identificados no registo de horas.</p>` + barra + `<div class="${formulario ? 'lista-form' : 'lista-so'}">${corpo}${formulario}</div>`);
  }
  document.addEventListener('change', (e) => {
    if (e.target.matches?.('[data-a-hu]')) { const { q } = parse(); location.hash = url('s19-registo-horas', { v: q.v || 'dia', d: q.d || '', u: e.target.value }); }
  });
  // Correção (duração e nota) e remoção de um registo de horas; o servidor decide quem pode.
  function aRegistoDe(id) { for (const v of aHorasCache.values()) if (Array.isArray(v)) { const h = v.find((x) => x.id === id); if (h) return h; } return R.hours.find((x) => x.id === id); }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a-horas]'); if (!b) return;
    const h = aRegistoDe(b.dataset.id); if (!h) return;
    if (b.dataset.aHoras === 'apagar') {
      confirmModal('Apagar registo de horas', `Apagar ${fmtHM(h.seconds)} de ${fmtD(h.date)}? A remoção fica registada na auditoria e não pode ser anulada.`, 'Apagar registo', () => pedir('horas/apagar', { id: h.id }).then(() => {
        const i = R.hours.findIndex((x) => x.id === h.id); if (i >= 0) R.hours.splice(i, 1); aSomarTarefa(h, -h.seconds); aCacheHoras(null, h.id); aRepintar(); toast('Registo apagado.');
      }, (x) => toast(x.message, { error: true })), true);
      return;
    }
    const hm = h.seconds + 's';
    openLayer('modal', 'Corrigir registo de horas', `<form id="a-corrigir" novalidate><p>${esc(U(h.user).name)}, ${fmtD(h.date)}, ${esc(h.activity)}.</p>
      <div class="field"><label for="a-c-dur">Duração</label><input class="input" id="a-c-dur" name="dur" value="${hm}" required aria-describedby="a-c-ajuda"><span class="hint" id="a-c-ajuda">Horas e minutos (1:30) ou horas decimais (1,5). A correção fica auditada com o valor anterior.</span></div>
      <div class="field"><label for="a-c-nota">Nota</label><input class="input" id="a-c-nota" name="note" maxlength="300" value="${esc(h.note || '')}"></div><p role="alert" class="err" id="a-c-erro"></p></form>`,
    `${btn('Cancelar', { action: 'close-layer' })}<button type="submit" class="btn btn-primary" form="a-corrigir">Guardar correção</button>`, (dlg) => {
      $('#a-corrigir', dlg).addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const seg = lerDuracao($('#a-c-dur', dlg).value), erro = $('#a-c-erro', dlg);
        if (!Number.isFinite(seg) || seg < 60) { erro.textContent = 'Indique uma duração válida, de pelo menos 1 minuto.'; return; }
        try {
          const { registo } = await pedir('horas/corrigir', { id: h.id, seconds: seg, note: $('#a-c-nota', dlg).value, versao: h.versao ?? 1 });
          const novo = paraHora(registo); const i = R.hours.findIndex((x) => x.id === h.id); if (i >= 0) R.hours[i] = novo;
          aSomarTarefa(registo, registo.seconds - h.seconds); aCacheHoras(novo); closeLayer(); aRepintar(); toast('Registo corrigido.');
        } catch (x) { erro.textContent = x.status ? x.message : 'Servidor indisponível.'; }
      });
    });
  });

  (async () => {
    dCarregar();
    let r; try { r = await fetch('/api/auth/eu'); } catch { r = null; }
    // 5xx do Worker: modo real com erro, nunca o protótipo com dados fictícios.
    if (r && r.status >= 500) { app.real = true; avisoReal(); app.falhaArranque = 'O servidor não respondeu.'; render(); return; }
    if (r && (r.status === 200 || r.status === 401)) {
      app.real = true; avisoReal();
      if (r.status === 200) { try { await arrancar((await r.json()).utilizador); } catch { app.falhaArranque = 'Não foi possível carregar os dados.'; } }
      render(); setTimeout(carregarRegistoCofre, 0); setTimeout(carregarAuditoria, 0); setTimeout(carregarFeedAud, 0); setTimeout(carregarAcompanhamento, 0); return;
    }
    app.real = true; app.falhaArranque = 'Servidor indisponível.'; render();
  })();

  /* Busca rápida de credenciais em O meu trabalho. A lista nunca traz segredos; cada revelação passa pelo servidor
     (permissão, carteira, palavra-passe da conta e auditoria) e só fica em memória, 30 segundos. */
  const bc = { q: '', estado: 'novo', lista: [], total: 0, seq: 0, em: 0, espera: null, vistos: new Map() };
  function bcPainel() {
    if (!app.real || !podeRevelar()) return '';
    return `<section class="card bc" aria-labelledby="h-bc"><div class="card-head"><span class="ico">${ic('i-key')}</span><div><h2 id="h-bc">Credenciais</h2></div>${allowed('s07-cofre-acessos') ? `<a class="more" data-bc-todos href="${esc(urlCofre({ q: bc.q }))}" aria-label="Ver tudo: credenciais">Ver tudo →</a>` : ''}</div>
      <form class="bc-busca" role="search" data-bc-form>${ic('i-search', 'i-sm')}<label class="sr-only" for="bc-q">Pesquisar cliente ou serviço</label><input class="input" id="bc-q" type="search" maxlength="80" autocomplete="off" spellcheck="false" placeholder="Pesquisar cliente..." value="${esc(bc.q)}"></form>
      <div class="rola" data-bc-res></div>
      <div class="bc-pe"><span>${ic('i-lock', 'i-sm')}Consultas registadas</span><span role="status" data-bc-total></span></div></section>`;
  }
  const bcSemPermissao = () => stateBox('empty', { compact: true, title: 'Sem permissão para consultar credenciais', text: 'Se precisar deste acesso, fale com o Administrador.', actions: '' });
  function bcSincronizar() {
    if (!$('#bc-q')) { bcEsquecer(); return; }
    bcDesenhar(); if (bc.estado === 'novo' || Date.now() - bc.em > 15000) bcProcurar();
  }
  async function bcProcurar() {
    const seq = ++bc.seq; const q = bc.q;
    if (bc.estado !== 'ok') { bc.estado = 'carregar'; bcDesenhar(); } else $('[data-bc-res]')?.setAttribute('aria-busy', 'true');
    try {
      const d = await pedir('cofre/procurar', { q }); if (seq !== bc.seq) return;
      Object.assign(bc, { estado: 'ok', lista: d.resultados, total: d.total, em: Date.now() });
    } catch (x) { if (seq !== bc.seq) return; Object.assign(bc, { estado: x.status === 403 ? 'negado' : 'erro', lista: [], total: 0, em: Date.now() }); }
    bcDesenhar();
  }
  function bcDesenhar() {
    const alvo = $('[data-bc-res]'); if (!alvo) return;
    bcEsquecer(); alvo.removeAttribute('aria-busy');
    const tot = $('[data-bc-total]'); if (tot) tot.textContent = '';
    $('[data-bc-todos]')?.setAttribute('href', urlCofre({ q: bc.q }));
    if (bc.estado === 'negado') { alvo.innerHTML = bcSemPermissao(); return; }
    if (bc.estado === 'erro') { alvo.innerHTML = stateBox('error', { compact: true, title: 'Busca indisponível', text: 'Não foi possível procurar acessos.', actions: '<button type="button" class="btn btn-primary" data-bc="repetir">Tentar novamente</button>' }); return; }
    if (bc.estado !== 'ok') { alvo.innerHTML = '<p class="muted bc-carregar" role="status">A procurar acessos...</p>'; return; }
    if (!bc.lista.length) { alvo.innerHTML = stateBox('empty', { compact: true, title: bc.q ? 'Nenhum acesso encontrado' : 'Sem acessos na sua carteira', text: bc.q ? 'Procure por outro cliente ou serviço.' : 'Ainda não há acessos guardados para os seus clientes. Registe-os no Cofre de acessos ou peça ao administrador.', actions: bc.q ? '<button type="button" class="btn" data-bc="limpar">Limpar pesquisa</button>' : allowed(cofreSlug) ? link('#/' + cofreSlug, 'Abrir o Cofre', 'btn-sm', 'i-lock') : '' }); return; }
    const linha = (r) => {
      // O servidor só entrega https; confirma-se outra vez antes de criar a ligação.
      let host = ''; try { const u = new URL(r.url); host = u.protocol === 'https:' && !u.username && !u.password ? u.host : ''; } catch { /* sem endereço válido */ }
      return `<li data-bc-linha="${esc(r.id)}"><span class="od-ic">${ic('i-building', 'i-sm')}</span><span class="od-t"><a href="${esc(url('s06-ficha-cliente', { id: r.cliente }))}" title="${esc(r.nome)}">${esc(r.nome)}</a>
        <small>${host ? `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer" title="${esc(r.servico)}: abrir noutro separador">${esc(host.replace(/^www\./, ''))}</a>` : esc(r.servico)}</small></span>
        ${r.segredo ? `<button type="button" class="btn btn-sm bc-ver" data-bc="ver" data-id="${esc(r.id)}" aria-expanded="false" aria-label="Mostrar credenciais: ${esc(r.servico + ', ' + r.nome)}"><span>Mostrar</span></button>` : '<small class="muted">Sem credencial</small>'}<div class="bc-cred" data-bc-cred></div></li>`;
    };
    alvo.innerHTML = `<ul class="od-lista" aria-label="Acessos encontrados">${bc.lista.map(linha).join('')}</ul>`;
    if (tot && bc.total > bc.lista.length) tot.textContent = `${bc.lista.length} de ${bc.total}`;
    acertarListas();
  }
  // Volta a ocultar e apaga o valor da memória.
  function bcOcultar(id) {
    clearTimeout(bc.vistos.get(id)); bc.vistos.delete(id); cvSeg.delete(id);
    const l = document.querySelector(`[data-bc-linha="${CSS.escape(id)}"]`); if (!l) return;
    $('[data-bc-cred]', l).innerHTML = '';
    const b = $('.bc-ver', l); b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-label', b.getAttribute('aria-label').replace('Ocultar', 'Mostrar')); $('span', b).textContent = 'Mostrar';
  }
  const bcEsquecer = () => [...bc.vistos.keys()].forEach(bcOcultar);
  async function bcVer(b) {
    const id = b.dataset.id;
    if (b.getAttribute('aria-expanded') === 'true') { bcOcultar(id); return; }
    if (b.getAttribute('aria-busy') === 'true') return;
    b.setAttribute('aria-busy', 'true');
    try {
      const v = await pedirC1('cofre/revelar', { id, motivo: 'ver' });
      const l = b.isConnected && b.closest('[data-bc-linha]'); if (!l) return;
      const campos = [['u', 'Utilizador'], ['p', 'Senha do cliente'], ['k', 'Senha da contabilidade'], ['c', 'Código']].filter(([k]) => v[k]);
      for (const [i, x] of (v.extras || []).entries()) {
        campos.push(['extra' + i, esc(x.nome)]);
        v['extra' + i] = x.senha;
      }
      const cel = $('[data-bc-cred]', l); cel.innerHTML = `<div class="bc-vals">${campos.map(([k, rot]) => `<span class="bc-val"><small>${rot}</small><code data-k="${k}"></code><button type="button" class="fc-ib" data-bc="copiar" aria-label="Copiar ${rot.toLowerCase()}" title="Copiar">${ic('i-copy')}</button></span>`).join('')}</div>`;
      cel.querySelectorAll('code').forEach((c) => { c.textContent = v[c.dataset.k]; });
      b.setAttribute('aria-expanded', 'true'); b.setAttribute('aria-label', b.getAttribute('aria-label').replace('Mostrar', 'Ocultar')); $('span', b).textContent = 'Ocultar';
      bc.vistos.set(id, setTimeout(() => bcOcultar(id), 30000)); toast('Credenciais visíveis durante 30 segundos.');
    } catch (x) { toast(x.status ? x.message : 'Não foi possível obter a credencial.', { error: true }); }
    finally { b.removeAttribute('aria-busy'); }
  }
  document.addEventListener('input', (e) => { if (e.target.id !== 'bc-q') return; bc.q = e.target.value.trim(); clearTimeout(bc.espera); bc.espera = setTimeout(bcProcurar, 300); });
  document.addEventListener('submit', (e) => { if (!e.target.closest('[data-bc-form]')) return; e.preventDefault(); e.stopPropagation(); clearTimeout(bc.espera); bcProcurar(); });
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-bc]'); if (!b) return;
    if (b.dataset.bc === 'ver') bcVer(b);
    if (b.dataset.bc === 'repetir') bcProcurar();
    if (b.dataset.bc === 'limpar') { bc.q = ''; const i = $('#bc-q'); i.value = ''; i.focus(); bcProcurar(); }
    if (b.dataset.bc === 'copiar') { try { await navigator.clipboard.writeText(b.parentElement.querySelector('code').textContent); toast('Copiado.'); } catch { toast('Não foi possível copiar.', { error: true }); } }
  });

  /* C1: pedidos que podem exigir reautenticação (cofre). Pede a palavra-passe num modal e repete uma vez. */
  async function pedirC1(path, body, texto) {
    const ir = async () => {
      const r = await pedidoEquipa('/api/' + path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      return { r, d: await r.json().catch(() => ({})) };
    };
    let { r, d } = await ir();
    if (r.status === 403 && d.reautenticar) { await reautenticarC1(texto); ({ r, d } = await ir()); }
    if (!r.ok) throw Object.assign(new Error(d.erro || 'Pedido recusado.'), { status: r.status });
    return d;
  }
  /* C1: modal de confirmação da palavra-passe (válida 15 min na sessão). Cancelar rejeita o pedido. */
  let reautC1 = null;
  function reautenticarC1(texto = 'Para ver credenciais do cofre, confirme a sua palavra-passe.') {
    if (reautC1) return reautC1;
    reautC1 = new Promise((resolve, reject) => {
      let feito = false;
      openLayer('modal', 'Confirme a sua palavra-passe', `<form id="c1-reaut" novalidate><p>${esc(texto)} A confirmação vale 15 minutos nesta sessão.</p>
        <div class="field"><label for="c1-reaut-pw">Palavra-passe</label><input class="input" id="c1-reaut-pw" name="palavra" type="password" autocomplete="current-password" required aria-describedby="c1-reaut-err"></div>
        <p class="err" id="c1-reaut-err" role="alert"></p></form>`, `${btn('Cancelar', { action: 'close-layer' })}<button type="submit" class="btn btn-primary" form="c1-reaut">Confirmar</button>`, (dlg) => {
        const form = $('#c1-reaut', dlg); const erro = $('#c1-reaut-err', dlg); const campo = $('#c1-reaut-pw', dlg);
        const camada = $('#layer');
        const obs = new MutationObserver(() => { if (!camada.innerHTML) { obs.disconnect(); if (!feito) { cvUtilRecusado = true; reject(Object.assign(new Error('Confirmação cancelada.'), { status: 403 })); } } });
        obs.observe(camada, { childList: true });
        form.addEventListener('submit', async (e) => {
          e.preventDefault(); e.stopPropagation();
          if (!campo.value) { erro.textContent = 'Indique a palavra-passe.'; campo.setAttribute('aria-invalid', 'true'); campo.focus(); return; }
          const botao = $('[form="c1-reaut"]', dlg); botao.disabled = true; erro.textContent = '';
          try {
            await pedir('auth/confirmar', { palavra: campo.value });
            feito = true; cvUtilRecusado = false; closeLayer(); resolve();
            setTimeout(preencherCofre, 0);
          } catch (x) { erro.textContent = x.status ? x.message : 'Servidor indisponível.'; campo.value = ''; campo.setAttribute('aria-invalid', 'true'); campo.focus(); botao.disabled = false; }
        });
      });
    }).finally(() => { reautC1 = null; });
    return reautC1;
  }

  /* S23 em modo real: separadores Utilizadores e Cargos e permissões (DECISIONS 2026-12-15).
     Só o Administrador altera; o servidor confirma cada ação (worker/cargos.mjs, worker/utilizadores.mjs). */
  const PERFIS_C1 = { SG: 'Sócio-gerente (Administrador)', AD: 'Administrador', AF: 'Administrativo', CC: 'Contabilista certificado', TC: 'Técnico de contabilidade', AU: 'Auditor (só leitura)' };
  const COLUNAS_C1 = [['consultar', 'Consultar'], ['criar', 'Criar'], ['editar', 'Editar'], ['eliminar', 'Eliminar']];
  const c1 = { tab: 'utilizadores', cargos: null, catalogo: [], voltarFoco: null };
  const geridor = () => !!app.cap?.administrar;
  const sessoesC1 = (n) => n === 1 ? '1 sessão terminada.' : n + ' sessões terminadas.';
  function permissoesC1() {
    const admin = geridor();
    const tabs = [['utilizadores', 'Utilizadores'], ['desativadas', 'Desativadas'], ['cargos', 'Cargos e permissões']];
    const acao = !admin ? '' : c1.tab === 'desativadas' ? '' : c1.tab === 'utilizadores' ? `<button type="button" class="btn btn-primary" data-c1="criar">${ic('i-plus')}Criar utilizador</button>`
      : `<button type="button" class="btn btn-primary" data-c1="cargo-novo">${ic('i-plus')}Adicionar cargo</button>`;
    return page('Utilizadores e permissões', admin ? 'Cada alteração fica no registo de ações.' : 'Só o Administrador gere contas e cargos.', acao,
      `<div class="tabs" role="tablist" aria-label="Equipa e permissões">${tabs.map(([k, l]) => `<button type="button" role="tab" class="tab" id="c1-tab-${k}" aria-controls="c1-painel" aria-selected="${k === c1.tab}" tabindex="${k === c1.tab ? 0 : -1}" data-c1-tab="${k}">${l}</button>`).join('')}</div>
      <div role="tabpanel" id="c1-painel" aria-labelledby="c1-tab-${c1.tab}">${c1.tab === 'utilizadores' || c1.tab === 'desativadas' ? `<div data-c1-utilizadores>${stateBox('loading')}</div>` : `<div data-c1-cargos>${stateBox('loading')}</div>`}</div>`);
  }
  async function carregarUtilizadoresC1() {
    const alvo = document.querySelector('[data-c1-utilizadores]'); if (!alvo) return;
    const admin = geridor();
    try {
      const { utilizadores: todos } = await pedir('utilizadores'); c1.utilizadores = todos;
      const naAba = c1.tab === 'desativadas';
      const utilizadores = todos.filter((u) => naAba ? !u.ativo : u.ativo);
      const nDes = todos.filter((u) => !u.ativo).length;
      const tabDes = document.getElementById('c1-tab-desativadas'); if (tabDes) tabDes.innerHTML = 'Desativadas' + (nDes ? ` <span class="tab-n">${nDes}</span>` : '');
      const data = (t) => t ? new Date(t).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }) : 'Nunca';
      const estado = (u) => !u.ativo ? tone('Desativado', 'neutral', 'st-na') : u.bloqueado ? tone('Bloqueado (falhas)', 'warning', 'st-ad') : u.deve_mudar_pw ? tone('Palavra temporária', 'info', 'i-key') : tone('Ativo', 'success', 'i-check');
      const acoes = (u) => {
        const b = (acao, rot, cls = 'btn') => `<button type="button" class="${cls}" data-c1="${acao}" data-id="${esc(u.id)}" data-nome="${esc(u.nome)}" data-cargo="${esc(u.cargo || '')}">${esc(rot)}</button>`;
        if (!u.ativo) return b('configurar', 'Editar') + b('reativar', 'Reativar');
        const eu = u.id === app.me, no = (...x) => '<li>' + b(...x) + '</li>';
        return b('configurar', 'Editar') + `<details class="cl-menu"><summary aria-label="Mais ações para ${esc(u.nome)}">${ic('i-dots')}</summary><ul>${u.bloqueado ? no('desbloquear', 'Desbloquear conta', '') : ''}${eu ? '' : no('cargo-mudar', 'Mudar cargo', '') + no('repor', 'Repor palavra-passe', '')}${no('terminar', eu ? 'Terminar outras sessões' : 'Terminar sessões', '')}${eu ? '' : no('desativar', 'Desativar conta', 'perigo')}</ul></details>`;
      };
      alvo.innerHTML = table([
        { h: 'Nome', f: (u) => esc(u.nome) + (u.id === app.me ? ' <span class="muted">(você)</span>' : '') }, { h: 'Email', f: (u) => esc(u.email) },
        { h: 'Cargo', f: (u) => esc((u.cargo_nome || PERFIS_C1[u.perfil] || u.perfil).replace(/\s*\(antigo\)\s*$/i, '')) }, { h: 'Último acesso', f: (u) => data(u.ultimo_acesso) },
        { h: 'Estado', f: estado },
        ...(admin ? [{ h: 'Sessões ativas', f: (u) => String(u.sessoes ?? 0), cls: 'num' }, { h: '<span class="sr-only">Ações</span>', f: (u) => `<div class="acoes-linha">${acoes(u)}</div>` }] : []),
      ], utilizadores, { label: naAba ? 'Contas desativadas' : 'Utilizadores', empty: naAba ? 'Nenhuma conta desativada. As contas desativadas ficam aqui para consulta e podem ser reativadas.' : 'Sem utilizadores.' });
    } catch (x) { alvo.innerHTML = stateBox('error', { compact: true, title: 'Lista indisponível', text: x.status === 403 ? 'Sem permissão para ver a equipa.' : 'Não foi possível carregar a equipa.', actions: '<button type="button" class="btn btn-primary" data-c1="utilizadores-repetir">Tentar novamente</button>' }); }
  }

  /* ---------- Cargos ---------- */
  async function obterCargosC1() {
    const d = await pedir('cargos');
    c1.cargos = d.cargos; c1.catalogo = d.catalogo;
    return d.cargos;
  }
  const ambitoC1 = (a) => a === 'todos' ? 'Todos os clientes' : 'Só a sua carteira';
  const totalC1 = () => c1.catalogo.reduce((n, a) => n + a.acoes.filter((x) => x.chave).length, 0);
  async function carregarCargosC1(foco) {
    const alvo = document.querySelector('[data-c1-cargos]'); if (!alvo) return;
    try { await obterCargosC1(); } catch (x) {
      alvo.innerHTML = stateBox('error', { compact: true, title: 'Cargos indisponíveis', text: x.status === 403 ? 'Sem permissão para ver os cargos.' : 'Não foi possível carregar os cargos.', actions: '<button type="button" class="btn btn-primary" data-c1="cargos-repetir">Tentar novamente</button>' });
      return;
    }
    desenharCargosC1(foco);
  }
  function desenharCargosC1(foco) {
    const alvo = document.querySelector('[data-c1-cargos]'); if (!alvo) return;
    const admin = geridor();
    const etiqueta = (c) => esc(c.nome.replace(/\s*\(antigo\)\s*$/i, '')) + (c.sistema ? ' ' + tone('Sistema', 'info') : '') + (c.legado ? ' ' + tone('perfil anterior', 'neutral') : '');
    const lista = table([
      { h: 'Cargo', f: etiqueta }, { h: 'Clientes visíveis', f: (c) => ambitoC1(c.ambito) },
      { h: 'Permissões', f: (c) => c.sistema ? 'Todas' : `${c.permissoes.length} de ${totalC1()}`, cls: 'num' },
      { h: 'Contas ativas', f: (c) => String(c.utilizadores), cls: 'num' },
      { h: '<span class="sr-only">Ações</span>', f: (c) => `<a class="btn btn-sm" href="${esc(url('s23-permissoes', { cargo: c.id }))}" data-c1-cargo-link="${esc(c.id)}">${admin && !c.sistema ? 'Editar permissões' : 'Ver permissões'}<span class="sr-only"> de ${esc(c.nome.replace(/\s*\(antigo\)\s*$/i, "") + (c.legado ? " (perfil anterior)" : ""))}</span></a>` },
    ], c1.cargos, { label: 'Cargos', empty: 'Ainda não há cargos.', emptyActions: admin ? '<button type="button" class="btn btn-primary" data-c1="cargo-novo">Adicionar cargo</button>' : '' });
    const aviso = c1.cargos.some((c) => c.legado) ? '<p class="muted mt-4">Os cargos de perfil anterior mantêm o acesso que as contas de contabilista, técnico ou auditor já tinham. O destino dessas contas está por decidir.</p>' : '';
    alvo.innerHTML = lista + aviso;
    // Ao voltar da página do cargo, o foco regressa ao botão de onde se saiu.
    const alvoFoco = foco || c1.voltarFoco; c1.voltarFoco = null;
    if (alvoFoco) document.querySelector(alvoFoco)?.focus();
  }
  /* Edição de um cargo numa página própria (#/s23-permissoes?cargo=<id> ou cargo=novo): a matriz não abre por baixo da lista. */
  function paginaCargoC1(id) {
    c1.tab = 'cargos';
    const voltar = `<a class="btn" href="#/s23-permissoes" data-c1="cargo-fechar" data-id="${esc(id)}">${ic('i-left')}Voltar aos cargos</a>`;
    return page(id === 'novo' ? 'Novo cargo' : 'Cargo', 'Permissões', voltar, `<div class="c1-cargo-pagina" data-c1-cargo-pagina="${esc(id)}">${stateBox('loading')}</div>`);
  }
  async function carregarPaginaCargoC1() {
    const alvo = document.querySelector('[data-c1-cargo-pagina]'); if (!alvo) return;
    const id = alvo.dataset.c1CargoPagina;
    try { await obterCargosC1(); } catch (x) {
      alvo.innerHTML = stateBox('error', { compact: true, title: 'Cargo indisponível', text: x.status === 403 ? 'Sem permissão para ver os cargos.' : 'Não foi possível carregar o cargo.', actions: '<a class="btn btn-primary" href="#/s23-permissoes">Voltar aos cargos</a>' });
      return;
    }
    if (!alvo.isConnected) return;
    const c = id === 'novo' ? null : c1.cargos.find((x) => x.id === id);
    if (id !== 'novo' && !c) { alvo.innerHTML = stateBox('empty', { compact: true, title: 'Cargo não encontrado', text: 'O cargo pode ter sido eliminado.', actions: '<a class="btn btn-primary" href="#/s23-permissoes">Voltar aos cargos</a>' }); return; }
    if (id === 'novo' && !geridor()) { location.replace('#/s23-permissoes'); return; }
    const ler = !geridor() || !!c?.sistema;
    const titulo = c ? (ler ? 'Permissões de ' : 'Editar ') + c.nome : 'Novo cargo';
    const h1 = document.getElementById('ptitle'); if (h1) h1.textContent = titulo;
    document.title = titulo + ' | Razão Dinâmica ERP';
    alvo.innerHTML = editorCargoC1(c);
    if (!ler) document.getElementById('c1-cargo-nome')?.focus({ preventScroll: true });
  }
  const sairCargoC1 = (id, aviso) => { c1.tab = 'cargos'; c1.voltarFoco = id && id !== 'novo' ? `[data-c1-cargo-link="${id}"]` : '[data-c1="cargo-novo"]'; if (aviso) app.aviso = aviso; location.hash = '#/s23-permissoes'; };
  // Matriz: linhas = áreas, colunas = ações gerais; ações próprias ficam à parte. Só aparecem ações que a API suporta.
  function editorCargoC1(c) {
    const admin = geridor(); const sistema = !!c?.sistema; const ler = !admin || sistema;
    const tem = (k) => sistema || (c?.permissoes || []).includes(k);
    const caixa = (a, x) => {
      if (x.base) return `<span class="c1-incl">${ic('i-check')}Incluído${x.nota ? `<small>${esc(x.nota)}</small>` : ''}</span>`;
      const bloq = ler || x.soAdmin;
      const marca = x.soAdmin ? sistema : tem(x.chave);
      return `<label class="c1-op"><input type="checkbox" name="perm" value="${esc(x.chave)}" ${marca ? 'checked' : ''} ${bloq ? 'disabled' : ''} ${x.requer ? `data-requer="${esc(x.requer.join(' '))}"` : ''}>
        <span>${esc(x.rotulo)}${x.soAdmin ? '<small>Só Administrador</small>' : ''}</span></label>`;
    };
    const linhas = c1.catalogo.map((a) => {
      const cols = COLUNAS_C1.map(([k, rot]) => {
        const x = a.acoes.find((y) => y.acao === k);
        return `<td data-col="${rot}">${x ? caixa(a, x) : `<span class="c1-na">Não disponível<span class="sr-only"> em ${esc(a.rotulo)}</span></span>`}</td>`;
      }).join('');
      const esp = a.acoes.filter((y) => y.acao === 'especifica');
      return `<tr><th scope="row">${esc(a.rotulo)}</th>${cols}<td data-col="Ações específicas">${esp.length ? `<div class="c1-lista">${esp.map((x) => caixa(a, x)).join('')}</div>` : '<span class="c1-na">Nenhuma</span>'}</td></tr>`;
    }).join('');
    const titulo = c ? (ler ? 'Permissões de ' : 'Editar ') + c.nome : 'Novo cargo';
    const nota = sistema ? 'O cargo Administrador tem sempre todas as permissões e não pode ser alterado. Garante o acesso de recuperação do gabinete.'
      : !admin ? 'Só o Administrador altera cargos.' : 'As alterações valem logo para as contas com este cargo, incluindo sessões abertas.';
    const podeEliminar = admin && c && !sistema && c.utilizadores === 0;
    return `<section class="panel" aria-label="${esc(titulo)}"><div class="panel-body">
      <form id="c1-cargo" data-id="${esc(c?.id || '')}" data-ver="${c?.ver ?? ''}" novalidate>
        <p class="sub">${esc(nota)}</p>
        <div class="grid g-2"><div class="field"><label for="c1-cargo-nome">Nome do cargo</label><input class="input" id="c1-cargo-nome" name="nome" maxlength="60" required autocomplete="off" value="${esc(c?.nome || '')}" ${ler ? 'readonly' : ''} aria-describedby="c1-cargo-erro"></div>
        <div class="field"><label for="c1-cargo-ambito">Clientes visíveis</label><select class="select" id="c1-cargo-ambito" name="ambito" ${ler ? 'disabled' : ''}>
          ${[['todos', 'Todos os clientes'], ['carteira', 'Só os clientes onde é responsável']].map(([v, l]) => `<option value="${v}" ${(c?.ambito || 'todos') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
        <div class="table-wrap" role="region" aria-label="Matriz de permissões" tabindex="0"><table class="dt c1-matriz"><caption class="sr-only">Permissões por área e ação</caption>
          <thead><tr><th scope="col">Área</th>${COLUNAS_C1.map(([, r]) => `<th scope="col">${r}</th>`).join('')}<th scope="col">Ações específicas</th></tr></thead><tbody>${linhas}</tbody></table></div>
        <p class="err" role="alert" id="c1-cargo-erro" data-c1-cargo-erro></p>
        <div class="actions c1-acoes">${ler ? '<button type="button" class="btn" data-c1="cargo-fechar">Fechar</button>' : `<button type="submit" class="btn btn-primary">${c ? 'Guardar alterações' : 'Criar cargo'}</button><button type="button" class="btn" data-c1="cargo-fechar">Cancelar</button>`}
          ${podeEliminar ? `<button type="button" class="btn btn-danger" data-c1="cargo-eliminar" data-id="${esc(c.id)}" data-nome="${esc(c.nome)}">Eliminar cargo</button>` : ''}</div>
      </form></div></section>`;
  }
  // Dependências: marcar uma permissão marca a de que depende; desmarcar esta desmarca as dependentes.
  document.addEventListener('change', (e) => {
    const cx = e.target.closest('#c1-cargo input[name="perm"]'); if (!cx) return;
    const form = cx.form; const todas = [...form.querySelectorAll('input[name="perm"]')];
    if (cx.checked) for (const k of (cx.dataset.requer || '').split(' ').filter(Boolean)) { const r = todas.find((x) => x.value === k); if (r) r.checked = true; }
    else for (const d of todas.filter((x) => (x.dataset.requer || '').split(' ').includes(cx.value))) d.checked = false;
  });
  document.addEventListener('submit', async (e) => {
    const form = e.target.closest('#c1-cargo'); if (!form) return;
    e.preventDefault(); e.stopPropagation();
    const erro = form.querySelector('[data-c1-cargo-erro]'); const botao = form.querySelector('[type="submit"]'); const nome = form.elements.nome;
    const v = { nome: nome.value.trim(), ambito: form.elements.ambito.value, permissoes: [...form.querySelectorAll('input[name="perm"]:checked:not(:disabled)')].map((x) => x.value) };
    if (v.nome.length < 2 || v.nome.length > 60) { erro.textContent = 'Indique um nome entre 2 e 60 caracteres.'; nome.setAttribute('aria-invalid', 'true'); nome.focus(); return; }
    nome.removeAttribute('aria-invalid'); erro.textContent = ''; botao.disabled = true; const rotulo = botao.textContent; botao.textContent = 'A guardar…';
    try {
      const id = form.dataset.id;
      const r = id ? await pedir('cargos/editar', { id, ver: Number(form.dataset.ver), ...v }) : await pedir('cargos', v);
      sairCargoC1(r.cargo.id, id ? 'Permissões do cargo ' + r.cargo.nome + ' guardadas.' : 'Cargo ' + r.cargo.nome + ' criado.');
    } catch (x) {
      erro.textContent = x.status ? x.message : 'Servidor indisponível. Tente novamente.'; botao.disabled = false; botao.textContent = rotulo;
      if (x.status === 409 || x.status === 422) nome.focus(); else botao.focus();
    }
  });
  function escolherCargoC1(titulo, texto, atual, okLabel, aoEscolher, soNovos) {
    const opcoes = c1.cargos.filter((c) => !soNovos || !c.legado).map((c) => `<option value="${esc(c.id)}" ${c.id === atual ? 'selected' : ''}>${esc(cargoLegivel(c.nome))}</option>`).join('');
    openLayer('modal', titulo, `<form id="c1-escolher" novalidate><p>${esc(texto)}</p><div class="field"><label for="c1-escolher-cargo">Cargo</label><select class="select" id="c1-escolher-cargo" name="cargo">${opcoes}</select></div><p class="err" role="alert" data-c1-erro></p></form>`,
      `${btn('Cancelar', { action: 'close-layer' })}<button type="submit" class="btn btn-primary" form="c1-escolher">${esc(okLabel)}</button>`, (d) => {
        const form = $('#c1-escolher', d);
        form.addEventListener('submit', async (e) => {
          e.preventDefault(); e.stopPropagation();
          const botao = $('[form="c1-escolher"]', d); botao.disabled = true;
          try { await aoEscolher(form.elements.cargo.value); }
          catch (x) { $('[data-c1-erro]', form).textContent = x.status ? x.message : 'Servidor indisponível.'; botao.disabled = false; }
        });
      });
  }
  const pedirListasC1 = () => {
    const a = document.querySelector('[data-c1-utilizadores]'); if (a && !a.dataset.c1Pedido) { a.dataset.c1Pedido = '1'; carregarUtilizadoresC1(); }
    const g = document.querySelector('[data-c1-cargos]'); if (g && !g.dataset.c1Pedido) { g.dataset.c1Pedido = '1'; carregarCargosC1(); }
    const p = document.querySelector('[data-c1-cargo-pagina]'); if (p && !p.dataset.c1Pedido) { p.dataset.c1Pedido = '1'; carregarPaginaCargoC1(); }
  };
  window.addEventListener('hashchange', () => setTimeout(pedirListasC1, 0));
  const observadorC1 = new MutationObserver(pedirListasC1);
  observadorC1.observe(document.body, { childList: true, subtree: true });
  // Separadores com setas, Home e End (padrão WAI-ARIA); ativar mostra logo o painel.
  const mudarTabC1 = (k) => { c1.tab = k; render(); setTimeout(() => document.getElementById('c1-tab-' + k)?.focus(), 0); };
  document.addEventListener('keydown', (e) => {
    const t = e.target.closest('[data-c1-tab]'); if (!t) return;
    const ks = ['utilizadores', 'cargos']; const i = ks.indexOf(t.dataset.c1Tab);
    const n = e.key === 'ArrowRight' ? (i + 1) % 2 : e.key === 'ArrowLeft' ? (i + 1) % 2 : e.key === 'Home' ? 0 : e.key === 'End' ? 1 : -1;
    if (n < 0) return; e.preventDefault(); mudarTabC1(ks[n]);
  });
  // Palavra temporária mostrada uma única vez, para entregar por canal à parte.
  function mostrarTemporariaC1(nome, palavra) {
    openLayer('modal', 'Palavra-passe temporária', `<p>Entregue esta palavra-passe a ${esc(nome)} por um canal à parte. Não volta a ser mostrada e terá de ser mudada no primeiro acesso.</p>
      <p><code data-c1-temp style="font-size:16px;user-select:all">${esc(palavra)}</code></p>`, `<button type="button" class="btn" data-c1-copiar>Copiar</button>${btn('Fechar', { cls: 'btn-primary', action: 'close-layer' })}`, (d) => {
      $('[data-c1-copiar]', d).addEventListener('click', async () => { try { await navigator.clipboard.writeText(palavra); toast('Palavra-passe copiada.'); } catch { toast('Não foi possível copiar.', { error: true }); } });
    });
  }
  // Configuração de uma conta: dados e permissões próprias. Só o Administrador chega aqui e o servidor volta a confirmar.
  async function configurarUtilizadorC1(id) {
    const u = (c1.utilizadores || []).find((x) => x.id === id); if (!u) return;
    try { await obterCargosC1(); } catch { toast('Não foi possível carregar os cargos.', { error: true }); return; }
    const ligado = u.exigir_palavra_cofre !== 0, eu = id === app.me;
    const opcoesCargo = c1.cargos.filter((c) => !c.legado || c.id === u.cargo).map((c) => `<option value="${esc(c.id)}" ${c.id === u.cargo ? 'selected' : ''}>${esc(c.nome.replace(/\s*\(antigo\)\s*$/i, ''))}</option>`).join('');
    openLayer('modal', 'Editar colaborador', `<form id="c1-config" novalidate>
      <h3 class="c1-sec">Perfil</h3>
      <div class="field"><label for="c1-ed-nome">Nome</label><input class="input" id="c1-ed-nome" name="nome" maxlength="120" required autocomplete="off" value="${esc(u.nome)}"></div>
      <div class="field"><label for="c1-ed-email">Email</label><input class="input" id="c1-ed-email" name="email" type="email" maxlength="200" required autocomplete="off" value="${esc(u.email)}"></div>
      <div class="field"><label for="c1-ed-cargo">Cargo</label><select class="select" id="c1-ed-cargo" name="cargo" ${eu ? 'disabled' : ''}>${opcoesCargo}</select>${eu ? '<p class="sub">O seu próprio cargo só pode ser mudado por outro Administrador.</p>' : ''}</div>
      <div class="field"><label for="c1-ed-palavra">Nova palavra-passe</label><input class="input" id="c1-ed-palavra" name="palavra" type="password" minlength="12" maxlength="128" autocomplete="new-password" placeholder="Deixe vazio para manter a atual">
        <p class="sub">${eu ? 'Terá de confirmar a sua palavra-passe atual.' : 'A pessoa terá de a mudar no primeiro acesso.'} Mínimo 12 caracteres, com letras e números. Mudar o email, o cargo ou a palavra-passe termina as sessões abertas da conta.</p></div>
      <h3 class="c1-sec">Permissões</h3>
      <label class="c1-inter"><span>Exigir palavra-passe para consultar credenciais</span><input type="checkbox" role="switch" name="exigir" ${ligado ? 'checked' : ''} aria-describedby="c1-config-nota"></label>
      <p class="sub" id="c1-config-nota">Esta opção não dá acesso ao cofre: o cargo continua a decidir quem consulta credenciais. Para a desligar, terá de confirmar a sua própria palavra-passe.</p>
      <p class="err" role="alert" data-c1-erro></p></form>`,
    `${btn('Cancelar', { action: 'close-layer' })}<button type="submit" class="btn btn-primary" form="c1-config">Guardar</button>`, (d) => {
      const form = $('#c1-config', d);
      form.addEventListener('submit', async (e) => {
        e.preventDefault(); e.stopPropagation();
        const erro = $('[data-c1-erro]', form), botao = $('[form="c1-config"]', d);
        const nome = form.elements.nome.value.trim(), email = form.elements.email.value.trim(), palavra = form.elements.palavra.value, cargo = form.elements.cargo.value, exigir = form.elements.exigir.checked;
        if (nome.length < 2) { erro.textContent = 'Indique o nome.'; return; }
        if (!/.+@.+\..+/.test(email)) { erro.textContent = 'Indique um email válido.'; return; }
        if (palavra && (palavra.length < 12 || !/[a-zà-ú]/i.test(palavra) || !/\d/.test(palavra))) { erro.textContent = 'A palavra-passe deve ter pelo menos 12 caracteres, com letras e números.'; return; }
        const dados = { id };
        if (nome !== u.nome) dados.nome = nome;
        if (email.toLowerCase() !== u.email) dados.email = email;
        if (palavra) dados.palavra = palavra;
        if (!eu && cargo !== u.cargo) dados.cargo = cargo;
        const perfilMuda = Object.keys(dados).length > 1;
        if (!perfilMuda && exigir === ligado) { closeLayer(); return; }
        botao.disabled = true; erro.textContent = '';
        try {
          if (perfilMuda) await pedirC1('utilizadores/editar', dados, 'Para esta ação sensível, confirme a sua palavra-passe.');
          if (exigir !== ligado) await pedirC1('utilizadores/cofre', { id, exigir }, 'Para deixar de exigir a palavra-passe a esta conta, confirme a sua.');
          closeLayer(); toast('Dados de ' + nome + ' guardados.'); carregarUtilizadoresC1();
        } catch (x) {
          const msg = x.status ? x.message : 'Servidor indisponível.';
          if (form.isConnected) { erro.textContent = msg; botao.disabled = false; } else toast(msg + ' A alteração não foi guardada.', { error: true });
        }
      });
    });
  }
  async function criarUtilizadorC1() {
    try { await obterCargosC1(); } catch { toast('Não foi possível carregar os cargos.', { error: true }); return; }
    const opcoes = c1.cargos.filter((c) => !c.legado).map((c) => `<option value="${esc(c.id)}" ${c.id === 'administrativo' ? 'selected' : ''}>${esc(c.nome)}</option>`).join('');
    openLayer('modal', 'Cadastrar colaborador', `<form id="c1-novo" novalidate>
      <div class="field"><label for="c1-nome">Nome</label><input class="input" id="c1-nome" name="nome" maxlength="120" required autocomplete="off"></div>
      <div class="field"><label for="c1-email">Email profissional</label><input class="input" id="c1-email" name="email" type="email" maxlength="200" required autocomplete="off"></div>
      <div class="field"><label for="c1-cargo">Cargo</label><select class="select" id="c1-cargo" name="cargo">${opcoes}</select></div>
      <p class="sub">É gerada uma palavra-passe temporária, mostrada uma única vez.</p><p class="err" role="alert" data-c1-erro></p></form>`,
    `${btn('Cancelar', { action: 'close-layer' })}<button type="submit" class="btn btn-primary" form="c1-novo">Criar</button>`, (d) => {
      const form = $('#c1-novo', d);
      form.addEventListener('submit', async (e) => {
        e.preventDefault(); e.stopPropagation();
        const v = Object.fromEntries(new FormData(form)); const erro = $('[data-c1-erro]', form); const botao = $('[form="c1-novo"]', d);
        if (!v.nome.trim() || !/.+@.+\..+/.test(v.email)) { erro.textContent = 'Indique o nome e um email válido.'; return; }
        botao.disabled = true; erro.textContent = '';
        try { const r = await pedirC1('utilizadores', { nome: v.nome.trim(), email: v.email.trim(), cargo: v.cargo }, 'Para esta ação sensível, confirme a sua palavra-passe.'); mostrarTemporariaC1(v.nome.trim(), r.palavra); carregarUtilizadoresC1(); }
        catch (x) { erro.textContent = x.status ? x.message : 'Servidor indisponível.'; botao.disabled = false; }
      });
    });
  }
  // Com trabalho aberto, a conta só se desativa depois de escolhido quem o recebe (B07).
  function desativarComDestinoC1(id, nome, t, feito) {
    const linhas = [[t.clientes, 'cliente', 'clientes'], [t.obrigacoes, 'obrigação por concluir', 'obrigações por concluir'], [t.tarefas, 'tarefa aberta', 'tarefas abertas'], [t.impedimentos, 'impedimento por resolver', 'impedimentos por resolver']].filter(([n]) => n);
    const pessoas = R.users.filter((u) => u.id !== id && (u.resp || !t.clientes && !t.obrigacoes)).map((u) => [u.id, u.name + (u.cargo ? ' (' + u.cargo + ')' : '')]);
    openLayer('modal', 'Desativar ' + nome, `<form id="c1-destino"><p>A conta deixa de entrar e as sessões abertas terminam já. Este trabalho passa para outra pessoa:</p>
      <ul class="rf-conf">${linhas.map(([n, um, varios]) => `<li>${plural(n, um, varios)}</li>`).join('')}</ul>
      <div class="field"><label for="c1-dest">Quem recebe o trabalho</label><select class="select" id="c1-dest" name="destino" required><option value="">Escolher pessoa</option>${opcoes(pessoas, '')}</select></div>
      <p class="muted">Horas, cronómetros, trabalho concluído e autoria ficam em nome de ${esc(nome)}.</p><p role="alert" class="err" data-c1-erro></p></form>`,
      `${btn('Cancelar', { action: 'close-layer' })}<button type="submit" class="btn btn-danger" form="c1-destino">Transferir e desativar</button>`, (d) => {
        $('form', d).addEventListener('submit', async (e) => {
          e.preventDefault(); e.stopPropagation(); const b = $('[form="c1-destino"]', d), erro = $('[data-c1-erro]', d); b.disabled = true; erro.textContent = '';
          try {
            const destino = e.target.elements.destino.value; await pedir('utilizadores/desativar', { id, destino });
            closeLayer(); feito('Conta desativada. O trabalho passou para ' + U(destino).name + '.'); await dRecarregarTudo();
          } catch (x) { erro.textContent = x.status ? x.message : 'Servidor indisponível.'; b.disabled = false; }
        });
      });
  }
  // Transferências mexem em clientes, obrigações e tarefas: volta a ler tudo, sem sair do ecrã.
  async function dRecarregarTudo() { try { await arrancar(); render(); } catch { toast('Recarregue a página para ver os dados atualizados.', { error: true }); } }
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-c1-tab]'); if (t) { if (t.dataset.c1Tab !== c1.tab) mudarTabC1(t.dataset.c1Tab); return; }
    const b = e.target.closest('[data-c1]'); if (!b) return;
    const { c1: acao, id, nome } = b.dataset;
    if (acao === 'criar') { criarUtilizadorC1(); return; }
    if (acao === 'configurar') { configurarUtilizadorC1(id); return; }
    if (acao === 'utilizadores-repetir') { carregarUtilizadoresC1(); return; }
    if (acao === 'cargos-repetir') { carregarCargosC1(); return; }
    if (acao === 'cargo-novo') { c1.tab = 'cargos'; location.hash = url('s23-permissoes', { cargo: 'novo' }); return; }
    if (acao === 'cargo-fechar') { e.preventDefault(); sairCargoC1(id || b.closest('form')?.dataset.id || 'novo'); return; }
    const feito = (msg) => { toast(msg); carregarUtilizadoresC1(); };
    const falhou = (x) => toast(x.status ? x.message : 'Servidor indisponível.', { error: true });
    if (acao === 'cargo-eliminar') confirmModal('Eliminar o cargo ' + nome, 'O cargo não tem contas atribuídas. A eliminação fica no registo de ações.', 'Eliminar cargo', () => pedir('cargos/eliminar', { id }).then(() => sairCargoC1('novo', 'Cargo eliminado.'), falhou), true);
    if (acao === 'cargo-mudar') {
      try { await obterCargosC1(); } catch { toast('Não foi possível carregar os cargos.', { error: true }); return; }
      escolherCargoC1('Mudar cargo de ' + nome, 'As sessões abertas de ' + nome + ' terminam para o novo acesso valer já.', b.dataset.cargo, 'Mudar cargo', async (cargo) => {
        const r = await pedirC1('utilizadores/cargo', { id, cargo }, 'Para esta ação sensível, confirme a sua palavra-passe.'); closeLayer(); feito('Cargo alterado. ' + sessoesC1(r.sessoesTerminadas));
      }, true);
    }
    if (acao === 'desativar') { let t; try { t = (await pedir('utilizadores/trabalho', { id })).trabalho; } catch (x) { falhou(x); return; }
      if (Object.values(t).some(Boolean)) { desativarComDestinoC1(id, nome, t, feito); return; } }
    if (acao === 'desativar') confirmModal('Desativar ' + nome, 'A conta deixa de entrar e as sessões abertas terminam já. Pode reativá-la depois.', 'Desativar ' + nome, () => pedir('utilizadores/desativar', { id }).then(() => feito('Utilizador desativado.'), falhou), true);
    if (acao === 'reativar') pedir('utilizadores/reativar', { id }).then((r) => feito(r && r.semCarteira ? 'Utilizador reativado, sem clientes atribuídos. A carteira anterior não é devolvida: atribua clientes em Carteira, se for preciso.' : 'Utilizador reativado.'), falhou);
    if (acao === 'desbloquear') confirmModal('Desbloquear ' + nome, 'A conta volta a poder entrar já. A palavra-passe e as sessões não mudam. Fica no registo de ações.', 'Desbloquear conta', () => pedir('utilizadores/desbloquear', { id }).then(() => feito('Conta desbloqueada.'), falhou));
    if (acao === 'terminar') confirmModal('Terminar sessões', id === app.me ? 'As suas outras sessões terminam; esta continua.' : 'Todas as sessões de ' + nome + ' terminam já.', 'Terminar sessões', () => pedir('utilizadores/sessoes/terminar', { id }).then((r) => feito(sessoesC1(r.total)), falhou), true);
    if (acao === 'repor') confirmModal('Repor palavra-passe de ' + nome, 'É gerada uma palavra-passe temporária e as sessões de ' + nome + ' terminam.', 'Repor palavra-passe', () => pedirC1('utilizadores/repor', { id }, 'Para esta ação sensível, confirme a sua palavra-passe.').then((r) => { mostrarTemporariaC1(nome, r.palavra); carregarUtilizadoresC1(); }, falhou), true);
  });
})();
