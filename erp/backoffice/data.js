/* DADOS SINTÉTICOS. Todos os clientes, NIF, pessoas, valores e documentos deste ficheiro são fictícios,
   gerados para demonstração do protótipo. Não correspondem a entidades reais.
   Os NIF começam por 999 e não passam a validação de dígito de controlo de propósito. */
(function () {
  'use strict';
  let seed = 20261209;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const TODAY = new Date(2026, 11, 9); // 9 de dezembro de 2026, data do protótipo

  const STATES = [
    { id: 'na', code: 'NA', label: 'Não aplicável', icon: 'st-na' },
    { id: 'pe', code: 'PE', label: 'Pendente', icon: 'st-pe' },
    { id: 'ad', code: 'CI', label: 'Com impedimento', icon: 'st-ad' },
    { id: 'ex', code: 'EX', label: 'Em execução', icon: 'st-ex' },
    { id: 'rv', code: 'RV', label: 'Em revisão', icon: 'st-rv' },
    { id: 'ps', code: 'PS', label: 'Pronta para submissão', icon: 'st-ps' },
    { id: 'su', code: 'SU', label: 'Submetida', icon: 'st-su' },
    { id: 'ok', code: 'OK', label: 'Concluída', icon: 'st-ok' },
    { id: 'at', code: 'EA', label: 'Em atraso', icon: 'st-at', derived: true }
  ];
  // Máquina de estados de OBLIGATIONS_ENGINE_DESIGN.md, 5.3. "Em atraso" é derivado (5.4) e nunca é destino.
  // Opção A (RD-UX-10): já não existe "Bloqueada"; todo o impedimento (Documentos, Cliente, Acesso, Outro) é "Com impedimento".
  const TRANSITIONS = {
    pe: ['ad', 'ex', 'na'], ad: ['pe', 'ex', 'na'], ex: ['ad', 'rv'], rv: ['ex', 'ps'],
    ps: ['ex', 'su'], su: ['ex', 'ok'], ok: ['ex'], na: ['pe']
  };
  // Transições que exigem motivo (5.3)
  const NEEDS_REASON = (from, to) => to === 'ad' || to === 'na' || from === 'na' || (to === 'ex' && ['rv', 'ps', 'su', 'ok'].includes(from));

  // Perfis da aplicação: Administrador (gestão) e Administrativo (operações)
  const ROLES = [
    { id: 'AD', label: 'Administrador' }, { id: 'AF', label: 'Administrativo' }
  ];
  // Funções da equipa nos dados de exemplo (não são perfis de acesso)
  const FUNCOES = { SG: 'Sócio/Gestor', CC: 'Contabilista certificado', TC: 'Técnico de contabilidade', AF: 'Administrativo', AD: 'Administrador' };

  const users = [
    { id: 'u1', name: 'Helena Matos', role: 'SG', cap: 30 },
    { id: 'u2', name: 'Rui Carvalho', role: 'CC', cap: 34 },
    { id: 'u3', name: 'Inês Barros', role: 'CC', cap: 34 },
    { id: 'u4', name: 'Tiago Freitas', role: 'TC', cap: 38 },
    { id: 'u5', name: 'Sofia Neves', role: 'TC', cap: 38 },
    { id: 'u6', name: 'Pedro Antunes', role: 'TC', cap: 38 },
    { id: 'u7', name: 'Carla Duarte', role: 'AF', cap: 36 },
    { id: 'u8', name: 'Nuno Teixeira', role: 'AD', cap: 20 }
  ].map((u) => ({ ...u, initials: u.name.split(' ').map((p) => p[0]).join(''), email: u.name.toLowerCase().replace(/ /g, '.').normalize('NFD').replace(/[̀-ͯ]/g, '') + '@exemplo.invalid' }));

  const NAMES = [
    'Padaria Lumivale, Lda', 'Brisamar Têxteis, SA', 'Oficina Quintarelo, Lda', 'Clínica Serravento, Lda', 'Atelier Nortemar, Unip. Lda',
    'Vinhos Altocampo, Lda', 'Transportes Ribaluz, Lda', 'Ourivesaria Castanhel, Lda', 'Café Pedrafina, Lda', 'Gráfica Monteverde, Lda',
    'Construções Valdossel, SA', 'Farmácia Rosaltina, Lda', 'Hostel Marévoa, Lda', 'Ginásio Fortelume, Lda', 'Consultório Ameixial, Lda',
    'Software Trevinho, Lda', 'Talho Serrinha Nova, Lda', 'Papelaria Bonsvento, Lda', 'Imobiliária Pontelar, Lda', 'Cerâmica Barroalva, SA',
    'Escola de Línguas Idiomar, Lda', 'Mercearia Fonteleira, Lda', 'Restaurante Salgadeira, Lda', 'Agência Vialonga Digital, Lda', 'Lavandaria Brancal, Lda',
    'Associação Cultural Aldeia Viva', 'Floricultura Pétalo, Lda', 'Mobiliário Carvalhal Novo, Lda', 'Laboratório Quimialva, Lda', 'Eventos Lumenarte, Lda',
    'Ana Rita Sequeira (ENI)', 'Bruno Faria Tomé (ENI)', 'Catarina Leal Mendes (cat. B)', 'Duarte Moniz Pacheco (cat. B)', 'Eduarda Vilar Simões (ENI)',
    'Filipe Rocha Amaral (cat. B)', 'Gabriela Costa Pinheiro (ENI)', 'Henrique Lobo Sarmento (cat. B)', 'Isabel Prates Coelho (cat. F)', 'João Teles Brandão (ENI)'
  ];
  const CAE = [['10711', 'Panificação'], ['13202', 'Tecelagem'], ['45200', 'Manutenção de veículos'], ['86906', 'Atividades de saúde'], ['74100', 'Design'],
    ['11021', 'Vinhos'], ['49410', 'Transporte de mercadorias'], ['47770', 'Comércio de relógios e joalharia'], ['56301', 'Cafés'], ['18120', 'Impressão']];
  const TAGS = ['Avença mensal', 'Salários', 'Intracomunitário', 'Risco elevado', 'Novo em 2026', 'Documentação tardia'];

  const clients = NAMES.map((name, i) => {
    const singular = i >= 30;
    const regime = singular ? pick(['trimestral', 'isento53', 'trimestral']) : (rnd() < 0.45 ? 'mensal' : 'trimestral');
    const workers = singular ? (rnd() < 0.2 ? 1 : 0) : Math.floor(rnd() * 24);
    const cc = rnd() < 0.5 ? 'u2' : 'u3';
    const tc = pick(['u4', 'u5', 'u6']);
    const cae = pick(CAE);
    const fee = singular ? 60 + Math.round(rnd() * 8) * 10 : 180 + Math.round(rnd() * 30) * 15;
    return {
      id: 'C' + String(i + 1).padStart(3, '0'),
      name, type: singular ? 'Singular' : (name.startsWith('Associação') ? 'Sem fins lucrativos' : 'Coletiva'),
      nif: '999 ' + String(100 + i * 7).padStart(3, '0') + ' ' + String(200 + i * 13).slice(-3),
      cae: cae[0], caeLabel: cae[1], regime, workers,
      intracom: !singular && rnd() < 0.2, selo: !singular && rnd() < 0.25, naoRes: !singular && rnd() < 0.12,
      contab: singular ? (rnd() < 0.3 ? 'Organizada' : 'Simplificado') : 'Organizada',
      cc, tc, fee,
      status: i === 7 ? 'Suspenso' : (i === 38 || i === 39 ? 'Em onboarding' : 'Ativo'),
      since: 2015 + Math.floor(rnd() * 11),
      tags: [TAGS[Math.floor(rnd() * TAGS.length)]].concat(workers > 0 ? ['Salários'] : []).filter((v, k, a) => a.indexOf(v) === k),
      email: 'geral@cliente' + (i + 1) + '.exemplo.invalid', phone: '+351 900 000 ' + String(100 + i),
      debt: rnd() < 0.22 ? Math.round(rnd() * 6 + 1) * fee : 0
    };
  });

  // Colunas do mapa mensal (nomes de FISCAL_OBLIGATIONS_RESEARCH.md). Prazos legais em relação ao mês de referência M.
  const OBLIGATIONS = [
    { id: 'efat', short: 'e-fatura', name: 'Comunicação de faturas (e-fatura)', ref: 'OB-08', ent: 'AT', due: [1, 5], phases: ['prep', 'sub', 'aceit'], applies: (c) => c.regime !== 'nenhum' },
    { id: 'ivad', short: 'IVA decl.', name: 'IVA declaração periódica', ref: 'OB-01/02', ent: 'AT', due: [2, 20], phases: ['prep', 'sub', 'aceit'], applies: (c, m) => c.regime === 'mensal' || (c.regime === 'trimestral' && (m + 1) % 3 === 0) },
    { id: 'ivap', short: 'IVA pag.', name: 'IVA pagamento do imposto apurado', ref: 'OB-03', ent: 'AT', due: [2, 25], phases: ['prep', 'pag'], applies: (c, m) => c.regime === 'mensal' || (c.regime === 'trimestral' && (m + 1) % 3 === 0) },
    { id: 'recap', short: 'Recapitulativa', name: 'Declaração recapitulativa', ref: 'OB-04', ent: 'AT', due: [1, 20], phases: ['prep', 'sub', 'aceit'], applies: (c) => c.intracom },
    { id: 'dmr', short: 'DMR', name: 'Declaração Mensal de Remunerações (AT)', ref: 'OB-11', ent: 'AT', due: [1, 10], phases: ['prep', 'sub', 'aceit'], applies: (c) => c.workers > 0 },
    { id: 'ret', short: 'Retenções', name: 'Entrega das retenções na fonte IRS/IRC', ref: 'OB-12', ent: 'AT', due: [1, 20], phases: ['prep', 'pag'], applies: (c) => c.workers > 0 },
    { id: 'ssdr', short: 'SS decl.', name: 'Segurança Social: declaração de remunerações', ref: 'OB-28', ent: 'SS', due: [1, 10], phases: ['prep', 'sub', 'aceit'], applies: (c) => c.workers > 0 },
    { id: 'ssp', short: 'SS contrib.', name: 'Segurança Social: pagamento de contribuições', ref: 'OB-29', ent: 'SS', due: [1, 20], phases: ['prep', 'pag'], applies: (c) => c.workers > 0 },
    { id: 'dmis', short: 'DMIS', name: 'Declaração Mensal do Imposto do Selo', ref: 'OB-13', ent: 'AT', due: [1, 20], phases: ['prep', 'sub', 'pag'], applies: (c) => c.selo },
    { id: 'm30', short: 'Modelo 30', name: 'Declaração Modelo 30 (não residentes)', ref: 'OB-15', ent: 'AT', due: [2, 0], phases: ['prep', 'sub', 'aceit'], applies: (c) => c.naoRes },
    { id: 'fecho', short: 'Fecho', name: 'Fecho mensal (prazo interno do gabinete)', ref: 'M09', ent: 'Interno', due: [1, 15], phases: ['prep'], applies: (c) => c.contab === 'Organizada' }
  ];
  // Anuais, só em modo real (o protótipo mantém os dados sintéticos): iguais às regras de worker/obrigacoes.mjs. meses = mês de referência (0-11).
  const anual = (id, short, name, ref, mes, dia, phases) => ({ id, short, name, ref, ent: 'AT', due: [0, dia], meses: [mes], phases, applies: (c, m) => c.type === 'Coletiva' && m === mes });
  const OBRIGACOES_ANUAIS = [
    anual('pc1', 'IRC 1.º PPC', 'IRC, 1.º pagamento por conta', 'OB-20', 6, 31, ['prep', 'pag']),
    anual('pc2', 'IRC 2.º PPC', 'IRC, 2.º pagamento por conta', 'OB-20', 8, 30, ['prep', 'pag']),
    anual('pc3', 'IRC 3.º PPC', 'IRC, 3.º pagamento por conta', 'OB-20', 11, 15, ['prep', 'pag']),
    anual('ies', 'IES', 'IES (informação empresarial simplificada)', 'OB-23', 6, 15, ['prep', 'sub', 'aceit'])
  ];
  const PHASES = ['prep', 'sub', 'aceit', 'pag'];
  const PHASE_LABEL = { prep: 'Preparação', sub: 'Submissão', aceit: 'Aceitação', pag: 'Pagamento' };

  function dueDate(ob, y, m) {
    // day 0 significa último dia do mês (Modelo 30: fim do 2.º mês seguinte)
    const [plus, day] = ob.due;
    return day === 0 ? new Date(y, m + plus + 1, 0) : new Date(y, m + plus, day);
  }
  // Só estados persistidos; prazos ultrapassados resultam em "Em atraso" derivado (ver derive()).
  function genState(days) {
    const r = rnd();
    if (days < 0) return r < 0.62 ? 'ok' : r < 0.84 ? 'su' : r < 0.88 ? 'ex' : r < 0.91 ? 'rv' : r < 0.94 ? 'ad' : r < 0.97 ? 'ps' : 'bl';
    if (days <= 15) return r < 0.1 ? 'ad' : r < 0.32 ? 'ex' : r < 0.5 ? 'rv' : r < 0.66 ? 'ps' : r < 0.86 ? 'su' : r < 0.92 ? 'ok' : r < 0.97 ? 'pe' : 'bl';
    return r < 0.45 ? 'pe' : r < 0.75 ? 'ad' : r < 0.93 ? 'ex' : 'rv';
  }
  // Fases como factos próprios (5.5). Valores simplificados para o protótipo.
  function phasesFor(st, ob, prevSt) {
    const s = st === 'bl' ? (prevSt || 'ex') : st;
    return PHASES.map((p) => {
      if (!ob.phases.includes(p)) return { id: p, label: PHASE_LABEL[p], value: 'Não aplicável', done: null };
      let value, done = false;
      if (p === 'prep') { value = ['pe', 'ad'].includes(s) ? 'Por iniciar' : ['ex', 'rv'].includes(s) ? 'Em curso' : 'Concluída'; done = value === 'Concluída'; }
      if (p === 'sub') { done = ['su', 'ok'].includes(s); value = done ? 'Submetida' : 'Por submeter'; }
      if (p === 'aceit') { done = s === 'ok'; value = done ? 'Aceite' : 'Por confirmar'; }
      if (p === 'pag') { done = s === 'ok'; value = s === 'ok' ? 'Pago confirmado' : s === 'su' ? 'Guia enviada' : 'Por apurar'; }
      return { id: p, label: PHASE_LABEL[p], value, done };
    });
  }
  // Estado apresentado (5.4.1): atraso legal sobrepõe-se na apresentação; atraso interno é marca âmbar.
  function derive(cell) {
    const open = !['ok', 'na', 'su'].includes(cell.st), imp = open && cell.imp || [], hoje = window.RD?.TODAY || TODAY;
    // O que trava a obrigação não é uma etapa (RD-FLUXOS-01, B04). Qualquer tipo de impedimento mostra "Com impedimento" (opção A).
    cell.trava = imp.length || ['ad', 'bl'].includes(cell.st) ? 'ad' : '';
    // Prazo que o gabinete ainda não validou: conta à parte, nunca como atraso (B05).
    cell.passouPorValidar = !!(open && cell.porValidar && cell.due && cell.due < hoje);
    cell.late = !!(open && !cell.porValidar && cell.due && cell.due < hoje);
    cell.lateInt = !!(open && !cell.porValidar && !cell.late && cell.internal && cell.internal < hoje);
    cell.shown = cell.late ? 'at' : cell.trava || cell.st;
    return cell;
  }

  const mapCache = {};
  function getMonth(y, m) {
    const key = y + '-' + m;
    if (mapCache[key]) return mapCache[key];
    seed = 1000 + y * 12 + m;
    const rows = clients.map((c) => {
      const cells = {};
      OBLIGATIONS.forEach((ob) => {
        if (c.status === 'Suspenso' || !ob.applies(c, m)) { cells[ob.id] = { st: 'na', shown: 'na', phases: [] }; return; }
        const due = dueDate(ob, y, m);
        const internal = new Date(due.getTime() - 3 * 86400000);
        const days = Math.round((due - TODAY) / 86400000);
        const sorteio = c.status === 'Em onboarding' ? 'pe' : genState(days);
        const owner = ob.id === 'fecho' ? c.cc : c.tc;
        // Modelo 0022 (RD-FLUXOS-01, B04): "Com impedimento" não é etapa (qualquer tipo). A etapa fica em pe/ex e o
        // impedimento vai à parte, sempre com tipo, motivo, quem resolve e desde quando (como no Worker).
        const [st, imp] = sorteio === 'ad' ? ['pe', [{ tipo: 'documentos', motivo: pick(['Faltam faturas de fornecedores', 'Faltam mapas de férias e horas extra', 'Falta extrato bancário']) }]]
          : sorteio === 'bl' ? ['ex', [pick([{ tipo: 'acesso', motivo: 'Acesso ao portal recusado: autorização expirou' }, { tipo: 'documentos', motivo: 'Falta extrato bancário de outubro' }, { tipo: 'cliente', motivo: 'Cliente não confirmou valores' }])]]
          : [sorteio, []];
        cells[ob.id] = {
          st, prev: null, due, internal, owner, ver: 1,
          imp: imp.map((i, n) => ({ id: 'demo_' + c.id + '_' + ob.id + '_' + y + '_' + m + '_' + n, ...i, resolve: owner, desde: new Date(due.getTime() - 20 * 86400000).toISOString() })),
          evid: (st === 'su' || st === 'ok') && ob.id !== 'fecho' ? 'comprovativo_' + ob.ref.replace('/', '-') + '_' + y + '-' + String(m + 1).padStart(2, '0') + '_' + c.id + '.pdf' : null,
          note: ''
        };
        cells[ob.id].phases = phasesFor(st, ob, cells[ob.id].prev);
        derive(cells[ob.id]);
      });
      return { client: c, cells };
    });
    mapCache[key] = rows;
    return rows;
  }

  // Tarefas
  const TASK_T = ['Lançar faturas de fornecedores', 'Reconciliação bancária', 'Processar salários', 'Rever apuramento de IVA', 'Pedir extratos em falta', 'Preparar DMR', 'Arquivar comprovativos', 'Verificar retenções', 'Responder a pedido do cliente', 'Atualizar ficha de enquadramento'];
  const tasks = Array.from({ length: 48 }, (_, i) => {
    const c = clients[Math.floor(rnd() * 38)];
    return {
      id: 'T' + (1000 + i), title: pick(TASK_T), client: c.id, owner: pick(['u4', 'u5', 'u6', 'u2', 'u3']),
      col: pick(['A fazer', 'Em curso', 'Em revisão', 'Concluída']), due: new Date(2026, 11, 2 + Math.floor(rnd() * 24)),
      est: [0.5, 1, 1.5, 2, 3, 4][Math.floor(rnd() * 6)], recurring: rnd() < 0.6, checklist: [Math.floor(rnd() * 4), 4]
    };
  });

  // Honorários (o ERP não emite faturas: referências ao documento do software certificado)
  const fees = clients.filter((c) => c.status !== 'Em onboarding').map((c, i) => ({
    id: 'H' + (500 + i), client: c.id, period: 'Novembro 2026', value: c.fee, doc: 'FT 2026/' + (900 + i) + ' (referência fictícia)',
    issued: new Date(2026, 10, 30), due: new Date(2026, 11, 15), paid: c.debt === 0 && rnd() < 0.7, debt: c.debt, reminders: c.debt ? Math.floor(rnd() * 3) + 1 : 0
  }));

  const docs = Array.from({ length: 30 }, (_, i) => {
    const c = clients[Math.floor(rnd() * 38)];
    const kind = pick(['Extrato bancário', 'Faturas de compra', 'Comprovativo de submissão', 'Mapa de férias', 'Contrato de prestação de serviços', 'Certidão permanente']);
    return { id: 'D' + (2000 + i), client: c.id, name: kind.toLowerCase().replace(/ /g, '_') + '_' + c.id + '_v' + (1 + Math.floor(rnd() * 3)) + '.pdf', kind, period: pick(['Outubro 2026', 'Novembro 2026']), by: rnd() < 0.5 ? 'Portal do cliente' : pick(users).name, size: (80 + Math.floor(rnd() * 2400)) + ' KB', retention: kind.startsWith('Comprovativo') || kind.startsWith('Faturas') ? '10 anos [Por validar]' : '5 anos [Por validar]', status: pick(['Validado', 'Por validar', 'Validado']) };
  });

  const requests = Array.from({ length: 18 }, (_, i) => {
    const c = clients[Math.floor(rnd() * 38)];
    return { id: 'P' + (300 + i), client: c.id, title: pick(['Extratos bancários de novembro', 'Faturas de compra de novembro', 'Mapa de horas e faltas', 'Recibos de renda', 'Contrato de arrendamento atualizado']), sent: new Date(2026, 11, 1 + Math.floor(rnd() * 5)), due: new Date(2026, 11, 10 + Math.floor(rnd() * 6)), status: pick(['Enviado', 'Lembrete 1 enviado', 'Lembrete 2 enviado', 'Respondido', 'Escalado ao responsável']), items: [Math.floor(rnd() * 3), 3] };
  });

  const hours = Array.from({ length: 26 }, (_, i) => {
    const c = clients[Math.floor(rnd() * 38)];
    return { id: 'R' + i, date: new Date(2026, 11, 1 + (i % 8)), user: pick(['u4', 'u5', 'u6', 'u2']), client: c.id, activity: pick(['Lançamentos', 'Reconciliação', 'Salários', 'IVA', 'Atendimento', 'Fecho']), h: [0.25, 0.5, 1, 1.5, 2, 3][Math.floor(rnd() * 6)], billable: rnd() < 0.85 };
  });

  const leads = [
    { id: 'L1', name: 'Pastelaria Ventoleste, Lda', service: 'Contabilidade', stage: 'Proposta enviada', owner: 'u1', value: 240 },
    { id: 'L2', name: 'Marco Pinto Leal (cat. B)', service: 'Fiscalidade', stage: 'Qualificado', owner: 'u2', value: 70 },
    { id: 'L3', name: 'Estúdio Corvalinho, Lda', service: 'Contabilidade', stage: 'Ganho', owner: 'u1', value: 310 },
    { id: 'L4', name: 'Quinta do Alvorinho, Lda', service: 'Consultoria de gestão', stage: 'Contactado', owner: 'u3', value: 400 },
    { id: 'L5', name: 'Rita Arouca Faria (ENI)', service: 'Contabilidade', stage: 'Novo', owner: 'u1', value: 90 },
    { id: 'L6', name: 'Metalúrgica Fervença, SA', service: 'Auditoria interna', stage: 'Perdido', owner: 'u2', value: 650 }
  ];

  const ACCESS_TYPES = { nomeacao_cc: 'Nomeação de CC (AT)', representacao_ss: 'Representação SS Direta', autorizacao_at: 'Autorização de acesso (AT)', subutilizador_at: 'Subutilizador AT', utilizador_proprio: 'Utilizador próprio', segredo_externo: 'Segredo no gestor externo', sem_acesso: 'Sem acesso' };
  const accesses = clients.slice(0, 38).flatMap((c, i) => [
    { client: c.id, platform: 'Portal das Finanças', type: c.type === 'Singular' ? pick(['autorizacao_at', 'segredo_externo']) : 'nomeacao_cc', holder: c.cc, valid: new Date(2027, i % 12, 1), state: 'ativo', ref: c.type === 'Singular' ? 'col-' + c.id + '/item-at' : null },
    { client: c.id, platform: 'Segurança Social Direta', type: c.workers ? pick(['representacao_ss', 'segredo_externo']) : 'sem_acesso', holder: c.tc, valid: new Date(2027, (i + 4) % 12, 1), state: i % 9 === 0 ? 'a migrar para delegação' : 'ativo', ref: 'col-' + c.id + '/item-ss' },
    { client: c.id, platform: 'Banco (consulta)', type: pick(['utilizador_proprio', 'segredo_externo', 'sem_acesso']), holder: c.tc, valid: null, state: 'ativo', ref: 'col-' + c.id + '/item-banco' }
  ]);

  const audit = Array.from({ length: 22 }, (_, i) => {
    const c = clients[Math.floor(rnd() * 38)];
    const u = pick(users);
    return { at: new Date(2026, 11, 9, 18 - Math.floor(i / 2), 59 - i * 2), user: u.id, action: i % 5 === 0 ? 'Pediu revelação de acesso' : pick(['Alterou estado no mapa mensal', 'Pediu revelação de acesso', 'Exportou relatório', 'Abriu ficha de cliente', 'Aprovou fecho mensal', 'Carregou documento', 'Iniciou sessão (MFA)']), client: c.id, ip: '192.0.2.' + (10 + i), detail: 'Evento sintético ' + (i + 1) };
  });

  const integrations = [
    { name: 'Gestor de segredos externo (Bitwarden ou 1Password, região UE)', cls: 'Dependente de fornecedor', note: 'Ver CREDENTIAL_VAULT_DESIGN.md, opção B' },
    { name: 'Portal das Finanças (AT)', cls: 'Dependente de autorização', note: 'Sem API pública confirmada' },
    { name: 'Segurança Social Direta', cls: 'Dependente de autorização', note: 'Sem API pública confirmada' },
    { name: 'TOConline (API OAuth)', cls: 'Tecnicamente possível por validar', note: 'Requisito do responsável. Credenciais da API por empresa; fase 1 só leitura de clientes' },
    { name: 'Primavera (Web API V10 ou Cegid cloud)', cls: 'Dependente de fornecedor', note: 'Requisito do responsável. Versão do gabinete por confirmar; conector local para não expor a API' },
    { name: 'Bancos (extratos)', cls: 'Tecnicamente possível por validar', note: 'Depende de agregador e consentimento' },
    { name: 'Email transacional (Brevo)', cls: 'Confirmada', note: 'Já usado no CRM atual' },
    { name: 'Supabase Storage', cls: 'Confirmada', note: 'Componente da plataforma' },
    { name: 'Assinatura digital qualificada', cls: 'Fora do âmbito inicial', note: '' }
  ];

  window.RD = { TODAY, STATES, TRANSITIONS, NEEDS_REASON, ROLES, FUNCOES, users, clients, OBLIGATIONS, OBRIGACOES_ANUAIS, PHASES, PHASE_LABEL, phasesFor, derive, getMonth, dueDate, tasks, fees, docs, requests, hours, leads, accesses, ACCESS_TYPES, audit, integrations };
})();
