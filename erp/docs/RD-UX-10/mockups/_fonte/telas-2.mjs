// Telas restantes: O meu trabalho, Carteira, Tarefas, Agenda, Pedidos, Gestão documental, Cofre,
// Registo de horas, Permissões, Auditoria, Configurações, Novo cliente e Portal do cliente.
// Só dados fictícios (mesmos nomes de backoffice/data.js). Cenário: hoje 16/12/2026.
import { ic, st, atraso, porValidar, ci, av, pessoa, pagina, card, kpi, vazio, pag } from './base.mjs';

const T = {};

// Superfície de listagem: filtros em cima, linhas compactas, contagem e páginas no fundo.
const superficie = ({ filtros, tabela, rodape }) => `<section class="card flush fill sup"><div class="filtros">${filtros}</div><div class="sup-corpo">${tabela}</div><div class="card-foot">${rodape}</div></section>`;
const procura = (txt, w = 300) => `<span class="input ph" style="width:${w}px">${ic('search', 'i-sm')}${txt}</span>`;
const sel = (txt, w = 170) => `<span class="select" style="width:${w}px">${txt}</span>`;
const cab = (h, sub, acoes = '') => `<div class="page-head"><div style="min-width:0"><h1>${h}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${acoes ? `<div class="actions">${acoes}</div>` : ''}</div>`;
const btn = (t, i, cls = '') => `<a class="btn ${cls}" href="#">${i ? ic(i, 'i-sm') : ''}${t}</a>`;

/* ---------------- O meu trabalho ---------------- */
T['meu-trabalho'] = () => pagina({
  titulo: 'O meu trabalho', ativo: 'trabalho', crumbs: ['O meu trabalho'], crono: '00:42:10',
  corpo: `${cab('O meu trabalho', 'Sofia Neves · técnica · 14 clientes na carteira', `<span class="seg"><span class="on">Em meu nome</span><span>Na carteira</span></span>`)}
<div class="grid g5 kpis-m">${kpi('alert', 'Em atraso', '2', '', 'alerta')}${kpi('hourglass', 'Com impedimento', '2', '', 'aviso')}${kpi('list', 'Tarefas de hoje', '3')}${kpi('inbox', 'A aguardar cliente', '4')}${kpi('clock', 'Horas hoje', '3h 10')}</div>
<div class="grid g2">
${card({ ico: 'flag', h: 'Prioridades', sub: 'em seu nome', more: 'Ver tudo', body: `<div>
<div class="lista-linha"><span class="fill"><div class="b">Padaria Lumivale, Lda · SS decl.</div><div class="row wrap" style="gap:4px;margin-top:4px">${atraso('Pendente')}${ci('Documentos')}</div></span><span class="muted small">prazo 10/12</span></div>
<div class="lista-linha"><span class="fill"><div class="b">Padaria Lumivale, Lda · DMR</div><div class="row wrap" style="gap:4px;margin-top:4px">${atraso('Em execução')}</div></span><span class="muted small">prazo 10/12</span></div>
<div class="lista-linha"><span class="fill"><div class="b">Café Pedrafina, Lda · Retenções</div><div class="row wrap" style="gap:4px;margin-top:4px">${st('pe')}${ci('Cliente')}</div></span><span class="muted small">prazo 21/12</span></div></div>` })}
${card({ ico: 'key', h: 'Credenciais', sub: 'a expirar em 30 dias', more: 'Cofre', body: `<div>
<div class="lista-linha"><span class="fill"><div class="b">Oficina Quintarelo, Lda</div><div class="muted xs">Segurança Social Direta · representação</div></span><span class="st st-at">03/01/2027</span></div>
<div class="lista-linha"><span class="fill"><div class="b">Atelier Nortemar, Unip. Lda</div><div class="muted xs">Portal das Finanças · nomeação de CC</div></span><span class="st st-ad">11/01/2027</span></div></div>` })}
${card({ ico: 'inbox', h: 'A aguardar resposta', sub: 'pedidos ao cliente', more: 'Pedidos', body: `<div>
<div class="lista-linha"><span class="fill"><div class="b">Mapa de horas e faltas de novembro</div><div class="muted xs">Padaria Lumivale, Lda · P-0315 · abriu impedimento em SS decl.</div></span><span class="st st-ad">Lembrete 1</span></div>
<div class="lista-linha"><span class="fill"><div class="b">Extratos bancários de novembro</div><div class="muted xs">Clínica Serravento, Lda · P-0318</div></span><span class="st st-neutro">Enviado 12/12</span></div></div>` })}
${card({ ico: 'clock', h: 'Tempo de hoje', more: 'Registo de horas', body: `<div>
${[['Padaria Lumivale, Lda', 'Salários', '1h 40'], ['Café Pedrafina, Lda', 'Contabilidade', '0h 48'], ['Clínica Serravento, Lda', 'Reunião', '0h 42']].map(([c, a, h]) => `<div class="lista-linha"><span class="fill"><div class="b">${c}</div><div class="muted xs">${a}</div></span><span class="num b">${h}</span></div>`).join('')}</div>`, foot: `<span>Total registado</span><span class="spacer"></span><b class="num" style="color:var(--ink)">3h 10</b>` })}
</div>
<div class="grid g2">
${card({ ico: 'cal', h: 'Próximos prazos', more: 'Agenda', body: `<div>${[['21', 'dez', 'Retenções na fonte', '5 clientes seus'], ['21', 'dez', 'SS: contribuições', '6 clientes seus'], ['28', 'dez', 'IVA pagamento', '4 clientes seus']].map(([d, m, t, s]) => `<div class="lista-linha"><span class="dia"><b>${d}</b><span>${m}</span></span><span class="fill"><div class="b">${t}</div><div class="muted xs">${s}</div></span></div>`).join('')}</div>` })}
${card({ ico: 'list', h: 'Tarefas', more: 'Ver tudo', body: `<div>${[['Pedir mapa de horas de novembro', 'Padaria Lumivale, Lda', '17/12'], ['Preparar DMR de novembro', 'Padaria Lumivale, Lda', '17/12'], ['Confirmar prémios com o cliente', 'Café Pedrafina, Lda', '18/12']].map(([t, c, d]) => `<div class="lista-linha"><span class="cb"></span><span class="fill"><div class="b">${t}</div><div class="muted xs">${c}</div></span><span class="num small">${d}</span></div>`).join('')}</div>` })}
</div>`
});

