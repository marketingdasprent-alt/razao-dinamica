Estado: Por validar

# Regras de negócio do Razão Dinâmica ERP

Agente: A01 Chief Product Architect. Data: 2026-12-09.

Todas as regras são [Proposta] salvo marcação diferente. Nenhuma foi validada com a equipa nem com os ficheiros Excel (indisponíveis). Regras com impacto fiscal exigem validação por contabilista certificado. Prazos fiscais concretos nunca constam destas regras: vêm do motor M06 (`01_DISCOVERY/FISCAL_OBLIGATIONS_RESEARCH.md`).

Formato: ID, regra, aplicação (onde é imposta), requisitos ligados.

## 1. Identificação do cliente (NIF)

| ID | Regra | Aplicação | FR |
|---|---|---|---|
| BR-001 | O NIF é guardado como texto de 9 dígitos, sem espaços nem prefixo de país, e tem de passar a verificação do dígito de controlo. [Por validar] O algoritmo (módulo 11, referido em `08_DATA_MIGRATION/EXCEL_FIELD_MAPPING.md`) tem de ser confirmado em fonte oficial antes da implementação, com casos de teste. | Base de dados (restrição e função) e formulário | FR-M02-001, FR-M02-002, FR-M02-008 |
| BR-002 | Não pode existir mais de um cliente não arquivado com o mesmo NIF. Reativar um cliente arquivado reutiliza o registo existente em vez de criar outro. | Índice único parcial | FR-M02-002, FR-M02-012 |
| BR-003 | O tipo de entidade pode ser sugerido a partir do primeiro ou dos dois primeiros dígitos do NIF só depois de existir uma tabela de prefixos com fonte oficial; o utilizador confirma sempre. [Por validar] | Formulário | FR-M02-001 |

## 2. Estados do cliente

[Proposta] Estados até haver dados reais do `controloClientes.xlsx`: **Em onboarding**, **Ativo**, **Suspenso**, **Em saída**, **Inativo**, **Arquivado**.

| ID | Regra | Aplicação | FR |
|---|---|---|---|
| BR-004 | Transições permitidas: Em onboarding para Ativo ou Arquivado; Ativo para Suspenso ou Em saída; Suspenso para Ativo ou Em saída; Em saída para Inativo (ou Ativo, se a saída for anulada); Inativo para Ativo (reativação) ou Arquivado. Qualquer outra transição é recusada. Cada transição regista autor, data e motivo. | Função de mudança de estado e trigger | FR-M02-004 |
| BR-005 | Passar a Ativo exige: CC responsável ativo (BR-009), perfil fiscal validado por CC (FR-M03-004) e pelo menos um serviço contratado. | Função de mudança de estado | FR-M02-004, FR-M02-005, FR-M03-004 |
| BR-006 | Passar a Em saída exige data de fim de serviço e cria a checklist de revogação de acessos (FR-M04-008). O motor deixa de gerar instâncias para períodos que começam depois da data de fim; instâncias de períodos posteriores em Pendente passam a Não aplicável (motivo "entidade inativa"); instâncias anteriores por cumprir mantêm-se marcadas "entidade inativa" e a decisão de as cumprir ou transferir é do gestor [Por validar, decisão pendente 4 do desenho do motor]. | Função de mudança de estado, M06 | FR-M02-004, FR-M04-008, FR-M10-006 |
| BR-007 | Clientes Suspensos, Inativos e Arquivados não recebem novas instâncias. Suspenso mantém as instâncias abertas visíveis no mapa com indicação. Arquivado só é visível em pesquisa com filtro explícito. | M06, M05 | FR-M02-004, FR-M02-014 |

## 3. Conversão de lead em cliente

| ID | Regra | Aplicação | FR |
|---|---|---|---|
| BR-008 | Só leads no estado "Ganho" podem ser convertidos. O NIF é obrigatório. Se já existir cliente não arquivado com o mesmo NIF, a conversão liga o lead a esse cliente em vez de criar outro. O lead não é apagado nem muda de estado; fica ligado ao cliente. O cliente criado entra em "Em onboarding". A conversão é idempotente (repetir não cria duplicados) e fica auditada. | Função de conversão no servidor | FR-M17-002, FR-M17-004, FR-M17-005 |

## 4. Carteira de clientes

