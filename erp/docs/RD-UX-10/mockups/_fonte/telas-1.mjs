// Telas principais: Painel, Mapa (com popover), Ficha (Resumo, Dados, Obrigações), Detalhe da obrigação, Cronómetro.
import { ic, st, atraso, porValidar, ci, av, pessoa, pagina, card, kpi, vazio, pag, ESTADOS } from './base.mjs';

const T = {};

/* ---------------- Dados fictícios partilhados ---------------- */
export const COLS = [['e-fatura', 'OB-08 | AT'], ['IVA decl.', 'OB-01/02 | AT'], ['IVA pag.', 'OB-03 | AT'], ['Recapitulativa', 'OB-04 | AT'], ['DMR', 'OB-11 | AT'], ['Retenções', 'OB-12 | AT'], ['SS decl.', 'OB-28 | SS'], ['SS contrib.', 'OB-29 | SS'], ['DMIS', 'OB-13 | AT'], ['Fecho', 'M09 | Interno']];
const DATAS = ['07/12', '20/01', '25/01', '21/12', '10/12', '21/12', '10/12', '21/12', '21/12', '15/12'];
// código[:etapa][+imp][+pv]
export const LINHAS = [
  ['Padaria Lumivale, Lda', '999 100 200', 'SN', 'pe+pv ex pe na at:ex ci pe+imp+at ok na ok'],
  ['Brisamar Têxteis, SA', '999 107 213', 'PA', 'ok rv pe su ok ex ok ps su ok'],
  ['Oficina Quintarelo, Lda', '999 114 226', 'TF', 'ok ps pe na su pe su pe na ok'],
  ['Clínica Serravento, Lda', '999 121 239', 'SN', 'ok ex pe na na na na na na ok'],
  ['Transportes Ribaluz, Lda', '999 142 278', 'TF', 'su ci pe ok at:rv ex ok pe na ok'],
  ['Vinhos Altocampo, Lda', '999 135 265', 'PA', 'at:pe pe pe na ok ps ok ps su ok'],
  ['Café Pedrafina, Lda', '999 156 304', 'SN', 'ok ci pe na su pe su pe na ok'],
  ['Gráfica Monteverde, Lda', '999 163 317', 'TF', 'ok ex pe na na na na na su ok']
];
const parse = (s) => {
  const imp = s.includes('+imp'), pv = s.includes('+pv'), late = s.includes('+at') || s.startsWith('at');
  const base = s.split('+')[0].split(':')[0];
  return { k: late ? 'at' : base === 'at' ? 'at' : base, etapa: s.includes(':') ? s.split(':')[1].split('+')[0] : base, imp, pv, late };
};
const celula = (s, d, sel = false) => {
  const c = parse(s);
  if (c.k === 'na') return `<span class="cell st-na">${ic('ban')}NA</span>`;
  return `<span class="cell st-${c.k}${sel ? ' sel' : ''}" title="${c.late ? 'Em atraso · trabalho: ' + ESTADOS[c.etapa][1] : ESTADOS[c.k][1]}${c.imp ? ' · Com impedimento' : ''}${c.pv ? ' · Prazo por validar' : ''}">${ic(ESTADOS[c.k][2])}${ESTADOS[c.k][0]}<span class="d">${d}</span>${c.imp ? '<i class="imp-mk" aria-label="Com impedimento"></i>' : ''}${c.pv ? `<i class="pv-mk" aria-label="Prazo por validar">${ic('clock')}</i>` : ''}</span>`;
};

