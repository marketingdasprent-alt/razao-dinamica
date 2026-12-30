// Privacidade do cliente (RGPD): pedido -> prévia de impacto -> reautenticação e confirmação -> execução transacional.
// Só o Administrador. A execução desidentifica os dados autorizados, revoga acessos e cancela e-mails pendentes; NÃO apaga a linha do
// cliente nem o histórico protegido, e não é anonimização integral (a prévia e o resultado dizem o que fica e o que está pendente).
// Execução desligada por omissão: env.RGPD_EXECUCAO = 'ensaio' (bases fictícias) ou 'real' (só com env.RGPD_POLITICA_VALIDADA preenchida).
import { Falha, aleatorio, sha256 } from './util.mjs';
import { registoAuditoria, registoAuditoriaSeAlterou, lote, exigirReautenticacao } from './auth.mjs';
import { exigir } from './permissoes.mjs';

export const FRASE = 'DESIDENTIFICAR';
const FINAIS = ['executado', 'cancelado'];

export function modoExecucao(env) {
  const v = String(env?.RGPD_EXECUCAO || '').toLowerCase();
  if (v === 'ensaio') return { modo: 'ensaio', ativo: true };
  if (v === 'real') {
    const politica = String(env?.RGPD_POLITICA_VALIDADA || '').trim();
    return politica ? { modo: 'real', ativo: true, politica } : { modo: 'real', ativo: false, motivo: 'Falta registar a validação da política (RGPD_POLITICA_VALIDADA).' };
  }
  return { modo: 'desligada', ativo: false, motivo: 'A execução está desligada até a política de conservação ser validada.' };
}

const um = async (db, sql, ...p) => (await db.prepare(sql).bind(...p).first()).n;

async function cliente(db, id) {
  const c = typeof id === 'string' && id.length <= 64 ? await db.prepare('SELECT * FROM clientes WHERE id = ?').bind(id).first() : null;
  if (!c) throw new Falha(404, 'Cliente indisponível.');
  return c;
}

