/* Ajuda de leitura e secções recolhíveis; sem alterar dados ou iniciar trabalho. */
(function (root) {
  const objetivos = {
    's03-dashboard': 'Consulte o resumo do gabinete. Abra um indicador para consultar o trabalho correspondente.',
    'meu-trabalho': 'Escolha um filtro, abra um trabalho na fila e expanda apenas a secção de que precisa. Abrir um trabalho não inicia o cronómetro.',
    's04-clientes': 'Procure um cliente pelo nome ou NIF. Abra a ficha para consultar os seus dados e trabalhos.',
    's05-novo-cliente': 'Preencha os dados do cliente e reveja cada etapa antes de guardar.',
    's06-ficha-cliente': 'Consulte os dados, obrigações e documentos deste cliente nos separadores da ficha.',
    's08-mapa-mensal': 'Cada linha é um cliente e cada coluna uma obrigação. Escolha o mês e abra uma célula para ver o trabalho e o prazo.',
    's09-detalhe-obrigacao': 'Confira o cliente e o período. Atualize o trabalho, trate impedimentos e guarde o comprovativo quando existir.',
    's10-calendario-fiscal': 'Consulte as obrigações por data. Confira o período e os filtros antes de comparar os totais.',
    's11-tarefas-lista': 'Consulte as tarefas, filtre o que procura e abra uma tarefa para trabalhar nela.',
    's12-tarefas-kanban': 'As colunas mostram a fase de cada tarefa. Abra uma tarefa para consultar ou atualizar o trabalho.',
    's13-detalhe-tarefa': 'Confira o responsável e o prazo, atualize o estado e registe o tempo efetivamente trabalhado.',
    's17-documentos': 'Aqui vê os ficheiros guardados por cliente, ano e pasta. Escolha o ano e, se precisar, o cliente, o mês, a obrigação ou a pasta. Só aparecem clientes com documentos no período escolhido; a falta de documentos não significa falta de obrigações. Os pedidos ainda por responder estão em Pedidos de documentos.',
    'acompanhamento-producao': 'Resumo só de leitura do que o gabinete fez. Use «Semana anterior» e «Semana seguinte» para mudar o período; os valores «em atraso» são sempre os de hoje. Abra um cartão para ver a lista que gerou o número. Os movimentos recentes mostram trabalho feito, não entradas e saídas de sessão.',
    's18-pedidos-documentos': 'Consulte o que foi pedido a cada cliente, o prazo e as respostas recebidas.',
    's19-registo-horas': 'Consulte o tempo por pessoa, cliente e período. O cronómetro conta apenas o contexto ativo; os outros ficam em pausa. A lista Tarefa mostra as suas tarefas gravadas e ainda abertas. Uma obrigação usa o cliente e a atividade pelo botão Cronometrar; não aparece como uma tarefa separada.',
    's07-cofre-acessos': 'Procure o acesso do cliente. A revelação de uma credencial depende das suas permissões e fica registada.',
    'regras-fiscais': 'Consulte as regras usadas para calcular os prazos. A confirmação de uma regra exige a permissão do gabinete.',
    's23-permissoes': 'Consulte os cargos e escolha um cargo para ver as permissões. Reveja as alterações antes de guardar.',
    's25-auditoria': 'Consulte quem fez cada ação e quando. Use os filtros para encontrar o registo pretendido.',
    's27-configuracoes': 'Consulte as opções do gabinete. Uma opção só pode ser alterada quando existir um controlo disponível para o seu perfil.'
  };
  const acoes = {
    'Criar tarefa': 'Abre o formulário de uma nova tarefa. Só é criada depois de confirmar o formulário.',
    'Pedir documentos': 'Abre um pedido ao cliente para indicar os documentos em falta e o prazo.',
    'Notas': 'Registe uma nota ou conversa numa empresa escolhida. As notas privadas antigas têm uma área separada.',
    'Cronometrar': 'Inicia a contagem deste trabalho ou troca para ele, guardando em pausa o contexto anterior.',
    'Concluir': 'Marca este trabalho como concluído. Confira se todas as ações necessárias foram feitas.',
    'Guardar estado': 'Guarda o estado escolhido para este trabalho.',
    'Comentar': 'Acrescenta o texto escrito ao histórico de comentários deste trabalho.',
    'Resolver': 'Regista que o impedimento escolhido já foi resolvido.',
    'Ficha do cliente': 'Abre os dados e os trabalhos deste cliente.',
    'Abrir página': 'Abre este trabalho na sua página própria.',
    'Guardar': 'Guarda os dados preenchidos neste formulário.',
    'Cancelar': 'Sai desta edição sem confirmar as alterações.',
    'Filtrar': 'Mostra apenas os resultados que correspondem aos critérios escolhidos.',
    'Limpar filtros': 'Remove os filtros para voltar a mostrar todos os resultados permitidos.',
    'Ativos': 'Mostra os clientes em trabalho. É a vista normal da carteira.',
    'Inativos': 'Mostra os clientes inativos. Ficam arquivados para consulta e nunca são eliminados.'
  };
  const secoes = {
    'Decidir': 'Confira o que falta confirmar antes de avançar.',
    'Impedimentos': 'Veja o que impede o trabalho e registe quando ficar resolvido.',
    'Atualizar obrigação': 'Escolha e guarde o estado do trabalho.',
    'Comentários': 'Leia ou acrescente informação para a equipa.',
    'Tarefas': 'Consulte os trabalhos internos ligados a esta obrigação.',
    'Pedidos de documentos': 'Consulte os documentos pedidos ao cliente.',
    'Evidência': 'Consulte ou registe o comprovativo do trabalho.',
    'Histórico': 'Consulte as alterações anteriores.',
    'Detalhes da tarefa': 'Confira os dados deste trabalho.'
    , 'Fases e prazos': 'Veja as etapas do trabalho e as datas previstas para cada uma.'
    , 'Fila': 'Escolha o trabalho que quer tratar. Os filtros e a pesquisa mudam os itens apresentados.'
  };
  const estados = new Map();
  const texto = (el) => (el.textContent || '').trim().replace(/\s+/g, ' ').replace(/ \d+$/, '');
  function explicar(nome) { return acoes[nome] || ''; }
  function melhorar(doc) {
    const area = doc.querySelector('#conteudo'); if (!area) return;
    const slug = location.hash.slice(2).split('?')[0];
    if (/^s0[12]-/.test(slug) || /portal/.test(slug)) return;
    area.querySelectorAll('.pd-corpo section.panel').forEach((panel) => {
      const cab = panel.querySelector(':scope > .panel-head');
      const h = cab?.querySelector('h2'); if (!h) return;
      const nome = texto(h), key = location.hash + ':' + nome;
      const details = doc.createElement('details'); details.className = panel.className + ' pd-camada';
      for (const attr of panel.attributes) if (attr.name !== 'class') details.setAttribute(attr.name, attr.value);
      const summary = doc.createElement('summary'); summary.className = 'panel-head';
      summary.append(h); const sinal = doc.createElement('span'); sinal.className = 'spacer'; summary.append(sinal);
      const seta = doc.createElement('span'); seta.textContent = '⌄'; seta.setAttribute('aria-hidden', 'true'); summary.append(seta);
      details.append(summary);
      if (estados.get(key)) details.open = true;
      if (!cab.querySelector('button,a,input,select')) cab.remove();
      while (panel.firstChild) details.append(panel.firstChild);
      panel.replaceWith(details);
      details.addEventListener('toggle', () => estados.set(key, details.open));
    });
    const h1 = area.querySelector('#ptitle');
    if (h1 && !area.querySelector('[data-action="painel-ajuda"], [data-action="posto-ajuda"]')) {
      // RD-UX-03: mesmo componente da aplicação (um ícone, um texto, altura única).
      const b = doc.createElement('button'); b.type = 'button'; b.className = 'btn btn-ghost btn-sm rd-help-action ajuda-painel';
      b.dataset.action = 'painel-ajuda'; b.setAttribute('aria-haspopup', 'dialog');
      b.innerHTML = '<svg class="i" aria-hidden="true" focusable="false"><use href="#i-info"/></svg><span>Como funciona</span>';
      const cab = h1.closest('.page-head,.dash-head,.fc-head,.cl-head,.map-head');
      let alvo = cab?.querySelector('.actions,.od-acoes,.fc-actions,.cl-head-act');
      if (!alvo && cab) { alvo = doc.createElement('div'); alvo.className = 'cl-head-act'; cab.append(alvo); }
      (alvo || h1.parentElement).append(b);
    }
    area.querySelectorAll('button,a.btn').forEach((b) => {
      const ajuda = explicar(texto(b)); if (ajuda && !b.hasAttribute('title')) b.title = ajuda;
    });
  }
  // Quadros do Painel, com a explicação própria de cada um.
  const quadros = {
    's03-dashboard': { 'Mapa de obrigações': 'Quantas obrigações estão por iniciar, em curso e concluídas neste mês.', 'Acessos a expirar': 'Acessos de clientes cuja validade termina nos próximos 30 dias.', 'Agenda fiscal': 'Próximos prazos fiscais e quantos clientes cada um afeta.', 'Tarefas': 'As suas tarefas e as da equipa. Pode concluir diretamente na lista.', 'Por responsável': 'Atrasos, impedimentos, revisões e obrigações prontas de cada pessoa.', 'Clientes com trabalho': 'Clientes com trabalho em aberto, do mais urgente para o menos.', 'Pedidos de documentos': 'Pedidos feitos aos clientes e ainda sem resposta.', 'Atividade do gabinete': 'Últimas ações registadas na auditoria, para o administrador acompanhar.' }
  };
  const especifico = ['s09-detalhe-obrigacao', 's13-detalhe-tarefa', 'meu-trabalho'];
  const ESCONDER = /^(\?$|Saltar|Fechar|Concluir:|Ajuda:|Abrir ficha|Editar cliente)/;
  function conteudo(doc) {
    const area = doc.querySelector('#conteudo');
    const slug = location.hash.slice(2).split('?')[0];
    const vistos = new Set();
    const botoes = [];
    for (const el of area.querySelectorAll('button,a.btn')) {
      if (el.closest('table,.cl-menu,li,[role=tablist],.tabs')) continue;
      const nome = texto(el); if (!nome || vistos.has(nome) || ESCONDER.test(nome)) continue;
      const t = explicar(nome) || (el.getAttribute('title') && el.getAttribute('title') !== nome ? el.getAttribute('title') : '');
      if (t) { vistos.add(nome); botoes.push([nome, t]); }
    }
    const partes = []; const outros = []; const vP = new Set();
    for (const el of area.querySelectorAll('h2')) {
      const nome = texto(el); if (!nome || vP.has(nome)) continue; vP.add(nome);
      const chave = nome.startsWith('Fila') ? 'Fila' : nome.split(' · ')[0];
      const mapa = quadros[slug] || {};
      const k = Object.keys(mapa).find((x) => nome.startsWith(x));
      const t = k ? mapa[k] : (especifico.includes(slug) ? secoes[chave] : '') || (el.id === 'pd-h' ? 'Este é o trabalho escolhido na fila. Confira o cliente, o período e o próximo passo antes de agir.' : '');
      if (t) partes.push([nome.replace(/\s*\(\d+\)$/, ''), t]); else outros.push(nome);
    }
    if (outros.length) partes.push(['Também neste ecrã', outros.join(' · ') + '. Informação de consulta; as ações dependem das suas permissões.']);
    return { objetivo: objetivos[slug] || 'Consulte a informação deste painel. Os controlos disponíveis dependem das suas permissões; um módulo indisponível não permite executar ações.', botoes, partes };
  }
  const api = { melhorar, conteudo, explicar, objetivos };
  if (typeof module !== 'undefined') module.exports = api;
  else root.RDAjuda = api;
})(typeof window !== 'undefined' ? window : globalThis);

;(function(){const marca=()=>document.querySelectorAll("a,button").forEach(e=>{if(!e.classList.contains("btn-limpar")&&/^\s*Limpar filtros\s*$/.test(e.textContent)){e.classList.add("btn","btn-limpar")}});const r=document.getElementById("app")||document.body;new MutationObserver(marca).observe(r,{childList:true,subtree:true});marca();})();
