Estado: Confirmado (base e segredos criados; deploy de produção por fazer)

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

## Estado real em 14/12/2026 (agente A4) [Facto verificado]
Resumo: a base e os segredos existem na Cloudflare; falta publicar, importar e criar utilizadores (aguardam o integrador).

| Item | Estado |
|---|---|
| Conta Cloudflare | `marketing.dasprent@gmail.com` (account `7a03f1c14324136d58e054b16940795e`), confirmada com `wrangler whoami` |
| Zona `razaodinamica.pt` | Existe e está ativa nessa conta (zone `e43256500c0591a5d5e241fbba9ece63`) |
| D1 `rd-erp` | Criada em WEUR, id `31c4f2f6-85e3-4fd7-a239-edb74c202716`, migrations 0001 a 0006 aplicadas (vazia) |
| Segredos | `PEPPER` e `CHAVE_COFRE` (64 hex) definidos no Worker `rd-erp` (criado como rascunho, sem código). Cópia em `.local/segredos-producao.txt` |
| Domínio | `app.razaodinamica.pt` em `wrangler.jsonc` (`routes` com `custom_domain`, `workers_dev` desligado). DNS e certificado criam-se no deploy |
| Deploy | NÃO feito |
| Backup | `scripts/backup-d1.mjs` corrido na base remota (vazia) e restauro testado: 10 tabelas, 0 linhas, como esperado |

**Aviso ao dono:** guardar `.local/segredos-producao.txt` num gestor de senhas. Perder `PEPPER` invalida todas as senhas de login; perder `CHAVE_COFRE` perde todas as credenciais cifradas, sem recuperação.

**Risco aceite (decisão do dono):** sem MFA nem Cloudflare Access por agora. O ecrã de login fica exposto na internet e só as senhas protegem a carteira e o cofre. Mitigação: senhas temporárias fortes, mudança obrigatória no primeiro acesso, limite de tentativas da aplicação, auditoria. Rever Access com código por e-mail (passo 6 acima) logo que possível, antes de crescer o cofre.

## Importação de produção (a executar só quando o integrador mandar)
Só existem 2 perfis em uso: Administrador (SG: Luiz, Beatriz) e Administrativo (AF: Cláudia, Rafaelle, Sara, Valdir). CC, TC, AD e AU deixam de ser usados.
1. `.local/utilizadores-reais.csv` (`nome;perfil;email`) já existe.
2. `node scripts/preparar-producao.mjs --primeiro-mes=AAAA-MM --xlsx="C:/Users/Luiz Denkil/Downloads/acessos clientes.xlsx"` lê o Excel diretamente e gera `.local/producao/producao.sql` (6 utilizadores, 40 clientes com todos os emails, 106 acessos e 106 credenciais já cifradas com a `CHAVE_COFRE` de produção), `credenciais-temporarias.csv` e `pendencias.txt`. Não toca na Cloudflare. As senhas em claro só existem em memória. O Excel tem de estar fora do repositório.
3. O técnico de cada cliente é o utilizador com o mesmo primeiro nome (Beatriz, Sara, Cláudia, Valdir). Os 15 clientes com técnico "Viseu" ou sem técnico ficam com a Beatriz como responsável provisória; o titular dos acessos segue o técnico.
4. Os 7 clientes sem regime de IVA entram como `trimestral` com `regime_por_definir = 1` (não geram obrigações de IVA até alguém confirmar o regime na ficha).
5. Depois do deploy (com as migrations 0008 a 0012 aplicadas e o R2 criado): `npx wrangler d1 execute rd-erp --remote --file .local/producao/producao.sql`. Entregar as senhas temporárias por canal à parte e apagar `credenciais-temporarias.csv` e `producao.sql`.
6. Ensaio local idêntico, sem tocar na produção: `--segredos=.dev.vars --csv=.local/utilizadores-ensaio.csv --saida=.local/ensaio`, carregar em `.local/ensaio-d1` e `npm run dev:ensaio` (porta 8788). Feito em 14/12: 106/106 credenciais decifradas iguais ao Excel.

## Deploy final (a partir da main integrada, dentro de `erp/`)
```
npx wrangler whoami                       # confirmar marketing.dasprent@gmail.com
npm run check
npx wrangler d1 migrations apply rd-erp --remote   # se houver migrations novas (0007+)
npx wrangler deploy
node scripts/preparar-producao.mjs --primeiro-mes=AAAA-MM --xlsx="<Excel fora do repo>"
npx wrangler d1 execute rd-erp --remote --file .local/producao/producao.sql
node scripts/backup-d1.mjs                # backup logo após importar; conferir contagens
curl -I https://app.razaodinamica.pt/     # CSP, X-Frame-Options, HSTS
```

## Plano de reversão (voltar ao Excel)
1. O Excel original fica intacto e guardado fora do computador de trabalho; durante o MVP continua a ser a fonte de verdade para senhas até o cofre ser validado.
2. Antes de qualquer alteração em produção: `node scripts/backup-d1.mjs` e guardar o `.sql` com o `.sha256`, cifrado e fora da máquina.
3. Problema na aplicação: tirar o endereço do ar com `npx wrangler delete` não é necessário; basta remover a rota (apagar `routes` e `npx wrangler deploy`) ou desativar o domínio em Workers > rd-erp > Settings > Domains. A equipa volta ao Excel imediatamente.
4. Dados corrompidos: Time Travel da D1 (`npx wrangler d1 time-travel restore rd-erp --timestamp=<ISO>`, até 30 dias) ou restaurar o último `.sql` numa base nova.
5. Suspeita de fuga de senhas: desativar utilizadores (`UPDATE utilizadores SET ativo=0`), rodar `CHAVE_COFRE` só com re-cifragem planeada (rodar sem re-cifrar torna o cofre ilegível), trocar as senhas dos clientes nos portais e seguir o procedimento de incidentes (72 h) do RGPD.
6. Regressão de versão do código: `npx wrangler rollback`.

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

