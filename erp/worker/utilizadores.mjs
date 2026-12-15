// Gestão de contas da equipa (B04): só o Administrador; tudo auditado, sem segredos no registo.
import { Falha, aleatorio, derivar, sha256, ITERACOES } from './util.mjs';
import { auditar, criarUtilizador, exigirReautenticacao, palavraTemporaria } from './auth.mjs';
import { exigir, tem } from './permissoes.mjs';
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

export async function desativar(db, sessao, b) {
  exigirAdmin(sessao);
  const u = await alvo(db, b?.id);
  if (u.id === sessao.id) throw new Falha(422, 'Não pode desativar a sua própria conta.');
  if (!(await restaAdministrador(db, u.id))) throw new Falha(409, 'O gabinete ficaria sem Administrador ativo.');
  await db.prepare('UPDATE utilizadores SET ativo = 0 WHERE id = ?').bind(u.id).run();
  const { meta } = await db.prepare('DELETE FROM sessoes WHERE utilizador = ?').bind(u.id).run();
  await auditar(db, sessao.id, 'utilizador.desativado', 'utilizador', u.id, { sessoesTerminadas: meta?.changes ?? 0 });
  return { ok: true };
}

export async function reativar(db, sessao, b) {
  exigirAdmin(sessao);
  const u = await alvo(db, b?.id);
  await db.prepare('UPDATE utilizadores SET ativo = 1, tentativas = 0, bloqueado_ate = NULL WHERE id = ?').bind(u.id).run();
  await auditar(db, sessao.id, 'utilizador.reativado', 'utilizador', u.id);
  return { ok: true };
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
