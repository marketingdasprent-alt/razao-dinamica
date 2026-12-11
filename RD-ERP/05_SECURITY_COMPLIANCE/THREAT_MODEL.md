Estado: Proposto

# RD-01 Modelo de ameaças do Razão Dinâmica ERP

Agente: A08 Security & Privacy Engineer. Data: 2026-12-09.
Âmbito: arquitetura proposta para M01 a M22 (backoffice, portal do cliente, cofre M04, storage documental, base de dados Supabase/PostgreSQL, funções servidor, integrações M21, migração dos três Excel). Método: STRIDE por componente, atores de ameaça, matriz probabilidade x impacto com IDs `R-xx` reutilizados nos restantes documentos desta pasta.

Documentos relacionados: `SECURITY_ARCHITECTURE.md` (controlos), `ACCESS_CONTROL_MATRIX.md` (papéis), `CREDENTIAL_VAULT_DESIGN.md` (M04), `GDPR_ASSESSMENT.md` (RGPD).

Nota sobre fontes: as fontes externas estão no fim do documento (IDs `F-xx`, consulta 2026-12-09). A regra 3 do briefing pede também o registo em `01_DISCOVERY/SOURCES.md`; esta tarefa proibiu editar outros ficheiros, por isso as fontes ficam aqui e devem ser copiadas para `SOURCES.md` pelo coordenador.

## 1. Contexto e ativos

[Facto verificado] O gabinete trata dados contabilísticos, fiscais, financeiros e laborais de clientes e, hoje, credenciais de portais de clientes num ficheiro `Acessos Clientes.xlsx` (nome referido no briefing; o ficheiro não está disponível e o seu conteúdo não foi visto).

[Facto verificado] Os contabilistas certificados e os seus colaboradores estão obrigados a sigilo profissional sobre factos e documentos de que tomem conhecimento, "devendo adotar as medidas adequadas para a sua salvaguarda" (Código Deontológico, art. 10.º; Estatuto, art. 72.º, n.º 1, al. d)) [F-01]. Isto torna a confidencialidade um requisito deontológico, além de RGPD.

| ID | Ativo | Classificação [Proposta] | Notas |
|---|---|---|---|
| A1 | Credenciais de portais de clientes (AT, SS Direta, bancos, faturação) | Secreto | Permite agir em nome do cliente perante o Estado e bancos |
| A2 | Documentos contabilísticos e fiscais (faturas, extratos, declarações, recibos de vencimento) | Confidencial, sigilo profissional | Inclui dados de trabalhadores dos clientes |
| A3 | Dados cadastrais e fiscais de clientes (NIF, CAE, regime IVA, enquadramento) | Confidencial | Base do motor de obrigações M06 |
| A4 | Mapa de obrigações e estados (M05) | Interno, integridade crítica | Um estado falso "Submetida" pode causar coima |
| A5 | Honorários, contratos, rentabilidade (M10, M11, M16) | Confidencial interno | |
| A6 | Contas de utilizadores, sessões, fatores MFA | Secreto | |
| A7 | Chaves de serviço (service role Supabase, chaves de API, chave mestra do cofre) | Secreto | Comprometimento equivale a acesso total |
| A8 | Registos de auditoria (M20) | Integridade crítica | Prova perante cliente, OCC ou CNPD |
| A9 | Backups e exportações Excel/PDF | Igual ao dado de origem | Frequentemente esquecidos |

## 2. Atores de ameaça

| ID | Ator | Motivação | Capacidade [Hipótese] |
|---|---|---|---|
| T1 | Atacante externo oportunista | Fraude, ransomware, revenda de credenciais | Phishing, credential stuffing, exploração de falhas conhecidas |
| T2 | Atacante dirigido a gabinetes de contabilidade | Acesso em massa a portais de muitos contribuintes (fraude IVA, alteração de IBAN, reembolsos) | Phishing dirigido, engenharia social por telefone |
| T3 | Colaborador interno curioso ou descontente | Consulta indevida, retirada de dados ao sair | Acesso legítimo à aplicação |
| T4 | Ex-colaborador | Uso de acessos não revogados ou de senhas memorizadas | Conhece processos e senhas partilhadas |
| T5 | Utilizador de um cliente no portal | Ver dados de outro cliente, escalar privilégios | Conta válida no portal |
| T6 | Fornecedor ou subcontratante comprometido | Cadeia de fornecimento (biblioteca npm, SaaS, email) | Acesso a infraestrutura ou dependências |
| T7 | Erro humano da equipa | Sem intenção: partilha de ficheiro errado, envio para email errado, apagamento | Frequente |
| T8 | Administrador técnico com privilégios excessivos | Abuso ou erro com service role | Acesso total à base de dados |

