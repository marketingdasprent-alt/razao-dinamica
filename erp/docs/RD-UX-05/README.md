Estado: Confirmado
# RD-UX-05: busca rápida de credenciais
Resumo: painel em O meu trabalho para encontrar acessos por cliente ou serviço, e opção por utilizador que exige a palavra-passe antes de mostrar credenciais. Publicado só em homologação; aprovado pelo PO (Luiz) em 2026-12-15.

## Painel (O meu trabalho)
| Bloco | Comportamento |
|---|---|
| Pesquisa | Cliente ou serviço, sem distinguir acentos nem maiúsculas. Até 8 resultados; o resto abre no cofre. |
| Linha | Cliente, serviço, URL, credencial mascarada e Mostrar credenciais. |
| URL | Só https e sem utilizador ou senha embutidos. Abre noutro separador com `noopener noreferrer`. |
| Revelar | Utilizador e senha lado a lado, sem aumentar a linha (valores longos quebram dentro do campo). Pede a palavra-passe se a opção da conta estiver ligada. Mostra 30 segundos; sair do ecrã ou pesquisar volta a ocultar. |
| Estados | A procurar, sem resultados, erro com nova tentativa, sem permissão. |

## Opção "Exigir palavra-passe para consultar credenciais"
- Onde: Permissões > Utilizadores > Configurar. Só com `equipa.gerir` (Administrador).
- **Valor inicial: ligada** em todas as contas, atuais e novas (migração `0020`). Mantém o que já acontecia.
- A confirmação usa a reautenticação existente: vale 15 minutos na sessão e 5 falhas bloqueiam a conta 15 minutos.
- Desligada: dispensa só a palavra-passe. Permissão do cargo, carteira, limite por hora e auditoria continuam.
- Desligar pede a palavra-passe do Administrador. Voltar a ligar anula as confirmações ainda válidas dessa conta.
- Vale também para a lista de utilizadores do ecrã Cofre de acessos.

## Servidor
| Rota | Regra |
|---|---|
| `POST /api/cofre/procurar` | `cofre.revelar` e carteira. Não lê a cifra nem devolve utilizador ou senha. |
| `POST /api/cofre/revelar` | Igual, com a exigência por conta (`exigirPalavraCofre`). |
| `POST /api/utilizadores/cofre` | `equipa.gerir`; desligar exige reautenticação. |

Auditoria: `cofre.pesquisado` (sem o termo, no máximo uma vez em 5 minutos por pessoa), `acesso.revelado`, `reautenticacao.ok`, `reautenticacao.falhou`, `utilizador.exigencia_cofre`.

## Verificação
- `npm run check`: 205/205 (9 novos em `tests/cofre-busca.test.mjs`), typecheck e build.
- Homologação `ef5fad6a-28ce-46df-99b0-58f5d1a52ca8` (tag `ux05-a7eb5d5`): busca 24/24, RC1 33/33, cargos 32/32, D3/D4 12/12.
- Ajustes pedidos depois: sem avisos no dashboard e credenciais lado a lado. Versão atual `e7d83220` (tag `ux05c-e6cc993`): check 205/205, busca 24/24, RC1 33/33.
- Interface percorrida em ensaio local com dados fictícios, a 1280 e 375 px. Capturas em `screenshots/` (os valores visíveis são fictícios). Na homologação a verificação foi pela API; a interface não foi percorrida com sessão iniciada.
