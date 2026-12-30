// Gestão de contas da equipa (B04): só o Administrador; tudo auditado, sem segredos no registo.
import { Falha, aleatorio, derivar, sha256, ITERACOES } from './util.mjs';
import { registoAuditoria, registoAuditoriaSeAlterou, SEM_EFEITO, lote, criarUtilizador, exigirReautenticacao, palavraTemporaria, validarPalavra } from './auth.mjs';
import { exigir, tem, carregarAcesso, lugarResponsavel, rotuloAutor, cargoPrevisto } from './permissoes.mjs';
import { restaAdministrador, prepararAtribuicao, CONFLITO_CARGO } from './cargos.mjs';

const exigirAdmin = (sessao) => exigir(sessao, 'equipa.gerir', 'Só o Administrador gere contas da equipa.');

async function alvo(db, id) {
  const u = typeof id === 'string' ? await db.prepare('SELECT id,nome,perfil,ativo FROM utilizadores WHERE id = ?').bind(id).first() : null;
  if (!u) throw new Falha(404, 'Utilizador inexistente.');
  return u;
}

export async function listar(db, sessao) {
  exigir(sessao, 'equipa.consultar');
  if (!tem(sessao, 'equipa.gerir')) {
    const { results } = await db.prepare('SELECT u.id,u.email,u.nome,u.perfil,u.cargo,g.nome AS cargo_nome,u.ativo,u.ultimo_acesso FROM utilizadores u LEFT JOIN cargos g ON g.id = u.cargo ORDER BY u.nome').all();
    return { utilizadores: results };
  }
  // O Administrador vê também sessões abertas e bloqueio, para decidir as ações.
  const agora = Date.now();
  const { results } = await db.prepare(`SELECT u.id,u.email,u.nome,u.perfil,u.cargo,g.nome AS cargo_nome,g.sistema AS cargo_sistema,u.ativo,u.ultimo_acesso,u.deve_mudar_pw,u.exigir_palavra_cofre,
      CASE WHEN u.bloqueado_ate > ? OR EXISTS (SELECT 1 FROM login_falhas_conta f WHERE f.conta = u.id AND f.em > ? GROUP BY f.ip_hash HAVING COUNT(*) >= 5) THEN 1 ELSE 0 END AS bloqueado,
      (SELECT COUNT(*) FROM sessoes s WHERE s.utilizador = u.id AND s.expira_em > ? AND COALESCE(s.ultimo_uso, s.criado_em) > ?) AS sessoes
    FROM utilizadores u LEFT JOIN cargos g ON g.id = u.cargo ORDER BY u.nome`).bind(agora, agora - 15 * 60 * 1000, agora, agora - 30 * 60 * 1000).all();
  return { utilizadores: results };
}

export async function criar(db, pepper, sessao, b) {
  exigirAdmin(sessao);
  // Sem palavra indicada, o servidor gera uma temporária e devolve-a uma única vez.
  const gerada = b?.palavra ? null : palavraTemporaria();
  // Contas novas recebem sempre um cargo; o perfil antigo deixa de ser aceite pela API.
  if (typeof b?.cargo !== 'string') throw new Falha(422, 'Escolha um cargo válido.');
  // Os cargos padrão em falta são criados no lote da conta (criarUtilizador), não antes: sem conta não há cargos novos.
  const g = (await db.prepare('SELECT legado,nome FROM cargos WHERE id = ?').bind(b.cargo).first()) || cargoPrevisto(b.cargo);
  if (g?.legado) throw new Falha(422, 'Os cargos antigos não podem ser atribuídos a contas novas.');
  // O registo mostra quem foi criado (nome e email) e com que cargo, não só o identificador. Conta e rasto no mesmo lote.
  exigirReautenticacao(sessao);
  const id = await criarUtilizador(db, pepper, { email: b?.email, nome: b?.nome, cargo: b.cargo, palavra: gerada || b.palavra, deveMudar: true,
    rasto: (novo) => [registoAuditoria(db, sessao.id, 'utilizador.criado', 'utilizador', novo, { nome: String(b?.nome || '').trim(), email: String(b?.email || '').trim().toLowerCase(), cargo: b.cargo, cargoNome: g?.nome || b.cargo })] });
  return gerada ? { id, palavra: gerada } : { id };
}

