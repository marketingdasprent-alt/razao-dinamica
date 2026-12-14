Estado: Confirmado
# Contexto: ERP Razão Dinâmica
Atualizado: 2026-12-14 · branch `mvp/integracao` na cópia de trabalho

## Objetivo atual
Homologar os oito módulos do MVP com dados exclusivamente sintéticos, sem alterar produção nem a preview real.

## Feito nesta frente
- Agentes A, B, C1, C2 e D integrados; portal usa `pedidos.receberDocumento`.
- Gestão de contas do portal na ficha inclui criar, desativar e repor palavra temporária; sessões invalidadas e alterações auditadas.
- Dez TODO transformados em testes integrados; `npm run check`: 168 aprovados, zero falhas e zero TODO, typecheck e build aprovados.
- Conta de portal fictícia validada no navegador local; pedidos em 375 px e obrigações em 1280 px sem rolagem horizontal. Upload real e outros percursos visuais pendentes.
- D1 `rd-erp-homolog` confirmada vazia e migrada até `0016`, sem dados de clientes.
- Semente cobre seis perfis da equipa, dois utilizadores do portal, seis clientes, obrigações, tarefas, horas, acessos, pedidos e documento sintético. Objetos são gerados separadamente para o bucket privado.
- `worker/armazenamento.mjs` prepara Supabase Storage privado; a decisão está em `DECISIONS.md` e os passos de painel em `docs/PRODUCAO.md`.

## Em aberto / próximo passo
1. Criar ou identificar projeto Supabase dedicado e bucket privado, conferir plano e custo, obter Project URL e configurar segredo backend exclusivo no Worker.
2. Verificar acesso privado e autorização, upload, download, exclusão e acesso cruzado contra o fornecedor real.
3. Gerar segredos isolados, semear apenas a D1 de homologação e carregar objetos sintéticos no bucket; não reaplicar a semente sobre contas existentes.
4. Publicar `rd-erp-homolog`, testar percursos completos em desktop e mobile e fornecer URL e contas fictícias ao Luiz.
5. Atualizar matriz e QA com evidências finais, incluindo pendências de validação fiscal pelo CC.

## Decisões e armadilhas
- Não ativar R2, usar Supabase apenas para objetos, manter Workers + D1; não contratar planos pagos sem autorização.
- O acesso identificado na conta Supabase encontrou apenas projeto de outro sistema, `Useauto`; não misturar projetos nem utilizar as respetivas chaves.
- O adaptador usa segredo apenas no Worker; o segredo contorna RLS e exige bucket privado, projeto isolado e autorização por cliente no Worker.
- A cópia está em `C:/Users/Luiz Denkil/Documents/ChatGPT/RAZAODINAMICA/projeto`; checkout original `C:/dev/razao-dinamica` ainda contém merge interrompido. Não o substituir sem preservar esse estado.
- Nunca copiar `.local` do checkout original ou a D1 da preview real. Regras fiscais dependem de validação do contabilista.
