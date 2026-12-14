// Gera o SQL do primeiro utilizador (palavra-passe temporária). Uso:
//   RD_PEPPER=... node scripts/criar-admin.mjs email "Nome" AD > .local/admin.sql
//   npx wrangler d1 execute rd-erp --local --file .local/admin.sql   (--remote em produção)
// A palavra-passe temporária é impressa no stderr e tem de ser alterada no primeiro acesso.
import { randomBytes } from 'node:crypto';
import { aleatorio, derivar, ITERACOES } from '../worker/util.mjs';

const [email, nome, perfil = 'AD'] = process.argv.slice(2);
const pepper = process.env.RD_PEPPER;
if (!email || !nome || !pepper) { console.error('Uso: RD_PEPPER=... node scripts/criar-admin.mjs email "Nome" [perfil]'); process.exit(1); }
const palavra = randomBytes(12).toString('base64url') + '9a';
const sal = aleatorio(16); const hash = await derivar(palavra, sal, pepper);
const q = (s) => "'" + String(s).replaceAll("'", "''") + "'";
console.log(`INSERT INTO utilizadores (id,email,nome,perfil,sal,hash,iteracoes,deve_mudar_pw,criado_em) VALUES (${q('u_' + aleatorio(8))},${q(email.toLowerCase())},${q(nome)},${q(perfil)},${q(sal)},${q(hash)},${ITERACOES},1,${Date.now()});`);
console.error('Palavra-passe temporária: ' + palavra);