## 3. Componentes e fronteiras de confiança

1. Navegador da equipa (backoffice SPA) e navegador do cliente (portal).
2. Supabase Auth (identidade, MFA, sessões).
3. API PostgREST com RLS (dados de negócio).
4. Funções servidor (Vercel ou Cloudflare Workers; hoje `crm/api/utilizadores.js` na Vercel) com chave service role.
5. Supabase Storage (documentos).
6. Cofre M04 (opção recomendada: gestor de segredos externo, ver `CREDENTIAL_VAULT_DESIGN.md`).
7. Integrações M21 (email transacional, software de faturação certificado, eventuais APIs).
8. Pipeline de migração dos Excel (ficheiros locais, scripts de importação).
9. Backups e exportações.

Fronteiras críticas: navegador para API (todo o input é hostil), portal para dados de outros clientes (isolamento por tenant), função servidor com service role (contorna RLS), ERP para cofre (segredos nunca transitam pela base de dados do ERP na opção recomendada).

## 4. STRIDE por componente

Legenda: S falsificação de identidade, T adulteração, R repúdio, I divulgação de informação, D negação de serviço, E elevação de privilégio. Cada linha refere o risco da matriz (secção 5).

### 4.1 Backoffice (equipa)

| STRIDE | Ameaça | Risco |
|---|---|---|
| S | Phishing ou reutilização de senha dá acesso à conta de um colaborador sem MFA | R-03 |
| S | Sessão roubada (XSS, computador partilhado, token em localStorage) | R-12 |
| T | Alteração de estado de obrigação (ex.: marcar "Submetida" sem evidência) por utilizador sem permissão ou por pedido REST direto | R-14 |
| R | Colaborador nega ter alterado honorários, estados ou revelado uma senha | R-15 |
| I | Colaborador vê clientes fora da sua carteira | R-05 |
| I | Exportação Excel/PDF em massa retirada do perímetro | R-11 |
| D | Bloqueio de contas por tentativas falhadas usado como ataque à equipa | R-22 |
| E | Gestor promove-se a administrador via função mal protegida ou alteração de metadata | R-13 |

### 4.2 Portal do cliente (M14)

| STRIDE | Ameaça | Risco |
|---|---|---|
| S | Conta do cliente criada com email errado ou convite reencaminhado | R-16 |
| T | Cliente altera documentos já validados pelo gabinete | R-14 |
| R | Cliente nega ter enviado ou recebido documento | R-15 |
| I | IDOR ou RLS incorreta expõe documentos de outro cliente (quebra de isolamento entre tenants) | R-02 |
| I | URL assinada de Storage partilhada ou com validade longa | R-09 |
| D | Upload massivo ou ficheiros enormes esgotam quota | R-22 |
| E | Utilizador do cliente obtém papel de admin do cliente ou de equipa | R-13 |

### 4.3 Cofre de acessos (M04)

| STRIDE | Ameaça | Risco |
|---|---|---|
| S | Atacante com sessão roubada pede revelação de segredo | R-03, R-12 |
| T | Substituição de uma senha por outra controlada pelo atacante | R-06 |
| R | Revelação sem registo ou com registo apagável | R-15 |
| I | Revelação abusiva por colaborador legítimo; segredos em logs, backups, área de transferência ou capturas | R-05, R-07 |
| I | Fuga da chave mestra ou da base de dados com segredos cifrados e chave no mesmo sítio | R-06 |
| D | Indisponibilidade do cofre no dia limite de uma obrigação | R-21 |
| E | Ex-colaborador mantém acesso por senhas memorizadas não rodadas | R-08 |

### 4.4 Storage documental (M12, M13)

