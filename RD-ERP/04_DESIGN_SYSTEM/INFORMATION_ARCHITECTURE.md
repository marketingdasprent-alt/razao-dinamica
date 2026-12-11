Estado: Proposto (estrutura do menu verificada no protótipo em 2026-12-09; agrupamentos e regras de navegação a validar com a equipa do gabinete)

# Arquitetura de informação

Fonte: `PROTOTYPE/app.js`, constantes `NAV`, `EXTRA_PERM`, `SCREENS` e função `shell()` (linhas 116 a 166 e 670 a 690). Ecrãs em `SCREEN_INVENTORY.md`; permissões normativas em `05_SECURITY_COMPLIANCE/ACCESS_CONTROL_MATRIX.md`.

## 1. Duas superfícies separadas

| Superfície | Quem usa | Layout | Entrada |
|---|---|---|---|
| Backoffice (ERP) | Equipa do gabinete: SG, CC, TC, AF, AD, AU | Barra lateral navy de 232 px, barra superior com migalhas, conteúdo | S01 Login com MFA |
| Portal do cliente | Clientes do gabinete: PA e PU | Cabeçalho superior com navegação horizontal, fundo areia, sem barra lateral | Ligação em S01 («É cliente do gabinete?») e entrada própria [Proposta] |

[Facto verificado] O protótipo troca de layout pelo slug em `render()` (`app.js`, linhas 713 a 715): os slugs que casam `/^s0[1-3]-/` são desenhados sem shell, os que casam `/^s(29|3[0-2])-/` usam o layout do portal (`portal()`), o resto usa o shell. Daqui resultam duas incoerências do protótipo [Facto verificado pela leitura do código, não testado no navegador]: S03 (`s03-dashboard`) casa a primeira regra, pelo que é desenhado sem barra lateral (a regra pretendia provavelmente só S01 e S02), e S28 (`s28-portal-dashboard`) não casa a regra do portal, pelo que seria desenhado dentro do shell do backoffice. Não foram corrigidas aqui (o protótipo não se edita nesta tarefa); a IA proposta é a do quadro acima: S03 no backoffice, S28 no portal. [Proposta] Em produção, o portal vive num domínio ou subdomínio próprio, com sessão e autenticação independentes, de modo a que um utilizador do cliente nunca partilhe o contexto de navegação da equipa (ver `05_SECURITY_COMPLIANCE/SECURITY_ARCHITECTURE.md`).

## 2. Perfis

| Código | Perfil | Superfície | Ideia de uso principal |
|---|---|---|---|
| SG | Sócio/Gestor | Backoffice | Visão global, aprova fechos, reabre períodos, aprova acessos temporários |
| CC | Contabilista certificado | Backoffice | Validação e submissão, responsável por clientes da carteira, aprova fechos |
| TC | Técnico de contabilidade | Backoffice | Execução do mapa mensal e tarefas na sua carteira; não vê contratos, honorários nem rentabilidade no menu |
| AF | Administrativo/Financeiro | Backoffice | Honorários, contratos, leads; sem acesso ao cofre de acessos |
| AD | Administrador | Backoffice | Configurações, utilizadores, integrações; cofre só em emergência («break-glass») |
| AU | Auditor só leitura | Backoffice | Leitura e exportação para auditoria |
| PA | Administrador do cliente | Portal | Gere utilizadores do seu cliente, vê documentos, obrigações e conta corrente |
| PU | Utilizador do cliente | Portal | Envia documentos e responde a pedidos; vê o que o PA permitir |

[Facto verificado] O protótipo simula os seis perfis internos com o seletor «Ver como» (só para demonstração). O menu filtra os itens por perfil e um ecrã vedado mostra o estado «Sem permissões».

## 3. Navegação do backoffice

### 3.1 Menu principal (por grupo)

[Facto verificado] `NAV` em `app.js`. Entre parêntesis, os perfis com acesso no protótipo.

| Grupo | Item | Ecrãs | Perfis |
|---|---|---|---|
| Operação | Painel | S03 | Todos |
| | Mapa mensal (contador de atrasos) | S08, S09 | Todos |
| | Calendário fiscal | S10 | Todos |
| | Tarefas | S11, S12, S13 | Todos |
| | Fecho mensal | S14 | Todos |
| Clientes | Clientes | S04, S05, S06 | Todos (S05 só SG, CC, AD) |
| | Cofre de acessos | S07 | SG, CC, TC, AD, AU |
| | Gestão documental | S17 | Todos |
| | Pedidos de documentos (contador de abertos) | S18 | Todos |
| | Leads | S21 | SG, CC, AF, AD, AU |
| Financeiro | Contratos e avenças | S15 | SG, CC, AF, AD, AU |
| | Honorários e cobranças | S16 | SG, CC, AF, AD, AU |
| | Registo de horas | S19 | Todos |
| | Rentabilidade | S20 | SG, CC, AF, AD, AU |
| Gestão | Equipa | S22 | Todos |
| | Permissões | S23 | SG, AD, AU |
| | Relatórios | S24 | Todos |
| | Auditoria | S25 | SG, CC, AD, AU |
| Sistema | Integrações | S26 | SG, AD, AU |
| | Configurações | S27 | Todos (edição só SG e AD) |

