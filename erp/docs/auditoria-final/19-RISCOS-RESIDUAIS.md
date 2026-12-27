# 19 · Riscos residuais e reversão | v10

A equipa pode continuar a testar com dados sintéticos. A entrada em produção continua bloqueada. Esta avaliação usa os documentos 10 a 18 e 20. A configuração remota atual não foi inspecionada nesta ronda.

| Prioridade e risco | Impacto | Responsável e prova exigida para encerrar |
|---|---|---|
| P1 · INT-01 | Acesso externo ou recuperação sem garantias | Operações e responsável do gabinete devem demonstrar proteção de acesso, custódia separada das chaves, recuperação integral num ambiente autorizado e validação de privacidade. Guardar o relatório sem segredos. |
| P2 · INT-08/10 | A configuração de armazenamento e as migrações locais podem divergir da versão instalada | Engenharia deve reconciliar R2 e Supabase, confirmar versão remota, incluir migrações 0025–0027 e testes na versão aprovada e ensaiar atualização e reversão. |
| P2 · INT-02/07 | Respostas grandes e custo de autenticação sem medição representativa | Integração deve medir concorrência, tamanhos e tempos num Worker de homologação autorizado e testar paginação sem alterar totais. |
| P2 · UX-003/004 | Prazos não confirmados e nomes de cargos antigos podem induzir em erro | Responsável contabilístico deve aprovar exemplos com prazo conhecido, desconhecido e expirado. Validar nomes de cargos separadamente das permissões. |
| P2/P3 · UX-002/007/009/013 | Formulário ainda longo, coluna vazia e alvos pequenos | UX deve demonstrar por teclado e captura que todos os campos são alcançáveis e a barra fixa não encobre erros, incluindo zoom real. |
| P3 · INT-05/06/09/11/12 | Exposição excessiva de nomes, configuração de estilos permissiva, documentação e ciclo de vida de dados incompletos | Rever minimização, política de conteúdo, reatribuição de carteira e procedimento de anonimização. Confirmar retenção com o responsável antes de ativar a purga. |

## Condições do ensaio

Manter a retenção automática desligada. O portal de ensaio usa 60 minutos de inatividade. Validar esse prazo antes de adotar a configuração em produção. A prova de restauro de dados sintéticos não demonstra recuperação do serviço remoto.

## Reversão

1. Em caso de divergência de permissões, perda de dados ou falha ao guardar, interromper o ensaio afetado e registar versão, perfil e passos, sem credenciais.
2. Para reverter apenas a interface v10 no ensaio 8821, a Integração pode repor em conjunto as cópias v9 de app.js e styles.css, conferir os dois hashes v9 e recarregar a página. O servidor e o esquema são os mesmos. Não reiniciar o processo, pois os dados estão em memória.
3. Repetir login, consulta, gravação sintética e regressão. Manter a 8820 fora da comparação por misturar versões.
4. Esta reversão local não cobre a migração 0027 nem o ambiente remoto. Antes de qualquer publicação, exigir cópia restaurável, versão anterior identificada, procedimento testado para o esquema e autorização expressa. Se uma condição falhar, suspender a publicação.
