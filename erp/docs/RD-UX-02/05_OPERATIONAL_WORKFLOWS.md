Estado: Proposto
# Fluxos operacionais
Sequência de trabalho a partir dos ecrãs existentes e limites observados em 11 de dezembro de 2026.

| Cenário | Percurso e origem | Limite verificado ou condição |
|---|---|---|
| UX-01 Início do dia | Painel → O meu trabalho → item. Agregar tarefas existentes, prazos, pedidos e obrigações atribuídas. | Tarefas vêm de dados de ensaio. Estados gravados pelo mapa provêm do histórico SQLite. |
| UX-02 Consulta de cliente | Ctrl+K → nome ou NIF → Ficha → dados fiscais. | A ficha valida carteira para CC e TC. A pesquisa, os atalhos e as listas devem aplicar a mesma regra. |
| UX-03 Obrigação bloqueada | Mapa → célula → consultar motivo → abrir pedido associado ou iniciar pedido com cliente seleccionado. | Motivo e comentários podem ser gravados. O pedido exige validação da relação com a obrigação e um serviço de persistência. A demonstração deve distinguir o que foi gravado do que foi apenas simulado. |
| UX-04 Recepção documental | Ficha ou obrigação → Documentos → seleccionar ficheiro → confirmar associação. | O arquivo S17 é consultável. A acção Carregar usa uma notificação de simulação. A entrega real requer identificação, ficheiro privado e associação explícita ao cliente e período. |
| UX-05 Revisão contabilística | Mapa → estado Em revisão → painel da célula → actualizar em linha → histórico. | Transições, referência, motivo e comentários funcionam via API de ensaio. O CC fictício escreve na própria carteira. A referência de comprovativo é texto. |
| UX-06 Controlo de prazos | Painel → Prazos próximos → Mapa filtrado → clientes abrangidos. | Intervalo de demonstração configurado na aplicação. A agenda deve usar o mesmo calendário e indicar os limites da janela. |
| UX-07 Fecho mensal | Operação fiscal → Fecho mensal → cliente → checklist. | A aprovação/reabertura está em memória. Determinar regra de dependências e autorização com o gabinete antes de persistir. |
| UX-08 Distribuição | Gestão do gabinete → Equipa → carga e carteira → trabalho atribuído. | A carga é consultável em ensaio. A redistribuição não está ligada a um serviço. |
| UX-09 Financeiro | Painel → Honorários vencidos → linha → Ficha. | O filtro e a ligação existem. Recebimento é uma acção local de demonstração. |
| UX-10 Portal | Portal → pedidos → seleccionar → escolher ficheiro → entregar. | A entrega usa um conjunto em memória nesta sessão. Identidades externas, uploads e notificações pertencem a uma fatia de integração própria. |
| UX-11 Retoma | Mapa → Obrigação → Ficha → voltar ao mapa. | O período e os filtros já viajam no URL. A posição e o foco da célula exigem evidência específica no teste de retoma. |
| UX-12 Permissões | Seleccionar perfil de ensaio → aceder a cliente permitido e a cliente fora da carteira → testar escrita. | Validar também via API. A demonstração de permissões de navegação não substitui autenticação real. |

## Origem e relações

A relação estável é cliente, obrigação e mês de referência. Os eventos SQLite usam identificadores do cliente, obrigação e período. Associar tarefas, pedidos e documentos pelos seus identificadores quando os serviços respectivos existirem. A ficha e o mapa devem apresentar ligações para essa mesma entidade. Evitar inferir uma ligação pela coincidência entre nomes de ficheiros, descrições ou datas.

## Por validar com o gabinete

- Contabilista certificado: condições de bloqueio, revisão, reabertura e fecho. A apresentação deve usar os estados e prazos já existentes até essa validação.
- Responsável documental: quem pode anexar e validar, quando uma entrega pode ser parcial e o que conclui um pedido.
- Gestor: aprovação da matriz para redistribuição de trabalho e operações administrativas com dados reais.
