// Documentos dos clientes: o ficheiro vai para o R2 (env.DOCS) e é separado pelo nome (documentos-nome.mjs).
import { Falha, aleatorio, hex } from './util.mjs';
import { auditar, registoAuditoria, registoAuditoriaSeAlterou, lote } from './auth.mjs';
import { podeLer } from './clientes.mjs';
import { paginar } from './paginas.mjs';
import { exigir } from './permissoes.mjs';
import { classificar, TIPOS } from './documentos-nome.mjs';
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
  id: d.id, client: d.cliente, name: d.nome, kind: d.tipo, pasta: d.diretorio || d.pasta, mes: d.mes, trimestre: d.trimestre, ano: d.ano,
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
// Lacuna do armazenamento externo: o objeto não entra na transação da base de dados. Por isso a chave fica registada em
// armazenamento_pendente antes do upload e sai no mesmo lote que cria o documento; se a limpeza falhar fica lá para reconciliar.
// RD-INTEGRITY-003 R2: as mais antigas primeiro; as que já falharam MAX_TENTATIVAS vezes vão para o fim da fila (não bloqueiam as
// novas), ficam visíveis (console.error e presasDoArmazenamento) e continuam a ser tentadas; objeto já inexistente conta como removido.
export const MAX_TENTATIVAS = 5;
const inexistente = (e) => e?.status === 404 || e?.statusCode === 404 || /not.?found|NoSuchKey/i.test(String(e?.code || e?.message || ''));
export async function reconciliarPendentes(db, env, { idadeMinima = 15 * 60 * 1000, agora = Date.now(), limite = 200 } = {}) {
  const { results } = await db.prepare('SELECT chave, tentativas FROM armazenamento_pendente WHERE criado_em < ? ORDER BY (tentativas >= ?), criado_em, chave LIMIT ?').bind(agora - idadeMinima, MAX_TENTATIVAS, limite).all();
  let apagados = 0, mantidos = 0;
  for (const { chave } of results) {
    const emUso = await db.prepare('SELECT 1 FROM documentos WHERE chave = ?').bind(chave).first();
    if (!emUso) {
      try { await armazenamento(env).delete(chave); apagados++; }
      catch (e) {
        if (!inexistente(e)) {
          mantidos++;
          await db.prepare('UPDATE armazenamento_pendente SET tentativas = tentativas + 1, ultimo_erro = ? WHERE chave = ?').bind(String(e?.message || e).slice(0, 200), chave).run().catch(() => {});
          continue;
        }
      }
    }
    await db.prepare('DELETE FROM armazenamento_pendente WHERE chave = ?').bind(chave).run();
  }
  const presas = await presasDoArmazenamento(db);
  if (presas.length) console.error(`Armazenamento: ${presas.length} objeto(s) pendente(s) sem conseguir apagar após ${MAX_TENTATIVAS} tentativas.`, presas.slice(0, 5).map((p) => p.chave));
  return { apagados, mantidos, analisados: results.length };
}
export async function presasDoArmazenamento(db) {
  return (await db.prepare('SELECT chave, criado_em, tentativas, ultimo_erro FROM armazenamento_pendente WHERE tentativas >= ? ORDER BY criado_em, chave').bind(MAX_TENTATIVAS).all()).results;
}