/* ---------------- Carteira de clientes ---------------- */
const CLIENTES = [
  ['Padaria Lumivale, Lda', '999 100 200', 'Coletiva', 'Mensal', 'RC', 'Rui Carvalho', 'SN', '2 em atraso', 'at'],
  ['Vinhos Altocampo, Lda', '999 135 265', 'Coletiva', 'Mensal', 'IB', 'Inês Barros', 'PA', '1 em atraso', 'at'],
  ['Transportes Ribaluz, Lda', '999 142 278', 'Coletiva', 'Trimestral', 'RC', 'Rui Carvalho', 'TF', '1 com impedimento', 'ci'],
  ['Café Pedrafina, Lda', '999 156 304', 'Coletiva', 'Trimestral', 'IB', 'Inês Barros', 'SN', '1 com impedimento', 'ci'],
  ['Clínica Serravento, Lda', '999 121 239', 'Coletiva', 'Mensal', 'RC', 'Rui Carvalho', 'SN', 'Em dia', 'ok'],
  ['Gráfica Montelar, Lda', '999 163 317', 'Coletiva', 'Mensal', 'IB', 'Inês Barros', 'TF', 'Em dia', 'ok'],
  ['Atelier Nortemar, Unip. Lda', '999 170 330', 'Coletiva', 'Trimestral', 'RC', 'Rui Carvalho', 'PA', 'Em dia', 'ok'],
  ['Joana Vilarinho', '299 184 352', 'Singular', 'Isento (art. 53.º)', 'IB', 'Inês Barros', '', 'Em dia', 'ok']
];
const situacao = (txt, k) => k === 'ok' ? `<span class="st st-ok">${ic('checkC')}${txt}</span>` : k === 'ci' ? `<span class="st st-ci">${ic('hourglass')}${txt}</span>` : k === 'bl' ? `<span class="st st-bl">${ic('lock')}${txt}</span>` : `<span class="st st-at">${ic('timer')}${txt}</span>`;
T['carteira'] = () => pagina({
  titulo: 'Carteira de clientes', ativo: 'carteira', crumbs: ['Clientes', 'Carteira de clientes'],
  corpo: `${cab('Carteira de clientes', '40 clientes ativos', `${btn('Exportar', 'download')}${btn('Novo cliente', 'plus', 'btn-primary')}`)}
${superficie({
    filtros: `${procura('Procurar por nome ou NIF')}${sel('Todos os tipos', 160)}${sel('Contabilista: todos', 190)}${sel('Situação: todas', 170)}<span class="spacer"></span><span class="seg"><span class="on">Ativos <span class="n">40</span></span><span>Inativos <span class="n">3</span></span></span>`,
    tabela: `<table class="dt"><thead><tr><th>Cliente</th><th class="hide-m">Tipo</th><th class="hide-m">Regime de IVA</th><th class="hide-m">Contabilista</th><th class="hide-m">Técnico</th><th>Situação do mês</th><th class="hide-m"></th></tr></thead><tbody>
${CLIENTES.map(([n, nif, t, iva, ci1, cn, ti, s, k]) => `<tr><td><span class="nm">${n}</span><span class="sm">NIF ${nif}</span></td><td class="hide-m">${t}</td><td class="hide-m">${iva}</td><td class="hide-m">${pessoa(ci1, cn)}</td><td class="hide-m">${ti ? av(ti) : '<span class="muted">Por indicar</span>'}</td><td>${situacao(s, k)}</td><td class="r hide-m"><span class="muted">${ic('chevR', 'i-sm')}</span></td></tr>`).join('')}</tbody></table>`,
    rodape: pag('1 a 8 de 40')
  })}`
});