/* ---------------- Painel ---------------- */
T['painel'] = () => pagina({
  titulo: 'Painel', ativo: 'painel', crono: '00:42:10',
  corpo: `<div class="page-head"><div><h1>Boa tarde, Helena</h1><div class="sub">Quarta-feira, 16 de dezembro de 2026</div></div>
<div class="actions"><a class="btn">${ic('plus')}Novo cliente</a><a class="btn so-desktop">${ic('list')}Nova tarefa</a><a class="btn">${ic('inbox')}Pedir documentos</a><a class="btn so-desktop">${ic('file')}Registar documento</a></div></div>
<div class="grid g5 kpis-m">${kpi('alert', 'Em atraso', '6', '+2 com prazo por validar', 'alerta')}${kpi('hourglass', 'Com impedimento', '5', '3 por documentos · 2 outros', 'aviso')}${kpi('flag', 'Prontas para submissão', '9')}${kpi('eye', 'Em revisão', '3', 'a aprovar', 'info')}${kpi('inbox', 'Pedidos de documentos', '5', '2 com lembrete')}</div>
<div class="grid fill" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr) minmax(0,1.15fr)">
${card({ ico: 'table', h: 'Mapa de obrigações', sub: 'Novembro 2026', more: 'Ver tudo', body: `
<div class="grid g3" style="gap:8px;margin-bottom:8px">
<div class="kpi" style="padding:10px 12px"><span class="st st-pe" style="border:0;padding:0;background:none">${ic('dashed')}</span><b class="num">31</b><span class="muted small">Por iniciar</span></div>
<div class="kpi" style="padding:10px 12px"><span style="color:var(--st-ex-fg);display:grid">${ic('half')}</span><b class="num">18</b><span class="muted small">Em curso</span></div>
<div class="kpi" style="padding:10px 12px"><span style="color:var(--st-ok-fg);display:grid">${ic('checkC')}</span><b class="num">27</b><span class="muted small">Concluídas</span></div></div>
<table class="dt plain"><thead><tr><th>Cliente e obrigação</th><th class="hide-m">Estado</th><th class="r">Prazo</th></tr></thead><tbody>
<tr><td><span class="nm">Padaria Lumivale, Lda</span><span class="sm">DMR</span><div class="so-movel" style="margin-top:6px">${atraso('Em execução')}</div></td><td class="hide-m">${atraso('Em execução')}</td><td class="r num">10/12</td></tr>
<tr><td><span class="nm">Padaria Lumivale, Lda</span><span class="sm">SS decl.</span><div class="so-movel" style="margin-top:6px">${atraso('Pendente')}</div></td><td class="hide-m">${atraso('Pendente')}</td><td class="r num">10/12</td></tr>
<tr><td><span class="nm">Vinhos Altocampo, Lda</span><span class="sm">e-fatura</span><div class="so-movel" style="margin-top:6px">${atraso('Pendente')}</div></td><td class="hide-m">${atraso('Pendente')}</td><td class="r num">07/12</td></tr>
<tr><td><span class="nm">Transportes Ribaluz, Lda</span><span class="sm">DMR</span><div class="so-movel" style="margin-top:6px">${atraso('Em revisão')}</div></td><td class="hide-m">${atraso('Em revisão')}</td><td class="r num">10/12</td></tr>
</tbody></table>`, foot: pag('1 a 4 de 6') })}
${card({ ico: 'cal', h: 'Agenda fiscal', more: 'Ver tudo', body: `<div>
${[['21', 'dez', 'Retenções', '12 clientes'], ['21', 'dez', 'SS contrib.', '12 clientes'], ['21', 'dez', 'IVA decl. (trimestral)', '9 clientes'], ['28', 'dez', 'IVA pag.', '20 clientes'], ['15', 'jan', 'Fecho de dezembro', '31 clientes']].map(([d, m, t, n]) => `<div class="lista-linha"><span class="dia"><b>${d}</b><span>${m}</span></span><span class="b fill">${t}</span><span class="muted small">${n}</span></div>`).join('')}</div>` })}
${card({ ico: 'list', h: 'Tarefas', more: 'Ver tudo', tools: '', body: `<div style="margin-bottom:6px"><span class="seg"><span class="on">Minhas <span class="n">4</span></span><span>Equipa <span class="n">19</span></span></span></div><div>
${[['Rever avença anual', 'Brisamar Têxteis, SA', '17 dez'], ['Pedir extratos em falta', 'Padaria Lumivale, Lda', '18 dez'], ['Aprovar fecho de novembro', 'Clínica Serravento, Lda', '18 dez'], ['Responder a pedido do cliente', 'Café Pedrafina, Lda', '22 dez']].map(([t, c, d]) => `<div class="lista-linha"><span class="cb"></span><span class="fill"><div class="b">${t}</div><div class="muted small">${c}</div></span><span class="small num">${d}</span></div>`).join('')}</div>` })}
</div>
<div class="grid g2">
${card({ ico: 'key', h: 'Acessos a expirar', sub: 'Próximos 30 dias', more: 'Ver tudo', body: `<table class="dt plain"><thead><tr><th>Cliente</th><th>Plataforma</th><th class="hide-m">Tipo</th><th class="r">Validade</th></tr></thead><tbody>
<tr><td class="nm">Oficina Quintarelo, Lda</td><td>Segurança Social Direta</td><td class="hide-m">Representação SS Direta</td><td class="r"><span class="st st-at">03/01/2027</span></td></tr>
<tr><td class="nm">Atelier Nortemar, Unip. Lda</td><td>Portal das Finanças</td><td class="hide-m">Nomeação de CC (AT)</td><td class="r"><span class="st st-ad">11/01/2027</span></td></tr></tbody></table>` })}
${card({ ico: 'users', h: 'Por responsável', body: `<table class="dt plain"><thead><tr><th>Responsável</th><th class="r">Em atraso</th><th class="r">Com imp.</th><th class="r hide-m">Em revisão</th><th class="r hide-m">Prontas</th></tr></thead><tbody>
${[['SN', 'Sofia Neves', 3, 2, 1, 2], ['TF', 'Tiago Freitas', 2, 2, 1, 3], ['PA', 'Pedro Antunes', 1, 1, 1, 4]].map(([i, n, a, b, d, e]) => `<tr><td>${pessoa(i, n)}</td><td class="r"><a href="#">${a}</a></td><td class="r"><a href="#">${b}</a></td><td class="r hide-m">${d}</td><td class="r hide-m">${e}</td></tr>`).join('')}</tbody></table>` })}
</div>`
});

