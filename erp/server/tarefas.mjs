function falha(status, message) {
  return Object.assign(new Error(message), { status });
}

const perfis = new Set(['AD', 'AF']);
const prioridades = new Set(['Baixa', 'Normal', 'Alta']);

export function criarTarefas(db, dados, carteira, actores) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS tarefas_avulsas (
      id TEXT PRIMARY KEY NOT NULL,
      cliente TEXT NOT NULL,
      titulo TEXT NOT NULL,
      responsavel TEXT NOT NULL,
      prazo TEXT NOT NULL,
      prioridade TEXT NOT NULL CHECK(prioridade IN ('Baixa', 'Normal', 'Alta')),
      estado TEXT NOT NULL CHECK(estado IN ('A fazer', 'Concluída')),
      autor TEXT NOT NULL,
      versao INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_tarefas_avulsas_cliente ON tarefas_avulsas(cliente);
  `);
  const buscar = db.prepare('SELECT * FROM tarefas_avulsas WHERE id = ?');
  const inserir = db.prepare(`INSERT INTO tarefas_avulsas
    (id, cliente, titulo, responsavel, prazo, prioridade, estado, autor, versao)
    VALUES (?, ?, ?, ?, ?, ?, 'A fazer', ?, 1)`);
  const mudar = db.prepare('UPDATE tarefas_avulsas SET estado = ?, versao = versao + 1 WHERE id = ? AND versao = ?');
  const listarRegistos = db.prepare('SELECT * FROM tarefas_avulsas ORDER BY prazo, titulo, id');

  const resposta = (r) => ({
    id: r.id, client: r.cliente, title: r.titulo, owner: r.responsavel, due: r.prazo,
    priority: r.prioridade, col: r.estado, author: r.autor, versao: r.versao, persisted: true
  });
  function visiveis(role) {
    return new Map(carteira.listar(role).map(c => [c.id, c]));
  }
  function responsaveis(c) {
    return dados.users.filter(u => u.role === 'AD' || u.role === 'AF' || c.cc === u.id || c.tc === u.id);
  }
  function dadosValidos(payload, clientes) {
    const { id, client, owner, due, priority } = payload;
    const title = typeof payload.title === 'string' ? payload.title.trim() : '';
    const c = clientes.get(client);
    if (!c) throw falha(404, 'Cliente indisponível.');
    if (typeof id !== 'string' || !/^A-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) {
      throw falha(400, 'Identificador inválido.');
    }
    if (!title || title.length > 120 || !prioridades.has(priority) || !responsaveis(c).some(u => u.id === owner)) {
      throw falha(400, 'Indique um título, um responsável da carteira e uma prioridade válidos.');
    }
    if (typeof due !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(due) ||
      Number.isNaN(Date.parse(due)) || new Date(due).toISOString().slice(0, 10) !== due) {
      throw falha(400, 'Indique um prazo válido.');
    }
    return [id, client, title, owner, due, priority];
  }
  function operar(role, payload) {
    if (!perfis.has(role)) throw falha(403, 'Sem permissão para alterar tarefas.');
    if (!payload || !['criar', 'concluir', 'reabrir'].includes(payload.acao)) throw falha(400, 'Acção inválida.');
    const clientes = visiveis(role);
    const actual = typeof payload.id === 'string' ? buscar.get(payload.id) : null;
    if (payload.acao === 'criar') {
      const entrada = dadosValidos(payload, clientes);
      if (actual) {
        const repeticao = [actual.id, actual.cliente, actual.titulo, actual.responsavel, actual.prazo, actual.prioridade];
        if (actual.autor !== actores[role] || !entrada.every((v, i) => v === repeticao[i])) {
          throw falha(409, 'Já existe uma tarefa com este identificador.');
        }
        return resposta(actual);
      }
      inserir.run(...entrada, actores[role]);
      return resposta(buscar.get(payload.id));
    }
    if (!actual || !clientes.has(actual.cliente)) throw falha(404, 'Tarefa indisponível.');
    if (role !== 'AD' && actores[role] !== actual.responsavel && actores[role] !== actual.autor) {
      throw falha(403, 'Só o responsável ou o autor pode alterar esta tarefa.');
    }
    const estado = payload.acao === 'concluir' ? 'Concluída' : 'A fazer';
    if (actual.estado === estado) return resposta(actual);
    if (!Number.isSafeInteger(payload.versao) || mudar.run(estado, actual.id, payload.versao).changes !== 1) {
      throw falha(409, 'A tarefa foi alterada. Actualize a página e tente novamente.');
    }
    return resposta(buscar.get(actual.id));
  }
  return {
    listar(role) {
      const clientes = visiveis(role);
      return listarRegistos.all().filter(r => clientes.has(r.cliente)).map(resposta);
    },
    operar
  };
}
