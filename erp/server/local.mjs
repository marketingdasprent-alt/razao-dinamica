import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarRegisto, falha } from './registo.mjs';

const porta = Number(process.env.RD_PORT || 4181);
const origem = 'http://127.0.0.1:' + porta;
const pasta = fileURLToPath(new URL('../.local/', import.meta.url));
await mkdir(pasta, { recursive: true });
const store = criarRegisto(process.env.RD_DB || join(pasta, 'backoffice.sqlite'));
const contas = new Map();
const perfis = new Set(store.dados.ROLES.map(({ id }) => id));
const ficheiros = new Map([
  ['/', ['index.html', 'text/html']], ['/app.js', ['app.js', 'text/javascript']],
  ['/data.js', ['data.js', 'text/javascript']], ['/legal-data.js', ['legal-data.js', 'text/javascript']], ['/styles.css', ['styles.css', 'text/css']],
  ...['branca', 'colorida'].map(cor => {
    const path = 'assets/logo-razao-dinamica-' + cor + '.png';
    return ['/' + path, [path, 'image/png']];
  }),
]);

async function json(req) {
  if (req.headers.origin !== origem || req.headers['content-type'] !== 'application/json') {
    throw falha(403, 'Pedido de origem inválida.');
  }
  let texto = '';
  for await (const parte of req) {
    texto += parte;
    if (Buffer.byteLength(texto) > 65536) throw falha(413, 'Pedido demasiado longo.');
  }
  try { return JSON.parse(texto); } catch { throw falha(400, 'Pedido inválido.'); }
}

function responder(res, status, corpo) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(corpo));
}

function sessao(req, res) {
  const token = /(?:^|; *)rd_local=([a-f0-9]{48})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
  if (token && contas.has(token)) return contas.get(token);
  const novo = randomBytes(24).toString('hex');
  const conta = { role: 'AD' };
  contas.set(novo, conta);
  res.setHeader('Set-Cookie', 'rd_local=' + novo + '; Path=/; HttpOnly; SameSite=Strict');
  return conta;
}

const servidor = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.headers.host !== '127.0.0.1:' + porta) return responder(res, 403, { erro: 'Endereço local inválido.' });
  try {
    const path = new URL(req.url, origem).pathname;
    if (path === '/api/fluxo') {
      if (req.method === 'GET') {
        const { role } = sessao(req, res);
        return responder(res, 200, { role, eventos: store.listar(role), clientes: store.carteira.listar(role), tarefas: store.tarefas.listar(role) });
      }
      if (req.method === 'POST') {
        const { role } = sessao(req, res);
        const body = await json(req);
        return responder(res, 200, { eventos: store.alterar(role, body?.pedidos) });
      }
    }
    if (path === '/api/perfil' && req.method === 'POST') {
      const body = await json(req);
      if (!perfis.has(body?.role)) throw falha(400, 'Perfil inválido.');
      const conta = sessao(req, res);
      conta.role = body.role;
      return responder(res, 200, { role: conta.role, eventos: store.listar(conta.role), clientes: store.carteira.listar(conta.role), tarefas: store.tarefas.listar(conta.role) });
    }
    if (req.method === 'POST' && ['/api/clientes', '/api/clientes/prever'].includes(path)) {
      const { role } = sessao(req, res);
      const body = await json(req);
      if (path.endsWith('/prever')) return responder(res, 200, { linhas: store.carteira.prever(role, body?.csv) });
      return responder(res, 200, { cliente: store.carteira.gravar(role, body?.cliente) });
    }
    if (path === '/api/tarefas' && req.method === 'POST') {
      const body = await json(req);
      return responder(res, 200, { tarefa: store.tarefas.operar(sessao(req, res).role, body) });
    }
    const ficheiro = req.method === 'GET' && ficheiros.get(path);
    if (!ficheiro) return responder(res, 404, { erro: 'Endereço indisponível.' });
    const [nome, tipo] = ficheiro;
    const dados = await readFile(new URL('../backoffice/' + nome, import.meta.url));
    res.writeHead(200, { 'Content-Type': tipo + (tipo.startsWith('text/') ? '; charset=utf-8' : '') });
    res.end(dados);
  } catch (error) {
    if (!error.status) console.error(error);
    responder(res, error.status || 500, { erro: error.status ? error.message : 'Não foi possível concluir o pedido.' });
  }
});
servidor.listen(porta, '127.0.0.1', () => console.log('ERP local: ' + origem));
