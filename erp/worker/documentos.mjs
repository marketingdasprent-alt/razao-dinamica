// Documentos dos clientes: o ficheiro vai para o R2 (env.DOCS) e é separado pelo nome (documentos-nome.mjs).
import { Falha, aleatorio, hex } from './util.mjs';
import { auditar } from './auth.mjs';
import { podeLer } from './clientes.mjs';
import { exigir } from './permissoes.mjs';
import { classificar } from './documentos-nome.mjs';
import { armazenamento } from './armazenamento.mjs';

export const MAXIMO = 15 * 1024 * 1024;
// Extensão -> [tipo MIME, assinatura inicial esperada]. A assinatura evita um .pdf que é outra coisa.
export const FORMATOS = {
  pdf: ['application/pdf', [0x25, 0x50, 0x44, 0x46]], png: ['image/png', [0x89, 0x50, 0x4e, 0x47]],
  jpg: ['image/jpeg', [0xff, 0xd8, 0xff]], jpeg: ['image/jpeg', [0xff, 0xd8, 0xff]],
  xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', [0x50, 0x4b]],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', [0x50, 0x4b]],
  xls: ['application/vnd.ms-excel', [0xd0, 0xcf, 0x11, 0xe0]], csv: ['text/csv', null], xml: ['application/xml', null],
};

export async function carteira(db, sessao) {
  const { results } = await db.prepare('SELECT id, nome, nif, cc, tc FROM clientes').all();
  return results.filter((c) => podeLer(sessao, c));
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

// Sem o binding R2 (conta sem R2 ativo) falha cedo e com mensagem clara.
export function semArmazenamento(env) {
  armazenamento(env);
}
export const decodificarNome = (v) => { try { return decodeURIComponent(v || ''); } catch { return ''; } };

// Nome e conteúdo do ficheiro: devolve { nome, ext, formato, bytes }.
export function validarFicheiro(nomeBruto, corpo) {
  const nome = String(nomeBruto ?? '').replace(/[\\/\x00-\x1f\x7f]/g, '').trim();
  if (!nome || nome.length > 160) throw new Falha(422, 'Nome de ficheiro inválido.');
  const ext = (nome.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase();
  const formato = FORMATOS[ext];
  if (!formato) throw new Falha(415, 'Formato não aceite. Use PDF, imagem, Excel, Word, CSV ou XML.');
  const bytes = new Uint8Array(corpo);
  if (!bytes.length) throw new Falha(422, 'Ficheiro vazio.');
  if (bytes.length > MAXIMO) throw new Falha(413, 'Ficheiro acima de 15 MB.');
  if (formato[1] && !formato[1].every((b, i) => bytes[i] === b)) throw new Falha(415, 'O conteúdo não corresponde à extensão do ficheiro.');
  return { nome, ext, formato, bytes };
}

// Grava no R2 e na D1. `junto(id)` devolve instruções D1 da mesma transação (ex.: ligar a um pedido).
export async function guardar(db, env, { f, r, criadoPor, junto }) {
  semArmazenamento(env);
  const sha = hex(await crypto.subtle.digest('SHA-256', f.bytes));
  const repetido = await db.prepare('SELECT id FROM documentos WHERE cliente = ? AND sha256 = ?').bind(r.cliente, sha).first();
  if (repetido) throw new Falha(409, 'Este ficheiro já foi carregado para o cliente.');
  const id = 'd_' + aleatorio(10);
  const chave = `${r.cliente}/${r.ano}/${id}.${f.ext}`;
  await armazenamento(env).put(chave, f.bytes, { httpMetadata: { contentType: f.formato[0] } });
  const inserir = db.prepare(`INSERT INTO documentos (id,cliente,nome,tipo,pasta,mes,trimestre,ano,tamanho,mime,sha256,chave,criado_por,criado_em) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(id, r.cliente, f.nome, r.rotulo, r.pasta, r.mes, r.trimestre, r.ano, f.bytes.length, f.formato[0], sha, chave, criadoPor, Date.now());
  try {
    if (junto) await db.batch([inserir, ...junto(id)]); else await inserir.run();
  } catch (e) {
    try { await armazenamento(env).delete(chave); } catch { console.error('Falha na limpeza de documento após erro na base de dados.', id, chave); }
    throw e;
  }
  return id;
}

export async function carregar(db, env, sessao, nomeCodificado, corpo) {
  exigir(sessao, 'documentos.criar', 'O seu cargo só consulta documentos.');
  semArmazenamento(env);
  const f = validarFicheiro(decodificarNome(nomeCodificado), corpo);
  const r = classificar(f.nome, await carteira(db, sessao));
  if (r.erro) throw new Falha(422, r.erro);
  const id = await guardar(db, env, { f, r, criadoPor: sessao.id });
  await auditar(db, sessao.id, 'documento.carregado', 'documento', id, { cliente: r.cliente, tipo: r.rotulo });
  return paraFront(await db.prepare('SELECT * FROM documentos WHERE id = ?').bind(id).first());
}

export async function listar(db, sessao) {
  const ids = new Set((await carteira(db, sessao)).map((c) => c.id));
  const { results } = await db.prepare('SELECT * FROM documentos ORDER BY criado_em DESC LIMIT 2000').all();
  return results.filter((d) => ids.has(d.cliente)).map(paraFront);
}

// Pré-visualização (F-K): só PDF e imagens simples, com isolamento (sandbox) e sem deixar o navegador adivinhar o tipo.
const PREVISUALIZAVEIS = { 'application/pdf': /\.pdf$/i, 'image/png': /\.png$/i, 'image/jpeg': /\.jpe?g$/i };
export async function descarregar(db, env, sessao, id, inline = false) {
  const d = await db.prepare('SELECT d.*, c.cc, c.tc FROM documentos d JOIN clientes c ON c.id = d.cliente WHERE d.id = ?').bind(String(id || '')).first();
  if (!d || !podeLer(sessao, d)) throw new Falha(404, 'Documento indisponível.');
  semArmazenamento(env);
  const obj = await armazenamento(env).get(d.chave);
  if (!obj) throw new Falha(404, 'Ficheiro indisponível.');
  const previa = inline && PREVISUALIZAVEIS[d.mime]?.test(d.nome || '');
  await auditar(db, sessao.id, previa ? 'documento.previsualizado' : 'documento.descarregado', 'documento', d.id);
  if (previa) return new Response(obj.body, { headers: { 'Content-Type': d.mime, 'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(d.nome)}`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "sandbox; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'" } });
  // Fora da pré-visualização, sempre como anexo: o navegador não executa o conteúdo na origem da aplicação.
  return new Response(obj.body, { headers: { 'Content-Type': d.mime, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(d.nome)}`, 'Cache-Control': 'no-store' } });
}
