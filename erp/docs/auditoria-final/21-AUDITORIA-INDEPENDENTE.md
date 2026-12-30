# 21 · Revisão independente da v10 | 20 de dezembro de 2026

**Parecer sobre a prova.** O candidato local é identificável e passou na regressão automática. A cobertura visual da versão final é insuficiente para aceitar o produto inteiro.

## Rastreabilidade

Conferi os 75 ficheiros do manifesto v10 contra o repositório e os dois recursos de interface servidos na porta 8821. Os identificadores SHA-256 coincidiram. A porta 8820 mistura versões e foi excluída. O processo 8821 usa o servidor v9 sem alterações de código entre v9 e v10. O estado é volátil. Ver [candidato](evidencias/testes/candidato.md).

Conferi os quatro registos em [integração v10](evidencias/testes/integracao/v10/). A revisão de integração repetiu a bateria depois das alterações. O desenvolvimento não aprovou as próprias correções.

| Registo | Passaram | O que demonstra |
|---|---:|---|
| npm-check-resumo-v10.txt | 342 | Testes do projeto. Tipos e compilação também concluídos. Quatro testes novos inspecionam o código. |
| ex-seguranca-v10.log | 189 | Permissões, isolamento, privacidade e sessões nos cenários de ensaio |
| ex-migracoes-v10.log | 36 | Migrações e recuperação em cópia sintética |
| ex-fluxos-v10.log | 63 | Passos de sete cenários pela API |
| **Total** | **630** | **Zero falhas e zero bloqueios nestas quatro baterias** |

As versões anteriores, verificações de identidade de ficheiros, logins e medições visuais não foram somadas ao total. Este total mistura testes e passos de cenário. Não mede percentagem de cobertura.

## Onde as provas divergem

- **Autorização.** AF2 recebeu edição pelo cargo. A API recusou a gravação sem permissão. Encerra-se a suspeita de falha de autorização UX-001. A interface de TC e AU continua por confirmar. Fecho mensal também foi reclassificado por estar fora do menu previsto.
- **Títulos.** A revisão da v9 detetou saltos em estados vazios após a primeira correção. Na v10, o desenvolvimento mediu zero saltos nas 18 rotas ensaiadas. A revisão independente só conseguiu entrar nos dois ecrãs públicos.
- **Cliente.** A captura demonstra o resumo com sete campos por corrigir. A barra fixa deixa Guardar visível nas medições do desenvolvimento, mas a página ainda mede cerca de 1094 px para 720 px disponíveis. O pedido de eliminar a rolagem permanece parcialmente atendido.
- **Acesso.** As sete contas funcionaram nos testes de integração. A sessão de navegador expirou e as credenciais guardadas pertenciam à origem 8820. O pedido de acesso cancelado foi respeitado. Não se pode extrapolar as duas sessões de administrador da v9 para a v10.
- **Cobertura.** O inventário 02 representa 36 identificadores lógicos contando s01 a s32, as três variantes de s02 separadamente e duas rotas sem número. Inclui módulos ocultos. A revisão independente da v10 mediu 2 ecrãs públicos, 0 autenticados. Os 18 ensaios do desenvolvimento têm outro método e não entram nessa contagem.

## Adenda ao registo 16

**REV-01 · P3 · Login · aberto.** Submeter o login vazio. O foco vai para Email e os dois campos têm mensagens locais. Falta a lista de erros com ligações que já existe no formulário de cliente. Causa funcional observada na validação local, implementação exata por confirmar. Reutilizar o resumo de UX-014 no formulário de entrada de backoffice/app.js, sem revelar dados de autenticação. Referência de consistência no doc. 04, formulários. Risco de duplicar anúncios. Retestar Tab, leitura dos erros, ligação ao campo e submissão válida. Evidência W4 do doc. 15. Conferir também a duplicação da ligação para saltar ao conteúdo e os três alvos públicos de 18 px como parte da revisão de acessibilidade.

Esta ocorrência acrescenta um item ao corte de 38 da engenharia. As sete correções visuais declaradas continuam sujeitas a revisão autenticada. INT-03 e INT-04 têm confirmação independente.

## Condições de novo parecer

Repetir W5–W9 em sessão autorizada da mesma versão, com cargos sem edição, portal autenticado, zoom real, leitor de ecrã e navegação por teclado. Comparar os sete percursos com pessoas do gabinete, confirmar prazos e comprovar os critérios dos documentos 19 e 20. A ausência destes dados impede aprovação global.
