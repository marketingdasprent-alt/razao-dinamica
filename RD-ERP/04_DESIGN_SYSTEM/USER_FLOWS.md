Estado: Proposto (fluxos reconstruídos a partir do protótipo `PROTOTYPE/app.js` em 2026-12-09; passos e prazos marcados [Proposta] por validar com a equipa e os CC)

# Fluxos de utilizador

Fontes: protótipo (`app.js`, `data.js`), `RD-01_BRIEF.md` e, para regras normativas, `03_ARCHITECTURE/OBLIGATIONS_ENGINE_DESIGN.md`, `05_SECURITY_COMPLIANCE/CREDENTIAL_VAULT_DESIGN.md` e `ACCESS_CONTROL_MATRIX.md`. Os ficheiros Excel atuais da equipa não estão disponíveis; por isso os fluxos descrevem o fluxo futuro no ERP e não reproduzem o processo manual de hoje (ver `01_DISCOVERY/PROCESS_MAPPING.md`). Os ecrãs são citados por S-número; as rotas, em `SCREEN_INVENTORY.md`.

## 1. Mapa mensal (fluxo prioritário, M05)

Perfis: TC e CC (execução), SG (supervisão). Ecrãs: S03, S08, S09, S18, S14.

Passos:
1. Abrir S08 (a partir do Painel S03, do KPI «Obrigações em atraso» com `?st=at`, ou do menu). Mês de referência por defeito: o mês anterior ao corrente [Facto verificado: novembro 2026 a 09/12/2026].
2. Filtrar: pesquisa por cliente ou NIF, responsável, regime de IVA, estado, «só risco». Colunas configuráveis; densidade normal ou compacta.
3. Ler a grelha: linha por cliente, coluna por obrigação, célula com estado (texto, ícone, cor), marcas das 4 fases (preparação, submissão, aceitação, pagamento) e prazo.
4. Abrir uma célula (popover): ver estado, prazo legal e interno, responsável; escolher a transição permitida pela máquina de estados.
5. Transições com motivo (bloquear, marcar não aplicável, sair de não aplicável, recuar de revisão, pronta, submetida ou concluída para execução): campo de motivo obrigatório; fica no histórico.
6. Em «A aguardar documentação»: criar pedido de documentos (S18) diretamente a partir do cliente; enquanto o pedido estiver aberto a célula mantém esse estado.
7. «Em revisão» para «Pronta para submissão»: CC valida. «Submetida» exige evidência (comprovativo); «Concluída» só depois de aceitação e, quando aplicável, pagamento [Proposta, a alinhar com OBLIGATIONS_ENGINE_DESIGN.md].
8. Lote: selecionar várias células, a barra de ação aplica a mudança permitida a todas; o toast oferece «Anular».
9. Exportar para Excel (fica na auditoria). Abrir S09 para histórico e evidências.
10. Fim do mês: seguir para o fecho (fluxo 4).

```mermaid
stateDiagram-v2
  [*] --> Pendente
  Pendente --> AguardaDocs: faltam documentos
  Pendente --> EmExecucao
  AguardaDocs --> EmExecucao
  EmExecucao --> EmRevisao
  EmRevisao --> Pronta
  Pronta --> Submetida: evidência
  Submetida --> Concluida: aceite e paga se aplicável
  Pendente --> NaoAplicavel: motivo
  EmExecucao --> Bloqueada: motivo
  Bloqueada --> EmExecucao: regressa ao estado anterior
  Concluida --> EmExecucao: reabertura com motivo
  note right of Pendente
    Em atraso é derivado do prazo
    e nunca é destino
  end note
```

[Facto verificado] As transições do diagrama seguem `TRANSITIONS` em `data.js` (simplificadas: o diagrama omite as voltas AD para PE e EX para AD, e Bloqueada pode vir de quase todos os estados). «Em atraso» é derivado.

Estados de sistema a prever: carregamento do mapa (1), sem resultados com filtros (2), erro (3), sem permissões fora da carteira (4), confirmação em lote e reabertura (5), sucesso (6), dados indisponíveis na leitura de evidências (7).

Casos de exceção: duas pessoas a editarem a mesma célula (bloqueio otimista por versão [Proposta, como no CRM atual]); mudança de enquadramento a meio do mês (o motor recalcula; célula antiga fica no histórico); feriados deslocam prazos (configurados em S27).

## 2. Pedido de revelação de acesso (cofre, M04)

Perfis: CC e TC (na sua carteira), SG (aprova pedidos fora da carteira), AD (emergência), AU (leitura). Ecrãs: S07, S23, S25.

Regras de base [Proposta]: o ERP guarda só metadados e referências; os segredos ficam num gestor externo; preferir representação delegada oficial; revelação sempre com justificação, registada.

