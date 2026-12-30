// Peças comuns dos mockups RD-UX-10: ícones, estrutura (barra lateral, topo), selos de estado.
// Só dados fictícios. Gera HTML estático; nada aqui é carregado pela aplicação.

const P = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M16 3.5a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"/>',
  table: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  cog: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  chevD: '<path d="m6 9 6 6 6-6"/>', chevU: '<path d="m18 15-6-6-6 6"/>', chevL: '<path d="m15 18-6-6 6-6"/>', chevR: '<path d="m9 18 6-6-6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M17 6l3 3M14 9l2 2"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  checkC: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  dashed: '<circle cx="12" cy="12" r="8" stroke-dasharray="3.2 3.2"/>',
  half: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
  flag: '<path d="M4 22V4M4 4h12l-2 4 2 4H4"/>',
  send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  timer: '<circle cx="12" cy="14" r="8"/><path d="M12 10v4M10 2h4"/>',
  hourglass: '<path d="M6 2h12M6 22h12M7 2v3a5 5 0 0 0 10 0V2M7 22v-3a5 5 0 0 1 10 0v3"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="1"/><path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
  msg: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  cols: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18"/>',
  filter: '<path d="M3 4h18l-7 8v6l-4 2v-8z"/>',
  more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  play: '<path d="m6 3 14 9-14 9z"/>',
  euro: '<path d="M4 10h12M4 14h9M19 6a7.7 7.7 0 0 0-5.2-2A7.9 7.9 0 0 0 6 12a7.9 7.9 0 0 0 7.8 8 7.7 7.7 0 0 0 5.2-2"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  folder: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
  pip: '<rect x="2" y="4" width="20" height="16" rx="2"/><rect x="12" y="12" width="8" height="6" rx="1"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  move: '<path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/>',
  minus: '<path d="M5 12h14"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  ext: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-1"/>'
};
export const ic = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;

// Estados (backoffice/data.js). "Com impedimento" (CI) cobre todos os tipos; "Não aplicável" (NA) é à parte; "Em atraso" (EA) é derivado.
export const ESTADOS = {
  na: ['NA', 'Não aplicável', 'ban'], pe: ['PE', 'Pendente', 'dashed'], ci: ['CI', 'Com impedimento', 'hourglass'],
  ex: ['EX', 'Em execução', 'half'], rv: ['RV', 'Em revisão', 'eye'], ps: ['PS', 'Pronta para submissão', 'flag'],
  su: ['SU', 'Submetida', 'send'], ok: ['OK', 'Concluída', 'checkC'], at: ['EA', 'Em atraso', 'timer']
};
export const st = (k, txt) => `<span class="st st-${k}">${ic(ESTADOS[k][2])}${txt || ESTADOS[k][1]}</span>`;
// Obrigação vencida: um só selo "Em atraso · trabalho: <etapa>", igual na Ficha, no Mapa e no Detalhe.
export const atraso = (etapa) => `<span class="st st-at">${ic('timer')}Em atraso<span class="trab">trabalho: ${etapa}</span></span>`;
export const porValidar = () => `<span class="st st-pv">${ic('clock')}Prazo por validar</span>`;
export const ci = (tipo) => `<span class="st st-ci">${ic('hourglass')}Com impedimento · ${tipo}</span>`;
export const av = (ini, sm = true) => `<span class="av${sm ? ' av-sm' : ''}">${ini}</span>`;
export const pessoa = (ini, nome) => `<span class="row pessoa-nw">${av(ini)}<span>${nome}</span></span>`;

const NAV = [
  ['painel', 'grid', 'Painel'], ['trabalho', 'user', 'O meu trabalho'], ['tarefas', 'list', 'Tarefas', 7], ['agenda', 'cal', 'Agenda fiscal'],
  ['clientes', 'users', 'Clientes', null, 'grupo'], ['mapa', 'table', 'Mapa mensal', 24], ['horas', 'clock', 'Registo de horas'], ['gabinete', 'cog', 'Gestão do gabinete', null, 'grupo']
];
const SUB_CLIENTES = [['carteira', 'building', 'Carteira de clientes'], ['pedidos', 'inbox', 'Pedidos de documentos', 3], ['documental', 'file', 'Gestão documental'], ['cofre', 'key', 'Cofre de acessos']];
const SUB_GABINETE = [['permissoes', 'shield', 'Permissões'], ['auditoria', 'history', 'Auditoria'], ['configuracoes', 'cog', 'Configurações']];

