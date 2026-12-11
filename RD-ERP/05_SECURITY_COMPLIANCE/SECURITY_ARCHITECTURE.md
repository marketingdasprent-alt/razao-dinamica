Estado: Proposto

# RD-01 Arquitetura de segurança do Razão Dinâmica ERP

Agente: A08 Security & Privacy Engineer. Data: 2026-12-09.
Base: `THREAT_MODEL.md` (riscos `R-xx`). Fontes externas no fim (IDs `F-xx`, consulta 2026-12-09). As fontes devem ser copiadas para `01_DISCOVERY/SOURCES.md` pelo coordenador (esta tarefa não permite editar outros ficheiros).

## 1. Alvo de verificação

[Proposta] Nível OWASP ASVS 2 para toda a aplicação; nível 3 para o cofre M04, a gestão de papéis (M18), a auditoria (M20) e as funções servidor com privilégios.

[Facto verificado] O ASVS 5.0.0 foi publicado a 30 de maio de 2025 e mantém três níveis cumulativos [F-01]. Os controlos abaixo estão mapeados por secção do ASVS 4.0.3, por ser a numeração mais difundida em ferramentas e checklists. [Proposta] Na fase de implementação, gerar a checklist definitiva a partir do CSV oficial do 5.0.x e manter uma tabela de correspondência; a correspondência 4.0.3 para 5.0 não foi feita requisito a requisito nesta fase (Por validar).

[Facto verificado] OWASP Top 10:2025: A01 Broken Access Control, A02 Security Misconfiguration, A03 Software Supply Chain Failures, A04 Cryptographic Failures, A05 Injection, A06 Insecure Design, A07 Authentication Failures, A08 Software or Data Integrity Failures, A09 Security Logging & Alerting Failures, A10 Mishandling of Exceptional Conditions [F-02]. A coluna "Top 10" das tabelas usa estas categorias.

## 2. Princípios

1. Negação por defeito: sem política RLS explícita, nenhum acesso.
2. A base de dados é a fronteira de autorização (RLS e funções), a interface só reflete.
3. Segredos de clientes fora da base de dados do ERP sempre que possível (ver `CREDENTIAL_VAULT_DESIGN.md`).
4. Mínimo privilégio e carteira de clientes para a equipa; isolamento total por cliente no portal.
5. Tudo o que é sensível fica registado, e nenhum registo contém segredos.
6. Dados reais só em produção; desenvolvimento e testes com dados sintéticos marcados (regra 5 do briefing).

## 3. Autenticação (ASVS V2; Top 10 A07)

| ID | Controlo | ASVS 4.0.3 | Nível | Riscos |
|---|---|---|---|---|
| C-AUTH-01 | Registo público desativado; contas criadas apenas por administrador (equipa) ou por admin do cliente (portal) via função servidor | V2.1, V4.1 | L2 | R-13, R-16 |
| C-AUTH-02 | Senhas com mínimo de 12 caracteres, sem regras de composição forçada, máximo de 64 ou mais (limitado a 72 bytes pelo bcrypt do Supabase, como já validado em `crm/api/utilizadores.js:123`) | V2.1.1 a V2.1.9 | L2 | R-03 |
| C-AUTH-03 | Verificação contra senhas comprometidas (Supabase "leaked password protection" se disponível no plano; Por validar) | V2.1.7 | L2 | R-03 |
| C-AUTH-04 | MFA obrigatório para todos os papéis da equipa, imposto no servidor por política RLS restritiva que exige `aal2` | V2.2.1, V2.8, V2.9, V4.3.1 | L2/L3 | R-03 |
| C-AUTH-05 | Fatores: TOTP como base; passkey/WebAuthn quando o suporte do Supabase sair de experimental ou via fornecedor de identidade (ver 3.1); SMS não aceite para a equipa | V2.8, V2.9 | L2/L3 | R-03 |
| C-AUTH-06 | Pelo menos dois fatores registados por colaborador (ex.: app TOTP no telemóvel e chave de segurança ou segundo dispositivo); recuperação de MFA só por administrador com verificação presencial ou por videochamada e registo | V2.5 | L2 | R-03, R-08 |
| C-AUTH-07 | Portal: MFA obrigatório para "Cliente portal (admin)"; recomendado e configurável para "Cliente portal (utilizador)" | V2.2 | L2 | R-02, R-16 |
| C-AUTH-08 | Definição inicial de senha por link de uso único, curta duração (ex.: 24 h) e invalidado após uso; abandonar o envio de senha temporária em claro por email | V2.3.1, V2.5.1 | L2 | R-18 |
| C-AUTH-09 | Limitação de tentativas e atraso progressivo no login e nos endpoints de MFA (configuração do Supabase Auth mais limitação nas funções servidor) | V2.2.1 | L2 | R-03, R-22 |
| C-AUTH-10 | Notificação ao utilizador de eventos de segurança (novo fator, troca de senha, login de novo dispositivo) | V2.2.3 | L2 | R-03 |

