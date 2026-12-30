Estado: Proposto
# Razão Dinâmica ERP
ERP de gestão para gabinetes de contabilidade em Portugal. **A aplicação real** é o `backoffice/` (interface sem framework) servido por um Worker Cloudflare (`worker/`) sobre D1 (`migrations/`, 0001 a 0027). `src/` (React/Vite) e `server/` são o protótipo inicial de S04/S05 e **não** são o produto; `npm run build` só compila `src/`. Ver `docs/auditoria-final/09-ARQUITETURA.md` e `DECISIONS.md`.

Requer Node 24 ou superior. A partir de `erp/`, execute `npm ci` e `npm run check` (tipos, 338 testes e build). Para trabalhar na interface real use o percurso operacional abaixo (`npm run dev:ensaio-ux`).

Sobre o protótipo `src/` (histórico): a primeira fatia permite listar, pesquisar e criar clientes fictícios. Os registos persistem exclusivamente no armazenamento do navegador. Use um único separador para escrever dados. A autenticação, o armazenamento partilhado, o NIF, a carteira e a importação pertencem às fatias seguintes e requerem a fundação de identidade e RLS. Utilize apenas códigos, nomes e tipos fictícios neste ambiente.

## Percurso operacional local

Execute `npm run dev:ensaio-ux` e aceda a [http://127.0.0.1:8791](http://127.0.0.1:8791/#/s03-dashboard) (outra porta: `npm run dev:ensaio-ux -- --porta=8792`; contas sem clientes: `-- --vazio`).
O ensaio corre o Worker real, com as migrações todas, sobre uma base em memória com dados fictícios: nada é gravado em disco e tudo se perde ao parar. As contas de teste (administrativo@, administrador@, contabilista@ e tecnico@ensaio.test) e a palavra-passe estão no início de `scripts/ensaio-ux.mjs`.
O antigo `npm run dev:backoffice` (servidor `server/local.mjs` com SQLite em `.local/backoffice.sqlite`) foi retirado: seguia o modelo de estados anterior à migração 0022. O ficheiro `.local/backoffice.sqlite`, se existir, já não é usado e não foi apagado.
