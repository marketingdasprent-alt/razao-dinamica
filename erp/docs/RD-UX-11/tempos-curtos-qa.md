# Tempos curtos e comandos do cronómetro

18/12/2026. Computador, sem commit nem publicação.

## Alterações

- A migração 0024 copia os registos existentes para uma tabela com segundos reais, positivos, até 12 horas. Mantém identificadores, versões, relações e índices. Não foi aplicada em homologação.
- Finalizar conserva a duração com precisão de milissegundos. Não aumenta períodos curtos para um minuto nem os elimina. Zero continua recusado.
- Registos, totais diários/mensais e Tempo de hoje mostram segundos, incluindo frações. A correção abre com a duração exata em segundos (`24.25s`), evitando perder tempo ao guardar uma nota.
- Aviso explícito no cronómetro e nas vistas de horas: «O tempo das obrigações fica registado por cliente e atividade. A obrigação e o período não são identificados no registo de horas.» Não foi criada ligação à obrigação.
- No computador, o painel expandido reserva uma faixa à direita. Mantém deslocamento interno quando necessário.

## Evidência

- Teste autenticado, relógio real, servidor descartável 8804: guardados exatamente **1,337 segundos**. Inclui pausa, A→B→C→A e novo login. Resultado em cronometro-curto-real.json.
- Teste determinístico: **0,25 segundo** finalizado, persistido e incluído na soma SQL. Também passam alternância A→B→A, pausas, persistência, repetição idempotente e conflito de versão entre janelas.
- Testes de apresentação: 0,25 s; 24 s; 1 min 42 s; 1 min 0,25 s. Confirmam ausência de arredondamento a minutos e presença dos três avisos.
- Interação normal autenticada no 8802 a **1280×720**: Iniciar, Pausar, Retomar, Criar tarefa e Cronometrar no detalhe com painel aberto. Sem cliques forçados ou execução programática dos handlers. Criar tarefa abriu o formulário; foi cancelado sem criar dados. O cronómetro ficou pausado.
- Capturas mostram o aviso junto do cronómetro, o comando Cronometrar fora da sua área e o aviso no Registo de horas.

## Estado do ensaio

O 8802 recebe os ficheiros da interface atualizados, mas o seu processo mantém o servidor e a base em memória anteriores. Não o reiniciei para preservar os registos do QA. A nova gravação foi comprovada na cópia 8804, com migrações atuais. Para disponibilizar a nova regra no 8802 é necessário guardar/exportar os dados de ensaio que se queiram manter e reiniciar esse ensaio; não houve qualquer alteração de produção ou homologação.

Sem testes de sessões de várias horas ou reinício com base persistente nesta ronda.

Verificacao final: npm run check passou (322/322, tipos e build); mais 2/2 testes novos de apresentacao passaram separadamente. node --check backoffice/app.js passou.
