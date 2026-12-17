# Auditoria ao vivo da contabilidade (MVP), 17/12/2026

**Onde e como:** ensaio local em http://127.0.0.1:8799, com sessão de administrador (Helena Ensaio). Um navegador automático (Chromium sem janela) percorreu todas as telas e mediu a rolagem da página e dos cartões, o texto cortado, o conteúdo que sai do ecrã e os cartões com espaço vazio. Cada achado foi confirmado depois na captura.

**Capturas:** `screenshots/auditoria-ao-vivo/<tamanho>__<tela>.png`. As medidas em bruto estão em `resultados.json` e `resultados-ficha.json`.

**Cobertura**

| Tamanho | Telas |
|---|---|
| 1440×900, claro | 17 telas, as 8 abas da Ficha, o detalhe da tarefa, o popover e o detalhe da obrigação, e os modais de nova tarefa e de novo pedido |
| 1280×720, claro | As mesmas |
| 1440×900, escuro | Painel, O meu trabalho, Carteira, Mapa e Ficha |
| 390 px (telemóvel) | Painel, O meu trabalho, Carteira, Mapa e Ficha |
| Zoom de 200% (1440×900) | Painel, O meu trabalho, Carteira, Mapa e Ficha |

O portal do cliente fica fora, por decisão do MVP.

## Achados

| # | Prioridade | Tela | Tamanho | Observado (medida) | Ajuste sugerido | Captura |
|---|---|---|---|---|---|---|
| 1 | Alta | O meu trabalho | 1440 e 1280 | A página rola 314 a 326 px. Os cartões "A aguardar resposta" e "Tempo de hoje" ocupam cerca de 275 px cada, só com o estado vazio. O cartão "Tarefas" tem 253 px vazios dentro de 354 px. "Prioridades" rola por dentro (88 a 120 px) e mostra só 4 dos 7 itens. | Cartões vazios compactos (uma linha), a grelha a seguir o conteúdo e não a linha mais alta, e "Prioridades" com a altura livre e sem rolagem própria. | `1440__meu-trabalho.png`, `1280__meu-trabalho.png` |
| 2 | Alta | Ficha › Resumo | 1280 | "Obrigações do mês" rola por dentro (286 px escondidos numa caixa de 142 px). Só se veem cerca de 2,5 obrigações e a terceira aparece cortada a meio. "Atividade recente" (44 px) e "Informações principais" (29 px) também rolam por dentro. O título "Novembro 2026" aparece como "Nove…". | Tirar a altura fixa destes cartões nesta largura, ou mostrar as N primeiras com "Ver todas". | `1280__ficha-resumo.png` |
| 3 | Alta | Painel | 1280 | A tabela do "Mapa de obrigações" rola por dentro (129 px numa caixa de 112 px). Mostra 2 das 5 linhas e os nomes dos clientes ficam cortados ("Café Demonst…"). A 1440 ainda rola 40 a 89 px. | Mostrar as 5 linhas sem rolagem interna, ou reduzir para 3 com "Ver tudo". Dar mais largura à coluna do cliente. | `1280__s03-dashboard.png` |
| 4 | Média | Ficha › Dados | 1280 | A página rola 143 px. | Rever a grelha e o espaço entre cartões nesta altura. | `1280__ficha-dados.png` |
| 5 | Média | Painel, cartão "Obrigações em atraso" | todos | O cartão conta 6 obrigações atrasadas. A tabela tem uma linha por cliente (o estado mais grave) e cada linha junta duas obrigações ("DMR, SS decl."): 3 clientes × 2 = 6. Os números batem certo, mas nada o explica. | Pôr na tabela um título que diga que é uma linha por cliente. | `1440__s03-dashboard.png` |
| 6 | Média | Ficha › Obrigações | 1280 | O calendário lateral rola por dentro (52 px numa caixa de 104 px) e "Atividade" também (44 px). | O mesmo ajuste do #2. | `1280__ficha-obrigacoes.png` |
| 7 | Média | Mapa | 390 px | Os filtros, a legenda e a ajuda ocupam cerca de 700 px antes da tabela, que só começa abaixo da primeira dobra. Os nomes dos clientes ficam cortados. | Recolher a legenda e os filtros num botão "Filtros" no telemóvel. | `390__s08-mapa-mensal.png` |
| 8 | Média | Detalhe da tarefa | 1280 | A página rola 230 px (74 px a 1440). | Verificar se o formulário e o histórico podem ficar lado a lado. | `1280__detalhe-tarefa.png` |
| 9 | Baixa | Novo cliente | 1280 e 1440 | A página rola 269 a 441 px. É um formulário longo, por isso a rolagem é aceitável. Mesmo assim, "Identificação e contactos" tem cerca de 120 px vazios, porque a grelha o estica até à altura do cartão ao lado. | Alinhar os cartões ao topo (`align-items: start`). | `1280__s05-novo-cliente.png` |
| 10 | Baixa | Detalhe da obrigação | 1280 | A página rola 364 px (168 px a 1440). É um formulário longo e a rolagem é aceitável. O cartão "Pedidos de documentos" estica e fica com cerca de 250 px vazios. | `align-items: start` na coluna direita. | `1280__obrigacao-detalhe.png` |
| 11 | Baixa | Ficha › Resumo, "Equipa responsável" | todos | Aparece "Helena Ensaio · Helena Ensaio" quando a contabilista e a técnica são a mesma pessoa. | Mostrar o nome uma vez, com os dois papéis. | `1280__ficha-resumo.png` |
| 12 | Baixa | Gestão documental, Pedidos | 1280 | A tabela vazia rola por dentro 96 px e 16 px. | Retirar a altura mínima da tabela vazia. | `1280__s17-documentos.png` |
| 13 | Decisão | Fecho mensal | todos | O administrador recebe "Sem permissão", porque a tela não está no menu (regra D3). | Decidir se o Fecho mensal entra no MVP. Se entrar, deve ir para o menu "Operação fiscal". | `1440__s14-fecho-mensal.png` |

