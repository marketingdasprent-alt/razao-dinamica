Estado: Proposto
# Arquitetura da informação
Estrutura de trabalho baseada nas rotas e controlos já existentes.

## Passo 2: Definir a hierarquia
**O que é:** Organizar a entrada da equipa em áreas de trabalho e ligar as entidades em contexto.  
**Entrega:** Hierarquia proposta, regras de navegação e fronteiras da operação.  
**Pronto quando:** Cada função existente tem destino conhecido e as funções principais estão a até dois níveis.

| Área | Destinos principais | Contexto |
|---|---|---|
| Espaço de trabalho | Painel, O meu trabalho, Tarefas, Agenda | O meu trabalho agrega tarefas, obrigações e prazos da identidade seleccionada. A Agenda usa o calendário fiscal existente enquanto houver uma única fonte de prazos. |
| Operação fiscal | Mapa mensal, Fecho mensal | Obrigações abrem pelo mapa, pela pesquisa ou pela ficha; o detalhe mantém a rota S09. |
| Clientes | Carteira, Gestão documental, Pedidos de documentos, Cofre de acessos, Leads | O cliente é a chave de contexto. Ficha e assistente ficam sob a carteira. |
| Financeiro | Contratos e avenças, Honorários e cobranças, Registo de horas, Rentabilidade | Honorários e carteira partilham a ligação à ficha. |
| Gestão do gabinete | Equipa, Relatórios, Utilizadores e permissões, Auditoria, Integrações, Definições | Aplicar visibilidade por perfil com os destinos atuais. |
| Acessos rápidos | Novo cliente, Nova tarefa, Pedir documentos, Registar documento | Atalhos para acções existentes. Pré-preencher o cliente quando o percurso já o fornece. |
| Portal do cliente | Início, Documentos, Obrigações, Honorários, Mensagens | Menus e linguagem próprios. Isolamento real depende de identidade e autorização de produção. |

### Ficha de cliente

| Grupo | Secções existentes |
|---|---|
| Resumo | Estado, responsáveis, alertas, prazos e pendências |
| Informação | Dados gerais, fiscal e contactos |
| Operação | Obrigações e tarefas |
| Documentação | Documentos e ligação a pedidos onde aplicável |
| Financeiro | Contratos, honorários e horas |
| Segurança e comunicação | Acessos, comunicações e histórico |

### Princípios de implementação

- Usar as rotas válidas como contratos. Inserir contexto em parâmetros reconhecidos, com valores delimitados e ligações compatíveis.
- Usar as entidades existentes para a agregação, com prioridade e filtros derivados. A mesma tarefa continua a ter um único identificador.
- Usar um menu de dois níveis com grupos recolhíveis, item activo e estado de expansão. Separar atalhos de consulta das acções de criação.
- Preservar `Obsidian Emerald & Champagne Gold` e reutilizar os componentes e tokens actuais.
- Aplicar permissões por entidade em pesquisa, contadores e vistas; manter validação de escrita no servidor.
- Adiar ligações persistidas de documentos ao identificador fiscal enquanto faltarem entidades de armazenamento e regras aprovadas.

### Critérios da validação

O caminho principal chega à funcionalidade em até dois níveis. A procura por cliente usa nome ou NIF e exclui clientes fora da carteira delegada. O mapa preserva o período, os filtros e, se disponível, a posição ao abrir o detalhe. A identidade, as acções de escrita e os efeitos simulados são identificáveis no contexto em que são usados.