/* ---------------- Tarefas (lista e quadro) ---------------- */
const TAREFAS = [
  ['Rever avença anual', 'Brisamar Têxteis, SA', 'HM', '17/12', 'Alta', 'Por fazer'],
  ['Pedir mapa de horas de novembro', 'Padaria Lumivale, Lda · ligada a SS decl.', 'SN', '17/12', 'Alta', 'Em curso'],
  ['Preparar DMR de novembro', 'Padaria Lumivale, Lda · ligada a DMR', 'SN', '17/12', 'Alta', 'Em curso'],
  ['Pedir extratos em falta', 'Padaria Lumivale, Lda', 'TF', '18/12', 'Normal', 'Por fazer'],
  ['Aprovar fecho de novembro', 'Clínica Serravento, Lda', 'RC', '18/12', 'Normal', 'Por fazer'],
  ['Confirmar prémios com o cliente', 'Café Pedrafina, Lda · ligada a Retenções', 'IB', '18/12', 'Normal', 'Em curso'],
  ['Responder a pedido do cliente', 'Café Pedrafina, Lda', 'SN', '22/12', 'Baixa', 'Por fazer'],
  ['Arquivar declarações de outubro', 'Gráfica Montelar, Lda', 'PA', '12/12', 'Baixa', 'Concluída']
];
const prio = (p) => `<span class="st ${p === 'Alta' ? 'st-at' : p === 'Normal' ? 'st-neutro' : 'st-neutro'}">${p}</span>`;
const estT = (e) => e === 'Concluída' ? st('ok') : e === 'Em curso' ? st('ex', 'Em curso') : st('pe', 'Por fazer');
const tarefasCab = (vista) => cab('Tarefas', '7 em aberto · 3 em seu nome', `<span class="seg"><span class="${vista === 'lista' ? 'on' : ''}">${ic('list', 'i-sm')}Lista</span><span class="${vista === 'quadro' ? 'on' : ''}">${ic('cols', 'i-sm')}Quadro</span></span>${btn('Nova tarefa', 'plus', 'btn-primary')}`);
const tarefasFiltros = `${procura('Procurar tarefa ou cliente', 260)}${sel('Responsável: todos', 190)}${sel('Prioridade: todas', 170)}<span class="spacer"></span><span class="seg"><span>Minhas <span class="n">3</span></span><span class="on">Equipa <span class="n">7</span></span></span>`;
T['tarefas-lista'] = () => pagina({
  titulo: 'Tarefas · lista', ativo: 'tarefas', crumbs: ['Tarefas'],
  corpo: `${tarefasCab('lista')}
${superficie({
    filtros: tarefasFiltros,
    tabela: `<table class="dt"><thead><tr><th style="width:40px"></th><th>Tarefa</th><th class="hide-m">Responsável</th><th class="hide-m">Prioridade</th><th class="hide-m">Estado</th><th class="r">Prazo</th></tr></thead><tbody>
${TAREFAS.map(([t, c, r, d, p, e]) => `<tr${e === 'Concluída' ? ' style="opacity:.6"' : ''}><td><span class="cb${e === 'Concluída' ? ' on' : ''}"></span></td><td><span class="nm dl2">${t}</span><span class="sm">${c}</span></td><td class="hide-m">${av(r)}</td><td class="hide-m">${prio(p)}</td><td class="hide-m">${estT(e)}</td><td class="r num">${d === '12/12' ? d : d}</td></tr>`).join('')}</tbody></table>`,
    rodape: pag('1 a 8 de 8')
  })}`
});
T['tarefas-quadro'] = () => {
  const col = (nome, filtro, icone) => {
    const l = TAREFAS.filter((t) => t[5] === filtro);
    return `<section class="kcol"><h2>${ic(icone, 'i-sm')}${nome}<span class="muted small" style="font-weight:500">${l.length}</span></h2>${l.map(([t, c, r, d, p]) => `<div class="kcard"><div class="t">${t}</div><div class="c">${c}</div><div class="row" style="gap:6px">${prio(p)}<span class="spacer"></span>${av(r)}<span class="num small">${d}</span></div></div>`).join('')}</section>`;
  };
  return pagina({
    titulo: 'Tarefas · quadro', ativo: 'tarefas', crumbs: ['Tarefas'],
    corpo: `${tarefasCab('quadro')}<div class="card" style="padding:12px 16px"><div class="filtros" style="padding:0">${tarefasFiltros}</div></div>
<div class="kanban">${col('Por fazer', 'Por fazer', 'dashed')}${col('Em curso', 'Em curso', 'half')}${col('Concluídas', 'Concluída', 'checkC')}</div>`
  });
};

/* ---------------- Agenda fiscal ---------------- */
T['agenda'] = () => {
  const ev = { 10: [['DMR · 18 clientes', ''], ['SS decl. · 22 clientes', '']], 12: [['IVA decl. mensal · 20 clientes', '']], 15: [['Fecho de novembro', '']], 18: [['IRS: pagamento 3.ª prest. · 1 cliente', 'pag']], 21: [['Retenções · 12 clientes', 'pag'], ['SS contrib. · 12 clientes', 'pag'], ['IVA decl. trimestral · 9 clientes', 'pv']], 28: [['IVA pagamento · 20 clientes', 'pag']], 31: [['Modelo 30 · 3 clientes', '']] };
  const dias = [];
  dias.push(`<div class="out vaziodia"><span class="n">30</span></div>`);
  for (let d = 1; d <= 31; d++) dias.push(`<div class="${d === 16 ? 'hoje' : ev[d] ? '' : 'sem'}"><span class="n">${d}${d === 16 ? ' · hoje' : ''}</span>${(ev[d] || []).map(([t, c]) => `<span class="ev ${c}">${t}</span>`).join('')}</div>`);
  for (let d = 1; d <= 3; d++) dias.push(`<div class="out vaziodia"><span class="n">${d}</span></div>`);
  return pagina({
    titulo: 'Agenda fiscal', ativo: 'agenda', crumbs: ['Agenda fiscal'],
    corpo: `${cab('Agenda fiscal', 'Dezembro de 2026', `<span class="pag"><span class="btn">${ic('chevL', 'i-sm')}</span><span class="btn">${ic('chevR', 'i-sm')}</span></span>${btn('Hoje')}<span class="seg"><span class="on">Mês</span><span>Lista</span></span>`)}
<section class="card fill" style="padding:12px 16px 16px"><div class="filtros" style="padding:0 0 12px">${sel('Todas as obrigações', 200)}${sel('Responsável: todos', 190)}<span class="spacer"></span><span class="row wrap legenda-ag" style="gap:14px;font-size:13px;color:var(--ink-2)"><span class="row" style="gap:6px"><span class="ev" style="width:18px;padding:0;height:12px"></span>Declaração</span><span class="row" style="gap:6px"><span class="ev pag" style="width:18px;padding:0;height:12px"></span>Pagamento</span><span class="row" style="gap:6px"><span class="ev pv" style="width:18px;padding:0;height:12px"></span>Prazo por validar</span></span></div>
<div class="cal">${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d) => `<div class="wd">${d}</div>`).join('')}${dias.join('')}</div></section>`
  });
};