## Depois dos ajustes (17/12, mesma medição)

Capturas em `screenshots/auditoria-depois/`. Check completo: typecheck, 274/274 testes e build.

| # | Antes | Depois |
|---|---|---|
| 1 | Rola 314 a 326 px. Prioridades rola por dentro e mostra 4 de 7. Cartões vazios com ~275 px. | Duas colunas que empilham por si. Prioridades mostra tudo, sem rolagem própria. Cartões vazios numa linha. A página rola 236 px a 1440 porque agora todo o conteúdo está à vista (antes estava escondido dentro dos cartões). |
| 2 | Obrigações do mês: 286 px escondidos numa caixa de 142 px | Todas as obrigações à vista, sem rolagem interna. A página rola 299 px a 1280. |
| 3 | A tabela do Painel mostra 2 de 5 linhas a 1280 | As 5 linhas à vista, sem rolagem interna |
| 4 | Ficha › Dados rola 143 px a 1280 | Mantido: é conteúdo necessário. A 1440 não rola. |
| 5 | Nada explica 6 contra 3 linhas | Título na tabela: "Clientes com trabalho em aberto, do mais urgente para o menos (5)" |
| 6 | O calendário da Ficha › Obrigações rola por dentro | Sem rolagem interna |
| 7 | Mapa no telemóvel: a legenda ocupa vários blocos | A legenda fica numa faixa horizontal que desliza |
| 8 | O detalhe da tarefa rola 230 px a 1280 | Mantido: é um formulário necessário. O cartão Histórico deixou de esticar. |
| 9 | Novo cliente: ~120 px vazios num cartão | Cartões alinhados ao topo |
| 10 | Detalhe da obrigação: ~250 px vazios em Pedidos | Coluna direita alinhada ao topo |
| 11 | "Helena Ensaio · Helena Ensaio" | O nome aparece uma vez |
| 12 | As tabelas vazias rolam por dentro | Sem rolagem interna |
| 13 | Fecho mensal fora do menu | Por fazer: a tela atual é uma simulação sem servidor (ver nota abaixo) |

**Fecho mensal:** o Luiz aprovou que entre no MVP. A tela atual (`s14-fecho-mensal`) é uma demonstração com dados fixos e não grava nada no servidor. Pô-la no menu mostraria um fecho que não fecha nada. Para entrar a sério precisa de uma API e de uma tabela no worker, de trocar o teste B14 e de ligar a tela aos dados reais.

## Sem problema observado (1440 e 1280)
- **Telas:** Tarefas (lista e quadro), Agenda fiscal, Carteira, Cofre, Registo de horas, Regras fiscais, Permissões, Auditoria e Configurações.
- **Ficha:** as abas Tarefas e horas, Documentos e pedidos, Acessos, Comunicação e Histórico.
- **Mapa:** o popover funciona. A tabela rola na horizontal, o que é esperado com muitas colunas.
- **Geral:** nenhuma tela rola na horizontal e nada sai do ecrã sem ter um contentor que role.
- **Zoom de 200%:** as páginas rolam na vertical, o que é esperado. Não há rolagem horizontal. As abas da Ficha rolam numa faixa própria.

## Pontos em aberto da ronda anterior
- **Painel, 6 atrasadas contra 3 na lista:** não é um defeito. O cartão conta todas as atrasadas (4 da Beatriz e 2 da Helena). A tabela tem uma linha por cliente e cada linha atrasada junta duas obrigações (3 clientes × 2 = 6). A clareza está tratada no achado #5.
- **Filtro "Só em atraso" em Tarefas:** não é um defeito. O filtro está **desligado** (o valor lido é `false`) e a lista mostra as 5 tarefas, com uma marcada "Atrasada". A observação anterior estava errada.
- **Cartões vazios em O meu trabalho:** o conteúdo está certo, porque o ensaio não tem pedidos, acessos nem horas registadas. O problema é de composição e está no achado #1.

## Não verificado
- O tema escuro, os 390 px e o zoom de 200% nas telas secundárias, porque só as 5 principais foram medidas nesses modos.
- Pedidos e Cofre com dados reais, porque o ensaio não tem esses dados.
- A janela flutuante do cronómetro, que tem outra tarefa em curso.
- Os textos marcados como "cortados" em cabeçalhos ("Ações", "Estado", etc.), que são rótulos só para leitor de ecrã e não são um defeito.
