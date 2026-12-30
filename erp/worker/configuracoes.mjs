// Configurações do gabinete (nome, contacto, preferências de alertas). Só o Administrador altera.
// Lista fechada de chaves: políticas de segurança (sessão, bloqueios, palavras-passe, reautenticação) NÃO passam por aqui e
// qualquer chave fora da lista é recusada, para uma configuração nunca poder enfraquecer a segurança.
import { Falha } from './util.mjs';
import { registoAuditoria } from './auth.mjs';
import { exigir } from './permissoes.mjs';

const texto = (max, { vazio = false } = {}) => (v) => {
  if (typeof v !== 'string') throw new Error('texto');
  const t = v.trim();
  if ((!vazio && !t) || t.length > max || /[\x00-\x1f\x7f]/.test(t)) throw new Error('texto');
  return t;
};
const email = (v) => {
  const t = typeof v === 'string' ? v.trim().toLowerCase() : '';
  if (t === '') return '';
  if (t.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) throw new Error('e-mail');
  return t;
};
const telefone = (v) => {
  const t = typeof v === 'string' ? v.trim() : '';
  if (t === '') return '';
  if (t.length > 30 || !/^[+0-9 ()-]+$/.test(t)) throw new Error('telefone');
  return t;
};
const booleano = (v) => { if (typeof v !== 'boolean') throw new Error('sim/não'); return v ? '1' : '0'; };
const inteiro = (min, max) => (v) => { if (!Number.isInteger(v) || v < min || v > max) throw new Error(`entre ${min} e ${max}`); return String(v); };

export const CHAVES = {
  'gabinete.nome': { padrao: 'Razão Dinâmica', valida: texto(120), rotulo: 'Nome do gabinete' },
  'gabinete.email': { padrao: '', valida: email, rotulo: 'E-mail de contacto' },
  'gabinete.telefone': { padrao: '', valida: telefone, rotulo: 'Telefone de contacto' },
  'alertas.prazos_ativo': { padrao: '1', valida: booleano, rotulo: 'Alertas de prazos' },
  'alertas.prazos_dias': { padrao: '5', valida: inteiro(1, 30), rotulo: 'Avisar com quantos dias de antecedência' },
  'alertas.documentos_ativo': { padrao: '1', valida: booleano, rotulo: 'Alertas de documentos pendentes' },
  'alertas.documentos_dias': { padrao: '7', valida: inteiro(1, 60), rotulo: 'Documentos pendentes há mais de (dias)' },
};

const paraFront = (c, v) => (c.padrao === '0' || c.padrao === '1' ? v === '1' : /^\d+$/.test(c.padrao) ? Number(v) : v);

export async function obter(db) {
  const { results } = await db.prepare('SELECT chave, valor FROM configuracoes').all();
  const gravados = new Map(results.map((r) => [r.chave, r.valor]));
  return Object.fromEntries(Object.entries(CHAVES).map(([k, c]) => [k, paraFront(c, gravados.has(k) ? gravados.get(k) : c.padrao)]));
}

// Valor bruto de uma chave conhecida (para o servidor, sem passar pelo front).
export async function valor(db, chave) { return (await obter(db))[chave]; }

export async function gravar(db, sessao, corpo) {
  exigir(sessao, 'equipa.gerir', 'Só o Administrador altera as configurações.');
  const entrada = corpo?.valores;
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) throw new Falha(422, 'Indique os valores a guardar.');
  const chaves = Object.keys(entrada);
  if (!chaves.length) throw new Falha(422, 'Indique os valores a guardar.');
  const desconhecidas = chaves.filter((k) => !Object.hasOwn(CHAVES, k));
  if (desconhecidas.length) throw new Falha(422, 'Há definições que não podem ser alteradas aqui.');
  const novos = {};
  for (const k of chaves) {
    try { novos[k] = CHAVES[k].valida(entrada[k]); } catch (e) { throw new Falha(422, `Valor inválido em "${CHAVES[k].rotulo}" (${e.message}).`); }
  }
  const antes = await obter(db); const agora = Date.now();
  const alterados = chaves.filter((k) => String(antes[k] === true ? '1' : antes[k] === false ? '0' : antes[k]) !== novos[k]);
  if (alterados.length) {
    await db.batch([
      ...alterados.map((k) => db.prepare('INSERT INTO configuracoes (chave, valor, atualizado_em, atualizado_por) VALUES (?,?,?,?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor, atualizado_em=excluded.atualizado_em, atualizado_por=excluded.atualizado_por')
        .bind(k, novos[k], agora, sessao.id)),
      registoAuditoria(db, sessao.id, 'configuracoes.alteradas', 'configuracoes', null, { chaves: alterados }),
    ]);
  }
  return { configuracoes: await obter(db), alteradas: alterados.length };
}
