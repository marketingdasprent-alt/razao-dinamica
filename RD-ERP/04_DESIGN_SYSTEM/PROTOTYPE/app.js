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
  const C = (id) => R.clients.find((c) => c.id === id);
  const ST = (id) => R.STATES.find((s) => s.id === id);
  const OB = (id) => R.OBLIGATIONS.find((o) => o.id === id);
  const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  const app = {
    role: 'SG', density: 'normal',
    map: { y: 2026, m: 10, q: '', owner: '', regime: '', st: null, risk: false, hidden: new Set(['m30']), sel: new Set(), undo: null },
    clients: { q: '', status: '', owner: '', page: 1, sort: 'name' },
    lastFocus: null
  };

  /* ---------- Componentes base ---------- */
  const cellBadge = (c) => c.shown === 'at' ? `${badge('at')} <span class="muted" style="font-size:12px">trabalho: ${ST(c.st).label}</span>` : badge(c.st) + (c.lateInt ? ' ' + tone('Fora do prazo interno', 'warning', 'i-clock') : '');
  const badge = (st, opts) => { const s = ST(st); return `<span class="badge st-${s.id}">${ic(s.icon)}${esc((opts && opts.short) ? s.code : s.label)}</span>`; };
  const tone = (text, t, icon) => `<span class="badge b-${t}">${icon ? ic(icon) : ''}${esc(text)}</span>`;
  const avatar = (uid, sm) => { const u = U(uid); return `<span class="who"><span class="avatar ${sm ? 'sm' : ''}" aria-hidden="true">${esc(u.initials)}</span>${esc(u.name)}</span>`; };
  const fict = '<span class="tag-fict" title="Dado fictício">fictício</span>';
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
    denied: { icon: 'i-lock', t: 'Sem permissão para este ecrã', p: 'O seu papel não inclui acesso a este módulo. Pode pedir um acesso temporário ao sócio-gestor, com motivo e prazo.', cls: 's-warn' },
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
  const ALL = ['SG', 'CC', 'TC', 'AF', 'AD', 'AU'];
  const NAV = [
    { g: 'Operação fiscal', items: [['s03-dashboard', 'Painel', 'i-grid', ALL], ['s08-mapa-mensal', 'Mapa mensal', 'i-map', ALL], ['s10-calendario-fiscal', 'Calendário fiscal', 'i-cal', ALL], ['s11-tarefas-lista', 'Tarefas', 'i-tasks', ALL, ['s12-tarefas-kanban', 's13-detalhe-tarefa']], ['s14-fecho-mensal', 'Fecho mensal', 'i-check-sq', ALL]] },
    { g: 'Clientes e documentos', items: [['s04-clientes', 'Clientes', 'i-building', ALL, ['s05-novo-cliente', 's06-ficha-cliente']], ['s07-cofre-acessos', 'Cofre de acessos', 'i-key', ['SG', 'CC', 'TC', 'AD', 'AU']], ['s17-documentos', 'Gestão documental', 'i-file', ALL], ['s18-pedidos-documentos', 'Pedidos de documentos', 'i-inbox', ALL], ['s21-leads', 'Leads', 'i-funnel', ['SG', 'CC', 'AF', 'AD', 'AU']]] },
    { g: 'Financeiro', items: [['s15-contratos', 'Contratos e avenças', 'i-contract', ['SG', 'CC', 'AF', 'AD', 'AU']], ['s16-honorarios', 'Honorários e cobranças', 'i-euro', ['SG', 'CC', 'AF', 'AD', 'AU']], ['s19-registo-horas', 'Registo de horas', 'i-clock', ALL], ['s20-rentabilidade', 'Rentabilidade', 'i-chart', ['SG', 'CC', 'AF', 'AD', 'AU']]] },
    { g: 'Equipa e administração', items: [['s22-equipa', 'Equipa', 'i-users', ALL], ['s23-permissoes', 'Permissões', 'i-shield', ['SG', 'AD', 'AU']], ['s24-relatorios', 'Relatórios', 'i-report', ALL], ['s25-auditoria', 'Auditoria', 'i-audit', ['SG', 'CC', 'AD', 'AU']], ['s26-integracoes', 'Integrações', 'i-plug', ['SG', 'AD', 'AU']], ['s27-configuracoes', 'Configurações', 'i-gear', ALL]] }
  ];
  const EXTRA_PERM = { 's05-novo-cliente': ['SG', 'CC', 'AD'], 's09-detalhe-obrigacao': ALL };
  const navParent = (slug) => { for (const g of NAV) for (const it of g.items) if (it[0] === slug || (it[4] || []).includes(slug)) return it[0]; return slug === 's09-detalhe-obrigacao' ? 's08-mapa-mensal' : null; };
  function allowed(slug) {
    if (EXTRA_PERM[slug]) return EXTRA_PERM[slug].includes(app.role);
    for (const g of NAV) for (const it of g.items) if (it[0] === slug || (it[4] || []).includes(slug)) return it[3].includes(app.role);
    return true;
  }
  const ME = () => ({ SG: 'u1', CC: 'u2', TC: 'u4', AF: 'u7', AD: 'u8', AU: 'u1' }[app.role]);
  const navCount = { 's08-mapa-mensal': () => { const n = countMonth(R.getMonth(2026, 10)).at; return n ? `<span class="count alert" aria-label="${n} em atraso">${n}</span>` : ''; }, 's18-pedidos-documentos': () => `<span class="count">${R.requests.filter((r) => r.status !== 'Respondido').length}</span>` };

  function shell(slug, crumbs, inner, wide) {
    const nav = NAV.map((g) => {
      const items = g.items.filter((it) => it[3].includes(app.role));
      if (!items.length) return '';
      return `<div class="nav-group"><div class="nav-group-label" id="ng-${g.g.replace(/\s/g, '')}">${g.g}</div><ul role="list" aria-labelledby="ng-${g.g.replace(/\s/g, '')}" style="list-style:none;margin:0;padding:0">${items.map((it) => `<li><a class="nav-link" href="#/${it[0]}" ${navParent(slug) === it[0] ? 'aria-current="page"' : ''}>${ic(it[2])}${it[1]}${navCount[it[0]] ? navCount[it[0]]() : ''}</a></li>`).join('')}</ul></div>`;
    }).join('');
    const roleOpts = R.ROLES.map((r) => `<option value="${r.id}" ${r.id === app.role ? 'selected' : ''}>${r.label}</option>`).join('');
    const me = ME();
    return `<div class="shell">
      <aside class="sidebar" id="sidebar" aria-label="Navegação principal">
        <div class="brand"><a href="#/s03-dashboard"><img src="assets/logo-razao-dinamica-branca.png" alt="Razão Dinâmica, ir para o painel"></a><button type="button" class="btn btn-ghost btn-icon close-nav" data-action="nav-close" aria-label="Fechar menu">${ic('i-x')}</button></div>
        <button type="button" class="nav-search" data-action="cmdk">${ic('i-search', 'i-sm')}Procurar ou ir para<kbd>Ctrl K</kbd></button>
        <nav>${nav}</nav>
        <div class="sidebar-foot">Protótipo RD-01, dados de 09/12/2026 (sintéticos)</div>
      </aside>
      <div class="main">
        <header class="topbar">
          <button type="button" class="btn btn-ghost btn-icon menu-btn" data-action="nav-open" aria-label="Abrir menu" aria-controls="sidebar">${ic('i-menu')}</button>
          <nav class="crumbs" aria-label="Localização">${crumbs.map((c, i) => i === crumbs.length - 1 ? `<span class="cur" aria-current="page">${esc(c[0])}</span>` : `<a href="${c[1]}">${esc(c[0])}</a><span aria-hidden="true">/</span>`).join('')}</nav>
          <span class="spacer"></span>
          <label class="role-switch"><span class="lbl">Ver como</span><select class="select" data-action="role" aria-label="Simular papel">${roleOpts}</select></label>
          <button type="button" class="btn btn-ghost btn-icon hide-sm" data-action="cmdk" aria-label="Procurar (Ctrl K)">${ic('i-search')}</button>
          <span class="avatar" title="${esc(U(me).name)} (fictício)" aria-label="Sessão de ${esc(U(me).name)}, utilizador fictício">${esc(U(me).initials)}</span>
        </header>
        <main id="conteudo" class="content ${wide ? 'wide' : ''}">${allowed(slug) ? inner() : page('Sem permissão', '', '', `<div class="panel">${stateBox('denied', { text: `O papel ${R.ROLES.find((r) => r.id === app.role).label} não tem acesso a este ecrã (ver ACCESS_CONTROL_MATRIX.md). Pode pedir um acesso temporário ao sócio-gestor, com motivo e prazo.` })}</div>`)}</main>
      </div>
    </div>`;
  }

  /* ---------- Ecrãs de autenticação ---------- */
  function authLayout(inner) {
    const cells = Array.from({ length: 48 }, (_, i) => `<i class="${[3, 9, 10, 17, 22, 25, 30, 33, 41].includes(i) ? 'f' : [14, 36].includes(i) ? 'g' : ''}"></i>`).join('');
    return `<div class="auth"><div class="auth-side"><img src="assets/logo-razao-dinamica-branca.png" alt="Razão Dinâmica"><p class="big">Cada cliente, cada obrigação, cada mês num só mapa.</p><div class="grid-art" aria-hidden="true">${cells}</div><p class="ledger">Área reservada à equipa do gabinete. Acesso com autenticação de dois fatores. Os clientes entram pelo portal próprio.</p></div><main id="conteudo" class="auth-main"><div class="auth-card">${inner}</div></main></div>`;
  }
  const S = {};
  // S01 tem dois passos: credenciais e MFA (?passo=mfa)
  S['s01-login'] = (q) => q.passo === 'mfa' ? S.mfa() : authLayout(`<h1 tabindex="-1" id="ptitle">Iniciar sessão</h1><p class="sub">Use o email profissional do gabinete.</p>
    <form data-form="login" novalidate>
      <div class="field"><label for="em">Email</label><input class="input input-lg" id="em" type="email" autocomplete="username" placeholder="nome@exemplo.invalid" aria-describedby="em-err"><span class="err" id="em-err" hidden>${ic('i-alert', 'i-sm')}Indique um email válido.</span></div>
      <div class="field"><label for="pw">Palavra-passe</label><input class="input input-lg" id="pw" type="password" autocomplete="current-password" aria-describedby="pw-err"><span class="err" id="pw-err" hidden>${ic('i-alert', 'i-sm')}Indique a palavra-passe.</span></div>
      <div class="row"><label class="check"><input type="checkbox"> Manter sessão neste dispositivo</label><a href="#/s02-recuperacao-acesso">Esqueci-me da palavra-passe</a></div>
      <button class="btn btn-primary btn-block" type="submit">Continuar</button>
    </form>
    <p class="muted mt-4" style="font-size:13px">É cliente do gabinete? <a href="#/s28-portal-dashboard">Entrar no portal do cliente</a></p>`);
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
  S['s03-dashboard'] = () => {
    const rows = R.getMonth(2026, 10); const n = countMonth(rows);
    const risks = [];
    rows.forEach((r) => Object.entries(r.cells).forEach(([ob, c]) => { if (c.shown === 'at' || c.shown === 'bl') risks.push({ r, ob, c }); }));
    const debt = R.fees.filter((f) => f.debt).reduce((a, f) => a + f.debt, 0);
    const missing = R.requests.filter((q) => q.status !== 'Respondido').length;
    const kpis = `<div class="kpis">
      <a class="kpi alert" href="#/s08-mapa-mensal?st=at"><div class="k-label">Obrigações em atraso</div><div class="k-value">${n.at}</div><div class="k-note">${ic('st-at', 'i-sm')}mais ${n.bl} bloqueadas</div></a>
      <a class="kpi" href="#/s08-mapa-mensal?st=ps"><div class="k-label">Prontas para submissão</div><div class="k-value">${n.ps}</div><div class="k-note">aguardam submissão pelo CC</div></a>
      <a class="kpi" href="#/s18-pedidos-documentos?f=abertos"><div class="k-label">Documentos em falta (pedidos abertos)</div><div class="k-value">${missing}</div><div class="k-note">${ic('st-ad', 'i-sm')}${n.ad} células a aguardar documentação</div></a>
      <a class="kpi" href="#/s16-honorarios?f=vencidos"><div class="k-label">Honorários vencidos</div><div class="k-value">${eur(debt)}</div><div class="k-note">${R.fees.filter((f) => f.debt).length} clientes, valores fictícios</div></a></div>`;
    const riskTable = table([
      { h: 'Cliente', f: (x) => clientLink(x.r.client) },
      { h: 'Obrigação', f: (x) => esc(OB(x.ob).short) },
      { h: 'Estado', f: (x) => cellBadge(x.c) },
      { h: 'Prazo legal', f: (x) => fmtD(x.c.due), cls: 'num' },
      { h: 'Responsável', f: (x) => avatar(x.c.owner, true) },
      { h: '<span class="sr-only">Ações</span>', f: (x) => `<a href="#/s09-detalhe-obrigacao?c=${x.r.client.id}&o=${x.ob}">Abrir</a>` }
    ], risks.slice(0, 8), { label: 'Riscos de incumprimento' });
    const load = loadData().map((u) => hbar(U(u.id).name, u.h, u.cap)).join('');
    const upcoming = [['10/12', 'DMR e SS declaração de remunerações', 'Novembro'], ['15/12', 'Fecho mensal (prazo interno)', 'Novembro'], ['20/12', 'Retenções, SS contribuições, DMIS, recapitulativa', 'Novembro'], ['25/12', 'Pagamento IVA', 'Outubro (regime mensal)']];
    const quick = `<nav class="quick" aria-label="Rotinas frequentes"><span class="q-label">Rotinas frequentes</span>
      <a class="btn" href="#/s08-mapa-mensal?risk=1">${ic('i-map', 'i-sm')}Mapa: só atrasos e bloqueios</a>
      <a class="btn" href="#/s08-mapa-mensal?st=ad">${ic('st-ad', 'i-sm')}Mapa: a aguardar documentação</a>
      <a class="btn" href="#/s04-clientes">${ic('i-building', 'i-sm')}Encontrar cliente</a>
      <a class="btn" href="#/s12-tarefas-kanban">${ic('i-tasks', 'i-sm')}As minhas tarefas</a>
      <a class="btn" href="#/s18-pedidos-documentos?new=C002">${ic('i-plus', 'i-sm')}Novo pedido de documentos</a></nav>`;
    return page('Painel', 'Estado do mês de referência novembro de 2026, visto a 09/12/2026', link('#/s08-mapa-mensal', 'Abrir mapa mensal', 'btn-primary', 'i-map'),
      `${kpis}${quick}<div class="grid g-main-side mt-4"><div>${panel('Riscos de incumprimento', riskTable, `<a href="#/s08-mapa-mensal?risk=1">Ver todos no mapa (${risks.length})</a>`, true)}</div>
      <div class="grid">${panel('Próximos prazos legais', `<ul class="checklist">${upcoming.map((u) => `<li><strong class="nowrap">${u[0]}</strong><span>${esc(u[1])}<br><span class="muted" style="font-size:12px">Referência: ${u[2]}</span></span></li>`).join('')}</ul><p class="muted mt-2" style="font-size:12px">Datas de FISCAL_OBLIGATIONS_RESEARCH.md, sem ajuste de fins de semana neste protótipo.</p>`)}
      ${panel('Carga da equipa esta semana', load + '<p class="muted mt-2" style="font-size:12px">Barra: horas planeadas. Traço: capacidade semanal.</p>', '<a href="#/s22-equipa">Detalhe</a>')}</div></div>`);
  };
  function loadData() { return R.users.filter((u) => ['TC', 'CC'].includes(u.role)).map((u, i) => ({ id: u.id, h: [41, 29, 36, 44, 31][i], cap: u.cap })); }
  function hbar(label, v, cap) {
    const max = 50; const over = v > cap;
    return `<div class="hbar"><span>${esc(label)}</span><span class="track" role="img" aria-label="${v} de ${cap} horas${over ? ', acima da capacidade' : ''}"><span class="fill ${over ? 'over' : ''}" style="width:${(v / max) * 100}%;display:block"></span><span class="cap" style="left:${(cap / max) * 100}%"></span></span><span class="num">${v} h ${over ? ic('i-alert', 'i-sm') : ''}</span></div>`;
  }

  /* ---------- Clientes (S05) ---------- */
  S['s04-clientes'] = () => page('Clientes', `${R.clients.length} clientes fictícios. Substitui o ficheiro controloClientes.xlsx.`,
    `${btn('Importar Excel', { icon: 'i-upload', action: 'import' })}${btn('Exportar', { icon: 'i-download', action: 'toast', attrs: 'data-msg="Exportação simulada: clientes.xlsx (dados sintéticos). Exportação registada na auditoria."' })}${link('#/s05-novo-cliente', 'Novo cliente', 'btn-primary', 'i-plus')}`,
    `<div class="toolbar"><span class="search-input">${ic('i-search', 'i-sm')}<input class="input" type="search" placeholder="Nome ou NIF" aria-label="Pesquisar clientes" data-cl="q" value="${esc(app.clients.q)}"></span>
      <select class="select" data-cl="status" aria-label="Estado do cliente"><option value="">Todos os estados</option>${['Ativo', 'Em onboarding', 'Suspenso'].map((s) => `<option ${app.clients.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <select class="select" data-cl="owner" aria-label="Contabilista responsável"><option value="">Todos os responsáveis</option>${R.users.filter((u) => u.role === 'CC').map((u) => `<option value="${u.id}" ${app.clients.owner === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>
      <span class="spacer"></span><span class="muted" id="cl-count" aria-live="polite"></span></div><div id="cl-table"></div>`);
  function clientsTable() {
    const f = app.clients; const q = f.q.toLowerCase().replace(/\s/g, '');
    const list = R.clients.filter((c) => (!q || c.name.toLowerCase().replace(/\s/g, '').includes(q) || c.nif.replace(/\s/g, '').includes(q)) && (!f.status || c.status === f.status) && (!f.owner || c.cc === f.owner));
    const per = 15; const p = Math.min(f.page, Math.max(1, Math.ceil(list.length / per)));
    const rows = list.slice((p - 1) * per, p * per);
    $('#cl-count').textContent = `${list.length} resultados`;
    $('#cl-table').innerHTML = table([
      { h: 'Cliente', f: (c) => `${clientLink(c)}<div class="sub">${c.id} | ${c.type}</div>` },
      { h: 'NIF', f: (c) => `${esc(c.nif)}${fict}` },
      { h: 'CAE', f: (c) => `${c.cae} <span class="sub">${esc(c.caeLabel)}</span>` },
      { h: 'Regime IVA', f: (c) => ({ mensal: 'Normal mensal', trimestral: 'Normal trimestral', isento53: 'Isento art. 53.º' }[c.regime]) },
      { h: 'Trab.', f: (c) => c.workers, cls: 'num' },
      { h: 'Responsável CC', f: (c) => avatar(c.cc, true) },
      { h: 'Técnico', f: (c) => avatar(c.tc, true) },
      { h: 'Estado', f: (c) => tone(c.status, c.status === 'Ativo' ? 'success' : c.status === 'Suspenso' ? 'neutral' : 'info', c.status === 'Ativo' ? 'i-check' : c.status === 'Suspenso' ? 'st-na' : 'i-clock') },
      { h: 'Etiquetas', f: (c) => c.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join(' ') },
      { h: 'Avença', f: (c) => eur(c.fee), cls: 'num' }
    ], rows, { sticky: true, label: 'Lista de clientes', pager: pager(list.length, p, per) });
  }

  /* ---------- Novo cliente / onboarding (S06) ---------- */
  let wizStep = 1;
  S['s05-novo-cliente'] = () => {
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
  let fichaTab = 'Resumo';
  S['s06-ficha-cliente'] = (q) => {
    const c = C(q.id || 'C002') || R.clients[1];
    const tabs = ['Resumo', 'Dados gerais', 'Fiscal', 'Contactos', 'Contratos', 'Obrigações', 'Tarefas', 'Documentos', 'Acessos', 'Honorários', 'Horas', 'Comunicações', 'Histórico'];
    const rows = R.getMonth(2026, 10).find((r) => r.client.id === c.id);
    const obsRows = R.OBLIGATIONS.filter((o) => rows.cells[o.id].st !== 'na');
    const content = {
      'Resumo': `<div class="grid g-2">${panel('Mês de referência: novembro 2026', `<ul class="checklist">${obsRows.map((o) => `<li><span style="width:130px">${esc(o.short)}</span>${badge(rows.cells[o.id].st)}<span class="spacer"></span><a href="#/s09-detalhe-obrigacao?c=${c.id}&o=${o.id}">Detalhe</a></li>`).join('')}</ul>`)}
        <div class="grid">${panel('Alertas', `${c.debt ? `<div class="alert a-danger">${ic('i-euro')}<p>Honorários vencidos: ${eur(c.debt)} (fictício).</p></div>` : `<div class="alert a-success">${ic('i-check')}<p>Sem honorários vencidos.</p></div>`}`)}${panel('Equipa', `<dl class="dl"><dt>CC responsável</dt><dd>${avatar(c.cc, true)}</dd><dt>Técnico</dt><dd>${avatar(c.tc, true)}</dd></dl>`)}</div></div>`,
      'Dados gerais': `<dl class="dl"><dt>Denominação</dt><dd>${esc(c.name)} ${fict}</dd><dt>NIF</dt><dd>${c.nif} ${fict}</dd><dt>Tipo</dt><dd>${c.type}</dd><dt>CAE</dt><dd>${c.cae} ${esc(c.caeLabel)}</dd><dt>Cliente desde</dt><dd>${c.since}</dd><dt>Etiquetas</dt><dd>${c.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join(' ')}</dd></dl>`,
      'Fiscal': `<dl class="dl"><dt>Regime de IVA</dt><dd>${c.regime}</dd><dt>Contabilidade</dt><dd>${c.contab}</dd><dt>Trabalhadores</dt><dd>${c.workers}</dd><dt>Intracomunitário</dt><dd>${c.intracom ? 'Sim' : 'Não'}</dd><dt>Versão do enquadramento</dt><dd>v3, desde 01/01/2026 ${tone('Validado por CC', 'success', 'i-check')}</dd></dl>`,
      'Contactos': table([{ h: 'Nome', f: (x) => x[0] }, { h: 'Função', f: (x) => x[1] }, { h: 'Email', f: (x) => x[2] }, { h: 'Portal', f: (x) => x[3] }], [['Contacto principal (fictício)', 'Gerente', c.email, tone('Administrador', 'info')], ['Contacto financeiro (fictício)', 'Financeiro', 'financeiro@' + c.email.split('@')[1], tone('Utilizador', 'neutral')]]),
      'Contratos': `<p>Avença mensal de ${eur(c.fee)} (fictícia), versão 2 desde 01/01/2026. <a href="#/s15-contratos">Abrir contratos</a></p>`,
      'Obrigações': `<p>Obrigações ativas geradas pelo motor a partir do enquadramento. <a href="#/s08-mapa-mensal?q=${encodeURIComponent(c.name.split(' ')[0])}">Ver no mapa mensal</a></p>`,
      'Tarefas': table([{ h: 'Tarefa', f: (t) => esc(t.title) }, { h: 'Responsável', f: (t) => avatar(t.owner, true) }, { h: 'Prazo', f: (t) => fmtD(t.due) }, { h: 'Estado', f: (t) => tone(t.col, t.col === 'Concluída' ? 'success' : 'neutral') }], R.tasks.filter((t) => t.client === c.id), { empty: 'Sem tarefas abertas para este cliente.' }),
      'Documentos': `<p><a href="#/s17-documentos">Abrir arquivo documental do cliente</a></p>`,
      'Acessos': accessTable(R.accesses.filter((a) => a.client === c.id)),
      'Honorários': `<p>Conta corrente: ${c.debt ? eur(c.debt) + ' em dívida' : 'regularizada'} (fictício). <a href="#/s16-honorarios">Abrir honorários</a></p>`,
      'Horas': `<p>${R.hours.filter((h) => h.client === c.id).reduce((a, h) => a + h.h, 0)} h registadas em dezembro. <a href="#/s19-registo-horas">Abrir registo de horas</a></p>`,
      'Comunicações': `<p><a href="#/s32-portal-comunicacoes">Ver conversa no portal</a></p>`,
      'Histórico': timeline([['Alterou regime de IVA para trimestral', 'Rui Carvalho', '02/01/2026'], ['Avença atualizada para versão 2', 'Helena Matos', '15/12/2025'], ['Cliente criado a partir de lead', 'Helena Matos', '10/03/' + c.since]])
    };
    return page(c.name, `${c.id} | NIF ${c.nif} ${fict} | ${c.type} | ${tone(c.status, c.status === 'Ativo' ? 'success' : 'neutral')}`,
      `${btn('Editar', { icon: 'i-gear', action: 'toast', attrs: 'data-msg="Edição simulada."' })}${link('#/s18-pedidos-documentos?new=' + c.id, 'Pedir documentos', '', 'i-inbox')}${link('#/s08-mapa-mensal', 'Mapa mensal', 'btn-primary', 'i-map')}`,
      `<div class="tabs" role="tablist" aria-label="Secções da ficha">${tabs.map((t) => `<button type="button" role="tab" class="tab" id="tab-${slugify(t)}" aria-controls="tp" aria-selected="${t === fichaTab}" tabindex="${t === fichaTab ? 0 : -1}" data-action="ficha-tab" data-tab="${t}">${t}</button>`).join('')}</div><div role="tabpanel" id="tp" aria-labelledby="tab-${slugify(fichaTab)}" tabindex="0">${content[fichaTab]}</div>`);
  };
  const slugify = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-');
  function timeline(items) { return `<ol class="timeline">${items.map((i) => `<li><span class="tl-dot" aria-hidden="true"></span><div>${esc(i[0])}</div><div class="tl-meta">${esc(i[1])}, ${esc(i[2])}</div></li>`).join('')}</ol>`; }
  function accessTable(list) {
    return table([
      { h: 'Cliente', f: (a) => clientLink(C(a.client)) },
      { h: 'Plataforma', f: (a) => esc(a.platform) },
      { h: 'Tipo de acesso', f: (a) => { const del = ['nomeacao_cc', 'representacao_ss', 'autorizacao_at', 'utilizador_proprio'].includes(a.type); return a.type === 'sem_acesso' ? tone('Sem acesso', 'neutral', 'st-na') : tone(R.ACCESS_TYPES[a.type], del ? 'success' : 'warning', del ? 'i-shield' : 'i-key'); } },
      { h: 'Titular no gabinete', f: (a) => avatar(a.holder, true) },
      { h: 'Válido até', f: (a) => (a.valid ? fmtD(a.valid) : '<span class="muted">Sem data</span>') },
      { h: 'Estado', f: (a) => esc(a.state) },
      { h: '<span class="sr-only">Ações</span>', f: (a) => (a.type === 'segredo_externo' || a.type === 'subutilizador_at' ? `<a class="btn btn-sm" href="#/s07-cofre-acessos?pedido=1&c=${a.client}&p=${encodeURIComponent(a.platform)}">${ic('i-eye', 'i-sm')}Pedir acesso</a>` : '<span class="muted">Credenciais próprias</span>') }
    ], list, { label: 'Acessos' });
  }

  /* ---------- Mapa mensal (S08) ---------- */
  function mapRows() {
    const f = app.map; const q = f.q.toLowerCase().replace(/\s/g, '');
    return R.getMonth(f.y, f.m).filter((r) => {
      const c = r.client;
      if (q && !(c.name.toLowerCase().replace(/\s/g, '').includes(q) || c.nif.replace(/\s/g, '').includes(q))) return false;
      if (f.owner && c.tc !== f.owner && c.cc !== f.owner) return false;
      if (f.regime && c.regime !== f.regime) return false;
      const vis = Object.entries(r.cells).filter(([k]) => !f.hidden.has(k));
      if (f.risk && !vis.some(([, x]) => x.st === 'at' || x.st === 'bl')) return false;
      if (f.st && !vis.some(([, x]) => x.st === f.st)) return false;
      return true;
    });
  }
  S['s08-mapa-mensal'] = (q) => {
    if (q.st) app.map.st = q.st; if (q.risk) app.map.risk = true; if (q.q) app.map.q = q.q;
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
      <div class="legend" id="map-legend" role="group" aria-label="Filtrar por estado"></div>
      <div id="map-table"></div><div id="bulk"></div>
      <p class="muted mt-2" style="font-size:12px">Teclado: setas movem entre células, Enter abre o detalhe, Esc fecha. Prazos legais de FISCAL_OBLIGATIONS_RESEARCH.md sem ajuste de feriados; prazo interno = legal menos 3 dias [Proposta].</p>`);
  };
  // Texto do contexto do mapa (mês e filtros) para o botão «Voltar ao mapa»; o estado vive em app.map e não se perde ao navegar.
  function mapCtx() {
    const f = app.map; const parts = [MONTHS[f.m].toLowerCase() + ' ' + f.y];
    if (f.st) parts.push('estado ' + ST(f.st).label.toLowerCase());
    if (f.risk) parts.push('só atrasos e bloqueios');
    if (f.owner) parts.push(U(f.owner).name);
    if (f.q) parts.push('«' + f.q + '»');
    return parts.join(', ');
  }
  function renderMap() {
    if (!$('#map-table')) return;
    const f = app.map;
    const rows = mapRows();
    const cols = R.OBLIGATIONS.filter((o) => !f.hidden.has(o.id));
    const all = R.getMonth(f.y, f.m);
    const n = {}; R.STATES.forEach((s) => (n[s.id] = 0));
    all.forEach((r) => cols.forEach((o) => n[r.cells[o.id].st]++));
    const appl = Object.keys(n).filter((k) => k !== 'na').reduce((a, k) => a + n[k], 0);
    const pct = appl ? Math.round((n.ok / appl) * 100) : 0;
    $('#map-progress').innerHTML = `<span class="pct">${pct}%</span><span style="font-size:12px" class="muted">concluídas</span><div class="progress" role="progressbar" aria-label="Progresso do mês" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-valuetext="${n.ok} concluídas, ${n.su} submetidas, ${n.at} em atraso, de ${appl} aplicáveis"><span class="p-ok" style="width:${(n.ok / appl) * 100}%"></span><span class="p-su" style="width:${(n.su / appl) * 100}%"></span><span class="p-at" style="width:${(n.at / appl) * 100}%"></span></div><span style="font-size:12px" class="muted nowrap">${n.ok} concluídas, ${n.su} submetidas, ${n.at} em atraso, ${appl} aplicáveis</span>`;
    $('#map-legend').innerHTML = R.STATES.map((s) => `<button type="button" class="badge st-${s.id}" data-action="map-st" data-st="${s.id}" aria-pressed="${f.st === s.id}">${ic(s.icon)}${s.label}<span class="n">${n[s.id]}</span></button>`).join('') + (f.st || f.q || f.owner || f.regime || f.risk ? btn('Limpar filtros', { cls: 'btn-sm btn-ghost', action: 'clear-filters' }) : '');
    $('#map-count').textContent = `${rows.length} de ${all.length} clientes`;
    if (!rows.length) { $('#map-table').innerHTML = `<div class="panel">${stateBox('empty', { text: 'Nenhum cliente corresponde aos filtros e à pesquisa deste mês.' })}</div>`; renderBulk(); return; }
    const allSel = rows.every((r) => f.sel.has(r.client.id));
    const head = `<tr><th scope="col" class="sticky-col"><label class="check"><input type="checkbox" data-action="sel-all" ${allSel ? 'checked' : ''} aria-label="Selecionar todos os clientes visíveis"> Cliente</label></th>${cols.map((o) => `<th scope="col" title="${esc(o.name)}">${esc(o.short)}<span class="oc">${o.ref} | ${o.ent}</span></th>`).join('')}</tr>`;
    const body = rows.map((r, ri) => {
      const c = r.client; const sel = f.sel.has(c.id);
      const ap = cols.filter((o) => r.cells[o.id].st !== 'na'); const done = ap.filter((o) => r.cells[o.id].st === 'ok').length;
      return `<tr aria-selected="${sel}"><th scope="row" class="sticky-col" style="font-weight:400"><div class="cli"><input type="checkbox" data-action="sel-row" data-id="${c.id}" ${sel ? 'checked' : ''} aria-label="Selecionar ${esc(c.name)}"><span style="min-width:0"><a class="nm" href="#/s06-ficha-cliente?id=${c.id}" title="${esc(c.name)}">${esc(c.name)}</a><span class="meta">${c.nif} | ${U(c.tc).initials}</span></span><span class="rowprog" title="${done} de ${ap.length} concluídas">${done}/${ap.length}</span></div></th>${cols.map((o, ci) => {
        const cell = r.cells[o.id]; const s = ST(cell.st);
        const label = `${c.name}, ${o.short}: ${s.label}${cell.due ? ', prazo ' + fmtD(cell.due) : ''}`;
        const ph = cell.phases ? `<span class="ph" style="grid-template-columns:repeat(${cell.phases.length},1fr)" aria-hidden="true">${cell.phases.map((p) => `<i class="${p.done ? 'on' : ''}"></i>`).join('')}</span>` : '';
        return `<td class="cell"><button type="button" class="cellbtn st-${s.id}" data-cell="${c.id}|${o.id}" data-r="${ri}" data-c="${ci}" tabindex="${ri === 0 && ci === 0 ? 0 : -1}" aria-label="${esc(label)}" aria-haspopup="dialog">${ic(s.icon)}${s.code}${cell.due && cell.st !== 'ok' && cell.st !== 'na' ? `<span class="due">${fmtDs(cell.due)}</span>` : ''}${ph}</button></td>`;
      }).join('')}</tr>`;
    }).join('');
    $('#map-table').innerHTML = `<div class="table-wrap map-wrap" role="region" aria-label="Mapa de ${MONTHS[f.m]} ${f.y}"><table class="dt map" role="grid" aria-rowcount="${rows.length + 1}"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
    renderBulk();
  }
  function renderBulk() {
    const f = app.map; const el = $('#bulk'); if (!el) return;
    if (!f.sel.size) { el.innerHTML = ''; return; }
    const cols = R.OBLIGATIONS.filter((o) => !f.hidden.has(o.id));
    el.innerHTML = `<div class="bulkbar" role="region" aria-label="Ação em lote"><strong>${f.sel.size} ${f.sel.size === 1 ? 'cliente selecionado' : 'clientes selecionados'}</strong>
      <label class="sr-only" for="b-ob">Obrigação</label><select class="select" id="b-ob">${cols.map((o) => `<option value="${o.id}">${esc(o.short)}</option>`).join('')}</select>
      <label class="sr-only" for="b-st">Novo estado</label><select class="select" id="b-st">${R.STATES.filter((s) => s.id !== 'na').map((s) => `<option value="${s.id}" ${roleBlocks(s.id) ? 'disabled' : ''}>${s.label}${roleBlocks(s.id) ? ' (sem permissão)' : ''}</option>`).join('')}</select>
      <label class="sr-only" for="b-ev">Evidência</label><input class="input" id="b-ev" placeholder="Evidência (obrigatória para Submetida)" style="width:240px">
      ${btn('Aplicar', { cls: 'btn-primary', action: 'bulk-apply' })}${btn('Limpar seleção', { cls: 'btn-ghost', action: 'bulk-clear' })}</div>`;
  }
  function roleBlocks(st) {
    if (['AF', 'AD', 'AU'].includes(app.role)) return true;
    if (app.role === 'TC' && ['su', 'ok'].includes(st)) return true; // técnico vai até "Pronta para submissão"
    return false;
  }
  function setCell(cid, oid, st, evid) {
    const row = R.getMonth(app.map.y, app.map.m).find((r) => r.client.id === cid);
    const cell = row.cells[oid]; const prev = { st: cell.st, evid: cell.evid, phases: cell.phases };
    cell.st = st; if (evid) cell.evid = evid;
    const ob = OB(oid);
    const order = { prep: ['rv', 'ps', 'su', 'ok'], sub: ['su', 'ok'], aceit: ['ok'], pag: ['ok'], rev: ['ok'] };
    cell.phases = ob.phases.map((p) => ({ id: p, label: R.PHASE_LABEL[p], done: order[p].includes(st) }));
    return () => Object.assign(cell, prev);
  }
  function openCellPop(btnEl) {
    closePop();
    const [cid, oid] = btnEl.dataset.cell.split('|');
    const row = R.getMonth(app.map.y, app.map.m).find((r) => r.client.id === cid);
    const cell = row.cells[oid]; const ob = OB(oid); const c = row.client;
    const next = (R.TRANSITIONS[cell.st] || []);
    const pop = document.createElement('div');
    pop.className = 'popover'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', `${c.name}, ${ob.short}`);
    pop.innerHTML = `<div class="popover-head"><div class="t"><strong>${esc(ob.name)}</strong><div class="muted" style="font-size:12px">${esc(c.name)} | ${ob.ref} | ${MONTHS[app.map.m]} ${app.map.y}</div></div><button type="button" class="btn btn-ghost btn-icon btn-sm" data-action="pop-close" aria-label="Fechar">${ic('i-x', 'i-sm')}</button></div>
      <div class="popover-body">${badge(cell.st)}
      ${cell.st === 'na' ? '<p class="mt-2 muted">Esta obrigação não se aplica ao enquadramento deste cliente no período.</p>' : `
        <dl class="dl mt-2" style="grid-template-columns:110px 1fr"><dt>Prazo legal</dt><dd>${fmtD(cell.due)}</dd><dt>Prazo interno</dt><dd>${fmtD(cell.internal)}</dd><dt>Responsável</dt><dd>${avatar(cell.owner, true)}</dd><dt>Evidência</dt><dd>${cell.evid ? `${ic('i-paperclip', 'i-sm')} ${esc(cell.evid)}` : '<span class="muted">Sem evidência</span>'}</dd>${cell.note ? `<dt>Nota</dt><dd>${esc(cell.note)}</dd>` : ''}</dl>
        <ul class="phase-list" aria-label="Fases">${cell.phases.map((p) => `<li class="${p.done ? 'on' : ''}"><strong>${p.label}</strong>${p.done ? 'Feita' : 'Por fazer'}</li>`).join('')}</ul>
        ${next.length ? `<div class="field"><label for="pop-st">Mudar estado para</label><select class="select" id="pop-st">${next.map((s) => `<option value="${s}" ${roleBlocks(s) ? 'disabled' : ''}>${ST(s).label}${roleBlocks(s) ? ' (sem permissão)' : ''}</option>`).join('')}</select></div><div class="field" id="pop-ev-f"><label for="pop-ev">Evidência (obrigatória para Submetida)</label><input class="input" id="pop-ev" placeholder="ex.: comprovativo.pdf"></div>` : '<p class="muted">Sem transições disponíveis a partir deste estado.</p>'}`}
      </div><div class="popover-foot"><a class="btn btn-sm" href="#/s09-detalhe-obrigacao?c=${cid}&o=${oid}">${ic('i-history', 'i-sm')}Histórico e detalhe</a>${next.length && cell.st !== 'na' ? btn('Aplicar', { cls: 'btn-primary btn-sm', action: 'pop-apply' }) : ''}</div>`;
    document.body.appendChild(pop);
    const r = btnEl.getBoundingClientRect();
    const w = pop.offsetWidth; const h = pop.offsetHeight;
    let left = r.left + window.scrollX; if (left + w > window.innerWidth - 8) left = Math.max(8, window.innerWidth - w - 8);
    let top = r.bottom + window.scrollY + 4; if (r.bottom + h > window.innerHeight - 8 && r.top - h > 60) top = r.top + window.scrollY - h - 4;
    pop.style.left = left + 'px'; pop.style.top = top + 'px';
    pop._origin = btnEl; app.pop = pop;
    trap(pop);
    ($('#pop-st', pop) || $('button', pop)).focus();
    pop.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closePop(true); } });
    const applyBtn = $('[data-action="pop-apply"]', pop);
    if (applyBtn) applyBtn.addEventListener('click', () => {
      const st = $('#pop-st', pop).value; const ev = $('#pop-ev', pop).value.trim();
      if (st === 'su' && !ev && !cell.evid) { const inp = $('#pop-ev', pop); inp.setAttribute('aria-invalid', 'true'); inp.focus(); toast('Indique a evidência de submissão antes de marcar como Submetida.', { error: true }); return; }
      const undo = setCell(cid, oid, st, ev);
      closePop(); renderMap(); pulse(cid, oid);
      toast(`${c.name}, ${ob.short}: ${ST(st).label}.`, { undo: () => { undo(); renderMap(); } });
    });
  }
  function pulse(cid, oid) { const b = $(`[data-cell="${cid}|${oid}"]`); if (b) { b.classList.add('pulse'); b.focus(); } }
  function closePop(refocus) { if (app.pop) { const o = app.pop._origin; app.pop.remove(); app.pop = null; if (refocus && o && document.contains(o)) o.focus(); } }

  /* ---------- Detalhe da obrigação (S09) ---------- */
  S['s09-detalhe-obrigacao'] = (q) => {
    const cid = q.c || 'C002'; const oid = q.o || 'ivad';
    const row = R.getMonth(2026, 10).find((r) => r.client.id === cid); const cell = row.cells[oid]; const ob = OB(oid); const c = row.client;
    if (cell.st === 'na') return page(ob.name, esc(c.name), '', `<div class="panel">${stateBox('empty', { title: 'Não aplicável', text: 'Esta obrigação não se aplica ao enquadramento deste cliente em novembro de 2026.', actions: link('#/s08-mapa-mensal', 'Voltar ao mapa') })}</div>`);
    const hist = [['Estado alterado para ' + ST(cell.st).label, U(cell.owner).name, '08/12/2026 16:42'], ['Comentário: valores conferidos com extrato', U(c.cc).name, '05/12/2026 11:10'], ['Estado alterado para Em execução', U(c.tc).name, '02/12/2026 09:31'], ['Obrigação gerada pelo motor (regra ' + ob.ref + ' v2)', 'Sistema', '01/11/2026 00:05']];
    return page(`${ob.name}`, `${clientLink(c)} | ${ob.ref} | Referência: novembro 2026 | ${badge(cell.st)}`, `${link('#/s08-mapa-mensal', 'Voltar ao mapa de ' + mapCtx(), '', 'i-left')}${btn('Anexar evidência', { icon: 'i-paperclip', action: 'toast', attrs: 'data-msg="Carregamento simulado. Em produção o ficheiro vai para o arquivo do período (M12)."' })}`,
      `<div class="grid g-main-side"><div class="grid">
        ${panel('Fases', `<ul class="phase-list" style="grid-template-columns:repeat(${cell.phases.length},1fr)">${cell.phases.map((p) => `<li class="${p.done ? 'on' : ''}"><strong>${p.label}</strong>${p.done ? 'Feita' : 'Por fazer'}</li>`).join('')}</ul><dl class="dl mt-4"><dt>Prazo legal</dt><dd>${fmtD(cell.due)} (${ob.ent})</dd><dt>Prazo interno</dt><dd>${fmtD(cell.internal)}</dd><dt>Data de submissão</dt><dd>${['su', 'ok'].includes(cell.st) ? '06/12/2026' : '<span class="muted">Por registar</span>'}</dd><dt>Aceitação</dt><dd>${cell.st === 'ok' ? 'Aceite, 07/12/2026' : '<span class="muted">Por registar</span>'}</dd><dt>Pagamento</dt><dd>${ob.phases.includes('pag') ? (cell.st === 'ok' ? 'Confirmado pelo cliente' : '<span class="muted">Guia por enviar</span>') : '<span class="muted">Sem pagamento associado</span>'}</dd></dl>`)}
        ${panel('Evidências', cell.evid ? table([{ h: 'Ficheiro', f: (e) => `${ic('i-paperclip', 'i-sm')} ${esc(e)}` }, { h: 'Carregado por', f: () => esc(U(cell.owner).name) }, { h: 'Data', f: () => '06/12/2026' }], [cell.evid]) : stateBox('empty', { compact: true, title: 'Sem evidências', text: 'A passagem a Submetida exige comprovativo anexado.', actions: '' }), '', true)}
      </div><div class="grid">${panel('Histórico de transições', timeline(hist))}${panel('Comentários', `<div class="field"><label for="cm">Novo comentário</label><textarea class="input" id="cm"></textarea></div>${btn('Comentar', { cls: 'btn-primary btn-sm', action: 'toast', attrs: 'data-msg="Comentário adicionado (simulação)."' })}`)}</div></div>`);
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
    const y = 2026, m = 11; const first = new Date(y, m, 1); const start = (first.getDay() + 6) % 7; const days = new Date(y, m + 1, 0).getDate();
    const ev = {}; // eventos por dia: agrega obrigações de outubro e novembro com prazo em dezembro
    [[2026, 9], [2026, 10]].forEach(([yy, mm]) => R.getMonth(yy, mm).forEach((r) => Object.entries(r.cells).forEach(([oid, c]) => {
      if (!c.due || c.due.getMonth() !== m || c.due.getFullYear() !== y) return;
      const d = c.due.getDate(); ev[d] = ev[d] || {}; ev[d][oid] = (ev[d][oid] || 0) + 1;
    })));
    let cells = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d) => `<div class="dow" aria-hidden="true">${d}</div>`).join('');
    for (let i = 0; i < start; i++) cells += '<div class="day off" aria-hidden="true"></div>';
    for (let d = 1; d <= days; d++) {
      const list = ev[d] ? Object.entries(ev[d]) : [];
      cells += `<div class="day ${d === 9 ? 'today' : ''}" role="group" aria-label="${d} de dezembro${list.length ? ', ' + list.length + ' prazos' : ''}"><span class="dn">${d}${d === 9 ? ' <span class="muted" style="font-weight:400">hoje</span>' : ''}</span>${list.map(([oid, n]) => `<a class="ev ${OB(oid).phases.includes('pag') && !OB(oid).phases.includes('sub') ? 'pay' : ''}" href="#/s08-mapa-mensal" title="${esc(OB(oid).name)}">${esc(OB(oid).short)}: ${n} clientes</a>`).join('')}</div>`;
    }
    const tail = (7 - ((start + days) % 7)) % 7; for (let i = 0; i < tail; i++) cells += '<div class="day off" aria-hidden="true"></div>';
    return page('Calendário fiscal', 'Dezembro de 2026. Prazos legais agregados por obrigação, com contagem de clientes da carteira.', `${btn('Exportar iCal', { icon: 'i-download', action: 'toast', attrs: 'data-msg="Exportação iCal simulada."' })}`,
      `<div class="toolbar"><span class="chip"><span style="width:10px;height:10px;background:var(--petrol-700);display:inline-block;border-radius:2px"></span> Declaração</span><span class="chip"><span style="width:10px;height:10px;background:var(--rd-gold-700);display:inline-block;border-radius:2px"></span> Pagamento</span><span class="muted" style="font-size:12px">Sem ajuste de fins de semana e feriados neste protótipo.</span></div><div class="cal">${cells}</div>`);
  };

  /* ---------- Tarefas (S12) ---------- */
  const taskScreen = (taskView) => {
    const cols = ['A fazer', 'Em curso', 'Em revisão', 'Concluída'];
    const kan = `<div class="kanban">${cols.map((col) => { const list = R.tasks.filter((t) => t.col === col); return `<section class="k-col" aria-label="${col}"><h3>${col}<span class="muted">${list.length}</span></h3>${list.slice(0, 7).map((t) => `<article class="k-card"><div><a href="#/s13-detalhe-tarefa?id=${t.id}">${esc(t.title)}</a></div><div class="sub muted" style="font-size:12px">${esc(C(t.client).name)}</div><div class="meta"><span class="avatar sm" title="${esc(U(t.owner).name)}">${U(t.owner).initials}</span>${ic('i-cal', 'i-sm')}${fmtDs(t.due)}<span>${ic('i-check-sq', 'i-sm')} ${t.checklist[0]}/${t.checklist[1]}</span>${t.recurring ? `<span title="Recorrente">${ic('i-refresh', 'i-sm')}<span class="sr-only">Recorrente</span></span>` : ''}</div></article>`).join('')}${list.length > 7 ? `<p class="muted" style="font-size:12px;padding:4px">Mais ${list.length - 7}</p>` : ''}</section>`; }).join('')}</div>`;
    const lst = table([{ h: 'Tarefa', f: (t) => `<a href="#/s13-detalhe-tarefa?id=${t.id}">${esc(t.title)}</a>${t.recurring ? ' <span class="chip">Recorrente</span>' : ''}` }, { h: 'Cliente', f: (t) => clientLink(C(t.client)) }, { h: 'Responsável', f: (t) => avatar(t.owner, true) }, { h: 'Prazo', f: (t) => fmtD(t.due) }, { h: 'Estimativa', f: (t) => t.est + ' h', cls: 'num' }, { h: 'Checklist', f: (t) => `${t.checklist[0]}/${t.checklist[1]}`, cls: 'num' }, { h: 'Estado', f: (t) => tone(t.col, t.col === 'Concluída' ? 'success' : t.col === 'Em revisão' ? 'info' : 'neutral') }], R.tasks, { sticky: true, label: 'Tarefas' });
    return page('Tarefas', 'Recorrentes, com subtarefas e checklist. Arrastar entre colunas no produto final; aqui a vista é estática.', `<div class="tabs" role="tablist" style="margin:0;border:0">${['Quadro', 'Lista'].map((v) => `<button type="button" role="tab" class="tab" aria-selected="${taskView === v}" data-action="task-view" data-v="${v}">${v}</button>`).join('')}</div>${btn('Nova tarefa', { cls: 'btn-primary', icon: 'i-plus', action: 'new-task' })}`, taskView === 'Quadro' ? kan : lst);
  };

  S['s11-tarefas-lista'] = () => taskScreen('Lista');
  S['s12-tarefas-kanban'] = () => taskScreen('Quadro');
  S['s13-detalhe-tarefa'] = (q) => {
    const t = R.tasks.find((x) => x.id === q.id) || R.tasks[0];
    const steps = ['Reunir documentos do cliente', 'Preparar o trabalho', 'Rever internamente', 'Registar evidência'];
    return page('Tarefa ' + t.id, esc(t.title) + fict, link('#/s12-tarefas-kanban', 'Voltar às tarefas', 'btn'),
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
    const list = R.clients.filter((c) => c.contab === 'Organizada' && c.status === 'Ativo').slice(0, 14);
    list.forEach((c, i) => { if (!closeState[c.id]) closeState[c.id] = i % 5 === 0 ? 'Aprovado' : i % 4 === 1 ? 'Pronto para aprovação' : i === 6 ? 'Reaberto' : 'Em curso'; });
    const sel = C(q.id) || list[1];
    const items = ['Lançamentos do período fechados', 'Reconciliação bancária (todas as contas)', 'Reconciliação de clientes e fornecedores', 'Salários processados e conferidos', 'Apuramento de IVA conferido', 'Evidências anexadas no arquivo do período'];
    const st = closeState[sel.id];
    const done = st === 'Aprovado' || st === 'Pronto para aprovação' ? items.length : 3;
    const tones = { 'Aprovado': ['success', 'i-check'], 'Pronto para aprovação': ['info', 'st-ps'], 'Em curso': ['neutral', 'st-ex'], 'Reaberto': ['warning', 'i-refresh'] };
    const canApprove = ['SG', 'CC'].includes(app.role);
    return page('Fecho mensal', 'Novembro de 2026. Checklist por cliente, aprovação pelo CC e reabertura controlada com motivo.', '',
      `<div class="grid g-main-side"><div>${table([
        { h: 'Cliente', f: (c) => `<a href="#/s14-fecho-mensal?id=${c.id}" ${c.id === sel.id ? 'aria-current="true"' : ''}>${esc(c.name)}</a>` },
        { h: 'Responsável', f: (c) => avatar(c.cc, true) },
        { h: 'Checklist', f: (c) => { const d = ['Aprovado', 'Pronto para aprovação'].includes(closeState[c.id]) ? 6 : 3; return `<span class="nowrap">${d}/6</span>`; }, cls: 'num' },
        { h: 'Estado', f: (c) => tone(closeState[c.id], tones[closeState[c.id]][0], tones[closeState[c.id]][1]) }
      ], list, { label: 'Fechos por cliente' })}</div>
      ${panel(sel.name, `<p>${tone(st, tones[st][0], tones[st][1])}</p><ul class="checklist">${items.map((t, i) => `<li><input type="checkbox" id="ck${i}" ${i < done ? 'checked' : ''} ${st === 'Aprovado' ? 'disabled' : ''}><label for="ck${i}">${t}</label></li>`).join('')}</ul>
        <div class="mt-4" style="display:flex;gap:8px;flex-wrap:wrap">${st === 'Aprovado' ? btn('Reabrir período', { action: 'reopen', attrs: `data-id="${sel.id}"` }) : btn('Aprovar fecho', { cls: 'btn-primary', action: 'approve-close', attrs: `data-id="${sel.id}" ${canApprove && st === 'Pronto para aprovação' ? '' : 'disabled'}` })}</div>
        ${!canApprove ? '<p class="muted mt-2" style="font-size:12px">Só CC ou sócio-gestor aprovam. Quem preparou não aprova o próprio trabalho.</p>' : st !== 'Pronto para aprovação' && st !== 'Aprovado' ? '<p class="muted mt-2" style="font-size:12px">A aprovação fica disponível com a checklist completa.</p>' : ''}`)}</div>`);
  };

  /* ---------- Cofre de acessos (S15) e pedido de revelação (S16) ---------- */
  S['s07-cofre-acessos'] = () => {
    const list = R.accesses.slice(0, 45);
    const del = R.accesses.filter((a) => ['nomeacao_cc', 'representacao_ss', 'autorizacao_at', 'utilizador_proprio'].includes(a.type)).length;
    const sec = R.accesses.filter((a) => a.type === 'segredo_externo').length;
    return page('Cofre de acessos', 'O ERP guarda só metadados e referências. Os segredos ficam no gestor externo (proposta, CREDENTIAL_VAULT_DESIGN.md). Substitui Acessos Clientes.xlsx.', btn('Registar acesso', { cls: 'btn-primary', icon: 'i-plus', action: 'toast', attrs: 'data-msg="Formulário simulado. Nenhum campo aceita senhas."' }),
      `<div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="kpi"><div class="k-label">Por representação delegada</div><div class="k-value">${del}</div><div class="k-note">${ic('i-shield', 'i-sm')}sem senha guardada</div></div><div class="kpi"><div class="k-label">Segredos no gestor externo</div><div class="k-value">${sec}</div><div class="k-note">${ic('i-key', 'i-sm')}meta: migrar para delegação</div></div><div class="kpi"><div class="k-label">Revelações sem justificação</div><div class="k-value">0</div><div class="k-note">reconciliação diária (simulada)</div></div></div>
      <div class="mt-4">${accessTable(list)}</div>`);
  };
  let revStep = 1;
  S.pedido = (q) => {
    const c = C(q.c) || R.clients[30]; const plat = q.p || 'Portal das Finanças';
    const inCarteira = c.cc === 'u2' || c.tc === 'u4' || app.role === 'SG';
    const steps = ['Verificação de carteira', 'Reautenticação', 'Justificação', 'Acesso registado'];
    const bodies = {
      1: inCarteira ? `<div class="alert a-success">${ic('i-check')}<p>Cliente na sua carteira. Pode continuar.</p></div>` : `<div class="alert a-warn">${ic('i-alert')}<p>Este cliente não está na sua carteira. O pedido gera um acesso temporário para aprovação do sócio-gestor (4 h, proposta).</p></div>`,
      2: `<p>Confirme a sua identidade. Exigido quando a última verificação tem mais de 5 minutos [Proposta].</p><div class="otp">${[1, 2, 3, 4, 5, 6].map((n) => `<input inputmode="numeric" maxlength="1" aria-label="Dígito ${n}">`).join('')}</div>`,
      3: `<div class="field"><label for="j-ob">Para que obrigação ou tarefa?</label><select class="select" id="j-ob">${R.OBLIGATIONS.slice(0, 6).map((o) => `<option>${esc(o.name)}, novembro 2026</option>`).join('')}<option>Tarefa: Responder a pedido do cliente</option></select></div><div class="field"><label for="j-tx">Detalhe (opcional)</label><textarea class="input" id="j-tx" placeholder="ex.: conferir faturas comunicadas"></textarea><span class="hint">Não escreva senhas neste campo. O texto fica no registo de auditoria.</span></div>`,
      4: `<div class="alert a-success">${ic('i-check')}<p>Pedido registado na auditoria às 10:42 de 09/12/2026 (simulado). A ligação abre o item no gestor externo, que pede a sua própria autenticação.</p></div><p class="mt-4">${btn('Abrir no gestor externo', { cls: 'btn-primary', icon: 'i-key', action: 'toast', attrs: 'data-msg="Ligação simulada para o gestor externo. O ERP nunca mostra o valor do segredo."' })}</p><p class="muted" style="font-size:12px">Referência: col-${c.id}/item (sem valores). O gestor regista a visualização; o ERP cruza o registo com esta justificação.</p>`
    };
    return page('Pedido de acesso', `${esc(c.name)} ${fict} | ${esc(plat)}`, link('#/s07-cofre-acessos', 'Cancelar'),
      `<ol class="stepper">${steps.map((s, i) => `<li class="${i + 1 < revStep ? 'done' : i + 1 === revStep ? 'cur' : ''}" ${i + 1 === revStep ? 'aria-current="step"' : ''}>${s}</li>`).join('')}</ol><div class="panel" style="max-width:640px"><div class="panel-body">${bodies[revStep]}</div><div class="drawer-foot">${revStep > 1 && revStep < 4 ? btn('Anterior', { action: 'rev-prev' }) : ''}${revStep < 4 ? btn(revStep === 1 && !inCarteira ? 'Pedir aprovação ao sócio-gestor' : revStep === 3 ? 'Registar e continuar' : 'Continuar', { cls: 'btn-primary', action: revStep === 1 && !inCarteira ? 'rev-approval' : 'rev-next' }) : link('#/s07-cofre-acessos', 'Concluir')}</div></div>`);
  };

  /* ---------- Contratos (S17) e honorários (S18) ---------- */
  S['s15-contratos'] = () => page('Contratos e avenças', 'Contratos versionados por cliente. Valores fictícios.', btn('Novo contrato', { cls: 'btn-primary', icon: 'i-plus', action: 'toast', attrs: 'data-msg="Formulário simulado."' }),
    table([{ h: 'Cliente', f: (c) => clientLink(c) }, { h: 'Serviços', f: (c) => c.type === 'Singular' ? 'Fiscalidade' : 'Contabilidade, Fiscalidade' + (c.workers ? ', Salários' : '') }, { h: 'Avença mensal', f: (c) => eur(c.fee), cls: 'num' }, { h: 'Versão', f: (c) => 'v' + (1 + (c.since % 3)), cls: 'num' }, { h: 'Início', f: (c) => '01/01/' + c.since }, { h: 'Renovação', f: () => '01/01/2027' }, { h: 'Estado', f: (c) => c.status === 'Suspenso' ? tone('Suspenso', 'neutral', 'st-na') : c.status === 'Em onboarding' ? tone('Por assinar', 'warning', 'st-ad') : tone('Em vigor', 'success', 'i-check') }], R.clients, { sticky: true, label: 'Contratos' }));
  S['s16-honorarios'] = (q) => {
    const tot = R.fees.reduce((a, f) => a + f.value, 0); const debt = R.fees.reduce((a, f) => a + f.debt, 0);
    return page('Honorários e cobranças', 'O ERP não emite faturas: regista honorários e referencia o documento emitido no software certificado. Valores fictícios.', `${btn('Exportar conta corrente', { icon: 'i-download', action: 'toast', attrs: 'data-msg="Exportação simulada."' })}`,
      `<div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="kpi"><div class="k-label">Honorários de novembro</div><div class="k-value">${eur(tot)}</div></div><div class="kpi alert"><div class="k-label">Em dívida (vencidos)</div><div class="k-value">${eur(debt)}</div><div class="k-note">${ic('i-alert', 'i-sm')}${R.fees.filter((f) => f.debt).length} clientes</div></div><div class="kpi"><div class="k-label">Recebido em dezembro</div><div class="k-value">${eur(R.fees.filter((f) => f.paid).reduce((a, f) => a + f.value, 0))}</div></div></div>
      ${q.f === 'vencidos' ? `<div class="filter-chip mt-4" role="status">${ic('i-funnel', 'i-sm')}Filtro do painel: só honorários vencidos <a href="#/s16-honorarios">Remover filtro</a> <a href="#/s03-dashboard">Voltar ao painel</a></div>` : ''}
      <div class="mt-4">${table([{ h: 'Cliente', f: (f) => clientLink(C(f.client)) }, { h: 'Período', f: (f) => f.period }, { h: 'Documento (software certificado)', f: (f) => esc(f.doc) }, { h: 'Valor', f: (f) => eur(f.value), cls: 'num' }, { h: 'Vencimento', f: (f) => fmtD(f.due) }, { h: 'Dívida anterior', f: (f) => (f.debt ? `<strong style="color:var(--danger)">${eur(f.debt)}</strong>` : '<span class="muted">0,00 €</span>'), cls: 'num' }, { h: 'Estado', f: (f) => (f.paid ? tone('Pago', 'success', 'i-check') : f.debt ? tone(`Vencido, ${f.reminders} lembrete(s)`, 'danger', 'st-at') : tone('Por vencer', 'neutral', 'st-pe')) }, { h: '<span class="sr-only">Ações</span>', f: (f) => (f.paid ? '' : `${btn('Registar recebimento', { cls: 'btn-sm', action: 'pay', attrs: `data-id="${f.id}"` })} ${f.debt ? btn('Enviar lembrete', { cls: 'btn-sm btn-ghost', action: 'remind', attrs: `data-id="${f.id}"` }) : ''}`) }], q.f === 'vencidos' ? R.fees.filter((f) => f.debt) : R.fees, { sticky: true, label: 'Honorários', empty: 'Sem honorários vencidos.' })}</div>`);
  };

  /* ---------- Documentos (S19) e pedidos (S20) ---------- */
  S['s17-documentos'] = () => page('Documentos', 'Arquivo por cliente e período, com versões e prazo de retenção. Prazos de retenção por validar (GDPR_ASSESSMENT.md).', btn('Carregar', { cls: 'btn-primary', icon: 'i-upload', action: 'toast', attrs: 'data-msg="Carregamento simulado."' }),
    `<div class="grid" style="grid-template-columns:minmax(200px,240px) minmax(0,1fr)" id="doc-grid">${panel('Pastas', `<ul class="checklist">${['Todos os clientes', 'Padaria Lumivale, Lda', '2026', 'Novembro', 'Outubro', 'Documentos do gabinete'].map((f, i) => `<li style="padding-left:${[0, 0, 12, 24, 24, 0][i]}px">${ic('i-file', 'i-sm')}<a href="#/s17-documentos">${f}</a></li>`).join('')}</ul>`)}
    <div>${table([{ h: 'Documento', f: (d) => `${ic('i-file', 'i-sm')} ${esc(d.name)}` }, { h: 'Cliente', f: (d) => clientLink(C(d.client)) }, { h: 'Tipo', f: (d) => esc(d.kind) }, { h: 'Período', f: (d) => d.period }, { h: 'Origem', f: (d) => esc(d.by) }, { h: 'Tamanho', f: (d) => d.size, cls: 'num' }, { h: 'Retenção', f: (d) => d.retention }, { h: 'Estado', f: (d) => tone(d.status, d.status === 'Validado' ? 'success' : 'warning', d.status === 'Validado' ? 'i-check' : 'st-ad') }, { h: '<span class="sr-only">Ações</span>', f: (d) => btn('Versões', { cls: 'btn-sm', action: 'doc-versions', attrs: `data-name="${esc(d.name)}"` }) }], R.docs, { sticky: true, label: 'Documentos' })}</div></div>`);
  S['s18-pedidos-documentos'] = (q) => {
    const list = q.f === 'abertos' ? R.requests.filter((r) => r.status !== 'Respondido') : R.requests;
    if (q.new) setTimeout(() => openNewRequest(q.new), 0);
    const tones = { 'Enviado': ['neutral', 'st-pe'], 'Lembrete 1 enviado': ['warning', 'st-ad'], 'Lembrete 2 enviado': ['warning', 'st-ad'], 'Respondido': ['success', 'i-check'], 'Escalado ao responsável': ['danger', 'st-at'] };
    return page('Pedidos de documentos', 'Pedidos ao cliente com lembretes automáticos (D+3 e D+6, proposta) e escalada após o último lembrete. Enquanto houver pedido aberto, a célula do mapa fica em A aguardar documentação.', btn('Novo pedido', { cls: 'btn-primary', icon: 'i-plus', action: 'new-request' }),
      (q.f === 'abertos' ? `<div class="filter-chip" role="status">${ic('i-funnel', 'i-sm')}Filtro do painel: só pedidos abertos (${list.length}) <a href="#/s18-pedidos-documentos">Remover filtro</a> <a href="#/s03-dashboard">Voltar ao painel</a></div>` : '') + table([{ h: 'Pedido', f: (p) => `${esc(p.title)}<div class="sub">${p.id}</div>` }, { h: 'Cliente', f: (p) => clientLink(C(p.client)) }, { h: 'Enviado', f: (p) => fmtD(p.sent) }, { h: 'Prazo', f: (p) => fmtD(p.due) }, { h: 'Itens entregues', f: (p) => `${p.status === 'Respondido' ? 3 : p.items[0]}/${p.items[1]}`, cls: 'num' }, { h: 'Estado', f: (p) => tone(p.status, tones[p.status][0], tones[p.status][1]) }], list, { sticky: true, label: 'Pedidos de documentos', empty: 'Sem pedidos abertos. Todos os documentos pedidos foram entregues.' }));
  };
  function openNewRequest(cid) {
    const c = C(cid) || R.clients[0];
    openLayer('drawer', 'Novo pedido de documentos', `<div class="field"><label for="nr-c">Cliente</label><select class="select" id="nr-c">${R.clients.slice(0, 38).map((x) => `<option ${x.id === c.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div><div class="field"><label for="nr-t">Assunto</label><input class="input" id="nr-t" value="Documentos de novembro de 2026"></div><fieldset class="field" style="border:0;padding:0"><legend class="label">Itens pedidos</legend>${['Extratos bancários', 'Faturas de compra', 'Mapa de horas e faltas', 'Outro (descrever)'].map((t, i) => `<label class="check" style="margin:4px 0"><input type="checkbox" ${i < 2 ? 'checked' : ''}> ${t}</label>`).join('')}</fieldset><div class="field"><label for="nr-d">Prazo</label><input class="input" id="nr-d" type="date" value="2026-12-15"></div><div class="field"><label for="nr-l">Lembretes</label><select class="select" id="nr-l"><option>Automáticos: 3 e 6 dias após envio</option><option>Sem lembretes</option></select></div><div class="alert a-info">${ic('i-info')}<p>O cliente recebe email e vê o pedido no portal. O texto do email não inclui dados fiscais.</p></div>`,
      `${btn('Cancelar', { action: 'close-layer' })}${btn('Enviar pedido', { cls: 'btn-primary', action: 'send-request' })}`);
  }

  /* ---------- Horas (S21), rentabilidade (S22) ---------- */
  S['s19-registo-horas'] = () => {
    const days = ['Seg 07', 'Ter 08', 'Qua 09', 'Qui 10', 'Sex 11'];
    const lines = [['Padaria Lumivale, Lda', 'Lançamentos', [1.5, 0, 2, 0, 0]], ['Brisamar Têxteis, SA', 'Salários', [0, 3, 0, 0, 0]], ['Clínica Serravento, Lda', 'IVA', [1, 1, 0.5, 0, 0]], ['Interno', 'Formação', [0, 0, 1, 0, 0]]];
    return page('Registo de horas', 'Semana de 07/12 a 11/12/2026, Tiago Freitas (fictício). Horas alimentam a rentabilidade por cliente.', `${btn('Iniciar cronómetro', { icon: 'i-clock', action: 'toast', attrs: 'data-msg="Cronómetro iniciado (simulação)."' })}${btn('Submeter semana', { cls: 'btn-primary', action: 'toast', attrs: 'data-msg="Semana submetida para aprovação do CC (simulação)."' })}`,
      `<div class="table-wrap" role="region" aria-label="Folha de horas" tabindex="0"><table class="dt"><thead><tr><th scope="col" class="sticky-col">Cliente e atividade</th>${days.map((d) => `<th scope="col" class="num">${d}</th>`).join('')}<th scope="col" class="num">Total</th></tr></thead><tbody>${lines.map((l, li) => `<tr><th scope="row" class="sticky-col" style="font-weight:400">${esc(l[0])} <span class="sub">${l[1]}</span></th>${l[2].map((h, i) => `<td class="num"><input class="input" style="width:64px;text-align:right" value="${h ? String(h).replace('.', ',') : ''}" aria-label="${esc(l[0])}, ${days[i]}, horas" inputmode="decimal"></td>`).join('')}<td class="num"><strong>${String(l[2].reduce((a, b) => a + b, 0)).replace('.', ',')} h</strong></td></tr>`).join('')}</tbody></table></div>
      <div class="mt-4">${panel('Registos recentes da equipa', table([{ h: 'Data', f: (h) => fmtD(h.date) }, { h: 'Pessoa', f: (h) => avatar(h.user, true) }, { h: 'Cliente', f: (h) => clientLink(C(h.client)) }, { h: 'Atividade', f: (h) => h.activity }, { h: 'Horas', f: (h) => String(h.h).replace('.', ','), cls: 'num' }, { h: 'Faturável', f: (h) => (h.billable ? 'Sim' : 'Não') }], R.hours.slice(0, 10)), '', true)}</div>`);
  };
  S['s20-rentabilidade'] = () => {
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
      'Utilizadores': table([{ h: 'Nome', f: (u) => avatar(u.id) + fict }, { h: 'Email', f: (u) => u.email }, { h: 'Papel', f: (u) => R.ROLES.find((r) => r.id === u.role).label }, { h: 'MFA', f: () => tone('Ativo', 'success', 'i-shield') }, { h: 'Último acesso', f: (u, i) => '09/12/2026' }, { h: 'Estado', f: () => tone('Ativo', 'success', 'i-check') }], R.users, { label: 'Utilizadores' }),
      'Papéis e permissões': `<p class="muted">Excerto de ACCESS_CONTROL_MATRIX.md, secção 4. V ver, C criar, E editar, A aprovar, X exportar, R revelar; c carteira, * todos.</p>${table([{ h: 'Módulo', f: (r) => r[0] }].concat(['SG', 'CC', 'TC', 'AF', 'AD', 'AU'].map((k, i) => ({ h: k, f: (r) => r[i + 1] }))), [['M04 Cofre de acessos', 'V m*, A, R c', 'V m c, C E c, R c', 'V m c, R c', '-', 'V m*, break-glass', 'V m*'], ['M05 Mapa mensal', 'V E A X*', 'V E A X c', 'V E X c (até Pronta)', 'V*', 'V*', 'V X*'], ['M09 Fecho mensal', 'V A*, reabrir', 'V E A c', 'V E c', 'V*', 'V*', 'V*'], ['M11 Honorários', 'V C E A X*', 'V c', '-', 'V C E X*', 'V*', 'V X*'], ['M16 Rentabilidade', 'V X*', 'V c', '-', 'V X*', 'V*', 'V*']], { sticky: true, label: 'Matriz de permissões' })}`,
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
    const ro = !['SG', 'AD'].includes(app.role);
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
    const row = R.getMonth(2026, 10)[0]; const reqs = R.requests.slice(0, 2);
    return page('Olá, bem-vindo ao seu portal', 'Resumo de novembro de 2026. Só vê dados da sua empresa.', '',
      `<div class="grid g-3">${panel('O que precisamos de si', `<ul class="checklist">${reqs.map((r) => `<li>${tone('Por entregar', 'warning', 'st-ad')}<span>${esc(r.title)}<br><span class="muted" style="font-size:12px">até ${fmtD(r.due)}</span></span></li>`).join('')}</ul>${link('#/s29-portal-documentos', 'Enviar documentos', 'btn-primary mt-4')}`)}
      ${panel('Obrigações do mês', `<ul class="checklist">${R.OBLIGATIONS.filter((o) => row.cells[o.id].st !== 'na' && o.id !== 'fecho').map((o) => { const v = clientView(row.cells[o.id].st); return `<li><span style="flex:1">${esc(o.short)}</span>${tone(v[0], v[1], v[2])}</li>`; }).join('')}</ul>`)}
      ${panel('Conta corrente', `<p style="font-size:24px;font-weight:600;margin:0">${eur(PC().debt)}</p><p class="muted">em dívida (fictício)</p>${link('#/s30-portal-obrigacoes', 'Ver pagamentos')}`)}</div>`);
  };
  S['s29-portal-documentos'] = () => page('Documentos e pedidos', 'Envie os documentos pedidos pelo gabinete. Os ficheiros ficam no arquivo do período.', '',
    `<div class="grid g-main-side"><div class="grid">${panel('Pedidos abertos', `<ul class="checklist">${['Extratos bancários de novembro', 'Faturas de compra de novembro'].map((t, i) => `<li>${i ? tone('Por entregar', 'warning', 'st-ad') : tone('Entregue parcialmente', 'info', 'st-ex')}<span>${t}</span><span class="spacer"></span><span class="muted" style="font-size:12px">até 15/12/2026</span></li>`).join('')}</ul>`)}
      <div class="dropzone" id="dz"><p>${ic('i-upload', 'i-lg')}</p><p><strong>Arraste ficheiros para aqui</strong> ou</p><label class="btn btn-primary" for="dz-in">Escolher ficheiros</label><input type="file" id="dz-in" multiple class="sr-only" data-action="upload"><p class="muted mt-2" style="font-size:12px">PDF, JPG, PNG, XLSX ou XML até 20 MB [Proposta]. Nada é enviado neste protótipo.</p></div><div id="up-list"></div></div>
      ${panel('Enviados recentemente', `<ul class="checklist">${R.docs.slice(0, 5).map((d) => `<li>${ic('i-file', 'i-sm')}<span style="min-width:0;overflow:hidden;text-overflow:ellipsis">${esc(d.name)}</span><span class="spacer"></span>${tone(d.status, d.status === 'Validado' ? 'success' : 'neutral')}</li>`).join('')}</ul>`)}</div>`);
  S['s30-portal-obrigacoes'] = () => {
    const row = R.getMonth(2026, 10)[0];
    return page('Obrigações e pagamentos', 'Estado simplificado das suas obrigações e guias de pagamento. Os estados internos do gabinete não são mostrados.', '',
      `${table([{ h: 'Obrigação', f: (o) => esc(o.name) }, { h: 'Prazo legal', f: (o) => fmtD(row.cells[o.id].due) }, { h: 'Estado', f: (o) => { const v = clientView(row.cells[o.id].st); return tone(v[0], v[1], v[2]); } }, { h: 'Guia de pagamento', f: (o) => (o.phases.includes('pag') ? btn('Descarregar guia', { cls: 'btn-sm', icon: 'i-download', action: 'toast', attrs: 'data-msg="Guia fictícia (simulação)."' }) : '<span class="muted">Sem pagamento</span>') }], R.OBLIGATIONS.filter((o) => row.cells[o.id].st !== 'na' && o.id !== 'fecho'), { label: 'Obrigações' })}
      <p class="mt-4">${link('#/s31-portal-honorarios', 'Ver honorários do gabinete', 'btn')}</p>`);
  };
  S['s31-portal-honorarios'] = () => {
    const mine = R.fees.filter((f) => f.client === PC().id);
    return page('Honorários', 'Documentos de honorários do gabinete e estado de pagamento. As faturas são emitidas no software certificado do gabinete.', '',
      panel('Honorários do gabinete', table([{ h: 'Documento', f: (f) => esc(f.doc) }, { h: 'Período', f: (f) => f.period }, { h: 'Valor', f: (f) => eur(f.value), cls: 'num' }, { h: 'Vencimento', f: (f) => fmtD(f.due) }, { h: 'Estado', f: (f) => (f.paid ? tone('Pago', 'success', 'i-check') : tone('Por pagar', 'warning', 'st-ad')) }], mine.length ? mine : R.fees.slice(0, 1), { label: 'Honorários' }), '', true));
  };
  S['s32-portal-comunicacoes'] = () => page('Mensagens', 'Conversa com a equipa do gabinete. Não envie senhas por mensagem.', '',
    `<div class="panel" style="max-width:760px"><div class="panel-body" id="thread" aria-live="polite">
      <div class="msg them">Bom dia. Já conseguimos fechar outubro. Falta apenas o extrato do segundo banco de novembro.<div class="m-meta">Tiago Freitas (fictício), 02/12/2026 09:40</div></div>
      <div class="msg me">Bom dia, envio hoje à tarde pelo portal.<div class="m-meta">Contacto principal (fictício), 02/12/2026 10:05</div></div>
      <div class="msg them">Obrigado. A guia de IVA fica disponível em Obrigações e pagamentos.<div class="m-meta">Tiago Freitas (fictício), 05/12/2026 15:12</div></div>
    </div><form data-form="msg" class="drawer-foot" style="justify-content:stretch"><label for="msg-in" class="sr-only">Mensagem</label><input class="input" id="msg-in" style="flex:1" placeholder="Escreva uma mensagem" autocomplete="off"><button type="submit" class="btn btn-primary">Enviar</button></form></div>`);

  /* ---------- Página de estados e índice ---------- */
  S['estados'] = () => page('Estados de sistema', 'Os 8 padrões de estado usados em todos os ecrãs (DESIGN_SYSTEM.md, secção 5).', '',
    `<div class="grid g-2">${['loading', 'empty', 'error', 'denied', 'confirm', 'success', 'unavailable', 'expired'].map((k, i) => panel(['1. A carregar', '2. Vazio', '3. Erro', '4. Sem permissões', '5. Confirmação', '6. Sucesso', '7. Dados indisponíveis', '8. Sessão expirada'][i], k === 'confirm' ? stateBox('confirm', { actions: `${btn('Cancelar')}${btn('Reabrir novembro de Padaria Lumivale', { cls: 'btn-danger', action: 'demo-confirm' })}` }) : stateBox(k))).join('')}</div>`);
  const SCREENS = [
    ['Autenticação', [['s01-login', 'Iniciar sessão'], ['s01-login?passo=mfa', 'Verificação em dois passos'], ['s02-recuperacao-acesso', 'Recuperar acesso']]],
    ['Operação', [['s03-dashboard', 'Painel'], ['s08-mapa-mensal', 'Mapa mensal de obrigações'], ['s09-detalhe-obrigacao', 'Detalhe da obrigação'], ['s10-calendario-fiscal', 'Calendário fiscal'], ['s11-tarefas-lista', 'Tarefas em lista'], ['s12-tarefas-kanban', 'Tarefas em Kanban'], ['s13-detalhe-tarefa', 'Detalhe de tarefa'], ['s22-equipa', 'Equipa e carga'], ['s14-fecho-mensal', 'Fecho mensal']]],
    ['Clientes', [['s04-clientes', 'Clientes'], ['s05-novo-cliente', 'Novo cliente e onboarding'], ['s06-ficha-cliente', 'Ficha 360 do cliente'], ['s07-cofre-acessos', 'Cofre de acessos'], ['s07-cofre-acessos?pedido=1', 'Pedido de acesso'], ['s17-documentos', 'Documentos'], ['s18-pedidos-documentos', 'Pedidos de documentos'], ['s21-leads', 'Leads e onboarding']]],
    ['Financeiro', [['s15-contratos', 'Contratos e avenças'], ['s16-honorarios', 'Honorários e cobranças'], ['s19-registo-horas', 'Registo de horas'], ['s20-rentabilidade', 'Rentabilidade']]],
    ['Gestão e sistema', [['s27-configuracoes?sec=regras', 'Motor de obrigações'], ['s23-permissoes', 'Equipa e permissões'], ['s24-relatorios', 'Relatórios'], ['s25-auditoria', 'Auditoria'], ['s26-integracoes', 'Integrações'], ['s27-configuracoes', 'Configurações']]],
    ['Portal do cliente', [['s28-portal-dashboard', 'Início do portal'], ['s29-portal-documentos', 'Documentos e pedidos'], ['s30-portal-obrigacoes', 'Obrigações e pagamentos'], ['s31-portal-honorarios', 'Honorários'], ['s32-portal-comunicacoes', 'Mensagens']]],
    ['Referência', [['navegacao', 'Mapa de navegação e correspondência S01 a S32'], ['guia-estilo', 'Guia de estilo e componentes'], ['estados', 'Estados de sistema']]]
  ];
  const TITLES = {}; SCREENS.forEach((g) => g[1].forEach((s) => (TITLES[s[0]] = s[1])));
  S['index'] = () => `<main id="conteudo" class="content" style="max-width:1100px;margin:0 auto"><div class="page-head"><div class="titles"><img src="assets/logo-razao-dinamica-colorida.png" alt="Razão Dinâmica" style="height:72px;border-radius:4px;margin-bottom:8px"><h1 tabindex="-1" id="ptitle">Protótipo do ERP: índice de ecrãs</h1><div class="sub">32 ecrãs (S01 a S32) e a página de estados. Navegação por hash; sem servidor e sem rede. Abra o mapa mensal para o fluxo principal.</div></div><div class="actions">${link('#/s08-mapa-mensal', 'Abrir mapa mensal', 'btn-primary', 'i-map')}</div></div>
    <div class="idx">${SCREENS.map((g) => `<section><h2>${g[0]}</h2><ol>${g[1].map((s) => `<li><a href="#/${s[0]}"><span class="sid">${s[0].startsWith('s') ? s[0].slice(0, 3).toUpperCase() : ''}</span>${esc(s[1])}</a></li>`).join('')}</ol></section>`).join('')}</div>
    <p class="muted" style="font-size:12px">Use "Ver como" na barra superior para simular papéis (SG, CC, TC, AF, AD, AU) e ver o menu e as permissões a mudar.</p></main>`;


  /* ---------- Referência: mapa de navegação (entregável 1) ---------- */
  const SMAP = [
    ['Operação fiscal', 'O que exige ação este mês', [
      ['S03', 's03-dashboard', 'Painel', 'Mantido. Indicadores ligam ao mapa, pedidos e honorários já filtrados.'],
      ['S08', 's08-mapa-mensal', 'Mapa mensal', 'Mantido. Mês e filtros ficam guardados ao navegar.'],
      ['S09', 's09-detalhe-obrigacao', 'Detalhe da obrigação', 'Aberto a partir de uma célula; «Voltar ao mapa» repõe mês e filtros.'],
      ['S10', 's10-calendario-fiscal', 'Calendário fiscal', 'Mantido.'],
      ['S11', 's11-tarefas-lista', 'Tarefas (lista)', 'Mesmo item de menu que S12: alternância Lista e Quadro.'],
      ['S12', 's12-tarefas-kanban', 'Tarefas (Kanban)', 'Vista alternativa de S11.'],
      ['S13', 's13-detalhe-tarefa', 'Detalhe de tarefa', 'Aberto a partir de S11 ou S12.'],
      ['S14', 's14-fecho-mensal', 'Fecho mensal', 'Mantido; também acessível pelo separador do cliente.']]],
    ['Clientes e documentos', 'Tudo o que pertence a um cliente', [
      ['S04', 's04-clientes', 'Lista de clientes', 'Mantido. Porta de entrada para a ficha.'],
      ['S05', 's05-novo-cliente', 'Novo cliente', 'Botão de S04 e destino de «Converter lead» em S21.'],
      ['S06', 's06-ficha-cliente?id=C002', 'Ficha do cliente', 'Os 13 separadores concentram S07 (Acessos), S14 (Fecho), S17 (Documentos), S18 (Pedidos), S15 e S16 (Contratos e Honorários) e S19 (Horas), filtrados por cliente.'],
      ['S07', 's07-cofre-acessos', 'Cofre de acessos', 'Vista global no menu; vista por cliente no separador Acessos.'],
      ['S17', 's17-documentos', 'Gestão documental', 'Vista global no menu; vista por cliente no separador Documentos.'],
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
      ['S01', 's01-login', 'Iniciar sessão', 'Mantido.'], ['S02', 's02-recuperacao-acesso', 'Recuperar acesso', 'Mantido.']]],
    ['Portal do cliente', 'Área própria, sem menu do gabinete', [
      ['S28', 's28-portal-dashboard', 'Início', 'Linguagem simples: «O que precisamos de si».'],
      ['S29', 's29-portal-documentos', 'Documentos e pedidos', 'Entrega de documentos em resposta a um pedido.'],
      ['S30', 's30-portal-obrigacoes', 'Obrigações e pagamentos', 'Nunca mostra notas internas.'],
      ['S31', 's31-portal-honorarios', 'Honorários', 'Por validar: acesso de utilizadores PU.'],
      ['S32', 's32-portal-comunicacoes', 'Comunicações', 'Aviso fixo: não enviar senhas por mensagem.']]]
  ];
  const JOURNEYS = [
    ['Atenção do dia', ['#/s03-dashboard', 'Painel'], ['#/s08-mapa-mensal?st=at', 'Mapa mensal (atrasos)'], ['#/s09-detalhe-obrigacao?c=C002&o=ivad', 'Detalhe da obrigação']],
    ['Encontrar um cliente', ['#/s04-clientes', 'Lista'], ['#/s06-ficha-cliente?id=C002', 'Ficha'], ['#/s17-documentos', 'Documentos']],
    ['Trabalho da equipa', ['#/s11-tarefas-lista', 'Tarefas'], ['#/s12-tarefas-kanban', 'Kanban'], ['#/s13-detalhe-tarefa?id=T01', 'Detalhe']],
    ['Cliente externo', ['#/s28-portal-dashboard', 'Portal'], ['#/s29-portal-documentos', 'Pedido'], ['#/s29-portal-documentos', 'Entrega']]
  ];
  S['navegacao'] = () => page('Mapa de navegação', 'Quatro grupos no menu do gabinete, portal separado, correspondência das 32 telas originais com o mockup. Estado: Proposto.', '',
    `<div class="panel mt-0"><div class="panel-head"><h2>Percursos principais</h2></div><div class="panel-body"><ul class="journeys">${JOURNEYS.map((j) => `<li><strong>${j[0]}</strong><span class="steps">${j.slice(1).map((x) => `<a href="${x[0]}">${x[1]}</a>`).join(`<span aria-hidden="true">${ic('i-right', 'i-sm')}</span>`)}</span></li>`).join('')}</ul></div></div>
    <div class="grid g-2 mt-4">${SMAP.map((g) => panel(g[0], `<p class="muted" style="margin-top:0">${g[1]}</p>` + table([{ h: 'ID', f: (x) => `<strong>${x[0]}</strong>`, cls: 'nowrap' }, { h: 'Ecrã', f: (x) => `<a href="#/${x[1]}">${esc(x[2])}</a>` }, { h: 'Onde ficou a funcionalidade', f: (x) => esc(x[3]) }], g[2], { label: g[0] }), '', true)).join('')}</div>
    <p class="muted mt-4" style="font-size:12px">Fusões: S11, S12 e S13 partilham um item de menu; S07, S14, S15, S16, S17, S18 e S19 existem também como separadores da ficha S06. Nenhuma funcionalidade foi removida. Itens «Por validar» dependem de decisão do Luiz.</p>`);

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
    const q = {}; (qs || '').split('&').filter(Boolean).forEach((p) => { const [k, v] = p.split('='); q[k] = decodeURIComponent(v || ''); });
    return { slug: path || 'index', q };
  }
  function crumbsFor(slug, q) {
    const base = [['Razão Dinâmica', '#/s03-dashboard']];
    if (slug === 's06-ficha-cliente') return base.concat([['Clientes', '#/s04-clientes'], [(C(q.id) || R.clients[1]).name]]);
    if (slug === 's09-detalhe-obrigacao') return base.concat([['Mapa mensal', '#/s08-mapa-mensal'], ['Detalhe da obrigação']]);
    if (slug === 's05-novo-cliente') return base.concat([['Clientes', '#/s04-clientes'], ['Novo cliente']]);
    if (slug === 's13-detalhe-tarefa') return base.concat([['Tarefas', '#/s12-tarefas-kanban'], ['Detalhe de tarefa']]);
    if (slug === 's07-cofre-acessos?pedido=1') return base.concat([['Cofre de acessos', '#/s07-cofre-acessos'], ['Pedido de acesso']]);
    return base.concat([[TITLES[slug] || slug]]);
  }
  function render() {
    closePop(); closeLayer(true);
    const { slug, q } = parse();
    const fn = S[slug];
    const root = $('#app');
    if (!fn) { root.innerHTML = `<main id="conteudo" class="content">${stateBox('empty', { title: 'Ecrã não encontrado', text: 'O endereço não corresponde a nenhum ecrã do protótipo.', actions: link('#/', 'Ir para o índice', 'btn-primary') })}</main>`; return; }
    if (slug === 'index') root.innerHTML = fn(q);
    else if (/^s0[1-2]-/.test(slug)) root.innerHTML = fn(q);
    else if (/^s(2[89]|3[0-2])-/.test(slug)) root.innerHTML = portal(slug, fn(q));
    else root.innerHTML = shell(slug, crumbsFor(slug, q), () => fn(q), slug === 's08-mapa-mensal');
    document.documentElement.dataset.density = app.density;
    document.title = (TITLES[slug] || 'Índice') + ' | Razão Dinâmica ERP (protótipo)';
    if (slug === 's08-mapa-mensal' && allowed(slug)) renderMap();
    if (slug === 's04-clientes' && allowed(slug)) clientsTable();
    if (slug === 's05-novo-cliente' && wizStep === 2) wizPreview();
    const t = $('#ptitle'); if (t && app.navigated) t.focus({ preventScroll: true });
    app.navigated = true;
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', () => { wizStep = /s06/.test(location.hash) ? wizStep : 1; revStep = /s16/.test(location.hash) ? revStep : 1; render(); });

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
      case 'nav-open': $('#sidebar').classList.add('open'); $('#layer').innerHTML = '<div class="scrim" data-action="nav-close"></div>'; $('#sidebar a, #sidebar button').focus(); break;
      case 'nav-close': $('#sidebar').classList.remove('open'); $('#layer').innerHTML = ''; $('.menu-btn').focus(); break;
      case 'cmdk': openCmdk(); break;
      case 'month': { const d = new Date(f.y, f.m + +a.dataset.d, 1); f.y = d.getFullYear(); f.m = d.getMonth(); f.sel.clear(); $('.m-label').textContent = MONTHS[f.m] + ' ' + f.y; renderMap(); break; }
      case 'map-st': f.st = f.st === a.dataset.st ? null : a.dataset.st; renderMap(); { const b = $(`[data-action="map-st"][data-st="${a.dataset.st}"]`); if (b) b.focus(); } break;
      case 'clear-filters': Object.assign(f, { q: '', owner: '', regime: '', st: null, risk: false }); Object.assign(app.clients, { q: '', status: '', owner: '', page: 1 }); render(); break;
      case 'sel-all': { const rows = mapRows(); if (a.checked) rows.forEach((r) => f.sel.add(r.client.id)); else rows.forEach((r) => f.sel.delete(r.client.id)); renderMap(); $('[data-action="sel-all"]').focus(); break; }
      case 'sel-row': if (a.checked) f.sel.add(a.dataset.id); else f.sel.delete(a.dataset.id); a.closest('tr').setAttribute('aria-selected', a.checked); renderBulk(); break;
      case 'bulk-clear': f.sel.clear(); renderMap(); break;
      case 'bulk-apply': {
        const oid = $('#b-ob').value, st = $('#b-st').value, ev = $('#b-ev').value.trim();
        if (st === 'su' && !ev) { $('#b-ev').setAttribute('aria-invalid', 'true'); $('#b-ev').focus(); toast('A passagem a Submetida em lote exige evidência (nome do comprovativo ou lote).', { error: true }); break; }
        const rows = R.getMonth(f.y, f.m).filter((r) => f.sel.has(r.client.id));
        let ok = 0, skip = 0; const undos = [];
        rows.forEach((r) => { const cur = r.cells[oid].st; if (cur === 'na' || !(R.TRANSITIONS[cur] || []).includes(st)) { skip++; return; } undos.push(setCell(r.client.id, oid, st, ev ? ev + ' (' + r.client.id + ')' : null)); ok++; });
        const doApply = () => { f.sel.clear(); renderMap(); toast(`${OB(oid).short}: ${ok} ${ok === 1 ? 'célula atualizada' : 'células atualizadas'} para ${ST(st).label}. ${skip ? skip + ' ignoradas (não aplicável ou transição não permitida).' : ''}`, { undo: ok ? () => { undos.forEach((u) => u()); renderMap(); } : null }); };
        if (ok >= 5) confirmModal('Confirmar atualização em lote', `Vai alterar ${ok} células de ${OB(oid).short} para "${ST(st).label}" em ${MONTHS[f.m]} ${f.y}. ${skip} serão ignoradas. A ação fica no histórico de cada célula.`, `Atualizar ${ok} células`, doApply);
        else if (!ok) { undos.forEach((u) => u()); toast(`Nenhuma célula pode passar a ${ST(st).label} a partir do estado atual.`, { error: true }); }
        else doApply();
        if (ok >= 5) { app.pendingUndo = undos; $('#layer .btn:not(.btn-primary)') && $$('#layer [data-action="close-layer"]').forEach((b) => b.addEventListener('click', () => undos.forEach((u) => u()), { once: true })); }
        break;
      }
      case 'map-cols': openLayer('modal', 'Colunas visíveis', `<fieldset style="border:0;padding:0;margin:0"><legend class="sr-only">Obrigações</legend>${R.OBLIGATIONS.map((o) => `<label class="check" style="display:flex;margin:6px 0"><input type="checkbox" data-col="${o.id}" ${f.hidden.has(o.id) ? '' : 'checked'}> ${esc(o.name)} <span class="muted">(${o.ref})</span></label>`).join('')}</fieldset><p class="muted" style="font-size:12px">A configuração fica guardada por utilizador [Proposta].</p>`, `${btn('Fechar', { action: 'close-layer' })}${btn('Aplicar', { cls: 'btn-primary', action: 'cols-apply' })}`); break;
      case 'cols-apply': $$('[data-col]').forEach((c) => (c.checked ? f.hidden.delete(c.dataset.col) : f.hidden.add(c.dataset.col))); closeLayer(); renderMap(); break;
      case 'density': app.density = app.density === 'compact' ? 'normal' : 'compact'; render(); break;
      case 'page': app.clients.page = +a.dataset.page; clientsTable(); break;
      case 'import': openLayer('modal', 'Importar clientes de Excel', `<ol style="padding-left:18px;font-size:13px"><li>Descarregue o modelo com as colunas esperadas.</li><li>Carregue o ficheiro. Validamos NIF, CAE e duplicados antes de gravar.</li><li>Reveja o relatório de erros e confirme.</li></ol><div class="dropzone">${ic('i-upload', 'i-lg')}<p>Arraste o ficheiro .xlsx</p></div><div class="alert a-warn mt-4">${ic('i-alert')}<p>Os ficheiros Excel reais não estão disponíveis; o mapeamento de colunas está em EXCEL_FIELD_MAPPING.md.</p></div>`, `${btn('Cancelar', { action: 'close-layer' })}${btn('Validar ficheiro', { cls: 'btn-primary', action: 'toast', attrs: 'data-msg="Validação simulada: 0 erros."' })}`); break;
      case 'wiz-next': wizStep = Math.min(6, wizStep + 1); render(); break;
      case 'wiz-prev': wizStep = Math.max(1, wizStep - 1); render(); break;
      case 'wiz-done': wizStep = 1; toast('Cliente Estúdio Corvalinho, Lda criado em onboarding (simulação).'); location.hash = '#/s06-ficha-cliente?id=C039'; break;
      case 'ficha-tab': fichaTab = a.dataset.tab; render(); { const t = $(`[data-tab="${fichaTab}"]`); if (t) t.focus(); } break;
      case 'task-view': location.hash = a.dataset.v === 'Lista' ? '#/s11-tarefas-lista' : '#/s12-tarefas-kanban'; break;
      case 'team-tab': teamTab = a.dataset.tab; render(); { const t = $(`[data-tab="${teamTab}"]`); if (t) t.focus(); } break;
      case 'new-task': openLayer('drawer', 'Nova tarefa', `<div class="field"><label for="nt1">Título</label><input class="input" id="nt1"></div><div class="field"><label for="nt2">Cliente</label><select class="select" id="nt2">${R.clients.slice(0, 10).map((c) => `<option>${esc(c.name)}</option>`).join('')}</select></div><div class="field"><label for="nt3">Recorrência</label><select class="select" id="nt3"><option>Sem recorrência</option><option>Mensal, copia o último período do cliente</option><option>Trimestral</option></select></div><div class="field"><label for="nt4">Depende de</label><select class="select" id="nt4"><option>Nenhuma</option><option>Reconciliação bancária</option></select></div>`, `${btn('Cancelar', { action: 'close-layer' })}${btn('Criar tarefa', { cls: 'btn-primary', action: 'create-task' })}`); break;
      case 'create-task': { const t = $('#nt1'); if (!t.value.trim()) { t.setAttribute('aria-invalid', 'true'); t.focus(); toast('Indique o título da tarefa.', { error: true }); break; } closeLayer(); toast('Tarefa criada (simulação).'); break; }
      case 'approve-close': confirmModal('Aprovar fecho de novembro', `Ao aprovar, o período de ${C(a.dataset.id).name} fica bloqueado para edição. A reabertura exige motivo e aprovação do sócio-gestor.`, 'Aprovar fecho', () => { closeState[a.dataset.id] = 'Aprovado'; render(); toast('Fecho de novembro aprovado.'); }); break;
      case 'reopen': openLayer('modal', 'Reabrir período', `<p>Reabrir novembro de ${esc(C(a.dataset.id).name)} desbloqueia a edição e notifica o sócio-gestor.</p><div class="field"><label for="ro-m">Motivo (obrigatório)</label><textarea class="input" id="ro-m"></textarea></div>`, `${btn('Cancelar', { action: 'close-layer' })}${btn('Reabrir novembro', { cls: 'btn-danger', action: 'reopen-ok', attrs: `data-id="${a.dataset.id}"` })}`); break;
      case 'reopen-ok': { const m = $('#ro-m'); if (!m.value.trim()) { m.setAttribute('aria-invalid', 'true'); m.focus(); toast('Indique o motivo da reabertura.', { error: true }); break; } closeState[a.dataset.id] = 'Reaberto'; closeLayer(); render(); toast('Período reaberto. Motivo registado na auditoria.'); break; }
      case 'rev-next': revStep = Math.min(4, revStep + 1); render(); break;
      case 'rev-prev': revStep = Math.max(1, revStep - 1); render(); break;
      case 'rev-approval': toast('Pedido de acesso temporário enviado ao sócio-gestor (simulação).'); location.hash = '#/s23-permissoes'; teamTab = 'Acessos temporários'; break;
      case 'pay': openLayer('modal', 'Registar recebimento', `<div class="field"><label for="py1">Valor recebido</label><input class="input" id="py1" value="${eur(R.fees.find((x) => x.id === a.dataset.id).value)}"></div><div class="field"><label for="py2">Data</label><input class="input" type="date" id="py2" value="2026-12-09"></div><div class="field"><label for="py3">Referência do recibo no software certificado</label><input class="input" id="py3" placeholder="ex.: RC 2026/..."></div>`, `${btn('Cancelar', { action: 'close-layer' })}${btn('Registar recebimento', { cls: 'btn-primary', action: 'pay-ok', attrs: `data-id="${a.dataset.id}"` })}`); break;
      case 'pay-ok': R.fees.find((x) => x.id === a.dataset.id).paid = true; closeLayer(); render(); toast('Recebimento registado.'); break;
      case 'remind': confirmModal('Enviar lembrete de pagamento', `Vai enviar um email ao contacto financeiro de ${C(R.fees.find((x) => x.id === a.dataset.id).client).name}.`, 'Enviar lembrete', () => toast('Lembrete enviado (simulação).')); break;
      case 'new-request': openNewRequest(); break;
      case 'send-request': closeLayer(); toast('Pedido enviado ao cliente (simulação).'); break;
      case 'convert': confirmModal('Converter lead em cliente', 'A lead passa a cliente em onboarding e abre o assistente com os dados já preenchidos.', 'Converter e abrir onboarding', () => { wizStep = 1; location.hash = '#/s05-novo-cliente'; }); break;
      case 'rule-versions': { const o = OB(a.dataset.id); openLayer('drawer', 'Versões: ' + o.name, `${timeline([['v2 em vigor desde 01/01/2026, validada por Inês Barros (CC)', 'Proposta por Rui Carvalho', '12/12/2025'], ['v1 de 01/01/2025 a 31/12/2025', 'Migração inicial', '05/01/2025']])}<div class="alert a-info mt-4">${ic('i-info')}<p>Alterar uma regra cria nova versão com data de vigência; obrigações já geradas não mudam.</p></div>`); break; }
      case 'doc-versions': openLayer('drawer', 'Versões do documento', `<p style="word-break:break-all">${esc(a.dataset.name)}</p>${timeline([['Versão 2 carregada', 'Portal do cliente', '08/12/2026 14:02'], ['Versão 1 substituída', 'Sofia Neves', '03/12/2026 10:15']])}`); break;
      case 'demo-confirm': toast('Confirmação de exemplo.'); break;
      default: break;
    }
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-action="role"]')) { app.role = t.value; render(); toast('A ver como ' + R.ROLES.find((r) => r.id === app.role).label + '.'); const s = $('[data-action="role"]'); if (s) s.focus(); return; }
    if (t.matches('[data-map]')) { const k = t.dataset.map; app.map[k] = t.type === 'checkbox' ? t.checked : t.value; renderMap(); }
    if (t.matches('[data-cl]')) { app.clients[t.dataset.cl] = t.value; app.clients.page = 1; clientsTable(); }
    if (t.matches('[data-action="wiz-preview"]')) wizPreview();
    if (t.matches('[data-action="upload"]')) { const names = Array.from(t.files).map((f) => f.name); $('#up-list').innerHTML = `<div class="alert a-success mt-2">${ic('i-check')}<p>${names.length} ficheiro(s) prontos: ${esc(names.join(', '))}. Envio simulado.</p></div>`; }
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.matches('[data-map="q"]')) { app.map.q = t.value; renderMap(); }
    if (t.matches('[data-cl="q"]')) { app.clients.q = t.value; app.clients.page = 1; clientsTable(); }
    if (t.matches('[data-action="wiz-preview"]')) wizPreview();
    if (t.closest('.otp') && t.value) { const n = t.nextElementSibling; if (n) n.focus(); }
  });
  document.addEventListener('submit', (e) => {
    const f = e.target.dataset.form; if (!f) return; e.preventDefault();
    if (f === 'login') {
      const em = $('#em'), pw = $('#pw'); const bad = [];
      const v1 = /.+@.+\..+/.test(em.value); em.setAttribute('aria-invalid', !v1); $('#em-err').hidden = v1; if (!v1) bad.push(em);
      const v2 = !!pw.value; pw.setAttribute('aria-invalid', !v2); $('#pw-err').hidden = v2; if (!v2) bad.push(pw);
      if (bad.length) { bad[0].focus(); return; }
      location.hash = '#/s01-login?passo=mfa';
    }
    if (f === 'mfa') { const code = $$('.otp input').map((i) => i.value).join(''); if (!/^\d{6}$/.test(code)) { $('#otp-err').hidden = false; $('.otp input').focus(); return; } location.hash = '#/s03-dashboard'; }
    if (f === 'recover') { $('#recover-ok').hidden = false; $('#recover-ok').focus && $('#recover-ok').setAttribute('tabindex', '-1'); $('#recover-ok').focus(); }
    if (f === 'msg') { const i = $('#msg-in'); if (!i.value.trim()) return; if (/senha|password|pwd/i.test(i.value)) { toast('A mensagem parece conter uma senha. Não envie credenciais por mensagem.', { error: true }); return; } $('#thread').insertAdjacentHTML('beforeend', `<div class="msg me">${esc(i.value)}<div class="m-meta">Contacto principal (fictício), agora</div></div>`); i.value = ''; }
  });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmdk(); return; }
    if (e.key === 'Escape') { if (app.pop) { closePop(true); return; } if ($('#sidebar.open')) { $('#sidebar').classList.remove('open'); $('#layer').innerHTML = ''; return; } closeLayer(); return; }
    if (e.key === 'Backspace' && e.target.closest('.otp') && !e.target.value) { const p = e.target.previousElementSibling; if (p) p.focus(); }
    const cb = e.target.closest && e.target.closest('.cellbtn');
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
    closeLayer(true); app.lastFocus = document.activeElement;
    const items = SCREENS.flatMap((g) => g[1].map((s) => ({ label: s[1], grp: g[0], href: '#/' + s[0] }))).concat(R.clients.map((c) => ({ label: c.name, grp: 'Cliente ' + c.id, href: '#/s06-ficha-cliente?id=' + c.id })));
    $('#layer').innerHTML = `<div class="scrim" data-action="close-layer"></div><div class="cmdk" role="dialog" aria-modal="true" aria-label="Procurar"><input type="text" role="combobox" aria-expanded="true" aria-controls="cmdk-list" aria-autocomplete="list" placeholder="Procurar ecrã ou cliente" aria-label="Procurar ecrã ou cliente"><ul id="cmdk-list" role="listbox"></ul><div class="cmdk-foot">Setas para escolher, Enter para abrir, Esc para fechar</div></div>`;
    const inp = $('.cmdk input'); const ul = $('#cmdk-list'); let sel = 0; let cur = [];
    const draw = () => {
      const q = inp.value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      cur = items.filter((i) => i.label.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q)).slice(0, 12);
      sel = Math.min(sel, Math.max(0, cur.length - 1));
      ul.innerHTML = cur.length ? cur.map((i, k) => `<li role="option" id="ck-${k}" aria-selected="${k === sel}" data-href="${i.href}">${esc(i.label)}<span class="grp">${esc(i.grp)}</span></li>`).join('') : '<li role="option" aria-disabled="true">Sem resultados</li>';
      inp.setAttribute('aria-activedescendant', cur.length ? 'ck-' + sel : '');
    };
    draw(); inp.focus();
    inp.addEventListener('input', () => { sel = 0; draw(); });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(cur.length - 1, sel + 1); draw(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
      if (e.key === 'Enter' && cur[sel]) { location.hash = cur[sel].href; closeLayer(true); }
    });
    ul.addEventListener('click', (e) => { const li = e.target.closest('[data-href]'); if (li) { location.hash = li.dataset.href; closeLayer(true); } });
  }

  render();
})();
