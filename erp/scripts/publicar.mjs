// Publicar exclusivamente a árvore integrada, em checkout limpo.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
const cwd = fileURLToPath(new URL('../', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd, encoding:'utf8' }).trim();
const sha = git('rev-parse', 'HEAD');
const branch = git('branch', '--show-current');
if (branch && branch !== 'main') throw Error('A publicação exige main ou o commit integrado em modo destacado.');
if (!/github[.]com[:/]marketingdasprent-alt[/]razao-dinamica(?:[.]git)?$/i.test(git('remote','get-url','origin'))) throw Error('Origem inesperada.');
if (git('status','--porcelain','-uall') || git('ls-files','--others','--ignored','--exclude-standard','backoffice','worker')) throw Error('Existem alterações locais ou ficheiros adicionais.');
if (git('ls-remote','origin','refs/heads/main').split(/\s/)[0] !== sha) throw Error('O commit diverge da main remota.');
const config = readFileSync(new URL('../wrangler.jsonc',import.meta.url),'utf8');
if (!config.includes('"name": "rd-erp"') || !config.includes('"pattern": "app.razaodinamica.pt"') || !config.includes('"database_name": "rd-erp"')) throw Error('Destino inesperado.');
const args = ['deploy','--config','wrangler.jsonc','--message','main-'+sha];
if (process.platform === 'win32') execFileSync('cmd.exe',['/d','/c','wrangler.cmd',...args],{cwd,stdio:'inherit'});
else execFileSync('wrangler',args,{cwd,stdio:'inherit'});
