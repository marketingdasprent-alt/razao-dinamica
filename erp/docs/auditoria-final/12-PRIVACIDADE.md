# 12 · Privacidade e proteção de dados (revisão técnica)

Auditor: ERP Integration QA · 2026-12-20 · Evidência: `evidencias/testes/integracao/seguranca-isolamento.json` (grupos D, F, G), `migracoes-persistencia.json` (P10–P14).

**Aviso.** Esta é uma revisão **técnica**, em dados sintéticos. **Não é parecer jurídico e não declara conformidade com o RGPD.** Bases legais, prazos de conservação, DPA, avaliação de impacto e notificação à CNPD exigem validação do gabinete e de jurista (`docs/RGPD.md`: as minutas em `docs/legal/` continuam «Proposto», sem revisão por jurista).

## 1. Inventário de dados pessoais (pelo esquema real, 31 tabelas)

| Categoria | Titulares | Tabelas principais | Proteção observada |
|---|---|---|---|
| Identidade da equipa (nome, e-mail, perfil) | Equipa | `utilizadores`, `sessoes`, `cargos` | e-mails só para quem tem `equipa.consultar` (D13); hash PBKDF2 nunca devolvido (G01) |
| Dados de clientes (nome/firma, NIF, e-mail, telefone, CAE, regime) | Clientes | `clientes`, `clientes_enquadramento`, `contactos` | filtrados por carteira no servidor (D11, D12, D47, D50) |
| Obrigações, tarefas, horas | Clientes e equipa | `obrigacoes*`, `tarefas*`, `horas`, `cronometros` | carteira (D34–D46); notas rápidas privadas (D51) |
| Credenciais de clientes | Clientes | `acessos`, `segredos` | AES-GCM, AAD = id do acesso (E12, E13); revelação auditada sem valor (G05) |
| Documentos | Clientes | `documentos` + armazenamento (Supabase/R2) | carteira (D15–D19), assinatura de ficheiro (D21), nosniff/anexo (D18) |
| Contas do portal | Clientes | `portal_utilizadores`, `portal_sessoes` | lista sem hash/palavra (F04); resumo sem campos internos (F09); v9: inatividade de 60 min e limite por IP (F20–F28) |
| Auditoria | Equipa | `auditoria` | sem segredos (G04); filtro de chaves sensíveis (G06) |
| Leads (CRM) | Potenciais clientes | `leads`, `lead_registos` | **N/V**: categorias e consentimentos de marketing não revistos |

Categorias especiais (art. 9.º): **N/V**. O texto de `docs/RGPD.md` diz «Não há categorias especiais nem documentos»; a segunda parte está desatualizada (existe módulo de documentos, INT-09) e o conteúdo dos documentos carregados pelos gabinetes pode incluir dados sensíveis. Avaliar.

## 2. Minimização e acesso (testado)

- Princípio de menor privilégio por cargo e carteira: 252 sondas de permissões e 58 de isolamento, **0 falhas**.
- Pesquisa do cofre devolve só cliente, serviço e link (G14) e é auditada **sem o termo** (G15).
- Portal: o cliente só vê o seu resumo (F08, F09), não entrega no pedido de outro (F10).
- A API nunca devolveu hash, sal nem token (114 respostas, G01). Tokens de sessão só como SHA-256 (G08).
- Residual: `cofre/utilizadores` devolve nomes de utilizador de todos os acessos visíveis numa chamada (INT-05, P3).

## 3. Auditoria e rastreabilidade

Registam-se quem, quando, o quê (revelação, consulta ao cofre, desativação, tarefa, horas, obrigação). Verificado: 120 eventos sem segredos nem palavras; revelação sem o valor. Só SG/AD/AU leem a auditoria (D52–D53); o registo do cofre só quem tem `cofre.registo` (D54).
Estado v9: existe purga **opcional, desligada por omissão** (só com `AUDITORIA_RETENCAO_DIAS` ≥ 90; testada em H01–H06 com dados sintéticos) e a tabela tem índices (0027). Lacunas: a **retenção não está ativa** (a minuta propõe 2 anos; prazo legal **não verificado**, decisão do Luiz com validação jurídica).

## 4. Direitos dos titulares

| Direito | Estado técnico |
|---|---|
| Acesso / portabilidade | não há rota de exportação por titular; só exportação total de backup (confidencial) |
| Retificação | edição de clientes existe, com versão e auditoria |
| Apagamento | **não existe rota** de apagar cliente, utilizador ou auditoria (D55); procedimento hoje manual na base (INT-12) |
| Limitação/oposição | N/V (sem funcionalidade dedicada) |

Os prazos legais de conservação contabilística/fiscal **não foram verificados em fonte oficial** (lacuna): só a validação jurídica pode dizer o que pode ser apagado e quando.

## 5. Cópias de segurança e dados em repouso

- Backup cifrado com AES-256-GCM (RDB1): sem texto em claro, adulteração detetada (P11–P14).
- O export em claro inclui hashes de sessões ativas e segredos cifrados (P10): **tratar sempre como confidencial e cifrar**.
- Sem `CHAVE_COFRE` e `PEPPER` não há recuperação de cofre nem de logins (P07, P08): a custódia dessas chaves fora do backup é decisão de gestão (INT-01).
- Armazenamento de documentos: Supabase (homologação, por decisão) ou R2 (configuração de produção ainda por alinhar, INT-08). Região dos dados e DPA dos subcontratantes (Cloudflare, Supabase): **N/V**, a confirmar pelo gabinete.

## 6. Dados nas cópias de ensaio

Todos os testes usaram dados sintéticos (Alfa, Beta, Gama; contas `@qa.ensaio.test`). Nenhum dado real foi lido ou importado; instância `rd-erp-preview` (com dados reais, D01) **não tocada**. Palavras-passe de ensaio só no Vault e em ficheiro local do agente; verificação de fuga: 24 ficheiros de `docs/auditoria-final/` examinados, **0** ocorrências dos segredos.

## 7. Problemas relacionados

INT-01 (custódia de chaves e validação RGPD, P1 de processo), INT-03 (purga criada; ativação e prazo por decidir), INT-05 (P3), INT-08 (P2), INT-09 (P3), INT-12 (apagamento, P3). Fichas completas em `11-SEGURANCA.md` §8.

## 8. Fontes (2026-12-20)

RGPD art. 5.º(1)(e) (limitação da conservação) e Lei n.º 58/2019 (B, texto legal); manual de RGPD da Ordem dos Contabilistas Certificados (B/C); OWASP Authorization e IDOR Cheat Sheets (B). **Não verificadas:** prazos de conservação fiscais (CIVA/CIRC/LGT), orientações da CNPD, DPAs de Cloudflare e Supabase. Necessita de validação jurídica antes de dados reais.
