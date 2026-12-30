/* Regras de interface por perfil: entrada, navegação, módulos disponíveis, próxima ação e período.
   Usado pelo app.js (window.RDUI) e pelos testes em Node (module.exports). Sem dependências. */
(function (raiz) {
  'use strict';
  const ALL = ['AF', 'AD'];
  const GESTAO = ['AD', 'AF']; // Administrativo gere a plataforma (DECISIONS 2026-12-14)
  const ADMIN = ['AD']; // contas, permissões e registo de ações
  // A matriz mostrada ao Administrador nega Honorários e Rentabilidade ao Administrativo; DECISIONS 2026-12-14 concede.
  // Até o Luiz decidir, vale a regra mais restritiva (só ecrãs: não há endpoint próprio destes módulos).
  const FINANCAS = ['AD'];

  // slug: [rótulo, ícone, perfis, ecrãs filhos]
  const ECRAS = {
    'acompanhamento-producao': ['Acompanhamento', 'i-chart', ['AD', 'PR']],
    's03-dashboard': ['Painel', 'i-grid', ALL],
    'meu-trabalho': ['O meu trabalho', 'i-user', ALL],
    's11-tarefas-lista': ['Tarefas', 'i-tasks', ALL, ['s12-tarefas-kanban', 's13-detalhe-tarefa']],
    's10-calendario-fiscal': ['Agenda fiscal', 'i-cal', ALL],
    's19-registo-horas': ['Registo de horas', 'i-clock', ALL],
    's04-clientes': ['Carteira de clientes', 'i-building', ALL, ['s05-novo-cliente', 's06-ficha-cliente']],
    's18-pedidos-documentos': ['Pedidos de documentos', 'i-inbox', ALL],
    's17-documentos': ['Gestão documental', 'i-file', ALL],
    's07-cofre-acessos': ['Cofre de acessos', 'i-key', ALL],
    's21-leads': ['Leads', 'i-funnel', ALL],
    's08-mapa-mensal': ['Mapa mensal', 'i-map', ALL, ['s09-detalhe-obrigacao']],
    's14-fecho-mensal': ['Fecho mensal', 'i-check-sq', ALL],
    's15-contratos': ['Contratos e avenças', 'i-contract', GESTAO],
    's16-honorarios': ['Honorários e cobranças', 'i-euro', FINANCAS],
    's20-rentabilidade': ['Rentabilidade', 'i-chart', FINANCAS],
    's22-equipa': ['Equipa', 'i-users', GESTAO],
    's23-permissoes': ['Utilizadores e permissões', 'i-shield', ADMIN],
    's24-relatorios': ['Relatórios', 'i-report', ALL],
    's25-auditoria': ['Auditoria', 'i-audit', ADMIN],
    's26-integracoes': ['Integrações', 'i-plug', GESTAO],
    'regras-fiscais': ['Regras fiscais', 'i-check-sq', ALL],
    's27-configuracoes': ['Configurações', 'i-gear', ALL]
  };
  // Ecrãs que, ligados ao servidor, ainda não têm dados reais: mostram indisponibilidade em vez de zeros ou exemplos.
  const SEM_DADOS_REAIS = ['s15-contratos', 's16-honorarios', 's22-equipa', 's24-relatorios', 's26-integracoes'];
  // Fora do âmbito do MVP (D03): em modo real saem do menu e o endereço direto volta ao início.
  // O código dos ecrãs fica intacto; para reverter basta retirar o slug desta lista.
  const OCULTOS_MVP = ['s15-contratos', 's16-honorarios', 's20-rentabilidade', 's22-equipa', 's24-relatorios', 's26-integracoes',
    'navegacao', 'guia-estilo', 'estados', 'index', 'motor', 'regras-fiscais'];

  const GRUPOS = {
    // Proprietário (só leitura): apenas o Acompanhamento da produção.
    PR: [
      { g: 'Painel', flat: true, items: ['acompanhamento-producao'] }
    ],
    // Administrativo: só o trabalho do dia (painel geral, o meu trabalho, tarefas, agenda, horas), clientes e mapa mensal (obrigações).
    AF: [
      { g: 'Trabalho', flat: true, items: ['s03-dashboard', 'meu-trabalho', 's11-tarefas-lista', 's10-calendario-fiscal', 's19-registo-horas'] },
      { g: 'Clientes', icon: 'i-users', items: ['s04-clientes', 's18-pedidos-documentos', 's17-documentos', 's07-cofre-acessos', 's21-leads'] },
      { g: 'Operação fiscal', icon: 'i-map', items: ['s08-mapa-mensal'] }
    ],
    // Administrador: painel de risco como entrada, operação e gestão.
    AD: [
      { g: 'Painel', flat: true, items: ['acompanhamento-producao', 's03-dashboard', 'meu-trabalho', 's11-tarefas-lista', 's10-calendario-fiscal'] },
      { g: 'Clientes', icon: 'i-users', items: ['s04-clientes', 's18-pedidos-documentos', 's17-documentos', 's07-cofre-acessos', 's21-leads'] },
      { g: 'Operação fiscal', icon: 'i-map', items: ['s08-mapa-mensal'] },
      { g: 'Financeiro', icon: 'i-contract', items: ['s15-contratos', 's16-honorarios', 's19-registo-horas', 's20-rentabilidade'] },
      { g: 'Gestão do gabinete', icon: 'i-gear', items: ['s22-equipa', 'regras-fiscais', 's23-permissoes', 's24-relatorios', 's25-auditoria', 's26-integracoes', 's27-configuracoes'] }
    ]
  };

  /* C1: perfis do servidor (worker/perfis.mjs) mapeados para os dois menus. SG e AD usam o do Administrador;
     CC, TC e AU usam o do Administrativo sem os ecrãs que o servidor lhes recusa (cofre) ou que são gestão do AF. */
  const MENU_DE = { SG: 'AD', AD: 'AD', AF: 'AF', CC: 'AF', TC: 'AF', AU: 'AF' };
  const SO_GESTAO = ['s07-cofre-acessos', 's15-contratos', 's16-honorarios', 's20-rentabilidade', 's22-equipa', 's26-integracoes'];
  const VEDADOS = { CC: SO_GESTAO, TC: SO_GESTAO, AU: SO_GESTAO };
  const papelDe = (perfil) => MENU_DE[perfil] || 'AF';
  // Cargos (2026-12-15): o cargo de sistema usa o menu do Administrador; os outros, o do Administrativo filtrado pelas permissões.
  // O Proprietário (só leitura) usa o menu da gestão, com Painel como entrada; as permissões do cargo escondem tudo o que não pode abrir.
  const papelDoCargo = (cargo) => (cargo?.sistema ? 'AD' : cargo?.id === 'proprietario' ? 'PR' : 'AF');
  // Ecrãs cuja abertura depende de permissões (basta uma). Os restantes seguem o papel do menu.
  const REQUER_PERM = { 's21-leads': ['leads.gerir'], 's07-cofre-acessos': ['cofre.revelar', 'acessos.criar', 'acessos.editar'], 's23-permissoes': ['equipa.gerir', 'cargos.gerir'], 's25-auditoria': ['auditoria.consultar'], 'acompanhamento-producao': ['acompanhamento.consultar'] };

  const ecraPai = (slug) => {
    if (ECRAS[slug]) return slug;
    for (const [k, v] of Object.entries(ECRAS)) if ((v[3] || []).includes(slug)) return k;
    return null;
  };
  // Ecrãs fora do menu (índice, guia, portal) não têm regra aqui e ficam abertos, como antes.
  // perfil (opcional): perfil real do servidor; sem ele (protótipo) vale só o papel do menu.
  // perm (opcional, modo real): permissões do cargo; quando existe, substitui as regras por perfil.
  // D3 (decisão do PO, 2026-12-15): em modo real só abre por URL o que está no menu do cargo; o Worker volta a verificar.
  const noMenu = (p, papel) => (GRUPOS[papel] || GRUPOS.AF).some((g) => g.items.includes(p));
  const permitido = (slug, papel, perfil, perm) => {
    const p = ecraPai(slug); if (!p) return true;
    if (perm) return noMenu(p, papel) && (REQUER_PERM[p] ? REQUER_PERM[p].some((k) => perm.has(k)) : ECRAS[p][2].includes(papel));
    return ECRAS[p][2].includes(papel) && !(VEDADOS[perfil] || []).includes(p);
  };
  // UX-006: ecrã que não consta do menu de nenhum cargo (ex.: Fecho mensal) não faz parte desta versão; não é falta de permissão.
  const foraDoMenu = (slug) => { const p = ecraPai(slug); return !!p && !Object.values(GRUPOS).some((gs) => gs.some((g) => g.items.includes(p))); };
  const ocultoMvp = (slug, real) => !!real && OCULTOS_MVP.includes(ecraPai(slug) || slug);
  const disponivel = (slug, real) => !real || (!SEM_DADOS_REAIS.includes(ecraPai(slug)) && !ocultoMvp(slug, real));
  // A pré-visualização só apresenta o nome do módulo. Não concede acesso às suas funções.
  const emConstrucao = (slug, real) => !!real && Object.hasOwn(ECRAS, ecraPai(slug)) && ocultoMvp(slug, true);
  const visivelNoMenu = (slug, papel, real, perfil, perm) => permitido(slug, papel, perfil, perm) && disponivel(slug, real);

  // Grupos com um só item viram ligação direta; grupos vazios desaparecem.
  function navegacao(papel, real, perfil, perm) {
    return (GRUPOS[papel] || GRUPOS.AF).map((g) => {
      const items = g.items.filter((s) => visivelNoMenu(s, papel, real, perfil, perm) ).map((s) => ({ slug: s, label: ECRAS[s][0], icon: ECRAS[s][1], construcao: emConstrucao(s, real) }));
      return { g: g.g, icon: g.icon, flat: g.flat || items.length === 1, items };
    }).filter((g) => g.items.length);
  }
  const inicio = (papel) => (papel === 'AD' ? 's03-dashboard' : papel === 'PR' ? 'acompanhamento-producao' : 'meu-trabalho');

  // Próxima ação descrita a partir das transições existentes; nunca executa nada sozinha.
  const PROXIMA_OBRIGACAO = {
    pe: 'Iniciar execução', ad: 'Resolver o impedimento', ex: 'Enviar para revisão', rv: 'Rever e aprovar',
    ps: 'Submeter e registar comprovativo', su: 'Confirmar conclusão', bl: 'Resolver o impedimento'
  };
  function proximaAcao(tipo, estado) {
    if (tipo === 'Obrigação') return PROXIMA_OBRIGACAO[estado] || 'Abrir detalhe';
    if (tipo === 'Tarefa') return estado === 'Concluída' ? 'Reabrir se necessário' : 'Concluir tarefa';
    if (tipo === 'Pedido') return /por validar/.test(estado) ? 'Conferir documentos' : 'Aguardar resposta do cliente';
    return 'Abrir detalhe';
  }

  /* Próximo passo em linguagem simples para o trabalho aberto em «O meu trabalho» (17/12).
     Diz o que fazer e onde, sem siglas; a fila mostra o quê, o painel mostra o como. Nunca executa nada. */
  const PASSO_OBRIGACAO = {
    pe: ['Começar o trabalho', 'Quando começar, mude o estado para «Em execução» em «Atualizar obrigação». Se faltar algo do cliente, registe um impedimento.'],
    ex: ['Preparar e enviar para revisão', 'Quando a preparação estiver feita, mude o estado para «Em revisão».'],
    rv: ['Rever o trabalho', 'Se estiver certo, mude para «Pronta para submissão». Se precisar de correções, volte a «Em execução».'],
    ps: ['Submeter no portal', 'Submeta a declaração e mude o estado para «Submetida», com o número do comprovativo.'],
    su: ['Confirmar a conclusão', 'Quando a entrega ou o pagamento estiver confirmado, mude o estado para «Concluída».']
  };
  function guiaTrabalho(it) {
    if (!it) return null;
    const atraso = it.atraso ? 'Já passou do prazo. ' : '';
    const tom = it.atraso ? 'risco' : it.bloqueio || it.decidir || it.regime ? 'aviso' : 'normal';
    if (it.regime) return { tom, titulo: 'Confirmar o regime de IVA', texto: 'Enquanto o regime não estiver confirmado, este cliente não tem obrigações de IVA. Confira o enquadramento e confirme na ficha do cliente.' };
    if (it.tipo === 'Pedido') return it.conferir
      ? { tom: 'aviso', titulo: 'Conferir os documentos recebidos', texto: 'O cliente já enviou. Veja os documentos abaixo e aceite ou peça de novo.' }
      : { tom, titulo: 'Aguardar o cliente', texto: atraso + 'Os documentos ainda não chegaram. Não há nada a fazer até o cliente responder; pode lembrá-lo pelo contacto habitual.' };
    if (it.tipo === 'Tarefa') return it.estado === 'Em curso'
      ? { tom, titulo: 'Terminar a tarefa', texto: atraso + 'Quando acabar, carregue em «Concluir».' }
      : { tom, titulo: 'Fazer a tarefa', texto: atraso + 'Faça o que a tarefa pede e, quando acabar, carregue em «Concluir».' };
    if (it.tipo === 'Obrigação') {
      if (it.decidir) return { tom, titulo: 'Decidir se esta obrigação se mantém', texto: atraso + 'Algo mudou na ficha do cliente. Escolha «Manter» ou «Não aplicável» no aviso abaixo.' };
      if (it.bloqueio) {
        const falta = (it.imp || []).map((i) => i.motivo).filter(Boolean)[0];
        return { tom, titulo: 'Resolver o impedimento', texto: atraso + (falta ? `Falta: ${falta}. ` : '') + 'Quando estiver resolvido, carregue em «Resolver» no quadro «Impedimentos».' };
      }
      const p = PASSO_OBRIGACAO[it.estado];
      if (p) return { tom, titulo: p[0], texto: atraso + p[1] };
    }
    return null;
  }
  // O que cada filtro da fila mostra, em palavras simples.
  const DICA_FILTRO = {
    todas: 'Todo o trabalho em aberto. O mais urgente aparece primeiro.',
    prioridades: 'O que precisa de si hoje: atrasos, prazos de hoje, impedimentos e decisões.',
    atraso: 'Já passou do prazo. Comece por aqui.',
    hoje: 'O prazo termina hoje.',
    impedimento: 'Parado à espera de algo, por exemplo documentos do cliente.',
    resposta: 'Pedidos enviados ao cliente que ainda não tiveram resposta.',
    tarefas: 'Só as tarefas internas, sem obrigações fiscais.',
    proximos: 'Prazos que ainda não chegaram, do mais próximo ao mais distante.',
    semana: 'Prazos desta semana.', espera: 'À espera do cliente ou de terceiros.', 'tarefas-hoje': 'Tarefas com prazo hoje.'
  };

  // Data de hoje no fuso do gabinete, como data local à meia-noite.
  function hojeEm(fuso, agora) {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: fuso || 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora || new Date());
    const [y, m, d] = p.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  // Período de trabalho: mês de referência anterior ao atual (prazos de M caem em M+1 e M+2).
  const periodoPadrao = (hoje) => { const d = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1); return { y: d.getFullYear(), m: d.getMonth() }; };

  // Meses de referência com prazos no mês de hoje: do próprio mês (IRC, IES) até três antes (IVA de junho vence em setembro).
  const periodosComPrazos = (hoje) => [3, 2, 1, 0].map((n) => { const d = new Date(hoje.getFullYear(), hoje.getMonth() - n, 1); return [d.getFullYear(), d.getMonth()]; });

  // Mesma permissão que worker/obrigacoes.mjs exige; sem ela só se consulta.
  // Exportação da carteira: mesmas colunas do modelo de importação, incluindo primeiro_mes (AAAA-MM; vazio se não definido).
  const CABECALHO_CARTEIRA = ['nome', 'nif', 'tipo', 'estado', 'regime', 'cc', 'tecnico', 'cae', 'email', 'telefone', 'servicos', 'primeiro_mes'];
  const linhasCarteira = (lista, users, real = true) => {
    const quem = (id) => { const u = (users || []).find((x) => x.id === id); return u ? (u.email || u.name) : ''; };
    const dig = (v) => String(v ?? '').replace(/\D/g, '');
    const corta = (l) => (real ? l : l.slice(0, -1)); // demonstração: formato anterior, sem primeiro_mes
    return [corta(CABECALHO_CARTEIRA), ...lista.map((c) => corta([c.name, dig(c.nif), c.type, c.status, c.regime, quem(c.cc), quem(c.tc), c.cae || '', c.email || '', c.phone || '', (c.tags || []).join('|'), c.firstMonth || '']))];
  };
  // Fórmulas em folhas de cálculo: prefixo ' em células que começam por = + - @ e não são só números (telefones mantêm-se).
  const csvDeLinhas = (linhas) => {
    const cel = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && !/^[+\d ().-]+$/.test(s)) s = "'" + s; return /[";\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    return '\ufeff' + linhas.map((l) => l.map(cel).join(';')).join('\r\n');
  };
  const validaRegras = (perm) => !!perm?.has('obrigacoes.validar_regras'); // só o Administrador valida regras
  const confirmaRegime = (perm) => !!perm?.has('obrigacoes.regras');
  // Prazo de uma regra por extenso. meses: mês fixo (0-11) das obrigações anuais.
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  function prazoRegra(r, meses) {
    if (!r.confirmado) return 'Sem data confirmada';
    const [mais, dia] = r.prazo;
    if (meses) return dia + ' de ' + meses.map((m) => MESES[m]).join(' e ');
    const base = (dia ? 'Dia ' + dia + ' do ' : 'Último dia do ') + (mais === 1 ? 'mês seguinte' : mais + '.º mês seguinte');
    return base + (r.agosto ? '. Se cair em agosto: ' + r.agosto[1] + ' de ' + MESES[r.agosto[0]] : '');
  }

  // Até n itens alternando entre grupos já ordenados (um tipo de urgência não esconde os outros).
  function intercalar(grupos, n) {
    const g = grupos.map((x) => x.slice()); const out = [];
    while (out.length < n && g.some((x) => x.length)) for (const x of g) if (x.length && out.length < n) out.push(x.shift());
    return out;
  }

  // Filtros da fila de O meu trabalho (?f=). d: dias até ao prazo (negativo = passou); inicioSemana: dias até segunda-feira.
  // Cada indicador do topo conta com o mesmo filtro que abre ao clicar.
  function passaTrabalho(it, f, d, inicioSemana) {
    // O cliente já entregou: o prazo do pedido deixou de contar como atraso.
    if (it.conferir && ['hoje', 'atraso', 'proximos'].includes(f)) return false;
    if (it.regime) return ['todas', 'prioridades'].includes(f);
    if (f === 'hoje') return d === 0;
    if (f === 'semana') return d >= inicioSemana && d < inicioSemana + 7;
    // Com impedimento e já fora do prazo continua «Em atraso» (decisão de 17/12).
    if (f === 'atraso') return it.atraso || d < 0 && !it.porValidar;
    if (f === 'espera') return it.espera;
    if (f === 'tarefas') return it.tipo === 'Tarefa';
    if (f === 'impedimento') return it.tipo === 'Obrigação' && !!it.bloqueio;
    if (f === 'tarefas-hoje') return it.tipo === 'Tarefa' && d === 0;
    if (f === 'proximos') return d >= 0;
    if (f === 'resposta') return it.tipo === 'Pedido' && !it.conferir;
    if (f === 'prioridades') return it.conferir || it.tipo !== 'Pedido' && (d <= 0 || it.atraso || it.bloqueio || it.decidir);
    return true;
  }

  // Sinais extra de uma célula do Mapa, além do código e da cor da etapa: atraso, impedimento aberto e prazo por validar.
  const MARCAS_CELULA = [
    { id: 'at', label: 'Em atraso', canto: 'canto vermelho em cima à direita' },
    { id: 'imp', label: 'Com impedimento', canto: 'canto âmbar em baixo à esquerda' },
    { id: 'pv', label: 'Prazo por validar', canto: 'canto âmbar em cima à esquerda' }
  ];
  function marcasCelula(cell) {
    if (!cell || cell.st === 'na') return [];
    const on = { at: cell.shown === 'at', imp: !!cell.trava, pv: !!cell.passouPorValidar };
    return MARCAS_CELULA.filter((m) => on[m.id]);
  }

  // Quadro de tarefas: o que é preciso para largar uma tarefa noutra coluna.
  // Hoje o servidor só pede o novo estado, por isso REQUISITOS_MOVER está vazio e a mudança grava logo.
  // Uma regra { para, de?, campos: [{ nome, rotulo, tipo: 'texto' | 'nota' }] } faz abrir uma janela antes de gravar.
  const ESTADOS_TAREFA = ['A fazer', 'Em curso', 'Concluída'];
  const REQUISITOS_MOVER = [];
  function moverTarefa(t, para, regras = REQUISITOS_MOVER) {
    if (!t || !ESTADOS_TAREFA.includes(para) || t.col === para) return null;
    const campos = regras.filter((r) => r.para === para && (!r.de || r.de === t.col)).flatMap((r) => r.campos || []);
    return { para, campos };
  }

  const api = { emConstrucao, passaTrabalho, moverTarefa, ESTADOS_TAREFA, REQUISITOS_MOVER, marcasCelula, MARCAS_CELULA, papelDe, papelDoCargo, REQUER_PERM, MENU_DE, VEDADOS, intercalar, ALL, GESTAO, ADMIN, FINANCAS, ECRAS, SEM_DADOS_REAIS, OCULTOS_MVP, ecraPai, permitido, foraDoMenu, disponivel, ocultoMvp, navegacao, inicio, proximaAcao, guiaTrabalho, DICA_FILTRO, hojeEm, periodoPadrao, periodosComPrazos, linhasCarteira, csvDeLinhas, CABECALHO_CARTEIRA, validaRegras, confirmaRegime, prazoRegra, FUSO: 'Europe/Lisbon' };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.RDUI = api;
})(typeof window !== 'undefined' ? window : globalThis);
