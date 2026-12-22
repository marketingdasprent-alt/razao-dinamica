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
    's17-documentos': 'Procure documentos por cliente. Confira o ficheiro e o cliente antes de registar um documento.',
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
    'Notas': 'Abre as suas anotações privadas. Carregue em Guardar notas para conservar o texto.',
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
    'Limpar filtros': 'Remove os filtros para voltar a mostrar todos os resultados permitidos.'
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
  const texto = (el) => (el.textContent || '').trim().replace(/\s+/g, ' ');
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
      const b = doc.createElement('button'); b.type = 'button'; b.className = 'btn btn-ghost btn-sm ajuda-painel';
      b.dataset.action = 'painel-ajuda'; b.textContent = 'Como funciona';
      // Posição única: último filho do cabeçalho, canto superior direito.
      const cab = h1.closest('.page-head,.dash-head,.fc-head,.cl-head');
      (cab || h1.parentElement).append(b);
    }
    area.querySelectorAll('button,a.btn').forEach((b) => {
      const ajuda = explicar(texto(b)); if (ajuda && !b.hasAttribute('title')) b.title = ajuda;
    });
  }
  function conteudo(doc) {
    const area = doc.querySelector('#conteudo');
    const slug = location.hash.slice(2).split('?')[0];
    const botoes = [...new Map([...area.querySelectorAll('button,a.btn,a[title]')].map((el) => {
      const nome = texto(el); return [nome, explicar(nome) || el.getAttribute('title') || ''];
    })).entries()].filter(([,t]) => t);
    const partes = [...new Map([...area.querySelectorAll('h2')].map((el) => {
      const nome = texto(el);
      const chave = nome.startsWith('Fila') ? 'Fila' : nome.split(' · ')[0];
      return [nome, secoes[chave] || (el.id === 'pd-h' ? 'Este é o trabalho escolhido na fila. Confira o cliente, o período e o próximo passo antes de agir.' : 'Consulte a informação identificada neste quadro. As ações disponíveis respeitam as suas permissões.')];
    })).entries()];
    return { objetivo: objetivos[slug] || 'Consulte a informação deste painel. Os controlos disponíveis dependem das suas permissões; um módulo indisponível não permite executar ações.', botoes, partes };
  }
  const api = { melhorar, conteudo, explicar, objetivos };
  if (typeof module !== 'undefined') module.exports = api;
  else root.RDAjuda = api;
})(typeof window !== 'undefined' ? window : globalThis);

;(function(){const marca=()=>document.querySelectorAll("a,button").forEach(e=>{if(!e.classList.contains("btn-limpar")&&/^\s*Limpar filtros\s*$/.test(e.textContent)){e.classList.add("btn","btn-limpar")}});const r=document.getElementById("app")||document.body;new MutationObserver(marca).observe(r,{childList:true,subtree:true});marca();})();