Passos (protótipo: `s07-cofre-acessos?pedido=1&c=<cliente>&p=<plataforma>`):
1. Em S07 ou na ficha (separador Acessos), escolher o acesso e «Pedir acesso».
2. Verificação de carteira: se o cliente está na carteira, continua; se não está, o pedido gera um acesso temporário que o sócio-gestor tem de aprovar (4 h, proposta).
3. Reautenticação: código MFA, exigido se a última verificação tiver mais de 5 minutos [Proposta].
4. Justificação: obrigação ou tarefa associada e texto livre opcional, com aviso para não escrever senhas; o texto fica na auditoria.
5. Acesso registado: o ERP regista o pedido e abre o item no gestor externo, que pede a sua própria autenticação. O ERP nunca mostra o segredo.
6. Reconciliação: o registo do gestor é cruzado com as justificações; revelações sem justificação disparam alerta (indicador no S07; alerta nas notificações de S27).

```mermaid
flowchart TD
  A[S07: Pedir acesso] --> B{Cliente na carteira?}
  B -- Sim --> D[Reautenticação MFA]
  B -- Não --> C[Pedido de acesso temporário ao SG]
  C --> C2{SG aprova em S23?}
  C2 -- Não --> X[Pedido recusado e registado]
  C2 -- Sim --> D
  D --> E[Justificação: obrigação ou tarefa]
  E --> F[Registo na auditoria]
  F --> G[Abrir item no gestor externo]
  G --> H[Reconciliação diária: revelação vs justificação]
  H --> I{Sem justificação?}
  I -- Sim --> J[Alerta a SG e AD]
  I -- Não --> K[Fim]
```

Estados de sistema: dados indisponíveis (7) quando o gestor de segredos não responde: os metadados continuam visíveis e a revelação fica suspensa [Facto verificado no protótipo]; sem permissões (4) para AF; confirmação (5) na aprovação; sessão expirada (8) durante o passo de justificação.

Pendente (decisão de arquitetura): escolha do gestor externo e validade da reautenticação (ver `CREDENTIAL_VAULT_DESIGN.md`).

## 3. Onboarding de cliente (M17, M02)

Perfis: SG, CC, AD criam (S05); AF e AU veem leads. Ecrãs: S21, S05, S06, S18, S08.

1. Em S21, a lead chega a «Ganho» ou o utilizador escolhe «Converter em cliente». Confirmação (estado 5) explica que a lead passa a cliente em onboarding.
2. S05, passo 1 Dados gerais: denominação, NIF (validação do dígito de controlo no produto), tipo de entidade; dados vêm da lead.
3. Passo 2 Enquadramento fiscal: regime de IVA, trabalhadores, CAE e outros campos; o ecrã mostra as obrigações que o motor vai gerar (regras ilustrativas, a validar por CC).
4. Passo 3 Serviços e avença: serviços contratados e valor da avença (sem IVA).
5. Passo 4 Equipa: exatamente um CC responsável ativo; técnico.
6. Passo 5 Acessos e consentimentos: nomeação de CC no Portal das Finanças, representação na SS Direta, autorização de tratamento de dados (RGPD), convite ao portal; preferir representação delegada.
7. Passo 6 Revisão e «Criar cliente»: o cliente fica «Em onboarding»; as obrigações aparecem no mapa a partir do mês seguinte [Facto verificado no protótipo: a partir de janeiro de 2027]; é criada a tarefa recorrente de recolha documental; abre S06.
8. Seguimento em S06: pedir documentos iniciais (S18), registar acessos (S07), confirmar contrato (S15).

```mermaid
flowchart LR
  L[S21 Lead ganha] --> W1[S05 Dados gerais]
  W1 --> W2[Enquadramento fiscal]
  W2 --> W3[Serviços e avença]
  W3 --> W4[Equipa]
  W4 --> W5[Acessos e consentimentos]
  W5 --> W6[Revisão]
  W6 --> F[S06 Ficha do cliente em onboarding]
  F --> M[Obrigações no S08 a partir do mês seguinte]
  F --> T[Tarefa de recolha documental]
  F --> D[S18 Pedido de documentos inicial]
```

Casos de exceção: NIF já existente (aviso de duplicado e abertura da ficha existente); consentimentos em falta (o cliente cria-se, mas o estado «Em onboarding» mantém-se até estarem registados) [Proposta]; saída a meio (rascunho guardado) [Proposta].

## 4. Fecho mensal (M09)

Perfis: TC e CC executam, CC e SG aprovam, SG reabre. Ecrãs: S14, S08, S25.

1. Abrir S14: lista de clientes com estado Em curso, Pronto para aprovação, Aprovado, Reaberto.
2. Escolher um cliente: checklist de 6 itens [Facto verificado]: lançamentos fechados, reconciliação bancária, reconciliação de clientes e fornecedores, salários conferidos, IVA conferido, evidências no arquivo do período.
3. Quando todos os itens estão feitos, o cliente passa a «Pronto para aprovação».
4. Aprovação por CC ou SG (confirmação, estado 5): o período fica bloqueado para edição; sucesso (6).
5. Reabertura: só SG, com motivo obrigatório; fica na auditoria; o estado passa a «Reaberto».
6. O fecho aprovado alimenta o mapa (S08) e os relatórios (S24).

```mermaid
stateDiagram-v2
  [*] --> EmCurso
  EmCurso --> ProntoAprovacao: checklist completa
  ProntoAprovacao --> Aprovado: CC ou SG aprova
  Aprovado --> Reaberto: SG com motivo
  Reaberto --> EmCurso: continuar trabalho
  Reaberto --> ProntoAprovacao: nova revisão
```

