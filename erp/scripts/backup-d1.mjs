// Exporta a D1 para um .sql datado com checksum e confirma que o ficheiro restaura.
// Uso: node scripts/backup-d1.mjs [--local]   (por omissão, a base remota)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const local = process.argv.includes('--local');
const pasta = new URL('../.local/backups/', import.meta.url);
mkdirSync(pasta, { recursive: true });
const nome = `rd-erp-${local ? 'local' : 'remoto'}-${new Date().toISOString().replace(/[:.]/g, '-')}.sql`;
const ficheiro = new URL(nome, pasta).pathname.replace(/^\/([A-Za-z]:)/, '$1');
execFileSync('npx', ['wrangler', 'd1', 'export', 'rd-erp', local ? '--local' : '--remote', '--output', ficheiro], { stdio: 'inherit', shell: true });
const sql = readFileSync(ficheiro);
writeFileSync(ficheiro + '.sha256', createHash('sha256').update(sql).digest('hex') + '  ' + nome + '\n');

// Teste de restauro: carrega o export numa base vazia e conta linhas por tabela.
const db = new DatabaseSync(':memory:');
db.exec(sql.toString('utf8'));
const tabelas = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name <> 'd1_migrations' ORDER BY name").all();
const contagens = Object.fromEntries(tabelas.map(({ name }) => [name, db.prepare(`SELECT count(*) n FROM "${name}"`).get().n]));
console.log('Restauro verificado:', contagens);
console.log('Ficheiro:', ficheiro);