## Documentos (R2)
Estado: Bloqueado (R2 por ativar na conta, erro 10042 em 2026-12-14).
1. No painel da Cloudflare, ativar o R2 na conta (aceitar termos e plano; o escalão gratuito cobre 10 GB).
2. Criar os buckets: `npx wrangler r2 bucket create rd-erp-preview-docs` e `npx wrangler r2 bucket create rd-erp-docs`.
3. Aplicar as migrations 0010 e 0011 na base respetiva e publicar o Worker (o binding `DOCS` já está em `wrangler.jsonc` e `wrangler.preview.jsonc`).
Sem o bucket, o carregamento responde 503 e o resto da aplicação funciona.

## Leads: corte do CRM em Supabase
Estado: Proposto (código pronto e testado em 14/12/2026; nenhum passo externo feito).
O ERP passa a receber os leads em `POST /api/publico/lead` (sem sessão, só criação, consentimento obrigatório, honeypot `website`, 5 envios por hora por IP e 100 no total, pedidos até 8 KB, origens `razaodinamica.pt` e `www.razaodinamica.pt`; a variável `ORIGENS_SITE`, separada por vírgulas, substitui esta lista). Cada passo abaixo é uma ação externa: fazer ou autorizar um a um.
1. Aplicar `migrations/0012_leads.sql` na base (`npx wrangler d1 migrations apply rd-erp --remote`) e publicar o Worker.
2. Testar o endpoint com um contacto fictício a partir do site em pré-visualização (deve devolver 201 `{ "ok": true }`) e apagar esse lead de teste.
3. Exportar do Supabase (Table editor, CSV ou JSON) as tabelas `leads` e `notas`. Guardar em `.local/` (fora do git).
4. Gerar o SQL: `node scripts/importar-leads.mjs --leads=.local/leads.csv --notas=.local/notas.csv --saida=.local/leads.sql`. Rever os registos ignorados que o script lista.
5. Importar: `npx wrangler d1 execute rd-erp --remote --file .local/leads.sql`. Repetir é seguro (`INSERT OR IGNORE` pelo id do Supabase). Apagar os ficheiros de `.local/` depois.
6. Mudar o formulário do site (`../js/main.js`, `CRM_LEADS_ENDPOINT`) para `https://app.razaodinamica.pt/api/publico/lead`, sem os cabeçalhos `apikey`, `Authorization` e `Prefer`. Obrigatório antes de mudar: em 14/12/2026 o `index.html` não tem caixa de consentimento (`name="consentimento"`, valor `Aceito`) nem campo honeypot escondido (`name="website"`), por isso hoje o site envia `consentimento: null` e o ERP recusaria todos os contactos (422). Acrescentar os dois campos, enviar `website` no corpo e publicar o site.
7. Exportar e importar outra vez (passos 3 a 5) para apanhar os leads que entraram no Supabase entre a primeira exportação e a mudança do site.
8. Só depois: retirar a permissão de INSERT do papel `anon` na tabela `leads` do Supabase e desligar o CRM (`crm/`). Manter um export final arquivado.
Pendências: mensagens de WhatsApp (`whatsapp_mensagens`), registo de leads apagados (`eventos_leads`) e notificações de novo lead por email não foram migrados.

## Homologação sintética (B09)
Estado: em preparação. D1 própria declarada em `wrangler.homolog.jsonc`; confirmar existência remota. Não usar dados nem segredos da preview ou produção.

### Painel Supabase
1. Na organização escolhida, confirmar o plano e a previsão de custo antes de criar recursos. Se houver custo adicional, parar e pedir autorização.
2. Usar projeto dedicado `RD-ERP`, região da União Europeia, com palavra-passe de base de dados nova. Não usar o projeto de outro sistema. Guardar a palavra-passe no gestor de senhas; não enviar no chat.
3. Em **Storage**, criar bucket `rd-erp-homolog-docs` como **Private**, nunca público. Definir limite por ficheiro de 15 MB, se disponível; garantir que o limite global é pelo menos 15 MB. Não criar políticas de acesso para `anon` ou `authenticated`.
4. Copiar apenas o **Project URL** ou **Project ID** para informar o operador de integração. Em **Project Settings > API Keys**, ter disponível a chave secreta de backend do projeto dedicado. Não publicar nem enviar a chave no chat; instalá-la como segredo no Worker de homologação.
5. Não alterar o limite de gastos nem subscrever plano pago. Acesso à Storage API é apenas pelo Worker: o segredo de servidor contorna RLS, pelo que a autorização por cliente no Worker e o isolamento do projeto são obrigatórios. As descargas passam pelo Worker autenticado, sem URLs públicas ou assinadas.

### Configuração técnica
- Aplicar migrations e sementes só na D1 `rd-erp-homolog` depois de confirmar o identificador e que não contém dados reais. Nunca importar a base da preview.
- Definir segredos novos `PEPPER`, `CHAVE_COFRE` (64 hex) e `SUPABASE_STORAGE_KEY` no Worker de homologação; definir `SUPABASE_URL` para o projeto dedicado. Nunca reutilizar segredos de outros ambientes.
- Validar upload, descarga, limpeza, permissões e acesso cruzado antes da publicação. O cabeçalho `X-Robots-Tag` é aplicado quando `HOMOLOGACAO=1`.
- A publicação e o carregamento dos documentos de ensaio dependem do bucket e da semente sintética completa.
