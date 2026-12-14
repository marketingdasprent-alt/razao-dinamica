// Documentos dos clientes: o ficheiro vai para o R2 (env.DOCS) e é separado pelo nome (documentos-nome.mjs).
import { Falha, aleatorio, hex } from './util.mjs';
import { auditar } from './auth.mjs';
import { podeLer } from './clientes.mjs';
import { classificar } from './documentos-nome.mjs';

const ESCRITA = ['SG', 'AD', 'AF', 'CC', 'TC']; // o auditor (AU) só consulta
export const MAXIMO = 15 * 1024 * 1024;
// Extensão -> [tipo MIME, assinatura inicial esperada]. A assinatura evita um .pdf que é outra coisa.
const FORMATOS = {
  pdf: ['application/pdf', [0x25, 0x50, 0x44, 0x46]], png: ['image/png', [0x89, 0x50, 0x4e, 0x47]],
  jpg: ['image/jpeg', [0xff, 0xd8, 0xff]], jpeg: ['image/jpeg', [0xff, 0xd8, 0xff]],
  xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', [0x50, 0x4b]],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', [0x50, 0x4b]],
  xls: ['application/vnd.ms-excel', [0xd0, 0xcf, 0x11, 0xe0]], csv: ['text/csv', null], xml: ['application/xml', null],
};

async function carteira(db, sessao) {
  const { results } = await db.prepare('SELECT id, nome, nif, cc, tc FROM clientes').all();
  return results.filter((c) => podeLer(sessao.perfil, sessao.id, c));
}

export const paraFront = (d) => ({
  id: d.id, client: d.cliente, name: d.nome, kind: d.tipo, pasta: d.pasta, mes: d.mes, trimestre: d.trimestre, ano: d.ano,
  period: d.mes ? String(d.mes).padStart(2, '0') + '/' + d.ano : d.trimestre ? d.trimestre + '.º T ' + d.ano : String(d.ano),
  size: d.tamanho, by: d.criado_por, at: d.criado_em, status: 'Recebido',
});

// Prévia sem gravar: diz para onde vai cada nome.
export async function classificarNomes(db, sessao, nomes) {
  if (!Array.isArray(nomes) || nomes.length > 100) throw new Falha(422, 'Indique até 100 ficheiros.');
  const cli = await carteira(db, sessao);
  return nomes.map((n) => ({ nome: String(n), ...classificar(String(n), cli) }));
}

export async function carregar(db, env, sessao, nomeCodificado, corpo) {
  if (!ESCRITA.includes(sessao.perfil)) throw new Falha(403, 'O perfil só consulta documentos.');
  if (!env.DOCS) throw new Falha(503, 'Armazenamento de documentos indisponível.');
  let nome; try { nome = decodeURIComponent(nomeCodificado || ''); } catch { nome = ''; }
  nome = nome.replace(/[\\/\0]/g, '').trim();
  if (!nome || nome.length > 160) throw new Falha(422, 'Nome de ficheiro inválido.');
  const ext = (nome.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase();
  const formato = FORMATOS[ext];
  if (!formato) throw new Falha(415, 'Formato não aceite. Use PDF, imagem, Excel, Word, CSV ou XML.');
  const bytes = new Uint8Array(corpo);
  if (!bytes.length) throw new Falha(422, 'Ficheiro vazio.');
  if (bytes.length > MAXIMO) throw new Falha(413, 'Ficheiro acima de 15 MB.');
  if (formato[1] && !formato[1].every((b, i) => bytes[i] === b)) throw new Falha(415, 'O conteúdo não corresponde à extensão do ficheiro.');
  const r = classificar(nome, await carteira(db, sessao));
  if (r.erro) throw new Falha(422, r.erro);
  const cli = await db.prepare('SELECT cc, tc FROM clientes WHERE id = ?').bind(r.cliente).first();
  if (sessao.perfil === 'TC' && cli.tc !== sessao.id) throw new Falha(403, 'Cliente fora da sua carteira.');
  const sha = hex(await crypto.subtle.digest('SHA-256', bytes));
  const repetido = await db.prepare('SELECT id FROM documentos WHERE cliente = ? AND sha256 = ?').bind(r.cliente, sha).first();
  if (repetido) throw new Falha(409, 'Este ficheiro já foi carregado para o cliente.');
  const id = 'd_' + aleatorio(10);
  const chave = `${r.cliente}/${r.ano}/${id}.${ext}`;
  await env.DOCS.put(chave, bytes, { httpMetadata: { contentType: formato[0] } });
  try {
    await db.prepare(`INSERT INTO documentos (id,cliente,nome,tipo,pasta,mes,trimestre,ano,tamanho,mime,sha256,chave,criado_por,criado_em) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(id, r.cliente, nome, r.rotulo, r.pasta, r.mes, r.trimestre, r.ano, bytes.length, formato[0], sha, chave, sessao.id, Date.now()).run();
  } catch (e) { await env.DOCS.delete(chave); throw e; } // sem registo, o ficheiro não fica órfão
  await auditar(db, sessao.id, 'documento.carregado', 'documento', id, { cliente: r.cliente, tipo: r.rotulo });
  return paraFront(await db.prepare('SELECT * FROM documentos WHERE id = ?').bind(id).first());
}

export async function listar(db, sessao) {
  const ids = new Set((await carteira(db, sessao)).map((c) => c.id));
  const { results } = await db.prepare('SELECT * FROM documentos ORDER BY criado_em DESC LIMIT 2000').all();
  return results.filter((d) => ids.has(d.cliente)).map(paraFront);
}

export async function descarregar(db, env, sessao, id) {
  const d = await db.prepare('SELECT d.*, c.cc, c.tc FROM documentos d JOIN clientes c ON c.id = d.cliente WHERE d.id = ?').bind(String(id || '')).first();
  if (!d || !podeLer(sessao.perfil, sessao.id, d)) throw new Falha(404, 'Documento indisponível.');
  const obj = env.DOCS && await env.DOCS.get(d.chave);
  if (!obj) throw new Falha(404, 'Ficheiro indisponível.');
  await auditar(db, sessao.id, 'documento.descarregado', 'documento', d.id);
  // Sempre como anexo: o navegador não executa o conteúdo na origem da aplicação.
  return new Response(obj.body, { headers: { 'Content-Type': d.mime, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(d.nome)}`, 'Cache-Control': 'no-store' } });
}
