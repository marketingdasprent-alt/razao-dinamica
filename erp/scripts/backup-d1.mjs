// Exporta a D1 para um .sql datado com checksum e confirma que o ficheiro restaura.
// Uso: node scripts/backup-d1.mjs [--local] [--base rd-erp] [--cifrar]   (por omissão, a base remota rd-erp)
//   --cifrar: com RD_CHAVE_BACKUP (64 hex, guardada fora do portátil) grava .sql.enc (AES-256-GCM) e apaga o .sql em claro.
// Restauro de um backup cifrado (só local, nunca toca na Cloudflare):
//   RD_CHAVE_BACKUP=<64 hex> node scripts/backup-d1.mjs --decifrar <ficheiro.sql.enc> --saida <ficheiro.sql>
// Procedimento B08 (separação preview/homologação/produção): docs/PRODUCTION_GATE.md.
import { execFileSync } from 'node:child_process';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';

const MAGIA = Buffer.from('RDB1');
const chaveDe = (hex) => { if (!/^[0-9a-f]{64}$/i.test(hex || '')) throw new Error('RD_CHAVE_BACKUP tem de ter 64 caracteres hexadecimais.'); return Buffer.from(hex, 'hex'); };

// Formato: RDB1 | iv (12) | etiqueta (16) | cifra. A etiqueta GCM deteta qualquer alteração do ficheiro.
export function cifrarBackup(dados, hex) {
  const iv = randomBytes(12); const c = createCipheriv('aes-256-gcm', chaveDe(hex), iv);
  const corpo = Buffer.concat([c.update(dados), c.final()]);
  return Buffer.concat([MAGIA, iv, c.getAuthTag(), corpo]);
}
export function decifrarBackup(buf, hex) {
  if (!buf.subarray(0, 4).equals(MAGIA)) throw new Error('Ficheiro não é um backup cifrado RDB1.');
  const d = createDecipheriv('aes-256-gcm', chaveDe(hex), buf.subarray(4, 16));
  d.setAuthTag(buf.subarray(16, 32));
  return Buffer.concat([d.update(buf.subarray(32)), d.final()]);
}

// Teste de restauro: carrega o export numa base vazia e conta linhas por tabela.
export function testarRestauro(sql) {
  const db = new DatabaseSync(':memory:');
  // A ordem das tabelas num export não é pai -> filho: carrega sem verificar chaves estrangeiras e verifica no fim,
  // por isso um backup com linhas órfãs reais continua a ser recusado.
  db.exec('PRAGMA foreign_keys = OFF');
  db.exec(sql.toString('utf8'));
  const orfaos = db.prepare('PRAGMA foreign_key_check').all();
  if (orfaos.length) throw new Error(`Backup com ${orfaos.length} linha(s) órfã(s) (FOREIGN KEY), por exemplo em ${orfaos[0].table} -> ${orfaos[0].parent}.`);
  const tabelas = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name <> 'd1_migrations' ORDER BY name").all();
  return Object.fromEntries(tabelas.map(({ name }) => [name, db.prepare(`SELECT count(*) n FROM "${name}"`).get().n]));
}

const sha = (b) => createHash('sha256').update(b).digest('hex');

function principal() {
  const arg = (n) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : null; };
  if (process.argv.includes('--decifrar')) {
    const sql = decifrarBackup(readFileSync(arg('decifrar')), process.env.RD_CHAVE_BACKUP);
    const saida = arg('saida'); if (saida) writeFileSync(saida, sql, { mode: 0o600 });
    console.log('Restauro verificado:', testarRestauro(sql));
    return;
  }
  const local = process.argv.includes('--local'); const base = arg('base') || 'rd-erp';
  const cifrar = process.argv.includes('--cifrar');
  if (cifrar) chaveDe(process.env.RD_CHAVE_BACKUP); // falha antes de exportar
  const pasta = new URL('../.local/backups/', import.meta.url);
  mkdirSync(pasta, { recursive: true });
  const nome = `${base}-${local ? 'local' : 'remoto'}-${new Date().toISOString().replace(/[:.]/g, '-')}.sql`;
  const ficheiro = new URL(nome, pasta).pathname.replace(/^\/([A-Za-z]:)/, '$1');
  execFileSync('npx', ['wrangler', 'd1', 'export', base, local ? '--local' : '--remote', '--output', ficheiro], { stdio: 'inherit', shell: true });
  const sql = readFileSync(ficheiro);
  console.log('Restauro verificado:', testarRestauro(sql));
  if (cifrar) {
    const enc = cifrarBackup(sql, process.env.RD_CHAVE_BACKUP);
    if (!decifrarBackup(enc, process.env.RD_CHAVE_BACKUP).equals(sql)) throw new Error('Verificação da cifra falhou.');
    writeFileSync(ficheiro + '.enc', enc, { mode: 0o600 });
    writeFileSync(ficheiro + '.enc.sha256', sha(enc) + '  ' + nome + '.enc\n');
    unlinkSync(ficheiro);
    console.log('Ficheiro cifrado:', ficheiro + '.enc');
  } else {
    writeFileSync(ficheiro + '.sha256', sha(sql) + '  ' + nome + '\n');
    console.log('Ficheiro (em claro, guardar cifrado):', ficheiro);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { principal(); } catch (e) { console.error(e.message); process.exit(1); }
}