// Edição de uma conta: nome, email, palavra-passe e cargo (só o Administrador). Cada alteração fica no registo, sem a palavra-passe.
export async function editar(db, pepper, sessao, b) {
  exigirAdmin(sessao);
  const u = await db.prepare('SELECT id,nome,email,cargo FROM utilizadores WHERE id = ?').bind(typeof b?.id === 'string' ? b.id : '').first();
  if (!u) throw new Falha(404, 'Utilizador inexistente.');
  const eu = u.id === sessao.id, campos = [], valores = [], mudou = [];
  if (typeof b.nome === 'string' && b.nome.trim() !== u.nome) {
    const nome = b.nome.trim(); if (nome.length < 2 || nome.length > 120) throw new Falha(400, 'Nome inválido.');
    campos.push('nome = ?'); valores.push(nome); mudou.push('nome');
  }
  if (typeof b.email === 'string' && b.email.trim().toLowerCase() !== u.email) {
    const email = b.email.trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new Falha(400, 'E-mail inválido.');
    if (await db.prepare('SELECT 1 FROM utilizadores WHERE email = ? AND id <> ?').bind(email, u.id).first()) throw new Falha(409, 'Já existe um utilizador com este e-mail.');
    exigirReautenticacao(sessao);
    campos.push('email = ?'); valores.push(email); mudou.push('email');
  }
  const novaPalavra = typeof b.palavra === 'string' && b.palavra !== '';
  if (novaPalavra) {
    validarPalavra(b.palavra); exigirReautenticacao(sessao);
    const sal = aleatorio(16);
    campos.push('sal = ?', 'hash = ?', 'iteracoes = ?', 'deve_mudar_pw = ?', 'tentativas = 0', 'bloqueado_ate = NULL');
    valores.push(sal, await derivar(b.palavra, sal, pepper), ITERACOES, eu ? 0 : 1); mudou.push('palavra');
  }
  const cargoMuda = typeof b.cargo === 'string' && b.cargo !== u.cargo;
  if (cargoMuda && eu) throw new Falha(422, 'Não pode mudar o seu próprio cargo. Peça a outro Administrador.');
  // Cargo novo: validado já, aplicado no mesmo lote que o resto (conta, sessões e rasto).
  const cargo = cargoMuda ? await prepararAtribuicao(db, sessao, { id: u.id, cargo: b.cargo }) : { stmts: [] };
  if (!campos.length && !cargo.stmts.length) return { ok: true, alterado: cargoMuda ? ['cargo'] : [] };
  if (campos.length || cargo.stmts.length) {
    // Email ou palavra-passe novos: as outras sessões terminam (a atual de quem edita mantém-se). Tudo no mesmo lote, com o rasto.
    const lotes = campos.length ? [db.prepare(`UPDATE utilizadores SET ${campos.join(', ')} WHERE id = ?`).bind(...valores, u.id)] : [];
    if (mudou.includes('email') || novaPalavra) {
      lotes.push(eu ? db.prepare('DELETE FROM sessoes WHERE utilizador = ? AND token_hash <> ?').bind(u.id, await sha256(sessao.token))
        : db.prepare('DELETE FROM sessoes WHERE utilizador = ?').bind(u.id));
    }
    if (mudou.includes('email') || novaPalavra) lotes.push(db.prepare('UPDATE recuperacoes SET usado_em = ? WHERE tipo = ? AND conta = ? AND usado_em IS NULL').bind(Date.now(), 'equipa', u.id)); // links de recuperação pendentes deixam de valer
    if (campos.length) lotes.push(registoAuditoria(db, sessao.id, 'utilizador.editado', 'utilizador', u.id, { campos: mudou }));
    lotes.push(...cargo.stmts);
    try { await lote(db, lotes, CONFLITO_CARGO); }
    catch (e) { if (/UNIQUE/i.test(String(e.message))) throw new Falha(409, 'Já existe um utilizador com este e-mail.'); throw e; }
  }
  if (cargoMuda) mudou.push('cargo');
  return { ok: true, alterado: mudou };
}

