# Estratégia de migração Excel para ERP

Estado: Proposto

Agente: A05 Data Engineer. Data: 2026-12-09.

[Facto verificado] Os ficheiros `Acessos Clientes.xlsx`, `controloClientes.xlsx` e `mapa_mensal_conta...xlsx` não estão disponíveis. A estratégia é independente do conteúdo e será ajustada após a auditoria (`01_DISCOVERY/EXCEL_AUDIT.md`). Tudo abaixo é [Proposta] salvo indicação contrária.

## 1. Princípios

- Os Excel originais nunca são alterados. A migração lê cópias.
- Nenhum dado real entra no repositório. Scripts e regras entram, dados não.
- Cada passo é repetível e idempotente.
- Dados rejeitados vão para uma lista de exceções, não são corrigidos em silêncio.
- Credenciais seguem um caminho separado (secção 6).
- Dados de teste e protótipos usam só dados sintéticos.

## 2. Fases

### Fase 0: Auditoria
Executar o protocolo de `EXCEL_AUDIT.md` e preencher `EXCEL_FIELD_MAPPING.md` e `DATA_QUALITY_REPORT.md`. Saída: decisões sobre campos, estados e exceções.

### Fase 1: Extração
- Ler as cópias isoladas em modo só leitura (`openpyxl`, sem macros).
- Exportar para ficheiros intermédios (CSV ou JSON) numa pasta fora do repositório.
- Registar hash SHA-256 do ficheiro de origem e data de extração.
- Colunas de credenciais não são extraídas para os ficheiros intermédios gerais. Seguem para a fase 6.

### Fase 2: Staging
- Carregar para tabelas de staging num esquema próprio (`staging`), com RLS ativa desde a primeira migração, acessível só a papéis de migração.
- Guardar valores originais em texto, mais número da folha, linha e identificador do lote de importação.
- Sem regras de negócio nesta fase.

### Fase 3: Normalização
- Limpar espaços, maiúsculas, acentos para comparação.
- NIF para texto de 9 dígitos (repor zeros, retirar espaços, pontuação e prefixo `PT`).
- Datas para formato ISO, com registo das linhas ambíguas.
- Estados e domínios mapeados por tabelas de mapeamento versionadas, aprovadas pelo Luiz.
- Estados por cor: tabela cor para estado, aprovada.
- Valores sem mapeamento ficam por resolver, não são adivinhados.

### Fase 4: Validação
- Regras de `DATA_QUALITY_REPORT.md`: completude, unicidade, NIF (secção 5), datas, domínios, integridade entre ficheiros.
- Saída: relatório de qualidade e lista de exceções com responsável.
- Só avança para carga o que passa as regras ou tem exceção aprovada.

### Fase 5: Carga
- Ordem: equipa e utilizadores, catálogo de serviços, clientes, contactos, catálogo de obrigações (validado por contabilista certificado), ocorrências do mapa mensal.
- Carga por lote, em transação, com `dry-run` que mostra o que seria inserido ou atualizado sem escrever.
- Cada registo migrado guarda `origem` (ficheiro, folha, linha) e `lote_importacao_id`.
- Idempotência na secção 7.

### Fase 6: Credenciais
Ver secção 6. Corre em separado e só depois de decisão aprovada.

### Fase 7: Reconciliação
- Contagens: linhas de origem, linhas carregadas, linhas rejeitadas, com soma a bater.
- Amostra por cliente: comparação campo a campo entre Excel e ERP, feita por quem conhece a carteira.
- Totais por estado e por obrigação no mapa mensal, Excel contra ERP.
- Resultado assinado pelo Luiz antes da corrida paralela.

### Fase 8: Corrida paralela
- Durante um período a definir (proposta: pelo menos um ciclo mensal completo), a equipa trabalha no ERP e o Excel é mantido só para comparação.
- Comparação semanal de diferenças. Cada diferença é classificada (erro do ERP, erro do Excel, atraso de atualização) e corrigida.
- Critério de saída: duas comparações seguidas sem diferenças materiais.