| STRIDE | Ameaça | Risco |
|---|---|---|
| S | Upload em nome de outro cliente | R-02 |
| T | Substituição silenciosa de versão de documento fiscal | R-14 |
| I | Bucket público por erro de configuração; URLs assinadas indexadas ou reenviadas | R-09 |
| I | Metadados (nome do ficheiro com NIF ou nome do trabalhador) em logs | R-07 |
| D | Ransomware ou apagamento sem versões nem backup | R-10 |
| E | Ficheiro malicioso (macro, PDF com payload, SVG com script) aberto pela equipa | R-17 |

### 4.5 Base de dados (Supabase/PostgreSQL)

| STRIDE | Ameaça | Risco |
|---|---|---|
| S | Uso da chave anon para inserir dados em tabelas sem RLS | R-01b |
| T | Funções `security definer` sem `search_path` fixo ou sem verificação de papel | R-13 |
| R | Tabelas de auditoria alteráveis por utilizadores | R-15 |
| I | Tabela nova criada sem RLS ativa; vistas que contornam RLS | R-01b |
| D | Consultas pesadas sem limites (mapa mensal com muitos clientes) | R-22 |
| E | Políticas RLS permissivas acumuladas (o OR entre políticas permissivas alarga o acesso) | R-13 |

[Facto verificado] O CRM atual já usa RLS em todas as tabelas, funções em schema privado com `security definer set search_path = ''`, `revoke all ... from public` e testes PGlite de escalada de privilégios (`crm/supabase-migration-permissoes.sql:14-32`, `crm/ENTREGA-PERMISSOES.md`). É uma boa base a reaproveitar.

### 4.6 Funções servidor

| STRIDE | Ameaça | Risco |
|---|---|---|
| S | Pedido forjado sem validação do JWT do chamador | R-04 |
| T | Parâmetros não validados levam a operações administrativas indevidas | R-13 |
| I | Fuga da chave service role por variável `VITE_*`, logs, mensagens de erro ou repositório | R-04 |
| I | Senha temporária enviada em claro por email | R-18 |
| D | Ausência de limitação de pedidos em endpoints sensíveis | R-22 |
| E | Função com service role executa ação para utilizador sem papel adequado | R-13 |

[Facto verificado] `crm/api/utilizadores.js:71-76` valida o JWT com `auth.getUser(token)` e exige perfil admin ativo; `:63-65` verifica a origem. [Facto verificado] `crm/api/utilizadores.js:26,36` envia a senha temporária no corpo do email (Brevo). [Facto verificado] `crm/vercel.json` não define cabeçalhos de segurança. [Facto verificado] Não foi encontrada qualquer referência a MFA, `aal2` ou TOTP no código do CRM (pesquisa por `mfa|aal2|totp` em `crm/`).

### 4.7 Integrações (M21)

| STRIDE | Ameaça | Risco |
|---|---|---|
| S | Webhook de terceiro sem assinatura aceite como legítimo | R-19 |
| T | Dados importados de software de faturação adulterados em trânsito | R-19 |
| I | Envio de dados de clientes a SaaS fora da UE sem base contratual | R-20 |
| I | Automação (RPA, scraping) que guarda senhas de portais públicos | R-06 |
| D | Dependência de API externa não oficial que muda sem aviso | R-21 |
| E | Token de integração com âmbito excessivo | R-19 |

### 4.8 Migração Excel

| STRIDE | Ameaça | Risco |
|---|---|---|
| I | Cópias do `Acessos Clientes.xlsx` em portáteis, email, OneDrive, pen USB, histórico de versões | R-01 |
| I | Ficheiro de importação esquecido em pasta temporária ou no repositório | R-01 |
| T | Fórmulas maliciosas em células (CSV/Formula injection) importadas e depois exportadas | R-23 |
| T | Erros de mapeamento (cliente A recebe acessos do cliente B) | R-24 |
| R | Sem registo de quem importou e validou | R-15 |

## 5. Matriz de riscos

