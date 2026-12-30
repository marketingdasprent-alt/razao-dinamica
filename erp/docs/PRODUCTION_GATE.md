Estado: Proposto
# RD-MVP-01: gate de produção (segurança)

Resumo: critérios que têm de estar cumpridos antes de dados reais em produção, com estado e evidência; matriz única de perfis; procedimentos B07 (chave do cofre) e B08 (backup e restauro). Escrito pelo Agente C1 em 2026-12-14. Nada aqui foi executado na Cloudflare.

## Critérios
Estados: Implementado (código e testes no repositório), Em correção (trabalho em curso ou parcial), Bloqueado (depende de decisão ou ação externa).

| Critério | Estado | Evidência ou o que falta |
|---|---|---|
| Autenticação | Implementado | PBKDF2 com pepper, bloqueio após 5 falhas por conta, limite de 20 falhas por IP em 15 min (429), sessão de 8 h com fim por 30 min de inatividade. `worker/auth.mjs`, `tests/auth.test.mjs`, `tests/seguranca.test.mjs` (B06). PBKDF2 com 100 000 iterações (limite do Workers) fica como S9, P3. |
| Proteção externa (Access) | Bloqueado | Decisão do PO em 2026-12-14: Cloudflare Access adiado; a pré-visualização saiu do ar. S0 continua aberto. O Worker já valida `Cf-Access-Jwt-Assertion` (RS256, `aud`, `iss`, `exp`, `nbf`) quando `ACCESS_AUD` e `ACCESS_EQUIPA` existem (`worker/access.mjs`, teste B02). |
| Permissões | Implementado | Fonte única `worker/perfis.mjs`, usada em auth, cofre, acessos, auditoria e utilizadores; menu em `backoffice/perfis.js` (`papelDe`). Testes por perfil em `tests/seguranca.test.mjs` (B05). Matriz abaixo. |
| Isolamento (portal do cliente) | Em correção | Agente C2 (`/api/portal/*`, migration 0016). As rotas do portal ficam fora da exigência do Access da equipa. |
| Revogação | Implementado | Desativar, reativar, repor palavra-passe temporária (devolvida uma vez, `deve_mudar_pw=1`) e terminar sessões, só Administrador, auditado. `worker/utilizadores.mjs`, ecrã S23, teste B04. |
| Cofre | Implementado | AES-GCM com o id do acesso como dados autenticados, teto de 300 revelações por hora (`LIMITE_REVELACOES_HORA`), alerta `cofre.anomalia` acima de 30 em 10 min (`ANOMALIA_REVELACOES_10MIN`), registo para o Administrador. `tests/cofre*.test.mjs`, teste B03. |
| Reautenticação | Implementado | `POST /api/auth/confirmar` marca a sessão por 15 min; `cofre/revelar` e `cofre/utilizadores` devolvem 403 `{reautenticar:true}` sem ela; falhas contam para o bloqueio da conta. Teste B03. |
| Integridade criptográfica | Implementado | AES-GCM (etiqueta de 128 bits) no cofre e nos backups cifrados; comparação de hashes em tempo constante; JWT do Access verificado com WebCrypto. `tests/cofre.test.mjs`, `tests/chaves-backup.test.mjs`. |
| Chaves | Bloqueado | S2 (P0): `CHAVE_COFRE` e dados na mesma conta, cópia no portátil, conta ligada `marketing.dasprent` por confirmar. Script de rotação pronto e testado com dados sintéticos (B07). Falta a decisão e a ação do Luiz. |
| Auditoria | Implementado | Tabela só de inserção; consulta só para o Administrador, sem campos sensíveis; novas ações: `reautenticacao.*`, `login.limite_ip`, `utilizador.*`, `cofre.anomalia`. `tests/administrativo.test.mjs`, `tests/seguranca.test.mjs`. |
| Backups e restauro testados | Em correção | `scripts/backup-d1.mjs --cifrar` e `--decifrar` testados só com dados sintéticos (`tests/chaves-backup.test.mjs`). Restauro na produção por fazer e registar (B08). |
| Infraestrutura | Em correção | Cabeçalhos de segurança em todas as respostas (`worker/index.mjs`); `observability` ligado em `wrangler.preview.jsonc`; logs sem segredos (`registarErro`, teste "logs"). Falta deploy de produção, domínio e alertas. |
| Migrations | Em correção | Produção só até 0006 (`docs/PRODUCAO.md`); 0008 a 0016 por aplicar. 0015 (C1): `sessoes.reautenticada_ate`, `sessoes.ultimo_uso`, tabela `login_falhas_ip`. |
| RGPD | Bloqueado | Minutas aprovadas pelo PO em 2026-12-15; faltam os campos do gabinete em `docs/legal/` e a revisão do jurista. |
| Regras fiscais | Bloqueado | D07: regras só entram depois de validadas por um CC. |
| Testes | Implementado | `npm run check` (typecheck, `node --test`, build). Resultado no relatório da sprint. |
| Homologação | Bloqueado | Não existe ambiente de homologação separado (ver B08). |
| Revisão independente | Bloqueado | Relatório do Eduardo ainda não disponível (secção no fim). |

