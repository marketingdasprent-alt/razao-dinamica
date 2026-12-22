// B07: rotação da CHAVE_COFRE. Recifra todos os segredos da chave antiga para a nova e gera um único SQL.
// Não fala com a Cloudflare: lê um export JSON e escreve o SQL; os valores em claro só existem em memória.
//
// Uso (a partir de erp/), chaves só por variáveis de ambiente (nunca na linha de comandos):
//   1. npx wrangler d1 execute rd-erp --remote --json --command "SELECT acesso, iv, cifra FROM segredos" > .local/segredos-export.json
//   2. CHAVE_ANTIGA=<64 hex> CHAVE_NOVA=<64 hex> node scripts/rodar-chave-cofre.mjs --entrada .local/segredos-export.json --saida .local/rotacao-cofre.sql
//   Procedimento completo (backup, ordem do secret put, verificação): docs/PRODUCTION_GATE.md, B07.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { cifrar, decifrar } from '../worker/cofre.mjs';

const HEX = /^[0-9a-f]{64}$/i;
const q = (v) => "'" + String(v).replace(/'/g, "''") + "'";

// Aceita o formato do wrangler ([{ results: [...] }]) ou um array simples de linhas.
export function linhasDe(json) {
  const d = typeof json === 'string' ? JSON.parse(json) : json;
  const linhas = Array.isArray(d) && d.length && Array.isArray(d[0]?.results) ? d.flatMap((x) => x.results) : d;
  if (!Array.isArray(linhas) || linhas.some((l) => !l || typeof l.acesso !== 'string' || typeof l.iv !== 'string' || typeof l.cifra !== 'string')) throw new Error('Export inválido: esperava linhas com acesso, iv e cifra.');
  return linhas;
}

// Falha por inteiro se um único segredo não decifrar com a chave antiga: nunca gera SQL parcial.
export async function recifrar(linhas, antiga, nova) {
  if (!HEX.test(antiga || '') || !HEX.test(nova || '')) throw new Error('CHAVE_ANTIGA e CHAVE_NOVA têm de ter 64 caracteres hexadecimais.');
  if (antiga.toLowerCase() === nova.toLowerCase()) throw new Error('A chave nova tem de ser diferente da antiga.');
  const velha = { CHAVE_COFRE: antiga }; const nv = { CHAVE_COFRE: nova };
  const updates = []; const falhas = [];
  for (const l of linhas) {
    let valores;
    try { valores = await decifrar(velha, l.acesso, l); } catch { falhas.push(l.acesso); continue; }
    const c = await cifrar(nv, l.acesso, valores);
    // Verificação: a cifra nova decifra para os mesmos valores.
    if (JSON.stringify(await decifrar(nv, l.acesso, c)) !== JSON.stringify(valores)) throw new Error('Verificação falhou em ' + l.acesso);
    // Só atualiza se a linha não mudou desde o export.
    updates.push(`UPDATE segredos SET iv = ${q(c.iv)}, cifra = ${q(c.cifra)}, atualizado_em = ${Date.now()} WHERE acesso = ${q(l.acesso)} AND iv = ${q(l.iv)} AND cifra = ${q(l.cifra)};`);
  }
  if (falhas.length) throw new Error(`${falhas.length} segredos não decifram com a chave antiga (${falhas.slice(0, 5).join(', ')}). Nada foi gerado.`);
  return { total: updates.length, sql: `-- Rotação da CHAVE_COFRE: ${updates.length} segredos. Executar uma vez, logo após "wrangler secret put CHAVE_COFRE".\n${updates.join('\n')}\n` };
}

async function principal() {
  const arg = (n) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : null; };
  const entrada = arg('entrada'); const saida = arg('saida');
  if (!entrada || !saida) { console.error('Uso: CHAVE_ANTIGA=… CHAVE_NOVA=… node scripts/rodar-chave-cofre.mjs --entrada <export.json> --saida <rotacao.sql>'); process.exit(2); }
  const { total, sql } = await recifrar(linhasDe(readFileSync(entrada, 'utf8')), process.env.CHAVE_ANTIGA, process.env.CHAVE_NOVA);
  writeFileSync(saida, sql, { mode: 0o600 });
  console.log(`${total} segredos recifrados e verificados. SQL em ${saida}. Apague o export e o SQL depois de aplicar.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) principal().catch((e) => { console.error(e.message); process.exit(1); });
