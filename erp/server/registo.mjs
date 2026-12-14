import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { runInNewContext } from 'node:vm';
import { criarCarteira } from './carteira.mjs';
import { criarTarefas } from './tarefas.mjs';

const window = {};
runInNewContext(readFileSync(new URL('../backoffice/data.js', import.meta.url), 'utf8'), { window });
const dados = window.RD;
const actores = { AF: 'u7', AD: 'u8' };

export function falha(status, message) {
  return Object.assign(new Error(message), { status });
}

export function criarRegisto(ficheiro) {
  const db = new DatabaseSync(ficheiro);
  const carteira = criarCarteira(db, dados, actores);
  const tarefas = criarTarefas(db, dados, carteira, actores);
  db.exec(`
    pragma busy_timeout = 5000;
    create table if not exists eventos (
      id integer primary key, chave text not null, cliente text not null, dados text not null
    ) strict;
    create index if not exists eventos_chave on eventos(chave, id);
  `);
  const ultimo = db.prepare('select id, dados from eventos where chave = ? order by id desc limit 1');
  const inserir = db.prepare('insert into eventos(chave, cliente, dados) values (?, ?, ?)');
  const todos = db.prepare('select id, dados from eventos order by id');

  function base({ y, m, c, o }) {
    if (!Number.isInteger(y) || y < 2000 || y > 2099 || !Number.isInteger(m) || m < 0 || m > 11) {
      throw falha(400, 'Indique um período válido.');
    }
    const cliente = carteira.obter(c);
    const obrigacao = dados.OBLIGATIONS.find(item => item.id === o);
    if (!cliente || !obrigacao) throw falha(404, 'Obrigação indisponível.');
    const cell = dados.getMonth(y, m).find(row => row.client.id === c)?.cells[o];
    if (!cell) throw falha(404, 'Obrigação indisponível.');
    return { cell, cliente, chave: [y, m, c, o].join('|') };
  }
  function podeLer(role, cliente) {
    return true;
  }
  function obter(chave) {
    const row = ultimo.get(chave);
    return row ? { ...JSON.parse(row.dados), ver: row.id } : null;
  }
  function destinos(st, prev) {
    return (dados.TRANSITIONS[st] || []).map(destino => destino === 'prev' ? prev : destino).filter(Boolean);
  }
  function transicoes(alvo) {
    const { cell, chave } = base(alvo);
    const estado = obter(chave) || cell;
    return Array.from(destinos(estado.st, estado.prev));
  }
  function texto(valor, limite) {
    if (valor == null) return '';
    if (typeof valor !== 'string' || valor.length > limite) throw falha(400, 'Verifique o comprimento dos campos.');
    return valor.trim();
  }

  function alterar(role, pedidos) {
    if (!['AD', 'AF'].includes(role)) throw falha(403, 'O perfil tem acesso só de leitura.');
    if (!Array.isArray(pedidos) || !pedidos.length || pedidos.length > 100) throw falha(400, 'Indique as obrigações a alterar.');
    db.exec('begin immediate');
    try {
      const eventos = pedidos.map(pedido => {
        if (!pedido || typeof pedido !== 'object') throw falha(400, 'Pedido inválido.');
        const { y, m, c, o, st, ver } = pedido;
        const { cell, cliente, chave } = base(pedido);
        if (!podeLer(role, cliente) || false) {
          throw falha(403, 'Sem permissão para esta obrigação ou operação.');
        }
        if (!cell.due) throw falha(422, 'Esta obrigação não se aplica ao cliente no período.');
        const anterior = obter(chave);
        const actual = anterior || cell;
        if ((anterior?.ver || 0) !== ver) throw falha(409, 'A obrigação foi alterada. Reveja o estado e tente novamente.');
        const comentario = texto(pedido.comentario, 500);
        const undo = pedido.anular === true;
        if (undo && (!anterior || anterior.tipo !== 'estado' || anterior.role !== role || anterior.from !== st)) {
          throw falha(409, 'Já não é possível anular esta alteração.');
        }
        const evid = undo ? anterior.evidAnterior : texto(pedido.evid, 200) || actual.evid || '';
        const motivo = texto(pedido.motivo, 500);
        const tipo = undo ? 'anulacao' : comentario ? 'comentario' : 'estado';
        if (!undo && (tipo === 'comentario' ? st !== actual.st : !destinos(actual.st, actual.prev).includes(st))) {
          throw falha(422, 'Esta alteração não é permitida no estado actual.');
        }
        if (tipo === 'estado' && dados.NEEDS_REASON(actual.st, st) && !motivo) throw falha(422, 'Indique o motivo da transição.');
        if (tipo === 'estado' && st === 'su' && !evid) throw falha(422, 'Indique a referência do comprovativo.');
        const prev = undo ? anterior.prevAnterior : st === 'bl' ? (actual.st === 'bl' ? actual.prev : actual.st) : null;
        const actor = dados.users.find(user => user.id === actores[role]);
        const evento = { y, m, c, o, from: actual.st, st, prev, evid, motivo, comentario, tipo, role,
          evidAnterior: actual.evid || '', prevAnterior: actual.prev || null,
          actor: actor.name, at: new Date().toISOString() };
        const { lastInsertRowid } = inserir.run(chave, c, JSON.stringify(evento));
        return { ...evento, ver: Number(lastInsertRowid) };
      });
      db.exec('commit');
      return eventos;
    } catch (error) {
      db.exec('rollback');
      throw error;
    }
  }

  function listar(role) {
    return todos.all().map(row => ({ ...JSON.parse(row.dados), ver: row.id }))
      .filter(evento => podeLer(role, carteira.obter(evento.c)));
  }

  return { base, transicoes, alterar, listar, dados, carteira, tarefas, fechar: () => db.close() };
}
