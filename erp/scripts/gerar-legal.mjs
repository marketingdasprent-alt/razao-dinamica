// Gera backoffice/legal-data.js a partir de docs/legal/*.md (fonte única dos textos legais).
// Correr depois de editar qualquer minuta: node scripts/gerar-legal.mjs
import { readFile, writeFile } from 'node:fs/promises';

const DOCS = [
  ['politica-privacidade-equipa', 'Privacidade: equipa'],
  ['politica-privacidade-clientes', 'Privacidade: clientes'],
  ['termos-uso-internos', 'Termos de uso interno'],
  ['registo-atividades-tratamento', 'Registo de tratamentos'],
  ['avaliacao-impacto-simplificada', 'Avaliação de impacto'],
  ['subcontratantes', 'Subcontratantes'],
  ['conservacao-e-direitos', 'Conservação e direitos'],
  ['incidentes', 'Incidentes'],
];

const lista = [];
for (const [id, titulo] of DOCS) {
  const md = await readFile(new URL(`../docs/legal/${id}.md`, import.meta.url), 'utf8');
  lista.push({ id, titulo, md: md.replace(/\r\n/g, '\n') });
}
const saida = '// Ficheiro gerado por scripts/gerar-legal.mjs. Não editar à mão.\nwindow.LEGAL_DOCS = ' + JSON.stringify(lista) + ';\n';
await writeFile(new URL('../backoffice/legal-data.js', import.meta.url), saida);
console.log('legal-data.js: ' + lista.length + ' documentos');