Base: `05_SECURITY_COMPLIANCE/ACCESS_CONTROL_MATRIX.md`, secções 5 e 6.

| ID | Regra | Aplicação | FR |
|---|---|---|---|
| BR-009 | Cada cliente Ativo tem exatamente um CC responsável ativo em cada momento (sem sobreposição de datas) e zero ou mais técnicos e apoios. | Restrição de exclusão por intervalo de datas | FR-M02-005, FR-M18-003 |
| BR-010 | Alterações de carteira são propostas por CC ou SG e aprovadas por SG. A mudança fecha a linha anterior (data "até") e abre nova; nunca reescreve a anterior. | Função de carteira | FR-M02-005, FR-M18-003 |
| BR-011 | Substituições (férias, ausências) fazem-se por acesso temporário: âmbito de clientes, módulos e operações, motivo, aprovação SG, duração máxima de 30 dias [Por validar], expiração verificada na política de acesso. A revelação de acessos M04 só se inclui se for explícita. | Política de acesso e função `pode()` | FR-M18-006, FR-M04-005 |

## 5. Mapa mensal: instâncias e transições

Base: `03_ARCHITECTURE/OBLIGATIONS_ENGINE_DESIGN.md` secções 3 e 5 (agente A10).

| ID | Regra | Aplicação | FR |
|---|---|---|---|
| BR-012 | [Decisão aprovada pela coordenação] Existe no máximo uma instância por cliente, tipo de obrigação e período de referência. A versão da regra usada é coluna da instância e não faz parte da chave natural, para que publicar uma versão nova nunca crie uma segunda instância. | Índice único (cliente, tipo, período) | FR-M06-011, FR-M05-001 |
| BR-013 | Só são permitidas as transições da tabela 5.1, todas pela função única de transição; um trigger recusa alterações ao estado fora dela. A tabela é configuração (motivo, evidência e condições por transição). | Tabela `transicoes_obrigacao`, função e trigger | FR-M05-004 |
| BR-014 | Papéis por transição conforme tabela 5.1: o técnico responsável inicia, envia para revisão e conclui quando os requisitos estão cumpridos; a revisão (Em revisão para Pronta ou devolução) é de CC ou de papel com permissão de rever; a submissão é de quem tem permissão de submeter (CC por defeito); dispensa como não aplicável e reabertura são de CC. A carteira é sempre exigida. [Por validar: `ACCESS_CONTROL_MATRIX.md` limita o TC a "até Pronta para submissão", o que diverge de o técnico responsável poder marcar Concluída] | Função de transição com `pode()` e carteira | FR-M05-004, FR-M05-016 |
| BR-015 | Quatro olhos: o revisor que passa a instância a Pronta para submissão tem de ser diferente de quem a preparou, salvo exceção configurada e registada (decisão pendente 7 do desenho do motor). | Função de transição | FR-M05-004 |
| BR-016 | Passar a Submetida exige pelo menos uma evidência do tipo comprovativo de submissão na fase de submissão, ou a fase marcada dispensada (por exemplo, comunicação feita pelo software do cliente) com evidência de confirmação de terceiro. Grava a data de submissão e o indicador "submetida fora de prazo". | Função de transição e validação de evidências | FR-M05-012, FR-M05-005 |
| BR-017 | Passar a Concluída exige a fase de aceitação em aceite, aceite com divergências (com nota) ou não aplicável, e a fase de pagamento em pago confirmado, sem valor a pagar, não aplicável ou "a cargo do cliente sem confirmação" (com evidência de envio da guia). [Por validar: aceitar o último valor é a decisão pendente 2 do desenho do motor; fica visível como risco no mapa] | Função de transição | FR-M05-005 |
| BR-018 | "Não aplicável" persistido exige motivo e só existe para instâncias geradas e depois dispensadas (pelo motor ou por CC). Se o motivo for estrutural, o CC corrige o perfil fiscal ou desativa a obrigação para o cliente (FR-M06-016). | Função de transição | FR-M05-016 |
| BR-019 | "Bloqueada" a partir de qualquer estado não terminal exige categoria (acesso, informação do cliente, pagamento de honorários, outro) e texto. O estado anterior é guardado e reposto no desbloqueio, feito por quem bloqueou, CC ou gestor. | Função de transição | FR-M05-017 |
| BR-020 | [Decisão aprovada pela coordenação] "Em atraso" não é persistido: é derivado na leitura e mostrado como indicador sobre qualquer estado não terminal, mantendo o estado de trabalho (por exemplo, "Em revisão" e em atraso). Existem 9 estados persistidos e 10 apresentados. Uma prorrogação retira o atraso no mesmo instante. Um job diário regista no histórico o evento "entrou em atraso" (legal ou interno) uma vez por prazo, sem tocar no estado. O atraso de pagamento conta sobre o prazo da fase de pagamento. [Por validar: se o rótulo "Em atraso" conta a partir do prazo legal (proposta do desenho do motor, com o interno como marca âmbar) ou do interno] | Vista `obrigacoes_mapa` e job `detetar_atrasos` | FR-M05-003, FR-M05-006, FR-M01-002 |
| BR-021 | Ação em lote: cada célula passa pela função de transição com as mesmas regras, isolada das restantes. As válidas são aplicadas, as recusadas são listadas com o motivo; nunca tudo ou nada. Cada célula gera o seu evento de auditoria com o mesmo identificador de lote. | Função de lote | FR-M05-009 |
| BR-022 | Cada instância tem número de versão. Uma gravação com versão desatualizada é recusada e a interface mostra o valor atual. | Função de transição (padrão do CRM) | FR-M05-010 |
| BR-041 | Cliente que entra a meio do mês: o primeiro período assumido é o que contém a data de início de responsabilidade. Períodos anteriores com prazo ainda futuro só são gerados por escolha do CC no onboarding, com origem "onboarding". [Por validar, decisão pendente 3 do desenho do motor] | Geração e onboarding | FR-M06-011, FR-M17-003 |
| BR-042 | O motor não cria instâncias para combinações que não se aplicam; a célula vazia aparece como "Não aplicável" derivado, sem histórico. Reverter um Não aplicável persistido exige CC e motivo. | Geração e vista do mapa | FR-M05-001, FR-M05-016 |

