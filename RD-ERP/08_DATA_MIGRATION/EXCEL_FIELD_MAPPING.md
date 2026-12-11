# Matriz de mapeamento Excel para ERP

Estado: Bloqueado

Agente: A05 Data Engineer. Data: 2026-12-09.

## 1. Bloqueio

[Facto verificado] Os três ficheiros Excel prioritários não estão disponíveis. Esta matriz é um modelo. Nenhuma linha foi confirmada. As linhas marcadas [Hipótese] vêm de suposições sobre a estrutura provável e devem ser substituídas pelos campos reais após a auditoria (`01_DISCOVERY/EXCEL_AUDIT.md`).

## 2. Como preencher

Colunas:

- Campo Excel: nome exato do cabeçalho, folha e ficheiro de origem.
- Significado operacional: o que o campo quer dizer para a equipa, confirmado com quem o usa.
- Entidade ERP: entidade de destino (por exemplo Cliente, Contacto, Obrigação do cliente, Estado de obrigação, Acesso).
- Campo ERP: campo de destino.
- Regra de validação: formato, obrigatoriedade, unicidade, domínio.
- Estratégia de migração: copiar, transformar, normalizar com tabela de mapeamento, migrar para o cofre, não migrar, resolver manualmente.

Os nomes de entidades e campos do ERP são [Proposta] e dependem do modelo de dados de `03_ARCHITECTURE`.

## 3. Ficheiro 1: controloClientes.xlsx

Todas as linhas são [Hipótese].

| Campo Excel | Significado operacional | Entidade ERP | Campo ERP | Regra de validação | Estratégia de migração |
|---|---|---|---|---|---|
| [Hipótese] Nome / Cliente | Designação do cliente | Cliente | `nome` | Obrigatório, texto, sem espaços duplicados | Copiar com normalização de espaços |
| [Hipótese] NIF | Número de identificação fiscal | Cliente | `nif` | Obrigatório, 9 dígitos, dígito de controlo mod 11, único entre clientes ativos | Guardar como texto, validar, tratar inválidos e duplicados à mão |
| [Hipótese] Tipo | Singular ou coletiva | Cliente | `tipo_entidade` | Domínio fechado | Mapear valores para o domínio |
| [Hipótese] CAE | Atividade económica | Cliente | `cae` | Formato do CAE em vigor, a confirmar | Copiar e validar |
| [Hipótese] Regime IVA | Regime de IVA aplicável | Cliente (fiscal) | `regime_iva` | Domínio fechado, a validar por contabilista certificado | Mapear com tabela |
| [Hipótese] Enquadramento | Regime contabilístico ou fiscal | Cliente (fiscal) | `enquadramento` | Domínio fechado | Mapear com tabela |
| [Hipótese] Responsável | Colaborador responsável | Cliente | `responsavel_id` | Tem de existir em Equipa | Mapear nomes para utilizadores |
| [Hipótese] Serviços | Serviços contratados | Contrato / Serviço do cliente | `servicos` | Valores do catálogo de serviços | Separar lista em linhas e mapear |
| [Hipótese] Estado | Ativo, inativo, em saída | Cliente | `estado` | Domínio fechado | Normalizar variantes de escrita |
| [Hipótese] Email / Telefone | Contacto | Contacto | `email`, `telefone` | Formato válido, opcionais | Copiar e validar |
| | | | | | |
| | | | | | |
| | | | | | |

## 4. Ficheiro 2: mapa_mensal_conta...xlsx

Todas as linhas são [Hipótese].

| Campo Excel | Significado operacional | Entidade ERP | Campo ERP | Regra de validação | Estratégia de migração |
|---|---|---|---|---|---|
| [Hipótese] Linha: cliente | Cliente a que a linha pertence | Obrigação do cliente | `cliente_id` | Tem de resolver para um cliente único | Casar por NIF, depois por nome, resto manual |
| [Hipótese] Cabeçalho de coluna: obrigação | Obrigação ou tarefa mensal | Obrigação (definição) | `obrigacao_id` | Tem de existir no catálogo do motor M06 | Criar catálogo a partir das colunas e validar por contabilista certificado |
| [Hipótese] Folha: mês ou ano | Período de referência | Ocorrência da obrigação | `periodo_referencia` | Data válida, formato AAAA-MM | Derivar do nome da folha, confirmar à mão |
| [Hipótese] Célula: texto ou cor | Estado da obrigação no período | Ocorrência da obrigação | `estado` | Um dos estados do M05 | Tabela de mapeamento de valores e cores para estados |
| [Hipótese] Datas de entrega | Data de submissão | Ocorrência da obrigação | `data_submissao` | Data válida, não futura se estado concluído | Converter de texto para data |
| [Hipótese] Observações / comentários | Notas operacionais | Ocorrência da obrigação | `notas` | Texto | Copiar |
| | | | | | |
| | | | | | |
| | | | | | |

Nota: os estados do ERP (M05) são Não aplicável, Pendente, A aguardar documentação, Em execução, Em revisão, Pronta para submissão, Submetida, Concluída, Em atraso, Bloqueada. A migração histórica pode não conseguir distinguir preparação, submissão, aceitação e pagamento. Decisão pendente abaixo.

## 5. Ficheiro 3: Acessos Clientes.xlsx

Todas as linhas são [Hipótese]. As credenciais seguem regras especiais (secção 6 de `MIGRATION_STRATEGY.md`).

| Campo Excel | Significado operacional | Entidade ERP | Campo ERP | Regra de validação | Estratégia de migração |
|---|---|---|---|---|---|
| [Hipótese] Cliente / NIF | Cliente a que o acesso pertence | Acesso (metadados) | `cliente_id` | Resolver para cliente único | Casar por NIF |
| [Hipótese] Portal | AT, SS Direta, faturação, banco | Acesso (metadados) | `portal` | Domínio fechado | Mapear com tabela |
| [Hipótese] Utilizador | Identificador de login no portal | Acesso (metadados) | `identificador_login` | Tratado como sensível | Só migrar para o cofre, após decisão |
| [Hipótese] Palavra-passe | Segredo de acesso | Cofre (M04), nunca tabela operacional | n/a | Nunca em claro fora do cofre | Não migrar para tabelas operacionais. Ver estratégia |
| [Hipótese] Observações | Notas sobre o acesso | Acesso (metadados) | `notas` | Rever: pode conter segredos | Inspecionar e limpar antes de copiar |
| | | | | | |
| | | | | | |

## 6. Linhas por ficheiro ainda por descobrir

Preencher após a auditoria: campos reais, folhas auxiliares, listas de validação, regras codificadas em cores.

## Decisões pendentes para o Luiz

1. Entregar os três ficheiros (ver `EXCEL_AUDIT.md`).
2. Indicar se a migração histórica do mapa mensal deve cobrir só o período corrente ou também meses anteriores (quantos).
3. Indicar se o estado histórico "feito" deve ser migrado como Concluída ou ficar com um estado de legado a rever.
