Estado: Proposto

# Plano do MVP real (Cloudflare Workers + D1)
Atualizado em 2026-12-11. Resumo: o protótipo passa a ter base de dados real, login e permissões validadas no servidor. O front-end atual mantém-se; troca-se a camada de dados.

## Decisões do Luiz (2026-12-11)
- Base: Cloudflare Workers + D1 (sem Supabase). Autenticação e permissões construídas no Worker.
- Front-end: manter o JS e o design atuais, trocando os dados sintéticos por API.
- Fatia 1: login e perfis, clientes e carteira, obrigações e mapa mensal, tarefas, cofre e cronómetro.
- Dados reais já na primeira versão. [Risco] exige as condições de "Antes de dados reais" abaixo.

## Arquitetura
| Parte | Escolha |
|---|---|
| API e ficheiros | Um Worker (`worker/`), assets em `backoffice/` |
| Dados | D1, migrations em `migrations/`, só acessível pelo Worker |
| Sessão | Cookie HttpOnly + SameSite=Strict, token guardado em hash, 8 h |
| Palavra-passe | PBKDF2-SHA256 100 000 it. (limite do Workers) + sal por utilizador + pepper em segredo do Worker |
| Permissões | Perfil e carteira verificados no Worker em cada pedido; o front-end só esconde |
| Auditoria | Tabela `auditoria` só com INSERT: logins, alterações, revelação de acessos |

## Fases
1. **Identidade** [feito e testado localmente]: utilizadores, sessões, bloqueio após 5 falhas, troca de palavra-passe, gestão por Sócio/Administrador, auditoria, cabeçalhos de segurança, 7 testes.
2. **Clientes e carteira** [feito e testado localmente]: tabelas `clientes`, `carteira` (CC/TC por cliente), importação CSV com prévia, NIF validado (dígito de controlo), `GET /api/arranque` que devolve só o que o perfil pode ver.
3. **Obrigações** [feito e testado localmente]: definições, geração mensal por regime, `obrigacoes` + `obrigacoes_eventos` (máquina de estados no servidor, motivo obrigatório), mapa mensal e Painel a ler da API.
4. **Tarefas e horas** [feito e testado localmente]: tarefas atribuídas, cronómetro a gravar em `horas` (hoje só local), relatório de horas.
5. **Cofre** [feito e testado localmente, só referências]: metadados do acesso (plataforma, titular, validade) e pedidos de revelação com auditoria. Ver decisão 2.
6. **Produção** [preparada, não publicada; ver PRODUCAO.md]: criar D1 e Worker na conta Cloudflare, domínio, backups, monitorização.

## Antes de dados reais (obrigatório)
- Criar a base D1 e o Worker na conta Cloudflare do gabinete (ação sua ou com o seu OK).
- Domínio próprio com HTTPS e, recomendado, Cloudflare Access (2.º fator) à frente do `/`.
- Segredo `PEPPER` definido com `wrangler secret put`, nunca no repositório.
- Backups: D1 Time Travel (30 dias) + exportação periódica para R2 fora da conta principal.
- RGPD: finalidade, base legal, prazo de conservação, lista de subcontratantes (Cloudflare) e quem acede. Sem isto, só dados fictícios.
- Teste de restauro de um backup antes de migrar dados.

## Decisões pendentes para o Luiz
1. Conta e domínio Cloudflare para produção (nome de domínio e quem cria os recursos).
2. Cofre: guardar só referência ao acesso (recomendado) ou palavras-passe cifradas (AES-GCM com chave em segredo do Worker, mais risco e mais auditoria)?
3. Utilizadores iniciais: lista de nomes, e-mails e perfis reais.
4. Origem dos dados reais: que folhas autorizadas importar e em que formato.
5. Se o Cloudflare Access (2.º fator) é aceite desde o primeiro dia.

## Comandos locais
```
npm run dev:worker                        # wrangler dev em 127.0.0.1:8787
npm run db:migrar                         # aplica migrations à D1 local
RD_PEPPER=... node scripts/criar-admin.mjs email "Nome" AD > .local/admin.sql
```
