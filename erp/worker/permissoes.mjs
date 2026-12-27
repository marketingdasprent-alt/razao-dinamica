// Cargos e permissões da equipa (DECISIONS 2026-12-15). O Worker decide sempre a partir do cargo lido a cada pedido.
import { Falha } from './util.mjs';

// Catálogo: só ações que a API suporta. "base" = incluído em todos os cargos (a carteira limita o que se vê).
// acao: consultar | criar | editar | eliminar | especifica. requer: permissões de que esta depende.
export const CATALOGO = [
  { area: 'clientes', rotulo: 'Clientes e ficha', acoes: [
    { acao: 'consultar', base: true },
    { chave: 'clientes.criar', acao: 'criar', rotulo: 'Criar clientes e importar CSV' },
    { chave: 'clientes.editar', acao: 'editar', rotulo: 'Editar dados do cliente' },
    { chave: 'clientes.avenca', acao: 'especifica', rotulo: 'Definir a avença mensal' }] },
  { area: 'obrigacoes', rotulo: 'Obrigações fiscais', acoes: [
    { acao: 'consultar', base: true },
    { chave: 'obrigacoes.editar', acao: 'editar', rotulo: 'Alterar estado e comentar' },
    { chave: 'obrigacoes.concluir', acao: 'especifica', rotulo: 'Submeter, concluir ou marcar não aplicável', requer: ['obrigacoes.editar'] },
    { chave: 'obrigacoes.regras', acao: 'especifica', rotulo: 'Validar regras e confirmar regime de IVA' }] },
  { area: 'tarefas', rotulo: 'Tarefas', acoes: [
    { acao: 'consultar', base: true },
    { chave: 'tarefas.criar', acao: 'criar', rotulo: 'Criar tarefas' },
    { chave: 'tarefas.editar', acao: 'editar', rotulo: 'Editar, concluir e reabrir as suas tarefas' },
    { chave: 'tarefas.editar_todas', acao: 'especifica', rotulo: 'Editar tarefas de outras pessoas', requer: ['tarefas.editar'] }] },
  { area: 'horas', rotulo: 'Registo de horas', acoes: [
    { acao: 'consultar', base: true, nota: 'As suas horas' },
    { chave: 'horas.registar', acao: 'criar', rotulo: 'Registar, corrigir e apagar as suas horas' },
    { chave: 'horas.consultar_equipa', acao: 'especifica', rotulo: 'Consultar horas da equipa' },
    { chave: 'horas.gerir_equipa', acao: 'especifica', rotulo: 'Corrigir e apagar horas da equipa', requer: ['horas.consultar_equipa'] }] },
  { area: 'documentos', rotulo: 'Documentos', acoes: [
    { acao: 'consultar', base: true },
    { chave: 'documentos.criar', acao: 'criar', rotulo: 'Carregar documentos' }] },
  { area: 'pedidos', rotulo: 'Pedidos de documentos', acoes: [
    { acao: 'consultar', base: true },
    { chave: 'pedidos.criar', acao: 'criar', rotulo: 'Criar pedidos' },
    { chave: 'pedidos.editar', acao: 'editar', rotulo: 'Mudar estado e ligar documentos' }] },
  { area: 'comunicacao', rotulo: 'Comunicação', acoes: [
    { acao: 'consultar', base: true },
    { chave: 'comunicacao.criar', acao: 'criar', rotulo: 'Registar contactos' },
    { chave: 'comunicacao.editar', acao: 'editar', rotulo: 'Mudar estado dos contactos' }] },
  { area: 'cofre', rotulo: 'Cofre de acessos', acoes: [
    { acao: 'consultar', base: true, nota: 'Lista de acessos, sem credenciais' },
    { chave: 'acessos.criar', acao: 'criar', rotulo: 'Registar acessos e credenciais' },
    { chave: 'acessos.editar', acao: 'editar', rotulo: 'Editar acessos e credenciais' },
    { chave: 'cofre.revelar', acao: 'especifica', rotulo: 'Revelar e copiar credenciais (palavra-passe conforme a conta)' },
    { chave: 'cofre.registo', acao: 'especifica', rotulo: 'Consultar o registo do cofre' }] },
  { area: 'portal', rotulo: 'Contas do portal do cliente', acoes: [
    { chave: 'portal.consultar', acao: 'consultar', rotulo: 'Ver contas do portal' },
    { chave: 'portal.criar', acao: 'criar', rotulo: 'Criar contas do portal', requer: ['portal.consultar'] },
    { chave: 'portal.editar', acao: 'editar', rotulo: 'Desativar contas e repor palavra-passe', requer: ['portal.consultar'] }] },
  { area: 'equipa', rotulo: 'Equipa e cargos', acoes: [
    { chave: 'equipa.consultar', acao: 'consultar', rotulo: 'Ver a equipa e os cargos' },
    { chave: 'equipa.gerir', acao: 'especifica', rotulo: 'Gerir contas da equipa', soAdmin: true },
    { chave: 'cargos.gerir', acao: 'especifica', rotulo: 'Criar cargos e editar permissões', soAdmin: true }] },
  { area: 'acompanhamento', rotulo: 'Acompanhamento da produção', acoes: [
    { chave: 'acompanhamento.consultar', acao: 'consultar', rotulo: 'Ver documentos em atraso, entregas e atividade da equipa' }] },
  { area: 'auditoria', rotulo: 'Auditoria', acoes: [
    { chave: 'auditoria.consultar', acao: 'consultar', rotulo: 'Consultar o registo de ações' }] },
];
export const TODAS = CATALOGO.flatMap((a) => a.acoes.filter((x) => x.chave).map((x) => x.chave));
export const SO_ADMIN = CATALOGO.flatMap((a) => a.acoes.filter((x) => x.soAdmin).map((x) => x.chave));
export const EDITAVEIS = TODAS.filter((k) => !SO_ADMIN.includes(k));
const REQUER = Object.fromEntries(CATALOGO.flatMap((a) => a.acoes.filter((x) => x.requer).map((x) => [x.chave, x.requer])));