### 5.1 Tabela de transições

Segue `OBLIGATIONS_ENGINE_DESIGN.md` secção 5.3. Legenda: NA Não aplicável; PE Pendente; AD A aguardar documentação; EX Em execução; RV Em revisão; PS Pronta para submissão; SB Submetida; CO Concluída; BL Bloqueada. "Em atraso" não aparece porque não é estado persistido.

| De | Para | Quem | Motivo | Evidência ou condição |
|---|---|---|---|---|
| PE | AD | Sistema (pedido ligado aberto), técnico | Não | |
| AD | PE | Sistema (pedidos satisfeitos ou cancelados) | Não | |
| PE, AD | EX | Técnico responsável, CC | Sim, se houver pedidos abertos | |
| EX | AD | Técnico, sistema | Não | |
| EX | RV | Técnico responsável | Não | Tarefas obrigatórias da preparação concluídas |
| RV | EX | Revisor | Sim | |
| RV | PS | Revisor | Não | Revisor diferente do preparador (BR-015) |
| PS | EX | Revisor, técnico | Sim | |
| PS | SB | Quem tem permissão de submeter (CC por defeito) | Não | BR-016 |
| SB | EX | CC | Sim | Aceitação rejeitada ou erros centrais |
| SB | CO | Técnico responsável, CC | Não | BR-017 |
| CO | EX | CC | Sim | Reabertura; incrementa o ciclo; não apaga evidências |
| Qualquer não terminal | BL | Técnico, CC, gestor | Sim (categoria e texto) | Guarda o estado anterior |
| BL | Estado anterior | Quem bloqueou, CC, gestor | Não | |
| PE, AD | NA | Sistema, CC | Sim | |
| NA | PE | CC | Sim | |

## 6. Motor de obrigações

