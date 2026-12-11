Estado: Proposto

# ADR-006 Armazenamento documental

Data: 2026-12-09. Autor: A06. Referência: `../TECHNOLOGY_COMPARISON.md` secções 7 e 15.

## Contexto

M12 (gestão documental com versões e retenção), M13 (pedidos de documentos) e M14 (uploads do portal) exigem ficheiros com controlo de acesso por cliente. Os backups da base Supabase não incluem objetos do Storage (S02).

## Decisão proposta

- Supabase Storage como armazenamento principal, com políticas RLS em `storage.objects` baseadas no caminho `entidade/<id>/...` e nas mesmas funções de permissão da base. 100 GB incluídos no Pro (S01).
- Metadados (tipo, período, versão, retenção, origem, hash) em tabelas do contexto Documentos; versões como objetos novos, nunca sobrescrita.
- Cópia agendada e independente para bucket R2 com jurisdição `eu` (S14), com credenciais só de escrita para o processo de cópia.
- Downloads por URLs assinados de curta duração; uploads do portal só para a pasta da própria entidade, com limite de tamanho e lista de tipos permitidos.
- Prazos de retenção e arquivo fiscal definidos por regra validada (não inventados aqui).

## Alternativas

- R2 como principal (3,80): autorização reimplementada na camada HTTP.
- SharePoint ou Google Drive (2,75): controlo de acesso fora do ERP e isolamento do portal difícil.

## Consequências

- Mesma lógica de permissões para dados e ficheiros.
- Custo de R2 baixo (0,0185 USD/GB-mês, saída gratuita, S13).
- Restauro de documentos depende da cópia R2; testar restauro trimestralmente.
