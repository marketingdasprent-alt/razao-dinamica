import { randomUUID } from 'node:crypto';

const estados = ['Ativo', 'Em onboarding', 'Suspenso'];
const regimes = ['mensal', 'trimestral', 'isento53'];
const tipos = ['Coletiva', 'Singular', 'Sem fins lucrativos'];
const colunas = { nome: 'name', nif: 'nif', tipo: 'type', estado: 'status', regime: 'regime',
  cc: 'cc', tecnico: 'tc', cae: 'cae', email: 'email', telefone: 'phone', servicos: 'tags' };

export const errosHttp = (status, message) => Object.assign(new Error(message), { status });
const nifLimpo = value => String(value ?? '').replace(/[ .-]/g, '');

function lerCsv(texto) {
  if (typeof texto !== 'string' || texto.length > 45000) throw errosHttp(422, 'Utilize um CSV UTF-8 de até 45 000 caracteres.');
  const raw = texto.replace(/^\uFEFF/, '');
  const sep = raw.split(/\r?\n/, 1)[0].includes(';') ? ';' : ',';
  const registos = [];
  let row = [], campo = '', quoted = false, encerrado = false, linha = 1, inicio = 1;
  function adicionar() {
    row.push(campo); campo = ''; encerrado = false;
  }
  function guardar() {
    adicionar();
    if (row.some(c => c.trim())) registos.push({ linha: inicio, row });
    row = [];
  }
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (quoted) {
      if (c === '"' && raw[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') { quoted = false; encerrado = true; }
      else { campo += c; if (c === '\n') linha++; }
    } else if (c === sep) adicionar();
    else if (c === '\r' || c === '\n') {
      if (c === '\r' && raw[i + 1] === '\n') i++;
      guardar(); inicio = ++linha;
    } else if (c === '"' && !campo && !encerrado) quoted = true;
    else if (c === '"' || encerrado) throw errosHttp(422, 'Aspas inválidas na linha ' + linha + '.');
    else campo += c;
  }
  if (quoted) throw errosHttp(422, 'Aspas por fechar no CSV.');
  guardar();
  if (registos.length > 201) throw errosHttp(422, 'A prévia aceita até 200 registos.');
  return registos;
}

export function criarCarteira(db, dados, actores) {
  db.exec(`create table if not exists carteira_clientes (
    id text primary key, nif text not null unique, dados text not null, ver integer not null
  ) strict;`);
  const query = db.prepare('select dados, ver from carteira_clientes');
  const save = db.prepare(`insert into carteira_clientes values (?, ?, ?, ?)
    on conflict(id) do update set nif=excluded.nif, dados=excluded.dados, ver=excluded.ver`);
  function todos() {
    const mapa = new Map(dados.clients.map(c => [c.id, { ...c, ver: 0 }]));
    for (const row of query.all()) {
      const c = JSON.parse(row.dados);
      mapa.set(c.id, { ...mapa.get(c.id), ...c, ver: row.ver });
    }
    return mapa;
  }
  function podeLer(role, c) {
    return true;
  }
  function podeEditar(role, c) {
    return ['AD', 'AF'].includes(role) && podeLer(role, c);
  }
  function validar(role, input, anterior) {
    const txt = (key, limite) => {
      const v = input?.[key] ?? '';
      if (typeof v !== 'string' || v.length > limite) throw errosHttp(422, 'Verifique o campo ' + key + '.');
      return v.trim();
    };
    const name = txt('name', 130), nif = nifLimpo(txt('nif', 20)), type = txt('type', 30);
    const status = txt('status', 30), regime = txt('regime', 20), cc = txt('cc', 10), tc = txt('tc', 10);
    const cae = txt('cae', 5), email = txt('email', 160), phone = txt('phone', 40);
    const tags = txt('tags', 200).split('|').map(v => v.trim()).filter(Boolean);
    if (!name) throw errosHttp(422, 'Indique o nome do cliente.');
    if (!/^999\d{6}$/.test(nif)) throw errosHttp(422, 'Use um NIF fictício de nove algarismos a começar por 999.');
    if (!tipos.includes(type) || !estados.includes(status) || !regimes.includes(regime)) throw errosHttp(422, 'Verifique o tipo, o estado e o regime de IVA.');
    if (!dados.users.some(u => u.id === cc && u.role === 'CC') || !dados.users.some(u => u.id === tc && u.role === 'TC')) {
      throw errosHttp(422, 'Seleccione um contabilista e um técnico válidos.');
    }
    if (!podeEditar(role, { cc, tc }) || (anterior && !podeEditar(role, anterior))) {
      throw errosHttp(403, 'Sem permissão para alterar esta carteira.');
    }
    if (cae && !/^\d{5}$/.test(cae)) throw errosHttp(422, 'O CAE deve ter cinco algarismos.');
    if (email && !/^[\w.+-]+@[\w.-]+\.invalid$/i.test(email)) throw errosHttp(422, 'Use um email fictício com domínio .invalid.');
    if (phone && !/^[+\d ().-]{5,40}$/.test(phone)) throw errosHttp(422, 'Verifique o telefone.');
    return { name, nif, type, status, regime, cc, tc, cae, email, phone, tags };
  }

  function gravar(role, input) {
    if (!['AD', 'AF'].includes(role)) throw errosHttp(403, 'O perfil tem acesso só de leitura à carteira.');
    if (!input || typeof input !== 'object') throw errosHttp(422, 'Indique os dados do cliente.');
    db.exec('begin immediate');
    try {
      const lista = todos();
      const anterior = input.id ? lista.get(input.id) : null;
      if (input.id && (!anterior || !podeEditar(role, anterior))) throw errosHttp(404, 'Cliente indisponível.');
      if (anterior && input.ver !== anterior.ver) throw errosHttp(409, 'O cliente foi alterado. Volte à ficha e tente novamente.');
      const campos = validar(role, input, anterior);
      if ([...lista.values()].some(c => c.id !== anterior?.id && nifLimpo(c.nif) === campos.nif)) {
        throw errosHttp(409, 'Já existe um cliente com este NIF.');
      }
      const ver = (anterior?.ver || 0) + 1;
      const base = anterior || { id: 'L-' + randomUUID(), since: new Date().getFullYear(), debt: 0, fee: 0,
        contab: 'Por definir', workers: 0 };
      const c = { ...base, ...campos, ver, caeLabel: campos.cae === base.cae ? (base.caeLabel || '') : '' };
      save.run(c.id, c.nif, JSON.stringify(c), ver);
      db.exec('commit');
      return c;
    } catch (error) {
      db.exec('rollback');
      throw error;
    }
  }

  function prever(role, csv) {
    if (!['AD', 'AF'].includes(role)) throw errosHttp(403, 'Sem permissão para preparar importações.');
    const [header, ...registos] = lerCsv(csv);
    const campos = header?.row.map(c => c.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''));
    if (!campos || !registos.length || !['nome', 'nif', 'tipo', 'estado', 'regime', 'cc', 'tecnico'].every(c => campos.includes(c)) ||
        campos.some(c => !Object.hasOwn(colunas, c)) || new Set(campos).size !== campos.length) {
      throw errosHttp(422, 'Cabeçalho inválido. Use o modelo e retire colunas não suportadas.');
    }
    const nifs = new Set([...todos().values()].map(c => nifLimpo(c.nif)));
    return registos.map(({ linha, row }) => {
      try {
        if (row.length !== campos.length) throw errosHttp(422, 'Número de colunas diferente do cabeçalho.');
        const cliente = validar(role, Object.fromEntries(campos.map((c, i) => [colunas[c], row[i]])));
        if (nifs.has(cliente.nif)) throw errosHttp(422, 'NIF repetido na carteira ou no ficheiro.');
        nifs.add(cliente.nif);
        return { linha, cliente };
      } catch (erro) {
        if (!erro.status) throw erro;
        return { linha, erro: erro.message };
      }
    });
  }
  return { gravar, prever, obter: id => todos().get(id), listar: role => [...todos().values()].filter(c => podeLer(role, c)) };
}
