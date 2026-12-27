// Gestão de contas da equipa (B04): só o Administrador; tudo auditado, sem segredos no registo.
import { Falha, aleatorio, derivar, sha256, ITERACOES } from './util.mjs';
import { auditar, criarUtilizador, exigirReautenticacao, palavraTemporaria } from './auth.mjs';
import { exigir, tem, carregarAcesso, lugarResponsavel, rotuloAutor } from './permissoes.mjs';
import { restaAdministrador } from './cargos.mjs';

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
      CASE WHEN u.bloqueado_ate > ? THEN 1 ELSE 0 END AS bloqueado,
      (SELECT COUNT(*) FROM sessoes s WHERE s.utilizador = u.id AND s.expira_em > ? AND COALESCE(s.ultimo_uso, s.criado_em) > ?) AS sessoes
    FROM utilizadores u LEFT JOIN cargos g ON g.id = u.cargo ORDER BY u.nome`).bind(agora, agora, agora - 30 * 60 * 1000).all();
  return { utilizadores: results };
}

export async function criar(db, pepper, sessao, b) {
  exigirAdmin(sessao);
  // Sem palavra indicada, o servidor gera uma temporária e devolve-a uma única vez.
  const gerada = b?.palavra ? null : palavraTemporaria();
  // Contas novas recebem sempre um cargo; o perfil antigo deixa de ser aceite pela API.
  if (typeof b?.cargo !== 'string') throw new Falha(422, 'Escolha um cargo válido.');
  const g = await db.prepare('SELECT legado FROM cargos WHERE id = ?').bind(b.cargo).first();
  if (g?.legado) throw new Falha(422, 'Os cargos antigos não podem ser atribuídos a contas novas.');
  const id = await criarUtilizador(db, pepper, { email: b?.email, nome: b?.nome, cargo: b.cargo, palavra: gerada || b.palavra, deveMudar: true });
  await auditar(db, sessao.id, 'utilizador.criado', 'utilizador', id, { cargo: b.cargo });
  return gerada ? { id, palavra: gerada } : { id };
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
  await db.batch([...stmts, db.prepare('UPDATE utilizadores SET ativo = 0 WHERE id = ?').bind(u.id), db.prepare('DELETE FROM sessoes WHERE utilizador = ?').bind(u.id)]);
  await auditar(db, sessao.id, 'utilizador.desativado', 'utilizador', u.id, { sessoesTerminadas: sessoes, ...(d ? { destino: d.id, ...tem0 } : {}) });
  return { ok: true, ...(d ? { transferido: tem0 } : {}) };
}

export async function reativar(db, sessao, b) {
  exigirAdmin(sessao);
  const u = await alvo(db, b?.id);
  await db.prepare('UPDATE utilizadores SET ativo = 1, tentativas = 0, bloqueado_ate = NULL WHERE id = ?').bind(u.id).run();
  // INT-11: reativar não devolve carteira antiga nem transfere trabalho; avisa quando a conta volta sem clientes.
  const carteira = await db.prepare('SELECT COUNT(*) AS n FROM clientes WHERE cc = ? OR tc = ?').bind(u.id, u.id).first();
  const semCarteira = !(carteira?.n > 0);
  await auditar(db, sessao.id, 'utilizador.reativado', 'utilizador', u.id, { semCarteira });
  return { ok: true, semCarteira };
}

// Palavra temporária devolvida uma única vez; obriga a mudar no próximo acesso e termina as sessões do utilizador.
export async function repor(db, pepper, sessao, b) {
  exigirAdmin(sessao);
  const u = await alvo(db, b?.id);
  if (u.id === sessao.id) throw new Falha(422, 'Para a sua conta use Alterar palavra-passe.');
  const palavra = palavraTemporaria(); const sal = aleatorio(16);
  await db.prepare('UPDATE utilizadores SET sal = ?, hash = ?, iteracoes = ?, deve_mudar_pw = 1, tentativas = 0, bloqueado_ate = NULL WHERE id = ?')
    .bind(sal, await derivar(palavra, sal, pepper), ITERACOES, u.id).run();
  const { meta } = await db.prepare('DELETE FROM sessoes WHERE utilizador = ?').bind(u.id).run();
  await auditar(db, sessao.id, 'utilizador.palavra_reposta', 'utilizador', u.id, { sessoesTerminadas: meta?.changes ?? 0 });
  return { palavra };
}

// Exigir palavra-passe para consultar credenciais (por conta). Não dá acesso ao cofre: o cargo continua a decidir.
// Desligar enfraquece a proteção: pede sempre a palavra-passe de quem gere, senão uma sessão roubada abria o cofre.
export async function exigirNoCofre(db, sessao, b) {
  exigirAdmin(sessao);
  if (typeof b?.exigir !== 'boolean') throw new Falha(422, 'Indique se a palavra-passe é exigida.');
  const u = await alvo(db, b.id);
  if (!b.exigir) exigirReautenticacao(sessao);
  const { meta } = await db.prepare('UPDATE utilizadores SET exigir_palavra_cofre = ? WHERE id = ? AND exigir_palavra_cofre <> ?').bind(b.exigir ? 1 : 0, u.id, b.exigir ? 1 : 0).run();
  if (meta?.changes) {
    // Ao ligar, a confirmação anterior deixa de valer: a próxima consulta pede a palavra-passe.
    if (b.exigir) await db.prepare('UPDATE sessoes SET reautenticada_ate = NULL WHERE utilizador = ?').bind(u.id).run();
    await auditar(db, sessao.id, 'utilizador.exigencia_cofre', 'utilizador', u.id, { exigir: b.exigir });
  }
  return { ok: true, exigir: b.exigir };
}

// Termina as sessões de um utilizador; sobre si próprio, mantém a sessão atual.
export async function terminarSessoes(db, sessao, b) {
  exigirAdmin(sessao);
  const u = await alvo(db, b?.id);
  const { meta } = u.id === sessao.id
    ? await db.prepare('DELETE FROM sessoes WHERE utilizador = ? AND token_hash <> ?').bind(u.id, await sha256(sessao.token)).run()
    : await db.prepare('DELETE FROM sessoes WHERE utilizador = ?').bind(u.id).run();
  const total = meta?.changes ?? 0;
  await auditar(db, sessao.id, 'utilizador.sessoes_terminadas', 'utilizador', u.id, { total });
  return { ok: true, total };
}
