Estado: Proposto
# Razão Dinâmica ERP
Primeira fatia local de S04/S05 para validar o cadastro com dados fictícios.

Requer Node 24 ou superior. A partir de `erp/`, execute `npm ci`, `npm run check` e `npm run dev`. Utilize o endereço local apresentado pelo Vite.

A primeira fatia permite listar, pesquisar e criar clientes fictícios. Os registos persistem exclusivamente no armazenamento do navegador. Use um único separador para escrever dados. A autenticação, o armazenamento partilhado, o NIF, a carteira e a importação pertencem às fatias seguintes e requerem a fundação de identidade e RLS. Utilize apenas códigos, nomes e tipos fictícios neste ambiente.

## Percurso operacional local

Execute `npm run dev:ensaio-ux` e aceda a [http://127.0.0.1:8791](http://127.0.0.1:8791/#/s03-dashboard) (outra porta: `npm run dev:ensaio-ux -- --porta=8792`; contas sem clientes: `-- --vazio`).
O ensaio corre o Worker real, com as migrações todas, sobre uma base em memória com dados fictícios: nada é gravado em disco e tudo se perde ao parar. As contas de teste (administrativo@, administrador@, contabilista@ e tecnico@ensaio.test) e a palavra-passe estão no início de `scripts/ensaio-ux.mjs`.
O antigo `npm run dev:backoffice` (servidor `server/local.mjs` com SQLite em `.local/backoffice.sqlite`) foi retirado: seguia o modelo de estados anterior à migração 0022. O ficheiro `.local/backoffice.sqlite`, se existir, já não é usado e não foi apagado.