## Matriz de cargos (worker/permissoes.mjs, desde 2026-12-15)
O acesso é decidido pelo cargo, lido a cada pedido. Matriz completa dos cargos iniciais em `docs/RD-CARGOS-01/RELATORIO.md`. Resumo:

| Capacidade | Administrador (SG, AD) | Administrativo (AF) | Contabilista antigo (CC) | Técnico antigo (TC) | Auditor antigo (AU) |
|---|---|---|---|---|---|
| Gerir contas e cargos | Sim, exclusivo | Não | Não | Não | Não |
| Ver equipa e cargos | Sim | Sim (API) | Não | Não | Não |
| Registo de ações | Sim | Não (atribuível) | Não | Não | Sim (0018) |
| Registo do cofre | Sim | Não (atribuível) | Não | Não | Não |
| Revelar credenciais (com reautenticação) | Sim | Sim | Não | Não | Não |
| Obrigações: editar, concluir, validar regras | Sim | Sim | Editar e concluir | Só editar | Não |
| Clientes visíveis | Todos | Todos | Só a carteira | Só a carteira | Todos |

A tabela seguinte é a matriz anterior por perfil, que os cargos antigos reproduzem.

## Matriz anterior por perfil (worker/perfis.mjs)
SG e AD são ambos Administrador; AF é o Administrativo (DECISIONS 2026-12-14). Em produção só se usam SG e AF.

| Capacidade | SG | AD | AF | CC | TC | AU |
|---|---|---|---|---|---|---|
| Ler carteira | Todos | Todos | Todos | Só a sua | Só a sua | Todos |
| Escrever na carteira | Sim | Sim | Sim | Só a sua | Não | Não |
| Ver equipa (`GET /api/utilizadores`) | Sim | Sim | Sim | Não | Não | Não |
| Gerir contas (criar, desativar, repor, terminar sessões) | Sim | Sim | Não | Não | Não | Não |
| Registo de ações (Auditoria) | Sim | Sim | Não | Não | Não | Não |
| Registo do cofre | Sim | Sim | Não | Não | Não | Não |
| Revelar e listar utilizadores do cofre (com reautenticação) | Sim | Sim | Sim | Não | Não | Não |
| Guardar credenciais e gerir acessos | Sim | Sim | Sim | Não | Não | Não |
| Menu | Administrador | Administrador | Administrativo | Administrativo sem cofre nem gestão | Igual a CC | Igual a CC |

Alterações de consistência nesta sprint: AD passou a revelar, guardar e ver o registo do cofre (antes recusado, contra o rótulo "Administrador"); o registo do cofre passou de "só SG" para Administrador (SG e AD). Permissões de obrigações, tarefas, horas e documentos ficam como estão, nos módulos de cada agente.

## B07: chave do cofre (CHAVE_COFRE)
Guarda:
1. Guardar a chave no gestor de senhas do gabinete e numa cópia offline (por exemplo papel no cofre físico). Apagar as cópias do portátil (`.local/preview.chave`, `.local/segredos-producao.txt`) depois de confirmada a guarda.
2. A conta Cloudflare tem de ser a do gabinete, com 2 fatores no login da conta. Perder `CHAVE_COFRE` torna o cofre ilegível, sem recuperação.

