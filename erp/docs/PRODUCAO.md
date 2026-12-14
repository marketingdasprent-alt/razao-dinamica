Estado: Proposto (nada foi publicado na Cloudflare)

# Colocar o ERP em produção

Resumo: o código e os scripts estão prontos. Faltam 3 decisões suas (conta, domínio, utilizadores) e a revisão RGPD. Só depois se cria a base e se publica.

## Antes de começar (bloqueios)
1. Conta Cloudflare certa. O `wrangler` desta máquina está ligado a uma conta pessoal (`marketing.dasprent@gmail.com`). Confirme se é a do gabinete; senão, `npx wrangler login` com a conta correta.
2. Domínio ou subdomínio (por exemplo `erp.<dominio-do-gabinete>`) na mesma conta.
3. Lista de utilizadores iniciais: nome, e-mail e perfil (SG, CC, TC, AF, AD, AU).
4. `docs/RGPD.md` preenchido e aprovado. Sem isso, só dados fictícios.

## Passos (cada um é uma ação externa; faça-os ou autorize-os um a um)
Execute dentro de `erp/`.
1. Criar a base: `npx wrangler d1 create rd-erp`. Copiar o `database_id` para `wrangler.jsonc`.
2. Aplicar o esquema: `npx wrangler d1 migrations apply rd-erp --remote`.
3. Segredo do servidor: `npx wrangler secret put PEPPER` (valor aleatório longo, guardado no gestor de senhas; perdê-lo invalida todas as palavras-passe).
4. Publicar: `npx wrangler deploy`.
5. Domínio: em Workers > rd-erp > Settings > Domains, adicionar o domínio. HTTPS é automático.
6. 2.º fator: Zero Trust > Access > Applications, política "só e-mails da equipa" com código por e-mail, à frente de todo o domínio.
7. Primeiro Sócio: `RD_PEPPER=<o mesmo valor> node scripts/criar-admin.mjs <email> "<nome>"`, executar o SQL gerado com `npx wrangler d1 execute rd-erp --remote --file <ficheiro>` e apagar o ficheiro. A palavra-passe temporária é mudada no primeiro acesso.
8. Restante equipa: criada na aplicação pelo Sócio.

## Cópias de segurança
- Time Travel da D1 (restauro até 30 dias) está sempre ativo.
- Exportação diária: `node scripts/backup-d1.mjs` gera `.local/backups/*.sql` com checksum e testa o restauro numa base vazia, imprimindo as linhas por tabela. Guardar o ficheiro fora do computador de trabalho, cifrado (contém dados de clientes).
- Teste de restauro obrigatório antes de importar dados reais: correr o script e confirmar as contagens. Já foi corrida com sucesso na base local de desenvolvimento.

## Depois de publicar
- Entrar com o Sócio, mudar a palavra-passe, criar um cliente de teste e apagar o teste (pedir a remoção ao suporte do código se necessário: não há apagar na aplicação).
- Confirmar os cabeçalhos: `curl -I https://<dominio>/` deve ter CSP, X-Frame-Options e HSTS.
- Monitorização: Workers > Observability (erros 5xx). Alerta por e-mail em Notifications.

## Limites conhecidos
- Sem apagar clientes na aplicação (só inativar). Direito ao apagamento exige procedimento manual documentado em `docs/RGPD.md`.
- Honorários, documentos e pedidos de documentos continuam sem ligação.
- Verificação em 375 px e dos perfis CC/TC no navegador ainda por fazer.

## Pré-visualização publicada (2026-12-11)
- URL: https://rd-erp-preview.marketing-dasprent.workers.dev (Worker `rd-erp-preview`, base D1 `rd-erp-preview` em WEUR, configuração em `wrangler.preview.jsonc`).
- Só dados de teste. Sem Cloudflare Access, por isso qualquer pessoa com o endereço vê o ecrã de login (os dados continuam protegidos por palavra-passe).
- Segredo `PEPPER` próprio, guardado em `.local/preview.pepper` (fora do git). Utilizador de teste: `socio.preview@exemplo.invalid` (perfil SG); palavra-passe temporária em `.local/preview-admin.pw`, mudada no primeiro acesso.
- Novo deploy: `npx wrangler deploy -c wrangler.preview.jsonc`. Novas migrações: `npx wrangler d1 migrations apply rd-erp-preview --remote -c wrangler.preview.jsonc`.
- Correção feita ao publicar: `run_worker_first` passou a `true`, porque com `["/api/*"]` as páginas estáticas saíam sem CSP e restantes cabeçalhos de segurança.
