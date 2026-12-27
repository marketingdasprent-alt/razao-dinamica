# 08 · Fluxos contabilísticos e cenários de utilização (item 10 da missão)

Auditor: ERP Integration QA · 2026-12-20 · Script: `evidencias/testes/integracao/scripts/ex-fluxos.mjs` · Resultado: `fluxos-desempenho.json`, `logs/ex-fluxos.log`.

**Método.** Cliente HTTP em processo contra o Worker real com SQLite em memória (migrações 0001..0027; v9-dev-excelencia-001: 63/63 passos, igual à v8), dados sintéticos (Alfa, Beta, Gama), 7 contas de ensaio. Cada passo tem esperado, obtido e tempo de API. **Resultado automático ≠ teste humano**: cliques, ecrãs percorridos, repetição de informação sentida e dificuldades são **N/V** (exigem pessoas). Nenhuma instância partilhada (8820/8799/8802/8804) foi alterada.

## 1. Resumo

| Cenário | Perfil | Passos OK/total | Chamadas API | Tempo API (ms) | Cliques | Ecrãs |
|---|---|---|---|---|---|---|
| S1 Início de dia | CC | 6/6 | 8 | 64 | N/V | N/V |
| S2 Novo cliente | SG | 9/9 | 12 | 17 | N/V | N/V |
| S3 Processo contabilístico | CC | 15/15 | 24 | 28 | N/V | N/V |
| S4 Ausência de colega | SG | 9/9 | 8 | 159 | N/V | N/V |
| S5 Cliente pouco digital (portal) | Portal | 10/10 | 12 | 260 | N/V | N/V |
| S6 Administração | SG | 8/8 | 11 | 170 | N/V | N/V |
| S7 Erros e recuperação | vários | 6/6 | 22 | 231 | N/V | N/V |
| **Total** | | **63/63** | 97 | | | |

Os tempos de S4–S7 incluem PBKDF2 (50–65 ms por login/criação de conta/reposição de palavra); não são lentidão de negócio.

## 2. Fluxo da obrigação fiscal (confirmado em S3)

```mermaid
stateDiagram-v2
  pe --> ex
  pe --> na
  ex --> rv
  ex --> na
  rv --> ex
  rv --> ps
  rv --> na
  ps --> ex
  ps --> su
  ps --> na
  su --> ex
  su --> ok
  ok --> ex
  na --> pe
```

Regras observadas: `su` (submetida) exige referência do comprovativo; algumas transições exigem motivo; saltar estados (`ok→pe`) devolve 422 em português; cada alteração gera evento versionado e auditado.

## 3. Detalhe por cenário

**S1 · Início de dia (CC).** Login 200; `/api/auth/eu`; `/api/arranque` devolve só Alfa e Beta (3 867 B, não vê Gama); `/api/periodo` 2 linhas; cronómetro, notas e horas 200. Pesquisa no cofre devolve 403: o cargo CC legado não tem `cofre.revelar` **por desenho** (ver 11-SEGURANCA). Tempo humano até à primeira ação útil: N/V.

**S2 · Novo cliente (SG).** Criar com NIF válido 200; NIF duplicado 409 «Já existe um cliente com este NIF.»; NIF com dígito errado 422 «NIF inválido. Verifique os nove algarismos.»; aparecem 7 obrigações no período; acesso + credencial no cofre 200/200; documento com convenção `NIF_tipo_mês_ano` 200 e repetição 409; pedido e contacto 200/200; o CC responsável passa a ver o cliente e Gama continua oculto.

**S3 · Processo (CC).** `pe→ex→rv→ps→su→ok` todos 200; `ok→pe` 422; `su` sem comprovativo 422; tarefa ligada à obrigação; cronómetro iniciar/pausar/retomar/finalizar 200 e segundo início 409; horas manuais 200; futuro e >12 h recusados 422/422; concluir tarefa; total de horas reflete; auditoria regista tarefa, horas, cronómetro e obrigações.

**S4 · Ausência (SG).** CC tem 3 clientes e 1 tarefa aberta; desativar sem destino 422 «Esta conta tem trabalho aberto. Escolha quem o recebe.»; com destino AF 200 e transfere 3 clientes, 1 tarefa; sessão antiga e novo login 401/401; horas do colega inalteradas (2→2); evento `utilizador.desativado` auditado; sem cronómetros pendentes; reativar 200, login 200, **carteira não volta sozinha** (INT-11).

**S5 · Portal (cliente).** Conta criada com palavra temporária (201, mostrada uma vez); entrar 200; antes de mudar a palavra, 403 «Altere a palavra-passe temporária antes de continuar.»; palavra fraca 400 com explicação («entre 12 e 128 caracteres»); palavra válida 200; resumo só do próprio cliente (236 B); executável 415 «Formato não aceite. Use PDF, imagem, Excel, Word, CSV ou XML.»; PDF 200; equipa valida; cliente vê concluído.

**S6 · Administração (SG).** Criar cargo 201; criar utilizador com esse cargo 201; primeiro acesso exige mudar palavra (200, depois 403); listar; mudar cargo; repor palavra; auditoria filtrada por ação; AF (administrativo) 403 em auditoria e cargos.

**S7 · Erros e recuperação.** Nota com versão obsoleta 409 «A nota mudou noutra janela. Copie o seu texto antes de voltar a abrir.» e relida 200; edição concorrente de cliente 409; sessão expirada 401 e novo login recupera; acesso revogado 403 «Este acesso está revogado. Para ver a senha, é preciso reativá-lo.» e auditado; corpos inválidos 400 sem 5xx nem stack; permissão em falta 403 com mensagem humana.

## 4. Qualidade das mensagens

Em todos os cenários as mensagens de erro foram em português simples, sem stack trace nem código interno. Avaliação humana da clareza: N/V.

## 5. Não verificado (precisa de pessoas ou de outro ambiente)

Tempo e cliques reais, ecrãs percorridos, informação repetida, dificuldades de utilizadores com pouca experiência digital, fluxos no browser (cobertos por UX QA em 06/07/14), geração mensal agendada (`scheduled`) em Worker real, importação CSV com ficheiros reais (proibida sem aprovação do Luiz), regras fiscais portuguesas contra fontes oficiais da AT (**não pesquisadas**: lacuna).

## 6. Problemas encontrados neste item

Nenhum P0/P1. Observações: INT-11 (reativar não devolve carteira, P3) e o aviso de que `CC` legado não tem cofre (decisão de desenho, a confirmar com Luiz se o CC deve ter cofre da sua carteira). Reteste: repetir `ex-fluxos.mjs` após alterações do DEV; esperado 63/63.