const ABERTAS = "responsavel = ? AND def <> 'fecho' AND estado NOT IN ('ok','na')";
// Trabalho que ficaria sem dono se a conta fosse desativada (B07).
async function aberto(db, id) {
  const n = async (sql, ...v) => (await db.prepare('SELECT COUNT(*) AS n FROM ' + sql).bind(...v).first()).n;
  return { clientes: await n('clientes WHERE cc = ? OR tc = ?', id, id), obrigacoes: await n('obrigacoes WHERE ' + ABERTAS, id),
    tarefas: await n("tarefas WHERE responsavel = ? AND estado <> 'Concluída'", id), impedimentos: await n('impedimentos WHERE resolve = ? AND fechado_em IS NULL', id) };
}
export async function trabalho(db, sessao, b) {
  exigirAdmin(sessao);
  return { trabalho: await aberto(db, (await alvo(db, b?.id)).id) };
}

// Quem recebe tem de poder fazer o trabalho e ver os clientes; senão ficava trabalho escondido.
async function quemRecebe(db, u, id, tem0) {
  const d = typeof id === 'string' && id !== u.id ? await db.prepare('SELECT id,nome,cargo FROM utilizadores WHERE id = ? AND ativo = 1').bind(id).first() : null;
  if (!d) throw new Falha(422, 'Esta conta tem trabalho aberto. Escolha quem o recebe.', { trabalho: tem0 });
  const acesso = { id: d.id, ...(await carregarAcesso(db, d)) }, lugar = lugarResponsavel(acesso);
  for (const [papel, rotulo] of [['cc', 'contabilista'], ['tc', 'técnico']]) {
    if (lugar === 'ambos' || lugar === papel) continue;
    if (await db.prepare(`SELECT 1 FROM clientes WHERE ${papel} = ? LIMIT 1`).bind(u.id).first()) throw new Falha(422, `${d.nome} não pode ser ${rotulo} responsável com o cargo atual.`);
  }
  if (tem0.obrigacoes && !lugar) throw new Falha(422, d.nome + ' não pode receber obrigações com o cargo atual.');
  if (tem0.tarefas && !tem(acesso, 'tarefas.editar')) throw new Falha(422, d.nome + ' não pode receber tarefas com o cargo atual.');
  if (acesso.ambito !== 'todos') {
    const fora = await db.prepare(`SELECT 1 FROM clientes c WHERE c.cc NOT IN (?,?) AND c.tc NOT IN (?,?) AND c.id IN (
      SELECT cliente FROM obrigacoes WHERE ${ABERTAS} UNION SELECT cliente FROM tarefas WHERE responsavel = ? AND estado <> 'Concluída'
      UNION SELECT o.cliente FROM impedimentos i JOIN obrigacoes o ON o.id = i.obrigacao WHERE i.resolve = ? AND i.fechado_em IS NULL) LIMIT 1`).bind(u.id, d.id, u.id, d.id, u.id, u.id, u.id).first();
    if (fora) throw new Falha(422, d.nome + ' não vê todos os clientes com trabalho desta conta. Escolha outra pessoa.');
  }
  return d;
}

