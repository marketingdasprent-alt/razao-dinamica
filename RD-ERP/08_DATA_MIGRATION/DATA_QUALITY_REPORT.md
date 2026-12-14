# Relatório de qualidade de dados

Estado: Bloqueado

Agente: A05 Data Engineer. Data: 2026-12-09.

## 1. Bloqueio

[Facto verificado] Os ficheiros Excel não estão disponíveis, por isso não há medições. Este documento define as métricas e o modelo do relatório. Todos os valores abaixo estão por preencher e nenhum número foi estimado.

Regra de confidencialidade: o relatório contém só contagens, percentagens e identificadores mascarados. Nunca contém NIF completo, palavras-passe, utilizadores ou nomes de clientes ligados a problemas. Referenciar linhas por número de linha e folha.

## 2. Métricas a medir

### 2.1 Completude

- Taxa de preenchimento por coluna (células não vazias a dividir pelo total de linhas de dados).
- Completude dos campos obrigatórios do ERP (nome, NIF, tipo, estado, responsável).
- Linhas totalmente vazias e linhas quase vazias.

### 2.2 Unicidade

- Número de NIF duplicados e de clientes com o mesmo NIF em linhas diferentes.
- Clientes duplicados por nome (normalizado: sem acentos, maiúsculas, espaços únicos).
- Duplicados entre ficheiros (o mesmo cliente com grafias diferentes).

### 2.3 Validade

- NIF: 9 dígitos, primeiro dígito num conjunto válido, dígito de controlo correto (mod 11, ver `MIGRATION_STRATEGY.md`). Contar válidos, com formato errado, com dígito de controlo errado, vazios.
- NIF guardado como número (zeros à esquerda perdidos) ou com espaços, prefixo `PT` ou pontuação.
- Datas: válidas, guardadas como texto, formatos mistos, fora de intervalo plausível, futuras onde não deviam.
- Emails: formato válido. Telefones: formato plausível.
- CAE: formato válido.
- Valores numéricos (honorários): negativos, texto, separadores decimais mistos.

### 2.4 Consistência e normalização

- Estados não normalizados: valores distintos por coluna de estado, variantes de escrita, maiúsculas, espaços, erros de grafia, e quantos mapeiam para os estados do ERP.
- Valores distintos em colunas de domínio (tipo, regime IVA, enquadramento, periodicidade, serviços).
- Responsáveis: nomes que não casam com um utilizador da equipa.
- Estado por cor sem valor textual (células só coloridas).

### 2.5 Integridade referencial entre ficheiros

- Clientes do mapa mensal sem correspondência em controloClientes.
- Clientes em Acessos sem correspondência em controloClientes.
- Clientes ativos sem linha de acessos, e o inverso.

### 2.6 Segurança

- Colunas com credenciais (contagem de células com conteúdo, sem imprimir valores).
- Credenciais repetidas entre clientes (contagem de grupos de valores iguais, medida por hash local, sem imprimir).
- Células de texto livre com possível segredo.

### 2.7 Estrutura

- Folhas ocultas, colunas ocultas, células fundidas, fórmulas com erro, ligações externas, macros.

## 3. Limiares propostos [Proposta]

| Métrica | Limiar para carga |
|---|---|
| Clientes ativos com NIF válido e único | 100% (os restantes tratados à mão antes da carga) |
| Estados mapeados para o domínio do ERP | 100% |
| Campos obrigatórios preenchidos | 100% dos clientes ativos |
| Clientes de outros ficheiros resolvidos para um cliente único | 100%, ou lista de exceções aprovada |
| Credenciais em tabelas operacionais | 0 |

## 4. Modelo de relatório

Copiar por ficheiro auditado.

### Ficheiro: `<nome>` (hash SHA-256 `<hash>`, data da medição `<AAAA-MM-DD>`)

Resumo:

| Indicador | Valor |
|---|---|
| Folhas | |
| Linhas de dados | |
| Colunas | |
| Colunas com mais de 20% de células vazias | |

Completude por coluna:

| Coluna | Preenchidas | Vazias | % preenchido | Obrigatória no ERP |
|---|---|---|---|---|
| | | | | |

Unicidade e validade do NIF:

| Medida | Contagem | % |
|---|---|---|
| NIF vazios | | |
| NIF com formato inválido | | |
| NIF com dígito de controlo inválido | | |
| NIF duplicados (grupos) | | |
| NIF guardados como número | | |

Datas:

| Coluna | Válidas | Texto | Formatos distintos | Fora de intervalo |
|---|---|---|---|---|
| | | | | |

Estados:

| Coluna | Valores distintos | Mapeados | Não mapeados |
|---|---|---|---|
| | | | |

Integridade entre ficheiros:

| Verificação | Contagem |
|---|---|
| | |

Problemas por gravidade (referência por folha e linha, sem dados pessoais):

| Gravidade | Folha | Linha | Descrição | Ação proposta | Responsável | Estado |
|---|---|---|---|---|---|---|
| Crítica | | | | | | |
| Alta | | | | | | |
| Média | | | | | | |
| Baixa | | | | | | |

Conclusão: pronto para carga, pronto após correções, ou não pronto. Por preencher.

## Decisões pendentes para o Luiz

1. Entregar os ficheiros para permitir as medições.
2. Aprovar os limiares propostos na secção 3 ou indicar outros.
3. Indicar quem corrige à mão os clientes com NIF inválido ou duplicado antes da carga.
