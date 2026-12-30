Estado: Proposto (aguarda "go" e as decisões D1 a D7)

# Plano de lançamento do MVP para a contabilidade (14/12/2026, meta 13:00)

Resumo: 5 agentes em paralelo, cada um dono de ficheiros próprios, mais um integrador. Entregam obrigações reais, consulta de acessos e informação legal. O que depende de decisões suas está em D1 a D7; sem elas o lançamento fica limitado (ver "Plano B").

## Objetivo e critério de pronto
A equipa entra por um endereço próprio, com 2.º fator, e usa a carteira real (40 clientes) para:
1. Ver e trabalhar as **obrigações reais** de cada cliente no mapa mensal, com prazos e estados.
2. **Consultar acessos** (plataforma, titular, credencial cifrada) com justificação e registo de auditoria.
3. Ver a **informação legal** completa (privacidade, termos, registo de tratamentos) dentro da aplicação.

Pronto quando: `npm run check` passa, o smoke de produção passa com um utilizador de cada perfil, e os 7 pontos de "Checklist de go-live" estão cumpridos.

## Estado de partida (14/12, 09:45) [Facto verificado]
- 40 clientes, 105 acessos (só plataformas) e 8 utilizadores de teste numa D1 **local** (`.local/d1-real`). Obrigações: 0 geradas.
- Código das fases 1 a 5 e o cofre cifrado (AES-GCM, `worker/cofre.mjs`, migration 0006) existem e têm testes (49).
- Nada criado na Cloudflare em produção. `wrangler` ligado a conta pessoal.
- Senhas do Excel ainda **não** importadas. Regras e prazos fiscais **por validar** pelo CC. 7 clientes sem regime de IVA.

## Decisões suas (bloqueiam o resto, responder até 10:00)
| # | Decisão | Recomendação |
|---|---|---|
| D1 | Conta Cloudflare do gabinete (login do `wrangler`) | Usar a do gabinete; sem ela não há deploy |
| D2 | Endereço (`erp.<domínio>` ou workers.dev provisório) | workers.dev hoje, domínio depois |
| D3 | Utilizadores reais: nome, email, perfil (SG, AD, CC, TC, AF, AU) | Lista curta; criamos com senha temporária |
| D4 | Guardar senhas dos clientes cifradas no cofre (reverte "só referências") | Sim, com revelação justificada e auditada, 2.º fator à frente |
| D5 | Quem é o CC que valida regras e prazos hoje, 11:00 a 11:30 | Nomear já; sem validação, obrigações ficam "por validar" no ecrã |
| D6 | Quem aprova o texto legal (jurista ou DPO) | Texto sai como minuta; não é parecer jurídico |
| D7 | Emails da equipa para a política de 2.º fator (Access) | Os mesmos de D3 |

