# Auditoria dos ficheiros Excel

Estado: Bloqueado

Agente: A05 Data Engineer. Data: 2026-12-09.

## 1. Bloqueio

[Facto verificado] Os ficheiros prioritários não estão disponíveis na máquina:

- `Acessos Clientes.xlsx`
- `controloClientes.xlsx`
- `mapa_mensal_conta...xlsx` (nome completo desconhecido)

Nada neste documento descreve o conteúdo real destes ficheiros. Tudo o que está marcado [Hipótese] serve apenas para orientar a auditoria e tem de ser confirmado ou rejeitado quando os ficheiros forem entregues.

## 2. Protocolo de auditoria seguro

Aplica-se a cada ficheiro, sem exceções.

1. Entrega: o Luiz entrega uma cópia, nunca o original. O original mantém-se intacto no local de origem.
2. Pasta isolada: copiar para uma pasta fora do repositório (por exemplo `C:\rd-audit-tmp\<data>\`). Esta pasta nunca fica dentro de `C:\dev\razao-dinamica`.
3. Nunca commitar: os ficheiros Excel e qualquer extrato com dados reais não entram no repositório. Confirmar que `*.xlsx`, `*.xlsm`, `*.xls` e `*.csv` estão em `.gitignore` antes de começar [Proposta].
4. Sem macros: abrir sem executar macros. Preferir inspeção programática (sem abrir no Excel). Se for necessário abrir no Excel, usar Modo Protegido e desativar macros. Ficheiros `.xlsm` ou `.xls` são tratados como potencialmente perigosos.
5. Inspeção só de leitura com `openpyxl`: `load_workbook(path, read_only=True, data_only=False)` para ver fórmulas, e `data_only=True` para ver os últimos valores calculados. `keep_vba=False`. O script `08_DATA_MIGRATION/tools/audit_excel.py` implementa este protocolo.
6. Mascarar: nos relatórios, palavras-passe, PIN, tokens, utilizadores e NIF nunca aparecem em claro. Mostrar apenas contagens, comprimento, padrão (por exemplo `9 dígitos`) e estatísticas.
7. Relatórios: os relatórios gerados (Markdown estrutural) podem ser guardados em `RD-ERP/01_DISCOVERY/` só depois de revistos para confirmar que não contêm dados pessoais.
8. Limpeza: no fim, apagar as cópias e relatórios intermédios da pasta isolada, e registar a data de eliminação neste documento.
9. Serviços externos: nenhum conteúdo dos ficheiros é enviado a serviços externos, incluindo ferramentas de IA online.
10. Se o ficheiro de acessos contiver credenciais em claro: tratar como incidente de segurança de baixa urgência mas obrigatório. Informar o Luiz, não copiar o conteúdo para lado nenhum, e propor rotação das credenciais expostas.

Registo de custódia (preencher na entrega):

| Ficheiro | Data de entrega | Entregue por | Local da cópia | Hash SHA-256 | Data de eliminação da cópia |
|---|---|---|---|---|---|
| Acessos Clientes.xlsx | | | | | |
| controloClientes.xlsx | | | | | |
| mapa_mensal_conta...xlsx | | | | | |

## 3. Checklist por ficheiro (aplicar a cada um)

Marcar cada ponto como Verificado, Não aplicável ou Por validar.

- [ ] Metadados: tamanho, formato (`xlsx` ou `xlsm`), autor, última modificação, protegido por palavra-passe, folhas ocultas.
- [ ] Folhas: nomes, ordem, visibilidade, intervalo usado, folhas de apoio ou de listas.
- [ ] Colunas: nome do cabeçalho, linha do cabeçalho, colunas ocultas, células fundidas, colunas vazias.
- [ ] Tipos: texto, número, data, booleano, misto. Datas guardadas como texto. NIF guardado como número (perda de zeros) ou texto.
- [ ] Fórmulas: lista de fórmulas distintas, referências entre folhas, referências externas a outros ficheiros, funções voláteis.
- [ ] Validações de dados: listas pendentes, intervalos, origem das listas.
- [ ] Formatação condicional: regras, cores e o significado operacional que lhes está associado (cores como estado).
- [ ] Dependências: ligações a outros ficheiros, folhas, tabelas dinâmicas, ligações de dados, intervalos nomeados.
- [ ] Macros: presença de VBA, nomes dos módulos (sem executar nem exportar o código para fora da pasta isolada).
- [ ] Duplicados: clientes repetidos por NIF e por nome, com grafias diferentes.
- [ ] Campos obrigatórios: taxa de preenchimento por coluna e colunas quase sempre vazias.
- [ ] Relações: chaves comuns entre ficheiros (NIF, nome, código interno), integridade entre os três ficheiros.
- [ ] Processos manuais: cópias mensais de folhas, colunas adicionadas por mês, preenchimento manual de datas, comentários em células.
- [ ] Regras implícitas: lógica codificada em cores, fórmulas, nomes de folhas ou convenções de texto.
- [ ] Estados: valores distintos por coluna de estado, variantes de escrita, estados não normalizados, mapeamento para os estados do ERP.
- [ ] Riscos de segurança: dados sensíveis em claro, palavras-passe, ficheiro partilhado sem controlo, ausência de histórico de acessos.
- [ ] Qualidade: completude, unicidade, validade (NIF, datas, emails, telefones), consistência entre ficheiros. Métricas em `08_DATA_MIGRATION/DATA_QUALITY_REPORT.md`.

## 4. Hipóteses de estrutura por ficheiro

Tudo nesta secção é [Hipótese]. Serve para preparar a auditoria, não descreve o ficheiro real.

### 4.1 Acessos Clientes.xlsx

- [Hipótese] Uma linha por cliente (ou por cliente e serviço) com colunas do tipo: nome do cliente, NIF, portal (AT, Segurança Social Direta, faturação, banco), utilizador, palavra-passe, observações.
- [Hipótese] Contém credenciais em claro. Se confirmado, é um risco crítico: qualquer pessoa com acesso ao ficheiro tem acesso aos portais fiscais e bancários dos clientes, sem registo de consulta, sem rotação e sem revogação.
- [Hipótese] Pode haver credenciais partilhadas entre vários clientes ou entre colaboradores, e credenciais desatualizadas.
- [Hipótese] Pode conter códigos de recuperação, PIN ou chaves de certificados.
- Destino previsto: módulo M04 (cofre de acessos). Ver tratamento especial em `MIGRATION_STRATEGY.md`.

### 4.2 controloClientes.xlsx

- [Hipótese] Uma linha por cliente com dados cadastrais: nome, NIF, tipo (singular ou coletiva), CAE, regime de IVA, enquadramento (contabilidade organizada ou simplificado), periodicidade, responsável, serviços contratados, avença, estado (ativo ou inativo), datas de início e fim.
- [Hipótese] Pode ter colunas de apoio a honorários e a documentação em falta.
- [Hipótese] Fonte provável da entidade Cliente do ERP (M02, M03).

### 4.3 mapa_mensal_conta...xlsx

- [Hipótese] Matriz com clientes nas linhas e obrigações nas colunas, uma folha por mês ou por ano, com células a indicar o estado (feito, pendente) por texto ou por cor.
- [Hipótese] Estados provavelmente em texto livre ou só por cor, sem lista fechada, com variantes de escrita.
- [Hipótese] Pode misturar preparação, submissão e pagamento numa só célula.
- [Hipótese] Colunas de obrigações podem mudar de mês para mês (folhas copiadas e ajustadas à mão).
- Destino previsto: módulo M05 (mapa mensal) e M06 (motor de obrigações). A lista de obrigações e os prazos têm de vir do ficheiro e ser validados por contabilista certificado. Não se assumem prazos fiscais aqui.

## 5. Resultados da auditoria

Por preencher após a entrega. Cada ficheiro terá uma secção com o resumo estrutural (gerado pelo script), as conclusões das 17 verificações da checklist e os riscos encontrados.

| Ficheiro | Estado da auditoria | Riscos críticos | Observações |
|---|---|---|---|
| Acessos Clientes.xlsx | Bloqueado | A apurar | |
| controloClientes.xlsx | Bloqueado | A apurar | |
| mapa_mensal_conta...xlsx | Bloqueado | A apurar | |

## Decisões pendentes para o Luiz

1. Entregar cópias dos três ficheiros numa pasta fora do repositório, ou indicar o caminho onde existem.
2. Confirmar o nome completo do ficheiro `mapa_mensal_conta...xlsx` e se existem versões anteriores (meses ou anos).
3. Confirmar se `Acessos Clientes.xlsx` contém palavras-passe em claro; se sim, autorizar o tratamento descrito em `MIGRATION_STRATEGY.md`.
4. Confirmar se as palavras-passe dos clientes podem ser vistas pelo agente apenas de forma mascarada (proposta por omissão: sim).