// Conta o que a execução alteraria e o que fica de fora. Não altera nada.
export async function calcular(db, c, substituirNif) {
  const portal = (await db.prepare('SELECT id, email FROM portal_utilizadores WHERE cliente = ?').bind(c.id).all()).results;
  const emails = [c.email, ...portal.map((p) => p.email)].filter(Boolean).map((e) => e.toLowerCase());
  const marcas = emails.length ? emails.map(() => '?').join(',') : "''";
  const n = {
    contactos: await um(db, 'SELECT COUNT(*) n FROM contactos WHERE cliente = ?', c.id),
    pedidos: await um(db, 'SELECT COUNT(*) n FROM pedidos WHERE cliente = ?', c.id),
    pedidosAbertos: await um(db, "SELECT COUNT(*) n FROM pedidos WHERE cliente = ? AND estado IN ('aberto','recebido')", c.id),
    leads: await um(db, 'SELECT COUNT(*) n FROM leads WHERE cliente = ?', c.id),
    acessos: await um(db, "SELECT COUNT(*) n FROM acessos WHERE cliente = ? AND estado <> 'revogado'", c.id),
    segredos: await um(db, 'SELECT COUNT(*) n FROM segredos WHERE acesso IN (SELECT id FROM acessos WHERE cliente = ?)', c.id),
    portal: portal.length,
    emailsPendentes: await um(db, `SELECT COUNT(*) n FROM emails_fila WHERE estado IN ('pendente','falhou') AND (cliente = ? OR lower(para) IN (${marcas}))`, c.id, ...emails),
    emailsEnviados: await um(db, "SELECT COUNT(*) n FROM emails_fila WHERE estado IN ('enviado','simulado') AND cliente = ?", c.id),
    documentos: await um(db, 'SELECT COUNT(*) n FROM documentos WHERE cliente = ?', c.id),
    obrigacoes: await um(db, 'SELECT COUNT(*) n FROM obrigacoes WHERE cliente = ?', c.id),
    tarefas: await um(db, 'SELECT COUNT(*) n FROM tarefas WHERE cliente = ?', c.id),
    auditoria: await um(db, "SELECT COUNT(*) n FROM auditoria WHERE entidade = 'cliente' AND entidade_id = ?", c.id),
  };
  const previa = {
    cliente: { id: c.id, nome: c.nome, nifTermina: c.nif.slice(-3) },
    desidentificar: [
      { rotulo: 'Ficha do cliente: nome, e-mail, telefone, morada e dados do representante', quantidade: 1 },
      ...(substituirNif ? [{ rotulo: 'NIF substituído por um número de substituição', quantidade: 1 }] : []),
      { rotulo: 'Registos de comunicação (assunto e nota)', quantidade: n.contactos },
      { rotulo: 'Pedidos de documentos (título e descrição; os abertos são cancelados)', quantidade: n.pedidos },
      { rotulo: 'Contactos do portal do cliente (nome e e-mail)', quantidade: n.portal },
      { rotulo: 'Leads convertidos (nome, e-mail, telefone, mensagem e notas)', quantidade: n.leads },
      { rotulo: 'E-mails já tratados ligados ao cliente (destinatário, assunto e corpo)', quantidade: n.emailsEnviados },
    ],
    revogar: [
      { rotulo: 'Acessos a plataformas (marcados como revogados)', quantidade: n.acessos },
      { rotulo: 'Credenciais cifradas no cofre (apagadas)', quantidade: n.segredos },
      { rotulo: 'Contas e sessões do portal (desativadas e terminadas)', quantidade: n.portal },
    ],
    cancelar: [{ rotulo: 'E-mails pendentes ou falhados (cancelados, sem corpo)', quantidade: n.emailsPendentes }],
    preservar: [
      { rotulo: 'Obrigações fiscais e o seu histórico', quantidade: n.obrigacoes, motivo: 'Histórico protegido e sujeito a conservação.' },
      { rotulo: 'Tarefas e respetivos eventos', quantidade: n.tarefas, motivo: 'Os eventos de tarefa são imutáveis e guardam o título.' },
      { rotulo: 'Registo de ações (auditoria)', quantidade: n.auditoria, motivo: 'Imutável (só se apaga após o prazo de retenção).' },
      { rotulo: 'Horas e honorários', quantidade: null, motivo: 'Registos de gestão e de faturação, sujeitos a conservação.' },
      ...(substituirNif ? [] : [{ rotulo: 'NIF do cliente', quantidade: 1, motivo: 'Identificação fiscal mantida por conservação; pode ser substituída se o gabinete o decidir.' }]),
    ],
    pendencias: [
      `${n.documentos} documento(s) com ficheiro em armazenamento externo (Supabase): os ficheiros e os nomes NÃO são alterados por este fluxo. Têm de ser tratados à parte, depois de decidida a retenção.`,
      'O registo de ações e os eventos de tarefa podem conter o nome do cliente ou títulos com dados pessoais; não são alterados (imutáveis).',
      'Cópias de segurança e e-mails já entregues a terceiros ficam fora do alcance deste fluxo.',
      'Prazos de conservação por tipo de dado ainda por validar pelo gabinete (docs/RGPD.md).',
      ...(substituirNif ? ['NIF substituído: confirmar com o gabinete que não há obrigação de o manter associado ao cliente.'] : ['NIF mantido: o cliente continua identificável por esse número.']),
    ],
    aviso: 'Desidentificação parcial dos dados autorizados. Não é anonimização integral nem apagamento do cliente.',
  };
  const { auditoria: _a, ...contagens } = n; // a auditoria cresce com a própria prévia: fora do hash
  const hash = await sha256(JSON.stringify({ n: contagens, ver: c.ver, nif: !!substituirNif, desde: c.atualizado_em }));
  return { previa, hash, emails, portalIds: portal.map((p) => p.id) };
}

