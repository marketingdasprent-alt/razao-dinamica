Estado: Proposto
# Experiência por perfil
Prioridades operacionais e limites das permissões confirmadas na aplicação local de 11 de dezembro de 2026.

| Perfil | Prioridade na interface | Comportamento verificado no código |
|---|---|---|
| Sócio ou gestor (SG) | Riscos, carteira, capacidade e finanças | Pode ver a carteira de ensaio e registar transições que passem a validação do servidor. |
| Contabilista certificado (CC) | Carteira atribuída, revisão, submissão e fecho | Mapa, ficha e histórico de obrigações limitados a `cliente.cc` do CC fictício. Escrita sujeita a carteira e transição. |
| Técnico de contabilidade (TC) | Tarefas atribuídas, execução, documentos em falta e prazos | Mapa, ficha e histórico de obrigações limitados a `cliente.tc` do técnico fictício. O servidor rejeita as transições para Submetida, Concluída ou Não aplicável com este perfil. |
| Administrativo ou financeiro (AF) | Clientes, contactos, documentos e cobranças | Acesso de leitura às obrigações na sessão de ensaio. O menu inclui os módulos administrativos e financeiros compatíveis. O acesso a módulos é independente da permissão para criar cliente. |
| Administrador (AD) | Utilizadores, permissões e definições | Gestão demonstrativa. O servidor rejeita escrita em obrigações. |
| Auditor (AU) | Auditoria, consulta e histórico | O servidor rejeita escrita em obrigações. Verifica-se a separação da operação de leitura. |
| Cliente externo | Pedidos, ficheiros, obrigações e mensagens | Portal de demonstração separado, com empresa fixa e sem autenticação real. A entrega de ficheiros é simulada. |

## Política de apresentação proposta

- Atribuir o conteúdo de «O meu trabalho» por responsável e cliente autorizado. Um gestor pode abrir o módulo completo para rever a carteira.
- Resolver a mesma permissão no menu, nos atalhos, no resultado de pesquisa e na página aberta por endereço directo. O servidor é responsável pela autorização da leitura e da escrita para serviços que usem dados reais.
- A autorização de obrigações pertence à API local. O botão «Ver como» selecciona um papel fictício. A escolha de papel e os dados públicos de ensaio servem exclusivamente a demonstração.
- Para abertura real do portal, validar identidade, associação do utilizador ao cliente, isolamento de dados e armazenamento de documentos. Verificar os casos de dois clientes e a ausência de resultados próprios. O fallback que apresenta o primeiro honorário de teste quando o cliente não tem honorários próprios precisa de ser removido antes de ligar dados reais.
- Alinhar permissões de criação/edição de clientes, documentos, cobrança e redistribuição com o gabinete antes de ligar serviços de escrita. DR-31 mantém por validar a antecipação do fluxo documental pelo portal.

Referências locais de 11 de dezembro: `erp/backoffice/app.js:214`, `erp/backoffice/app.js:848`, `erp/backoffice/app.js:1181`, `erp/server/registo.mjs:37`, `erp/server/registo.mjs:58` e `erp/server/local.mjs:41`.
