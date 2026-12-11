Estado: Proposto
# Razão Dinâmica ERP
Primeira fatia local de S04/S05 para validar o cadastro com dados fictícios.

Requer Node 24 ou superior. A partir de `erp/`, execute `npm ci`, `npm run check` e `npm run dev`. Utilize o endereço local apresentado pelo Vite.

A primeira fatia permite listar, pesquisar e criar clientes fictícios. Os registos persistem exclusivamente no armazenamento do navegador. Use um único separador para escrever dados. A autenticação, o armazenamento partilhado, o NIF, a carteira e a importação pertencem às fatias seguintes e requerem a fundação de identidade e RLS. Utilize apenas códigos, nomes e tipos fictícios neste ambiente.

## Percurso operacional local

Execute `npm run dev:backoffice` e aceda a [http://127.0.0.1:4181](http://127.0.0.1:4181/#/s03-dashboard).
A base SQLite `.local/backoffice.sqlite` guarda estados, referências, motivos, comentários e anulações do mapa. O URL conserva o período e os filtros na ficha e no detalhe.
O selector «Ver como» muda o perfil fictício da sessão. O servidor aplica o acesso à carteira e as permissões de alteração. O ambiente destina-se a dados fictícios e não implementa autenticação real nem carregamento de comprovativos.