### Fase 9: Cutover
- Congelar o Excel (ficheiro passa a só leitura, cópia arquivada fora do repositório, com acesso restrito).
- Última carga delta e reconciliação.
- Comunicar a equipa. A partir daqui o ERP é a fonte única.

### Fase 10: Rollback
- Antes do cutover: cópia de segurança do estado da base de dados e do lote de migração.
- Rollback antes do cutover: apagar o lote por `lote_importacao_id` (dados migrados são identificáveis) e voltar ao Excel, que nunca deixou de ser a fonte.
- Rollback depois do cutover: restaurar a cópia de segurança e reabrir o Excel como fonte, reaplicando à mão as alterações feitas no ERP desde o cutover (exportadas por relatório de auditoria). Janela de rollback definida com o Luiz [Decisão pendente].
- Após o fim da janela de rollback e da retenção definida, eliminar de forma segura cópias do Excel que contenham dados pessoais, conforme política de retenção a aprovar.

## 3. Estratégia por ficheiro

- `controloClientes.xlsx`: base da entidade Cliente. Migra primeiro. Define as chaves (NIF) usadas pelos restantes.
- `mapa_mensal_conta...xlsx`: depende dos clientes e do catálogo de obrigações. Migrar primeiro o período corrente. O histórico entra só se aprovado.
- `Acessos Clientes.xlsx`: ver secção 6. Os metadados (cliente, portal) podem migrar. Os segredos não migram para tabelas operacionais.

## 4. Matriz de rastreabilidade

Cada campo migrado aparece em `EXCEL_FIELD_MAPPING.md` com regra de validação e estratégia. Campos sem linha na matriz não migram.

## 5. Validação do NIF português

[Proposta] Algoritmo de dígito de controlo (módulo 11), a confirmar contra fonte oficial antes de implementar (fonte e data a registar em `SOURCES.md`):

1. O NIF tem 9 dígitos, só numéricos, guardado como texto.
2. Multiplicar cada um dos 8 primeiros dígitos por pesos 9, 8, 7, 6, 5, 4, 3, 2 (da esquerda para a direita) e somar.
3. Calcular `resto = soma mod 11`.
4. Dígito de controlo esperado: `11 - resto`; se o resultado for 10 ou 11 (resto 1 ou 0), o dígito esperado é 0.
5. O NIF é válido se o 9.º dígito for igual ao esperado.

Pseudocódigo:

```
soma = sum(int(d) * p for d, p in zip(nif[:8], [9,8,7,6,5,4,3,2]))
resto = soma % 11
esperado = 0 if resto in (0, 1) else 11 - resto
valido = (esperado == int(nif[8]))
```

Notas:

- A validação do primeiro dígito ou prefixo (tipo de entidade) depende de uma tabela oficial a confirmar com fonte. [Hipótese] Não está incluída aqui por não estar verificada.
- Passar no dígito de controlo não prova que o NIF existe nem pertence ao cliente. Só deteta erros de escrita.
- NIF de pessoas fora de Portugal podem ter outro formato. Tratar como exceção, não rejeitar em silêncio.
- Testes: usar NIF sintéticos gerados pelo algoritmo, nunca NIF reais, nos testes automáticos.

## 6. Tratamento especial das credenciais

Contexto: [Hipótese] `Acessos Clientes.xlsx` contém utilizadores e palavras-passe de portais (AT, SS Direta, faturação, bancos), provavelmente em claro. Se confirmado, é risco crítico.

Regras:

1. [Proposta] Palavras-passe nunca migram para tabelas operacionais (clientes, acessos, notas, logs, staging geral, ficheiros intermédios, relatórios).
2. [Proposta] Os segredos só migram para o cofre do M04 depois de uma decisão aprovada pelo Luiz sobre o modelo do cofre (encriptação, gestão de chaves, MFA, revelação controlada, registo de consultas, rotação, revogação, avaliação de soluções existentes). Até lá, ficam apenas no Excel original, fora do repositório, com acesso restrito.
3. [Proposta] Preferir representação delegada oficial em vez de guardar segredos, sempre que o portal a permita. Nesse caso não se migra o segredo: regista-se o tipo de acesso (metadado) e a equipa pede ao cliente a delegação. A disponibilidade por portal fica por validar com fontes oficiais.
4. O que pode migrar como metadado: cliente, portal, tipo de acesso (delegação ou credencial própria), data da última verificação, responsável. O identificador de login é tratado como sensível e segue a decisão do cofre.
5. Se migrar para o cofre: carga feita por ferramenta dedicada que lê o Excel em memória, encripta e grava, sem escrever o segredo em disco nem em logs. Ficheiros de log só com contagens.
6. Depois de migrar para o cofre e validar: rotacionar as credenciais expostas quando possível (pedir ao cliente ou fazer a rotação no portal), e arquivar ou destruir o Excel de acessos de forma segura.
7. Registar a migração de segredos na auditoria (M20): quem, quando, quantos, sem valores.
8. Notas livres do Excel (observações) podem conter segredos. Inspecionar antes de copiar. O script de auditoria só devolve contagens.
9. Se a auditoria encontrar credenciais em claro, o Luiz é informado no próprio dia. Esta exposição existe independentemente da migração.

## 7. Idempotência

- Chave natural por entidade: Cliente por NIF normalizado (ou identificador alternativo aprovado para casos sem NIF). Ocorrência de obrigação por (cliente, obrigação, período de referência).
- Carga como `upsert` com a chave natural, nunca `insert` cego.
- Cada lote tem `lote_importacao_id`. Reexecutar o mesmo lote produz o mesmo estado final e zero duplicados.
- Registos alterados à mão no ERP depois da migração não são sobrescritos por uma reexecução: a carga compara `origem` e versão, e regista conflitos em vez de os resolver.
- Teste obrigatório: carregar duas vezes um conjunto sintético e confirmar contagens e conteúdo idênticos.

## 8. Critérios de aceitação da migração

Todos têm de ser verdadeiros, com evidência:

1. Auditoria dos três ficheiros concluída e matriz de mapeamento sem linhas [Hipótese] por resolver.
2. Relatório de qualidade cumpre os limiares aprovados, ou as exceções estão aprovadas por escrito.
3. 100% dos clientes ativos com NIF válido e único, ou exceção aprovada.
4. Contagens reconciliadas: origem = carregadas + rejeitadas (com motivo).
5. Amostra campo a campo sem diferenças materiais, verificada por quem conhece a carteira.
6. Totais por estado e obrigação no mapa mensal iguais entre Excel e ERP, ou diferenças explicadas.
7. Zero credenciais em tabelas operacionais, logs, staging e repositório (verificação automática e manual).
8. Teste de idempotência aprovado.
9. Rollback ensaiado em ambiente de teste.
10. Corrida paralela concluída com o critério de saída da fase 8.
11. Validação das obrigações e prazos migrados por contabilista certificado.
12. Cópias intermédias eliminadas e registo de eliminação preenchido.

## 9. Riscos

| Risco | Efeito | Mitigação |
|---|---|---|
| Credenciais em claro no Excel | Acesso indevido a portais de clientes | Secção 6, informar o Luiz, rotação |
| Estados só por cor | Perda de estado na migração | Tabela cor para estado aprovada, revisão manual |
| NIF duplicados ou inválidos | Clientes duplicados, falhas de casamento | Validação, lista de exceções, resolução manual |
| Colunas do mapa mensal mudam por mês | Catálogo de obrigações inconsistente | Catálogo validado por contabilista certificado |
| Dados reais em locais indevidos | Violação de privacidade | Pasta isolada, nunca commitar, limpeza no fim |
| Equipa continua a usar o Excel | Divergência | Corrida paralela com comparação semanal e data de cutover clara |

## Decisões pendentes para o Luiz

1. Aprovar o modelo do cofre (M04) antes de migrar qualquer segredo, ou confirmar que nenhum segredo migra e se usa só representação delegada.
2. Definir o período histórico do mapa mensal a migrar.
3. Definir a duração da corrida paralela e a janela de rollback.
4. Indicar quem aprova a tabela cor para estado e os mapeamentos de estados.
5. Indicar o contabilista certificado que valida o catálogo de obrigações migrado.