/* ---------------- Pedidos de documentos ---------------- */
const PEDIDOS = [
  ['P-0315', 'Mapa de horas e faltas de novembro', 'Padaria Lumivale, Lda', 'SS decl. · nov.', 'imp', '02/12', '14/12', 'Lembrete 1', 'st-ad', '0 de 1'],
  ['P-0318', 'Extratos bancários de novembro', 'Clínica Serravento, Lda', '', '', '12/12', '19/12', 'Enviado', 'st-neutro', '0 de 2'],
  ['P-0312', 'Faturas de compra de novembro', 'Padaria Lumivale, Lda', '', '', '28/11', '10/12', 'Respondido', 'st-ex', '2 de 3'],
  ['P-0320', 'Recibos de renda de novembro', 'Joana Vilarinho', 'IRS · retenções', 'imp', '09/12', '16/12', 'Enviado', 'st-neutro', '0 de 1'],
  ['P-0309', 'Comprovativo de pagamento do IUC', 'Transportes Ribaluz, Lda', '', '', '20/11', '30/11', 'Validado', 'st-ok', '1 de 1'],
  ['P-0307', 'Contrato do novo trabalhador', 'Café Pedrafina, Lda', 'SS decl. · out.', 'fechado', '05/11', '12/11', 'Validado', 'st-ok', '1 de 1']
];
T['pedidos'] = () => pagina({
  titulo: 'Pedidos de documentos', ativo: 'pedidos', crumbs: ['Clientes', 'Pedidos de documentos'],
  corpo: `${cab('Pedidos de documentos', '3 por responder · 1 respondido por validar', btn('Pedir documentos', 'plus', 'btn-primary'))}
<div class="alert info">${ic('link')}<span><b>Pedido ligado a uma obrigação:</b> ao enviar, a obrigação fica "Com impedimento · Documentos", com o assunto do pedido como motivo. O impedimento fecha sozinho quando o pedido for validado ou cancelado.</span></div>
${superficie({
    filtros: `${procura('Procurar pedido ou cliente', 260)}${sel('Cliente: todos', 170)}<span class="spacer"></span><span class="seg"><span class="on">Em aberto <span class="n">4</span></span><span>Validados <span class="n">2</span></span><span>Todos</span></span>`,
    tabela: `<table class="dt"><thead><tr><th>Pedido</th><th class="hide-m">Cliente</th><th class="hide-m">Obrigação ligada</th><th class="hide-m">Itens</th><th class="hide-m r">Prazo</th><th>Estado</th></tr></thead><tbody>
${PEDIDOS.map(([id, a, c, o, imp, , pz, e, k, it]) => `<tr><td><span class="nm dl2">${a}</span><span class="sm">${id}<span class="so-movel"> · ${c}</span></span></td><td class="hide-m">${c}</td><td class="hide-m">${o ? `<span class="nm" style="font-weight:500">${o}</span><span class="sm">${imp === 'imp' ? `${ic('hourglass', 'i-xs')} abriu impedimento Documentos` : `${ic('checkC', 'i-xs')} impedimento fechado ao validar`}</span>` : '<span class="muted">Sem ligação</span>'}</td><td class="hide-m num">${it}</td><td class="hide-m r num">${pz}</td><td><span class="st ${k}">${e}</span></td></tr>`).join('')}</tbody></table>`,
    rodape: pag('1 a 6 de 6')
  })}`
});

/* ---------------- Gestão documental ---------------- */
T['gestao-documental'] = () => pagina({
  titulo: 'Gestão documental', ativo: 'documental', crumbs: ['Clientes', 'Gestão documental'],
  corpo: `${cab('Gestão documental', '1 284 documentos · 6 por validar', btn('Registar documento', 'plus', 'btn-primary'))}
<section class="card" style="padding:12px 16px"><div class="drop">${ic('upload')}<span class="fill"><b>Arraste ficheiros para aqui</b> ou <a href="#">escolha no computador</a><div class="muted xs">PDF, JPG ou PNG até 20 MB. Indique o cliente e o tipo antes de enviar.</div></span>${sel('Cliente', 190)}${sel('Tipo de documento', 190)}</div></section>
${superficie({
    filtros: `${procura('Procurar ficheiro', 240)}${sel('Cliente: todos', 170)}${sel('Tipo: todos', 150)}${sel('Mês: novembro 2026', 190)}<span class="spacer"></span><span class="seg"><span class="on">Todos</span><span>Por validar <span class="n">6</span></span></span>`,
    tabela: `<table class="dt"><thead><tr><th>Documento</th><th class="hide-m">Cliente</th><th class="hide-m">Tipo</th><th class="hide-m">Origem</th><th class="hide-m r">Recebido</th><th>Estado</th></tr></thead><tbody>
${[['extrato_bancario_novembro.pdf', 'Padaria Lumivale, Lda', 'Extrato bancário', 'Portal do cliente', '03/12', 'Validado', 'st-ok'], ['faturas_compra_nov_lote1.pdf', 'Padaria Lumivale, Lda', 'Faturas de compra', 'Pedido P-0312', '09/12', 'Por validar', 'st-ad'], ['comprovativo_DMR_outubro.pdf', 'Padaria Lumivale, Lda', 'Comprovativo de submissão', 'Gabinete', '10/11', 'Validado', 'st-ok'], ['recibo_IUC_2026.pdf', 'Transportes Ribaluz, Lda', 'Comprovativo de pagamento', 'Pedido P-0309', '28/11', 'Validado', 'st-ok'], ['contrato_trabalho_AR.pdf', 'Café Pedrafina, Lda', 'Contrato', 'Pedido P-0307', '10/11', 'Validado', 'st-ok'], ['faturas_venda_nov.zip', 'Gráfica Montelar, Lda', 'Faturas de venda', 'Email', '11/12', 'Por validar', 'st-ad'], ['balancete_novembro.pdf', 'Clínica Serravento, Lda', 'Balancete', 'Gabinete', '15/12', 'Validado', 'st-ok']].map(([f, c, t, o, d, e, k]) => `<tr><td><span class="row" style="gap:10px"><span class="muted">${ic('file')}</span><span style="min-width:0"><span class="nm">${f}</span><span class="sm so-movel">${c}</span></span></span></td><td class="hide-m">${c}</td><td class="hide-m">${t}</td><td class="hide-m">${o}</td><td class="hide-m r num">${d}</td><td><span class="st ${k}">${e}</span></td></tr>`).join('')}</tbody></table>`,
    rodape: pag('1 a 7 de 1 284')
  })}`
});