// Cargos iniciais. Os legados existem só para contas antigas (CC, TC, AU) e mantêm o acesso que tinham;
// o destino dessas contas é decisão do Luiz. As listas espelham migrations/0017_cargos.sql (teste em tests/cargos.test.mjs).
export const ADMINISTRADOR = 'administrador';
export const INICIAIS = {
  administrador: { nome: 'Administrador', sistema: 1, legado: null, ambito: 'todos', permissoes: TODAS },
  administrativo: { nome: 'Administrativo', sistema: 0, legado: null, ambito: 'todos', permissoes: [
    'clientes.criar', 'clientes.editar', 'clientes.avenca', 'obrigacoes.editar', 'obrigacoes.concluir', 'obrigacoes.regras', 'tarefas.criar', 'tarefas.editar', 'tarefas.editar_todas',
    'horas.registar', 'horas.consultar_equipa', 'horas.gerir_equipa', 'documentos.criar', 'pedidos.criar', 'pedidos.editar', 'comunicacao.criar', 'comunicacao.editar',
    'acessos.criar', 'acessos.editar', 'cofre.revelar', 'portal.consultar', 'portal.criar', 'portal.editar', 'equipa.consultar'] },
  'legado-cc': { nome: 'Contabilista (antigo)', sistema: 0, legado: 'CC', ambito: 'carteira', permissoes: [
    'clientes.criar', 'clientes.editar', 'obrigacoes.editar', 'obrigacoes.concluir', 'tarefas.criar', 'tarefas.editar', 'horas.registar', 'horas.consultar_equipa',
    'documentos.criar', 'pedidos.criar', 'pedidos.editar', 'comunicacao.criar', 'comunicacao.editar', 'portal.consultar', 'portal.criar', 'portal.editar'] },
  'legado-tc': { nome: 'Técnico (antigo)', sistema: 0, legado: 'TC', ambito: 'carteira', permissoes: [
    'obrigacoes.editar', 'tarefas.criar', 'tarefas.editar', 'horas.registar', 'documentos.criar', 'pedidos.criar', 'pedidos.editar', 'comunicacao.criar', 'comunicacao.editar'] },
  // auditoria.consultar acrescentada pela migração 0018 (decisão de 15/12).
  'legado-au': { nome: 'Auditor (antigo)', sistema: 0, legado: 'AU', ambito: 'todos', permissoes: ['horas.consultar_equipa', 'auditoria.consultar'] },
};
// Cargos normais oferecidos a contas novas (sem o rótulo "antigo"). Criados na primeira utilização, sem migração, e nunca
// alteram os existentes (INSERT OR IGNORE). O "Proprietário" é só de leitura: acompanha a produção, não altera nada.
export const PADRAO = {
  contabilista: { nome: 'Contabilista', ambito: 'carteira', permissoes: INICIAIS['legado-cc'].permissoes },
  tecnico: { nome: 'Técnico', ambito: 'carteira', permissoes: INICIAIS['legado-tc'].permissoes },
  auditor: { nome: 'Auditor', ambito: 'todos', permissoes: INICIAIS['legado-au'].permissoes },
  proprietario: { nome: 'Proprietário', ambito: 'todos', permissoes: ['acompanhamento.consultar', 'auditoria.consultar', 'equipa.consultar', 'horas.consultar_equipa'] },
};
export async function garantirCargosPadrao(db) {
  const agora = Date.now();
  for (const [id, c] of Object.entries(PADRAO)) {
    await db.prepare('INSERT OR IGNORE INTO cargos (id,nome,sistema,legado,ambito,permissoes,ver,criado_em,atualizado_em) VALUES (?,?,0,NULL,?,?,1,?,?)')
      .bind(id, c.nome, c.ambito, JSON.stringify([...c.permissoes].sort()), agora, agora).run();
  }
}
export const CARGO_DO_PERFIL = { SG: 'administrador', AD: 'administrador', AF: 'administrativo', CC: 'legado-cc', TC: 'legado-tc', AU: 'legado-au' };
// Código guardado em utilizadores.perfil (coluna antiga com CHECK) para cargos novos: AU nunca dá acesso por si, falha fechado.
export const PERFIL_DO_CARGO = (c) => (c?.sistema ? 'AD' : c?.id === 'administrativo' ? 'AF' : c?.legado || 'AU');