const lerPedido = async (db, id) => {
  const p = typeof id === 'string' && id.length <= 64 ? await db.prepare('SELECT * FROM rgpd_pedidos WHERE id = ?').bind(id).first() : null;
  if (!p) throw new Falha(404, 'Pedido de privacidade indisponível.');
  return p;
};
const paraFront = (p, nome) => ({
  id: p.id, cliente: p.cliente, clienteNome: nome ?? null, estado: p.estado, motivo: p.motivo, substituirNif: !!p.substituir_nif,
  previa: p.previa ? JSON.parse(p.previa) : null, previaHash: p.previa_hash, modo: p.modo, resultado: p.resultado ? JSON.parse(p.resultado) : null,
  criadoEm: p.criado_em, previstoEm: p.previsto_em, executadoEm: p.executado_em, canceladoEm: p.cancelado_em,
});

export async function listar(db, env, sessao) {
  exigir(sessao, 'equipa.gerir', 'Só o Administrador trata pedidos de privacidade.');
  const { results } = await db.prepare('SELECT p.*, c.nome AS cliente_nome FROM rgpd_pedidos p JOIN clientes c ON c.id = p.cliente ORDER BY p.criado_em DESC, p.id LIMIT 200').all();
  return { execucao: modoExecucao(env), frase: FRASE, pedidos: results.map((p) => paraFront(p, p.cliente_nome)) };
}

