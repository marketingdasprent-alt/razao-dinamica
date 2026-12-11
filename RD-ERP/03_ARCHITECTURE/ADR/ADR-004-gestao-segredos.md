Estado: Por validar

# ADR-004 Gestão de segredos e cofre de acessos (M04)

Data: 2026-12-09. Autor: A06. Referência: `../TECHNOLOGY_COMPARISON.md` secção 8.

## Contexto

Há dois problemas: (a) segredos de máquina da aplicação (service role, chave Brevo, chaves de integração); (b) credenciais de clientes (Portal das Finanças, Segurança Social Direta, faturação, bancos), hoje num Excel indisponível para análise. O brief pede preferir representação delegada oficial e avaliar soluções existentes antes de implementação própria.

## Decisão proposta

(a) Segredos de máquina em variáveis secretas nativas da plataforma de alojamento, da Supabase e do GitHub Environments, separados por ambiente; rotação documentada; nunca com prefixo `VITE_`.

(b) Credenciais de clientes não ficam na base do ERP:
1. Onde existir representação ou acesso delegado oficial, usar esse mecanismo (a confirmar com contabilista certificado, ver `../INTEGRATION_STRATEGY.md`).
2. As credenciais restantes ficam num gestor de palavras-passe empresarial (Bitwarden Teams 4 USD ou Enterprise 6 USD por utilizador/mês, S21; ou 1Password Business 7,99 EUR, S22), com uma coleção por cliente, MFA e registo de acessos do próprio produto.
3. O ERP guarda só metadados: serviço, tipo de acesso, referência ao item no cofre externo, responsável, data da última rotação, pedidos de acesso e auditoria de quem pediu o quê.

## Alternativas

- Supabase Vault com revelação por RPC (3,65): chave e dados no mesmo fornecedor; quem acede à vista desencriptada vê tudo (S03).
- Encriptação envelope com KMS externo (3,45): exige criptografia própria.
- HashiCorp Vault auto-alojado (2,85): operação desproporcionada.
- Infisical, Bitwarden Secrets Manager, Cloudflare Secrets Store: adequados a segredos de máquina, não a credenciais humanas por cliente.
- pgsodium direto: em descontinuação (S04).

## Consequências

- Um compromisso do ERP não expõe credenciais de clientes.
- Custo por utilizador do gestor de palavras-passe e uma segunda ferramenta para a equipa.
- Sem revelação dentro do ERP; a revelação acontece no cofre externo.
- Se o Luiz exigir cofre interno, preferir encriptação envelope com chave fora da Supabase e revelação com `aal2`, motivo obrigatório e registo, após revisão de segurança dedicada.