### 3.1 MFA: escolha técnica

- [Facto verificado] O Supabase codifica o nível de garantia no claim `aal` do JWT; `aal2` significa que houve verificação de um segundo fator; a documentação recomenda uma política RLS restritiva com `(select auth.jwt()->>'aal') = 'aal2'` [F-03].
- [Facto verificado, fonte secundária] Nos SDK do Supabase, TOTP e telefone são fatores estáveis; WebAuthn como segundo fator surge como experimental [F-03b]. Por validar na documentação no momento da implementação.
- [Facto verificado] O NIST SP 800-63B-4 (final, julho de 2025) trata autenticadores resistentes a phishing e passkeys sincronizáveis [F-04]. [Hipótese, fonte secundária] Passkeys sincronizáveis são aceites em AAL2 e as ligadas ao dispositivo em AAL3 [F-04b].
- [Proposta] Fase 1: TOTP obrigatório para a equipa com imposição `aal2` em RLS (restritiva) e nas funções servidor. Fase 2: adicionar passkeys/WebAuthn (resistentes a phishing) logo que suportadas de forma estável; para o cofre, exigir passkey se o gestor externo o suportar.
- [Proposta] Padrão SQL para cada tabela da equipa (exemplo ilustrativo, não definitivo):

```sql
create policy exigir_mfa on public.clientes as restrictive
  for all to authenticated
  using ((select auth.jwt()->>'aal') = 'aal2');
```

  [Proposta] Teste CI que falha se uma tabela da equipa não tiver a política restritiva de MFA (o mesmo mecanismo de C-AUTHZ-02).

## 4. Sessões (ASVS V3; Top 10 A07)

| ID | Controlo | ASVS 4.0.3 | Nível | Riscos |
|---|---|---|---|---|
| C-SES-01 | Access token JWT de curta duração (proposta: 15 a 30 min) com refresh token rotativo e deteção de reutilização (configuração do Supabase Auth; Por validar valores e plano) | V3.3, V3.5 | L2 | R-12 |
| C-SES-02 | Inatividade: 30 min no backoffice, 60 min no portal; limite absoluto de sessão: 12 h na equipa (funcionalidades de "time-box" e "inactivity timeout" do Supabase Auth; Por validar disponibilidade por plano) | V3.3.2 | L2 | R-12 |
| C-SES-03 | Reautenticação recente (MFA nos últimos 5 min) para: revelar segredo, exportar em massa, alterar papéis, apagar, alterar IBAN ou dados de faturação, reabrir fecho mensal | V3.7.1 | L2/L3 | R-05, R-11, R-13 |
| C-SES-04 | Desativação de conta revoga sessões (sign-out global via API admin) e a RLS verifica `ativo()` a cada pedido (padrão já existente em `crm_private.ativo()`) | V3.3.1, V3.3.4 | L2 | R-08 |
| C-SES-05 | Armazenamento de tokens: avaliar cookies `HttpOnly; Secure; SameSite=Lax` via SSR/BFF contra `localStorage` do SDK; se ficar em `localStorage`, CSP estrita é obrigatória (C-HDR-01) | V3.4, V3.5 | L2 | R-12 |
| C-SES-06 | Lista de sessões ativas visível ao utilizador e ao administrador, com terminação remota | V3.3.4 | L2 | R-12 |

## 5. Autorização e RLS (ASVS V4; Top 10 A01)