export async function operar(db, env, sessao, b) {
  exigir(sessao, 'equipa.gerir', 'Só o Administrador trata pedidos de privacidade.');
  if (!b || !['criar', 'previa', 'executar', 'cancelar'].includes(b.acao)) throw new Falha(400, 'Ação inválida.');
  const agora = Date.now();
  if (b.acao === 'criar') {
    const c = await cliente(db, b.cliente);
    const motivo = typeof b.motivo === 'string' ? b.motivo.trim() : '';
    if (motivo.length > 300 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(motivo)) throw new Falha(422, 'O motivo tem no máximo 300 caracteres.');
    if (b.substituirNif !== undefined && typeof b.substituirNif !== 'boolean') throw new Falha(422, 'Opção inválida.');
    if (await db.prepare("SELECT 1 FROM rgpd_pedidos WHERE cliente = ? AND estado = 'executado'").bind(c.id).first()) throw new Falha(409, 'Os dados deste cliente já foram desidentificados.');
    const aberto = await db.prepare("SELECT * FROM rgpd_pedidos WHERE cliente = ? AND estado IN ('pedido','previsto')").bind(c.id).first();
    if (aberto) return { pedido: paraFront(aberto, c.nome), repetido: true };
    const id = 'priv-' + aleatorio(8);
    try {
      await db.batch([
        db.prepare("INSERT INTO rgpd_pedidos (id, cliente, estado, motivo, substituir_nif, criado_por, criado_em) VALUES (?,?,'pedido',?,?,?,?)").bind(id, c.id, motivo, b.substituirNif ? 1 : 0, sessao.id, agora),
        registoAuditoria(db, sessao.id, 'privacidade.pedido', 'cliente', c.id, { pedido: id }),
      ]);
    } catch (e) {
      const ja = await db.prepare("SELECT * FROM rgpd_pedidos WHERE cliente = ? AND estado IN ('pedido','previsto')").bind(c.id).first();
      if (ja) return { pedido: paraFront(ja, c.nome), repetido: true };
      throw e;
    }
    return { pedido: paraFront(await lerPedido(db, id), c.nome), repetido: false };
  }

  const p = await lerPedido(db, b.id);
  const c = await cliente(db, p.cliente);

  if (b.acao === 'cancelar') {
    if (p.estado === 'cancelado') return { pedido: paraFront(p, c.nome), repetido: true };
    if (p.estado === 'executado') throw new Falha(409, 'Pedido já executado: não se cancela.');
    const r = await lote(db, [
      db.prepare("UPDATE rgpd_pedidos SET estado = 'cancelado', cancelado_em = ? WHERE id = ? AND estado IN ('pedido','previsto')").bind(agora, p.id),
      registoAuditoriaSeAlterou(db, sessao.id, 'privacidade.cancelada', 'cliente', c.id, { pedido: p.id }),
    ], () => new Falha(409, 'O pedido mudou entretanto. Atualize a página.'));
    void r;
    return { pedido: paraFront(await lerPedido(db, p.id), c.nome), repetido: false };
  }

  if (b.acao === 'previa') {
    if (FINAIS.includes(p.estado)) throw new Falha(409, 'Este pedido já está concluído.');
    const { previa, hash } = await calcular(db, c, !!p.substituir_nif);
    await db.batch([
      db.prepare("UPDATE rgpd_pedidos SET estado = 'previsto', previa = ?, previa_hash = ?, previsto_em = ? WHERE id = ? AND estado IN ('pedido','previsto')").bind(JSON.stringify(previa), hash, agora, p.id),
      registoAuditoria(db, sessao.id, 'privacidade.previa', 'cliente', c.id, { pedido: p.id }),
    ]);
    return { pedido: paraFront(await lerPedido(db, p.id), c.nome), execucao: modoExecucao(env) };
  }

  // executar
  if (p.estado === 'executado') return { pedido: paraFront(p, c.nome), repetido: true };
  if (p.estado === 'cancelado') throw new Falha(409, 'Este pedido foi cancelado.');
  if (p.estado !== 'previsto') throw new Falha(409, 'Veja primeiro a prévia de impacto.');
  const exec = modoExecucao(env);
  if (!exec.ativo) throw new Falha(409, exec.motivo, { execucao: exec });
  exigirReautenticacao(sessao);
  if (b.confirmar !== true || b.texto !== FRASE) throw new Falha(422, `Para confirmar, escreva ${FRASE}.`);
  const { previa, hash, emails, portalIds } = await calcular(db, c, !!p.substituir_nif);
  if (typeof b.previaHash !== 'string' || b.previaHash !== p.previa_hash || hash !== p.previa_hash) throw new Falha(409, 'Os dados mudaram desde a prévia. Veja a prévia de novo.');

  const ref = p.id.slice(-8); const nome = 'Cliente desidentificado ' + ref;
  let nif = c.nif;
  if (p.substituir_nif) { // número de substituição único, que não é um NIF real (começa por 0)
    for (let i = 0; i < 50; i++) {
      const cand = '0' + (parseInt((await sha256(p.id + ':' + i)).slice(0, 8), 16) % 100000000).toString().padStart(8, '0');
      if (!(await db.prepare('SELECT 1 FROM clientes WHERE nif = ?').bind(cand).first())) { nif = cand; break; }
    }
    if (nif === c.nif) throw new Falha(500, 'Não foi possível gerar o número de substituição.');
  }
  const marcas = emails.length ? emails.map(() => '?').join(',') : "''";
  const resultado = {
    modo: exec.modo, em: agora, ref,
    desidentificado: previa.desidentificar.filter((x) => x.quantidade).map((x) => ({ rotulo: x.rotulo, quantidade: x.quantidade })),
    revogado: previa.revogar.filter((x) => x.quantidade).map((x) => ({ rotulo: x.rotulo, quantidade: x.quantidade })),
    cancelado: previa.cancelar.filter((x) => x.quantidade).map((x) => ({ rotulo: x.rotulo, quantidade: x.quantidade })),
    preservado: previa.preservar, pendencias: previa.pendencias, aviso: previa.aviso,
  };
  const subs = (id) => `'removido-' || ${id} || '@invalido.local'`;
  const cid = c.id;
  const stmts = [
    // 1.ª: guarda de uso único. Se outra execução ganhou, o resto recua e devolvemos o resultado já gravado.
    db.prepare("UPDATE rgpd_pedidos SET estado = 'executado', modo = ?, resultado = ?, executado_por = ?, executado_em = ? WHERE id = ? AND estado = 'previsto'").bind(exec.modo, JSON.stringify(resultado), sessao.id, agora, p.id),
    registoAuditoriaSeAlterou(db, sessao.id, 'privacidade.executada', 'cliente', cid, { pedido: p.id, modo: exec.modo, politica: exec.politica || null, quantidades: Object.fromEntries(resultado.desidentificado.concat(resultado.revogado, resultado.cancelado).map((x) => [x.rotulo.slice(0, 40), x.quantidade])) }),
    db.prepare("UPDATE clientes SET nome = ?, nif = ?, email = '', telefone = '', dados = '{}', suspenso_motivo = '', ver = ver + 1, atualizado_em = ? WHERE id = ?").bind(nome, nif, agora, cid),
    db.prepare("UPDATE contactos SET assunto = '[removido]', nota = '', ver = ver + 1, atualizado_em = ? WHERE cliente = ?").bind(agora, cid),
    db.prepare("UPDATE pedidos SET titulo = '[removido]', descricao = '', estado = CASE WHEN estado IN ('aberto','recebido') THEN 'cancelado' ELSE estado END, ver = ver + 1, atualizado_em = ? WHERE cliente = ?").bind(agora, cid),
    db.prepare("UPDATE acessos SET estado = 'revogado', referencia = '', ver = ver + 1, atualizado_em = ? WHERE cliente = ?").bind(agora, cid),
    db.prepare('DELETE FROM segredos WHERE acesso IN (SELECT id FROM acessos WHERE cliente = ?)').bind(cid),
    db.prepare('DELETE FROM portal_sessoes WHERE utilizador IN (SELECT id FROM portal_utilizadores WHERE cliente = ?)').bind(cid),
    db.prepare("UPDATE recuperacoes SET usado_em = ? WHERE tipo = 'portal' AND usado_em IS NULL AND conta IN (SELECT id FROM portal_utilizadores WHERE cliente = ?)").bind(agora, cid),
    db.prepare(`UPDATE portal_utilizadores SET ativo = 0, nome = 'Contacto removido', email = ${subs('id')}, hash = '', sal = '', deve_mudar_pw = 1 WHERE cliente = ?`).bind(cid),
    db.prepare("DELETE FROM lead_notas WHERE lead IN (SELECT id FROM leads WHERE cliente = ?)").bind(cid),
    db.prepare("UPDATE lead_registos SET corpo = '[removido]', origem_json = NULL WHERE lead IN (SELECT id FROM leads WHERE cliente = ?)").bind(cid),
    db.prepare(`UPDATE leads SET nome = 'Removido', apelido = '', email = ${subs('id')}, empresa = '', telefone = '', mensagem = '', ip_hash = NULL, ver = ver + 1, atualizado_em = ? WHERE cliente = ?`).bind(agora, cid),
    // E-mails: os pendentes não saem; os já tratados perdem o conteúdo pessoal. (Os de recuperação do portal vão para o mesmo destino.)
    db.prepare(`UPDATE emails_fila SET estado = 'cancelado', corpo = '', erro = 'Cancelado: pedido de privacidade', processado_em = ? WHERE estado IN ('pendente','falhou') AND (cliente = ? OR lower(para) IN (${marcas}))`).bind(agora, cid, ...emails),
    db.prepare("UPDATE emails_fila SET para = 'removido@invalido.local', assunto = '[removido]', corpo = '' WHERE cliente = ? AND estado IN ('enviado','simulado','cancelado')").bind(cid),
  ];
  void portalIds;
  try { await lote(db, stmts, () => new Falha(409, 'Pedido já tratado.')); } catch (e) {
    if (e.status === 409) { const r = await lerPedido(db, p.id); if (r.estado === 'executado') return { pedido: paraFront(r, r.cliente_nome || nome), repetido: true }; }
    throw e;
  }
  return { pedido: paraFront(await lerPedido(db, p.id), nome), repetido: false };
}