/* ---------------- Mapa mensal ---------------- */
function mapa(popover) {
  const cont = {};
  LINHAS.forEach((l) => l[3].split(' ').forEach((s) => { const c = parse(s); cont[c.k] = (cont[c.k] || 0) + 1; if (c.imp) cont.ci = (cont.ci || 0) + 1; }));
  const ordem = ['na', 'pe', 'ci', 'ex', 'rv', 'ps', 'su', 'ok', 'at'];
  const aplic = 80 - (cont.na || 0), feitas = (cont.ok || 0) + (cont.su || 0);
  const pct = Math.round(100 * (cont.ok || 0) / aplic);
  const rows = LINHAS.map(([n, nif, r, cs], li) => {
    const arr = cs.split(' ');
    const ok = arr.filter((s) => s === 'ok').length, ap = arr.filter((s) => s !== 'na').length;
    return `<tr><td class="cli"><span class="prog num">${ok}/${ap}</span><div class="row"><span class="cb"></span><div style="min-width:0"><div class="nm">${n}</div><div class="sm">${nif} | ${r}</div></div></div></td>${arr.map((s, k) => `<td>${celula(s, DATAS[k], popover && li === 0 && k === 6)}</td>`).join('')}</tr>`;
  }).join('');
  const pop = popover ? `<div class="popover esq" role="dialog" aria-label="Detalhe da obrigação" style="left:470px;top:20px">
<div class="ph"><h2>Segurança Social: declaração de remunerações</h2><button class="icon-btn" aria-label="Fechar" style="width:28px;height:28px">${ic('x', 'i-sm')}</button><div class="sub">Padaria Lumivale, Lda | OB-28 | Novembro 2026</div></div>
<div class="pb"><div class="row wrap">${atraso('Pendente')}</div>
<div class="imp"><span class="tipo">${ci('Documentos')}</span><span class="motivo">Mapa de horas e faltas de novembro</span><span class="acao"><a class="btn btn-sm" href="#">Ver pedido</a></span><span class="quem">Quem resolve: Sofia Neves (responsável) · aguarda o cliente (Marta Ribeiro) · desde 02/12</span><span class="auto">${ic('link', 'i-sm')}Aberto pelo pedido P-0315. Fecha quando o pedido for validado ou cancelado.</span></div>
<dl class="dl" style="margin:0"><dt>Prazo legal</dt><dd>10/12/2026 <span class="muted small">· há 6 dias</span></dd><dt>Prazo interno</dt><dd>07/12/2026</dd><dt>Responsável</dt><dd>${pessoa('SN', 'Sofia Neves')}</dd></dl>
<div class="fases" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="fase"><b>Preparação</b><span>Por iniciar</span></div><div class="fase"><b>Submissão</b><span>Por submeter</span></div><div class="fase"><b>Aceitação</b><span>Por confirmar</span></div></div>
<div class="grid g2" style="gap:10px"><div class="field"><label>Mudar etapa para</label><span class="select">Em execução</span></div><div class="field"><label>Motivo (opcional)</label><span class="input ph">ex.: recebido por email</span></div></div></div>
<div class="pf"><a class="btn btn-ghost" href="#">${ic('hourglass', 'i-sm')}Registar impedimento</a><span class="spacer"></span><a class="btn" href="#">${ic('history', 'i-sm')}Detalhe</a><a class="btn btn-primary" href="#">Aplicar</a></div></div>` : '';
  return pagina({
    titulo: popover ? 'Mapa mensal com popover' : 'Mapa mensal', ativo: 'mapa', crumbs: ['Mapa mensal'],
    corpo: `<div class="page-head"><h1>Mapa mensal de obrigações</h1><div class="actions"><a class="btn so-desktop">${ic('cols')}Colunas</a><a class="btn so-desktop">Densidade compacta</a><a class="btn">${ic('download')}Exportar CSV</a></div></div>
<div class="row wrap" style="gap:12px 16px"><span class="seg" style="padding:0"><span class="btn btn-ghost btn-icon">${ic('chevL')}</span><span class="b" style="padding:0 18px;color:var(--ink)">Novembro 2026</span><span class="btn btn-ghost btn-icon">${ic('chevR')}</span></span>
<b class="num" style="font-size:18px">${pct}%</b><span class="muted small">concluídas</span><div class="progress fill" style="min-width:160px"><i style="width:${pct}%;background:var(--st-ok-bd)"></i><i style="width:${Math.round(100 * (cont.su || 0) / aplic)}%;background:var(--st-su-bg)"></i><i style="width:${Math.round(100 * (cont.at || 0) / aplic)}%;background:var(--st-at-bd)"></i></div>
<span class="muted small so-desktop">${cont.ok} concluídas, ${cont.su} submetidas, ${cont.at} em atraso, ${aplic} aplicáveis</span></div>
<div class="row wrap" style="gap:10px"><span class="input ph" style="width:280px">${ic('search', 'i-sm')}Cliente ou NIF</span><span class="select" style="width:170px">Toda a equipa</span><span class="select so-desktop" style="width:180px">Todos os regimes</span><label class="check"><span class="cb"></span>Só com atraso ou impedimento</label><span class="spacer"></span><span class="muted so-desktop">8 de 40 clientes</span></div>
<div class="legend">${ordem.map((k) => `<span class="st st-${k}">${ic(ESTADOS[k][2])}${ESTADOS[k][1]}<b class="num">${cont[k] || 0}</b></span>`).join('')}<span class="st st-pv">${ic('clock')}Prazo por validar<b class="num">1</b></span></div>
<section class="card flush fill map-wrap"><div style="overflow:hidden"><table class="map"><thead><tr><th class="cli"><span class="row"><span class="cb"></span>Cliente</span></th>${COLS.map(([a, b]) => `<th>${a}<small>${b}</small></th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
<div class="card-foot" style="margin-top:auto">${pag('1 a 8 de 40')}</div>${pop}</section>
<p class="muted xs so-desktop" style="margin:0">Canto vermelho: em atraso. Canto âmbar em baixo: tem impedimento aberto (o código mostra o que pesa mais: EA, depois CI ou BL, depois a etapa). Relógio: prazo por validar.</p>`
  });
}
T['mapa'] = () => mapa(false);
T['mapa-popover'] = () => mapa(true);

/* ---------------- Ficha do cliente ---------------- */
const TABS = [['home', 'Resumo'], ['building', 'Dados'], ['cal', 'Obrigações'], ['list', 'Tarefas e horas'], ['file', 'Documentos e pedidos'], ['key', 'Acessos'], ['msg', 'Comunicação'], ['history', 'Histórico']];
export const fichaHead = (tab) => `<div class="page-head"><div><h1>Padaria Lumivale, Lda</h1><div class="meta"><span>NIF 999 100 200</span><span class="muted">|</span><span>Coletiva</span><span class="st st-ok"><span class="dot"></span>Ativo</span></div></div>
<div class="actions"><a class="btn so-desktop">${ic('chevL')}Voltar à carteira</a><a class="btn">${ic('plus')}Nova tarefa</a><a class="btn">${ic('inbox')}Pedir documentos</a><a class="btn so-desktop">${ic('edit')}Editar</a><a class="btn btn-primary">${ic('table')}Ver no mapa</a></div></div>
<nav class="tabs" aria-label="Separadores da ficha">${TABS.map(([i, t]) => `<span class="${t === tab ? 'on' : ''}">${ic(i)}${t}</span>`).join('')}</nav>`;

export const OBR_PADARIA = [
  ['e-fatura', 'Comunicação de faturas', `${st('pe')}${porValidar()}`, '07/12', 'SN'],
  ['IVA decl.', 'IVA declaração periódica', st('ex'), '20/01', 'SN'],
  ['IVA pag.', 'IVA pagamento do imposto apurado', st('pe'), '25/01', 'SN'],
  ['DMR', 'Declaração Mensal de Remunerações (AT)', atraso('Em execução'), '10/12', 'SN'],
  ['Retenções', 'Entrega das retenções na fonte IRS/IRC', `${st('pe')}${ci('Cliente')}`, '21/12', 'SN'],
  ['SS decl.', 'Segurança Social: declaração de remunerações', `${atraso('Pendente')}${ci('Documentos')}`, '10/12', 'SN'],
  ['SS contrib.', 'Segurança Social: pagamento de contribuições', st('ok'), '21/12', 'SN'],
  ['Fecho', 'Fecho mensal (prazo interno)', st('ok'), '15/12', 'RC']
];

T['ficha-resumo'] = () => pagina({
  titulo: 'Ficha do cliente · Resumo', ativo: 'carteira', crumbs: ['Clientes', 'Padaria Lumivale, Lda'],
  corpo: `${fichaHead('Resumo')}
<div class="grid g4 kpis-m">${kpi('euro', 'Avença mensal', '285 €')}${kpi('users', 'Trabalhadores', '6')}${kpi('file', 'Regime de IVA', 'Mensal')}<a class="kpi" href="#"><span class="kic">${ic('users')}</span><span style="min-width:0"><div class="kl">Equipa responsável</div><div class="b" style="font-size:15px;margin-top:4px">Rui Carvalho · Sofia Neves</div></span></a></div>
<div class="grid g3 fill" style="grid-auto-rows:1fr">
${card({ ico: 'cal', h: 'Obrigações do mês', sub: 'Novembro 2026', more: 'Ver tudo', body: `<div>${OBR_PADARIA.filter((o) => ['e-fatura', 'DMR', 'Retenções', 'SS decl.'].includes(o[0])).map(([s, , b, d]) => `<div class="lista-linha" style="display:block"><div class="row" style="justify-content:space-between"><span class="b">${s}</span><span class="muted small">prazo <span class="num">${d}</span></span></div><div class="row wrap" style="gap:4px;margin-top:6px">${b}</div></div>`).join('')}</div>`, foot: pag('1 a 4 de 8') })}
${card({ ico: 'list', h: 'Tarefas do cliente', more: 'Ver tudo', body: `<div style="margin-bottom:6px"><span class="seg"><span>Todas</span><span class="on">Em aberto <span class="n">3</span></span><span>Concluídas</span></span></div><div>
${[['Pedir mapa de horas de novembro', '17/12', 'SN'], ['Preparar DMR de novembro', '17/12', 'SN'], ['Processar salários de dezembro', '23/12', 'SN']].map(([t, d, i]) => `<div class="lista-linha"><span class="cb"></span><span class="fill">${t}</span>${av(i)}<span class="num small">${d}</span></div>`).join('')}</div>` })}
${card({ ico: 'inbox', h: 'Pedidos e solicitações', more: 'Ver tudo', body: `<div>
<div class="lista-linha"><span class="fill"><div class="b">Mapa de horas e faltas de novembro</div><div class="muted xs">P-0315 · ligado a SS decl. · abriu impedimento</div></span><span class="st st-ad">Lembrete 1</span></div>
<div class="lista-linha"><span class="fill"><div class="b">Faturas de compra de novembro</div><div class="muted xs">P-0312 · 2 de 3 itens recebidos</div></span><span class="st st-ex">Respondido</span></div></div>` })}
${card({ ico: 'info', h: 'Informações principais', body: `<dl class="dl" style="margin:0"><dt>CAE</dt><dd>10711 · Panificação</dd><dt>Tipo</dt><dd>Coletiva</dd><dt>Contabilidade</dt><dd>Organizada</dd><dt>Cliente desde</dt><dd>2018</dd></dl>` })}
${card({ ico: 'file', h: 'Documentos recentes', more: 'Ver tudo', body: `<div>${[['extrato_bancario_novembro.pdf', 'Extrato bancário · 412 KB', 'Validado', 'ok'], ['faturas_compra_nov_lote1.pdf', 'Faturas de compra · 1,8 MB', 'Por validar', 'ad'], ['comprovativo_DMR_outubro.pdf', 'Comprovativo de submissão · 96 KB', 'Validado', 'ok']].map(([n, k, s, c]) => `<div class="lista-linha"><span style="color:var(--ink-3);display:grid">${ic('file')}</span><span class="fill ellipsis"><div class="ellipsis">${n}</div><div class="muted xs">${k}</div></span><span class="st st-${c}">${s}</span></div>`).join('')}</div>` })}
${card({ ico: 'history', h: 'Atividade recente', more: 'Ver tudo', body: `<div class="tl">${[['SS decl.: impedimento Documentos aberto pelo pedido P-0315', '02/12'], ['DMR: Pendente → Em execução', 'Ontem'], ['Fecho de novembro concluído por Rui Carvalho', '15/12'], ['e-fatura: prazo marcado como por validar', '07/12']].map(([t, q]) => `<div><span class="dot"></span><span>${t}</span><span class="q">${q}</span></div>`).join('')}</div>` })}
</div>`
});

T['ficha-dados'] = () => pagina({
  titulo: 'Ficha do cliente · Dados', ativo: 'carteira', crumbs: ['Clientes', 'Padaria Lumivale, Lda'],
  corpo: `${fichaHead('Dados')}
<div class="grid g3 fill" style="grid-auto-rows:1fr">
${card({ ico: 'building', h: 'Identificação', tools: `<a class="btn btn-sm">${ic('edit', 'i-sm')}Editar</a>`, body: `<dl class="dl" style="margin:0"><dt>Nome</dt><dd>Padaria Lumivale, Lda</dd><dt>NIF</dt><dd class="num">999 100 200</dd><dt>Tipo</dt><dd>Coletiva</dd><dt>CAE principal</dt><dd>10711 · Panificação</dd><dt>Início de atividade</dt><dd>03/2014</dd></dl>` })}
${card({ ico: 'file', h: 'Enquadramento fiscal', tools: `<a class="btn btn-sm">${ic('edit', 'i-sm')}Editar</a>`, body: `<dl class="dl" style="margin:0"><dt>Regime de IVA</dt><dd>Mensal</dd><dt>Contabilidade</dt><dd>Organizada</dd><dt>IRC</dt><dd>Regime geral</dd><dt>Intracomunitário</dt><dd>Não</dd><dt>Imposto do Selo</dt><dd>Não</dd></dl>` })}
${card({ ico: 'phone', h: 'Contactos', tools: `<a class="btn btn-sm">${ic('edit', 'i-sm')}Editar</a>`, body: `<dl class="dl" style="margin:0"><dt>Contacto principal</dt><dd>Marta Ribeiro</dd><dt>Email</dt><dd>geral@cliente1.exemplo.invalid</dd><dt>Telefone</dt><dd class="num">+351 900 000 101</dd><dt>Portal do cliente</dt><dd><span class="st st-ok">Ativo</span></dd></dl>` })}
${card({ ico: 'pin', h: 'Morada', body: vazio('pin', 'Morada por preencher', 'Sem morada fiscal registada. É usada nas cartas e no portal.', `<a class="btn btn-sm" href="#">${ic('edit', 'i-sm')}Preencher morada</a>`) })}
${card({ ico: 'users', h: 'Equipa e avença', tools: `<a class="btn btn-sm">${ic('edit', 'i-sm')}Editar</a>`, body: `<dl class="dl" style="margin:0"><dt>Contabilista certificado</dt><dd>${pessoa('RC', 'Rui Carvalho')}</dd><dt>Técnico</dt><dd>${pessoa('SN', 'Sofia Neves')}</dd><dt>Avença</dt><dd>285 € por mês</dd><dt>Cliente desde</dt><dd>2018</dd></dl>` })}
${card({ ico: 'flag', h: 'Etiquetas e notas', tools: `<a class="btn btn-sm">${ic('edit', 'i-sm')}Editar</a>`, body: `<div class="row wrap" style="margin-bottom:10px"><span class="st st-neutro">Avença mensal</span><span class="st st-neutro">Salários</span><span class="st st-neutro">Documentação tardia</span></div><p class="small" style="margin:0;color:var(--ink-2)">Mapas de horas chegam normalmente depois do dia 5. Pedir com antecedência na última semana do mês.</p>` })}
</div>`
});

T['ficha-obrigacoes'] = () => pagina({
  titulo: 'Ficha do cliente · Obrigações', ativo: 'carteira', crumbs: ['Clientes', 'Padaria Lumivale, Lda'],
  corpo: `${fichaHead('Obrigações')}
<div class="grid g5 kpis-m">${kpi('cal', 'Obrigações do mês', '8')}${kpi('checkC', 'Concluídas', '2')}${kpi('alert', 'Em atraso', '2', '', 'alerta')}${kpi('hourglass', 'Com impedimento', '2', '', 'aviso')}${kpi('half', 'Progresso mensal', '25%', '2 de 8')}</div>
<div class="grid g84 fill">
${card({ ico: 'cal', h: 'Obrigações fiscais', tools: `<span class="select" style="width:170px">Novembro 2026</span>`, body: `<table class="dt plain"><thead><tr><th>Obrigação</th><th>Estado</th><th class="hide-m">Responsável</th><th class="r">Prazo</th><th class="hide-m"></th></tr></thead><tbody>
${OBR_PADARIA.map(([s, n, b, d, r]) => `<tr><td><span class="nm">${s}</span><span class="sm so-desktop">${n}</span></td><td><span class="row wrap" style="gap:4px;padding:6px 0">${b}</span></td><td class="hide-m">${av(r)}</td><td class="r num">${d}</td><td class="r hide-m"><span style="color:var(--ink-3)">${ic('file')}</span></td></tr>`).join('')}</tbody></table>` })}
<div class="grid" style="align-content:stretch;grid-template-rows:auto 1fr">
${card({ ico: 'hourglass', h: 'Impedimentos abertos', sub: '2', body: `<div class="stack">
<div class="imp"><span class="tipo">${ci('Documentos')}</span><span class="motivo">SS decl. · Mapa de horas e faltas de novembro</span><span></span><span class="quem">Quem resolve: Sofia Neves · aguarda o cliente</span><span class="auto">${ic('link', 'i-sm')}Pedido P-0315: fecha ao validar ou cancelar</span></div>
<div class="imp"><span class="tipo">${ci('Cliente')}</span><span class="motivo">Retenções · Cliente não confirmou valores dos prémios</span><span></span><span class="quem">Quem resolve: Rui Carvalho · desde 11/12</span></div></div>` })}
${card({ ico: 'cal', h: 'Próximos prazos', more: 'Agenda', body: `<div>${[['21', 'dez', 'Entrega das retenções na fonte', 'Com impedimento'], ['21', 'dez', 'SS: pagamento de contribuições', 'Concluída'], ['20', 'jan', 'IVA declaração periódica', 'Em execução']].map(([d, m, t, s]) => `<div class="lista-linha"><span class="dia"><b>${d}</b><span>${m}</span></span><span class="fill"><div class="b">${t}</div><div class="muted xs">${s}</div></span></div>`).join('')}</div>` })}
</div></div>`
});

/* ---------------- Detalhe da obrigação ---------------- */
T['detalhe-obrigacao'] = () => pagina({
  titulo: 'Detalhe da obrigação', ativo: 'mapa', crumbs: ['Mapa mensal', 'Detalhe da obrigação'],
  corpo: `<div class="page-head"><div style="min-width:0"><h1>Segurança Social: declaração de remunerações</h1><div class="meta"><a href="#">Padaria Lumivale, Lda</a><span class="muted">|</span><span>OB-28</span><span class="muted">|</span><span>Referência: novembro de 2026</span>${atraso('Pendente')}${ci('Documentos')}</div></div>
<div class="actions"><a class="btn">${ic('chevL')}Voltar ao mapa de novembro 2026</a><a class="btn so-desktop">${ic('user')}Abrir ficha do cliente</a></div></div>
<div class="grid g84 fill">
<div class="grid" style="align-content:start">
${card({ h: 'Fases e prazos', body: `<div class="fases" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:6px"><div class="fase"><b>Preparação</b><span>Por iniciar</span></div><div class="fase"><b>Submissão</b><span>Por submeter</span></div><div class="fase"><b>Aceitação</b><span>Por confirmar</span></div></div>
<dl class="dl" style="margin:0"><dt>Etapa do trabalho</dt><dd>${st('pe')}</dd><dt>Prazo legal</dt><dd>10/12/2026 <span class="st st-at" style="margin-left:6px">há 6 dias</span></dd><dt>Prazo interno</dt><dd>07/12/2026</dd><dt>Responsável</dt><dd>${pessoa('SN', 'Sofia Neves')}</dd></dl>` })}
${card({ h: 'Impedimentos', sub: '1 aberto', tools: `<a class="btn btn-sm">${ic('plus', 'i-sm')}Registar impedimento</a>`, body: `<div class="stack">
<div class="imp"><span class="tipo">${ci('Documentos')}</span><span class="motivo">Mapa de horas e faltas de novembro</span><span class="acao"><a class="btn btn-sm" href="#">${ic('inbox', 'i-sm')}Ver pedido P-0315</a></span><span class="quem">Quem resolve: Sofia Neves (responsável) · aguarda o cliente (Marta Ribeiro) · desde 02/12/2026</span><span class="auto">${ic('link', 'i-sm')}Aberto automaticamente pelo pedido de documentos. Fecha sozinho quando o pedido for validado ou cancelado.</span></div>
<div class="lista-linha muted small" style="border:0">${ic('checkC', 'i-sm')}<span class="fill">Acesso · Autorização da SS Direta expirada. Resolvido por Rui Carvalho a 28/11/2026.</span></div></div>` })}
${card({ h: 'Mudar etapa', body: `<div class="grid g3" style="gap:12px;align-items:end"><div class="field"><label>Nova etapa</label><span class="select">Em execução</span></div><div class="field"><label>Motivo (opcional)</label><span class="input ph">ex.: recebido por email</span></div><div class="row"><a class="btn btn-primary">Aplicar</a><a class="btn">${ic('ban', 'i-sm')}Não aplicável</a></div></div>
<p class="muted xs" style="margin:10px 0 0">Algo impede a conclusão? Registe um impedimento (Documentos, Cliente, Acesso ou Outro). Se a obrigação não se aplica a este cliente, use "Não aplicável", com motivo.</p>` })}
${card({ h: 'Evidência', body: vazio('file', 'Sem comprovativo', 'Anexe o comprovativo quando a declaração for submetida.', `<a class="btn btn-sm">${ic('upload', 'i-sm')}Anexar comprovativo</a>`) })}
</div>
<div class="grid" style="align-content:start">
${card({ h: 'Pedidos de documentos', tools: `<a class="btn btn-sm">${ic('plus', 'i-sm')}Pedir documentos</a>`, body: `<div class="lista-linha" style="border:0;align-items:flex-start"><span style="color:var(--marca);display:grid;margin-top:2px">${ic('inbox')}</span><span class="fill"><div class="b">Mapa de horas e faltas de novembro</div><div class="muted xs">P-0315 · enviado a 02/12 · prazo 14/12 · 0 de 1 itens</div><div class="row" style="margin-top:6px"><span class="st st-ad">Lembrete 1 enviado</span><span class="st st-neutro">${ic('link', 'i-sm')}Abre impedimento</span></div></span></div>` })}
${card({ h: 'Tarefas ligadas', tools: `<a class="btn btn-sm">${ic('plus', 'i-sm')}Criar tarefa ligada</a>`, body: `<div class="lista-linha"><span class="cb"></span><span class="fill">Pedir mapa de horas de novembro</span>${av('SN')}<span class="small num">17/12</span></div>` })}
${card({ h: 'Comentários', body: `<div class="tl"><div><span class="dot"></span><span><b>Sofia Neves</b> · Liguei à Marta; envia o mapa até sexta.</span><span class="q">Ontem</span></div></div><div class="field" style="margin-top:10px"><span class="input area ph">Escreva um comentário…</span></div><div style="margin-top:8px"><a class="btn btn-primary btn-sm">Comentar</a></div>` })}
${card({ h: 'Histórico da obrigação', body: `<div class="tl">${[['Impedimento Documentos aberto (pedido P-0315)', '02/12'], ['Prazo legal ultrapassado: passa a Em atraso', '11/12'], ['Lembrete 1 enviado ao cliente', '09/12']].map(([t, q]) => `<div><span class="dot"></span><span>${t}</span><span class="q">${q}</span></div>`).join('')}</div>` })}
</div></div>`
});

/* ---------------- Cronómetro ---------------- */
export const cronoDock = () => `<aside class="crono-dock" aria-label="Cronómetro"><div class="crono-cab"><span class="ico">${ic('clock')}</span><h2>Cronómetro</h2><span class="crono-estado" style="margin-left:6px"><span class="dot"></span>Em curso</span><span class="spacer"></span>
<button class="icon-btn" aria-label="Abrir em janela flutuante" title="Abrir em janela flutuante">${ic('pip')}</button><button class="icon-btn" aria-label="Reduzir" title="Reduzir">${ic('chevD')}</button><button class="icon-btn" aria-label="Fechar" title="Fechar (o tempo continua)">${ic('x')}</button></div>
<div class="crono-corpo"><div class="timer-face run">01:12:47</div>
<div class="field"><label>Cliente</label><span class="select">Padaria Lumivale, Lda</span></div>
<div class="grid g2" style="gap:8px"><div class="field"><label>Tarefa</label><span class="select">Preparar DMR</span></div><div class="field"><label>Atividade</label><span class="select">Salários</span></div></div>
<div class="field"><label>Nota (opcional)</label><span class="input ph">O que está a fazer?</span></div>
<div class="timer-btns"><a class="btn btn-primary">${ic('pause', 'i-sm')}Pausar</a><a class="btn">${ic('stop', 'i-sm')}Finalizar</a><a class="btn btn-ghost">Descartar</a></div></div></aside>`;

T['cronometro-painel'] = () => {
  const html = T['painel']();
  return html.replace('<title>Painel', '<title>Cronómetro no painel da página').replace('00:42:10', '01:12:47').replace('</body>', `${cronoDock()}</body>`);
};

const pipDoc = (min) => `<!doctype html><html lang="pt-PT" data-theme="light"><head><meta charset="utf-8"><title>Cronómetro · janela flutuante</title><link rel="stylesheet" href="assets/mockup.css">
<script>if (/tema=escuro/.test(location.search + location.hash)) document.documentElement.dataset.theme = 'dark';</script>
<style>html,body{background:var(--surface)} .pip.min{width:266px;height:70px} .pip.min main{grid-template-columns:1fr auto;align-items:center;padding:6px 10px;gap:2px 8px} .pip.min .timer-face{font-size:22px;text-align:left}</style></head><body>
${min ? `<div class="pip min"><div class="bar" style="height:0;padding:0"></div><main><div class="timer-face run">01:12:47</div><span class="row" style="gap:4px"><a class="btn btn-sm btn-primary btn-icon" title="Pausar">${ic('pause', 'i-sm')}</a><a class="btn btn-sm btn-icon" title="Expandir">${ic('chevU', 'i-sm')}</a></span><div class="muted xs ellipsis" style="grid-column:1/-1">Padaria Lumivale, Lda · Salários</div></main></div>`
    : `<div class="pip"><div class="bar">${ic('info', 'i-sm')}<span>Razão Dinâmica · Cronómetro</span><span class="spacer"></span>${ic('ext', 'i-sm')}${ic('x', 'i-sm')}</div>
<main><div class="pip-topo"><span class="crono-estado"><span class="dot"></span>Em curso</span><span class="spacer"></span><a class="btn btn-ghost btn-sm" style="height:24px;padding:0 6px">Voltar à página</a><a class="btn btn-ghost btn-sm" style="height:24px;padding:0 6px">Reduzir</a></div>
<div class="timer-face run">01:12:47</div>
<div class="small ellipsis" style="text-align:center;color:var(--ink-2)">Padaria Lumivale, Lda · Preparar DMR</div>
<span class="select" style="height:32px;font-size:13px">Salários</span>
<div class="timer-btns"><a class="btn btn-sm btn-primary">${ic('pause', 'i-sm')}Pausar</a><a class="btn btn-sm">Finalizar</a><a class="btn btn-sm btn-ghost">Descartar</a></div></main></div>`}
</body></html>`;
T['cronometro-flutuante'] = () => pipDoc(false);
T['cronometro-flutuante-reduzido'] = () => pipDoc(true);

export default T;
