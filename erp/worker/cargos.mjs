// Gestão de cargos (DECISIONS 2026-12-15): só quem tem cargos.gerir (cargo de sistema Administrador). Tudo auditado.
import { Falha, aleatorio } from './util.mjs';
import { registoAuditoria, registoAuditoriaSeAlterou, lote, exigirReautenticacao } from './auth.mjs';
import { CATALOGO, TODAS, exigir, validarPermissoes, PERFIL_DO_CARGO, garantirCargosPadrao } from './permissoes.mjs';

const lerLista = (s) => { try { return JSON.parse(s || '[]'); } catch { return []; } };
const paraFront = (c, n = 0) => ({ id: c.id, nome: c.nome, sistema: !!c.sistema, legado: c.legado || null, ambito: c.ambito,
  permissoes: c.sistema ? TODAS : lerLista(c.permissoes), ver: c.ver, utilizadores: n });

function nomeValido(v) {
  const nome = typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '';
  if (nome.length < 2 || nome.length > 60 || /[<>]/.test(nome)) throw new Falha(422, 'Indique um nome entre 2 e 60 caracteres.');
  return nome;
}
const ambitoValido = (v) => { if (!['todos', 'carteira'].includes(v)) throw new Falha(422, 'Escolha os clientes visíveis.'); return v; };
async function cargo(db, id) {
  const c = typeof id === 'string' ? await db.prepare('SELECT * FROM cargos WHERE id = ?').bind(id).first() : null;
  if (!c) throw new Falha(404, 'Cargo inexistente.');
  return c;
}
const nomeRepetido = (e) => /UNIQUE/i.test(String(e?.message)) ? new Falha(409, 'Já existe um cargo com este nome.') : e;

export async function listar(db, sessao) {
  exigir(sessao, 'equipa.consultar');
  await garantirCargosPadrao(db);
  const { results } = await db.prepare(`SELECT g.*, (SELECT COUNT(*) FROM utilizadores u WHERE u.cargo = g.id AND u.ativo = 1) AS n
    FROM cargos g ORDER BY g.sistema DESC, g.legado IS NOT NULL, g.nome`).all();
  return { catalogo: CATALOGO, cargos: results.map((c) => paraFront(c, c.n)) };
}

export async function criar(db, sessao, b) {
  exigir(sessao, 'cargos.gerir', 'Só o Administrador cria cargos.');
  const nome = nomeValido(b?.nome); const ambito = ambitoValido(b?.ambito); const permissoes = validarPermissoes(b?.permissoes ?? []);
  const id = 'cg_' + aleatorio(6); const agora = Date.now();
  try {
    await db.batch([
      db.prepare('INSERT INTO cargos (id,nome,sistema,legado,ambito,permissoes,ver,criado_em,atualizado_em) VALUES (?,?,0,NULL,?,?,1,?,?)')
        .bind(id, nome, ambito, JSON.stringify(permissoes), agora, agora),
      registoAuditoria(db, sessao.id, 'cargo.criado', 'cargo', id, { nome, ambito, permissoes }),
    ]);
  } catch (e) { throw nomeRepetido(e); }
  return { cargo: paraFront(await cargo(db, id)) };
}

// Edição com versão (dois administradores ao mesmo tempo não se sobrepõem). O Administrador de sistema é imutável.
export async function editar(db, sessao, b) {
  exigir(sessao, 'cargos.gerir', 'Só o Administrador edita permissões.');
  const c = await cargo(db, b?.id);
  if (c.sistema) throw new Falha(422, 'O cargo Administrador tem sempre todas as permissões e não pode ser alterado.');
  if (b.ver !== c.ver) throw new Falha(409, 'O cargo foi alterado entretanto. Atualize e tente novamente.');
  const nome = b.nome === undefined ? c.nome : nomeValido(b.nome);
  const ambito = b.ambito === undefined ? c.ambito : ambitoValido(b.ambito);
  const permissoes = b.permissoes === undefined ? lerLista(c.permissoes) : validarPermissoes(b.permissoes);
  const antes = lerLista(c.permissoes);
  try {
    await lote(db, [
      db.prepare('UPDATE cargos SET nome = ?, ambito = ?, permissoes = ?, ver = ver + 1, atualizado_em = ? WHERE id = ? AND ver = ?')
        .bind(nome, ambito, JSON.stringify(permissoes), Date.now(), c.id, c.ver),
      registoAuditoriaSeAlterou(db, sessao.id, 'cargo.permissoes_alteradas', 'cargo', c.id, {
    nome: nome !== c.nome ? { antes: c.nome, depois: nome } : undefined, ambito: ambito !== c.ambito ? { antes: c.ambito, depois: ambito } : undefined,
    adicionadas: permissoes.filter((k) => !antes.includes(k)), retiradas: antes.filter((k) => !permissoes.includes(k)) }),
    ], () => new Falha(409, 'O cargo foi alterado entretanto. Atualize e tente novamente.'));
  } catch (e) { throw nomeRepetido(e); }
  return { cargo: paraFront(await cargo(db, c.id)) };
}