| ID | Regra | Aplicação | FR |
|---|---|---|---|
| BR-023 | Só versões de regra no estado "publicada" geram instâncias. A publicação exige validação por CC diferente do autor, fonte com URL e data de consulta, e testes de regressão sem divergências. | Função de publicação | FR-M06-009, FR-M06-010, FR-M06-015, FR-M06-018 |
| BR-024 | Uma nova versão aplica-se aos períodos da sua vigência. Instâncias Submetidas ou Concluídas nunca são recalculadas. Instâncias abertas são recalculadas com registo das datas anteriores e novas. Se deixarem de se aplicar: em Pendente sem evidências nem tarefas concluídas passam a Não aplicável automático (motivo "enquadramento alterado", reversível); com trabalho feito ficam como estão e geram alerta "rever aplicabilidade" ao CC. A mesma lógica vale para mudanças de enquadramento. | Geração e recálculo | FR-M06-013 |
| BR-025 | Uma prorrogação nunca altera a regra base: é uma exceção com despacho, data, fonte, âmbito (nacional, municípios, tipo de sujeito) e fase afetada. Só se aplica depois de validada por CC. Recalcula as instâncias abertas abrangidas. | Função de prorrogação | FR-M06-008 |
| BR-026 | Prazo legal efetivo de cada fase: prorrogação validada, depois data oficial publicada, depois data calculada. Ajustes automáticos (fim de semana, feriado, agosto) só adiam datas, nunca antecipam. Divergência entre data oficial e calculada gera alerta. | Cálculo de datas | FR-M06-007, FR-M06-014 |
| BR-027 | O prazo interno é calculado em dias úteis antes do prazo legal efetivo, por fase, com precedência configuração do cliente, do gabinete, da regra; um prazo interno manual na instância prevalece até ser limpo. Nunca é posterior ao legal e é recalculado quando o legal muda (a prorrogação pode optar por manter o interno). O atraso interno gera marca própria e não o rótulo "Em atraso" (salvo decisão em contrário, BR-020). | Cálculo de datas e vista | FR-M06-006, FR-M05-006 |
| BR-028 | Mudanças no perfil fiscal são datadas (vigente desde). O motor aplica o novo perfil a partir do primeiro período afetado e não altera instâncias terminais de períodos anteriores. Uma mudança dentro de um período marca a instância como "período misto" e alerta o CC. | Perfil fiscal com histórico | FR-M03-003, FR-M06-003 |

## 7. Evidências, documentos e pedidos

| ID | Regra | Aplicação | FR |
|---|---|---|---|
| BR-029 | Uma evidência fica ligada a uma instância e a uma fase, com autor, data e tipo. Não se edita: substituir cria nova versão e a anterior mantém-se. Não pode ser apagada enquanto estiver no prazo de retenção (BR-031). | Armazenamento privado e tabela de evidências | FR-M05-012, FR-M12-002 |
| BR-043 | Lembretes de pedidos de documentos ao cliente: no máximo 5 por pedido, intervalo mínimo de 2 dias úteis, só em dias úteis entre 09h00 e 19h00 de Lisboa; param à primeira resposta ou carregamento e retomam se o pedido continuar parcial; depois do último, escalada interna ao responsável e ao gestor. O histórico de envios é evidência. [Por validar, decisão pendente 9 do desenho do motor] | Job diário de pedidos | FR-M13-003, FR-M13-004 |

## 8. Honorários

| ID | Regra | Aplicação | FR |
|---|---|---|---|
| BR-030 | O ERP não emite faturas, faturas-recibo, recibos, notas de crédito nem qualquer documento fiscal. Guarda apenas a referência ao documento emitido no software de faturação certificado (tipo, série, número, data, valor). Valores devidos e recebidos são registos de gestão interna. | Modelo de dados e interface | FR-M11-002, FR-M11-005 |

## 9. Retenção e apagamento

Base: `05_SECURITY_COMPLIANCE/GDPR_ASSESSMENT.md` (prazos com fontes) e `SECURITY_ARCHITECTURE.md` C-LOG-07.

| ID | Regra | Aplicação | FR |
|---|---|---|---|
| BR-031 | Documentos contabilísticos e fiscais do cliente: conservação de 10 anos civis após o exercício a que respeitam, ou até à caducidade se posterior, salvo instrução diferente do cliente (ver GDPR_ASSESSMENT e as fontes aí citadas). Contratos e honorários do gabinete: 10 anos. A eliminação no fim do prazo exige aprovação do SG e é registada. [Por validar com jurista: distinção entre original do cliente e cópia de trabalho do gabinete] | Etiqueta de retenção, tarefa mensal | FR-M12-003, FR-M02-014 |
| BR-032 | Auditoria: só acréscimo. Retenção proposta de 2 anos para eventos de segurança e, para revelações de acessos, a duração da relação com o cliente mais 2 anos [Por validar]. A eliminação no fim do prazo é automática e registada. | Política de retenção | FR-M20-003, FR-M20-007 |
| BR-037 | Apagar é lógico por defeito (arquivar). Apagamento definitivo só pelo processo de retenção ou por pedido de apagamento validado, com aprovação do SG. | Todas as entidades | FR-M02-014 |