| ID | Controlo | ASVS 4.0.3 | Nível | Riscos |
|---|---|---|---|---|
| C-AUTHZ-01 | RBAC (papéis em `ACCESS_CONTROL_MATRIX.md`) com permissões por módulo e operação guardadas em tabela protegida; papel nunca lido de `user_metadata` | V4.1.1, V4.1.2 | L2 | R-13 |
| C-AUTHZ-02 | RLS ativa em todas as tabelas `public`; teste CI que consulta `pg_class.relrowsecurity` e falha se alguma tabela exposta não tiver RLS e pelo menos uma política | V4.1.3 | L2 | R-01b |
| C-AUTHZ-03 | Regra de carteira: técnicos e contabilistas só veem clientes onde estão atribuídos (`cliente_equipa`), com exceções explícitas por papel | V4.2.1 | L2 | R-05 |
| C-AUTHZ-04 | Portal: todas as tabelas visíveis ao cliente têm `cliente_id` e política restritiva `cliente_id in (select cliente_id from portal_membros where user_id = auth.uid() and ativo)`; testes negativos com dois clientes sintéticos | V4.2.1 | L2 | R-02 |
| C-AUTHZ-05 | Funções `security definer` só em schema privado, `set search_path = ''`, `revoke all from public`, verificação explícita de papel no início (padrão já usado no CRM) | V4.1.3, V1.4 | L2 | R-13 |
| C-AUTHZ-06 | Segregação de funções: quem prepara não aprova a mesma obrigação ou fecho (M05, M09); quem cria utilizador não aprova o próprio acesso a segredos; administrador técnico não tem acesso ao cofre por defeito | V4.1.5, V11.1 | L2/L3 | R-05, R-14 |
| C-AUTHZ-07 | Acessos temporários com data de fim obrigatória, motivo e aprovador; expiração aplicada na RLS (`now() < expira_em`) e não só por tarefa agendada | V4.1 | L2 | R-05, R-08 |
| C-AUTHZ-08 | Transições de estado (M05, M09) só por funções RPC com validação de transição permitida, bloqueio otimista por versão (padrão já existente) e evidência obrigatória para "Submetida" | V11.1 | L2 | R-14 |
| C-AUTHZ-09 | Revisão trimestral de acessos (quem tem que papel, carteiras, acessos temporários) com registo | V4.1 | L2 | R-05, R-08 |

## 6. Criptografia e proteção de dados (ASVS V6, V8, V9; Top 10 A04)

| ID | Controlo | ASVS 4.0.3 | Nível | Riscos |
|---|---|---|---|---|
| C-CRY-01 | TLS em todas as ligações (navegador, funções, base de dados), HSTS com `includeSubDomains` após validar subdomínios | V9.1 | L2 | R-12 |
| C-CRY-02 | Encriptação em repouso do fornecedor (base de dados, Storage, backups) como base, sem a considerar suficiente para segredos | V6.1 | L2 | R-06 |
| C-CRY-03 | Segredos de clientes: preferencialmente em gestor externo; se guardados no ERP, encriptação envelope com chave mestra fora da base de dados (ver `CREDENTIAL_VAULT_DESIGN.md`) | V6.2, V6.4 | L3 | R-06 |
| C-CRY-04 | Sem criptografia própria: usar bibliotecas e serviços auditados (libsodium, WebCrypto, KMS do fornecedor) | V6.2.1 | L2 | R-06 |
| C-CRY-05 | Dados pessoais sensíveis no ERP (NISS, IBAN, dados de trabalhadores) minimizados; mascarados por defeito na interface, revelação registada | V8.3 | L2 | R-05, R-07 |
| C-CRY-06 | Sem dados de clientes em cache do navegador para respostas autenticadas (`Cache-Control: no-store`) | V8.2.1 | L2 | R-12 |

## 7. Segredos de infraestrutura (ASVS V6.4, V14.1)