Escala: Probabilidade (P) 1 rara a 5 quase certa; Impacto (I) 1 menor a 5 crítico (exposição de credenciais ou dados de muitos clientes, sanção, dano reputacional grave). Pontuação = P x I. Prioridade [Proposta]: P0 se pontuação >= 15, ou I = 5 com P >= 3, ou comprometimento total do sistema ou de todos os segredos (R-04, R-06, por critério de A08); P1 se 10 a 14; P2 se 5 a 9; P3 abaixo de 5. As probabilidades são [Hipótese] baseadas no estado atual conhecido; reavaliar após ver os Excel e o processo real.

| ID | Risco | P | I | Pont. | Prioridade | Controlos principais (ver `SECURITY_ARCHITECTURE.md`) |
|---|---|---|---|---|---|---|
| R-01 | Exposição do Excel atual de acessos (senhas em claro, cópias não controladas) | 4 | 5 | 20 | P0 | Plano de saída do Excel, inventário de cópias, rotação de senhas após migração, eliminação segura |
| R-01b | Tabela ou vista sem RLS exposta via API | 3 | 5 | 15 | P0 | RLS por defeito, teste CI que falha se existir tabela sem RLS, revisão de migrations |
| R-02 | Quebra de isolamento entre clientes no portal (IDOR/RLS) | 3 | 5 | 15 | P0 | `cliente_id` em todas as tabelas do portal, políticas restritivas, testes negativos automáticos por tenant |
| R-03 | Tomada de conta de colaborador sem MFA | 4 | 5 | 20 | P0 | MFA obrigatório (passkey/WebAuthn ou TOTP), política RLS restritiva `aal2`, alertas |
| R-04 | Fuga da chave service role ou de segredos de servidor | 2 | 5 | 10 | P0 (impacto total) | Só em variáveis de servidor, rotação, scanning de segredos, funções mínimas |
| R-05 | Colaborador acede a clientes ou segredos fora da sua carteira | 4 | 4 | 16 | P0 | Regra de carteira em RLS, revelação com justificação, revisão periódica de acessos |
| R-06 | Comprometimento do armazenamento de segredos (chave e dados juntos, cifra fraca) | 2 | 5 | 10 | P0 (impacto total) | Gestor externo ou encriptação envelope com KMS separado, ver M04 |
| R-07 | Segredos ou dados pessoais em logs, erros, analytics, backups | 3 | 4 | 12 | P1 | Logs estruturados com lista branca de campos, redação, testes |
| R-08 | Ex-colaborador mantém acesso (conta ativa, senhas memorizadas) | 3 | 5 | 15 | P0 | Checklist de offboarding, desativação imediata, rotação das senhas reveladas |
| R-09 | Documentos expostos por Storage público ou URL assinada longa | 3 | 4 | 12 | P1 | Buckets privados, URLs de 60 a 300 s, download via função com verificação |
| R-10 | Perda de dados (ransomware, apagamento, erro) sem backup testado | 2 | 5 | 10 | P1 | PITR, backup externo cifrado, teste de reposição trimestral |
| R-11 | Exportação em massa indevida | 3 | 4 | 12 | P1 | Permissão `exportar` separada, registo, limites, marca de água |
| R-12 | Roubo de sessão (XSS, máquina partilhada) | 3 | 4 | 12 | P1 | CSP estrita, sessão curta com inatividade, reautenticação para ações sensíveis |
| R-13 | Elevação de privilégio (funções, metadata, políticas permissivas) | 2 | 5 | 10 | P1 | Papéis só em tabela protegida, testes de escalada, revisão de `security definer` |
| R-14 | Adulteração de estados de obrigações ou documentos | 3 | 4 | 12 | P1 | Transições validadas no servidor, versões imutáveis, evidências |
| R-15 | Repúdio por falta de auditoria íntegra | 3 | 3 | 9 | P2 | Auditoria append-only na mesma transação, cópia externa |
| R-16 | Convite do portal para pessoa errada | 3 | 4 | 12 | P1 | Confirmação de email pelo admin do cliente, expiração de convite, MFA opcional forte |
| R-17 | Ficheiro malicioso carregado | 3 | 3 | 9 | P2 | Lista branca de tipos, limite de tamanho, `Content-Disposition: attachment`, análise antimalware [Proposta] |
| R-18 | Senha temporária em claro por email (fluxo atual do CRM) | 4 | 3 | 12 | P1 | Substituir por link de definição de senha de uso único e curta duração |
| R-19 | Integração ou webhook não autenticado | 2 | 4 | 8 | P2 | Assinatura HMAC, tokens de âmbito mínimo |
| R-20 | Transferência internacional sem base (SaaS fora da UE) | 3 | 3 | 9 | P2 | Regiões UE, DPA, SCC/DPF, registo de subcontratantes |
| R-21 | Indisponibilidade do cofre ou do ERP em data limite | 2 | 4 | 8 | P2 | Procedimento de contingência, exportação de emergência controlada |
| R-22 | Abuso de recursos e negação de serviço aplicacional | 2 | 3 | 6 | P2 | Limitação de pedidos, paginação, quotas de upload |
| R-23 | Formula injection em import/export Excel | 3 | 3 | 9 | P2 | Neutralizar células iniciadas por `=`, `+`, `-`, `@` na exportação, importar só valores |
| R-24 | Erro de mapeamento na migração (dados no cliente errado) | 3 | 4 | 12 | P1 | Validação por amostragem, dupla verificação, ambiente de ensaio com dados sintéticos |
| R-25 | Dependência npm comprometida (cadeia de fornecimento) | 2 | 5 | 10 | P1 | Lockfile, `npm ci`, auditoria, Dependabot/Renovate, revisão de dependências novas |

