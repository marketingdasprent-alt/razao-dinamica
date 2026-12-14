Estado: Confirmado
# Contexto: ERP Razão Dinâmica
Atualizado: 2026-12-14 · branch `mvp/integracao` na cópia de trabalho

## Objetivo atual
Homologar os oito módulos do MVP com dados exclusivamente sintéticos, sem alterar produção nem a preview real.

## Feito nesta frente
- Agentes A, B, C1, C2 e D integrados; portal usa `pedidos.receberDocumento`.
- Gestão de contas do portal na ficha inclui criar, desativar e repor palavra temporária; sessões invalidadas e alterações auditadas.
- Dez TODO transformados em testes integrados; `npm run check`: 171 aprovados, zero falhas e zero TODO, typecheck e build aprovados.
- Conta de portal fictícia validada no navegador local; pedidos em 375 px e obrigações em 1280 px sem rolagem horizontal; em homologação remota, acesso cruzado entre clientes devolveu 404. Envio pelo navegador e outros percursos visuais pendentes.
- D1 `rd-erp-homolog` migrada até `0016` e preenchida apenas com a semente sintética; após uma primeira tentativa revertida, o SQL foi ordenado e aplicado com sucesso.
- Semente cobre seis perfis da equipa, dois utilizadores do portal, seis clientes, obrigações, tarefas, horas, acessos e pedidos. Um documento sintético foi enviado e recuperado com conteúdo íntegro pela API; duas comunicações fictícias foram criadas.
- `worker/armazenamento.mjs` prepara Supabase Storage privado; a decisão está em `DECISIONS.md` e os passos de painel em `docs/PRODUCAO.md`.

## Em aberto / próximo passo
1. Projeto Supabase `RD-ERP-STORAGE`, plano Free e bucket privado `rd-erp-homolog-docs` de 25 MB confirmados no painel; segredo corrigido e instalado no Worker; upload e download sintéticos confirmados em 2026-12-14.
2. Validar exclusão no fornecedor real e percursos completos de permissões e acesso cruzado; a API negou envio cruzado com 404.
3. Segredos isolados instalados, D1 semeada; não reaplicar a semente. Credenciais fictícias estão em `.local/remoto/homolog-contas.txt`, fora do git.
4. Worker publicado em `https://rd-erp-homolog.marketing-dasprent.workers.dev`; autenticação sem sessão e `noindex` verificados. Upload e descarga reais via Supabase passam; testar percursos completos em desktop e mobile.
5. Atualizar matriz e QA com evidências finais, incluindo pendências de validação fiscal pelo CC.

## Decisões e armadilhas
- Não ativar R2, usar Supabase apenas para objetos, manter Workers + D1; não contratar planos pagos sem autorização.
- A CLI local não listou o projeto Supabase informado pelo Luiz; não usar o projeto `Useauto` nem as suas chaves.
- O adaptador usa segredo apenas no Worker; o segredo contorna RLS e exige bucket privado, projeto isolado e autorização por cliente no Worker.
- A cópia está em `C:/Users/Luiz Denkil/Documents/ChatGPT/RAZAODINAMICA/projeto`; checkout original `C:/dev/razao-dinamica` ainda contém merge interrompido. Não o substituir sem preservar esse estado.
- Nunca copiar `.local` do checkout original ou a D1 da preview real. Regras fiscais dependem de validação do contabilista.