## Agentes (cada um só mexe nos seus ficheiros)
| Agente | Entrega | Ficheiros | Pronto quando |
|---|---|---|---|
| **A1 Obrigações reais** | Tabela de regras e prazos 2026/27 por enquadramento (IVA mensal/trimestral, DMR, SAF-T, IES, Mod. 22, IRC, selo, etc.), marcados [por validar] até o CC aprovar; geração para os 40 clientes; ajuste de feriados; os 7 sem regime resolvidos com o CC | `worker/obrigacoes.mjs`, `tests/obrigacoes*.test.mjs`, `docs/OBRIGACOES-REGRAS.md` | Mapa de dezembro e janeiro com obrigações reais e prazos para todos os clientes ativos, testes verdes |
| **A2 Cofre e acessos** | Importar as senhas do Excel já cifradas (`CHAVE_COFRE`), técnico de cada cliente como titular, ecrã de consulta e pesquisa por cliente ou plataforma, revelar com justificação, cópia sem mostrar, expiração em 30 s, alerta de acessos sem credencial | `worker/cofre.mjs`, `worker/acessos.mjs`, secção Cofre em `backoffice/`, `.local/` scripts | Consulta de ponta a ponta por perfil CC e TC, tudo auditado, nenhuma senha em claro no repositório, logs ou respostas de listagem |
| **A3 Informação legal** | Política de privacidade (equipa e clientes), termos de uso interno, registo de atividades de tratamento, AIPD simplificada, subcontratantes (Cloudflare, DPA, região), prazos de conservação, direitos dos titulares, procedimento de incidentes (72 h) | `docs/legal/*.md`, página "Legal" no backoffice, aviso no login | Documentos completos como minuta, publicados dentro da app, lista de pontos que só o jurista pode fechar |
| **A4 Plataforma e deploy** | Criar D1 `rd-erp`, migrations, `PEPPER` e `CHAVE_COFRE` como segredos, utilizadores reais, Access com 2.º fator, deploy, backup e teste de restauro, plano de reversão | `wrangler.jsonc`, `scripts/`, `docs/PRODUCAO.md` | Aplicação no endereço de D2 atrás de 2.º fator, dados importados, backup restaurado com contagens iguais |
| **A5 QA e segurança** | Testes por perfil (SG, CC, TC, AF, AU), 375 e 1280 px, teclado, revisão de segurança (sessões, CSRF, carteira, revelação), smoke de produção | `tests/`, `docs/QA-LANCAMENTO.md` | Relatório P0 a P3; P0 e P1 corrigidos ou bloqueiam o lançamento |
| **Integrador (esta sessão)** | Branches por agente, merges, PR, `CONTEXTO.md` e `INDICE.md`, decisão go/no-go | `docs/CONTEXTO.md`, `docs/INDICE.md` | Main atualizada e deploy a partir dela |

Regras de coordenação: um branch por agente (`mvp/a1` a `mvp/a5`), sem tocar ficheiros de outro; migrations numeradas por agente (A2 usa 0007, A1 usa 0008) para não colidir; dados reais só em `.local/` e na D1, nunca no repositório.

## Cronograma (hoje)
| Hora | Marco |
|---|---|
| 09:45 a 10:00 | Você responde D1 a D7; lançamos A1 a A5 |
| 10:00 a 11:15 | Construção em paralelo (A4 prepara a base vazia e Access; A2 e A1 dependem só de código local) |
| 11:00 a 11:30 | CC valida regras e prazos (A1) e os 7 regimes de IVA |
| 11:30 | **Go/no-go**: integração, `npm run check`, QA com relatório |
| 11:30 a 12:15 | Integração e correções P0 e P1 |
| 12:15 a 12:45 | Deploy, importar dados, criar utilizadores, backup e restauro |
| 12:45 a 13:00 | Smoke com 1 utilizador por perfil e entrega à equipa |

## Checklist de go-live
1. Base `rd-erp` na conta certa, com backup restaurado e contagens conferidas.
2. 2.º fator ativo à frente de todo o endereço.
3. Utilizadores reais criados, senhas temporárias entregues por canal à parte.
4. Obrigações geradas para os 40 clientes, estado das regras visível ("validada" ou "por validar").
5. Cofre: revelação testada por CC e TC; TC só vê a sua carteira; auditoria visível ao SG.
6. Páginas legais publicadas na app.
7. Plano de reversão (voltar ao Excel) escrito e o Excel original guardado em local seguro.

## Riscos e o que não se garante às 13:00 [Hipótese]
- **Regras fiscais**: sem validação do CC (D5), as obrigações aparecem como "por validar" e a equipa não deve fiar-se nos prazos. É o maior risco do prazo.
- **Texto legal**: a minuta pode cobrir os 7 temas do `RGPD.md`, mas só um jurista ou DPO a torna "completa". Dados reais de clientes em produção sem isso é risco do gabinete.
- **Senhas de clientes na nuvem** (D4): exige 2.º fator ativo e chave em segredo; sem isso, não importar senhas.
- **Conta Cloudflare**: se D1 não for resolvido, A4 não publica; o resto fica pronto para deploy.
- Três horas é apertado: o que não fechar fica fora do MVP (honorários, documentos, portal do cliente, aprovação de folhas de horas).

## Plano B (se D4, D5 ou D6 falharem até 11:30)
Lançar com acessos só como plataforma e titular (sem senha), obrigações marcadas "por validar" e legal como minuta visível. A equipa continua com o Excel para senhas e prazos até as decisões fecharem.