[Facto verificado] A categoria A03:2025 do OWASP Top 10 passou a chamar-se "Software Supply Chain Failures" e A01:2025 "Broken Access Control" continua em primeiro lugar [F-02], o que suporta a prioridade dada a R-02, R-05 e R-25.

### Mapa de calor (contagem de riscos)

| P \ I | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| 5 | | | | | |
| 4 | | | R-18 | R-05 | R-01, R-03 |
| 3 | | | R-15, R-17, R-20, R-23 | R-07, R-09, R-11, R-12, R-14, R-16, R-24 | R-01b, R-02, R-08 |
| 2 | | | R-22 | R-19, R-21 | R-04, R-06, R-10, R-13, R-25 |
| 1 | | | | | |

## 6. Riscos P0 (resumo)

R-01 Excel de acessos atual, R-01b tabela sem RLS, R-02 isolamento do portal, R-03 contas sem MFA, R-04 chave service role, R-05 carteira e revelação abusiva, R-06 armazenamento de segredos, R-08 offboarding.

## 7. Pressupostos e limites

- [Hipótese] Arquitetura alvo Supabase (região UE) + SPA React + funções servidor, em linha com o CRM atual e as preferências do responsável. Se a arquitetura mudar (ex.: Next.js em Cloudflare), rever 4.6.
- [Hipótese] Equipa pequena (dimensão real por confirmar). Afeta probabilidade de R-05 e a viabilidade de segregação de funções.
- Não foram vistos os Excel nem o processo real de uso das senhas. A probabilidade de R-01 é estimada pela natureza do ficheiro descrito no briefing.

## 8. Decisões pendentes para o Luiz

1. Confirmar onde existem hoje cópias do `Acessos Clientes.xlsx` (pastas, email, cloud, papel) para dimensionar R-01.
2. Confirmar número de colaboradores e se existem carteiras de clientes por pessoa (afeta R-05 e a matriz de acessos).
3. Aprovar a escala de prioridade (P0 a P3) usada nesta matriz para alinhar com o backlog.
4. Confirmar plataforma de alojamento alvo (Vercel atual ou Cloudflare Workers) para fechar o modelo das funções servidor.

## Fontes (consulta 2026-12-09)

- F-01: OCC, Estatuto e Código Deontológico (versão 2024, PDF): https://occ.pt/sites/default/files/public/2024-09/Estatuto_2024.pdf (Estatuto art. 72.º, n.º 1, al. d); Código Deontológico art. 3.º, al. f), e art. 10.º). Texto consolidado: https://diariodarepublica.pt/dr/legislacao-consolidada/lei/2015-186086322
- F-02: OWASP Top 10:2025, introdução: https://top10.owasp.org/2025/0x00_2025-Introduction
- Repositório interno (factos verificados): `crm/supabase-migration-permissoes.sql`, `crm/api/utilizadores.js`, `crm/vercel.json`, `crm/ENTREGA-PERMISSOES.md`.