// Com trabalho aberto só desativa depois de escolhido quem o recebe. Tudo no mesmo lote: ou passa tudo, ou nada muda.
export async function desativar(db, sessao, b) {
  exigirAdmin(sessao);
  const u = await alvo(db, b?.id);
  if (u.id === sessao.id) throw new Falha(422, 'Não pode desativar a sua própria conta.');
  if (!(await restaAdministrador(db, u.id))) throw new Falha(409, 'O gabinete ficaria sem Administrador ativo.');
  const tem0 = await aberto(db, u.id), agora = Date.now(), stmts = [];
  const d = Object.values(tem0).some(Boolean) ? await quemRecebe(db, u, b?.destino, tem0) : null;
  // O histórico guarda quem transferiu. Horas e cronómetros nunca mudam de pessoa.
  if (d) stmts.push(
    db.prepare(`INSERT INTO obrigacoes_eventos (obrigacao,ver,em,utilizador,perfil,tipo,de,para,evid,motivo,evid_anterior)
      SELECT id,ver + 1,?,?,?,'transferencia',estado,estado,evid,?,evid FROM obrigacoes WHERE ${ABERTAS}`).bind(agora, sessao.id, rotuloAutor(sessao), `Responsável: de ${u.nome} para ${d.nome}.`, u.id),
    db.prepare(`UPDATE obrigacoes SET responsavel = ?, ver = ver + 1 WHERE ${ABERTAS}`).bind(d.id, u.id),
    db.prepare("INSERT INTO tarefas_eventos (tarefa,ver,em,utilizador,tipo,antes,depois) SELECT id,ver + 1,?,?,'editada',?,? FROM tarefas WHERE responsavel = ? AND estado <> 'Concluída'")
      .bind(agora, sessao.id, JSON.stringify({ responsavel: u.id }), JSON.stringify({ responsavel: d.id }), u.id),
    db.prepare("UPDATE tarefas SET responsavel = ?, ver = ver + 1, atualizado_em = ? WHERE responsavel = ? AND estado <> 'Concluída'").bind(d.id, agora, u.id),
    db.prepare('UPDATE impedimentos SET resolve = ? WHERE resolve = ? AND fechado_em IS NULL').bind(d.id, u.id),
    db.prepare('UPDATE clientes SET cc = CASE WHEN cc = ? THEN ? ELSE cc END, tc = CASE WHEN tc = ? THEN ? ELSE tc END, ver = ver + 1, atualizado_em = ? WHERE cc = ? OR tc = ?').bind(u.id, d.id, u.id, d.id, agora, u.id, u.id));
  const { n: sessoes } = await db.prepare('SELECT COUNT(*) AS n FROM sessoes WHERE utilizador = ?').bind(u.id).first();
  await db.batch([...stmts, db.prepare('UPDATE utilizadores SET ativo = 0 WHERE id = ?').bind(u.id), db.prepare('DELETE FROM sessoes WHERE utilizador = ?').bind(u.id),
    registoAuditoria(db, sessao.id, 'utilizador.desativado', 'utilizador', u.id, { sessoesTerminadas: sessoes, ...(d ? { destino: d.id, ...tem0 } : {}) })]);
  return { ok: true, ...(d ? { transferido: tem0 } : {}) };
}

export async function reativar(db, sessao, b) {
  exigirAdmin(sessao);
  const u = await alvo(db, b?.id);
  // INT-11: reativar não devolve carteira antiga nem transfere trabalho; avisa quando a conta volta sem clientes.
  const carteira = await db.prepare('SELECT COUNT(*) AS n FROM clientes WHERE cc = ? OR tc = ?').bind(u.id, u.id).first();
  const semCarteira = !(carteira?.n > 0);
  await db.batch([db.prepare('UPDATE utilizadores SET ativo = 1, tentativas = 0, bloqueado_ate = NULL WHERE id = ?').bind(u.id),
    registoAuditoria(db, sessao.id, 'utilizador.reativado', 'utilizador', u.id, { semCarteira })]);
  return { ok: true, semCarteira };
}

// A4.1: desbloqueio manual de uma conta (falhas de entrada), só pelo Administrador. Não mexe na palavra-passe nem nas sessões.
export async function desbloquear(db, sessao, b) {
  exigirAdmin(sessao);
  const u = await alvo(db, b?.id);
  await db.batch([
    db.prepare('UPDATE utilizadores SET tentativas = 0, bloqueado_ate = NULL WHERE id = ?').bind(u.id),
    db.prepare('DELETE FROM login_falhas_conta WHERE conta = ?').bind(u.id),
    registoAuditoria(db, sessao.id, 'utilizador.desbloqueado', 'utilizador', u.id, {}),
  ]);
  return { ok: true };
}