[Hipótese] O protótipo mostra o botão de aprovar só a SG e CC; a regra de reabertura «só SG» vem do texto do estado «Sucesso» do protótipo («aprovação do sócio-gestor»); confirmar na matriz de controlo de acessos.

## 5. Pedido de documentos (M13)

Perfis: equipa (TC, CC, AF) cria; cliente (PA, PU) responde. Ecrãs: S18, S06, S29, S32, S08.

1. Iniciar: a partir de S18 («Novo pedido»), da ficha do cliente («Pedir documentos») ou de uma célula do mapa em «A aguardar documentação». A gaveta pede cliente, assunto, itens pedidos e prazo.
2. Enviar: o cliente recebe notificação (email) com ligação ao portal [Proposta]; o pedido fica «Enviado» e a célula do mapa passa a «A aguardar documentação».
3. Lembretes automáticos: 1.º lembrete em D+3 e 2.º em D+6, [Proposta, valores do protótipo] e escalada ao responsável depois do último lembrete.
4. Cliente: em S28 vê «O que precisamos de si»; em S29 envia os ficheiros (zona de largar) e marca como respondido; pode usar S32 para dúvidas.
5. A equipa recebe notificação, confere os ficheiros, que ficam arquivados no período (S17); o pedido passa a «Respondido» e a célula volta a «Em execução» ou «Pendente», conforme o caso.
6. Pedido incompleto: itens entregues contam-se (n/total); a equipa pode manter aberto ou reenviar.

```mermaid
sequenceDiagram
  participant E as Equipa (S18)
  participant ERP as ERP
  participant C as Cliente (S29)
  E->>ERP: Novo pedido (cliente, itens, prazo)
  ERP->>C: Notificação com ligação ao portal
  ERP->>ERP: Célula do mapa para A aguardar documentação
  C->>ERP: Envia ficheiros
  ERP->>E: Notificação de resposta
  E->>ERP: Confere e arquiva (S17)
  ERP->>ERP: Pedido Respondido; célula sai de A aguardar
  Note over ERP,C: Sem resposta: lembrete D+3, lembrete D+6, escalada
```

Segurança dos ficheiros: verificação de tipo e tamanho, varredura de malware antes de ficarem disponíveis à equipa [Proposta, por validar em SECURITY_ARCHITECTURE.md]. Mensagens: o portal avisa que não se enviam senhas por mensagem.

## 6. Portal do cliente (M14)

Perfis: PA e PU. Ecrãs: S01 (entrada), S28 a S32.

1. Entrada: ligação do S01 («Entrar no portal do cliente»), MFA obrigatório para PA e recomendado para PU [Proposta, conforme matriz]. O protótipo salta a autenticação.
2. S28 Início: pendências («Por entregar»), próximos prazos, conta corrente em dívida, mensagens recentes.
3. S29 Documentos e pedidos: responder a pedidos e enviar documentos ao período certo.
4. S30 Obrigações e pagamentos: estado simplificado traduzido (por exemplo, estados de preparação aparecem como «Em preparação» e «Precisamos de documentos» e a submissão como «Entregue») [Facto verificado em `clientView`, `app.js`]; guias a pagar disponíveis quando existirem.
5. S31 Honorários: conta corrente e documentos do software certificado; sem faturação nem pagamentos no ERP (regra do briefing).
6. S32 Mensagens: conversa com a equipa do gabinete.
7. PA gere utilizadores do seu cliente e define o que cada PU vê (ecrã por desenhar, decisão 2).

```mermaid
flowchart TD
  P[Entrada no portal + MFA] --> S28[S28 Início]
  S28 --> S29[S29 Enviar documentos]
  S28 --> S30[S30 Ver obrigações e guias]
  S28 --> S31[S31 Ver honorários]
  S28 --> S32[S32 Mensagens]
  S29 -->|ficheiro enviado| N[Notificação à equipa]
  S32 -->|mensagem| N
  S30 --> G[Guia disponível]
```

Estados de sistema: sessão expirada (8) com regresso à entrada do portal; vazio (2) com texto próprio («Sem pedidos em aberto»); erro (3). Isolamento entre clientes: nenhum ecrã do portal aceita identificadores de outro cliente; verificado no servidor, não só na interface [Proposta, requisito M14].

## Decisões pendentes para o Luiz

1. Cadência dos lembretes de documentos (D+3, D+6 e escalada vêm do protótipo, não de dados do gabinete) e quem recebe a escalada.
2. Gestão de utilizadores do cliente no portal (PA): desenhar agora ou só depois do MVP.
3. Quem pode reabrir um fecho mensal: só SG (texto do protótipo) ou também CC.
4. Condições para marcar uma obrigação «Concluída»: aceitação e pagamento obrigatórios ou conforme a obrigação (a validar por CC).
5. Janela de reautenticação para revelar acessos (5 minutos no protótipo) e validade do acesso temporário (4 h).
6. Estado inicial do cliente criado sem consentimentos RGPD completos: bloquear, ou permitir «Em onboarding» com alerta.