Regras:
- Grupos sem nenhum item permitido desaparecem; um item vedado não aparece no menu, mas o endereço direto mostra «Sem permissões» com caminho para pedir acesso temporário (S23).
- Itens de detalhe (S05, S06, S09, S12, S13) não têm entrada própria: ficam sob o item pai e este fica marcado como atual (`aria-current="page"`).
- A ordem reflete a frequência de uso diário [Proposta]: Operação primeiro; Mapa mensal é a segunda entrada e o destino do botão principal do Painel.
- Contadores só onde há ação: atrasos no Mapa mensal e pedidos abertos em Pedidos de documentos.

### 3.2 Elementos transversais

| Elemento | Comportamento |
|---|---|
| Pesquisa global (Ctrl K) | Procura ecrãs e clientes; agrupa resultados |
| Migalhas | `Razão Dinâmica / Clientes / <cliente>`; o último elemento é a página atual |
| Barra superior | Migalhas, seletor «Ver como» (só protótipo), pesquisa, avatar do utilizador |
| Ligações cruzadas | A ficha do cliente (S06) liga ao mapa filtrado por cliente, aos pedidos, honorários, horas e comunicações; os KPIs do Painel ligam ao mapa já filtrado (`?st=at`, `?st=ps`, `?risk=1`) |
| Ecrãs estreitos (até 1100 px) | A barra lateral passa a gaveta aberta por botão de menu |

### 3.3 Hierarquia de conteúdo por ecrã

1. Cabeçalho: título, subtítulo de contexto (período, âmbito), ações principais à direita (a primária em petrol).
2. Barra de ferramentas: pesquisa, filtros e vistas.
3. Conteúdo: tabela, mapa, quadro ou painéis.
4. Detalhe em gaveta ou popover sem sair do contexto (mapa mensal: popover de célula, depois página S09 para o histórico).

## 4. Ficha do cliente (S06): estrutura de separadores

[Facto verificado] 13 separadores: Resumo, Dados gerais, Fiscal, Contactos, Contratos, Obrigações, Tarefas, Documentos, Acessos, Honorários, Horas, Comunicações, Histórico. [Proposta] Resumo concentra o estado do mês de referência e as pendências; separadores financeiros (Contratos, Honorários, Horas) escondem-se para perfis sem permissão em vez de mostrar estado vazio; Acessos mostra metadados e aponta para S07.

## 5. Portal do cliente

[Facto verificado] Navegação do portal: Início (S28), Documentos e pedidos (S29), Obrigações e pagamentos (S30), Honorários (S31), Mensagens (S32).

Princípios [Proposta]:
- Linguagem do cliente: «O que precisamos de si», sem códigos internos de estado (os 10 estados do mapa traduzem-se em frases como «Estamos a preparar», «À espera de documentos seus», «Submetida»).
- Só o que pertence ao cliente autenticado: nenhum ecrã, filtro, pesquisa ou mensagem pode mostrar dados de outro cliente (isolamento total, requisito M14).
- Nunca mostrar notas internas, horas, rentabilidade, nem o cofre de acessos.
- Acção principal em cada ecrã: enviar documento ou responder a pedido.
- Sem faturação no sistema: honorários mostram a conta corrente e remetem para os documentos do software certificado.
- PA vê e gere os utilizadores do seu cliente; PU vê o que o PA permitir (ecrã de gestão por desenhar, decisão 2).

## 6. Mapa do site (resumo)

```mermaid
flowchart TD
  L[S01 Login + MFA] --> BO[Backoffice]
  L --> P[Portal do cliente]
  L --> R[S02 Recuperação]
  BO --> OP[Operação: S03 Painel, S08 Mapa mensal, S09 Detalhe, S10 Calendário, S11 a S13 Tarefas, S14 Fecho]
  BO --> CL[Clientes: S04 Lista, S05 Novo, S06 Ficha, S07 Cofre, S17 Documentos, S18 Pedidos, S21 Leads]
  BO --> FI[Financeiro: S15 Contratos, S16 Honorários, S19 Horas, S20 Rentabilidade]
  BO --> GE[Gestão: S22 Equipa, S23 Permissões, S24 Relatórios, S25 Auditoria]
  BO --> SI[Sistema: S26 Integrações, S27 Configurações]
  P --> P1[S28 Início]
  P --> P2[S29 Documentos]
  P --> P3[S30 Obrigações]
  P --> P4[S31 Honorários]
  P --> P5[S32 Mensagens]
```

## 7. Pontos a confirmar

- [Hipótese] O prefixo de nomes: o briefing chama «Equipa» a S22 e «Permissões» a S23; o protótipo apresenta S22 como equipa e carga e S23 como «Equipa e permissões» (utilizadores, papéis, acessos temporários). Mantém-se a dupla entrada no menu.
- [Hipótese] Agrupamento «Clientes» inclui Leads e Pedidos de documentos; alternativa: Leads em grupo próprio «Comercial». Depende de como a equipa fala do trabalho.

## Decisões pendentes para o Luiz

1. Domínio do portal: subdomínio próprio com autenticação separada (proposta) ou rota dentro da mesma aplicação.
2. Gestão de utilizadores do cliente (PA): ecrã próprio no portal, fora dos 32 ecrãs listados, ou omitir no MVP.
3. Leads e Pedidos de documentos: manter no grupo «Clientes» (protótipo) ou criar o grupo «Comercial».
4. Acesso de TC a Contratos, Honorários e Rentabilidade, e de AF ao Cofre: confirmar contra a matriz de controlo de acessos.