/* ---------------- Cofre de acessos ---------------- */
T['cofre'] = () => {
  const grupo = (cli, linhas) => `<tr class="grupo-cab"><td colspan="5" class="gc">${cli}</td></tr>${linhas.map(([p, e, u, val]) => `<tr><td><span class="nm" style="font-weight:500">${p}</span><span class="sm so-movel">${u}</span>${val ? `<span class="sm">${val}</span>` : ''}</td><td class="hide-m"><span class="muted">${e}</span></td><td class="hide-m">${u}</td><td><span class="segredo">••••••••</span></td><td class="r"><span class="row" style="justify-content:flex-end;gap:4px"><span class="btn btn-sm btn-icon btn-ghost" title="Mostrar senha">${ic('eye', 'i-sm')}</span><span class="btn btn-sm btn-icon btn-ghost hide-m" title="Copiar">${ic('copy', 'i-sm')}</span><span class="btn btn-sm btn-icon btn-ghost hide-m" title="Abrir endereço">${ic('ext', 'i-sm')}</span></span></td></tr>`).join('')}`;
  return pagina({
    titulo: 'Cofre de acessos', ativo: 'cofre', crumbs: ['Clientes', 'Cofre de acessos'],
    corpo: `${cab('Cofre de acessos', 'Cada consulta de senha fica registada na Auditoria', btn('Novo acesso', 'plus', 'btn-primary'))}
${superficie({
      filtros: `${procura('Procurar cliente ou plataforma', 280)}${sel('Plataforma: todas', 180)}<span class="spacer"></span><span class="seg"><span class="on">Todos</span><span>A expirar <span class="n">2</span></span></span>`,
      tabela: `<table class="dt cofre"><colgroup><col style="width:30%"><col style="width:26%"><col style="width:18%"><col style="width:14%"><col style="width:12%"></colgroup><thead><tr><th>Plataforma</th><th class="hide-m">Endereço</th><th class="hide-m">Utilizador</th><th>Senha</th><th class="r">Ações</th></tr></thead><tbody>
${grupo('Padaria Lumivale, Lda', [['Portal das Finanças', 'portaldasfinancas.gov.pt', '999100200', ''], ['Segurança Social Direta', 'seg-social.pt', '11000000001', 'Representação válida até 30/06/2027']])}
${grupo('Oficina Quintarelo, Lda', [['Segurança Social Direta', 'seg-social.pt', '11000000044', '<span style="color:var(--danger)">Representação expira a 03/01/2027</span>'], ['e-Fatura', 'faturas.portaldasfinancas.gov.pt', '999128246', '']])}
${grupo('Atelier Nortemar, Unip. Lda', [['Portal das Finanças', 'portaldasfinancas.gov.pt', '999170330', '<span style="color:var(--warning)">Nomeação de CC expira a 11/01/2027</span>']])}</tbody></table>`,
      rodape: pag('5 acessos de 3 clientes')
    })}`
  });
};

/* ---------------- Registo de horas ---------------- */
T['registo-horas'] = () => pagina({
  titulo: 'Registo de horas', ativo: 'horas', crumbs: ['Registo de horas'],
  corpo: `${cab('Registo de horas', 'Quarta-feira, 16 de dezembro de 2026', `<span class="seg"><span class="on">Diária</span><span>Mensal</span><span>Resumo</span></span><span class="pag"><span class="btn">${ic('chevL', 'i-sm')}</span><span class="btn">${ic('chevR', 'i-sm')}</span></span>`)}
<div class="grid g84 fill">
${card({ ico: 'clock', h: 'Registos do dia', sub: '4 registos', body: `<table class="dt plain"><thead><tr><th>Cliente e atividade</th><th class="hide-m">Tarefa</th><th class="hide-m">Início</th><th class="r">Duração</th><th class="hide-m"></th></tr></thead><tbody>
${[['Padaria Lumivale, Lda', 'Salários', 'Preparar DMR de novembro', '09:05', '1h 40'], ['Café Pedrafina, Lda', 'Contabilidade', 'Lançamentos de novembro', '11:00', '0h 48'], ['Clínica Serravento, Lda', 'Reunião', 'Fecho de novembro', '14:30', '0h 42'], ['Padaria Lumivale, Lda', 'Salários', 'Preparar DMR de novembro', '15:20', '<span style="color:var(--primario)">a decorrer</span>']].map(([c, a, t, h, d]) => `<tr><td><span class="nm">${c}</span><span class="sm">${a}</span></td><td class="hide-m">${t}</td><td class="hide-m num">${h}</td><td class="r num b">${d}</td><td class="r hide-m"><span class="btn btn-sm btn-icon btn-ghost">${ic('more', 'i-sm')}</span></td></tr>`).join('')}</tbody></table>`, foot: `<span>Total do dia</span><span class="spacer"></span><b class="num" style="color:var(--ink)">3h 10 + cronómetro</b>` })}
${card({ ico: 'plus', h: 'Novo registo', body: `<div class="form-sec">
<div class="field req"><label>Cliente</label><span class="select">Padaria Lumivale, Lda</span></div>
<div class="field"><label>Tarefa</label><span class="select">Preparar DMR de novembro</span></div>
<div class="field req"><label>Atividade</label><span class="select">Salários</span></div>
<div class="grid g2" style="gap:10px"><div class="field req"><label>Data</label><span class="input">16/12/2026</span></div><div class="field req"><label>Duração</label><span class="input ph">ex.: 1h 30</span></div></div>
<div class="field"><label>Nota</label><span class="input area ph">O que foi feito</span></div></div>`, foot: `<span class="spacer"></span>${btn('Limpar')}${btn('Guardar registo', '', 'btn-primary')}` })}
</div>`
});