- [Facto verificado] O CRM mantém a service role apenas no servidor e exige que nunca esteja em variáveis `VITE_*` (`crm/ENTREGA-PERMISSOES.md`, passo 5). Manter.
- [Proposta] Inventário de segredos (service role, chave JWT, chaves de API de email e integrações, tokens do gestor de segredos) com dono, local e data de rotação. Rotação anual e imediata após saída de quem lhes teve acesso.
- [Proposta] Scanning de segredos no repositório (ex.: GitHub secret scanning, gitleaks em pre-commit e CI).
- [Proposta] Funções servidor com a menor chave possível; usar o JWT do chamador para operações que a RLS consegue autorizar (padrão já usado em `crm/api/utilizadores.js:98-99`).

## 8. Registos e auditoria (ASVS V7; Top 10 A09)

| ID | Controlo | ASVS 4.0.3 | Nível | Riscos |
|---|---|---|---|---|
| C-LOG-01 | Auditoria de negócio (M20) em tabela append-only escrita na mesma transação por trigger ou RPC (padrão `eventos_leads`), sem `update`/`delete` para qualquer papel aplicacional | V7.1, V7.3 | L2/L3 | R-15 |
| C-LOG-02 | Eventos obrigatórios: login, falhas, MFA (registo, remoção), alterações de papel e carteira, acessos temporários, revelação de segredo (quem, quando, cliente, tipo de acesso, justificação, nunca o valor), exportações, alterações de estado de obrigações, apagamentos, downloads de documentos do portal | V7.1.3, V7.1.4 | L2 | R-15, R-05 |
| C-LOG-03 | Lista branca de campos registáveis; proibido registar senhas, tokens, chaves, conteúdo de documentos, corpo de pedidos; redação automática por padrão (`password`, `token`, `secret`, `authorization`, `iban`) | V7.1.1, V7.1.2 | L2 | R-07 |
| C-LOG-04 | Mensagens de erro ao utilizador genéricas; detalhe técnico só no registo do servidor, sem dados pessoais | V7.4.1 | L2 | R-07 |
| C-LOG-05 | Cópia periódica da auditoria para armazenamento separado (ex.: bucket com retenção imutável) para resistir a administrador comprometido | V7.3.3 | L3 | R-15, R-10 |
| C-LOG-06 | Alertas: revelações acima do normal por utilizador, exportações grandes, logins de novo país, falhas de MFA repetidas | V7.2 | L2 | R-03, R-05, R-11 |
| C-LOG-07 | Retenção: auditoria de segurança 2 anos [Proposta]; auditoria de revelação de segredos enquanto existir relação com o cliente mais 2 anos [Proposta]; Por validar com jurista (ver `GDPR_ASSESSMENT.md`) | V7.1 | L2 | R-15 |

## 9. Documentos e Storage (ASVS V12)

- Buckets privados; nenhum bucket público para documentos de clientes. Caminho `cliente_id/ano/tipo/uuid` e políticas de Storage com a mesma regra de carteira e de portal (C-AUTHZ-03, C-AUTHZ-04).
- URLs assinadas de curta duração (60 a 300 s) geradas após verificação; `Content-Disposition: attachment` para tipos que o navegador executa.
- Lista branca de tipos (PDF, imagens, XML SAF-T, XLSX, CSV) por verificação de assinatura do ficheiro e não só pela extensão; limite de tamanho; nome original guardado como metadado, nunca usado como caminho.
- [Proposta] Análise antimalware dos uploads do portal antes de ficarem visíveis à equipa (serviço a escolher; Por validar custo).
- Versões imutáveis de documentos fiscais; substituição cria nova versão, apagamento lógico com retenção (ver prazos em `GDPR_ASSESSMENT.md`).

## 10. Validação, exportação e importação (ASVS V5; Top 10 A05)

- Validação no servidor (funções RPC e restrições de tabela: `check`, tipos, NIF com dígito de controlo).
- Consultas parametrizadas; sem SQL dinâmico com input do utilizador.
- Exportação Excel/CSV: neutralizar células que comecem por `=`, `+`, `-`, `@`, tabulação ou retorno (R-23). Importação: ler apenas valores, ignorar fórmulas e macros, validar cada linha, relatório de rejeições.
- Exportação é uma permissão separada (`exportar`), registada, com limite de linhas por pedido e marca com utilizador e data no ficheiro.

## 11. Cabeçalhos HTTP e CSP (ASVS V14.4; Top 10 A02)

[Facto verificado] `crm/vercel.json` só define rewrites, sem cabeçalhos de segurança.

