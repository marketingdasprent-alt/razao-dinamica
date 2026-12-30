# Decisoes da integracao CRM, 18/12/2026

- Reutilizar worker/leads.mjs e as tabelas existentes. Nao copiar React, autenticacao Supabase nem criar outro CRM.
- SG/AD administram; restantes perfis autorizados consultam apenas o seu lead ou a fila Novo sem dono. Edicao exige crm_permissoes.pode_editar_leads; valor inicial falso. Atribuir nao concede edicao.
- O dono remoto fica em dono_origem, sem mapear identidades por nome/email. Leads importados com dono remoto ficam bloqueados para gestores ate atribuicao explicita por administrador. Reconciliacao de contas reais exige revisao antes da importacao.
- Conversas antigas permanecem simuladas, sem envio. origem_json conserva o registo original (direcao, estado e dados de eventos); nenhuma integracao envia mensagens.
- Historico da empresa le notas/eventos/conversas do lead convertido que a sessao pode consultar, sem copiar para contactos. Assim preserva a restricao original e nao duplica registos.
- Notas privadas antigas permanecem separadas e nunca sao importadas para comunicacao.
- Importador e offline: --leads=ficheiro --notas=ficheiro --conversas=ficheiro --eventos=ficheiro --simular. CSV ou JSON. Simulacao nao escreve SQL; qualquer erro impede escrita pela CLI. Sem --simular apenas gera SQL, nao executa. IDs estaveis e INSERT OR IGNORE permitem repeticao. Eventos de leads apagados/ausentes sao rejeitados para revisao, nao descartados silenciosamente.
- Sem importacao real, corte Supabase, commit, push ou publicacao nesta ronda.


## Revisão independente, 18/12/2026
- Atribuição só a SG/AD/AF/CC ativos; a API valida novamente o destino.
- Autorização de edição também é exigida para criar ou assumir leads livres por AF/CC. SG/AD mantêm autoridade administrativa.
- Conversão não amplia acesso ao histórico CRM: depende do acesso ao lead de origem, sem revelar contagens ocultas.
- Simulação do importador não grava SQL e apresenta separadamente os quatro tipos.