/* ---------------- Permissões ---------------- */
const PESSOAS = [['HM', 'Helena Matos', 'Sócia-gerente', 'Administrador', 'Hoje 09:12'], ['RC', 'Rui Carvalho', 'Contabilista certificado', 'Contabilista', 'Hoje 08:47'], ['IB', 'Inês Barros', 'Contabilista certificada', 'Contabilista', 'Ontem 18:02'], ['SN', 'Sofia Neves', 'Técnica', 'Técnico', 'Hoje 08:58'], ['TF', 'Tiago Freitas', 'Técnico', 'Técnico', 'Hoje 09:30'], ['PA', 'Pedro Antunes', 'Técnico de contabilidade', 'Técnico', '15/12'], ['CD', 'Carla Duarte', 'Administrativa financeira', 'Administrativo', 'Hoje 10:04'], ['NT', 'Nuno Teixeira', 'Administrativo', 'Administrativo', '—']];
T['permissoes'] = () => pagina({
  titulo: 'Permissões', ativo: 'permissoes', crumbs: ['Gestão do gabinete', 'Permissões'],
  corpo: `${cab('Permissões', '8 pessoas · 4 cargos', `${btn('Configurar cargos', 'cog')}${btn('Convidar pessoa', 'plus', 'btn-primary')}`)}
<div class="grid g93 fill">
${superficie({
    filtros: `${procura('Procurar pessoa', 240)}${sel('Cargo: todos', 160)}<span class="spacer"></span><span class="seg"><span class="on">Ativas <span class="n">7</span></span><span>Desativadas <span class="n">1</span></span></span>`,
    tabela: `<table class="dt"><thead><tr><th>Pessoa</th><th>Cargo</th><th class="hide-m">Último acesso</th><th class="r">Ações</th></tr></thead><tbody>
${PESSOAS.map(([i, n, f, c, u], k) => `<tr${k === 7 ? ' style="opacity:.6"' : ''}><td><span class="row" style="gap:10px">${av(i)}<span><span class="nm">${n}</span><span class="sm">${f}</span></span></span></td><td><span class="st ${c === 'Administrador' ? 'st-rv' : 'st-neutro'}">${c}</span>${k === 7 ? ' <span class="st st-neutro">Desativada</span>' : ''}</td><td class="hide-m num">${u}</td><td class="r" style="position:relative"><span class="btn btn-sm${k === 3 ? ' foco' : ''}">${ic('more', 'i-sm')}<span class="hide-m">Ações</span></span>${k === 3 ? `<div class="menu"><a>${ic('user', 'i-sm')}Mudar cargo</a><a>${ic('key', 'i-sm')}Repor palavra-passe</a><a>${ic('logout', 'i-sm')}Terminar sessões</a><hr><a class="perigo">${ic('ban', 'i-sm')}Desativar conta</a></div>` : ''}</td></tr>`).join('')}</tbody></table>`,
    rodape: pag('1 a 8 de 8')
  })}
${card({ ico: 'shield', h: 'Cargos', body: `<div>${[['Administrador', '1 pessoa', 'Tudo, incluindo permissões e configurações'], ['Contabilista', '2 pessoas', 'Clientes, obrigações, cofre e aprovações'], ['Técnico', '3 pessoas', 'Clientes atribuídos, tarefas e horas'], ['Administrativo', '2 pessoas', 'Pedidos e documentos; sem cofre']].map(([c, q, d]) => `<div class="lista-linha" style="align-items:flex-start"><span class="fill"><div class="b">${c} <span class="muted small" style="font-weight:400">· ${q}</span></div><div class="muted xs">${d}</div></span></div>`).join('')}</div>`, foot: `<span class="spacer"></span>${btn('Configurar', 'cog', 'btn-sm')}` })}
</div>`
});