[Proposta] Conjunto mínimo para o ERP e o portal (ajustar origens reais do Supabase e de integrações):

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://<projeto>.supabase.co wss://<projeto>.supabase.co; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'; upgrade-insecure-requests
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
Cross-Origin-Opener-Policy: same-origin
Cache-Control: no-store   (respostas autenticadas e funções servidor)
```

Notas: evitar `'unsafe-inline'` em `script-src`; se a biblioteca de estilos exigir estilos inline, usar nonces ou hashes. Validar em modo `Content-Security-Policy-Report-Only` antes de impor. Fontes externas (Google Fonts) devem ser alojadas localmente para evitar abrir a CSP e transferências desnecessárias.

## 12. Vulnerabilidades e dependências (ASVS V10, V14.2; Top 10 A03, A08)

- `npm ci` com lockfile em CI; `npm audit` com falha em vulnerabilidades altas e críticas em produção; Dependabot ou Renovate com revisão humana.
- Regra do responsável: dependência nova só com justificação. [Proposta] Para dependências novas: verificar manutenção, número de mantenedores, scripts de instalação e licença.
- SAST leve (ESLint com regras de segurança, CodeQL se o repositório estiver no GitHub) e revisão de segurança obrigatória em migrations com RLS e em funções servidor.
- Teste de intrusão externo antes de colocar o portal do cliente e o cofre em produção [Proposta; custo por aprovar].
- Inventário de componentes (SBOM) gerado no build [Proposta].

## 13. Backups e continuidade (Top 10 A10)

- [Proposta] RPO 24 h no máximo (idealmente PITR com RPO de minutos), RTO 8 h. Por validar com o gabinete face a datas limite fiscais.
- Backups do fornecedor mais cópia lógica diária cifrada para outro fornecedor ou região UE, com chave separada.
- Teste de reposição trimestral em ambiente isolado, com registo.
- Contingência para datas limite: procedimento documentado para operar se o ERP ou o cofre estiverem indisponíveis (ex.: acesso de emergência controlado, ver `CREDENTIAL_VAULT_DESIGN.md`).

## 14. Resposta a incidentes

1. Deteção e triagem (alertas C-LOG-06, relatos da equipa ou clientes).
2. Contenção: revogar sessões, desativar contas, rodar chaves e segredos afetados, bloquear exportações.
3. Avaliação RGPD: [Facto verificado] o RGPD prevê notificação à autoridade de controlo até 72 horas após conhecimento de violação de dados pessoais (art. 33.º, n.º 1) e, para o subcontratante, notificação ao responsável "sem demora injustificada" (art. 33.º, n.º 2) [F-05]. Como o gabinete é, em regra, subcontratante dos clientes para os dados que trata por conta deles (ver `GDPR_ASSESSMENT.md`, Por validar), o plano deve prever a notificação aos clientes afetados e, para os dados próprios do gabinete, a notificação à CNPD.
4. Sigilo profissional: avaliar comunicação à OCC se aplicável (Por validar com jurista).
5. Credenciais de portais expostas: pedir aos clientes a alteração imediata de senhas, rever as autorizações e representações ativas na AT e SS Direta, e verificar operações recentes.
6. Registo do incidente (art. 33.º, n.º 5, do RGPD [F-05]) e lições aprendidas.

[Proposta] Manter um "cartão de incidente" de uma página com contactos (responsável, técnico, jurista, fornecedores) e os passos acima.

## 15. NIS2

- [Facto verificado] Portugal transpôs a Diretiva (UE) 2022/2555 pelo Decreto-Lei n.º 125/2025, publicado a 4 de dezembro de 2025, com efeitos 120 dias depois e aplicação faseada após regulamentação do CNCS [F-06]. [Facto verificado, fonte secundária] O CNCS publicou o Regulamento n.º 756/2026, de 22 de junho [F-06b].
- [Facto verificado] As fontes consultadas listam setores como energia, transportes, banca, saúde, água, infraestruturas digitais, gestão de serviços TIC, espaço, serviços postais, resíduos, química, fabrico, alimentação, serviços digitais e investigação [F-06]. Serviços de contabilidade não aparecem nessa lista.
- [Hipótese] O gabinete não é entidade essencial nem importante por setor e, provavelmente, por dimensão. Conclusão: NIS2 provavelmente não aplicável diretamente. Por validar com jurista (o texto do decreto-lei não foi lido integralmente nesta fase).
- [Hipótese] Clientes abrangidos pela NIS2 podem exigir ao gabinete, como fornecedor, requisitos contratuais de segurança da cadeia de fornecimento. Os controlos deste documento cobrem a maior parte dessas exigências típicas.

## 16. Lacunas do CRM atual a corrigir antes de reutilizar a base

| Lacuna | Evidência | Risco | Ação [Proposta] |
|---|---|---|---|
| Sem MFA | Pesquisa por `mfa`, `aal2`, `totp` em `crm/` sem resultados | R-03 | C-AUTH-04 |
| Senha temporária enviada em claro por email | `crm/api/utilizadores.js:26,36` | R-18 | C-AUTH-08 |
| Sem cabeçalhos de segurança | `crm/vercel.json` | R-12 | Secção 11 |
| Sem limitação de pedidos no endpoint administrativo | `crm/api/utilizadores.js` (não encontrada) | R-22 | C-AUTH-09 |
| Reposição de senha pelo admin sem verificação de identidade (mitigado por troca obrigatória) | `crm/api/utilizadores.js:115-117` | R-03 | Exigir MFA do admin e reautenticação recente; notificar o titular |

Pontos fortes a manter: RLS em todas as tabelas, funções privadas com `search_path` vazio, verificação de origem e de JWT, auditoria transacional, testes PGlite de escalada de privilégios.

## 17. Decisões pendentes para o Luiz

1. Aprovar ASVS L2 como alvo geral e L3 para cofre, papéis, auditoria e funções privilegiadas.
2. Aprovar MFA obrigatório para toda a equipa desde o primeiro dia (TOTP na fase 1, passkeys na fase 2).
3. Confirmar plano Supabase (algumas funcionalidades de sessão e proteção de senhas podem depender do plano; Por validar) e região UE.
4. Aprovar orçamento para teste de intrusão externo antes da abertura do portal e do cofre.
5. Definir RPO e RTO aceitáveis para o gabinete.
6. Escolher fornecedor de email transacional (Brevo atual ou outro) e aceitar a mudança do fluxo de senha temporária para link de uso único.

## Fontes (consulta 2026-12-09)

- F-01: OWASP ASVS, repositório oficial: https://github.com/OWASP/ASVS
- F-02: OWASP Top 10:2025: https://top10.owasp.org/2025/0x00_2025-Introduction
- F-03: Supabase, Multi-Factor Authentication: https://supabase.com/docs/guides/auth/auth-mfa ; artigo "MFA via RLS": https://supabase.com/blog/mfa-auth-via-rls
- F-03b: Supabase, referência Swift MFA (WebAuthn experimental): https://supabase.com/docs/reference/swift/v3/auth-mfa-api
- F-04: NIST SP 800-63B-4: https://pages.nist.gov/800-63-4/sp800-63b.html ; PDF: https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-63B-4.pdf
- F-04b: FIDO Alliance (secundária): https://fidoalliance.org/nist-cites-phishing-resistance-of-synced-passkeys-in-digital-identity-guidelines-update/ ; Yubico (secundária): https://yubico.com/blog/new-nist-guidance-on-passkeys-key-takeaways-for-enterprises
- F-05: Regulamento (UE) 2016/679 (RGPD): https://eur-lex.europa.eu/eli/reg/2016/679/oj
- F-06: Morais Leitão, alerta sobre o DL 125/2025: https://www.mlgts.pt/en/knowledge/legal-alerts/Legal-Alert-New-legal-framework-for-cybersecurity-Transposition-of-NIS2-Directive/26435/
- F-06b: ECO, regulamento do CNCS (secundária): https://eco.sapo.pt/2026/06/22/cncs-publica-regulamento-que-concretiza-regime-juridico-da-ciberseguranca/
- Repositório interno: `crm/api/utilizadores.js`, `crm/vercel.json`, `crm/supabase-migration-permissoes.sql`, `crm/ENTREGA-PERMISSOES.md`.
