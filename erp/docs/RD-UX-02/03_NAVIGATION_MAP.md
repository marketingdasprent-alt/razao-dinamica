Estado: Proposto
# Mapa de navegação
Referência para validar menus, ligações profundas e fluxos que cruzam áreas.

## Passo 3: Mapear pontos de entrada e regresso
**O que é:** Definir onde cada destino aparece e que contexto acompanha a navegação.  
**Entrega:** Estrutura e matriz de ligações.  
**Pronto quando:** O percurso pode começar no painel, numa pesquisa ou numa ficha e regressar com contexto.

| Grupo | Destinos e rotas preservadas |
|---|---|
| Espaço de trabalho | Painel S03; O meu trabalho como agregador; Tarefas S11/S12 com detalhe S13; Agenda na rota S10. |
| Operação fiscal | Mapa mensal S08 com detalhe S09; Fecho mensal S14. |
| Clientes | Carteira S04, assistente S05, ficha S06, cofre S07, arquivo S17, pedidos S18, leads S21. |
| Financeiro | Contratos S15, honorários S16, horas S19, rentabilidade S20. |
| Gestão do gabinete | Equipa S22, permissões S23, relatórios S24, auditoria S25, integrações S26, definições e motor S27. |
| Entrada e portal | Login e MFA S01, recuperação S02, portal S28 a S32 com cinco destinos próprios. |
| Recursos de referência | Índices, estados e componentes nas rotas auxiliares existentes. |

| Origem → destino | Contexto a transportar | Regresso |
|---|---|---|
| Painel → Mapa | Período e indicador seleccionado, como estado, risco ou prazos próximos. | Breadcrumb Painel. |
| Mapa → painel rápido → detalhe | Cliente, tipo, período, estado seleccionado, pesquisa, responsável, regime e colunas. | Repor URL, foco e posição da matriz quando disponível. |
| Detalhe → ficha | Cliente, período e filtros do mapa. | Voltar ao mapa com os mesmos parâmetros. |
| Carteira → ficha | Cliente escolhido e contexto da carteira onde existir. | Repor pesquisa e filtros da carteira. |
| Ficha → tarefa/documento/pedido | Cliente e destino; obrigação quando a relação estiver registada. | Ficha no grupo de origem. |
| Agenda → Mapa | Período e prazo/tipo onde disponível. | Regressar à agenda sem duplicar a fonte de prazos. |
| Honorários → ficha | Cliente e contexto financeiro. | Lista filtrada de honorários. |
| Controlo «Ver como» | Utilizador de ensaio e permissões do perfil. | Revalidar destino, resultados e indicadores para o novo perfil. |
| Ctrl+K → entidade ou módulo | Categoria do resultado e identificador autorizado. | Fechar pelo Escape, devolver o foco e manter URL de destino. |

A abertura de novas rotas por endereço antigo permanece como critério de regressão. A ligação pública ao portal mantém o estado de demonstração até existir autenticação real.