export async function garantirCargoInicial(db, id) {
  const c = INICIAIS[id]; if (!c) return;
  await db.prepare('INSERT OR IGNORE INTO cargos (id,nome,sistema,legado,ambito,permissoes,ver,criado_em,atualizado_em) VALUES (?,?,?,?,?,?,1,?,?)')
    .bind(id, c.nome, c.sistema, c.legado, c.ambito, JSON.stringify(c.permissoes), Date.now(), Date.now()).run();
}

// Acesso efetivo: cargo de sistema tem tudo; sem cargo, nada (falha fechado).
export function acessoDe(cargo) {
  if (!cargo) return { cargoInfo: null, permissoes: new Set(), ambito: 'carteira' };
  let lista = []; try { lista = JSON.parse(cargo.permissoes || '[]'); } catch { lista = []; }
  const permissoes = new Set(cargo.sistema ? TODAS : lista.filter((k) => EDITAVEIS.includes(k)));
  return { cargoInfo: { id: cargo.id, nome: cargo.nome, sistema: !!cargo.sistema, legado: cargo.legado || null }, permissoes, ambito: cargo.ambito === 'todos' ? 'todos' : 'carteira' };
}
export async function carregarAcesso(db, u) {
  const cargo = u?.cargo ? await db.prepare('SELECT * FROM cargos WHERE id = ?').bind(u.cargo).first() : null;
  return acessoDe(cargo);
}

export const tem = (s, chave) => !!s?.permissoes?.has?.(chave);
// Lugar possível como responsável de cliente: '' (nenhum), 'cc', 'tc' ou 'ambos'. Cargos antigos guardam o lugar que tinham.
export function lugarResponsavel(a) {
  if (!a?.cargoInfo || a.cargoInfo.legado === 'AU' || !tem(a, 'obrigacoes.editar')) return '';
  return a.cargoInfo.legado === 'CC' ? 'cc' : a.cargoInfo.legado === 'TC' ? 'tc' : 'ambos';
}
// Rótulo de quem agiu no histórico das obrigações: código antigo para os cargos iniciais (histórico igual), nome nos cargos novos.
export const rotuloAutor = (s) => !s?.cargoInfo || INICIAIS[s.cargoInfo.id] ? s?.perfil : s.cargoInfo.nome;
export function exigir(s, chave, mensagem = 'Sem permissão para esta ação.') { if (!tem(s, chave)) throw new Falha(403, mensagem); }
// Âmbito da carteira: "todos" vê todos os clientes; "carteira" só aqueles em que é contabilista ou técnico responsável.
export const podeLer = (s, c) => !!c && (s?.ambito === 'todos' || c.cc === s?.id || c.tc === s?.id);

// Valida uma lista enviada pelo cliente: só chaves editáveis, sem duplicados e com as dependências.
export function validarPermissoes(lista) {
  if (!Array.isArray(lista) || lista.some((k) => typeof k !== 'string')) throw new Falha(422, 'Lista de permissões inválida.');
  const s = new Set(lista);
  for (const k of s) {
    if (SO_ADMIN.includes(k)) throw new Falha(422, 'Gerir contas da equipa e cargos é exclusivo do Administrador.');
    if (!EDITAVEIS.includes(k)) throw new Falha(422, 'Permissão desconhecida.');
    for (const r of REQUER[k] || []) if (!s.has(r)) throw new Falha(422, 'Permissão incompleta: ative também a permissão de que esta depende.');
  }
  return [...s].sort();
}
