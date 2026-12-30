/* Explicações dos campos, sem ler ou guardar os valores preenchidos. */
(function (root) {
  const normalizar = (s) => s.replace(/\([^)]*\)/g, '').replace(/[?*:]/g, '').trim().toLocaleLowerCase('pt-PT');
  const textos = {
    'permitir editar os seus leads': 'Ao marcar e guardar, esta pessoa pode editar os leads que lhe foram atribuídos. Desmarque e guarde para retirar a autorização; os outros leads continuam inacessíveis.',
    'responsável do lead': 'Escolha o utilizador que pode consultar este lead. Atribuir não concede automaticamente permissão para editar.',
    'resumo da conversa': 'Registe o contexto da conversa no histórico do lead. Este registo é simulado: não envia mensagens ao contacto.',
    'só em atraso': 'Ao marcar, mostra apenas tarefas cujo prazo passou e que ainda estão por concluir. Desmarque para voltar a mostrar as restantes tarefas.',
    'cliente': 'Escolha a empresa ou pessoa a que este trabalho pertence. Confira o nome antes de guardar.',
    'e-mail': 'Escreva o e-mail da sua conta. Se a conta existir, enviamos uma ligação para escolher nova palavra-passe; a resposta é a mesma exista ou não, por segurança.',
    'motivo do pedido': 'Opcional. Registe porque foi pedido o tratamento de privacidade deste cliente (até 300 caracteres). Não escreva dados pessoais do titular.',
    'atividade': 'Indique o tipo de trabalho realizado, por exemplo IVA ou salários. No cronómetro, mudar a atividade pausa a anterior e retoma a escolhida.',
    'tarefa': 'Escolha uma das suas tarefas gravadas e ainda abertas. No cronómetro, as opções dependem do cliente escolhido; Sem tarefa regista apenas o cliente e a atividade.',
    'obrigação': 'Associe este trabalho à obrigação fiscal correspondente. Quando a associação for opcional, pode deixá-la vazia.',
    'período': 'Escolha o mês e o ano a que o trabalho se refere. Pode ser diferente do mês do prazo de entrega.',
    'prazo': 'Data até à qual este trabalho deve estar tratado. Não é a data em que o trabalho foi concluído.',
    'data': 'Data do acontecimento que está a registar. No registo de horas, corresponde ao dia trabalhado.',
    'duração': 'Tempo efetivamente trabalhado. Nos registos manuais pode escrever 1:30 para uma hora e meia ou 1,5 horas. Exclua as pausas.',
    'responsável': 'Pessoa da equipa que deve tratar este trabalho. A atribuição determina a quem ele aparece como trabalho próprio.',
    'quem resolve': 'Pessoa que deve resolver o impedimento para o trabalho poder continuar.',
    'quem recebe o trabalho': 'Pessoa da equipa para quem serão transferidos os trabalhos indicados nesta operação.',
    'título': 'Escreva um nome curto que permita reconhecer o trabalho na fila, sem precisar de abrir o detalhe.',
    'assunto': 'Resuma o que é necessário tratar ou pedir ao cliente.',
    'prioridade': 'Indique a urgência interna deste trabalho. A prioridade não altera o prazo fiscal.',
    'estado': 'Situação atual do registo. Escolha a opção que corresponde ao que já aconteceu.',
    'novo estado': 'Situação para a qual quer mudar o trabalho. A alteração só fica confirmada depois de guardar.',
    'mudar estado para': 'Escolha a nova situação do trabalho. Preencha o comprovativo ou o motivo quando forem pedidos.',
    'o que está em falta': 'Descreva concretamente o que impede o trabalho, por exemplo um documento ou acesso em falta.',
    'o que foi feito': 'Explique como o impedimento foi resolvido para a equipa compreender o que mudou.',
    'motivo': 'Explique a razão desta decisão. Escreva informação suficiente para outra pessoa compreender o registo mais tarde.',
    'motivo da alteração': 'Explique por que precisa de mudar este estado ou dado. O texto permite compreender a alteração no histórico.',
    'motivo para reabrir': 'Explique o que ficou por tratar e por que este pedido precisa de voltar a estar aberto.',
    'motivo da suspensão': 'Explique por que o trabalho ou acesso deve ficar suspenso.',
    'motivo da inativação': 'Explique por que o cliente fica inativo. Fica arquivado para consulta e nunca é eliminado.',
    'tipo': 'Escolha a categoria que melhor descreve o registo. No impedimento, identifica a natureza do que está em falta.',
    'nota': 'Acrescente contexto útil a este registo. Evite palavras-passe e outros segredos.',
    'nova nota': 'Escreva a informação que quer acrescentar ao registo. Evite credenciais e palavras-passe.',
    'anotações': 'Bloco privado de apontamentos rápidos. Carregue em Guardar notas antes de fechar; o texto não é enviado ao cliente.',
    'novo comentário': 'Mensagem para contextualizar este trabalho junto da equipa. O comentário fica associado ao trabalho.',
    'detalhe': 'Acrescente o contexto que ajude a compreender este registo ou decisão.',
    'descrição': 'Explique o conteúdo ou finalidade deste registo para facilitar a sua identificação.',
    'número do comprovativo': 'Referência que permite localizar a submissão ou comprovativo. Não substitui o documento quando este for exigido.',
    'evidência': 'Comprovativo de que o trabalho foi realizado. Preencha a referência ou documento solicitado neste ecrã.',
    'nome': 'Nome pelo qual esta pessoa ou entidade será identificada no sistema.',
    'denominação': 'Nome da empresa ou pessoa conforme o seu registo fiscal, para a identificar corretamente.',
    'apelido': 'Apelido da pessoa que está a registar.',
    'empresa': 'Nome da entidade a que este contacto pertence.',
    'nif': 'Número de identificação fiscal do cliente, com nove algarismos. Confira antes de guardar para evitar associar trabalho à entidade errada.',
    'email': 'Endereço de correio eletrónico desta pessoa ou entidade. Confira a escrita antes de guardar.',
    'email profissional': 'Email de trabalho da pessoa que vai aceder à plataforma.',
    'telefone': 'Número de contacto, incluindo o indicativo do país quando necessário.',
    'morada': 'Endereço postal da pessoa ou empresa.',
    'código postal': 'Código postal da morada. Para Portugal, use o formato 0000-000.',
    'localidade': 'Localidade correspondente à morada indicada.',
    'país': 'País da morada ou do registo apresentado neste formulário.',
    'cae principal': 'Código da atividade económica principal declarado pelo cliente. Confirme-o nos dados oficiais do cliente.',
    'regime de iva': 'Enquadramento de IVA confirmado para o cliente. Esta escolha influencia as obrigações geradas; não escolha por estimativa.',
    'contabilidade': 'Enquadramento contabilístico do cliente, conforme confirmado pelo gabinete.',
    'tipo de entidade': 'Natureza do cliente, por exemplo pessoa singular ou empresa. Deve corresponder ao seu registo fiscal.',
    'trabalhadores por conta de outrem': 'Número de trabalhadores empregados pelo cliente. Confirme o valor porque pode influenciar as obrigações geradas.',
    'contabilista certificado responsável': 'Contabilista certificado da equipa que acompanha este cliente.',
    'técnico': 'Pessoa da equipa que trata habitualmente do trabalho deste cliente.',
    'primeiro mês a tratar': 'Primeiro mês de trabalho que o gabinete vai acompanhar nesta plataforma. Confira o mês e o ano antes de confirmar.',
    'início': 'Data de início do vínculo ou período indicado neste formulário.',
    'avença mensal': 'Valor mensal acordado com o cliente, sem IVA. Não corresponde a um pagamento já recebido.',
    'pesquisar': 'Escreva parte do nome ou termo que procura. A pesquisa limita os resultados apresentados.',
    'pesquisar acessos': 'Procure uma credencial pelo cliente ou serviço. A pesquisa não revela a palavra-passe.',
    'pesquisar cliente ou serviço': 'Indique parte do nome do cliente ou da plataforma para encontrar um acesso.',
    'procurar na fila': 'Procure um trabalho pelo seu nome ou cliente, dentro do âmbito escolhido.',
    'ficheiro csv': 'Selecione a folha exportada em CSV. Reveja a prévia antes de confirmar a importação.',
    'pasta': 'Local de organização deste documento. Escolha a pasta que corresponde ao seu conteúdo.',
    'ficheiros a entregar': 'Selecione os documentos que respondem ao pedido apresentado.',
    'carregar ficheiro para este pedido': 'Selecione no computador o documento que responde a este pedido.',
    'ligar documento já carregado': 'Escolha um documento existente para o associar ao pedido, sem voltar a carregar o ficheiro.',
    'nota para concluir sem anexo': 'Explique por que considera o pedido tratado sem acrescentar um documento.',
    'pedido de documentos relacionado': 'Associe o pedido existente que está na origem deste registo.',
    'lembretes': 'Escolha a opção de acompanhamento apresentada para este pedido. Confira o canal e o prazo antes de confirmar.',
    'canal': 'Meio de contacto usado ou previsto para este acompanhamento.',
    'serviço': 'Tipo de serviço de que o cliente ou contacto precisa.',
    'mensagem ou contexto': 'Descreva o pedido e os dados necessários para a equipa o compreender.',
    'mensagem': 'Texto da comunicação associada a este processo. Confira o destinatário quando houver envio.',
    'plataforma': 'Serviço a que esta credencial dá acesso, por exemplo um portal fiscal.',
    'utilizador': 'Identificador usado para entrar no serviço. Pode ser um email, NIF ou outro nome de utilizador.',
    'senha': 'Palavra-passe do serviço a guardar no Cofre. Evite colocá-la em comentários ou notas.',
    'palavra-passe': 'Palavra-passe da conta. Este campo é privado; não a copie para notas ou comentários.',
    'palavra-passe atual': 'Palavra-passe que usa atualmente para confirmar que é o titular da conta.',
    'nova palavra-passe': 'Nova palavra-passe para substituir a atual. Respeite os requisitos apresentados no formulário.',
    'repita a nova palavra-passe': 'Escreva novamente a nova palavra-passe, exatamente igual, para confirmar que não houve um engano.',
    'link de entrada': 'Endereço HTTPS da página de entrada no serviço. Confira se pertence à plataforma correta.',
    'titular no gabinete': 'Pessoa do gabinete responsável pela utilização ou manutenção deste acesso.',
    'código': 'Código adicional exigido pelo serviço. Preencha apenas quando for aplicável a este acesso.',
    'referência no gestor externo': 'Identificador que permite localizar esta credencial no gestor externo usado pelo gabinete.',
    'válido até': 'Último dia de validade conhecido para este acesso ou autorização.',
    'para que obrigação ou tarefa': 'Identifique o trabalho que justifica esta utilização do acesso.',
    'para que obrigação ou tarefa precisa deste acesso': 'Explique qual trabalho exige consultar esta credencial.',
    'cargo': 'Conjunto de permissões atribuído à pessoa. Define que dados e ações pode utilizar.',
    'nome do cargo': 'Nome que permite distinguir este conjunto de permissões dos restantes cargos.',
    'clientes visíveis': 'Limite de clientes que as pessoas deste cargo podem consultar.',
    'colaborador': 'Pessoa da equipa cujos registos quer consultar.',
    'prazo interno por defeito': 'Prazo de organização do gabinete, distinto do prazo legal. Confira a unidade indicada no campo.',
    'fim de sessão por inatividade': 'Tempo sem utilização após o qual a sessão termina. Confira a unidade indicada no controlo.',
    'quem confirmou': 'Identifique a pessoa ou fonte que confirmou esta regra fiscal para o gabinete.',
    'valor recebido': 'Montante efetivamente recebido, na moeda indicada neste ecrã.',
    'referência do recibo no software certificado': 'Identificador do recibo emitido no software de faturação certificado. Este campo não emite um recibo.'
  };
  Object.assign(textos, {
    'empresa principal': 'Empresa a que a tarefa pertence e cuja equipa é responsável por ela. Pode juntar outras empresas da sua carteira.',
    'pasta de destino': 'Pasta onde o documento fica guardado. Escolha uma existente ou crie uma nova com o campo seguinte.',
    'criar pasta': 'Nome de uma pasta nova para este cliente. Se o preencher, o documento é guardado nela.',
    'nome da obrigação': 'Nome da obrigação manual, como aparece no calendário do cliente. Use um nome curto e reconhecível.',
    'ficheiros': 'Escolha um ou mais ficheiros a anexar. Só são aceites os tipos permitidos e até ao tamanho máximo indicado.',
    'tipo de documento': 'Classifique o documento para o encontrar mais tarde, por exemplo fatura, declaração ou contrato.',
    'mês': 'Mês a que o documento ou a obrigação se refere. Ao consultar, limita a lista a esse mês; escolha «Todos os meses» para ver o ano inteiro.',
    'ano': 'Define o ano que está a consultar. Muda as obrigações, os ficheiros e os prazos apresentados: os documentos aparecem pelo ano do período a que se referem, não pela data em que foram carregados. Ao registar um documento, indica o ano a que ele pertence.',
    'senha do cliente': 'Palavra-passe de acesso do cliente ao serviço. É guardada cifrada no Cofre e nunca aparece nas listas.',
    'senha da contabilidade': 'Palavra-passe usada pela contabilidade neste serviço. É guardada cifrada no Cofre e nunca aparece nas listas.',
    'tipo de registo': 'Nota é uma anotação interna, sem canal. Conversa é o resumo de um contacto, com canal. Solicitação é um pedido que fica em aberto até ser tratado. Notas e conversas ficam resolvidas ao guardar. Todos ficam no histórico da empresa escolhida, com autor e data.',
    'canal da conversa': 'Escolha como aconteceu a conversa. Numa nota este campo não se aplica e fica desativado.',
    'texto': 'Detalhe do registo, opcional, até 4000 caracteres. Não inclua senhas. Fica visível à equipa com acesso à empresa.',
    'cae': textos['cae principal'],
    'titular': 'Pessoa ou entidade em cujo nome este acesso está registado.',
    'validade': 'Data até à qual esta credencial ou autorização pode ser utilizada.',
    'credencial': 'Acesso guardado que permite entrar no serviço. Confira a plataforma e o titular antes de o utilizar.',
    'contabilista responsável': textos['contabilista certificado responsável'],
    'número de trabalhadores': textos['trabalhadores por conta de outrem'],
    'serviços ou etiquetas': 'Palavras usadas pelo gabinete para agrupar e encontrar este cliente. Separe as etiquetas com o símbolo |.',
    'regime de irc': 'Enquadramento de imposto sobre o rendimento da empresa, confirmado pelo gabinete.',
    'cliente desde': 'Ano em que o gabinete começou a acompanhar este cliente.',
    'sítio web': 'Endereço do sítio oficial do cliente, para consulta da equipa.',
    'função': 'Papel do representante legal na entidade, por exemplo gerente.',
    'contacto': 'Meio de contacto do representante legal, como telefone ou email.',
    'capital social': 'Capital registado da sociedade, conforme os documentos da empresa.',
    'forma jurídica': 'Forma legal da entidade, como sociedade por quotas.',
    'conservatória': 'Conservatória onde se encontra o registo comercial da entidade.',
    'n.º de registo': 'Número que identifica o registo comercial da empresa.',
    'data de constituição': 'Data em que a entidade foi legalmente constituída.',
    'operações intracomunitárias': 'Assinale quando o gabinete confirmou que o cliente realiza operações com outros países da União Europeia. Pode influenciar as obrigações geradas.',
    'imposto do selo': 'Assinale quando o cliente tem operações sujeitas a acompanhamento de imposto do selo, conforme confirmado pelo gabinete.',
    'pagamentos a não residentes': 'Assinale quando o cliente realiza pagamentos a não residentes que o gabinete precisa de acompanhar.'
  });
  function explicar(label, type = '') {
    let nome = normalizar(label).replace(/ fictício$/, '');
    const aliases = { 'nome do cliente': 'denominação', 'tipo de pessoa': 'tipo de entidade', 'emails': 'email', 'n.º de trabalhadores': 'trabalhadores por conta de outrem', 'cc responsável': 'contabilista certificado responsável', 'técnico responsável': 'técnico' };
    nome = aliases[nome] || nome;
    return textos[nome] || (nome.startsWith('estado de ') ? textos.estado : '') ||
      (type === 'checkbox' ? 'Marque para incluir ou ativar esta opção; deixe desmarcada para não a selecionar.' : '');
  }
  let contador = 0;
  function montar(doc) {
    doc.querySelectorAll('label').forEach((label) => {
      if (label.dataset.ajudaCampo) return;
      const field = label.control || (label.htmlFor && doc.getElementById(label.htmlFor)) || label.querySelector('input,select,textarea');
      if (!field) return;
      const copia = label.cloneNode(true); copia.querySelectorAll('input,select,textarea,.sub,.err,button').forEach((el) => el.remove());
      const nome = copia.textContent.trim(), ajuda = explicar(nome, field.type);
      if (!ajuda) return;
      label.dataset.ajudaCampo = '1';
      // RD-UX-04: um só componente; o ícone vive na própria linha do rótulo (sem posição absoluta).
      const b = doc.createElement('button'); b.type = 'button'; b.className = 'campo-ajuda rd-field-help';
      const marca = doc.createElement('span'); marca.className = 'rd-help-mark'; marca.setAttribute('aria-hidden', 'true'); marca.textContent = '?'; b.append(marca);
      const descId = 'rd-ajuda-campo-' + (++contador);
      const desc = doc.createElement('span'); desc.className = 'sr-only'; desc.id = descId; desc.textContent = ajuda;
      b.dataset.action = 'campo-ajuda'; b.dataset.explicacao = ajuda; b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-describedby', descId);
      b.dataset.campo = nome; b.setAttribute('aria-label', 'Ajuda: ' + nome); b.title = ajuda;
      const linha = () => { const l = doc.createElement('span'); l.className = 'rd-label-row'; return l; };
      if (label.matches('.field,.check')) {
        const wrapper = doc.createElement('div'); wrapper.className = label.className + (label.matches('.check') ? ' campo-check' : '');
        label.replaceWith(wrapper); label.className = 'campo-rotulo';
        if (label.contains(field) && !['checkbox', 'radio'].includes(field.type)) {
          // ícone junto ao texto: texto + "?" numa linha, controlo por baixo
          const titulo = doc.createElement('span'); titulo.className = 'campo-titulo';
          [...label.childNodes].forEach((n) => { if (n.nodeType === 3 || (n.nodeType === 1 && !n.matches('input,select,textarea,.sub,.err,button,.campo-ajuda'))) titulo.append(n); });
          titulo.classList.add('rd-label-row'); titulo.append(b, desc); label.prepend(titulo); if (!field.getAttribute('aria-label') && !field.getAttribute('aria-labelledby')) field.setAttribute('aria-label', nome); wrapper.append(label); b.classList.add('campo-ajuda-junto');
        } else { const l = linha(); l.append(label, b, desc); wrapper.append(l); }
      } else if (label.classList.contains('sr-only') && field.parentElement === label.parentElement) { const l = linha(); l.classList.add('rd-label-compact'); field.insertAdjacentElement('afterend', l); l.append(b, desc); }
      else { const l = linha(); label.replaceWith(l); l.append(label, b, desc); }
    });
  }
  const api = { explicar, montar, textos, normalizar };
  if (typeof module !== 'undefined') module.exports = api;
  else {
    root.RDCampos = api;
    new MutationObserver((changes) => {
      if (changes.some((c) => [...c.addedNodes].some((n) => n.nodeType === 1 && (n.matches('label,input,select,textarea') || n.querySelector('label'))))) montar(document);
    }).observe(document.body, { childList: true, subtree: true });
    montar(document);
  }
})(typeof window !== 'undefined' ? window : globalThis);
