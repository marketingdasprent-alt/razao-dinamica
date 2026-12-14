/* Razão Dinâmica ERP, protótipo navegável. Router por hash, sem dependências. Dados: data.js (sintéticos). */
(function () {
  'use strict';
  const R = window.RD;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = (id, cls) => `<svg class="i ${cls || ''}" aria-hidden="true" focusable="false"><use href="#${id}"/></svg>`;
  const fmtD = (d) => (d ? d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
  const fmtDs = (d) => (d ? d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' }) : '');
  const eur = (n) => n.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });
  const U = (id) => R.users.find((u) => u.id === id) || { name: 'Sem responsável', initials: '?' };
  const C = (id) => fluxo.clientes?.find(c => c.id === id) || R.clients.find(c => c.id === id);
  const ST = (id) => R.STATES.find((s) => s.id === id);
  const OB = (id) => R.OBLIGATIONS.find((o) => o.id === id);
  const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  const app = {
    role: 'AD', perfil: null, density: 'normal', real: false, me: null, deveMudarPw: false,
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
  const referencia = { y: 2026, m: 10 };
  const refPeriodos = () => { const p = new Date(referencia.y, referencia.m - 1, 1); return [[p.getFullYear(), p.getMonth()], [referencia.y, referencia.m]]; };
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
  const entradaHistorico = (e) => [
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
    const { y, m, q, owner, regime, st, risk, soon, hidden, obligation, due } = app.map;
    return { y, m, q, owner, regime, st: st || '', risk: risk ? '1' : '0', soon: soon ? '1' : '0',
      cols: [...hidden].join(','), obligation: obligation || '', due: due || '' };
  }
  const linkMapa = () => url('s08-mapa-mensal', mapParams());
  const linkObrigacao = (c, o) => url('s09-detalhe-obrigacao', { ...mapParams(), c, o });
  function guardarMapaNaUrl() {
    if (parse().slug === 's08-mapa-mensal') history.replaceState(null, '', linkMapa());
  }
  function lerMapa(q) {
    const y = /^20\d{2}$/.test(q.y) ? Number(q.y) : referencia.y;
    const m = /^(?:[0-9]|1[01])$/.test(q.m) ? Number(q.m) : referencia.m;
    Object.assign(app.map, { y, m, q: q.q || '', st: ST(q.st) ? q.st : null,
      risk: q.risk === '1', soon: q.soon === '1',
      owner: R.users.some(u => u.id === q.owner) ? q.owner : '',
      regime: ['mensal', 'trimestral', 'isento53'].includes(q.regime) ? q.regime : '',
      obligation: OB(q.obligation)?.id || '', due: /^20\d{2}-\d{2}-\d{2}$/.test(q.due) ? q.due : '',
      hidden: q.cols === undefined ? new Set(['m30']) : new Set(q.cols.split(',').filter(id => OB(id))) });
  }
  async function pedir(path, body) {
    const resposta = await fetch('/api/' + path, body === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    const dados = await resposta.json();
    if (!resposta.ok) throw Object.assign(new Error(dados.erro), { status: resposta.status });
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
  async function gravar(pedidos) {
    if (!fluxo.pronto || fluxo.pendente) return null;
    fluxo.pendente = true;
    try {
      const { eventos } = await pedir(app.real ? 'obrigacoes/alterar' : 'fluxo', { pedidos });
      fluxo.eventos.push(...eventos);
      return eventos;
    } catch (error) {
      if (error.status === 409) {
        try { await (app.real ? recarregarPeriodos() : carregarFluxo()); render(); } catch { fluxo.pronto = false; }
      }
      toast(error.status ? error.message : 'Servidor local indisponível. Volte a carregar a página.', { error: true });
      return null;
    } finally { fluxo.pendente = false; }
  }
  function destino(cell) {
    if (!cell.due) return [];
    return (R.TRANSITIONS[cell.st] || []).map(st => st === 'prev' ? cell.prev : st)
      .filter(st => st && !roleBlocks(st));
  }
  function pedido(c, o, cell, st, extras = {}) {
    return { c, o, st, y: app.map.y, m: app.map.m, ver: cell.fluxoVer ? cell.ver : 0, ...extras };
  }
  function oferecerAnulacao(eventos, mensagem) {
    toast(mensagem, { undo: async () => {
      const anulados = await gravar(eventos.map(e => ({ y: e.y, m: e.m, c: e.c, o: e.o, st: e.from, ver: e.ver, anular: true })));
      if (anulados) { render(); toast('Alteração anulada e registada no histórico.'); }
    } });
  }

  /* ---------- Componentes base ---------- */
  const cellBadge = (c) => c.shown === 'at' ? `${badge('at')} <span class="muted" style="font-size:12px">trabalho: ${ST(c.st).label}</span>` : badge(c.st) + (c.lateInt ? ' ' + tone('Fora do prazo interno', 'warning', 'i-clock') : '');
  const badge = (st, opts) => { const s = ST(st); return `<span class="badge st-${s.id}">${ic(s.icon)}${esc((opts && opts.short) ? s.code : s.label)}</span>`; };
  const tone = (text, t, icon) => `<span class="badge b-${t}">${icon ? ic(icon) : ''}${esc(text)}</span>`;
  const avatar = (uid, sm) => { const u = U(uid); return `<span class="who"><span class="avatar ${sm ? 'sm' : ''}" aria-hidden="true">${esc(u.initials)}</span>${esc(u.name)}</span>`; };
  let fict = '<span class="tag-fict" title="Dado fictício">fictício</span>';
  const btn = (label, o) => { o = o || {}; return `<button type="button" class="btn ${o.cls || ''}" ${o.action ? `data-action="${o.action}"` : ''} ${o.attrs || ''}>${o.icon ? ic(o.icon) : ''}${label ? esc(label) : ''}</button>`; };
  const link = (href, label, cls, icon) => `<a class="btn ${cls || ''}" href="${href}">${icon ? ic(icon) : ''}${esc(label)}</a>`;
  const clientLink = (c) => `<a href="#/s06-ficha-cliente?id=${c.id}">${esc(c.name)}</a>`;
  function page(title, sub, actions, body) {
    return `<div class="page-head"><div class="titles"><h1 tabindex="-1" id="ptitle">${esc(title)}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${actions ? `<div class="actions">${actions}</div>` : ''}</div>${body}`;
  }
  function table(cols, rows, o) {
    o = o || {};
    const head = cols.map((c, i) => `<th scope="col" class="${c.cls || ''} ${i === 0 && o.sticky ? 'sticky-col' : ''}">${c.h}</th>`).join('');
    const body = rows.length ? rows.map((r) => `<tr>${cols.map((c, i) => i === 0 && o.sticky ? `<th scope="row" class="sticky-col ${c.cls || ''}" style="font-weight:400">${c.f(r)}</th>` : `<td class="${c.cls || ''}">${c.f(r)}</td>`).join('')}</tr>`).join('')
      : `<tr><td colspan="${cols.length}">${stateBox('empty', { compact: true, text: o.empty })}</td></tr>`;
    return `<div class="table-wrap" ${o.label ? `role="region" aria-label="${esc(o.label)}" tabindex="0"` : ''}><table class="dt"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>${o.pager || ''}</div>`;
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
    empty: { icon: 'i-inbox', t: 'Sem resultados', p: 'Nenhum registo corresponde aos filtros. Limpe os filtros ou crie um registo novo.' },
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
    const acts = { empty: btn('Limpar filtros', { action: 'clear-filters' }), error: btn('Tentar novamente', { cls: 'btn-primary', icon: 'i-refresh', action: 'toast', attrs: 'data-msg="Pedido repetido (simulação)."' }), denied: link('#/s23-permissoes', 'Pedir acesso temporário', 'btn-primary'), confirm: '', success: link('#/s14-fecho-mensal', 'Ver fecho mensal'), unavailable: btn('Verificar ligação', { icon: 'i-refresh', action: 'toast', attrs: 'data-msg="Integração ainda indisponível (simulação)."' }), expired: link('#/s01-login', 'Iniciar sessão novamente', 'btn-primary'), loading: '' };
    if (kind === 'loading') return `<div aria-busy="true" aria-live="polite"><span class="sr-only">A carregar</span>${[80, 60, 72, 50, 66].map((w) => `<div style="display:flex;gap:16px;padding:10px 0;border-bottom:1px solid var(--line)"><div class="skel" style="width:24%"></div><div class="skel" style="width:${w / 2}%"></div><div class="skel" style="width:12%"></div></div>`).join('')}</div>`;
    return `<div class="state-box ${s.cls || ''}" ${o.compact ? 'style="padding:24px"' : ''} role="${kind === 'error' ? 'alert' : 'status'}"><div class="st-ico">${ic(s.icon)}</div><h2>${esc(o.title || s.t)}</h2><p>${esc(o.text || s.p)}</p><div class="actions">${o.actions != null ? o.actions : acts[kind]}</div></div>`;
  }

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
  function openLayer(kind, title, body, foot, onMount) {
    closeLayer(true);
    app.lastFocus = document.activeElement;
    const L = $('#layer');
    const id = 'dlg-' + Date.now();
    L.innerHTML = `<div class="scrim" data-action="close-layer"></div><div class="${kind}" role="dialog" aria-modal="true" aria-labelledby="${id}"><div class="${kind}-head"><h2 id="${id}">${esc(title)}</h2><button type="button" class="btn btn-ghost btn-icon" data-action="close-layer" aria-label="Fechar">${ic('i-x')}</button></div><div class="${kind}-body">${body}</div>${foot ? `<div class="${kind}-foot">${foot}</div>` : ''}</div>`;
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
  const ALL = ['AF', 'AD'];
  const GESTAO = ['AD'];
  const NAV = [
    { g: 'Painel', flat: true, items: [['s03-dashboard', 'Painel', 'i-grid', ALL], ['s11-tarefas-lista', 'Tarefas', 'i-tasks', ALL, ['s12-tarefas-kanban', 's13-detalhe-tarefa']], ['s10-calendario-fiscal', 'Agenda fiscal', 'i-cal', ALL]] },
    { g: 'Clientes', icon: 'i-users', items: [['s04-clientes', 'Carteira de clientes', 'i-building', ALL, ['s05-novo-cliente', 's06-ficha-cliente']], ['s18-pedidos-documentos', 'Pedidos de documentos', 'i-inbox', ALL], ['s17-documentos', 'Gestão documental', 'i-file', ALL], ['s07-cofre-acessos', 'Cofre de acessos', 'i-key', ALL], ['s21-leads', 'Leads', 'i-funnel', ALL]] },
    { g: 'Operação fiscal', icon: 'i-map', items: [['meu-trabalho', 'O meu trabalho', 'i-user', ALL], ['s08-mapa-mensal', 'Mapa mensal', 'i-map', ALL], ['s14-fecho-mensal', 'Fecho mensal', 'i-check-sq', ALL]] },
    { g: 'Financeiro', icon: 'i-contract', items: [['s15-contratos', 'Contratos e avenças', 'i-contract', GESTAO], ['s16-honorarios', 'Honorários e cobranças', 'i-euro', GESTAO], ['s19-registo-horas', 'Registo de horas', 'i-clock', ALL], ['s20-rentabilidade', 'Rentabilidade', 'i-chart', GESTAO]] },
    { g: 'Gestão do gabinete', icon: 'i-gear', items: [['s22-equipa', 'Equipa', 'i-users', GESTAO], ['s23-permissoes', 'Permissões', 'i-shield', GESTAO], ['s24-relatorios', 'Relatórios', 'i-report', ALL], ['s25-auditoria', 'Auditoria', 'i-audit', GESTAO], ['s26-integracoes', 'Integrações', 'i-plug', GESTAO], ['s27-configuracoes', 'Configurações', 'i-gear', ALL]] }
  ];
  const EXTRA_PERM = { 's05-novo-cliente': ALL, 's09-detalhe-obrigacao': ALL };
  const navParent = (slug) => { for (const g of NAV) for (const it of g.items) if (it[0] === slug || (it[4] || []).includes(slug)) return it[0]; return slug === 's09-detalhe-obrigacao' ? 's08-mapa-mensal' : null; };
  function allowed(slug) {
    if (EXTRA_PERM[slug]) return EXTRA_PERM[slug].includes(app.role);
    for (const g of NAV) for (const it of g.items) if (it[0] === slug || (it[4] || []).includes(slug)) return it[3].includes(app.role);
    return true;
  }
  const ME = () => app.real ? app.me : ({ AF: 'u7', AD: 'u8' }[app.role]);
  const podeOrganizar = () => ALL.includes(app.role);
  const navCount = { 's11-tarefas-lista': () => { const n = tarefasVisiveis().filter(t => filtroCarteira(t) && t.col !== 'Concluída' && (t.due - R.TODAY) / 86400000 <= 2).length; return n ? `<span class="count" aria-label="${n} urgentes">${n}</span>` : ''; }, 's08-mapa-mensal': () => { const n = countMonth(periodo(referencia.y, referencia.m)).at; return n ? `<span class="count alert" aria-label="${n} em atraso">${n}</span>` : ''; }, 's18-pedidos-documentos': () => `<span class="count">${R.requests.filter(r => filtroCarteira(r) && r.status !== 'Respondido').length}</span>` };

  const atalhos = [
    ['#/s05-novo-cliente', 'i-plus', 'Novo cliente'],
    ['#/s11-tarefas-lista?acao=nova', 'i-tasks', 'Nova tarefa'],
    ['#/s18-pedidos-documentos?new=1', 'i-inbox', 'Pedir documentos'],
    ['#/s17-documentos', 'i-file', 'Registar documento']
  ];
  const atalhosPermitidos = () => atalhos.filter(([href]) => allowed(href.slice(2).split('?')[0]) &&
    (podeOrganizar() || !/[?]/.test(href)));
  function shell(slug, crumbs, inner, wide) {
    const nav = NAV.map((g) => {
      const items = g.items.filter((it) => it[3].includes(app.role));
      if (!items.length) return '';
      const active = items.some((it) => navParent(slug) === it[0]);
      const links = items.map((it) => `<li><a class="nav-link" href="#/${it[0]}" ${navParent(slug) === it[0] ? 'aria-current="page"' : ''}>${ic(it[2])}${it[1]}${navCount[it[0]] ? navCount[it[0]]() : ''}</a></li>`).join('');
      if (g.flat) return `<ul class="nav-top" role="list" aria-label="${g.g}">${links}</ul>`;
      return `<details class="nav-group" data-nav-group="${esc(g.g)}" ${active || navState.manualmente?.[g.g] === true ? 'open' : ''}><summary>${g.icon ? ic(g.icon) : ''}${g.g}</summary><ul role="list" aria-label="${g.g}">${links}</ul></details>`;

    }).join('');
    const roleOpts = R.ROLES.map((r) => `<option value="${r.id}" ${r.id === app.role ? 'selected' : ''}>${r.label}</option>`).join('');
    const me = ME();
    return `<div class="shell ${navState.recolhida ? 'sidebar-recolhida' : ''}">
      <aside class="sidebar" id="sidebar" aria-label="Navegação principal">
        <div class="brand"><a href="#/s03-dashboard"><img src="assets/logo-razao-dinamica-branca.png" alt="Razão Dinâmica, ir para o painel"></a><button type="button" class="btn btn-ghost btn-icon close-nav" data-action="nav-close" aria-label="Fechar menu">${ic('i-x')}</button></div>
        <nav aria-label="Áreas de trabalho">
          ${nav}
        </nav>
        <div class="nav-quick"><h2>Acesso rápido</h2>
          ${atalhosPermitidos().filter(([, , label]) => ['Novo cliente', 'Pedir documentos', 'Registar documento'].includes(label)).map(([href, icon, label]) => `<a href="${href}">${ic(icon)}${label}</a>`).join('')}
        </div>
        <details class="nav-reference"><summary>Protótipo</summary><a class="nav-link" href="#/s28-portal-dashboard">${ic('i-building')}Portal do cliente</a><a class="nav-link" href="#/navegacao">${ic('i-map')}Mapa de navegação</a><a class="nav-link" href="#/guia-estilo">${ic('i-grid')}Componentes</a></details>
        <div class="sidebar-foot"><span>${app.real ? 'Razão Dinâmica ERP' : 'Protótipo RD-01 · dados sintéticos de 09/12/2026'}</span><a class="legal-link" href="#/s02-legal">Informação legal</a></div>
      </aside>
      <div class="main">
        <header class="topbar">
          <button type="button" class="btn btn-ghost btn-icon menu-btn" data-action="nav-open" aria-label="Abrir menu" aria-controls="sidebar" aria-expanded="false">${ic('i-menu')}</button>
          <button type="button" class="btn btn-ghost btn-icon desktop-menu" data-action="nav-toggle" aria-label="${navState.recolhida ? 'Mostrar navegação lateral' : 'Recolher navegação lateral'}" aria-controls="sidebar" aria-expanded="${!navState.recolhida}">${ic('i-menu')}</button>
          <nav class="crumbs" aria-label="Localização" ${['s03-dashboard', 's04-clientes', 's06-ficha-cliente'].includes(slug) ? 'hidden' : ''}>${crumbs.map((c, i) => i === crumbs.length - 1 ? `<span class="cur" aria-current="page">${esc(c[0])}</span>` : `<a href="${c[1]}">${esc(c[0])}</a><span aria-hidden="true">/</span>`).join('')}</nav>
          <button type="button" class="search-global" data-action="cmdk" aria-label="Procurar cliente, NIF, documento ou tarefa (Ctrl K)">${ic('i-search')}<span>Procurar cliente, NIF, documento ou tarefa...</span><kbd>Ctrl K</kbd></button>
          <span class="spacer"></span>
          <button type="button" class="btn btn-ghost btn-icon theme-toggle" data-action="tema" aria-label="Alternar entre tema claro e escuro" title="Tema claro / escuro">${ic('i-sun')}${ic('i-moon')}</button>
          <button type="button" class="btn btn-ghost btn-icon bell" data-action="toast" data-msg="Sem notificações novas (simulação)." aria-label="Notificações">${ic('i-bell')}<span class="bell-dot" aria-hidden="true"></span></button>
          <div class="user-chip" title="${app.real ? 'Sessão iniciada' : 'Utilizador fictício. Clique para mudar de perfil (simulação).'}"><span class="avatar" aria-hidden="true">${esc(U(me).initials)}</span><span class="u-txt"><div class="u-name">${esc(U(me).name)}</div><div class="u-role">${esc(R.ROLES.find((r) => r.id === app.role).label)}</div></span>${app.real ? '' : `<span class="chev" aria-hidden="true">${ic('i-down')}</span><select class="role-select" data-action="role" aria-label="Simular papel (ver como)">${roleOpts}</select>`}</div>
          ${app.real ? `<button type="button" class="btn btn-sm" data-action="sair">Terminar sessão</button>` : ''}
        </header>
        <main id="conteudo" class="content ${wide ? 'wide' : ''}">${allowed(slug) ? inner() : page('Sem permissão', '', '', `<div class="panel">${stateBox('denied', { text: `O papel ${R.ROLES.find((r) => r.id === app.role).label} não tem acesso a este ecrã (ver ACCESS_CONTROL_MATRIX.md). Pode pedir um acesso temporário ao administrador, com motivo e prazo.` })}</div>`)}</main>
      </div>
    </div>`;
  }

  /* ---------- Ecrãs de autenticação ---------- */
  function authLayout(inner) {
    const cells = Array.from({ length: 48 }, (_, i) => `<i class="${[3, 9, 10, 17, 22, 25, 30, 33, 41].includes(i) ? 'f' : [14, 36].includes(i) ? 'g' : ''}"></i>`).join('');
    return `<div class="auth"><div class="auth-side"><img src="assets/logo-razao-dinamica-branca.png" alt="Razão Dinâmica"><p class="big">Cada cliente, cada obrigação, cada mês num só mapa.</p><div class="grid-art" aria-hidden="true">${cells}</div><p class="ledger">Área reservada à equipa do gabinete.${app.real ? '' : ' Acesso com autenticação de dois fatores.'} Os clientes entram pelo portal próprio.</p></div><main id="conteudo" class="auth-main"><div class="auth-card">${inner}</div></main></div>`;
  }
  const S = {};
  // S01 tem dois passos: credenciais e MFA (?passo=mfa)
  S['s01-login'] = (q) => q.passo === 'mfa' ? S.mfa() : authLayout(`<h1 tabindex="-1" id="ptitle">Iniciar sessão</h1><p class="sub">Use o email profissional do gabinete.</p>
    <form data-form="login" novalidate>
      <div class="field"><label for="em">Email</label><input class="input input-lg" id="em" type="email" autocomplete="username" placeholder="nome@exemplo.invalid" aria-describedby="em-err"><span class="err" id="em-err" hidden>${ic('i-alert', 'i-sm')}Indique um email válido.</span></div>
      <div class="field"><label for="pw">Palavra-passe</label><input class="input input-lg" id="pw" type="password" autocomplete="current-password" aria-describedby="pw-err"><span class="err" id="pw-err" hidden>${ic('i-alert', 'i-sm')}Indique a palavra-passe.</span></div>
      ${app.real ? '<p class="muted" style="font-size:13px">Esqueceu-se da palavra-passe? Peça ao administrador para a repor.</p><span class="err" id="login-err" role="alert" hidden></span>' : '<div class="row"><label class="check"><input type="checkbox"> Manter sessão neste dispositivo</label><a href="#/s02-recuperacao-acesso">Esqueci-me da palavra-passe</a></div>'}
      <button class="btn btn-primary btn-block" type="submit">${app.real ? 'Entrar' : 'Continuar'}</button>
    </form>
    <p class="muted mt-4 legal-login" style="font-size:13px">Ao entrar, aceita as regras de uso interno e fica ciente do registo de ações. <a href="#/s02-legal">Informação legal e privacidade</a>.</p>
    <p class="muted mt-4" style="font-size:13px">É cliente do gabinete? <a href="#/s28-portal-dashboard">Entrar no portal do cliente</a></p>`);
  S['s02-alterar-palavra'] = () => authLayout(`<h1 tabindex="-1" id="ptitle">Defina a sua palavra-passe</h1><p class="sub">A palavra-passe temporária só serve para o primeiro acesso. Escolha uma nova, com 12 ou mais caracteres, letras e números.</p>
    <form data-form="mudar-pw" novalidate>
      <div class="field"><label for="pw0">Palavra-passe atual</label><input class="input input-lg" id="pw0" type="password" autocomplete="current-password"></div>
      <div class="field"><label for="pw1">Nova palavra-passe</label><input class="input input-lg" id="pw1" type="password" autocomplete="new-password"></div>
      <div class="field"><label for="pw2">Repita a nova palavra-passe</label><input class="input input-lg" id="pw2" type="password" autocomplete="new-password"></div>
      <span class="err" id="mudar-err" role="alert" hidden></span>
      <button class="btn btn-primary btn-block" type="submit">Guardar e continuar</button>
    </form>`);
  S.mfa = () => authLayout(`<ol class="stepper" aria-label="Passos de início de sessão"><li class="done">Credenciais</li><li class="cur" aria-current="step">Verificação</li></ol><h1 tabindex="-1" id="ptitle">Verificação em dois passos</h1><p class="sub">Introduza o código de 6 dígitos da sua aplicação de autenticação.</p>
    <form data-form="mfa" novalidate><fieldset style="border:0;padding:0;margin:0 0 16px"><legend class="sr-only">Código de verificação</legend><div class="otp">${[1, 2, 3, 4, 5, 6].map((n) => `<input inputmode="numeric" maxlength="1" aria-label="Dígito ${n}" autocomplete="${n === 1 ? 'one-time-code' : 'off'}">`).join('')}</div></fieldset>
    <span class="err" id="otp-err" hidden style="margin-bottom:12px;display:flex">${ic('i-alert', 'i-sm')}O código tem 6 dígitos.</span>
    <button class="btn btn-primary btn-block" type="submit">Verificar e entrar</button></form>
    <div class="alert a-info mt-4">${ic('i-info')}<p>Neste protótipo qualquer código de 6 dígitos é aceite. Perdeu o dispositivo? <a href="#/s02-recuperacao-acesso">Usar código de recuperação</a></p></div>`);
  S['s02-recuperacao-acesso'] = () => authLayout(`<h1 tabindex="-1" id="ptitle">Recuperar acesso</h1><p class="sub">Enviamos uma ligação de redefinição válida por 30 minutos [Proposta].</p>
    <form data-form="recover" novalidate><div class="field"><label for="rem">Email</label><input class="input input-lg" id="rem" type="email" autocomplete="username"></div><button class="btn btn-primary btn-block" type="submit">Enviar ligação</button></form>
    <div id="recover-ok" hidden class="alert a-success mt-4" role="status">${ic('i-check')}<p>Se o email pertencer a uma conta ativa, recebe a ligação dentro de minutos. Por segurança, a resposta é igual para qualquer email.</p></div>
    <p class="mt-4" style="font-size:13px"><a href="#/s01-login">Voltar a iniciar sessão</a></p>
    <p class="muted" style="font-size:12px">A recuperação do segundo fator é feita pelo administrador, com verificação de identidade presencial ou por videochamada [Proposta].</p>`);

  /* ---------- Painel (S04) ---------- */
  function countMonth(rows) {
    const n = {}; R.STATES.forEach((s) => (n[s.id] = 0));
    rows.forEach((r) => Object.values(r.cells).forEach((c) => n[c.shown]++));
    return n;
  }
  S['meu-trabalho'] = (q) => {
    const filtros = { hoje: 'Hoje', semana: 'Esta semana', atraso: 'Em atraso', espera: 'A aguardar terceiros', todas: 'Todas' };
    const filtro = Object.hasOwn(filtros, q.f) ? q.f : 'todas';
    const dia = 86400000;
    const hoje = R.TODAY.getTime();
    const me = ME();
    const qtdDias = date => Math.round((date - hoje) / dia);
    const value = (tipo, titulo, cliente, prazo, estado, href, espera = false) =>
      ({ tipo, titulo, cliente, prazo, estado, href, espera });
    const tarefas = tarefasVisiveis().filter(t => t.owner === me && filtroCarteira(t) && t.col !== 'Concluída')
      .map(t => value('Tarefa', t.title, t.client, t.due, t.col, url('s13-detalhe-tarefa', { id: t.id, origem: 'trabalho', f: filtro })));
    const obrigacoes = periodo(referencia.y, referencia.m).flatMap(({ client, cells }) =>
      Object.entries(cells).filter(([, cell]) => cell.due && !['ok', 'su', 'na'].includes(cell.st) &&
        cell.owner === me)
        .map(([o, cell]) => value('Obrigação', OB(o).name, client.id, cell.due,
          ST(cell.shown).label, url('s09-detalhe-obrigacao', { ...referencia, c: client.id, o, origem: 'trabalho', f: filtro }),
          ['ad', 'bl'].includes(cell.st))));
    const pendencias = R.requests.filter(r => ALL.includes(app.role) && filtroCarteira(r) && r.status !== 'Respondido')
      .map(r => value('Pedido', r.title, r.client, r.due, r.status, url('s18-pedidos-documentos', { c: r.client, f: 'abertos' }), true));
    const semana = new Date(R.TODAY);
    semana.setDate(semana.getDate() - (semana.getDay() + 6) % 7);
    const inicio = qtdDias(semana);
    const items = [...tarefas, ...obrigacoes, ...pendencias].filter(item => {
      const d = qtdDias(item.prazo);
      if (filtro === 'hoje') return d === 0;
      if (filtro === 'semana') return d >= inicio && d < inicio + 7;
      if (filtro === 'atraso') return d < 0;
      if (filtro === 'espera') return item.espera;
      return true;
    }).sort((a, b) => a.prazo - b.prazo || Number(b.espera) - Number(a.espera));
    const recent = fluxo.eventos.filter(e => e.actor === U(me).name && e.role === app.role).slice(-5).reverse();
    return page('O meu trabalho', 'Tarefas, obrigações e pedidos da sua área de trabalho. Referência de demonstração: ' + fmtD(R.TODAY),
      link('#/s11-tarefas-lista', 'Abrir tarefas', '', 'i-tasks'),
      '<nav class="toolbar" aria-label="Filtrar trabalho">' + Object.entries(filtros).map(([id, label]) =>
        '<a class="btn' + (filtro === id ? ' btn-primary' : '') + '" href="' + url('meu-trabalho', { f: id }) +
        '"' + (filtro === id ? ' aria-current="page"' : '') + '>' + label + '</a>').join('') + '</nav>' +
      table([
        { h: 'Trabalho', f: i => '<a href="' + esc(i.href) + '">' + esc(i.titulo) + '</a><div class="sub">' + i.tipo + '</div>' },
        { h: 'Cliente', f: i => clientLink(C(i.cliente)) },
        { h: 'Prazo', f: i => fmtD(i.prazo) },
        { h: 'Estado', f: i => esc(i.estado) }
      ], items, { label: 'Trabalho prioritário', empty: 'Sem trabalho para este filtro.' }) +
      '<div class="mt-4">' + panel('Atividade recente', recent.length ? timeline(recent.map(entradaHistorico)) :
        '<p>Sem atividade guardada para este perfil.</p>') + '</div>');
  };

  S['s03-dashboard'] = () => {
    const rows = periodo(referencia.y, referencia.m); const n = countMonth(rows);
    const risks = [];
    rows.forEach((r) => Object.entries(r.cells).forEach(([ob, c]) => { if (c.shown === 'at' || c.shown === 'bl') risks.push({ r, ob, c }); }));
    const honorarios = allowed('s16-honorarios') ? R.fees.filter(filtroCarteira) : [];
    const totalFees = honorarios.reduce((a, f) => a + f.value, 0);
    const debt = honorarios.reduce((a, f) => a + f.debt, 0);
    const received = totalFees - debt;
    const debtors = honorarios.filter((f) => f.debt).length;
    const missing = R.requests.filter(q => filtroCarteira(q) && q.status !== 'Respondido').length;
    const newReq = R.requests.filter(q => filtroCarteira(q) && q.status === 'Enviado').length;
    const me = U(ME());
    const hour = new Date().getHours();
    const hello = hour < 12 ? 'Bom dia' : hour < 20 ? 'Boa tarde' : 'Boa noite';
    const dateTxt = R.TODAY.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const applicable = Object.values(n).reduce((a, b) => a + b, 0) - n.na;
    const pct = applicable ? Math.round(((n.su + n.ok) / applicable) * 100) : 0;
    const eurG = (v) => v.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR', useGrouping: 'always' }).replace(/\u00a0/g, ' ');
    const kpi = (cls, icon, label, value, chip, note, href) => `<a class="kpi-card ${cls}" href="${href}"><span class="ico">${ic(icon)}</span><span><span class="lbl">${label}</span><span class="val">${value}${chip ? `<small>${chip}</small>` : ''}</span>${note ? `<span class="note">${note}</span>` : ''}</span></a>`;
    const kpis = `<div class="kpi-row">
      ${kpi('danger', 'i-alert', 'Obrigações em atraso', n.at, `${n.bl} bloqueadas`, '', '#/s08-mapa-mensal?st=at')}
      ${kpi('ok', 'i-clock', 'Prontas para submissão', n.ps, `${n.rv} em revisão`, '', '#/s08-mapa-mensal?st=ps')}
      ${kpi('doc', 'i-file', 'Pedidos de documentos', missing, newReq ? `${newReq} sem resposta` : '', '', '#/s18-pedidos-documentos?f=abertos')}
      ${allowed('s16-honorarios') ? kpi('fee', 'i-euro', 'Honorários em dívida', eurG(debt), '', `${debtors} clientes${fict}`, '#/s16-honorarios?f=vencidos') : ''}</div>`;
    const tile = (cls, icon, v, label, href) => `<a class="stat-tile ${cls}" href="#/s08-mapa-mensal?${href}">${ic(icon)}<span><b>${v}</b><span>${label}</span></span></a>`;
    // Todos os clientes com trabalho em aberto, do mais urgente para o menos: bloqueada, atraso, documentação, revisão, pronta, execução, pendente
    const ordem = ['bl', 'at', 'ad', 'rv', 'ps', 'ex', 'pe'];
    const top = rows.map((r) => {
      const open = Object.entries(r.cells).filter(([, c]) => ordem.includes(c.shown));
      if (!open.length) return null;
      const worst = ordem.find((st) => open.some(([, c]) => c.shown === st));
      const mine = open.filter(([, c]) => c.shown === worst);
      const dues = mine.map(([, c]) => c.due).filter(Boolean).sort((x, y) => x - y);
      return { client: r.client, obs: mine.map(([ob]) => OB(ob).short), st: worst, due: dues[0] || null, rank: ordem.indexOf(worst), n: mine.length };
    }).filter(Boolean).sort((x, y) => (x.rank - y.rank) || (y.n - x.n) || ((x.due || 0) - (y.due || 0)));
    const mapRows = top.slice(0, 5).map((e) => `<tr data-fit-item><td><a class="cli" href="#/s06-ficha-cliente?id=${e.client.id}">${ic('i-building')}<span>${esc(e.client.name)}</span></a></td><td class="ob">${esc(e.obs.slice(0, 2).join(', '))}${e.obs.length > 2 ? ` +${e.obs.length - 2}` : ''}</td><td>${badge(e.st)}</td><td class="num">${e.due ? fmtDs(e.due) : ''}</td></tr>`).join('');
    const mapa = `<section class="card" aria-labelledby="h-mapa"><div class="card-head"><span class="ico">${ic('i-cal')}</span><div><h2 id="h-mapa">Mapa mensal de obrigações</h2><div class="sub">Novembro 2026 · ${rows.length} clientes</div></div><div class="map-progress"><b>${pct}% concluídas</b><div class="bar" role="img" aria-label="${pct}% das obrigações aplicáveis submetidas ou concluídas"><span style="width:${pct}%"></span></div></div></div>
      <div class="stat-tiles">${tile('t-su', 'st-ok', n.su, 'Submetidas', 'st=su&cols=')}${tile('t-ex', 'st-ex', n.ex, 'Em execução', 'st=ex&cols=')}${tile('t-ad', 'st-ad', n.ad, 'Aguardar docs', 'st=ad&cols=')}${tile('t-rv', 'st-rv', n.rv, 'Em revisão', 'st=rv&cols=')}${tile('t-bl', 'st-bl', n.bl, 'Bloqueadas', 'st=bl&cols=')}</div>
      <div class="table-scroll"><table class="mini-table"><thead><tr><th scope="col">Cliente</th><th scope="col">Obrigação</th><th scope="col">Estado</th><th scope="col" class="num">Prazo</th></tr></thead><tbody data-fit>${mapRows || '<tr><td colspan="4">Sem atrasos nem bloqueios neste mês.</td></tr>'}</tbody></table></div><div class="card-foot"><a href="#/s08-mapa-mensal">Ver mapa completo →</a></div></section>`;

    const day = 86400000;
    const open = tarefasVisiveis().filter(t => filtroCarteira(t) && t.col !== 'Concluída' && true).sort((a, b) => a.due - b.due);
    const prio = (t) => { const d = (t.due - R.TODAY) / day; return d <= 2 ? ['alta', 'Alta'] : d <= 6 ? ['media', 'Média'] : ['baixa', 'Baixa']; };
    const mine = open.filter((t) => t.owner === ME());
    const tkView = mine.length ? 'mine' : 'team';
    const tkLi = (t) => { const p = prio(t); return `<li data-fit-item><span class="box" aria-hidden="true"></span><a href="#/s13-detalhe-tarefa?id=${t.id}" title="${esc(C(t.client).name)}">${esc(t.title)}</a><span class="due">${fmtDs(t.due)}</span><span class="prio ${p[0]}">${p[1]}</span></li>`; };
    const tkList = (k, list) => `<ul class="task-list" data-fit data-tk-list="${k}" ${tkView === k ? '' : 'hidden'}>${list.length ? list.slice(0, 5).map(tkLi).join('') : '<li class="muted">Sem tarefas atribuídas ao seu utilizador.</li>'}</ul>`;
    const tasks = `<section class="card" aria-labelledby="h-tar"><div class="card-head"><span class="ico">${ic('i-tasks')}</span><div><h2 id="h-tar">Tarefas</h2></div><div class="seg" role="group" aria-label="Âmbito das tarefas"><button type="button" data-tk="mine" aria-pressed="${tkView === 'mine'}">Minhas ${mine.length}</button><button type="button" data-tk="team" aria-pressed="${tkView === 'team'}">Equipa <span class="n">${open.length}</span></button></div></div>
      ${tkList('mine', mine)}${tkList('team', open)}
      <div class="card-foot"><a href="#/s11-tarefas-lista">Ver todas as tarefas →</a></div></section>`;

    const quickA = atalhosPermitidos();

    const agMap = new Map();
    refPeriodos().forEach(([yy, mm]) => periodo(yy, mm).forEach((r) => { if (!filtroCarteira({ client: r.client.id })) return; Object.entries(r.cells).forEach(([oid, c]) => {
      if (!c.due || c.due.getFullYear() !== R.TODAY.getFullYear() || c.due.getMonth() !== R.TODAY.getMonth() || c.due < R.TODAY) return;
      const k = c.due.getDate() + oid + mm; const e = agMap.get(k) || { d: c.due, oid, mm, n: 0 }; e.n++; agMap.set(k, e);
    }); }));
    const upcoming = [...agMap.values()].sort((x, y) => x.d - y.d).slice(0, 5).map((e) => [`${e.d.getDate()} dez`, `${OB(e.oid).short} (${e.n} cliente${e.n > 1 ? 's' : ''})`, e.mm === 9 ? 'Outubro' : 'Novembro']);
    const agenda = `<section class="card" aria-labelledby="h-ag"><div class="card-head"><span class="ico">${ic('i-cal')}</span><div><h2 id="h-ag">Agenda fiscal</h2><div class="sub" title="Datas por validar. Dados fictícios.">Próximos prazos legais</div></div></div>
      <ol class="agenda" data-fit>${upcoming.map((u) => `<li data-fit-item><span class="dot" aria-hidden="true"></span><span class="when">${u[0]}</span><span class="what">${esc(u[1])}<small>Ref.: ${u[2]}</small></span></li>`).join('')}</ol><div class="card-foot"><a href="#/s10-calendario-fiscal">Ver calendário →</a></div></section>`;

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
    const cronometro = `<section class="card timer" aria-label="Cronómetro de atividade"><div class="tm-row"><span class="ico">${ic('i-clock')}</span><div class="timer-face" id="tm-face" role="timer" aria-live="off">00:00:00</div>
      <div class="timer-btns"><button type="button" class="btn btn-primary btn-sm" data-tm-act="toggle" id="tm-toggle">${ic('i-clock', 'i-sm')}<span>Iniciar</span></button><button type="button" class="btn btn-sm" data-tm-act="save" id="tm-save" disabled>Guardar</button><button type="button" class="btn btn-ghost btn-sm" data-tm-act="reset" id="tm-reset" disabled>Repor</button></div></div>
      <div class="timer-fields"><label class="sr-only" for="tm-cli">Cliente</label><select class="select" id="tm-cli" data-tm="client"><option value="">Cliente (opcional: interno)</option>${carteiraVisivel().map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
      <label class="sr-only" for="tm-act">Atividade</label><select class="select" id="tm-act" data-tm="activity">${['Lançamentos', 'Reconciliação', 'Salários', 'IVA', 'Atendimento', 'Fecho', 'Outra'].map((a) => `<option>${a}</option>`).join('')}</select></div>
      <p class="muted timer-today" id="tm-today"></p></section>`;
    const quickBar = `<nav class="quick-bar" aria-label="Ações rápidas">${quickA.map((a) => `<a class="btn btn-sm" href="${a[0]}">${ic(a[1], 'i-sm')}${a[2]}</a>`).join('')}</nav>`;
    return `<div class="dash">
      <div class="dash-head"><div class="dh-left"><div><h1 tabindex="-1" id="ptitle">${hello}, <strong>${esc(me.name.split(' ')[0])}</strong> <span aria-hidden="true">👋</span></h1><p class="sub">Aqui está um resumo da operação do gabinete.</p></div>${link('#/meu-trabalho', 'O meu trabalho', 'btn-sm', 'i-tasks')}</div>
        ${quickBar}<div class="dash-meta">${cronometro}</div></div>
      <div class="dash-top">${kpis}</div>
      <div class="dash-mid">${mapa}${agenda}${tasks}</div>
      <div class="dash-bot" style="grid-template-columns:${acessosCard && allowed('s16-honorarios') ? 'minmax(0,3fr) minmax(0,1fr)' : 'minmax(0,1fr)'}">${acessosCard}${allowed('s16-honorarios') ? fin : ''}</div></div>`;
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
  const opcoesEquipa = role => R.users.filter(u => u.role === role).map(u => [u.id, u.name]);
  const opcoes = (items, valor) => items.map(item => {
    const [id, label] = Array.isArray(item) ? item : [item, item];
    return '<option value="' + esc(id) + '"' + (id === valor ? ' selected' : '') + '>' + esc(label) + '</option>';
  }).join('');
  const podeEditarCliente = c => fluxo.pronto && ALL.includes(app.role) && (!c || podeVer(c));
  const filtrosClientes = ['q', 'status', 'owner', 'tc', 'regime', 'type', 'servico'];
  const destinoCarteira = () => url('s04-clientes', Object.fromEntries(filtrosClientes.map(k => [k, app.clients[k] || ''])));
  const carteiraVisivel = () => fluxo.clientes || R.clients.filter(podeVer);

  function formularioCliente(q) {
    if (q.modelo === '1') return clienteModelo();
    const c = q.id ? carteiraVisivel().find(cliente => cliente.id === q.id) : null;
    if ((q.id && !c) || !podeEditarCliente(c)) {
      return page('Registo indisponível', 'Verifique o acesso à carteira e a ligação ao servidor local.', link(destinoCarteira(), 'Voltar à carteira'), '');
    }
    const input = (key, label, max, value, attrs = '') =>
      '<label class="field">' + label + '<input class="input" name="' + key + '" maxlength="' + max + '" value="' +
      esc(value || '') + '" ' + attrs + '></label>';
    const select = (key, label, values, value) =>
      '<label class="field">' + label + ' <select class="select" name="' + key + '" required><option value="">Seleccione</option>' +
      opcoes(values, value) + '</select></label>';
    return page(c ? 'Editar cliente' : 'Novo cliente', (app.real ? 'Preencha os campos obrigatórios.' : 'Preencha os campos obrigatórios com dados fictícios.'),
      link(destinoCarteira(), 'Voltar à carteira', '', 'i-left'),
      '<form data-carteira-form data-id="' + (c?.id || '') + '" data-ver="' + (c?.ver || 0) + '">' +
      panel('Identificação e contactos', '<div class="grid g-2">' +
        input('name', 'Nome do cliente (obrigatório)', 130, c?.name, 'required') +
        input('nif', (app.real ? 'NIF (obrigatório)' : 'NIF fictício (obrigatório)'), 20, c?.nif, 'required inputmode="numeric"') +
        select('type', 'Tipo de pessoa (obrigatório)', tiposCliente, c?.type) +
        select('status', 'Estado (obrigatório)', estadosCliente, c?.status || 'Em onboarding') +
        input('email', (app.real ? 'Email' : 'Email fictício'), 160, c?.email, 'type="email"') +
        input('phone', (app.real ? 'Telefone' : 'Telefone fictício'), 40, c?.phone, 'type="tel"') + '</div>') +
      '<div class="mt-4">' + panel('Enquadramento e responsáveis', '<div class="grid g-2">' +
        select('regime', 'Regime de IVA (obrigatório)', opcoesIva, c?.regime) +
        input('cae', 'CAE', 5, c?.cae, 'inputmode="numeric"') +
        select('cc', 'Contabilista responsável (obrigatório)', opcoesEquipa('CC'), c?.cc || '') +
        select('tc', 'Técnico responsável (obrigatório)', opcoesEquipa('TC'), c?.tc) +
        input('tags', 'Serviços ou etiquetas (separe com |)', 200, c?.tags.join(' | ')) +
        select('contab', 'Contabilidade (obrigatório)', ['Organizada', 'Simplificado'], c?.contab === 'Simplificado' ? 'Simplificado' : (c ? (c.contab === 'Organizada' ? 'Organizada' : '') : 'Organizada')) +
        input('workers', 'Número de trabalhadores', 4, c?.workers ?? 0, 'type="number" min="0" max="9999" inputmode="numeric"') +
        (app.real && app.role === 'AD' ? input('fee', 'Avença mensal (€)', 8, c?.fee ?? 0, 'type="number" min="0" max="100000" step="0.01" inputmode="decimal"') : '') +
        '<fieldset class="field" style="border:0;padding:0;margin:0"><legend class="label">Obrigações adicionais</legend>' +
        [['intracom', 'Operações intracomunitárias'], ['selo', 'Imposto do selo'], ['naoRes', 'Pagamentos a não residentes']].map(([k, t]) =>
          '<label class="check"><input type="checkbox" name="' + k + '"' + (c?.[k] ? ' checked' : '') + '> ' + t + '</label>').join('') + '</fieldset></div>') + '</div>' +
      '<p class="mt-2" role="alert" data-carteira-feedback></p><button class="btn btn-primary" type="submit">Guardar cliente</button></form>');
  }
  function previaCarteira() {
    if (!podeEditarCliente()) return;
    const cab = 'nome;nif;tipo;estado;regime;cc;tecnico;cae;email;telefone;servicos';
    const ccEx = app.real ? (R.users.find((u) => u.role === 'CC')?.email || 'cc@gabinete.pt') : 'u2', tcEx = app.real ? (R.users.find((u) => u.role === 'TC')?.email || 'tc@gabinete.pt') : 'u4';
    const amostra = cab + '\r\n' + (app.real ? 'Exemplo Alfa, Lda;501442600' : 'Cliente fictício Alfa;999900101') + ';Coletiva;Ativo;mensal;' + ccEx + ';' + tcEx + ';74100;;;Contabilidade';
    openLayer('drawer', 'Prévia da importação', '<p>Exporte a folha no Excel como CSV UTF-8. Use o modelo' + (app.real ? '. Contabilista e técnico indicam-se pelo email.' : ' e apenas dados fictícios.') + ' A prévia valida os registos sem os gravar.</p>' +
      '<p class="mt-2"><a download="modelo-clientes.csv" href="data:text/csv;charset=utf-8,' + encodeURIComponent('\uFEFF' + amostra) + '">Descarregar modelo CSV</a></p>' +
      '<form data-carteira-preview><label class="field">Ficheiro CSV<input class="input" type="file" name="ficheiro" accept=".csv,text/csv" required></label>' +
      '<button class="btn btn-primary" type="submit">Validar ficheiro</button><div class="mt-4" aria-live="polite" data-previa-resultado></div></form>');
  }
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
    const ativos = filtrosClientes.some(k => k !== 'q' && f[k]);
    return `<div class="cl-page">
      <div class="cl-head"><span class="cl-ico">${ic('i-users')}</span><div><h1 tabindex="-1" id="ptitle">Carteira de clientes</h1><p class="sub" ${app.real ? '' : 'title="Dados fictícios"'}>${carteiraVisivel().length} clientes registados</p></div></div>
      <div class="cl-toolbar"><label class="cl-search">${ic('i-search')}<span class="sr-only">Pesquisar clientes</span><input class="input" type="search" data-cl="q" placeholder="Pesquisar nome ou NIF..." value="${esc(f.q)}" autocomplete="off"></label>
        <button type="button" class="btn cl-btn" data-action="cl-filtros" aria-expanded="${ativos}" aria-controls="cl-filtros">${ic('i-funnel')}Filtros</button>
        <button type="button" class="btn cl-btn cl-export" data-action="toast" data-msg="Exportação simulada.">${ic('i-download')}Exportar</button></div>
      <div class="cl-filtros" id="cl-filtros" aria-label="Filtros da carteira" ${ativos ? '' : 'hidden'}>
        <div class="cl-filtros-grid">${filtro('status', 'Estado do cliente', 'Todos os estados', estadosCliente) +
          filtro('owner', 'Contabilista responsável', 'Todos os contabilistas', opcoesEquipa('CC')) +
          filtro('tc', 'Técnico responsável', 'Todos os técnicos', opcoesEquipa('TC')) +
          filtro('regime', 'Regime de IVA', 'Todos os regimes', opcoesIva) +
          filtro('type', 'Tipo de pessoa', 'Todos os tipos', tiposCliente) +
          filtro('servico', 'Serviço ou etiqueta', 'Todos os serviços', servicos)}</div>
        <div class="cl-filtros-foot"><span class="muted" id="cl-count" aria-live="polite"></span><span class="spacer"></span>${podeEditarCliente() ? btn('Prévia da importação', { icon: 'i-upload', action: 'import', cls: 'btn-sm' }) : ''}${btn('Limpar filtros', { action: 'limpar-carteira', cls: 'btn-sm' })}</div></div>
      <div id="cl-table"></div></div>`;
  };
  function clientsTable() {
    if (!$('#cl-table')) return;
    const f = app.clients; const q = busca(f.q).replace(/\s/g, '');
    history.replaceState(null, '', destinoCarteira());
    const key = f.sort || 'name'; const dir = f.dir || 1;
    const val = { name: (c) => c.name, regime: (c) => regimeCurto[c.regime] || '', owner: (c) => U(c.cc).name, status: (c) => c.status };
    const list = carteiraVisivel().filter(c => (!q || busca(c.name).replace(/\s/g, '').includes(q) || soDigitos(c.nif).includes(q)) && (!f.status || c.status === f.status) && (!f.owner || c.cc === f.owner) && (!f.tc || c.tc === f.tc) && (!f.regime || c.regime === f.regime) && (!f.type || c.type === f.type) && (!f.servico || c.tags.includes(f.servico)))
      .sort((a, b) => dir * String(val[key](a)).localeCompare(String(val[key](b)), 'pt-PT') || a.name.localeCompare(b.name, 'pt-PT'));
    const per = 15; const p = Math.min(f.page, Math.max(1, Math.ceil(list.length / per)));
    const rows = list.slice((p - 1) * per, p * per);
    $('#cl-count').textContent = `${list.length} resultados`;
    const th = (k, label) => `<th scope="col" aria-sort="${key === k ? (dir === 1 ? 'ascending' : 'descending') : 'none'}"><button type="button" class="cl-sort" data-action="cl-sort" data-k="${k}">${label}${ic('i-sort')}</button></th>`;
    const pill = (c) => `<span class="cl-estado ${c.status === 'Ativo' ? 'ok' : c.status === 'Suspenso' ? 'off' : 'info'}"><i aria-hidden="true"></i>${esc(c.status)}</span>`;
    const menu = (c) => `<details class="cl-menu"><summary aria-label="Ações para ${esc(c.name)}">${ic('i-dots')}</summary><ul>
      <li><a href="#/s06-ficha-cliente?id=${c.id}">Abrir ficha</a></li>
      ${podeEditarCliente(c) ? `<li><a href="${esc(url('s05-novo-cliente', { id: c.id }))}">Editar cliente</a></li>` : ''}
      ${podeOrganizar() ? `<li><button type="button" data-action="new-task" data-id="${c.id}">Nova tarefa</button></li><li><a href="#/s18-pedidos-documentos?new=${c.id}">Pedir documentos</a></li>` : ''}</ul></details>`;
    const body = rows.length ? rows.map((c) => `<tr>
      <td class="cl-nome"><a class="cl-av" href="#/s06-ficha-cliente?id=${c.id}" tabindex="-1" aria-hidden="true">${esc(iniciais(c.name))}</a><span><a class="cl-n" href="#/s06-ficha-cliente?id=${c.id}">${esc(c.name)}</a><span class="cl-nif">${esc(c.nif)}</span></span></td>
      <td>${esc(regimeCurto[c.regime] || '—')}</td><td title="Técnico: ${esc(U(c.tc).name)}">${esc(U(c.cc).name)}</td><td>${pill(c)}</td><td class="cl-act">${menu(c)}</td></tr>`).join('')
      : `<tr><td colspan="5">${stateBox('empty', { compact: true })}</td></tr>`;
    $('#cl-table').innerHTML = `<div class="cl-card" role="region" aria-label="Lista de clientes" tabindex="0"><table class="cl-table"><thead><tr>${th('name', 'Cliente')}${th('regime', 'Regime IVA')}${th('owner', 'Responsável')}${th('status', 'Estado')}<th scope="col"><span class="sr-only">Ações</span></th></tr></thead><tbody>${body}</tbody></table>${pager(list.length, p, per)}</div>`;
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
  const fichaTabs = [
    ['visao-geral', 'Visão geral', 'i-home', ['resumo']],
    ['ficha-do-cliente', 'Ficha do cliente', 'i-building', ['dados-gerais', 'fiscal', 'contactos']],
    ['operacao', 'Operação', 'i-cal', ['obrigacoes', 'tarefas']],
    ['documentacao', 'Documentação', 'i-file', ['documentos']],
    ['financeiro', 'Financeiro', 'i-euro', ['contratos', 'honorarios', 'horas']],
    ['acessos-e-comunicacao', 'Acessos e comunicação', 'i-shield', ['acessos', 'comunicacoes', 'historico']]
  ];
  const moeda = (v) => v.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR', useGrouping: 'always' }).replace(/ /g, ' ');
  const diasRel = (d) => { const n = Math.round((new Date(R.TODAY.getFullYear(), R.TODAY.getMonth(), R.TODAY.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000); return n <= 0 ? 'Hoje' : n === 1 ? 'Ontem' : 'Há ' + n + ' dias'; };
  S['s06-ficha-cliente'] = (q) => {
    const c = carteiraVisivel().find(cliente => cliente.id === (q.id || 'C002'));
    if (!c || !podeVer(c)) return page('Ficha indisponível', '', link(linkMapa(), 'Voltar ao mapa'), '');
    if (q.y !== undefined) lerMapa(q);
    const tabId = (fichaTabs.find(t => t[0] === q.tab || t[3].includes(q.tab)) || fichaTabs[0])[0];
    const tabUrl = (id) => esc(url('s06-ficha-cliente', { ...q, id: c.id, tab: id }));
    const rows = periodo(app.map.y, app.map.m).find((r) => r.client.id === c.id);
    const obsRows = R.OBLIGATIONS.filter((o) => rows?.cells[o.id] && rows.cells[o.id].st !== 'na');
    const mapaCliente = esc(url('s08-mapa-mensal', { y: app.map.y, m: app.map.m, q: c.name }));
    const regimeLongo = { mensal: 'Mensal', trimestral: 'Trimestral', isento53: 'Isento art. 53.º' }[c.regime] || 'Por indicar';
    const day = 86400000;
    const prio = (t) => { const d = (t.due - R.TODAY) / day; return d <= 2 ? ['alta', 'Alta'] : d <= 6 ? ['media', 'Média'] : ['baixa', 'Baixa']; };
    const tarefas = tarefasVisiveis().filter((t) => t.client === c.id).sort((a, b) => a.due - b.due);
    const abertas = tarefas.filter((t) => t.col !== 'Concluída');
    const card = (cls, icon, title, sub, more, inner, foot) => `<section class="fc-card ${cls}"><div class="fc-card-head"><span class="ico">${ic(icon)}</span><div><h2>${title}</h2>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${more || ''}</div>${inner}${foot ? `<div class="fc-foot">${foot}</div>` : ''}</section>`;
    const kpi = (cls, icon, label, value) => `<div class="fc-kpi ${cls}"><span class="ico">${ic(icon)}</span><div><div class="l">${label}</div><div class="v">${value}</div></div></div>`;

    const atividadeRecente = (n) => {
      const atividade = [...R.audit.filter((a) => a.client === c.id).map((a) => ({ t: a.action, d: a.at })),
        ...fluxo.eventos.filter((e) => e.c === c.id).map((e) => ({ t: OB(e.o).short + ': ' + entradaHistorico(e)[0], d: new Date(e.at) }))].sort((x, y) => y.d - x.d).slice(0, n);
      return atividade.length ? `<ul class="fc-tl">${atividade.map((a) => `<li><span class="dot" aria-hidden="true"></span><span class="t">${esc(a.t)}</span><span class="w">${diasRel(a.d)}</span></li>`).join('')}</ul>` : '<p class="muted">Sem atividade registada.</p>';
    };
    const visaoGeral = () => {
      const kpis = `<div class="fc-kpis">${allowed('s15-contratos') ? kpi('fee', 'i-euro', 'Avença mensal', moeda(c.fee || 0)) : ''}${kpi('', 'i-users', 'Trabalhadores', esc(c.workers))}${kpi('', 'i-contract', 'Regime de IVA', esc(regimeLongo))}${kpi('team', 'i-users', 'Equipa responsável', `${esc(U(c.cc).name)} <i>·</i> ${esc(U(c.tc).name)}`)}</div>`;
      const obrig = card('', 'i-cal', 'Obrigações do mês', `${MONTHS[app.map.m]} ${app.map.y}`, `<a class="more" href="${mapaCliente}">Ver mapa mensal →</a>`,
        `<ul class="fc-ob">${obsRows.length ? obsRows.map((o) => `<li><a href="${esc(linkObrigacao(c.id, o.id))}">${esc(o.short)}</a>${badge(rows.cells[o.id].st)}<span class="d">${fmtDs(rows.cells[o.id].due)}</span></li>`).join('') : '<li class="muted">Sem obrigações neste período.</li>'}</ul>`);
      const chip = (k, label, n, on) => `<button type="button" class="fc-chip" data-action="fc-tk" data-k="${k}" aria-pressed="${on}">${label}${n === null ? '' : ` <span class="n">${n}</span>`}</button>`;
      const tks = card('', 'i-tasks', 'Tarefas do cliente', '', '',
        `<div class="fc-chips" role="group" aria-label="Filtrar tarefas">${chip('all', 'Todas', null, false)}${chip('open', 'Em aberto', abertas.length, true)}${chip('done', 'Concluídas', null, false)}</div>
        <ul class="fc-tk">${tarefas.length ? tarefas.map((t) => { const p = prio(t); const done = t.col === 'Concluída'; return `<li data-col="${done ? 'done' : 'open'}" ${done ? 'hidden' : ''}><span class="box" aria-hidden="true"></span><a href="${esc(url('s13-detalhe-tarefa', { id: t.id }))}">${esc(t.title)}</a>${done ? '' : `<span class="prio ${p[0]}">${p[1]}</span>`}<span class="d">${fmtDs(t.due)}</span></li>`; }).join('') : ''}<li class="muted fc-empty" ${abertas.length ? 'hidden' : ''}>${abertas.length || !tarefas.length ? 'Sem tarefas em aberto.' : 'Sem tarefas em aberto.'}</li></ul>`,
        `<a href="#/s11-tarefas-lista">Ver todas as tarefas →</a>`);
      const alertas = [];
      if (allowed('s16-honorarios')) alertas.push(c.debt ? ['danger', 'i-euro', `Honorários vencidos: ${moeda(c.debt || 0)}`] : ['ok', 'i-check', 'Sem honorários vencidos.']);
      obsRows.forEach((o) => { const st = rows.cells[o.id].shown || rows.cells[o.id].st; if (st === 'ad') alertas.push(['warn', 'i-info', `Aguardar documentação da ${o.short}`]); else if (st === 'at') alertas.push(['danger', 'i-alert', `${o.short} em atraso`]); else if (st === 'bl') alertas.push(['danger', 'i-lock', `${o.short} bloqueada`]); });
      const pedidosAbertos = R.requests.filter((r) => r.client === c.id && r.status !== 'Respondido').length;
      if (pedidosAbertos) alertas.push(['warn', 'i-inbox', `${pedidosAbertos} pedido${pedidosAbertos > 1 ? 's' : ''} de documentos em aberto`]);
      if (!alertas.length) alertas.push(['ok', 'i-check', 'Sem alertas nem pendências.']);
      const alertCard = card('', 'i-msg', 'Alertas e pendências', '', '', `<ul class="fc-al">${alertas.map(([k, i, t]) => `<li class="${k}">${ic(i)}<span>${esc(t)}</span></li>`).join('')}</ul>`);
      const ativ = card('fc-ativ', 'i-history', 'Atividade recente', '', '', atividadeRecente(4),
        `<a href="${tabUrl('acessos-e-comunicacao')}">Ver histórico completo →</a>`);
      const info = card('', 'i-info', 'Informações principais', '', '',
        `<dl class="fc-dl"><dt>CAE</dt><dd>${c.cae ? esc(c.cae + ' – ' + c.caeLabel) : 'Por indicar'}</dd><dt>Tipo</dt><dd>${esc(c.type)}</dd><dt>Cliente desde</dt><dd>${esc(c.since)}</dd><dt>Etiquetas</dt><dd>${c.tags.length ? c.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join(' ') : 'Sem etiquetas'}</dd></dl>`);
      const docs = R.docs.filter((d) => d.client === c.id).slice(0, 3);
      const docCard = card('', 'i-file', 'Documentos recentes', '', `<a class="more" href="#/s17-documentos?c=${c.id}">Ver todos →</a>`,
        `<ul class="fc-docs">${docs.length ? docs.map((d) => `<li><span class="pdf" aria-hidden="true">PDF</span><a href="#/s17-documentos?c=${c.id}">${esc(d.kind)} – ${esc(d.period)}</a><span class="d">${esc(d.status)}</span></li>`).join('') : '<li class="muted">Sem documentos arquivados.</li>'}</ul>`);
      return `${kpis}<div class="fc-grid"><div class="fc-left"><div class="fc-row r1">${obrig}${tks}</div><div class="fc-row r2">${info}${docCard}</div></div><div class="fc-right">${alertCard}${ativ}</div></div>`;
    };

    const dl = (pares) => `<dl class="dl">${pares.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
    const pi = '<span class="fc-pi">Por indicar</span>';
    const val = (v) => (v === undefined || v === null || v === '' ? pi : esc(v));
    const kv = (pares) => `<dl class="fc-dl">${pares.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
    const sec = (icon, title, sub, acao) => `<div class="fc-sec-head"><span class="fc-ico">${ic(icon)}</span><div><h2>${title}</h2><p>${sub}</p></div>${acao ? `<div class="push">${acao}</div>` : ''}</div>`;
    const copiar = (t, rot) => `<button type="button" class="fc-ib" data-action="fc-copy" data-v="${esc(t)}" aria-label="Copiar ${rot}">${ic('i-copy')}</button>`;
    const nota = '<p class="fc-nota">Os campos «Por indicar» ainda não têm origem no cadastro. Ficam disponíveis quando o cadastro os incluir.</p>';
    const pasta = (k) => ({ 'Extrato bancário': 'Financeiro', 'Faturas de compra': 'Financeiro', 'Comprovativo de submissão': 'Fiscal', 'Mapa de férias': 'Segurança Social', 'Contrato de prestação de serviços': 'Contratos' }[k] || 'Outros');
    const dateBlock = (d) => `<span class="fc-dt"><b>${String(d.getDate()).padStart(2, '0')}</b>${MONTHS[d.getMonth()].slice(0, 3).toUpperCase()}</span>`;

    const fichaTab = () => {
      const retem = R.OBLIGATIONS.some((o) => /reten/i.test(o.name) && o.applies(c, 2));
      const dados = card('', 'i-building', 'Dados gerais', '', '', kv([['Denominação', esc(c.name)], ['NIF', esc(c.nif)], ['Tipo de pessoa', esc(c.type)], ['Cliente desde', val(c.since)], ['Etiquetas', c.tags.length ? c.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join(' ') : 'Sem etiquetas']]));
      const fiscal = card('', 'i-contract', 'Informação fiscal', '', '', kv([['CAE', c.cae ? esc(c.cae + ' – ' + c.caeLabel) : pi], ['Regime de IVA', esc(regimeLongo)], ['Regime de IRC', pi], ['Retenções na fonte', retem ? 'Sim' : 'Não'], ['Segurança Social', c.workers ? 'Entidade empregadora' : 'Sem trabalhadores']]));
      const linhaCt = (ico, v, rot) => `<li>${ic(ico)}<span>${v ? esc(v) : pi}</span>${v ? copiar(v, rot) : ''}</li>`;
      const contactos = card('', 'i-users', 'Contactos', '', '', `<ul class="fc-ct">${linhaCt('i-phone', c.phone, 'o telefone')}${linhaCt('i-mail', c.email, 'o email')}${linhaCt('i-link', '', 'o sítio web')}</ul>`);
      const morada = card('', 'i-pin', 'Morada', '', '', `<div class="fc-addr">${pi}</div>`);
      const repres = card('', 'i-user', 'Representante legal', '', '', kv([['Nome', pi], ['NIF', pi], ['Função', pi], ['Contacto', pi]]));
      const empresa = card('', 'i-building', 'Detalhes da empresa', '', '', kv([['Capital social', pi], ['Forma jurídica', pi], ['Conservatória', pi], ['N.º de registo', pi], ['Data de constituição', pi]]));
      return sec('i-building', 'Ficha do cliente', 'Informação identificativa, fiscal, contactos e dados da empresa.', podeEditarCliente(c) ? link(url('s05-novo-cliente', { id: c.id }), 'Editar dados', '', 'i-pencil') : '') +
        `<div class="fc-g3">${dados}${fiscal}${contactos}${morada}${repres}${empresa}</div>${nota}`;
    };

    const operacaoTab = () => {
      const n = obsRows.length, st = (o) => rows.cells[o.id].st;
      const conc = obsRows.filter((o) => ['ok', 'su'].includes(st(o))).length, exec = obsRows.filter((o) => ['ex', 'rv', 'ps'].includes(st(o))).length, pend = n - conc - exec;
      const pct = n ? Math.round(conc / n * 100) : 0;
      const k = `<div class="fc-kpis fc-kpis5">${kpi('', 'i-cal', 'Obrigações do mês', n)}${kpi('ok', 'i-check', 'Concluídas', conc)}${kpi('ex', 'i-clock', 'Em execução', exec)}${kpi('warn', 'i-alert', 'Pendentes', pend)}<div class="fc-kpi ring"><span class="fc-ring" style="--p:${pct}"><b>${pct}%</b></span><div><div class="l">Progresso mensal</div><div class="s">${conc} de ${n} obrigações</div></div></div></div>`;
      const per = []; for (let i = 0; i < 6; i++) { const d = new Date(R.TODAY.getFullYear(), R.TODAY.getMonth() - i, 1); per.push([d.getFullYear(), d.getMonth()]); }
      if (!per.some(([y, m]) => y === app.map.y && m === app.map.m)) per.push([app.map.y, app.map.m]);
      const sel = `<label class="sr-only" for="fc-per">Período</label><select class="fc-sel" id="fc-per" data-fc-per data-id="${esc(c.id)}">${per.map(([y, m]) => `<option value="${y}-${m}" ${y === app.map.y && m === app.map.m ? 'selected' : ''}>${MONTHS[m]} ${y}</option>`).join('')}</select>`;
      const obrig = card('', 'i-cal', 'Obrigações fiscais', '', sel, `<ul class="fc-ob fc-ob2">${n ? obsRows.map((o) => `<li><a href="${esc(linkObrigacao(c.id, o.id))}">${esc(o.short)}</a>${badge(st(o))}<span class="d">${fmtDs(rows.cells[o.id].due)}</span><a class="doc" href="${esc(linkObrigacao(c.id, o.id))}" aria-label="Abrir ${esc(o.short)}">${ic('i-file')}</a></li>`).join('') : '<li class="muted">Sem obrigações neste período.</li>'}</ul>`);
      const chip = (kk, label, nn, on) => `<button type="button" class="fc-chip" data-action="fc-tk" data-k="${kk}" aria-pressed="${on}">${label} <span class="n">${nn}</span></button>`;
      const feitas = tarefas.length - abertas.length;
      const tks = card('', 'i-tasks', 'Tarefas do cliente', '', podeOrganizar() ? btn('Criar tarefa', { cls: 'btn-primary btn-sm', icon: 'i-plus', action: 'new-task', attrs: 'data-id="' + c.id + '"' }) : '',
        `<div class="fc-chips fc-chips-l" role="group" aria-label="Filtrar tarefas">${chip('all', 'Todas', tarefas.length, false)}${chip('open', 'Em aberto', abertas.length, true)}${chip('done', 'Concluídas', feitas, false)}</div>
        <ul class="fc-tk">${tarefas.map((t) => { const p = prio(t); const done = t.col === 'Concluída'; return `<li data-col="${done ? 'done' : 'open'}" ${done ? 'hidden' : ''}><span class="box ${done ? 'on' : ''}" aria-hidden="true"></span><a href="${esc(url('s13-detalhe-tarefa', { id: t.id }))}">${esc(t.title)}</a>${done ? '' : `<span class="prio ${p[0]}">${p[1]}</span>`}<span class="d">${fmtDs(t.due)}</span></li>`; }).join('')}<li class="muted fc-empty" ${abertas.length ? 'hidden' : ''}>Sem tarefas em aberto.</li></ul>`,
        `<a href="#/s11-tarefas-lista">Ver todas as tarefas →</a>`);
      const prox = [...abertas.map((t) => ({ d: t.due, t: t.title, s: 'Tarefa interna' })), ...obsRows.filter((o) => !['ok', 'su'].includes(st(o)) && rows.cells[o.id].due >= R.TODAY).map((o) => ({ d: rows.cells[o.id].due, t: o.name, s: 'Obrigação fiscal' }))].filter((x) => x.d >= R.TODAY).sort((a, b) => a.d - b.d).slice(0, 3);
      const cal = card('fc-cal', 'i-cal', 'Calendário fiscal', 'Próximos prazos relevantes', `<a class="more" href="#/s10-calendario-fiscal">Ver agenda fiscal →</a>`,
        `<ul class="fc-cal-l">${prox.length ? prox.map((x) => `<li>${dateBlock(x.d)}<span><b>${esc(x.t)}</b><i>${x.s}</i></span></li>`).join('') : '<li class="muted">Sem prazos próximos.</li>'}</ul>`);
      const ult = card('', 'i-history', 'Última atividade', '', '', atividadeRecente(3));
      return `${k}<div class="fc-g2"><div class="fc-g2a">${obrig}</div><div class="fc-g2b">${tks}</div></div><div class="fc-g2 fc-g2-b"><div class="fc-g2a">${cal}</div><div class="fc-g2b">${ult}</div></div>`;
    };

    const documentacaoTab = () => {
      const ds = R.docs.filter((d) => d.client === c.id);
      const pedidos = R.requests.filter((r) => r.client === c.id && r.status !== 'Respondido').sort((a, b) => a.due - b.due);
      const validos = ds.filter((d) => d.status === 'Validado').length, rev = ds.length - validos;
      const k = `<div class="fc-kpis fc-kpis4">${kpi('', 'i-file', 'Documentos', ds.length)}${kpi('warn', 'i-upload', 'Pedidos pendentes', pedidos.length)}${kpi('ok', 'i-check', 'Documentos válidos', validos)}${kpi('', 'i-clock', 'Em revisão', rev)}</div>`;
      const nomes = ['Fiscal', 'Segurança Social', 'Financeiro', 'Contratos', 'Outros'];
      const pastas = card('', 'i-folder', 'Pastas do cliente', '', `<a class="more" href="#/s17-documentos?c=${c.id}">Abrir todas →</a>`,
        `<div class="fc-folders">${nomes.map((nm) => `<a href="#/s17-documentos?c=${c.id}"><i>${ic('i-folder')}</i><b>${nm}</b><span>${ds.filter((d) => pasta(d.kind) === nm).length} documentos</span></a>`).join('')}</div>`);
      const estado = (d) => d.status === 'Validado' ? tone('Válido', 'success', 'i-check') : tone('Em revisão', 'warning', 'i-clock');
      const recentes = card('', 'i-file', 'Documentos recentes', '', `<a class="more" href="#/s17-documentos?c=${c.id}">Ver todos →</a>`,
        `<div class="fc-tools"><label class="field"><span class="sr-only">Pesquisar documentos</span><input class="input" type="search" data-fc-doc="q" placeholder="Pesquisar documentos..."></label><label class="field"><span class="sr-only">Tipo</span><select class="select" data-fc-doc="p"><option value="">Todos os tipos</option>${nomes.map((nm) => `<option>${nm}</option>`).join('')}</select></label><a class="btn" href="#/s17-documentos?c=${c.id}">${ic('i-funnel')}Filtros</a></div>
        <div class="fc-tw"><table class="fc-tbl"><thead><tr><th>Documento</th><th>Tipo</th><th>Período</th><th>Estado</th></tr></thead><tbody>${ds.length ? ds.map((d) => `<tr data-fc-row data-q="${esc(busca(d.name))}" data-p="${pasta(d.kind)}"><td><span class="pdf" aria-hidden="true">PDF</span><a href="#/s17-documentos?c=${c.id}">${esc(d.kind)} – ${esc(d.period)}</a></td><td>${pasta(d.kind)}</td><td>${esc(d.period)}</td><td>${estado(d)}</td></tr>`).join('') : ''}<tr class="fc-none" ${ds.length ? 'hidden' : ''}><td colspan="4" class="muted">${ds.length ? 'Nenhum documento corresponde à pesquisa.' : 'Sem documentos arquivados.'}</td></tr></tbody></table></div>`);
      const pedCard = card('', 'i-inbox', 'Pedidos de documentos', '', pedidos.length ? `<span class="fc-pill">${pedidos.length} pendente${pedidos.length > 1 ? 's' : ''}</span>` : '',
        `<ul class="fc-tk">${pedidos.length ? pedidos.slice(0, 3).map((r) => { const p = prio({ due: r.due }); return `<li><span class="box" aria-hidden="true"></span><a href="#/s18-pedidos-documentos?c=${c.id}&f=abertos">${esc(r.title)}</a><span class="prio ${p[0]}">${p[1]}</span><span class="d">${fmtDs(r.due)}</span></li>`; }).join('') : '<li class="muted">Sem pedidos pendentes.</li>'}</ul>`,
        `<a href="#/s18-pedidos-documentos?c=${c.id}&f=abertos">Ver todos os pedidos →</a>`);
      const up = card('', 'i-upload', 'Adicionar documentos', '', '', app.real ? '<div class="fc-drop"><p>O carregamento de ficheiros ainda não está disponível neste ambiente.</p></div>' : `<div class="fc-drop">${ic('i-upload')}<p><b>Arraste e largue ficheiros aqui</b></p><p>ou</p>${btn('Selecionar ficheiros', { cls: 'btn-sm', action: 'toast', attrs: 'data-msg="Carregamento simulado."' })}<small>Formatos: PDF, JPG, PNG, XLS, XLSX</small></div>`);
      return `${sec('i-folder', 'Documentação', 'Gestão de documentos, pastas e pedidos do cliente.', '')}${k}<div class="fc-g2 fc-g2-docs"><div class="fc-g2a">${pastas}${recentes}</div><div class="fc-g2b">${pedCard}${up}</div></div>`;
    };

    const financeiroTab = () => {
      const horasCli = R.hours.filter((h) => h.client === c.id).reduce((a, h) => a + h.h, 0);
      const horas = card('', 'i-clock', 'Horas registadas', '', `<a class="more" href="#/s19-registo-horas">Abrir registo de horas →</a>`, `<p>${horasCli} h registadas em dezembro.</p>`);
      if (!allowed('s16-honorarios')) return horas;
      const fs = R.fees.filter((f) => f.client === c.id);
      const pagos = fs.filter((f) => f.paid), abertos = fs.filter((f) => !f.paid);
      const soma = (l) => l.reduce((a, f) => a + f.value, 0);
      const k = `<div class="fc-kpis fc-kpis5">${allowed('s15-contratos') ? kpi('fee', 'i-euro', 'Avença mensal', moeda(c.fee || 0)) : ''}${kpi('', 'i-cal', 'Faturas do ano', fs.length)}${kpi('', 'i-card', 'Pagamentos', pagos.length)}${kpi('fee', 'i-clock', 'Em dívida', moeda(c.debt || 0))}${kpi('', 'i-chart', 'Recebido (ano)', moeda(soma(pagos)))}</div>`;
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

    const acessosTab = () => {
      const contactos = [['Contacto principal', c.email, 'Administrador'], ['Contacto financeiro', c.email ? 'financeiro@' + c.email.split('@')[1] : '', 'Utilizador']].filter((x) => x[1]);
      const iniciais = (nm) => nm.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
      const pessoas = card('', 'i-users', 'Acessos do cliente', 'Pessoas com acesso ao portal e permissões', link('#/s32-portal-comunicacoes', 'Portal do cliente', 'btn-primary btn-sm', 'i-plus'),
        `<ul class="fc-pp">${contactos.length ? contactos.map(([nm, em, pf]) => `<li><span class="fc-av">${iniciais(nm)}</span><span class="t"><b>${esc(nm)}${app.real ? '' : ' (fictício)'}</b><i>${esc(em)}</i></span><span class="pill">${pf}</span></li>`).join('') : '<li class="muted">Sem contactos registados.</li>'}</ul>`);
      const seg = card('', 'i-shield', 'Segurança e registos', 'Atividade e controlo de acessos', '', kv([['Último acesso', pi], ['Dispositivo', pi], ['Localização', pi], ['Registos de atividade', '<a href="#" data-action="fc-scroll" data-t="fc-hist">Ver historial →</a>']]));
      const msgs = R.requests.filter((r) => r.client === c.id).sort((a, b) => b.sent - a.sent).slice(0, 3);
      const com = card('', 'i-msg', 'Comunicação com o cliente', 'Mensagens, pedidos e notificações', link('#/s32-portal-comunicacoes', 'Nova mensagem', 'btn-primary btn-sm', 'i-msg'),
        `<ul class="fc-msg">${msgs.length ? msgs.map((r) => `<li><span class="mi">${ic(r.status === 'Respondido' ? 'i-check' : 'i-file')}</span><span class="t"><b>${esc(r.title)}</b><i>${esc(r.status)}. Prazo ${fmtD(r.due)}.</i></span><span class="d">${fmtDs(r.sent)}</span></li>`).join('') : '<li class="muted">Sem comunicações registadas.</li>'}</ul>`, `<a href="#/s32-portal-comunicacoes">Ver todas as comunicações →</a>`);
      const prefs = ['E-mail (obrigações, tarefas e documentos)', 'Notificações no portal', 'Lembretes de prazos fiscais', 'Novos documentos disponíveis', 'Avisos gerais do gabinete'];
      const nt = card('', 'i-bell', 'Notificações e preferências', 'Como o cliente recebe as comunicações', '', `<ul class="fc-pf">${prefs.map((p) => `<li><span>${p}</span><span class="fc-pi">Por configurar</span></li>`).join('')}</ul>`);
      const cofre = allowed('s07-cofre-acessos') ? panel('Acessos às plataformas (cofre)', accessTable(R.accesses.filter((a) => a.client === c.id)), '', true) : '';
      const hist = `<div id="fc-hist">${panel('Histórico', fluxo.eventos.some((e) => e.c === c.id) ? timeline(fluxo.eventos.filter((e) => e.c === c.id).reverse().map((e) => { const [texto, actor, data] = entradaHistorico(e); return [OB(e.o).short + ': ' + texto, actor, data]; })) : '<p>Sem alterações registadas.</p>')}</div>`;
      return `<div class="fc-g2 fc-g2-acc"><div class="fc-g2a">${pessoas}${com}</div><div class="fc-g2b">${seg}${nt}</div></div>${cofre}${hist}`;
    };
    const outros = { 'ficha-do-cliente': fichaTab, 'operacao': operacaoTab, 'documentacao': documentacaoTab, 'financeiro': financeiroTab, 'acessos-e-comunicacao': acessosTab };
    const estado = `<span class="cl-estado ${c.status === 'Ativo' ? 'ok' : c.status === 'Suspenso' ? 'off' : 'info'}"><i aria-hidden="true"></i>${esc(c.status)}</span>`;
    const acoes = `${link(destinoCarteira(), 'Voltar à carteira', '', 'i-left')}${podeOrganizar() ? btn('Nova tarefa', { icon: 'i-plus', action: 'new-task', attrs: 'data-id="' + c.id + '"' }) + link('#/s18-pedidos-documentos?new=' + c.id, 'Pedir documentos', '', 'i-inbox') : ''}${podeEditarCliente(c) ? link(url('s05-novo-cliente', { id: c.id }), 'Editar', '', 'i-gear') : ''}${link(mapaCliente, 'Ver no mapa', 'btn-primary', 'i-map')}`;
    return `<div class="fc">
      <nav class="fc-crumbs" aria-label="Localização"><a href="${esc(destinoCarteira())}">Clientes</a><span aria-hidden="true">${ic('i-right', 'i-sm')}</span><span aria-current="page">${esc(c.name)}</span></nav>
      <div class="fc-head"><span class="fc-ico">${ic('i-building')}</span><div class="fc-tit"><h1 tabindex="-1" id="ptitle">${esc(c.name)}</h1><div class="fc-meta"><span>${esc(c.id)}</span><span>NIF ${esc(c.nif)}</span><span>${esc(c.type)}</span>${estado}</div></div><div class="fc-actions">${acoes}</div></div>
      ${q.guardado === '1' ? '<p role="status">Cliente guardado.</p>' : ''}
      <nav class="fc-tabs" aria-label="Secções do cliente">${fichaTabs.map(([id, label, icon]) => `<a href="${tabUrl(id)}" ${id === tabId ? 'aria-current="page"' : ''}>${ic(icon)}${label}</a>`).join('')}</nav>
      <section class="fc-body" aria-label="${esc((fichaTabs.find((t) => t[0] === tabId) || [])[1] || '')}">${tabId === 'visao-geral' ? visaoGeral() : outros[tabId]()}</section></div>`;
  };
  const slugify = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-');
  function timeline(items) { return `<ol class="timeline">${items.map((i) => `<li><span class="tl-dot" aria-hidden="true"></span><div>${esc(i[0])}</div><div class="tl-meta">${esc(i[1])}, ${esc(i[2])}</div></li>`).join('')}</ol>`; }
  const cofreSlug = 's07-cofre-acessos';
  const podeRevelar = () => app.real && ['SG', 'AF'].includes(app.perfil);
  const precisaCredencial = (a) => ['segredo_externo', 'subutilizador_at', 'utilizador_proprio'].includes(a.type) && a.state !== 'revogado';
  const acessoSolicitavel = a => ['segredo_externo', 'subutilizador_at'].includes(a.type) &&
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
      { h: 'Tipo de acesso', f: (a) => { const del = ['nomeacao_cc', 'representacao_ss', 'autorizacao_at', 'utilizador_proprio'].includes(a.type); return a.type === 'sem_acesso' ? tone('Sem acesso', 'neutral', 'st-na') : tone(R.ACCESS_TYPES[a.type], del ? 'success' : 'warning', del ? 'i-shield' : 'i-key'); } },
      { h: 'Titular no gabinete', f: (a) => avatar(a.holder, true) },
      { h: 'Válido até', f: (a) => (a.valid ? fmtD(a.valid) : '<span class="muted">Sem data</span>') },
      { h: 'Estado', f: (a) => esc(a.state) +
        `<span class="cofre-validade-compacta">Validade: ${fmtD(a.valid) || 'sem data'}</span>` },
      ...(app.real ? [{ h: 'Credencial', f: (a) => a.segredo ? tone('Guardada', 'success', 'i-key') : (precisaCredencial(a) ? tone('Sem credencial', 'warning', 'st-ad') : '<span class="muted">Não aplicável</span>') }] : []),
      { h: 'Pedido', f: (a) => app.real && a.segredo && podeRevelar()
        ? link(linkAcesso(a, 'detalhe'), 'Revelar', 'btn-sm btn-primary', 'i-eye')
        : acessoSolicitavel(a) ? link(linkAcesso(a, 'pedido'), 'Pedir acesso', 'btn-sm', 'i-eye')
        : '<span class="muted">Indisponível para este acesso</span>' }
    ], list, { label: 'Acessos', ...o }) + '</div>';
  }

  /* ---------- Mapa mensal (S08) ---------- */
  const isDueSoon = (cell) => cell.due && cell.due >= R.TODAY && cell.due <= new Date(R.TODAY.getTime() + 7 * 86400000) && !['ok', 'na', 'su'].includes(cell.st);
  const diaIso = d => d ? [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-') : '';
  function colunasMapa() {
    return R.OBLIGATIONS.filter(o => app.map.obligation ? o.id === app.map.obligation : !app.map.hidden.has(o.id));
  }
  function mapRows() {
    const f = app.map; const q = f.q.toLowerCase().replace(/\s/g, '');
    return periodo(f.y, f.m).filter((r) => {
      const c = r.client;
      if (q && !(c.name.toLowerCase().replace(/\s/g, '').includes(q) || c.nif.replace(/\s/g, '').includes(q))) return false;
      if (f.owner && c.tc !== f.owner && c.cc !== f.owner) return false;
      if (f.regime && c.regime !== f.regime) return false;
      const vis = colunasMapa().map(o => r.cells[o.id]).filter(cell => !f.due || diaIso(cell.due) === f.due);
      if ((f.obligation || f.due) && !vis.some(cell => cell.due)) return false;
      if (f.risk && !vis.some(x => x.shown === 'at' || x.shown === 'bl')) return false;
      if (f.soon && !vis.some(isDueSoon)) return false;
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
    const owners = R.users.filter((u) => ['CC', 'TC'].includes(u.role));
    return page('Mapa mensal de obrigações', 'Linhas: clientes. Colunas: obrigações do mês de referência. Cada célula mostra estado e fases (preparação, submissão, aceitação, pagamento).',
      `${btn('Colunas', { icon: 'i-cols', action: 'map-cols', attrs: 'aria-haspopup="dialog"' })}${btn(app.density === 'compact' ? 'Densidade normal' : 'Densidade compacta', { action: 'density' })}${btn('Exportar Excel', { icon: 'i-download', action: 'toast', attrs: `data-msg="Exportação simulada: mapa_${MONTHS[f.m].toLowerCase()}_${f.y}.xlsx com estados, fases e evidências (dados sintéticos). Registada na auditoria."` })}`,
      `<div class="map-head">
        <div class="month-nav" role="group" aria-label="Mês de referência"><button type="button" data-action="month" data-d="-1" aria-label="Mês anterior">${ic('i-left')}</button><span class="m-label" aria-live="polite">${MONTHS[f.m]} ${f.y}</span><button type="button" data-action="month" data-d="1" aria-label="Mês seguinte">${ic('i-right')}</button></div>
        <div class="map-progress" id="map-progress"></div>
      </div>
      <div class="toolbar">
        <span class="search-input">${ic('i-search', 'i-sm')}<input class="input" type="search" placeholder="Cliente ou NIF" aria-label="Pesquisar no mapa" data-map="q" value="${esc(f.q)}"></span>
        <select class="select" data-map="owner" aria-label="Responsável"><option value="">Toda a equipa</option>${owners.map((u) => `<option value="${u.id}" ${f.owner === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>
        <select class="select" data-map="regime" aria-label="Regime de IVA"><option value="">Todos os regimes</option><option value="mensal" ${f.regime === 'mensal' ? 'selected' : ''}>IVA mensal</option><option value="trimestral" ${f.regime === 'trimestral' ? 'selected' : ''}>IVA trimestral</option><option value="isento53" ${f.regime === 'isento53' ? 'selected' : ''}>Isento art. 53.º</option></select>
        <label class="check"><input type="checkbox" data-map="risk" ${f.risk ? 'checked' : ''}> Só com atraso ou bloqueio</label>
        <span class="spacer"></span><span class="muted" id="map-count" aria-live="polite"></span>
      </div>
      ${f.obligation || f.due ? `<div class="filter-chips map-filter-chips" role="group" aria-label="Filtros de obrigação e prazo">
        ${f.obligation ? chipMapa('obligation', 'Obrigação', OB(f.obligation).name) : ''}
        ${f.due ? chipMapa('due', 'Prazo', f.due.split('-').reverse().join('/')) : ''}
      </div>` : ''}
      ${f.soon ? '<p class="filter-chip">Prazos de 9 a 16 de dezembro · Janela de demonstração · Por validar</p>' : ''}
      <p class="map-hint">Deslize a tabela para ver mais obrigações. Toque numa célula para abrir o detalhe.</p>
      <p class="muted" id="map-count-scope">Progresso e totais por estado: todos os clientes da sua carteira, nas colunas visíveis, antes dos filtros de linhas.</p>
      <div class="legend" id="map-legend" role="group" aria-label="Filtrar por estado" aria-describedby="map-count-scope"></div>
      <div id="map-table"></div><div id="bulk"></div>
      <p class="muted mt-2" style="font-size:12px">Teclado: setas movem entre células, Enter abre o detalhe, Esc fecha. Prazos legais de FISCAL_OBLIGATIONS_RESEARCH.md sem ajuste de feriados; prazo interno = legal menos 3 dias [Proposta].</p>`);
  };
  // Texto do contexto do mapa (mês e filtros) para o botão «Voltar ao mapa»; o estado vive em app.map e não se perde ao navegar.
  function mapCtx() {
    const f = app.map; const parts = [MONTHS[f.m].toLowerCase() + ' ' + f.y];
    if (f.st) parts.push('estado ' + ST(f.st).label.toLowerCase());
    if (f.soon) parts.push('prazos próximos');
    if (f.risk) parts.push('só atrasos e bloqueios');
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
    if (!rows.length) { $('#map-table').innerHTML = `<div class="panel">${stateBox('empty', { text: 'Nenhum cliente corresponde aos filtros e à pesquisa deste mês.' })}</div>`; renderBulk(); return; }
    const allSel = rows.every((r) => f.sel.has(r.client.id));
    const head = `<tr><th scope="col" class="sticky-col"><label class="check"><input type="checkbox" data-action="sel-all" ${allSel ? 'checked' : ''} aria-label="Selecionar todos os clientes visíveis"> Cliente</label></th>${cols.map((o) => `<th scope="col" title="${esc(o.name)}">${esc(o.short)}<span class="oc">${o.ref} | ${o.ent}</span></th>`).join('')}</tr>`;
    const body = rows.map((r, ri) => {
      const c = r.client; const sel = f.sel.has(c.id);
      const ap = cols.filter((o) => r.cells[o.id].st !== 'na'); const done = ap.filter((o) => r.cells[o.id].st === 'ok').length;
      return `<tr aria-selected="${sel}"><th scope="row" class="sticky-col" style="font-weight:400"><div class="cli"><input type="checkbox" data-action="sel-row" data-id="${c.id}" ${sel ? 'checked' : ''} aria-label="Selecionar ${esc(c.name)}"><span style="min-width:0"><a class="nm" href="${esc(url('s06-ficha-cliente', { ...mapParams(), id: c.id }))}" title="${esc(c.name)}">${esc(c.name)}</a><span class="meta">${c.nif} | ${U(c.tc).initials}</span></span><span class="rowprog" title="${done} de ${ap.length} concluídas">${done}/${ap.length}</span></div></th>${cols.map((o, ci) => {
        const cell = r.cells[o.id]; const s = ST(cell.shown);
        const match = (!f.due || diaIso(cell.due) === f.due) && (!f.st || cell.shown === f.st) && (!f.soon || isDueSoon(cell)) && (!f.risk || ['at', 'bl'].includes(cell.shown));
        const label = `${c.name}, ${o.short}: ${s.label}${cell.due ? ', prazo ' + fmtD(cell.due) : ''}`;
        const ph = cell.phases ? `<span class="ph" style="grid-template-columns:repeat(${cell.phases.length},1fr)" aria-hidden="true">${cell.phases.map((p) => `<i class="${p.done ? 'on' : ''}"></i>`).join('')}</span>` : '';
        return `<td class="cell ${match ? '' : 'cell-muted'}"><button type="button" class="cellbtn st-${s.id}" data-cell="${c.id}|${o.id}" data-r="${ri}" data-c="${ci}" tabindex="${ri === 0 && ci === 0 ? 0 : -1}" aria-label="${esc(label)}" aria-haspopup="dialog">${ic(s.icon)}${s.code}${cell.due && cell.st !== 'ok' && cell.st !== 'na' ? `<span class="due">${fmtDs(cell.due)}</span>` : ''}${ph}</button></td>`;
      }).join('')}</tr>`;
    }).join('');
    $('#map-table').innerHTML = `<div class="table-wrap map-wrap" data-pos="${esc(chavePosicao())}" role="region" tabindex="0" aria-label="Mapa de ${MONTHS[f.m]} ${f.y}"><table class="dt map" role="grid" aria-rowcount="${rows.length + 1}"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
    const tabela = $('.map-wrap');
    if (pos.key === tabela.dataset.pos) {
      tabela.scrollTop = pos.top;
      tabela.scrollLeft = pos.left;
    }
    renderBulk();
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
    if (!f.sel.size) { el.innerHTML = ''; return; }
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
    const next = fluxo.pronto ? destino(cell) : [];
    const eventos = eventosDaCelula(app.map.y, app.map.m, cid, oid);
    const pedidoDoc = podeOrganizar() && (cell.st === 'bl' || cell.st === 'ad')
      ? btn('Pedir documentos', { cls: 'btn-sm', action: 'pedido-da-celula', attrs: 'data-id="' + cid + '" data-ob="' + oid + '"' }) : '';
    const pop = document.createElement('div');
    pop.className = 'popover contexto-mapa'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', `${c.name}, ${ob.short}`);
    pop.innerHTML = `<div class="popover-head"><div class="t"><strong>${esc(ob.name)}</strong><div class="muted" style="font-size:12px">${esc(c.name)} | ${ob.ref} | ${MONTHS[app.map.m]} ${app.map.y}</div></div><button type="button" class="btn btn-ghost btn-icon btn-sm" data-action="pop-close" aria-label="Fechar">${ic('i-x', 'i-sm')}</button></div>
      <div class="popover-body">${cellBadge(cell)}
      ${cell.st === 'na' ? '<p class="mt-2 muted">Esta obrigação não se aplica ao enquadramento deste cliente no período.</p>' : `
        <dl class="dl mt-2" style="grid-template-columns:110px 1fr"><dt>Prazo legal</dt><dd>${fmtD(cell.due)}</dd><dt>Prazo interno</dt><dd>${fmtD(cell.internal)}</dd><dt>Responsável</dt><dd>${avatar(cell.owner, true)}</dd><dt>Evidência</dt><dd>${cell.evid ? `${ic('i-paperclip', 'i-sm')} ${esc(cell.evid)}` : '<span class="muted">Sem evidência</span>'}</dd>${cell.note ? `<dt>Nota</dt><dd>${esc(cell.note)}</dd>` : ''}</dl>
        <ul class="phase-list" aria-label="Fases">${cell.phases.map((p) => `<li class="${p.done ? 'on' : ''}"><strong>${p.label}</strong>${p.done ? 'Feita' : 'Por fazer'}</li>`).join('')}</ul>
        ${next.length ? `<div class="field"><label for="pop-st">Mudar estado para</label><select class="select" id="pop-st">${next.map((s) => `<option value="${s}" ${roleBlocks(s) ? 'disabled' : ''}>${ST(s).label}${roleBlocks(s) ? ' (sem permissão)' : ''}</option>`).join('')}</select></div><div class="field" id="pop-ev-f"><label for="pop-ev">Evidência (obrigatória para Submetida)</label><input class="input" id="pop-ev" maxlength="200" placeholder="ex.: REF-2026-001"></div><div class="field"><label for="pop-motivo">Motivo da alteração</label><input class="input" id="pop-motivo" maxlength="500"></div>` : '<p class="muted">Sem transições disponíveis a partir deste estado.</p>'}`}
      ${eventos.length ? panel('Histórico recente', timeline(eventos.slice(-3).reverse().map(entradaHistorico))) : ''}
      ${cell.evid ? '<p>Referência de documento: ' + esc(cell.evid) + '</p>' : ''}
      </div><div class="popover-foot">${pedidoDoc}<a class="btn btn-sm" href="${esc(linkObrigacao(cid, oid))}">${ic('i-history', 'i-sm')}Histórico e detalhe</a>${next.length && cell.st !== 'na' ? btn('Aplicar', { cls: 'btn-primary btn-sm', action: 'pop-apply' }) : ''}</div>`;
    document.body.appendChild(pop);


    pop._origin = btnEl; app.pop = pop;
    trap(pop);
    ($('#pop-st', pop) || $('button', pop)).focus();
    pop.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closePop(true); } });
    const applyBtn = $('[data-action="pop-apply"]', pop);
    if (applyBtn) applyBtn.addEventListener('click', async () => {
      const st = $('#pop-st', pop).value;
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
    const cid = q.c || 'C002';
    const oid = q.o || 'ivad';
    if (q.y !== undefined) lerMapa(q);
    const { y, m } = app.map;
    const period = MONTHS[m].toLowerCase() + ' de ' + y;
    const row = periodo(y, m).find(r => r.client.id === cid);
    const ob = OB(oid);
    const back = link(linkMapa(), 'Voltar ao mapa de ' + mapCtx(), '', 'i-left');
    if (!row || !ob) return page('Obrigação indisponível', '', back, '');
    const c = row.client;
    const cell = row.cells[oid];
    const retornoTrabalho = q.origem === 'trabalho' ? link(url('meu-trabalho', { f: q.f || 'todas' }), 'Voltar ao meu trabalho') : '';
    const ficha = '<a href="' + esc(url('s06-ficha-cliente', { ...mapParams(), id: c.id })) + '">' + esc(c.name) + '</a>';
    const hist = eventosDaCelula(y, m, cid, oid);
    const next = destino(cell);
    const editar = fluxo.pronto && ALL.includes(app.role);
    const form = (tipo, fields, label) => '<form data-acao-obrigacao="' + tipo + '" data-c="' + cid + '" data-o="' + oid + '">' + fields + '<button class="btn btn-primary" type="submit">' + label + '</button></form>';
    const estados = next.map(st => '<option value="' + st + '">' + esc(ST(st).label) + '</option>').join('');
    const mudar = editar && next.length ? panel('Atualizar obrigação', form('estado',
      '<div class="field"><label for="ob-st">Novo estado</label><select class="select" name="st" id="ob-st" required><option value="">Escolher estado</option>' + estados +
      '</select></div><div class="field"><label for="ob-motivo">Motivo da alteração</label><textarea class="input" id="ob-motivo" name="motivo" maxlength="500"></textarea></div>' +
      '<div class="field"><label for="ob-ref">Referência do comprovativo</label><input class="input" id="ob-ref" name="evid" maxlength="200"></div>',
      'Guardar estado')) : panel('Atualizar obrigação', '<p>' + (fluxo.pronto ? 'Não existem transições disponíveis para este perfil e estado.' : 'Servidor local indisponível. Volte a carregar a página.') + '</p>');
    const fases = cell.due
      ? '<ul class="phase-list">' + cell.phases.filter(p => p.done !== null).map(p => '<li class="' + (p.done ? 'on' : '') + '"><strong>' + esc(p.label) + '</strong>' + esc(p.value) + '</li>').join('') +
        '</ul><dl class="dl mt-4"><dt>Prazo legal</dt><dd>' + fmtD(cell.due) + '</dd><dt>Prazo interno</dt><dd>' + fmtD(cell.internal) + '</dd><dt>Responsável</dt><dd>' + avatar(cell.owner, true) + '</dd></dl>'
      : '<p>Esta obrigação não se aplica ao enquadramento do cliente neste período.</p>';
    const comentario = editar && cell.due ? form('comentario',
      '<div class="field"><label for="cm">Novo comentário</label><textarea class="input" id="cm" name="comentario" maxlength="500" required></textarea></div>', 'Comentar') : '';
    return page(ob.name, ficha + ' | ' + ob.ref + ' | Referência: ' + period + ' | ' + cellBadge(cell),
      retornoTrabalho + back + link(url('s06-ficha-cliente', { ...mapParams(), id: c.id }), 'Abrir ficha do cliente', '', 'i-user'),
      '<div class="grid g-main-side"><div class="grid">' + panel('Fases e prazos', fases) +
      panel('Evidência', cell.evid ? '<p>' + esc(cell.evid) + '</p>' : '<p>Sem referência de comprovativo.</p>') + mudar +
      '</div><div class="grid">' + panel('Histórico da obrigação',
        hist.length ? timeline(hist.slice().reverse().map(entradaHistorico)) : '<p>Sem alterações registadas neste período.</p>') +
      (comentario ? panel('Comentários', comentario) : '') + '</div></div>');
  };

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

  /* ---------- Calendário fiscal (S11) ---------- */
  S['s10-calendario-fiscal'] = () => {
    const y = R.TODAY.getFullYear(), m = R.TODAY.getMonth(); const first = new Date(y, m, 1); const start = (first.getDay() + 6) % 7; const days = new Date(y, m + 1, 0).getDate();
    const ev = {}; // eventos por dia: agrega obrigações de outubro e novembro com prazo em dezembro
    refPeriodos().forEach(([yy, mm]) => periodo(yy, mm).forEach((r) => Object.entries(r.cells).forEach(([oid, c]) => {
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
      cells += `<div class="day ${d === 9 ? 'today' : ''}" role="group" aria-label="${d} de dezembro${list.length ? ', ' + list.length + ' prazos' : ''}"><span class="dn">${d}${d === 9 ? ' <span class="muted" style="font-weight:400">hoje</span>' : ''}</span>${list.map(({ oid, n, y, m, due }) => `<a class="ev ${OB(oid).phases.includes('pag') && !OB(oid).phases.includes('sub') ? 'pay' : ''}" href="${esc(url('s08-mapa-mensal', { y, m, obligation: oid, due }))}" title="${esc(OB(oid).name)}">${esc(OB(oid).short)}: ${n} clientes</a>`).join('')}</div>`;
    }
    const tail = (7 - ((start + days) % 7)) % 7; for (let i = 0; i < tail; i++) cells += '<div class="day off" aria-hidden="true"></div>';
    return page('Calendário fiscal', 'Dezembro de 2026. Prazos legais agregados por obrigação, com contagem de clientes da carteira.', `${btn('Exportar iCal', { icon: 'i-download', action: 'toast', attrs: 'data-msg="Exportação iCal simulada."' })}`,
      `<div class="toolbar"><span class="chip"><span style="width:10px;height:10px;background:var(--petrol-700);display:inline-block;border-radius:2px"></span> Declaração</span><span class="chip"><span style="width:10px;height:10px;background:var(--rd-gold-700);display:inline-block;border-radius:2px"></span> Pagamento</span><span class="muted" style="font-size:12px">Sem ajuste de fins de semana e feriados neste protótipo.</span></div><div class="cal">${cells}</div>`);
  };

  /* ---------- Tarefas (S12) ---------- */
  const tarefasVisiveis = () => [
    ...(fluxo.tarefas || []).map(t => ({ ...t,
      due: new Date(t.due + 'T00:00:00'),
      est: 0, checklist: [0, 0], recurring: false })),
    ...R.tasks.filter(filtroCarteira)
  ];
  const podeAlterarTarefa = (t) => t.persisted && podeOrganizar() &&
    (app.role === 'AD' || t.owner === ME() || t.author === ME());

  function abrirNovaTarefa(idCliente) {
    if (!podeOrganizar() || !fluxo.pronto) return;
    const clientes = carteiraVisivel();
    if (!clientes.length) {
      toast('A carteira não tem clientes disponíveis.', { error: true });
      return;
    }
    const etiqueta = (c) => c.name + ' (' + c.id + ')';
    const inicial = clientes.find(c => c.id === idCliente);
    openLayer('drawer', 'Nova tarefa avulsa', `<form id="tarefa-avulsa" data-tarefa-avulsa="${crypto.randomUUID()}">
      <div class="field"><label for="ta-titulo">Título</label><input id="ta-titulo" class="input" name="title" maxlength="120" required></div>
      <div class="field"><label for="ta-cliente">Cliente</label><input id="ta-cliente" class="input" name="cliente" list="ta-clientes" value="${esc(inicial ? etiqueta(inicial) : '')}" placeholder="Pesquise pelo nome" required><datalist id="ta-clientes">${clientes.map(c => `<option value="${esc(etiqueta(c))}"></option>`).join('')}</datalist></div>
      <div class="field"><label for="ta-responsavel">Responsável</label><select class="select" id="ta-responsavel" name="owner" required></select></div>
      <div class="field"><label for="ta-prazo">Prazo</label><input id="ta-prazo" class="input" name="due" type="date" required></div>
      <div class="field"><label for="ta-prioridade">Prioridade</label><select id="ta-prioridade" class="select" name="priority"><option>Baixa</option><option selected>Normal</option><option>Alta</option></select></div>
      <p class="muted">Tarefa pontual para um cliente.${app.real ? '' : ' Os exemplos de recorrência continuam disponíveis nas tarefas de demonstração.'}</p>
      <p role="alert" data-tarefa-erro></p>
      </form>`, `${btn('Cancelar', { action: 'close-layer' })}<button type="submit" class="btn btn-primary" form="tarefa-avulsa">Criar tarefa</button>`, () => {
        const input = $('#ta-cliente');
        const select = $('#ta-responsavel');
        const preencher = () => {
          const c = clientes.find(item => etiqueta(item) === input.value);
          const anterior = select.value;
          select.innerHTML = c ? R.users.filter(u => u.role === 'AD' || u.role === 'AF' || c.cc === u.id || c.tc === u.id)
            .map(u => `<option value="${esc(u.id)}">${esc(u.name)}</option>`).join('') : '<option value="">Seleccione um cliente</option>';
          if ([...select.options].some(o => o.value === anterior)) select.value = anterior;
          else if ([...select.options].some(o => o.value === ME())) select.value = ME();
        };
        input.addEventListener('input', preencher);
        preencher();
      });
  }
  document.addEventListener('submit', async (e) => {
    const form = e.target;
    if (!form.matches('[data-tarefa-avulsa]')) return;
    e.preventDefault();
    const botao = $('[form="tarefa-avulsa"]');
    if (!botao || botao.disabled) return;
    const feedback = $('[data-tarefa-erro]', form);
    const dados = Object.fromEntries(new FormData(form));
    const cliente = carteiraVisivel().find(c => c.name + ' (' + c.id + ')' === dados.cliente);
    if (!cliente) {
      feedback.textContent = 'Escolha um cliente da lista.';
      return;
    }
    botao.disabled = true;
    try {
      const { tarefa } = await pedir('tarefas', { acao: 'criar', id: 'A-' + form.dataset.tarefaAvulsa,
        client: cliente.id, title: dados.title, owner: dados.owner, due: dados.due, priority: dados.priority });
      fluxo.tarefas = [...(fluxo.tarefas || []).filter(t => t.id !== tarefa.id), tarefa];
      closeLayer();
      location.hash = url('s13-detalhe-tarefa', { id: tarefa.id });
    } catch (erro) {
      feedback.textContent = erro.message;
      botao.disabled = false;
    }
  });

  async function mudarTarefa(el) {
    const actual = tarefasVisiveis().find(t => t.id === el.dataset.id);
    if (!actual || !podeAlterarTarefa(actual) || el.disabled) return;
    el.disabled = true;
    try {
      const { tarefa } = await pedir('tarefas', { acao: el.dataset.acao, id: actual.id, versao: actual.versao });
      fluxo.tarefas = fluxo.tarefas.map(t => t.id === tarefa.id ? tarefa : t);
      render();
      toast(tarefa.col === 'Concluída' ? 'Tarefa concluída.' : 'Tarefa reaberta.');
    } catch (erro) {
      toast(erro.message, { error: true });
      el.disabled = false;
    }
  }

  const taskScreen = (taskView) => {
    const cols = ['A fazer', 'Em curso', 'Em revisão', 'Concluída'];
    const kan = `<div class="kanban">${cols.map((col) => { const list = tarefasVisiveis().filter((t) => t.col === col && filtroCarteira(t)); return `<section class="k-col" aria-label="${col}"><h3>${col}<span class="muted">${list.length}</span></h3>${list.slice(0, 7).map((t) => `<article class="k-card"><div><a href="#/s13-detalhe-tarefa?id=${t.id}">${esc(t.title)}</a></div><div class="sub muted" style="font-size:12px">${esc(C(t.client).name)}</div><div class="meta"><span class="avatar sm" title="${esc(U(t.owner).name)}">${U(t.owner).initials}</span>${ic('i-cal', 'i-sm')}${fmtDs(t.due)}<span>${ic('i-check-sq', 'i-sm')} ${t.checklist[0]}/${t.checklist[1]}</span>${t.recurring ? `<span title="Recorrente">${ic('i-refresh', 'i-sm')}<span class="sr-only">Recorrente</span></span>` : ''}</div></article>`).join('')}${list.length > 7 ? `<p class="muted" style="font-size:12px;padding:4px">Mais ${list.length - 7}</p>` : ''}</section>`; }).join('')}</div>`;
    const lst = table([{ h: 'Tarefa', f: (t) => `<a href="#/s13-detalhe-tarefa?id=${t.id}">${esc(t.title)}</a>${t.recurring ? ' <span class="chip">Recorrente</span>' : ''}` }, { h: 'Cliente', f: (t) => clientLink(C(t.client)) }, { h: 'Responsável', f: (t) => avatar(t.owner, true) }, { h: 'Prazo', f: (t) => fmtD(t.due) }, { h: 'Estimativa', f: (t) => t.est + ' h', cls: 'num' }, { h: 'Checklist', f: (t) => `${t.checklist[0]}/${t.checklist[1]}`, cls: 'num' }, { h: 'Estado', f: (t) => tone(t.col, t.col === 'Concluída' ? 'success' : t.col === 'Em revisão' ? 'info' : 'neutral') }], tarefasVisiveis().filter(filtroCarteira), { sticky: true, label: 'Tarefas' });
    return page('Tarefas', (app.real ? 'Tarefas avulsas por cliente, guardadas no servidor.' : 'Tarefas avulsas guardadas e exemplos de tarefas recorrentes.'), `<div class="tabs" role="tablist" style="margin:0;border:0">${['Quadro', 'Lista'].map((v) => `<button type="button" role="tab" class="tab" aria-selected="${taskView === v}" data-action="task-view" data-v="${v}">${v}</button>`).join('')}</div>${podeOrganizar() ? btn('Nova tarefa', { cls: 'btn-primary', icon: 'i-plus', action: 'new-task' }) : ''}`, taskView === 'Quadro' ? kan : lst);
  };

  S['s11-tarefas-lista'] = (q) => {
    if (q.acao === 'nova') setTimeout(() => $('[data-action="new-task"]')?.click(), 0);
    return taskScreen('Lista');
  };
  S['s12-tarefas-kanban'] = () => taskScreen('Quadro');
  S['s13-detalhe-tarefa'] = (q) => {
    const visiveis = tarefasVisiveis().filter(filtroCarteira);
    const t = q.id ? visiveis.find(x => x.id === q.id) : visiveis[0];
    if (!t) return page('Tarefa indisponível', '', link('#/s11-tarefas-lista', 'Voltar às tarefas'), '');
    if (t.persisted) {
      const voltar = q.origem === 'trabalho' ? link(url('meu-trabalho', { f: q.f || 'todas' }), 'Voltar ao meu trabalho') : link('#/s11-tarefas-lista', 'Voltar às tarefas');
      const acao = t.col === 'Concluída' ? 'reabrir' : 'concluir';
      return page(t.title, 'Tarefa avulsa', voltar +
        (podeAlterarTarefa(t) ? btn(acao === 'reabrir' ? 'Reabrir tarefa' : 'Concluir tarefa',
          { cls: 'btn-primary', action: 'mudar-tarefa', attrs: `data-id="${esc(t.id)}" data-acao="${acao}"` }) : ''),
        panel('Detalhes da tarefa', `<dl class="dl"><dt>Cliente</dt><dd>${clientLink(C(t.client))}</dd><dt>Responsável</dt><dd>${avatar(t.owner, true)}</dd><dt>Prazo</dt><dd>${fmtD(t.due)}</dd><dt>Prioridade</dt><dd>${esc(t.priority)}</dd><dt>Estado</dt><dd>${esc(t.col)}</dd></dl>`));
    }
    const steps = ['Reunir documentos do cliente', 'Preparar o trabalho', 'Rever internamente', 'Registar evidência'];
    return page('Tarefa ' + t.id, esc(t.title) + fict, q.origem === 'trabalho' ? link(url('meu-trabalho', { f: q.f || 'todas' }), 'Voltar ao meu trabalho') : link('#/s12-tarefas-kanban', 'Voltar às tarefas', 'btn'),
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
    const canApprove = app.role === 'AD';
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
  const camposCofre = ['q', 'plataforma', 'tipo', 'titular', 'estado', 'validade', 'cred'];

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
        (!filtros.tipo || a.type === filtros.tipo) &&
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
    const filtros = Object.fromEntries(new FormData(e.target));
    const destino = urlCofre(filtros);
    if (location.hash !== destino) location.hash = destino;
  });

  S['s07-cofre-acessos'] = (q) => {
    const acessos = R.accesses.filter(filtroCarteira);
    const valores = (campo) => [...new Set(acessos.map(a => a[campo]).filter(Boolean))];
    const lista = (campo, legenda = v => v) => valores(campo)
      .map(v => [v, legenda(v)]).sort((a, b) => a[1].localeCompare(b[1], 'pt-PT'));
    const opcoes = {
      plataforma: lista('platform'),
      tipo: lista('type', v => R.ACCESS_TYPES[v] || v),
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
    const del = acessos.filter((a) => ['nomeacao_cc', 'representacao_ss', 'autorizacao_at', 'utilizador_proprio'].includes(a.type)).length;
    const sec = acessos.filter((a) => a.type === 'segredo_externo').length;
    return page('Cofre de acessos', 'Seleccione o nome da plataforma para ver os detalhes. Use «Pedir acesso» quando essa opção estiver disponível.', (app.real ? (podeGerirAcessos() ? btn('Registar acesso', { cls: 'btn-primary', icon: 'i-plus', action: 'acesso-novo' }) : '') : btn('Registar acesso', { cls: 'btn-primary', icon: 'i-plus', action: 'toast', attrs: 'data-msg="Formulário simulado. Nenhum campo aceita senhas."' })),
      `<div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="kpi"><div class="k-label">Por representação delegada</div><div class="k-value">${del}</div><div class="k-note">${ic('i-shield', 'i-sm')}sem senha guardada</div></div><div class="kpi"><div class="k-label">Segredos no gestor externo</div><div class="k-value">${sec}</div><div class="k-note">${ic('i-key', 'i-sm')}meta: migrar para delegação</div></div><div class="kpi"><div class="k-label">Revelações sem justificação</div><div class="k-value">0</div><div class="k-note">reconciliação diária (simulada)</div></div></div>
      <form class="toolbar mt-4" aria-label="Filtros de acessos" data-cofre-filtros>
        <label class="field">Pesquisar acessos<input class="input" type="search" name="q" maxlength="120" placeholder="Cliente, NIF ou plataforma" value="${esc(filtros.q)}"></label>
        ${select('plataforma', 'Plataforma', 'Todas as plataformas')}
        ${select('tipo', 'Tipo de acesso', 'Todos os tipos')}
        ${select('titular', 'Titular', 'Todos os titulares')}
        ${select('estado', 'Estado', 'Todos os estados')}
        ${select('validade', 'Validade', 'Todas as validades')}
        ${app.real ? select('cred', 'Credencial', 'Todas') : ''}
        <div class="actions"><button type="submit" class="btn btn-primary">Aplicar filtros</button>${link(urlCofre({}), 'Limpar filtros', 'btn-ghost')}</div>
      </form>
      ${app.real ? `<p class="muted" role="status">${acessos.filter((a) => precisaCredencial(a) && !a.segredo).length} acessos sem credencial guardada. ${acessos.filter((a) => a.segredo).length} com credencial cifrada.</p>` : ''}
      <p class="muted" role="status">${resultados.length} de ${acessos.length} acessos ${resultados.length ? '(' + (primeiro + 1) + ' a ' + (primeiro + list.length) + ')' : ''}</p>
      <div class="mt-4">${accessTable(list, { empty: 'Nenhum acesso corresponde aos filtros.' })}</div>${paginacao}${app.real && app.perfil === 'SG' ? '<div class="mt-4" data-cofre-registo></div>' : ''}`);
  };
  let revStep = 1;
  function abrirCofre(q) {
    if (q.pedido !== '1' && q.detalhe !== '1') return S[cofreSlug](q);
    const volta = link(url(cofreSlug, cofreContexto(q)), 'Voltar ao cofre', '', 'i-left');
    const a = R.accesses.find(item => item.client === q.c && item.platform === q.p && filtroCarteira(item));
    if (!a || (q.pedido === '1' && !acessoSolicitavel(a))) {
      return page('Acesso indisponível', 'Seleccione um acesso autorizado na lista do cofre.', volta, '');
    }
    if (q.pedido === '1') return S.pedido(q, a);
    return page(a.platform, esc(C(a.client).name), volta +
      (podeGerirAcessos() ? btn('Editar acesso', { action: 'acesso-editar', attrs: 'data-id="' + esc(a.id) + '"' }) : '') + (acessoSolicitavel(a) ? link(linkAcesso(a, 'pedido'), 'Pedir acesso', 'btn-primary', 'i-eye') : ''),
      panel('Detalhes do acesso', `<dl class="dl"><dt>Tipo</dt><dd>${esc(R.ACCESS_TYPES[a.type])}</dd>
        <dt>Titular</dt><dd>${avatar(a.holder, true)}</dd><dt>Validade</dt><dd>${fmtD(a.valid) || 'Sem data'}</dd>
        <dt>Estado</dt><dd>${esc(a.state)}</dd></dl>`) +
      (podeRevelar() && a.segredo ? `<div class="mt-4">${panel('Credenciais', `<form data-cofre-revelar="${esc(a.id)}" style="max-width:560px"><div class="field"><label for="rv-j">Para que obrigação ou tarefa precisa deste acesso?</label><input class="input" id="rv-j" name="justificacao" minlength="10" maxlength="300" required></div><p role="alert" data-acesso-erro></p><button type="submit" class="btn btn-primary">${ic('i-eye')}Revelar credenciais</button><p class="sub">Fica registado quem revelou e porquê. Os valores desaparecem ao fim de 30 segundos. Há um limite de revelações por hora.</p><div data-revelado aria-live="polite"></div></form>`)}</div>` : ''));
  }
  S.pedido = (q, a) => {
    if (!a) return abrirCofre({ ...q, pedido: '1' });
    if (app.real) return page('Pedido de acesso', `${esc(C(a.client).name)} | ${esc(a.platform)}`, link(url(cofreSlug, cofreContexto(q)), 'Cancelar'),
      panel('Justificação', `<form data-acesso-pedido="${esc(a.id)}" style="max-width:560px"><div class="field"><label for="pj">Para que obrigação ou tarefa precisa deste acesso?</label><textarea class="input" id="pj" name="justificacao" rows="3" minlength="10" maxlength="300" required></textarea></div><p role="alert" data-acesso-erro></p><button type="submit" class="btn btn-primary">Registar pedido</button></form>`));
    const c = C(a.client); const plat = a.platform;
    const inCarteira = filtroCarteira(a);
    const volta = url(cofreSlug, cofreContexto(q));
    const steps = ['Verificação de carteira', 'Reautenticação', 'Justificação', 'Acesso registado'];
    const bodies = {
      1: inCarteira ? `<div class="alert a-success">${ic('i-check')}<p>Cliente na sua carteira. Pode continuar.</p></div>` : `<div class="alert a-warn">${ic('i-alert')}<p>Este cliente não está na sua carteira. O pedido gera um acesso temporário para aprovação do sócio-gestor (4 h, proposta).</p></div>`,
      2: `<p>Confirme a sua identidade. Exigido quando a última verificação tem mais de 5 minutos [Proposta].</p><div class="otp">${[1, 2, 3, 4, 5, 6].map((n) => `<input inputmode="numeric" maxlength="1" aria-label="Dígito ${n}">`).join('')}</div>`,
      3: `<div class="field"><label for="j-ob">Para que obrigação ou tarefa?</label><select class="select" id="j-ob">${R.OBLIGATIONS.slice(0, 6).map((o) => `<option>${esc(o.name)}, novembro 2026</option>`).join('')}<option>Tarefa: Responder a pedido do cliente</option></select></div><div class="field"><label for="j-tx">Detalhe (opcional)</label><textarea class="input" id="j-tx" placeholder="ex.: conferir faturas comunicadas"></textarea><span class="hint">Não escreva senhas neste campo. O texto fica no registo de auditoria.</span></div>`,
      4: `<div class="alert a-success">${ic('i-check')}<p>Pedido demonstrativo concluído. A abertura do gestor externo requer uma integração configurada.</p></div><p class="mt-4">${btn('Ver informação sobre o gestor externo', { cls: 'btn-primary', icon: 'i-key', action: 'toast', attrs: 'data-msg="Gestor externo por configurar. Nenhuma plataforma foi aberta."' })}</p><p class="muted" style="font-size:12px">Referência: col-${c.id}/item (sem valores). O gestor regista a visualização; o ERP cruza o registo com esta justificação.</p>`
    };
    return page('Pedido de acesso', `${esc(c.name)} ${fict} | ${esc(plat)} | Simulação`, link(volta, 'Cancelar'),
      `<ol class="stepper">${steps.map((s, i) => `<li class="${i + 1 < revStep ? 'done' : i + 1 === revStep ? 'cur' : ''}" ${i + 1 === revStep ? 'aria-current="step"' : ''}>${s}</li>`).join('')}</ol><div class="panel" style="max-width:640px"><div class="panel-body">${bodies[revStep]}</div><div class="drawer-foot">${revStep > 1 && revStep < 4 ? btn('Anterior', { action: 'rev-prev' }) : ''}${revStep < 4 ? btn(revStep === 3 ? 'Registar e continuar' : 'Continuar', { cls: 'btn-primary', action: 'rev-next' }) : link(volta, 'Concluir')}</div></div>`);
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
  S['s17-documentos'] = (q) => page('Documentos', (C(q.c) ? 'Cliente: ' + esc(C(q.c).name) + '. ' : '') + 'Arquivo por cliente e período, com versões e prazo de retenção. Prazos de retenção por validar (GDPR_ASSESSMENT.md).', ((C(q.c) ? link('#/s06-ficha-cliente?id=' + q.c + '&tab=documentos', 'Voltar à ficha', '', 'i-left') : '') + btn('Carregar', { cls: 'btn-primary', icon: 'i-upload', action: 'toast', attrs: 'data-msg="Carregamento simulado."' })),
    `<div class="grid" style="grid-template-columns:minmax(200px,240px) minmax(0,1fr)" id="doc-grid">${panel('Pastas', `<ul class="checklist">${['Todos os clientes', 'Padaria Lumivale, Lda', '2026', 'Novembro', 'Outubro', 'Documentos do gabinete'].map((f, i) => `<li style="padding-left:${[0, 0, 12, 24, 24, 0][i]}px">${ic('i-file', 'i-sm')}<a href="#/s17-documentos">${f}</a></li>`).join('')}</ul>`)}
    <div>${table([{ h: 'Documento', f: (d) => `${ic('i-file', 'i-sm')} ${esc(d.name)}` }, { h: 'Cliente', f: (d) => clientLink(C(d.client)) }, { h: 'Tipo', f: (d) => esc(d.kind) }, { h: 'Período', f: (d) => d.period }, { h: 'Origem', f: (d) => esc(d.by) }, { h: 'Tamanho', f: (d) => d.size, cls: 'num' }, { h: 'Retenção', f: (d) => d.retention }, { h: 'Estado', f: (d) => tone(d.status, d.status === 'Validado' ? 'success' : 'warning', d.status === 'Validado' ? 'i-check' : 'st-ad') }, { h: '<span class="sr-only">Ações</span>', f: (d) => btn('Versões', { cls: 'btn-sm', action: 'doc-versions', attrs: `data-name="${esc(d.name)}"` }) }], R.docs.filter(doc => filtroCarteira(doc) && (!q.c || doc.client === q.c) && (!q.doc || doc.id === q.doc)), { sticky: true, label: 'Documentos' })}</div></div>`);
  S['s18-pedidos-documentos'] = (q) => {
    const list = R.requests.filter(r => filtroCarteira(r) && (!q.c || r.client === q.c) && (q.f !== 'abertos' || r.status !== 'Respondido'));
    if (q.new) setTimeout(() => openNewRequest(q.new === '1' ? null : q.new), 0);
    const tones = { 'Enviado': ['neutral', 'st-pe'], 'Lembrete 1 enviado': ['warning', 'st-ad'], 'Lembrete 2 enviado': ['warning', 'st-ad'], 'Respondido': ['success', 'i-check'], 'Escalado ao responsável': ['danger', 'st-at'] };
    return page('Pedidos de documentos', 'Pedidos ao cliente com lembretes automáticos (D+3 e D+6, proposta) e escalada após o último lembrete. Enquanto houver pedido aberto, a célula do mapa fica em A aguardar documentação.', podeOrganizar() ? btn('Novo pedido', { cls: 'btn-primary', icon: 'i-plus', action: 'new-request' }) : '',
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
    if (app.real) return horasReal(q || {});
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
  S['s21-leads'] = () => page('Leads e onboarding', 'Continuidade do CRM atual: estados Novo, Contactado, Qualificado, Proposta enviada, Ganho, Perdido. Leads fictícias.', link('#/s05-novo-cliente', 'Novo cliente direto', '', 'i-plus'),
    table([{ h: 'Lead', f: (l) => esc(l.name) + fict }, { h: 'Serviço', f: (l) => l.service }, { h: 'Estado', f: (l) => tone(l.stage, l.stage === 'Ganho' ? 'success' : l.stage === 'Perdido' ? 'neutral' : 'info', l.stage === 'Ganho' ? 'i-check' : l.stage === 'Perdido' ? 'st-na' : 'st-ex') }, { h: 'Responsável', f: (l) => avatar(l.owner, true) }, { h: 'Avença proposta', f: (l) => eur(l.value), cls: 'num' }, { h: '<span class="sr-only">Ações</span>', f: (l) => (l.stage === 'Ganho' ? btn('Converter em cliente', { cls: 'btn-sm btn-primary', action: 'convert', attrs: `data-id="${l.id}"` }) : '') }], R.leads, { label: 'Leads' }));
  let teamTab = 'Utilizadores';
  S['s23-permissoes'] = () => {
    const tabs = ['Utilizadores', 'Papéis e permissões', 'Acessos temporários'];
    const body = {
      'Utilizadores': table([{ h: 'Nome', f: (u) => avatar(u.id) + fict }, { h: 'Email', f: (u) => u.email }, { h: 'Função', f: (u) => R.FUNCOES[u.role] }, { h: 'MFA', f: () => tone('Ativo', 'success', 'i-shield') }, { h: 'Último acesso', f: (u, i) => '09/12/2026' }, { h: 'Estado', f: () => tone('Ativo', 'success', 'i-check') }], R.users, { label: 'Utilizadores' }),
      'Papéis e permissões': `<p class="muted">Excerto de ACCESS_CONTROL_MATRIX.md, secção 4. V ver, C criar, E editar, A aprovar, X exportar, R revelar; c carteira, * todos.</p>${table([{ h: 'Módulo', f: (r) => r[0] }].concat(['AD', 'AF'].map((k, i) => ({ h: k === 'AD' ? 'Administrador' : 'Administrativo', f: (r) => r[i + 1] }))), [['M04 Cofre de acessos', 'V R*', 'V R*'], ['M05 Mapa mensal', 'V E A X*', 'V E X*'], ['M09 Fecho mensal', 'V A*, reabrir', 'V E*'], ['M11 Honorários', 'V C E A X*', '-'], ['M16 Rentabilidade', 'V X*', '-']], { sticky: true, label: 'Matriz de permissões' })}`,
      'Acessos temporários': `${table([{ h: 'Beneficiário', f: (r) => avatar(r[0], true) }, { h: 'Âmbito', f: (r) => r[1] }, { h: 'Motivo', f: (r) => r[2] }, { h: 'Validade', f: (r) => r[3] }, { h: 'Estado', f: (r) => r[4] }], [['u5', 'M05 V E, 3 clientes', 'Substituição em férias (fictício)', '09/12 a 23/12/2026', tone('Ativo', 'success', 'i-check')], ['u6', 'M04 R, 1 cliente', 'Pedido fora da carteira', '4 h', tone('A aguardar aprovação', 'warning', 'st-ad')]], { label: 'Acessos temporários' })}<p class="mt-2">${btn('Pedir acesso temporário', { cls: 'btn-primary', action: 'toast', attrs: 'data-msg="Pedido enviado ao sócio-gestor (simulação)."' })}</p>`
    };
    return page('Equipa e permissões', 'Papéis, carteiras e acessos temporários (M18).', btn('Convidar utilizador', { cls: 'btn-primary', icon: 'i-plus', action: 'toast', attrs: 'data-msg="Convite simulado."' }),
      `<div class="tabs" role="tablist">${tabs.map((t) => `<button type="button" role="tab" class="tab" aria-selected="${t === teamTab}" data-action="team-tab" data-tab="${t}">${t}</button>`).join('')}</div><div role="tabpanel">${body[teamTab]}</div>`);
  };
  S['s24-relatorios'] = () => page('Relatórios', 'Modelos com exportação Excel e PDF. Cada exportação fica registada na auditoria.', '',
    table([{ h: 'Relatório', f: (r) => `<strong>${r[0]}</strong><div class="sub">${r[1]}</div>` }, { h: 'Formatos', f: (r) => r[2] }, { h: 'Última geração', f: (r) => r[3] }, { h: '<span class="sr-only">Ações</span>', f: (r) => btn('Gerar', { cls: 'btn-sm', icon: 'i-download', action: 'toast', attrs: `data-msg="Relatório ${esc(r[0])} gerado (simulação, dados sintéticos)."` }) }],
      [['Mapa mensal de obrigações', 'Estados, fases e evidências por cliente', 'Excel, PDF', '08/12/2026'], ['Obrigações em atraso', 'Por responsável e por cliente', 'Excel, PDF', '09/12/2026'], ['Conta corrente de honorários', 'Dívida e antiguidade', 'Excel', '01/12/2026'], ['Rentabilidade por cliente', 'Avença, horas e margem', 'Excel', '30/11/2026'], ['Carga da equipa', 'Horas planeadas e registadas', 'Excel, PDF', 'Nunca'], ['Registo de revelações de acessos', 'Para auditoria do cofre', 'Excel', '01/12/2026']], { label: 'Relatórios' }));
  S['s25-auditoria'] = () => page('Auditoria', 'Registo imutável de eventos. Ninguém edita ou apaga registos, incluindo o administrador.', btn('Exportar', { icon: 'i-download', action: 'toast', attrs: 'data-msg="Exportação simulada (fica registada)."' }),
    `<div class="toolbar"><span class="search-input">${ic('i-search', 'i-sm')}<input class="input" type="search" placeholder="Utilizador, cliente ou ação" aria-label="Pesquisar eventos"></span><select class="select" aria-label="Tipo de evento"><option>Todos os eventos</option><option>Revelações de acesso</option><option>Alterações de estado</option><option>Exportações</option><option>Sessões</option></select><input class="input" type="date" value="2026-12-09" aria-label="Data"></div>
    ${table([{ h: 'Data e hora', f: (a) => a.at.toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }) }, { h: 'Utilizador', f: (a) => avatar(a.user, true) }, { h: 'Ação', f: (a) => esc(a.action) }, { h: 'Cliente', f: (a) => clientLink(C(a.client)) }, { h: 'IP', f: (a) => a.ip }, { h: 'Detalhe', f: (a) => `<span class="muted">${esc(a.detail)}</span>` }], R.audit, { sticky: true, label: 'Eventos de auditoria' })}`);
  S['s26-integracoes'] = () => {
    const t = { 'Confirmada': ['success', 'i-check'], 'Tecnicamente possível por validar': ['info', 'st-rv'], 'Dependente de autorização': ['warning', 'st-ad'], 'Dependente de fornecedor': ['warning', 'st-ad'], 'Indisponível': ['danger', 'st-bl'], 'Fora do âmbito inicial': ['neutral', 'st-na'] };
    return page('Integrações', 'Classificação M21. Não se assumem APIs públicas sem confirmação.', '', table([{ h: 'Integração', f: (i) => `<strong>${esc(i.name)}</strong>` }, { h: 'Classificação', f: (i) => tone(i.cls, t[i.cls][0], t[i.cls][1]) }, { h: 'Nota', f: (i) => `<span class="muted">${esc(i.note)}</span>` }], R.integrations, { label: 'Integrações' }));
  };
  S['s27-configuracoes'] = () => {
    const ro = app.role !== 'AD';
    return page('Configurações', ro ? 'Só leitura para o seu papel.' : 'Parâmetros do gabinete. Alterações registadas na auditoria.', ro ? '' : btn('Guardar alterações', { cls: 'btn-primary', action: 'toast', attrs: 'data-msg="Configurações guardadas (simulação)."' }),
      `<div class="grid g-2">${panel('Gabinete', `<div class="field"><label for="cf1">Nome</label><input class="input" id="cf1" value="Razão Dinâmica" ${ro ? 'disabled' : ''}></div><div class="field"><label for="cf2">Prazo interno por defeito</label><select class="select" id="cf2" ${ro ? 'disabled' : ''}><option>3 dias antes do prazo legal</option><option>5 dias antes</option></select></div>`)}
      ${panel('Segurança', `<label class="check" style="display:flex;margin:6px 0"><input type="checkbox" checked disabled> MFA obrigatório para a equipa</label><div class="field mt-2"><label for="cf3">Fim de sessão por inatividade</label><select class="select" id="cf3" ${ro ? 'disabled' : ''}><option>30 minutos [Proposta]</option><option>15 minutos</option></select></div><p class="muted" style="font-size:12px">Ver SECURITY_ARCHITECTURE.md.</p>`)}
      ${panel('Calendário', `<p>Feriados nacionais e municipais usados no ajuste de prazos.</p>${btn('Gerir feriados', { cls: 'btn-sm', action: 'toast', attrs: 'data-msg="Lista de feriados (simulada)."' })}`)}
      ${panel('Notificações', `${['Resumo diário de prazos por email', 'Alerta imediato de obrigação em atraso', 'Alerta de revelação de acesso sem justificação'].map((t, i) => `<label class="check" style="display:flex;margin:6px 0"><input type="checkbox" ${i !== 0 ? 'checked' : ''} ${ro ? 'disabled' : ''}> ${t}</label>`).join('')}`)}</div>`);
  };

  /* ---------- Portal do cliente (S29 a S32) ---------- */
  const PC = () => R.clients[0];
  function portal(slug, inner) {
    const items = [['s28-portal-dashboard', 'Início'], ['s29-portal-documentos', 'Documentos e pedidos'], ['s30-portal-obrigacoes', 'Obrigações e pagamentos'], ['s31-portal-honorarios', 'Honorários'], ['s32-portal-comunicacoes', 'Mensagens']];
    return `<div class="portal"><header class="portal-top"><div class="inner"><img src="assets/logo-razao-dinamica-colorida.png" alt="Razão Dinâmica" style="height:44px;border-radius:4px"><span class="cl">${esc(PC().name)} ${fict}</span><span style="flex:1"></span><span class="avatar" aria-label="Sessão de contacto principal, fictício">CP</span><a class="btn btn-ghost btn-sm" href="#/s01-login">${ic('i-logout', 'i-sm')}Sair</a></div><nav class="portal-nav" aria-label="Portal do cliente">${items.map((i) => `<a href="#/${i[0]}" ${i[0] === slug ? 'aria-current="page"' : ''}>${i[1]}</a>`).join('')}</nav></header><main id="conteudo" class="portal-main">${inner}</main></div>`;
  }
  const clientView = (st) => ({ na: null, pe: ['Em preparação', 'neutral', 'st-pe'], ad: ['Precisamos de documentos', 'warning', 'st-ad'], ex: ['Em preparação', 'neutral', 'st-ex'], rv: ['Em preparação', 'neutral', 'st-ex'], ps: ['Em preparação', 'neutral', 'st-ex'], su: ['Entregue', 'info', 'st-su'], ok: ['Concluída', 'success', 'i-check'], at: ['O gabinete vai contactar', 'danger', 'st-at'], bl: ['O gabinete vai contactar', 'danger', 'st-at'] }[st]);
  S['s28-portal-dashboard'] = () => {
    const row = R.getMonth(2026, 10)[0]; const reqs = portalRequests.map((title, i) => ({ title, i })).filter((r) => !delivered.has(r.i));
    return page('Olá, bem-vindo ao seu portal', 'Resumo de novembro de 2026. Só vê dados da sua empresa.', '',
      `<div class="grid g-3">${panel('O que precisamos de si', `<ul class="checklist">${reqs.map((r) => `<li>${tone('Por entregar', 'warning', 'st-ad')}<span><a href="#/s29-portal-documentos?pedido=${r.i}">${esc(r.title)}</a><br><span class="muted">Até 15/12/2026</span></span></li>`).join('')}</ul>${link('#/s29-portal-documentos', 'Enviar documentos', 'btn-primary mt-4')}`)}
      ${panel('Obrigações do mês', `<ul class="checklist">${R.OBLIGATIONS.filter((o) => row.cells[o.id].st !== 'na' && o.id !== 'fecho').map((o) => { const v = clientView(row.cells[o.id].st); return `<li><span style="flex:1">${esc(o.short)}</span>${tone(v[0], v[1], v[2])}</li>`; }).join('')}</ul>`)}
      ${panel('Conta corrente', `<p style="font-size:24px;font-weight:600;margin:0">${eur(PC().debt)}</p><p class="muted">em dívida (fictício)</p>${link('#/s30-portal-obrigacoes', 'Ver pagamentos')}`)}</div>`);
  };
  const portalRequests = ['Extratos bancários de novembro', 'Faturas de compra de novembro'];
  const delivered = new Set();
  S['s29-portal-documentos'] = (q) => {
    const selected = ['0', '1'].includes(q.pedido) ? Number(q.pedido) : null;
    return page('Documentos e pedidos', 'Envie os documentos pedidos pelo gabinete. Os ficheiros ficam no arquivo do período.', '',
    `<div class="grid g-main-side"><div class="grid">${panel('Pedidos abertos', `<ul class="checklist">${portalRequests.map((t, i) => `<li>${delivered.has(i) ? tone('Entregue', 'success', 'i-check') : i ? tone('Por entregar', 'warning', 'st-ad') : tone('Entregue parcialmente', 'info', 'st-ex')}<a href="#/s29-portal-documentos?pedido=${i}" ${selected === i ? 'aria-current="true"' : ''}>${t}</a><span class="muted">Até 15/12/2026</span></li>`).join('')}</ul>`)}
      ${selected === null ? '<p class="portal-instruction">Escolha um pedido para entregar documentos.</p>' : panel(portalRequests[selected], `<form data-portal-delivery data-pedido="${selected}"><div class="field"><label for="dz-in">Ficheiros a entregar</label><input id="dz-in" type="file" multiple required accept=".pdf,.jpg,.jpeg,.png,.xlsx,.xml"></div><p class="muted">PDF, JPG, PNG, XLSX ou XML, até 20 MB por ficheiro. Limites por validar. Envio simulado.</p><div id="up-list" role="status">${delivered.has(selected) ? 'Entrega registada nesta sessão de demonstração.' : ''}</div><button class="btn btn-primary" type="submit">Entregar documentos</button></form>`)}</div>
      ${panel('Enviados recentemente', `<ul class="checklist">${R.docs.filter((doc) => doc.client === PC().id).slice(0, 5).map((d) => `<li>${ic('i-file', 'i-sm')}<span style="min-width:0;overflow:hidden;text-overflow:ellipsis">${esc(d.name)}</span><span class="spacer"></span>${tone(d.status, d.status === 'Validado' ? 'success' : 'neutral')}</li>`).join('')}</ul>`)}</div>`);
  };
  S['s30-portal-obrigacoes'] = () => {
    const row = R.getMonth(2026, 10)[0];
    return page('Obrigações e pagamentos', 'Estado simplificado das suas obrigações e guias de pagamento. Os estados internos do gabinete não são mostrados.', '',
      `${table([{ h: 'Obrigação', f: (o) => esc(o.name) }, { h: 'Prazo legal', f: (o) => fmtD(row.cells[o.id].due) }, { h: 'Estado', f: (o) => { const v = clientView(row.cells[o.id].st); return tone(v[0], v[1], v[2]); } }, { h: 'Guia de pagamento', f: (o) => (o.phases.includes('pag') ? btn('Descarregar guia', { cls: 'btn-sm', icon: 'i-download', action: 'toast', attrs: 'data-msg="Guia fictícia (simulação)."' }) : '<span class="muted">Sem pagamento</span>') }], R.OBLIGATIONS.filter((o) => row.cells[o.id].st !== 'na' && o.id !== 'fecho'), { label: 'Obrigações' })}
      <p class="mt-4">${link('#/s31-portal-honorarios', 'Ver honorários do gabinete', 'btn')}</p>`);
  };
  S['s31-portal-honorarios'] = () => {
    const mine = R.fees.filter((f) => f.client === PC().id);
    return page('Honorários', 'Documentos de honorários do gabinete e estado de pagamento. As faturas são emitidas no software certificado do gabinete.', '',
      panel('Honorários do gabinete', table([{ h: 'Documento', f: (f) => esc(f.doc) }, { h: 'Período', f: (f) => f.period }, { h: 'Valor', f: (f) => eur(f.value), cls: 'num' }, { h: 'Vencimento', f: (f) => fmtD(f.due) }, { h: 'Estado', f: (f) => (f.paid ? tone('Pago', 'success', 'i-check') : tone('Por pagar', 'warning', 'st-ad')) }], mine, { label: 'Honorários' }), '', true));
  };
  S['s32-portal-comunicacoes'] = () => page('Mensagens', 'Conversa com a equipa do gabinete. Não envie senhas por mensagem.', '',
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
    ['Autenticação', [['s01-login', 'Iniciar sessão'], ['s01-login?passo=mfa', 'Verificação em dois passos'], ['s02-recuperacao-acesso', 'Recuperar acesso']]],
    ['Operação fiscal', [['s03-dashboard', 'Painel'], ['s08-mapa-mensal', 'Mapa mensal de obrigações'], ['s09-detalhe-obrigacao', 'Detalhe da obrigação'], ['s10-calendario-fiscal', 'Calendário fiscal'], ['s11-tarefas-lista', 'Tarefas em lista'], ['s12-tarefas-kanban', 'Tarefas em Kanban'], ['s13-detalhe-tarefa', 'Detalhe de tarefa'], ['s14-fecho-mensal', 'Fecho mensal']]],
    ['Clientes e documentos', [['s04-clientes', 'Clientes'], ['s05-novo-cliente', 'Novo cliente e onboarding'], ['s06-ficha-cliente', 'Ficha 360 do cliente'], ['s07-cofre-acessos', 'Cofre de acessos'], ['s07-cofre-acessos?pedido=1', 'Pedido de acesso'], ['s17-documentos', 'Documentos'], ['s18-pedidos-documentos', 'Pedidos de documentos'], ['s21-leads', 'Leads e onboarding']]],
    ['Financeiro', [['s15-contratos', 'Contratos e avenças'], ['s16-honorarios', 'Honorários e cobranças'], ['s19-registo-horas', 'Registo de horas'], ['s20-rentabilidade', 'Rentabilidade']]],
    ['Equipa e administração', [['s27-configuracoes?sec=regras', 'Motor de obrigações'], ['s22-equipa', 'Equipa e carga'], ['s23-permissoes', 'Equipa e permissões'], ['s24-relatorios', 'Relatórios'], ['s25-auditoria', 'Auditoria'], ['s26-integracoes', 'Integrações'], ['s27-configuracoes', 'Configurações']]],
    ['Portal do cliente', [['s28-portal-dashboard', 'Início do portal'], ['s29-portal-documentos', 'Documentos e pedidos'], ['s30-portal-obrigacoes', 'Obrigações e pagamentos'], ['s31-portal-honorarios', 'Honorários'], ['s32-portal-comunicacoes', 'Mensagens']]],
    ['Referência', [['navegacao', 'Mapa de navegação e correspondência S01 a S32'], ['guia-estilo', 'Guia de estilo e componentes'], ['estados', 'Estados de sistema']]]
  ];
  const TITLES = { 'meu-trabalho': 'O meu trabalho' }; SCREENS.forEach((g) => g[1].forEach((s) => (TITLES[s[0]] = s[1])));
  Object.assign(TITLES, { navegacao: 'Mapa de navegação', 'guia-estilo': 'Componentes' });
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
      ['S01', 's01-login', 'Iniciar sessão', 'Credenciais e verificação em dois passos.'], ['S02', 's02-recuperacao-acesso', 'Recuperar acesso', 'Mantido.']]],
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
      ${panel('Estados do mapa mensal (10)', `<div class="legend-grid">${R.STATES.map((s2) => badge(s2.id)).join(' ')}</div><p class="muted" style="font-size:12px">Forma do ícone distinta por estado.</p>`)}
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
    return { slug: path || 's03-dashboard', q };
  }
  function crumbsFor(slug, q) {
    const base = [['Razão Dinâmica', '#/s03-dashboard']];
    if (slug === 's06-ficha-cliente') {
      const cliente = carteiraVisivel().find(c => c.id === (q.id || 'C002'));
      return base.concat([['Carteira de clientes', '#/s04-clientes'], [cliente && podeVer(cliente) ? cliente.name : 'Ficha indisponível']]);
    }
    if (slug === 's09-detalhe-obrigacao') return base.concat([['Mapa mensal', linkMapa()], ['Detalhe da obrigação']]);
    if (slug === 's05-novo-cliente') return base.concat([['Clientes', destinoCarteira()], [q.id ? 'Editar cliente' : 'Novo cliente']]);
    if (slug === 's13-detalhe-tarefa') return base.concat([['Tarefas', '#/s12-tarefas-kanban'], ['Detalhe de tarefa']]);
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
    return `<div class="legal"><header class="legal-top"><a class="legal-logo" href="${app.me || !app.real ? '#/s03-dashboard' : '#/s01-login'}"><img src="assets/logo-razao-dinamica-colorida.png" alt="Razão Dinâmica"></a><a class="btn btn-sm" href="${app.me || !app.real ? '#/s03-dashboard' : '#/s01-login'}">${app.me || !app.real ? 'Voltar ao ERP' : 'Voltar ao início de sessão'}</a></header>
      <div class="legal-corpo"><nav class="legal-nav" aria-label="Documentos legais"><ul role="list">${docs.map((x) => `<li><a href="#/s02-legal?d=${x.id}" ${x.id === d?.id ? 'aria-current="page"' : ''}>${esc(x.titulo)}</a></li>`).join('')}</ul></nav>
      <main id="conteudo" class="legal-art"><p class="legal-aviso" role="note">Minuta para aprovação do responsável. Nada neste texto constitui parecer jurídico. Os campos [A PREENCHER PELO GABINETE] ainda não têm resposta.</p>${corpo}</main></div></div>`;
  };
  /* <<< LEGAL (A3) <<< */

  function render() {
    guardarPosicao(); closePop(); closeLayer(true);
    $('#toasts').replaceChildren();
    const { slug, q } = parse();
    if (app.real) {
      const aberta = /^s0[12]-/.test(slug);
      if (!app.me && !aberta) { location.hash = '#/s01-login'; return; }
      if (app.me && app.deveMudarPw && slug !== 's02-alterar-palavra') { location.hash = '#/s02-alterar-palavra'; return; }
      if (app.me && !app.deveMudarPw && slug === 's01-login') { location.hash = '#/s03-dashboard'; return; }
    }
    const fn = slug === cofreSlug ? abrirCofre : S[slug];
    const root = $('#app');
    if (!fn) { root.innerHTML = `<main id="conteudo" class="content">${stateBox('empty', { title: 'Ecrã não encontrado', text: 'O endereço não corresponde a nenhum ecrã do protótipo.', actions: link('#/index', 'Ir para o índice', 'btn-primary') })}</main>`; return; }
    if (slug === 'index') root.innerHTML = fn(q);
    else if (/^s0[1-2]-/.test(slug)) root.innerHTML = fn(q);
    else if (/^s(2[89]|3[0-2])-/.test(slug)) root.innerHTML = portal(slug, fn(q));
    else root.innerHTML = shell(slug, crumbsFor(slug, q), () => fn(q), slug === 's08-mapa-mensal');
    document.documentElement.dataset.density = app.density;
    document.title = (TITLES[slug] || 'Índice') + ' | Razão Dinâmica ERP (protótipo)';
    if (slug === 's08-mapa-mensal' && allowed(slug)) renderMap();
    if (slug === 's04-clientes' && allowed(slug)) clientsTable();
    if (slug === 's05-novo-cliente' && q.modelo === '1' && wizStep === 2) wizPreview();
    const t = $('#ptitle'); if (t && app.navigated) t.focus({ preventScroll: true });
    app.navigated = true;
    const pos = lerPreferencia(mapPositionKey, {});
    window.scrollTo(0, slug === 's08-mapa-mensal' && pos.key === chavePosicao() ? pos.page : 0);
  }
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
    if (app.pop && !e.target.closest('.popover')) closePop();
    const a = e.target.closest('[data-action]'); if (!a) return;
    const act = a.dataset.action; const f = app.map;
    switch (act) {
      case 'close-layer': closeLayer(); break;
      case 'pop-close': closePop(true); break;
      case 'toast': toast(a.dataset.msg); break;
      case 'fc-copy': navigator.clipboard?.writeText(a.dataset.v).then(() => toast('Copiado.'), () => toast('Não foi possível copiar.')); break;
      case 'fc-scroll': document.getElementById(a.dataset.t)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); break;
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
      case 'sair': pedir('auth/sair', {}).catch(() => {}).finally(() => { app.me = null; location.hash = '#/s01-login'; location.reload(); }); break;
      case 'acesso-novo': abrirAcesso(); break;
      case 'acesso-editar': abrirAcesso(a.dataset.id); break;
      case 'horas-apagar': if (confirm('Apagar este registo de horas?')) pedir('horas/apagar', { id: a.dataset.id }).then(() => { const i = R.hours.findIndex((h) => h.id === a.dataset.id); if (i >= 0) R.hours.splice(i, 1); render(); toast('Registo apagado.'); }).catch((x) => toast(x.message, { error: true })); break;
      case 'cmdk': openCmdk(); break;
      case 'month': { const d = new Date(f.y, f.m + +a.dataset.d, 1); f.y = d.getFullYear(); f.m = d.getMonth(); f.sel.clear(); $('.m-label').textContent = MONTHS[f.m] + ' ' + f.y; renderMap(); break; }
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
      case 'limpar-carteira': for (const k of filtrosClientes) app.clients[k] = ''; app.clients.page = 1; history.replaceState(null, '', destinoCarteira()); render(); break;
      case 'wiz-next': wizStep = Math.min(6, wizStep + 1); render(); break;
      case 'wiz-prev': wizStep = Math.max(1, wizStep - 1); render(); break;
      case 'wiz-done': wizStep = 1; toast('Cliente Estúdio Corvalinho, Lda criado em onboarding (simulação).'); location.hash = '#/s06-ficha-cliente?id=C039'; break;
      case 'task-view': location.hash = a.dataset.v === 'Lista' ? '#/s11-tarefas-lista' : '#/s12-tarefas-kanban'; break;
      case 'team-tab': teamTab = a.dataset.tab; render(); { const t = $(`[data-tab="${teamTab}"]`); if (t) t.focus(); } break;
      case 'new-task': abrirNovaTarefa(a.dataset.id); break;
      case 'mudar-tarefa': mudarTarefa(a); break;
      case 'approve-close': confirmModal('Simular aprovação de novembro', `Confirme a aprovação demonstrativa de ${C(a.dataset.id).name} para esta sessão.`, 'Confirmar simulação', () => { closeState[a.dataset.id] = 'Aprovado'; render(); toast('Aprovação simulada.'); }); break;
      case 'reopen': openLayer('modal', 'Simular reabertura', `<p>Indique o motivo para simular a reabertura de novembro de ${esc(C(a.dataset.id).name)}. Nenhuma notificação será enviada.</p><div class="field"><label for="ro-m">Motivo (obrigatório)</label><textarea class="input" id="ro-m"></textarea></div>`, `${btn('Cancelar', { action: 'close-layer' })}${btn('Confirmar simulação', { cls: 'btn-danger', action: 'reopen-ok', attrs: `data-id="${a.dataset.id}"` })}`); break;
      case 'reopen-ok': { const m = $('#ro-m'); if (!m.value.trim()) { m.setAttribute('aria-invalid', 'true'); m.focus(); toast('Indique o motivo da reabertura.', { error: true }); break; } closeState[a.dataset.id] = 'Reaberto'; closeLayer(); render(); toast('Reabertura simulada.'); break; }
      case 'rev-next': revStep = Math.min(4, revStep + 1); render(); break;
      case 'rev-prev': revStep = Math.max(1, revStep - 1); render(); break;
      case 'rev-approval': toast('Pedido de acesso temporário enviado ao sócio-gestor (simulação).'); location.hash = '#/s23-permissoes'; teamTab = 'Acessos temporários'; break;
      case 'pay': openLayer('modal', 'Registar recebimento', `<div class="field"><label for="py1">Valor recebido</label><input class="input" id="py1" value="${eur(R.fees.find((x) => x.id === a.dataset.id).value)}"></div><div class="field"><label for="py2">Data</label><input class="input" type="date" id="py2" value="2026-12-09"></div><div class="field"><label for="py3">Referência do recibo no software certificado</label><input class="input" id="py3" placeholder="ex.: RC 2026/..."></div>`, `${btn('Cancelar', { action: 'close-layer' })}${btn('Registar recebimento', { cls: 'btn-primary', action: 'pay-ok', attrs: `data-id="${a.dataset.id}"` })}`); break;
      case 'pay-ok': R.fees.find((x) => x.id === a.dataset.id).paid = true; closeLayer(); render(); toast('Recebimento registado.'); break;
      case 'remind': confirmModal('Enviar lembrete de pagamento', `Vai enviar um email ao contacto financeiro de ${C(R.fees.find((x) => x.id === a.dataset.id).client).name}.`, 'Enviar lembrete', () => toast('Lembrete enviado (simulação).')); break;
      case 'new-request': openNewRequest(); break;
      case 'pedido-da-celula': closePop(true); openNewRequest(a.dataset.id, a.dataset.ob); break;
      case 'send-request': if (!podeOrganizar()) break; closeLayer(); toast('Pedido enviado ao cliente (simulação).'); break;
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
    const d = document.querySelector('.dash'); if (!d) return;
    d.querySelectorAll('[data-fit]').forEach((box) => {
      const card = box.closest('.table-scroll') || box.closest('#acc-res') || box; const items = [...box.querySelectorAll(':scope > [data-fit-item]')];
      if (box.hidden) return;
      items.forEach((i) => { i.hidden = false; });
      if (!card) return;
      let n = items.length;
      while (n > 0 && card.scrollHeight > card.clientHeight + 1) { items[--n].hidden = true; }
    });
  }
  new MutationObserver(() => requestAnimationFrame(fitDash)).observe(document.getElementById('app'), { childList: true });
  window.__fitDash = fitDash;
  window.addEventListener('resize', () => requestAnimationFrame(fitDash));
  window.addEventListener('load', () => requestAnimationFrame(fitDash));
  document.addEventListener('click', (e) => { document.querySelectorAll('.cl-menu[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; }); });
  /* ---------- Painel: consulta rápida de acessos e cronómetro ---------- */
  const TM_KEY = 'rd-cronometro'; const TM_LOG = 'rd-cronometro-registos';
  const tmGet = () => { try { return JSON.parse(localStorage.getItem(TM_KEY)) || { run: false, start: 0, acc: 0, client: '', activity: 'Lançamentos' }; } catch { return { run: false, start: 0, acc: 0, client: '', activity: 'Lançamentos' }; } };
  const tmSet = (t) => localStorage.setItem(TM_KEY, JSON.stringify(t));
  const tmMs = (t) => t.acc + (t.run ? Date.now() - t.start : 0);
  const tmFmt = (ms) => { const s = Math.floor(ms / 1000); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((v) => String(v).padStart(2, '0')).join(':'); };
  const tmLog = () => { try { return JSON.parse(localStorage.getItem(TM_LOG)) || []; } catch { return []; } };
  function tmPaint() {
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
  document.addEventListener('change', (e) => { const k = e.target.dataset && e.target.dataset.tm; if (k) { const t = tmGet(); t[k] = e.target.value; tmSet(t); } });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tm-act]'); if (!b) return;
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
    return `<table class="mini-table acc-table"><thead><tr><th scope="col">Cliente</th><th scope="col">Plataforma</th><th scope="col">Tipo de acesso</th><th scope="col">Titular</th><th scope="col" class="num">Validade</th></tr></thead><tbody ${fit ? 'data-fit' : ''}>${list.map((a) => { const v = validarAcesso(a); return `<tr ${fit ? 'data-fit-item' : ''}><td><a href="#/s06-ficha-cliente?id=${a.client}">${esc(C(a.client).name.split(',')[0])}</a></td><td>${esc(a.platform)}</td><td class="ob">${esc(R.ACCESS_TYPES[a.type] || a.type)}</td><td>${esc(U(a.holder).name)}</td><td class="num">${a.valid ? fmtD(a.valid) + ' ' : ''}<span class="vd ${v}">${validadeCofre[v]}</span></td></tr>`; }).join('') || '<tr><td colspan="5">Sem acessos registados.</td></tr>'}</tbody></table>`;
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
    const none = box.querySelector('.fc-none'); if (none) { none.hidden = n > 0; none.firstElementChild.textContent = 'Nenhum documento corresponde à pesquisa.'; }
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
    document.querySelectorAll('[data-tk-list]').forEach((l) => { l.hidden = l.dataset.tkList !== b.dataset.tk; });
    fitDash();
  });
  window.addEventListener('hashchange', () => setTimeout(tmPaint, 0));

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.matches('[data-map="q"]')) { app.map.q = t.value; renderMap(); }
    if (t.matches('[data-cl="q"]')) { app.clients.q = t.value; app.clients.page = 1; clientsTable(); }
    if (t.matches('[data-action="wiz-preview"]')) wizPreview();
    if (t.closest('.otp') && t.value) { const n = t.nextElementSibling; if (n) n.focus(); }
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
        const saved = (await pedir('clientes', { cliente })).cliente;
        fluxo.clientes = carteiraVisivel().filter(c => c.id !== saved.id).concat(saved);
        if (app.real) { R.clients.splice(0, R.clients.length, ...fluxo.clientes); await recarregarPeriodos(); }
        location.hash = url('s06-ficha-cliente', { id: saved.id, guardado: '1' });
      } else {
        const file = campos.get('ficheiro');
        if (!file || !/\.csv$/i.test(file.name) || file.size > 45000) throw new Error('Seleccione um ficheiro CSV UTF-8 até 45 KB.');
        const { linhas } = await pedir('clientes/prever', { csv: new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()) });
        const validas = linhas.filter(l => !l.erro).length;
        feedback.innerHTML = '<p>' + validas + ' válida(s), ' + (linhas.length - validas) + ' com erro. Nenhum registo gravado.</p>' +
          table([{ h: 'Linha', f: l => l.linha }, { h: 'Cliente', f: l => esc(l.cliente?.name || '') },
            { h: 'Resultado', f: l => esc(l.erro || 'Válida') }], linhas, { label: 'Resultado da prévia' });
      }
    } catch (error) {
      feedback.textContent = error.message || 'Não foi possível concluir o pedido.';
    } finally { botao.disabled = false; }
  });
  document.addEventListener('submit', async (e) => {
    const form = e.target;
    if (!form.matches('[data-acao-obrigacao]')) return;
    e.preventDefault();
    const campos = new FormData(form);
    const { c, o } = form.dataset;
    const { y, m } = app.map;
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
      comentario: texto, motivo: campos.get('motivo'), evid: campos.get('evid')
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
      const em = $('#em'), pw = $('#pw'); const bad = [];
      const v1 = /.+@.+\..+/.test(em.value); em.setAttribute('aria-invalid', !v1); $('#em-err').hidden = v1; if (!v1) bad.push(em);
      const v2 = !!pw.value; pw.setAttribute('aria-invalid', !v2); $('#pw-err').hidden = v2; if (!v2) bad.push(pw);
      if (bad.length) { bad[0].focus(); return; }
      if (app.real) {
        const caixa = $('#login-err'); caixa.hidden = true;
        pedir('auth/entrar', { email: em.value.trim(), palavra: pw.value }).then(async ({ utilizador }) => {
          await arrancar(utilizador); location.hash = utilizador.deveMudarPw ? '#/s02-alterar-palavra' : '#/s03-dashboard'; render();
        }).catch((erro) => { caixa.textContent = erro.status ? erro.message : 'Servidor indisponível. Tente novamente.'; caixa.hidden = false; pw.value = ''; pw.focus(); });
        return;
      }
      location.hash = '#/s01-login?passo=mfa';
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
      pedir('auth/palavra', { atual: a, nova: n }).then(() => arrancar()).then(() => { location.hash = '#/s03-dashboard'; render(); }).catch((x) => erro(x.status ? x.message : 'Servidor indisponível.'));
      return;
    }
    if (f === 'mfa') { const code = $$('.otp input').map((i) => i.value).join(''); if (!/^\d{6}$/.test(code)) { $('#otp-err').hidden = false; $('.otp input').focus(); return; } location.hash = '#/s03-dashboard'; }
    if (f === 'recover') { $('#recover-ok').hidden = false; $('#recover-ok').focus && $('#recover-ok').setAttribute('tabindex', '-1'); $('#recover-ok').focus(); }
    if (f === 'msg') { const i = $('#msg-in'); if (!i.value.trim()) return; if (/senha|password|pwd/i.test(i.value)) { toast('A mensagem parece conter uma senha. Não envie credenciais por mensagem.', { error: true }); return; } $('#thread').insertAdjacentHTML('beforeend', `<div class="msg me">${esc(i.value)}<div class="m-meta">Contacto principal (fictício), agora</div></div>`); i.value = ''; }
  });
  document.addEventListener('keydown', (e) => {
    if ($('.main') && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmdk(); return; }
    if (e.key === 'Escape') { if (app.pop) { closePop(true); return; } if ($('#sidebar.open')) { closeNavigation(); return; } closeLayer(); return; }
    if (e.key === 'Backspace' && e.target.closest('.otp') && !e.target.value) { const p = e.target.previousElementSibling; if (p) p.focus(); }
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
      cb.tabIndex = -1; next.tabIndex = 0; next.focus();
    }
    const tab = e.target.closest && e.target.closest('[role="tab"]');
    if (tab && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { const all = $$('[role="tab"]', tab.parentElement); const i = all.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : -1); const n = all[(i + all.length) % all.length]; n.focus(); n.click(); }
  });

  /* ---------- Command palette ---------- */
  function openCmdk() {
    if (!$('.main')) return;
    closeLayer(true); app.lastFocus = document.activeElement;
    const modulos = NAV.flatMap(g => g.items.filter(it => allowed(it[0])).map(it =>
      ({ label: it[1], grp: 'Módulos', href: '#/' + it[0] })));
    const clientes = carteiraVisivel().map(c =>
      ({ label: c.name, grp: 'Clientes', chave: c.nif, nif: soDigitos(c.nif), href: url('s06-ficha-cliente', { id: c.id }) }));
    const tarefas = allowed('s11-tarefas-lista') ? tarefasVisiveis().filter(filtroCarteira).map(t =>
      ({ label: t.title, grp: 'Tarefas', chave: C(t.client).name, href: url('s13-detalhe-tarefa', { id: t.id }) })) : [];
    const documentos = allowed('s17-documentos') ? R.docs.filter(filtroCarteira).map(d =>
      ({ label: d.name, grp: 'Documentos', chave: C(d.client).name, href: url('s17-documentos', { c: d.client, doc: d.id }) })) : [];
    const obrigacoes = allowed('s08-mapa-mensal') ? R.OBLIGATIONS.map(o =>
      ({ label: o.name, grp: 'Obrigações', chave: o.short + ' ' + o.ref, href: url('s08-mapa-mensal', { ...referencia, obligation: o.id }) })) : [];
    const acoes = atalhosPermitidos().map(([href, , label]) => ({ href, label, grp: 'Ações' }));
    const items = [...clientes, ...obrigacoes, ...tarefas, ...documentos, ...modulos, ...acoes];
    $('#layer').innerHTML = `<div class="scrim" data-action="close-layer"></div><div class="cmdk" role="dialog" aria-modal="true" aria-label="Procurar"><input type="text" role="combobox" aria-expanded="true" aria-controls="cmdk-list" aria-autocomplete="list" placeholder="Procurar por nome, NIF ou referência" aria-label="Procurar ecrã ou cliente"><ul id="cmdk-list" role="listbox"></ul><div class="cmdk-foot">Setas para escolher, Enter para abrir, Esc para fechar</div></div>`;
    const inp = $('.cmdk input'); const ul = $('#cmdk-list'); let sel = 0; let cur = [];
    const draw = () => {
      const q = busca(inp.value);
      const nif = /^[0-9\s.\-]+$/.test(q) ? soDigitos(q) : '';
      cur = (q ? items.filter(i => busca(i.label + ' ' + (i.chave || '')).includes(q) || (nif && i.nif?.includes(nif))) : [...acoes, ...modulos]).slice(0, 16);
      sel = Math.min(sel, Math.max(0, cur.length - 1));
      ul.innerHTML = cur.length ? cur.map((i, k) => `<li role="option" id="ck-${k}" aria-selected="${k === sel}" data-href="${esc(i.href)}">${esc(i.label)}<span class="grp">${esc(i.grp)}</span></li>`).join('') : '<li role="option" aria-disabled="true">Sem resultados</li>';
      if (cur.length) { inp.setAttribute('aria-activedescendant', 'ck-' + sel); ul.children[sel].scrollIntoView({ block: 'nearest' }); }
      else inp.removeAttribute('aria-activedescendant');
    };
    trap($('.cmdk')); draw(); inp.focus();
    inp.addEventListener('input', () => { sel = 0; draw(); });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(cur.length - 1, sel + 1); draw(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
      if (e.key === 'Enter' && cur[sel]) { location.hash = cur[sel].href; closeLayer(true); }
    });
    ul.addEventListener('click', (e) => { const li = e.target.closest('[data-href]'); if (li) { location.hash = li.dataset.href; closeLayer(true); } });
  }

  // Modo real (Worker + D1): o servidor responde a /api/auth/eu. No servidor local antigo dá 404 e mantém-se o protótipo.
  // Obrigações reais: o servidor gera o mês quando é pedido; getMonth é síncrono, por isso lê a cache e carrega o que falta.
  const periodos = new Map(), aCarregar = new Set(), falhados = new Set();
  const chavePer = (y, m) => y + '-' + m;
  const dia = (iso) => { const [a, b, c] = iso.split('-').map(Number); return new Date(a, b - 1, c); };
  async function carregarPeriodo(y, m) {
    const k = chavePer(y, m); aCarregar.add(k);
    try {
      const d = await pedir('periodo?y=' + y + '&m=' + m);
      periodos.set(k, d); falhados.delete(k);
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
        cells[ob.id] = !x ? { st: 'na', shown: 'na', phases: [] } : R.derive({ st: x.st, prev: x.prev, due: dia(x.due), internal: dia(x.internal), owner: x.owner, ver: x.ver, evid: x.evid, note: x.note, phases: R.phasesFor(x.st, ob, x.prev) });
      }
      return { client, cells };
    });
  }
  // Horas: carrega desde o início do mês anterior (cobre a semana corrente e a rentabilidade do mês).
  const paraHora = (h) => ({ id: h.id, date: dia(h.date), user: h.user, client: h.client, activity: h.activity, h: h.h, seconds: h.seconds, billable: h.billable, note: h.note });
  async function carregarHoras() {
    const hj = R.TODAY, de = new Date(hj.getFullYear(), hj.getMonth() - 1, 1), ate = new Date(hj.getTime() + 86400000);
    const { horas } = await pedir('horas?de=' + diaIso(de) + '&ate=' + diaIso(ate));
    R.hours.splice(0, R.hours.length, ...horas.map(paraHora));
  }
  const horasDe = (uid, a, b) => R.hours.filter((h) => h.user === uid && h.date >= a && h.date <= b).reduce((t, h) => t + h.seconds, 0);
  const fmtHM = (seg) => Math.floor(seg / 3600) + ' h ' + String(Math.round((seg % 3600) / 60)).padStart(2, '0') + ' min';
  const ATIVIDADES = ['Lançamentos', 'Reconciliação', 'Salários', 'IVA', 'Atendimento', 'Fecho', 'Formação', 'Outra'];
  // Aceita "1:30", "1h30", "1,5" (horas) ou "90m".
  function lerDuracao(t) {
    const x = String(t).trim().toLowerCase().replace(',', '.');
    let m;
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
      panel('Nova entrada', formulario) + `<div class="mt-4">${grelha}</div>` +
      `<div class="mt-4">${panel(podeVerEquipa ? 'Registos recentes (âmbito do seu perfil)' : 'Os meus registos recentes', table([{ h: 'Data', f: (h) => fmtD(h.date) }, { h: 'Pessoa', f: (h) => avatar(h.user, true) }, { h: 'Cliente', f: (h) => h.client ? clientLink(C(h.client)) : 'Interno' }, { h: 'Atividade', f: (h) => esc(h.activity) }, { h: 'Horas', f: (h) => String(h.h).replace('.', ','), cls: 'num' }, { h: 'Faturável', f: (h) => (h.billable ? 'Sim' : 'Não') },
        { h: '', f: (h) => (h.user === me || app.role === 'AD') ? `<button type="button" class="btn btn-ghost btn-sm" data-action="horas-apagar" data-id="${esc(h.id)}">Apagar</button>` : '' }], visiveis, { label: 'Registos de horas' }), '', true)}</div>`);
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
    for (const [t, x] of [['Utilizador', v.u], ['Senha', v.p], ['Código', v.c]]) {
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
  async function carregarRegistoCofre() {
    const alvo = document.querySelector('[data-cofre-registo]'); if (!alvo) return;
    try {
      const { eventos } = await pedir('cofre/registo');
      const nomes = { 'acesso.revelado': 'Revelou credenciais', 'acesso.pedido': 'Pediu acesso', 'acesso.segredo_guardado': 'Guardou credenciais', 'acesso.revelacao_bloqueada': 'Revelação bloqueada (limite/hora)', 'acessos.segredos_importados': 'Importação de credenciais' };
      alvo.innerHTML = panel('Registo do cofre (últimos 200 eventos, só o sócio-gerente vê)', table([
        { h: 'Data e hora', f: (e) => new Date(e.em).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }) },
        { h: 'Utilizador', f: (e) => esc(e.utilizador || '') }, { h: 'Ação', f: (e) => esc(nomes[e.acao] || e.acao) },
        { h: 'Cliente', f: (e) => esc(e.cliente) }, { h: 'Plataforma', f: (e) => esc(e.plataforma) }, { h: 'Justificação', f: (e) => esc(e.justificacao) },
      ], eventos, { label: 'Registo do cofre', empty: 'Sem eventos.' }));
    } catch { alvo.innerHTML = '<p class="muted">Registo do cofre indisponível.</p>'; }
  }
  window.addEventListener('hashchange', () => setTimeout(carregarRegistoCofre, 0));
  const paraAcesso = (a) => ({ ...a, valid: a.valid ? dia(a.valid) : null });
  const podeGerirAcessos = () => app.real && ['SG', 'AF'].includes(app.perfil);
  const ESTADOS_ACESSO = ['ativo', 'a migrar para delegação', 'revogado'];
  function abrirAcesso(id) {
    const a = R.accesses.find((x) => x.id === id);
    const clientes = carteiraVisivel();
    if (!podeGerirAcessos() || (id && !a)) return;
    const opt = (v, t, sel) => `<option value="${esc(v)}"${sel ? ' selected' : ''}>${esc(t)}</option>`;
    openLayer('drawer', a ? 'Editar acesso' : 'Registar acesso', `<form id="acesso-form" data-acesso-form="${esc(a ? a.id : 'X-' + crypto.randomUUID())}" data-versao="${a ? a.versao : ''}">
      <div class="field"><label for="ac-cli">Cliente</label><select class="select" id="ac-cli" name="client" ${a ? 'disabled' : ''} required>${clientes.map((c) => opt(c.id, c.name, a && a.client === c.id)).join('')}</select></div>
      <div class="field"><label for="ac-pl">Plataforma</label><input class="input" id="ac-pl" name="platform" maxlength="80" value="${esc(a ? a.platform : '')}" required></div>
      <div class="field"><label for="ac-tp">Tipo de acesso</label><select class="select" id="ac-tp" name="type">${Object.entries(R.ACCESS_TYPES).map(([k, v]) => opt(k, v, a && a.type === k)).join('')}</select></div>
      <div class="field"><label for="ac-ti">Titular no gabinete</label><select class="select" id="ac-ti" name="holder">${R.users.map((u) => opt(u.id, u.name, a ? a.holder === u.id : u.id === ME())).join('')}</select></div>
      <div class="field"><label for="ac-va">Válido até (opcional)</label><input class="input" id="ac-va" name="valid" type="date" value="${a && a.valid ? diaIso(a.valid) : ''}"></div>
      <div class="field"><label for="ac-es">Estado</label><select class="select" id="ac-es" name="state">${ESTADOS_ACESSO.map((e) => opt(e, e, a && a.state === e)).join('')}</select></div>
      <div class="field"><label for="ac-rf">Referência no gestor externo (opcional)</label><input class="input" id="ac-rf" name="ref" maxlength="120" value="${esc(a ? a.ref : '')}" aria-describedby="ac-aj"><span class="sub" id="ac-aj">Indique onde está o segredo. Nunca escreva aqui a senha.</span></div>
      <fieldset class="field" style="border:1px solid var(--line,#ddd);padding:10px"><legend>Credenciais (cifradas)</legend>
        <div class="field"><label for="ac-ut">Utilizador</label><input class="input" id="ac-ut" name="utilizador" maxlength="200" autocomplete="off"></div>
        <div class="field"><label for="ac-se">Senha</label><input class="input" id="ac-se" name="senha" type="password" maxlength="200" autocomplete="new-password"></div>
        <div class="field"><label for="ac-co">Código (se aplicável)</label><input class="input" id="ac-co" name="codigo" maxlength="200" autocomplete="off"></div>
        <span class="sub">${a && a.segredo ? 'Já existem credenciais guardadas. ' : ''}Se preencher, substitui tudo o que estava guardado. Em branco mantém.</span></fieldset>
      <p role="alert" data-acesso-erro></p></form>`, `${btn('Cancelar', { action: 'close-layer' })}<button type="submit" class="btn btn-primary" form="acesso-form">Guardar</button>`);
  }
  document.addEventListener('submit', async (e) => {
    const form = e.target;
    if (form.matches('[data-acesso-form]')) {
      e.preventDefault();
      const botao = $('[form="acesso-form"]'); if (!botao || botao.disabled) return;
      const d = Object.fromEntries(new FormData(form)); const caixa = $('[data-acesso-erro]', form);
      const anterior = R.accesses.find((x) => x.id === form.dataset.acessoForm);
      botao.disabled = true;
      try {
        const { acesso } = await pedir('acessos', { id: form.dataset.acessoForm, client: anterior ? anterior.client : d.client, platform: d.platform, type: d.type, holder: d.holder, valid: d.valid || null, state: d.state, ref: d.ref, versao: form.dataset.versao ? Number(form.dataset.versao) : undefined });
        if (d.utilizador || d.senha || d.codigo) { await pedir('cofre/guardar', { id: acesso.id, utilizador: d.utilizador, senha: d.senha, codigo: d.codigo }); acesso.segredo = true; }
        const i = R.accesses.findIndex((x) => x.id === acesso.id); const novo = paraAcesso(acesso);
        if (i >= 0) R.accesses[i] = novo; else R.accesses.push(novo);
        closeLayer(); render(); toast('Acesso guardado.');
      } catch (x) { caixa.textContent = x.status ? x.message : 'Servidor indisponível.'; botao.disabled = false; }
    }
    if (form.matches('[data-cofre-revelar]')) {
      e.preventDefault();
      const caixa = $('[data-acesso-erro]', form), saida = $('[data-revelado]', form), botao = $('button[type="submit"]', form);
      botao.disabled = true; caixa.textContent = '';
      try {
        const v = await pedir('cofre/revelar', { id: form.dataset.cofreRevelar, justificacao: form.elements.justificacao.value });
        mostrarSegredo(saida, v, () => { botao.disabled = false; form.elements.justificacao.value = ''; });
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
  async function arrancar(utilizador) {
    const eu = utilizador || (await pedir('auth/eu')).utilizador;
    app.real = true; app.me = eu.id; app.perfil = eu.perfil; app.role = ['AD', 'SG'].includes(eu.perfil) ? 'AD' : 'AF'; app.deveMudarPw = !!eu.deveMudarPw;
    if (app.deveMudarPw) return; // Só depois de trocar a palavra-passe temporária o servidor entrega dados.
    const d = await pedir('arranque');
    // Dados fictícios saem; só entram os reais. Obrigações, tarefas e cofre chegam nas fases 3 a 5.
    for (const k of ['users', 'clients', 'tasks', 'fees', 'docs', 'requests', 'hours', 'leads', 'accesses', 'audit']) R[k].splice(0, R[k].length);
    R.users.push(...d.utilizadores); R.clients.push(...d.clientes);
    R.getMonth = linhasReais;
    const hoje = new Date(); R.TODAY = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
    const ref = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
    referencia.y = ref.getFullYear(); referencia.m = ref.getMonth(); app.map.y = referencia.y; app.map.m = referencia.m;
    R.accesses.splice(0, R.accesses.length, ...(d.acessos || []).map(paraAcesso));
    fluxo.clientes = d.clientes; fluxo.eventos = []; fluxo.tarefas = d.tarefas || []; fluxo.pronto = true;
    periodos.clear(); falhados.clear();
    await Promise.all([...refPeriodos().map(([y, m]) => carregarPeriodo(y, m)), carregarHoras()]);
    fict = '';
  }
  function avisoReal() {
    const banner = document.querySelector('.proto-banner');
    if (banner) banner.innerHTML = '<span class="dot" aria-hidden="true"></span><strong>Fase 5 do MVP: clientes, obrigações, tarefas, horas e cofre reais.</strong> <span class="long">Honorários, documentos e pedidos de documentos ainda não estão ligados e aparecem vazios.</span>';
  }
  (async () => {
    let r; try { r = await fetch('/api/auth/eu'); } catch { r = null; }
    if (r && (r.status === 200 || r.status === 401)) {
      app.real = true; avisoReal();
      if (r.status === 200) { try { await arrancar((await r.json()).utilizador); } catch { toast('Não foi possível carregar os dados.', { error: true }); } }
      render(); setTimeout(carregarRegistoCofre, 0); return;
    }
    carregarFluxo().then(render, () => { render(); toast('Servidor local indisponível. Alterações suspensas.', { error: true }); });
  })();
})();