Rotação (só com janela combinada; testado apenas com dados sintéticos em `tests/chaves-backup.test.mjs`):
1. Backup cifrado (B08) e anotar a hora para Time Travel.
2. Gerar a chave nova: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` e guardá-la logo no gestor de senhas.
3. Exportar os segredos: `npx wrangler d1 execute rd-erp --remote --json --command "SELECT acesso, iv, cifra FROM segredos" > .local/segredos-export.json`.
4. Gerar o SQL (chaves só por variáveis de ambiente): `CHAVE_ANTIGA=<antiga> CHAVE_NOVA=<nova> node scripts/rodar-chave-cofre.mjs --entrada .local/segredos-export.json --saida .local/rotacao-cofre.sql`. Se um único segredo não decifrar, não gera nada.
5. Em sequência curta: `npx wrangler secret put CHAVE_COFRE` (valor novo) e `npx wrangler d1 execute rd-erp --remote --file .local/rotacao-cofre.sql`. Entre os dois passos as revelações falham com 500; não há perda de dados.
6. Verificar: revelar uma credencial conhecida na aplicação; `SELECT COUNT(*) FROM segredos WHERE atualizado_em >= <hora da rotação>` igual ao total do script. Um `UPDATE` só se aplica se a linha não mudou desde o export; se o total não bater, repor a chave antiga (`wrangler secret put CHAVE_COFRE`), restaurar pelo Time Travel para a hora do passo 1 e recomeçar.
7. Apagar `segredos-export.json` e `rotacao-cofre.sql`; guardar a chave antiga 30 dias (restauro de backups antigos) e depois destruí-la.

## B08: backup cifrado e restauro
1. Chave de backup própria (`RD_CHAVE_BACKUP`, 64 hex), diferente da `CHAVE_COFRE`, guardada no gestor de senhas.
2. Backup: `RD_CHAVE_BACKUP=<chave> node scripts/backup-d1.mjs --cifrar` (base `rd-erp`; `--base <nome>` para outra). Exporta, testa o restauro numa base em memória, grava `.sql.enc` (AES-256-GCM) com `.sha256` e apaga o `.sql` em claro. Copiar o `.enc` para fora do portátil.
3. Restauro de ensaio: `RD_CHAVE_BACKUP=<chave> node scripts/backup-d1.mjs --decifrar <ficheiro.sql.enc> --saida <ficheiro.sql>`; confere as linhas por tabela. Restauro real numa base nova: `npx wrangler d1 create <nome>` e `npx wrangler d1 execute <nome> --remote --file <ficheiro.sql>`; para o último mês, Time Travel (`docs/PRODUCAO.md`).
4. Registar cada restauro testado (data, ficheiro, contagens) neste documento.
5. Separação de ambientes: pré-visualização (`rd-erp-preview`, `wrangler.preview.jsonc`), homologação (a criar: Worker e D1 próprios, só dados sintéticos ou anonimizados) e produção (`rd-erp`, `wrangler.jsonc`). Cada um com `PEPPER`, `CHAVE_COFRE` e chave de backup próprios; nunca restaurar um backup de produção noutro ambiente sem decisão do Luiz.

Registo de restauros: nenhum em produção até 2026-12-14.

## Variáveis de ambiente (C1)
| Nome | Tipo | Uso |
|---|---|---|
| `ACCESS_AUD` | var | Audience Tag da aplicação Access; ativa a validação do JWT |
| `ACCESS_EQUIPA` | var | `<equipa>.cloudflareaccess.com` |
| `LIMITE_REVELACOES_HORA` | var opcional | Teto por utilizador e hora (300) |
| `ANOMALIA_REVELACOES_10MIN` | var opcional | Limiar do alerta `cofre.anomalia` (30) |
| `PEPPER`, `CHAVE_COFRE` | segredos | Já existentes; o hash do IP usa `PEPPER` |
| `RD_CHAVE_BACKUP`, `CHAVE_ANTIGA`, `CHAVE_NOVA` | só na máquina que corre os scripts | Nunca no Worker |

## Relatório do Eduardo: por cruzar