/* ---------------- Auditoria ---------------- */
T['auditoria'] = () => pagina({
  titulo: 'Auditoria', ativo: 'auditoria', crumbs: ['Gestão do gabinete', 'Auditoria'],
  corpo: `${cab('Auditoria', 'Registo de ações dos últimos 90 dias. Só leitura.', btn('Exportar CSV', 'download'))}
${superficie({
    filtros: `${procura('Procurar ação ou cliente', 240)}${sel('Pessoa: todas', 160)}${sel('Ação: consulta de senha', 220)}${sel('Últimos 30 dias', 170)}<a class="btn btn-ghost" href="#">${ic('x', 'i-sm')}Limpar filtros</a>`,
    tabela: `<table class="dt aud"><colgroup><col style="width:150px"><col style="width:190px"><col style="width:220px"><col><col style="width:130px"></colgroup><thead><tr><th>Data</th><th class="hide-m">Pessoa</th><th class="hide-m">Cliente</th><th>Ação e detalhe</th><th class="hide-m">Origem</th></tr></thead><tbody>
${[['16/12/2026 10:14', 'SN', 'Sofia Neves', 'Padaria Lumivale, Lda', 'Consultou senha', 'Segurança Social Direta · motivo: enviar DMR', '192.0.2.14'], ['16/12/2026 09:41', 'RC', 'Rui Carvalho', 'Associação Cultural e Recreativa dos Amigos de Vale Formoso', 'Consultou senha', 'Portal das Finanças · motivo: IES', '192.0.2.21'], ['15/12/2026 17:03', 'TF', 'Tiago Freitas', 'Oficina Quintarelo, Lda', 'Consultou senha', 'e-Fatura · motivo: comunicação de faturas', '192.0.2.33'], ['15/12/2026 11:26', 'SN', 'Sofia Neves', 'Padaria Lumivale, Lda', 'Copiou senha', 'Portal das Finanças', '192.0.2.14'], ['12/12/2026 16:50', 'IB', 'Inês Barros', 'Café Pedrafina, Lda', 'Consultou senha', 'Segurança Social Direta · reautenticação pedida', '192.0.2.40'], ['09/12/2026 08:58', 'PA', 'Pedro Antunes', 'Gráfica Montelar, Lda', 'Consultou senha', 'Portal das Finanças · motivo: IVA', '192.0.2.52']].map(([d, i, n, c, a, det, o]) => `<tr><td class="num">${d}</td><td class="hide-m">${pessoa(i, n)}</td><td class="hide-m"><span class="corta" title="${c}">${c}</span></td><td><span class="nm" style="font-weight:500">${a}</span><span class="sm">${det}<span class="so-movel"> · ${n}</span></span></td><td class="hide-m num muted">${o}</td></tr>`).join('')}</tbody></table>`,
    rodape: pag('1 a 6 de 42')
  })}`
});

/* ---------------- Configurações ---------------- */
T['configuracoes'] = () => pagina({
  titulo: 'Configurações', ativo: 'configuracoes', crumbs: ['Gestão do gabinete', 'Configurações'],
  corpo: `${cab('Configurações', 'Dados do gabinete e regras usadas em toda a aplicação')}
<div class="grid g2 fill" style="grid-auto-rows:1fr">
${card({ ico: 'building', h: 'Gabinete', tools: btn('Editar', 'edit', 'btn-sm'), body: `<dl class="dl" style="margin:0"><dt>Nome</dt><dd>Razão Dinâmica, Lda</dd><dt>NIF</dt><dd class="num">999 000 001</dd><dt>Morada</dt><dd>Rua Exemplo, 10 · 4000-000 Porto</dd><dt>Email</dt><dd>geral@gabinete.exemplo.invalid</dd></dl>` })}
${card({ ico: 'cal', h: 'Regras fiscais', tools: `<span class="st st-neutro">${ic('lock')}Só consulta</span>`, body: `<dl class="dl" style="margin:0"><dt>Calendário fiscal</dt><dd>2026 · atualizado a 01/12</dd><dt>Prazos com tolerância</dt><dd>Não</dd><dt>Prazo interno</dt><dd>3 dias úteis antes do legal</dd><dt>Novas obrigações</dt><dd>Criadas no dia 1 de cada mês</dd></dl>`, foot: `<span>Alterações às regras fiscais são feitas pelo suporte.</span>` })}
${card({ ico: 'inbox', h: 'Pedidos de documentos', tools: btn('Editar', 'edit', 'btn-sm'), body: `<dl class="dl" style="margin:0"><dt>Prazo por omissão</dt><dd>7 dias</dd><dt>Lembretes</dt><dd>3 dias antes e no próprio dia</dd><dt>Ligar a obrigação</dt><dd>Abre impedimento "Documentos"</dd><dt>Fechar impedimento</dt><dd>Quando o pedido é validado</dd></dl>` })}
${card({ ico: 'shield', h: 'Segurança', tools: btn('Editar', 'edit', 'btn-sm'), body: `<div>${[['Dois fatores obrigatórios', true], ['Reautenticar para ver senhas do cofre', true], ['Terminar sessão após 30 min sem atividade', true], ['Permitir acesso fora do horário', false]].map(([t, on]) => `<div class="lista-linha"><span class="fill">${t}</span><span class="toggle${on ? ' on' : ''}"></span></div>`).join('')}</div>` })}
</div>`
});