## 10. Fecho mensal

| ID | Regra | Aplicação | FR |
|---|---|---|---|
| BR-033 | Um fecho mensal aprovado só pode ser reaberto com categoria (correção de lançamento, documento tardio, declaração de substituição, outro) e motivo, por CC ou gestor [Por validar, decisão pendente 8 do desenho do motor]. A reabertura passa o fecho a Reaberto, invalida a aprovação anterior (mantida no histórico), incrementa o número de reaberturas, notifica CC e gestor e exige nova aprovação. Não altera instâncias Submetidas ou Concluídas; essas só mudam por transição própria (tabela 5.1, Concluída para Em execução por CC com motivo). | Função de reabertura e eventos de fecho só de acréscimo | FR-M09-004 |

## 11. Acessos e dados sensíveis

| ID | Regra | Aplicação | FR |
|---|---|---|---|
| BR-034 | Revelar um acesso (M04) exige: cliente na carteira ou acesso temporário ativo com revelação incluída; MFA verificado nos últimos 5 minutos [Proposta]; justificação ligada a uma instância de obrigação ou tarefa (texto opcional adicional). O evento é gravado antes de a ligação ao item externo ser mostrada. O ERP nunca mostra nem transmite o valor do segredo. | Função servidor de revelação | FR-M04-004, FR-M04-005 |
| BR-035 | Nenhuma tabela do ERP guarda segredos de clientes. Nomes de colunas como `senha`, `password`, `secret`, `pwd` são proibidos fora de lista permitida e verificados em teste automático. Textos livres com padrões típicos de senha geram aviso antes de gravar. | Teste de schema e validação na interface | FR-M04-002, FR-M04-006, FR-M03-014 |
| BR-036 | Exportar (X) é permissão separada de ver (V). Cada exportação regista utilizador, filtros usados e número de linhas. | Função de exportação | FR-M02-009, FR-M05-014, FR-M19-001 |
| BR-040 | Dados pessoais mascarados (NISS, IBAN, documento de identificação) só se revelam com permissão R, MFA recente e motivo; cada revelação é registada. | Função de revelação | FR-M03-013 |

## 12. Migração

| ID | Regra | Aplicação | FR |
|---|---|---|---|
| BR-038 | A importação de clientes usa o NIF como chave. Reimportar o mesmo ficheiro não cria duplicados: atualiza campos alterados (com histórico) e relata linhas sem alterações. Linhas com NIF inválido ou ambíguo não são importadas e ficam no relatório. | Assistente de importação | FR-M02-008 |
| BR-039 | Estados históricos do Excel que não permitam distinguir fases (por exemplo "feito") são migrados para um estado de legado a rever, e não para "Concluída". [Por validar, ver EXCEL_FIELD_MAPPING decisão 3] | Script de migração | FR-M05-022 |

## Decisões pendentes para o Luiz

1. Validar a lista de estados do cliente e as transições de BR-004 contra o `controloClientes.xlsx` e as entrevistas.
2. "Em atraso" derivado e mostrado como indicador está decidido (BR-020). Continua pendente se o rótulo conta a partir do prazo legal ou do prazo interno (decisão pendente 1 do desenho do motor).
3. Validar com CC a regra BR-017, incluindo a conclusão com pagamento "a cargo do cliente sem confirmação".
4. Resolver a divergência entre BR-014 (técnico responsável pode concluir) e `ACCESS_CONTROL_MATRIX.md` (TC só até Pronta para submissão), e aprovar a exceção aos quatro olhos para gabinetes com um só CC (BR-015).
5. Aprovar 30 dias como duração máxima de acessos temporários (BR-011) e 5 minutos de janela de MFA para revelações (BR-034).
6. Confirmar o algoritmo e a tabela de prefixos do NIF com fonte oficial (BR-001, BR-003).
7. Aprovar os limites de lembretes ao cliente (BR-043) e quem reabre fechos (BR-033).