// Palavra temporária devolvida uma única vez; obriga a mudar no próximo acesso e termina as sessões do utilizador.
export async function repor(db, pepper, sessao, b) {
  exigirAdmin(sessao);
  const u = await alvo(db, b?.id);
  if (u.id === sessao.id) throw new Falha(422, 'Para a sua conta use Alterar palavra-passe.');
  exigirReautenticacao(sessao);
  const palavra = palavraTemporaria(); const sal = aleatorio(16);
  const { n: sessoes } = await db.prepare('SELECT COUNT(*) AS n FROM sessoes WHERE utilizador = ?').bind(u.id).first();
  await db.batch([
    db.prepare('UPDATE utilizadores SET sal = ?, hash = ?, iteracoes = ?, deve_mudar_pw = 1, tentativas = 0, bloqueado_ate = NULL WHERE id = ?').bind(sal, await derivar(palavra, sal, pepper), ITERACOES, u.id),
    db.prepare('DELETE FROM sessoes WHERE utilizador = ?').bind(u.id),
    db.prepare('UPDATE recuperacoes SET usado_em = ? WHERE tipo = ? AND conta = ? AND usado_em IS NULL').bind(Date.now(), 'equipa', u.id),
    registoAuditoria(db, sessao.id, 'utilizador.palavra_reposta', 'utilizador', u.id, { sessoesTerminadas: sessoes }),
  ]);
  return { palavra };
}

// Exigir palavra-passe para consultar credenciais (por conta). Não dá acesso ao cofre: o cargo continua a decidir.
// Desligar enfraquece a proteção: pede sempre a palavra-passe de quem gere, senão uma sessão roubada abria o cofre.
export async function exigirNoCofre(db, sessao, b) {
  exigirAdmin(sessao);
  if (typeof b?.exigir !== 'boolean') throw new Falha(422, 'Indique se a palavra-passe é exigida.');
  const u = await alvo(db, b.id);
  if (!b.exigir) exigirReautenticacao(sessao);
  // Sem mudança real o lote recua e nada se grava; com mudança, alteração, fim da confirmação anterior (ao ligar) e rasto são atómicos.
  try {
    await db.batch([
      db.prepare('UPDATE utilizadores SET exigir_palavra_cofre = ? WHERE id = ? AND exigir_palavra_cofre <> ?').bind(b.exigir ? 1 : 0, u.id, b.exigir ? 1 : 0),
      registoAuditoriaSeAlterou(db, sessao.id, 'utilizador.exigencia_cofre', 'utilizador', u.id, { exigir: b.exigir }),
      ...(b.exigir ? [db.prepare('UPDATE sessoes SET reautenticada_ate = NULL WHERE utilizador = ?').bind(u.id)] : []),
    ]);
  } catch (e) { if (!SEM_EFEITO.test(String(e?.message))) throw e; }
  return { ok: true, exigir: b.exigir };
}

// Termina as sessões de um utilizador; sobre si próprio, mantém a sessão atual.
export async function terminarSessoes(db, sessao, b) {
  exigirAdmin(sessao);
  const u = await alvo(db, b?.id);
  const apagar = u.id === sessao.id
    ? db.prepare('DELETE FROM sessoes WHERE utilizador = ? AND token_hash <> ?').bind(u.id, await sha256(sessao.token))
    : db.prepare('DELETE FROM sessoes WHERE utilizador = ?').bind(u.id);
  const total = (u.id === sessao.id
    ? await db.prepare('SELECT COUNT(*) AS n FROM sessoes WHERE utilizador = ? AND token_hash <> ?').bind(u.id, await sha256(sessao.token)).first()
    : await db.prepare('SELECT COUNT(*) AS n FROM sessoes WHERE utilizador = ?').bind(u.id).first()).n;
  await db.batch([apagar, registoAuditoria(db, sessao.id, 'utilizador.sessoes_terminadas', 'utilizador', u.id, { total })]);
  return { ok: true, total };
}