/* ---------------- Novo cliente ---------------- */
T['novo-cliente'] = () => pagina({
  titulo: 'Novo cliente', ativo: 'carteira', crumbs: ['Clientes', 'Novo cliente'],
  corpo: `${cab('Novo cliente', 'Os campos com * são obrigatórios. As obrigações do mês são criadas ao guardar.')}
<div class="grid g2">
${card({ ico: 'building', h: 'Identificação', body: `<div class="form-sec">
<div class="field req"><label>Nome ou denominação</label><span class="input">Oficina Quintarelo, Lda</span></div>
<div class="grid g2" style="gap:12px"><div class="field req"><label>NIF</label><span class="input num">999 128 246</span><span class="hint">${ic('checkC', 'i-xs')} NIF válido</span></div><div class="field req"><label>Tipo</label><span class="seg" style="width:fit-content"><span class="on">Coletiva</span><span>Singular</span></span></div></div>
<div class="grid g2" style="gap:12px"><div class="field"><label>CAE principal</label><span class="input">45200 · Manutenção de veículos</span></div><div class="field"><label>Início de atividade</label><span class="input">05/2019</span></div></div></div>` })}
${card({ ico: 'file', h: 'Enquadramento fiscal', body: `<div class="form-sec">
<div class="grid g2" style="gap:12px"><div class="field req"><label>Regime de IVA</label><span class="select">Trimestral</span></div><div class="field req"><label>Contabilidade</label><span class="select">Organizada</span></div></div>
<div class="field"><label>Obrigações a acompanhar</label><div class="row wrap" style="gap:14px 18px">${['IVA', 'DMR', 'SS decl.', 'Retenções', 'e-fatura', 'IES', 'Modelo 22'].map((o, k) => `<span class="check"><span class="cb${k < 6 ? ' on' : ''}"></span>${o}</span>`).join('')}</div><span class="hint">Sugeridas a partir do tipo e do regime. Pode alterar depois na ficha.</span></div></div>` })}
${card({ ico: 'phone', h: 'Contactos', body: `<div class="form-sec">
<div class="field req"><label>Contacto principal</label><span class="input">André Quintarelo</span></div>
<div class="grid g2" style="gap:12px"><div class="field req"><label>Email</label><span class="input">geral@cliente9.exemplo.invalid</span></div><div class="field"><label>Telefone</label><span class="input ph">+351 …</span></div></div>
<span class="check"><span class="cb on"></span>Convidar para o Portal do cliente</span></div>` })}
${card({ ico: 'users', h: 'Equipa e avença', body: `<div class="form-sec">
<div class="grid g2" style="gap:12px"><div class="field req"><label>Contabilista certificado</label><span class="select">Rui Carvalho</span></div><div class="field"><label>Técnico</label><span class="select">Tiago Freitas</span></div></div>
<div class="grid g2" style="gap:12px"><div class="field"><label>Avença mensal</label><span class="input">180 €</span></div><div class="field"><label>Cliente desde</label><span class="input">12/2026</span></div></div></div>` })}
</div>
<div class="form-pe"><span class="muted small fill">Rascunho guardado neste navegador às 10:22</span>${btn('Cancelar')}${btn('Guardar cliente', 'check', 'btn-primary')}</div>`
});

/* ---------------- Portal do cliente ---------------- */
T['portal-cliente'] = () => pagina({
  titulo: 'Portal do cliente', semShell: true,
  corpo: `<header class="portal-top"><div class="inner"><img src="assets/logo-razao-dinamica-colorida.png" alt="Razão Dinâmica"><span class="cl">Padaria Lumivale, Lda</span><span class="spacer"></span><span class="theme-sw"><button class="icon-btn tema-claro" aria-label="Tema claro">${ic('sun')}</button><button class="icon-btn tema-escuro" aria-label="Tema escuro">${ic('moon')}</button></span><span class="row hide-m" style="gap:8px">${av('MR')}<span class="small">Marta Ribeiro</span></span>${btn('Sair', 'logout', 'btn-sm')}</div>
<nav class="portal-nav"><span class="on">Pedidos</span><span>Documentos</span><span>Mensagens</span><span>Dados da empresa</span></nav></header>
<main class="portal-main">
<div><h1 style="font-size:24px">Bom dia, Marta</h1><div class="muted small">O gabinete pediu 1 documento com prazo a 14/12. Envie-o assim que puder: a declaração à Segurança Social está à espera dele.</div></div>
<section class="card"><div class="card-head"><span class="ico">${ic('inbox')}</span><div class="row"><h2>Mapa de horas e faltas de novembro</h2></div><span class="tools"><span class="st st-at">${ic('timer')}Prazo 14/12 ultrapassado</span></span></div>
<div class="muted small" style="margin-bottom:12px">Pedido P-0315 · enviado por Sofia Neves a 02/12 · lembrete enviado a 09/12</div>
<div class="lista-linha"><span class="cb"></span><span class="fill"><div class="b">Mapa de horas e faltas de todos os trabalhadores (novembro)</div><div class="muted xs">Excel ou PDF. Inclua férias e baixas.</div></span><span class="st st-neutro">Em falta</span></div>
<div class="drop" style="margin-top:12px">${ic('upload')}<span class="fill"><b>Arraste o ficheiro para aqui</b> ou <a href="#">escolha no computador</a><div class="muted xs">PDF, XLSX, JPG ou PNG até 20 MB</div></span>${btn('Enviar', 'send', 'btn-primary')}</div></section>
<div class="grid g2">
${card({ ico: 'file', h: 'Últimos documentos enviados', body: `<div>${[['faturas_compra_nov_lote1.pdf', '09/12', 'Recebido', 'st-ex'], ['extrato_bancario_novembro.pdf', '03/12', 'Validado', 'st-ok']].map(([f, d, e, k]) => `<div class="lista-linha"><span class="muted">${ic('file')}</span><span class="fill"><div class="b">${f}</div><div class="muted xs">Enviado a ${d}</div></span><span class="st ${k}">${e}</span></div>`).join('')}</div>` })}
${card({ ico: 'msg', h: 'Mensagens', more: 'Ver todas', body: `<div class="tl"><div><span class="dot"></span><span><b>Sofia Neves</b> · Olá Marta, falta só o mapa de horas de novembro para fecharmos a SS.</span><span class="q">09/12</span></div><div><span class="dot"></span><span><b>Marta Ribeiro</b> · Envio até sexta.</span><span class="q">Ontem</span></div></div>` })}
</div>
<div class="muted xs" style="text-align:center">Razão Dinâmica · Portal do cliente · <a href="#">Informação legal</a></div>
</main>`
});

export default T;