function sidebar(ativo) {
  const abreCli = SUB_CLIENTES.some((s) => s[0] === ativo), abreGab = SUB_GABINETE.some((s) => s[0] === ativo);
  const sub = (lista) => lista.map(([id, i, t, n]) => `<a class="sub${id === ativo ? ' on' : ''}" href="#">${ic(i, 'i-sm')}${t}${n ? `<span class="n">${n}</span>` : ''}</a>`).join('');
  const itens = NAV.map(([id, i, t, n, g]) => {
    if (g) {
      const aberto = id === 'clientes' ? abreCli : abreGab;
      return `<a class="grupo" href="#">${ic(i)}${t}${ic(aberto ? 'chevU' : 'chevD', 'chev i-sm')}</a>${aberto ? sub(id === 'clientes' ? SUB_CLIENTES : SUB_GABINETE) : ''}`;
    }
    return `<a class="${id === ativo ? 'on' : ''}" href="#">${ic(i)}${t}${n ? `<span class="n">${n}</span>` : ''}</a>`;
  }).join('');
  return `<aside class="sidebar"><div class="brand"><img src="assets/logo-rd-compacta-cor-fundo-escuro.svg" alt="Razão Dinâmica"></div>
<nav class="nav" aria-label="Principal">${itens}</nav>
<div class="side-quick"><span class="lbl">Acesso rápido</span><a href="#">${ic('plus', 'i-sm')}Novo cliente</a><a href="#">${ic('inbox', 'i-sm')}Pedir documentos</a><a href="#">${ic('file', 'i-sm')}Registar documento</a></div>
<div class="side-foot">Razão Dinâmica ERP · <a href="#">Informação legal</a></div></aside>`;
}

function topbar(crumbs, crono) {
  const cr = crumbs && crumbs.length ? `<nav class="crumbs" aria-label="Localização"><a href="#">Razão Dinâmica</a>${crumbs.map((c, k) => k === crumbs.length - 1 ? `<span>/</span><span class="cur">${c}</span>` : `<span>/</span><a href="#">${c}</a>`).join('')}</nav>` : '';
  const cro = crono ? `<span class="crono-topo on">${ic('clock')}<span>${crono}</span></span>` : `<span class="crono-topo">${ic('clock')}</span>`;
  return `<header class="topbar"><button class="icon-btn" aria-label="Menu">${ic('menu')}</button>${cr}
<div class="search">${ic('search')}<span>Procurar cliente, NIF, documento ou tarefa…</span><kbd>Ctrl K</kbd></div>
<button class="icon-btn so-movel" aria-label="Procurar">${ic('search')}</button><span class="spacer"></span><span class="spacer-m"></span>
${cro}<span class="theme-sw"><button class="icon-btn tema-claro" aria-label="Tema claro">${ic('sun')}</button><button class="icon-btn tema-escuro" aria-label="Tema escuro">${ic('moon')}</button></span>
<span class="vsep"></span><span class="user"><span class="av">HM</span><span class="txt"><div class="nm">Helena Matos</div><div class="rl">Administrador</div></span></span>
<a class="btn sair" href="#">Terminar sessão</a></header>`;
}

export function pagina({ titulo, ativo, crumbs, crono, corpo, extra = '', semShell = false, bodyClass = '' }) {
  const inner = semShell ? corpo : `<div class="banner"><span class="dot"></span><b>Versão inicial.</b><span class="longo">Alguns módulos ainda não fazem parte desta versão.</span></div>
<div class="shell">${sidebar(ativo)}<div class="main">${topbar(crumbs, crono)}<main class="content">${corpo}</main></div></div>${extra}`;
  return `<!doctype html>
<html lang="pt-PT" data-theme="light">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo} · Mockup RD-UX-10</title>
<link rel="stylesheet" href="assets/mockup.css">
<script>/* ?tema=escuro mostra o tema escuro */ if (/tema=escuro/.test(location.search + location.hash)) document.documentElement.dataset.theme = 'dark';</script>
<style>.theme-sw .tema-claro{background:var(--surface-2);color:var(--ink)}[data-theme=dark] .theme-sw .tema-claro{background:transparent;color:var(--ink-2)}[data-theme=dark] .theme-sw .tema-escuro{background:var(--surface-2);color:var(--ink)}</style>
</head>
<body class="${bodyClass}">${inner}</body></html>
`;
}

// Cartão com cabeçalho
export const card = ({ ico, h, sub = '', more = '', tools = '', cls = '', body, foot = '' }) =>
  `<section class="card ${cls}"><div class="card-head">${ico ? `<span class="ico">${ic(ico)}</span>` : ''}<div class="row"><h2>${h}</h2>${sub ? `<span class="sub">${sub}</span>` : ''}</div>${more ? `<a class="more" href="#">${more} →</a>` : ''}${tools ? `<div class="tools">${tools}</div>` : ''}</div>${body}${foot ? `<div class="card-foot">${foot}</div>` : ''}</section>`;
export const kpi = (ico, l, v, x = '', cls = '') => `<a class="kpi ${cls}" href="#"><span class="kic">${ic(ico)}</span><span><div class="kl">${l}</div><div class="kv">${v}${x ? `<span class="kx">${x}</span>` : ''}</div></span></a>`;
export const vazio = (ico, h, p, acao = '') => `<div class="vazio"><span class="vic">${ic(ico)}</span><h3>${h}</h3><p>${p}</p>${acao}</div>`;
export const pag = (txt) => `<span>${txt}</span><span class="spacer"></span><span class="pag"><span class="btn dis">${ic('chevL', 'i-sm')}</span><span class="btn">${ic('chevR', 'i-sm')}</span></span>`;
