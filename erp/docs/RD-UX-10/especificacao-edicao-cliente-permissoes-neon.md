# Especificação: Editar cliente, Utilizadores e permissões, neon, Auditoria, "Como funciona"

Origem: pedido do Luiz (capturas Editar cliente, menu lateral Permissões, paginação). Para o DEV implementar; UX QA valida.

## 1. Editar cliente: compactar sem scroll
- Objetivo: caber em 1440×900 sem rolar a página (só o formulário compacto, botão Guardar sempre visível: barra fixa no fundo do cartão).
- Mover as "Obrigações adicionais" (Operações intracomunitárias, Imposto do selo, Pagamentos a não residentes) para a **mesma linha do "Primeiro mês a tratar"**, à direita dele:

```
[ Primeiro mês a tratar* ] [ ☐ Op. intracomunitárias ? ] [ ☐ Imposto do selo ? ] [ ☐ Pag. a não residentes ? ]
  Antecipar cria obrigações em falta. Adiar não apaga as existentes.   (texto 12 px, 1 linha)
```
- Campos em grelha de 3 colunas (cartão do meio) com altura de campo 36 px, rótulo acima (12/500), gap 12; o "?" de ajuda passa para dentro do rótulo (ícone 14 px) em vez de botão redondo ao lado do campo (poupa ~30% de largura e alinha os campos).
- Cartões "Morada e sítio web" e "Detalhes da empresa": mesma altura de campos, sem espaço morto por baixo.

## 2. Ativar/Inativar cliente
- No cabeçalho da Ficha e em Editar: interruptor "Cliente ativo" (toggle neon verde ativo, cinzento inativo) em vez do campo "Estado" solto.
- Inativar pede confirmação com motivo (opcional) e data. **Nunca excluir:** o botão "Excluir" não existe; só "Inativar". Cliente inativo fica em armazenamento, só leitura, mantém histórico, horas, obrigações e documentos para consulta e auditoria.
- Lista de clientes (Carteira): separadores **Ativos | Inativos** com contadores. Inativos fora de mapa, painel e geração de obrigações, mas pesquisáveis, com selo "Inativo" cinzento.
- Reativar: ação disponível a SG/AD, registada na Auditoria.

## 3. Menu "Permissões" → "Utilizadores e permissões"
- Renomear o item do menu lateral, o título da página e a ajuda ("Como funciona").
- Contas desativadas vão para uma nova aba **Desativadas** (ao lado de Ativas), com contador, data e quem desativou. Reativar disponível a SG/AD.
- Mesma lógica para **Empresas** (separadores Ativas | Desativadas) quando aplicável à listagem de empresas.

## 4. Seleção "brilhante / neon"
Tokens (escuro e claro, com contraste AA):
- `--neon-ok: #22f3a1; --neon-info: #3db8ff; --neon-warn: #ffc83d; --neon-danger: #ff4d6d;`
- Item selecionado (menu lateral, aba ativa, filtro/pílula ativo, linha selecionada): fundo translúcido da cor + contorno 1 px da cor + `box-shadow: 0 0 0 1px var(--c), 0 0 12px color-mix(in srgb, var(--c) 55%, transparent)`; texto claro.
- Checkbox/radio/toggle marcados: preenchimento neon + brilho suave (halo 8 px). Desmarcado: contorno visível (≥3:1).
- LED de estado (pontinho 8 px com halo): verde=ok, amarelo=atenção, vermelho=atraso, azul=em curso; animação lenta de pulso (2.4 s) **só em estados que exigem atenção**; respeitar `prefers-reduced-motion` (sem animação).
- Moderação: um só elemento brilhante por grupo (o ativo), para não cansar; no tema claro reduzir o halo (opacidade 30%).
- Botões de paginação (captura 3): ativo/hover com contorno neon, desativado a 40%.

## 5. Auditoria visível ao administrador
- Novo cartão **"Atividade do sistema"** no Painel e em "O meu trabalho" (só SG/AD/AU): últimos 6 eventos (quem, ação, objeto, hora relativa) com LED por tipo (criar/alterar/inativar/acesso/erro), atualização automática 30 s, link "Abrir auditoria".
- Filtros rápidos no cartão: Tudo | Acessos | Alterações | Alertas.
- Sem dados sensíveis (sem passwords, sem conteúdo de notas privadas).

## 6. Painéis "Como funciona"
Problema: sem estilização e mostram tarefas/clientes (conteúdo da página por baixo ou dados).
- Painel lateral (drawer 420 px, cartão com título, ícone, secções "Para que serve", "Como usar" (passos numerados), "Dicas", "Atalhos"), fundo opaco, sombra, fecha com Esc e "×".
- Mostrar **só texto de ajuda da página atual**; nunca listas reais de tarefas/clientes (isso é conteúdo de dados, não ajuda). Se hoje aparecem, é fuga de render: o contentor da ajuda deve substituir a vista, não ser anexado.
- Estilo igual aos cartões do produto (raio 12, borda 1 px, tipografia 16/600 título, 14/400 corpo).

## Aceitação
1280×720 e 1440×900, claro e escuro: Editar cliente sem scroll vertical da página; Guardar visível; cliente inativado não aparece em Excluir (inexistente) e continua pesquisável; abas Desativadas funcionam e contam; neon legível (contraste AA) e sem animação com reduced-motion; "Como funciona" sem dados reais de tarefas/clientes.