export async function guardar(db, env, { f, r, criadoPor, junto }) {
  semArmazenamento(env);
  const sha = hex(await crypto.subtle.digest('SHA-256', f.bytes));
  const repetido = await db.prepare('SELECT id FROM documentos WHERE cliente = ? AND sha256 = ?').bind(r.cliente, sha).first();
  if (repetido) throw new Falha(409, 'Este ficheiro já foi carregado para o cliente.');
  const id = 'd_' + aleatorio(10);
  const chave = `${r.cliente}/${r.ano}/${id}.${f.ext}`;
  await db.prepare('INSERT INTO armazenamento_pendente (chave, criado_em) VALUES (?,?)').bind(chave, Date.now()).run();
  try { await armazenamento(env).put(chave, f.bytes, { httpMetadata: { contentType: f.formato[0] } }); }
  catch (e) {
    // O objeto pode ter sido gravado antes de se perder a confirmação.
    try {
      await armazenamento(env).delete(chave);
      await db.prepare('DELETE FROM armazenamento_pendente WHERE chave = ?').bind(chave).run();
    } catch { /* A reconciliação volta a tentar. */ }
    throw e;
  }
  const inserir = db.prepare(`INSERT INTO documentos (id,cliente,nome,tipo,pasta,mes,trimestre,ano,tamanho,mime,sha256,chave,criado_por,criado_em) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(id, r.cliente, f.nome, r.rotulo, r.pasta, r.mes, r.trimestre, r.ano, f.bytes.length, f.formato[0], sha, chave, criadoPor, Date.now());
  try {
    await db.batch([inserir, db.prepare('DELETE FROM armazenamento_pendente WHERE chave = ?').bind(chave), ...(junto ? junto(id) : [])]);
  } catch (e) {
    try { await armazenamento(env).delete(chave); await db.prepare('DELETE FROM armazenamento_pendente WHERE chave = ?').bind(chave).run(); }
    catch { console.error('Falha na limpeza de documento após erro na base de dados; fica para reconciliação.', id, chave); }
    throw e;
  }
  return id;
}

export async function carregar(db, env, sessao, nomeCodificado, corpo, meta) {
  exigir(sessao, 'documentos.criar', 'O seu cargo só consulta documentos.');
  semArmazenamento(env);
  const f = validarFicheiro(decodificarNome(nomeCodificado), corpo);
  const cli = await carteira(db, sessao);
  let r, pastaEscolhida = '';
  if (meta?.cliente) {
    // Envio pela ficha do cliente: cliente, tipo, período e pasta vêm do formulário, não do nome do ficheiro.
    if (!cli.some((c) => c.id === meta.cliente)) throw new Falha(404, 'Cliente indisponível.');
    const t = TIPOS[meta.tipo];
    if (!t) throw new Falha(422, 'Tipo de documento inválido.');
    const ano = Number(meta.ano), mes = Number(meta.mes) || null, trimestre = Number(meta.trimestre) || null;
    if (!(ano >= 2000 && ano <= new Date().getFullYear() + 1)) throw new Falha(422, 'Ano inválido.');
    if (mes && (mes < 1 || mes > 12)) throw new Falha(422, 'Mês inválido.');
    if (trimestre && (trimestre < 1 || trimestre > 4)) throw new Falha(422, 'Trimestre inválido.');
    r = { cliente: meta.cliente, tipo: meta.tipo, rotulo: t[0], pasta: t[1], mes: mes && !trimestre ? mes : null, trimestre: mes ? null : trimestre, ano };
    if (meta.pasta) {
      const reg = await db.prepare('SELECT pastas FROM pastas_cliente WHERE cliente = ?').bind(meta.cliente).first();
      const lista = reg ? JSON.parse(reg.pastas) : PASTAS.map((n) => ({ id: n, nome: n }));
      if (!lista.some((x) => x.id === meta.pasta)) throw new Falha(422, 'Pasta inválida.');
      pastaEscolhida = meta.pasta;
    }
  } else {
    r = classificar(f.nome, cli);
    if (r.erro) throw new Falha(422, r.erro);
  }
  const id = await guardar(db, env, { f, r, criadoPor: sessao.id, junto: (doc) => [
    ...(pastaEscolhida ? [db.prepare('UPDATE documentos SET diretorio = ? WHERE id = ?').bind(pastaEscolhida, doc)] : []),
    registoAuditoria(db, sessao.id, 'documento.carregado', 'documento', doc, { cliente: r.cliente, tipo: r.rotulo }),
  ] });
  return paraFront(await db.prepare('SELECT * FROM documentos WHERE id = ?').bind(id).first());
}

const DOCUMENTOS = { tabela: 'documentos', pesquisa: ['nome'], ordem: [{ e: 'criado_em', dir: 'DESC' }, { e: 'id', dir: 'ASC' }] };
export async function listarPagina(db, sessao, opcoes = {}) {
  // Carteira filtrada na própria consulta (ver paginas.mjs).
  const { linhas, mais, proximo, total } = await paginar(db, sessao, DOCUMENTOS, opcoes);
  return { itens: linhas.map(paraFront), mais, proximo, total };
}
export const listar = async (db, sessao) => (await listarPagina(db, sessao)).itens;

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

// Pastas válidas: as mesmas da tabela documentos (CHECK na migração 0011).
export const PASTAS = ['Fiscal', 'Segurança Social', 'Financeiro', 'Contratos', 'Outros'];

export async function listarPastas(db, sessao) {
  const ids = new Set((await carteira(db, sessao)).map(c => c.id));
  const { results } = await db.prepare('SELECT * FROM pastas_cliente').all();
  return results.filter(r => ids.has(r.cliente)).map(r => ({ ...r, pastas: JSON.parse(r.pastas) }));
}

export async function gerirPastas(db, sessao, dados) {
  exigir(sessao, 'documentos.criar', 'O seu cargo só consulta documentos.');
  const cliente = String(dados?.cliente || '');
  const c = await db.prepare('SELECT id,cc,tc FROM clientes WHERE id=?').bind(cliente).first();
  if (!c || !podeLer(sessao,c)) throw new Falha(404, 'Cliente indisponível.');
  const atual = await db.prepare('SELECT * FROM pastas_cliente WHERE cliente=?').bind(cliente).first();
  const pastas = atual ? JSON.parse(atual.pastas) : PASTAS.map(id => ({id, nome:id}));
  if (dados.acao === 'mover') {
    const destino = pastas.find(p => p.id === dados.destino);
    if (!destino) throw new Falha(422, 'Pasta inválida.');
    const id = String(dados.documento || '');
    await lote(db, [
      db.prepare('UPDATE documentos SET diretorio=? WHERE id=? AND cliente=?').bind(destino.id,id,cliente),
      registoAuditoriaSeAlterou(db,sessao.id,'documento.pasta_alterada','documento',id,{cliente,para:destino.id}),
    ], () => new Falha(404, 'Documento indisponível.'));
    return { id, pasta:destino.id };
  }
  const conflito = () => new Falha(409,'As pastas mudaram. Atualize a página antes de editar.');
  if (dados.acao === 'remover') {
    if (dados.versao !== (atual?.versao || 0)) throw conflito();
    const alvo = pastas.find(p => p.id === dados.pasta);
    if (!alvo) throw new Falha(422, 'Pasta inválida.');
    if (pastas.length <= 1) throw new Falha(422, 'Tem de existir pelo menos uma pasta.');
    const n = await db.prepare('SELECT COUNT(*) n FROM documentos WHERE cliente=? AND COALESCE(diretorio,pasta)=?').bind(cliente, alvo.id).first();
    if (n.n > 0) throw new Falha(409, 'A pasta tem documentos. Mova-os para outra pasta antes de a remover.');
    const restantes = pastas.filter(p => p.id !== alvo.id);
    const versao = dados.versao + 1;
    await lote(db, [
      atual
        ? db.prepare('UPDATE pastas_cliente SET pastas=?, versao=? WHERE cliente=? AND versao=?').bind(JSON.stringify(restantes),versao,cliente,dados.versao)
        : db.prepare('INSERT OR IGNORE INTO pastas_cliente(cliente,pastas,versao) VALUES(?,?,1)').bind(cliente,JSON.stringify(restantes)),
      registoAuditoriaSeAlterou(db,sessao.id,'cliente.pasta_removida','cliente',cliente,{pasta:alvo.id,versao:atual ? versao : 1}),
    ], conflito);
    return { cliente, pastas: restantes, versao: atual ? versao : 1 };
  }
  if (dados.versao !== (atual?.versao || 0)) throw conflito();
  if (!Array.isArray(dados.nomes) || dados.nomes.length !== pastas.length) throw new Falha(422,'Lista de pastas inválida.');
  const nomes = [...dados.nomes];
  if (dados.nova) {
    nomes.push(dados.nova);
    pastas.push({id:'p_' + aleatorio(12)});
  }
  const usados = new Set();
  for (const [i,v] of nomes.entries()) {
    const nome = typeof v === 'string' ? v.trim().normalize('NFC') : '';
    if (!nome || nome.length > 80 || /[<>:"/\\|?*\x00-\x1f]|\.$/.test(nome)) throw new Falha(422,'Indique nomes válidos com até 80 caracteres, sem barras ou ponto final.');
    const chave = nome.toLocaleLowerCase('pt');
    if (usados.has(chave)) throw new Falha(422,'Já existe uma pasta com esse nome.');
    usados.add(chave);
    pastas[i].nome = nome;
  }
  const versao = dados.versao + 1;
  await lote(db, [
    atual
      ? db.prepare('UPDATE pastas_cliente SET pastas=?, versao=? WHERE cliente=? AND versao=?').bind(JSON.stringify(pastas),versao,cliente,dados.versao)
      : db.prepare('INSERT OR IGNORE INTO pastas_cliente(cliente,pastas,versao) VALUES(?,?,1)').bind(cliente,JSON.stringify(pastas)),
    registoAuditoriaSeAlterou(db,sessao.id,'cliente.pastas_editadas','cliente',cliente,{versao}),
  ], conflito);
  return { cliente, pastas, versao };
}

// A competência fiscal usa meses de 0 a 11. No arquivo, janeiro é 1.
export async function acompanhamento(db, sessao, ano) {
  if (!Number.isInteger(ano) || ano < 2000 || ano > 2099) throw new Falha(400, 'Ano inválido.');
  const ids = new Set((await carteira(db, sessao)).map(c => c.id));
  const { results } = await db.prepare(`
    SELECT cliente, mes + 1 AS mes, def, estado, prazo, NULL AS manual
    FROM obrigacoes WHERE ano = ? AND estado <> 'na'
    UNION ALL
    SELECT cliente, mes + 1, NULL, NULL, prazo, nome
    FROM obrigacoes_manuais WHERE ano = ?
    ORDER BY mes, prazo`).bind(ano, ano).all();
  return { linhas: results.filter(x => ids.has(x.cliente)) };
}