// Só cargos sem nenhuma conta (ativa ou não): as contas desativadas guardam o cargo para o histórico.
export async function eliminar(db, sessao, b) {
  exigir(sessao, 'cargos.gerir', 'Só o Administrador elimina cargos.');
  const c = await cargo(db, b?.id);
  if (c.sistema) throw new Falha(422, 'O cargo Administrador não pode ser eliminado.');
  const { n } = await db.prepare('SELECT COUNT(*) AS n FROM utilizadores WHERE cargo = ?').bind(c.id).first();
  if (n > 0) throw new Falha(409, 'Este cargo tem contas atribuídas. Mude primeiro o cargo dessas contas.');
  await lote(db, [
    db.prepare('DELETE FROM cargos WHERE id = ? AND NOT EXISTS (SELECT 1 FROM utilizadores WHERE cargo = ?)').bind(c.id, c.id),
    registoAuditoriaSeAlterou(db, sessao.id, 'cargo.eliminado', 'cargo', c.id, { nome: c.nome }),
  ], () => new Falha(409, 'Este cargo tem contas atribuídas. Mude primeiro o cargo dessas contas.'));
  return { ok: true };
}

// Mudar o cargo de uma conta: nunca o próprio (o gabinete fica sempre com o Administrador que faz a alteração)
// e nunca o último Administrador ativo. As sessões da conta terminam para o menu e a reautenticação recomeçarem.
// Valida e prepara a mudança de cargo sem executar nada: conta, auditoria e fim das sessões vão no mesmo lote.
export async function prepararAtribuicao(db, sessao, b) {
  exigir(sessao, 'equipa.gerir', 'Só o Administrador gere contas da equipa.');
  const u = typeof b?.id === 'string' ? await db.prepare('SELECT id, nome, cargo, ativo FROM utilizadores WHERE id = ?').bind(b.id).first() : null;
  if (!u) throw new Falha(404, 'Utilizador inexistente.');
  if (u.id === sessao.id) throw new Falha(422, 'Não pode mudar o seu próprio cargo. Peça a outro Administrador.');
  const novo = await cargo(db, b?.cargo);
  if (novo.id === u.cargo) return { ok: true, sessoesTerminadas: 0, stmts: [] };
  // Decisão de 15/12: cargos antigos só ficam com as contas que já os tinham; ninguém é movido para eles.
  if (novo.legado) throw new Falha(422, 'Os cargos antigos não podem ser atribuídos. Escolha outro cargo.');
  const atual = u.cargo ? await db.prepare('SELECT * FROM cargos WHERE id = ?').bind(u.cargo).first() : null;
  if (atual?.sistema && !novo.sistema && u.ativo && !(await restaAdministrador(db, u.id))) throw new Falha(409, 'O gabinete ficaria sem Administrador ativo.');
  exigirReautenticacao(sessao);
  const { n } = await db.prepare('SELECT COUNT(*) AS n FROM sessoes WHERE utilizador = ?').bind(u.id).first();
  // O cargo só muda se ainda for o que foi lido; senão a auditoria recua o lote e responde 409. As sessões terminam depois da auditoria.
  const stmts = [
    db.prepare('UPDATE utilizadores SET cargo = ?, perfil = ? WHERE id = ? AND cargo IS ?').bind(novo.id, PERFIL_DO_CARGO(novo), u.id, u.cargo ?? null),
    registoAuditoriaSeAlterou(db, sessao.id, 'utilizador.cargo_alterado', 'utilizador', u.id, { de: atual?.nome || null, para: novo.nome, sessoesTerminadas: n }),
    db.prepare('DELETE FROM sessoes WHERE utilizador = ?').bind(u.id),
  ];
  return { ok: true, sessoesTerminadas: n, stmts };
}
export const CONFLITO_CARGO = () => new Falha(409, 'A conta foi alterada entretanto. Atualize e tente novamente.');
export async function atribuir(db, sessao, b) {
  const { stmts, ...resposta } = await prepararAtribuicao(db, sessao, b);
  if (stmts.length) await lote(db, stmts, CONFLITO_CARGO);
  return resposta;
}

// Garante, antes de desativar, que fica pelo menos um Administrador ativo além do alvo.
export async function restaAdministrador(db, alvoId) {
  const { n } = await db.prepare('SELECT COUNT(*) AS n FROM utilizadores u JOIN cargos g ON g.id = u.cargo WHERE g.sistema = 1 AND u.ativo = 1 AND u.id <> ?').bind(alvoId).first();
  return n >= 1;
}
