import { Falha, json } from './util.mjs';
import { accessAtivo, isento, verificarAccess } from './access.mjs';
import { tratar as encaminhar } from './rotas.mjs';
export { MODULOS_OCULTOS } from './rotas.mjs';
const CABECALHOS = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'sha256-2zUKuuNVl7emdei5JuCftho2B4k5QDFJu55AwUfHwtw='; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};

const liberadas = new Set([
  'publico/lead','leads','auth/entrar','auth/eu','auth/prazo','auth/sair','auth/palavra','auth/confirmar','arranque',
  'clientes','clientes/previa','clientes/prever','clientes/importar','acessos','acessos/pedido',
  'cofre/guardar','cofre/utilizadores','cofre/procurar','cofre/revelar','cofre/registo',
  // Ficha do cliente: tarefas, horas e documentos para o painel do cliente.
  'tarefas','tarefas/eventos','horas','horas/totais','horas/apagar','horas/corrigir','cronometro','documentos','documentos/acompanhamento','documentos/pasta','documentos/classificar','documentos/carregar','documentos/ficheiro','periodo','obrigacoes/manual',
  'obrigacoes/alterar','obrigacoes/impedimento','obrigacoes/manter','obrigacoes/regime/confirmar','obrigacoes/regras/validar',
  // Equipa: cadastro de colaboradores e cargos (só o Administrador gere; ver permissoes.mjs).
  'utilizadores','utilizadores/cargo','utilizadores/editar','utilizadores/trabalho','utilizadores/desativar','utilizadores/reativar','utilizadores/repor','utilizadores/cofre','utilizadores/sessoes/terminar','cargos','cargos/editar','cargos/eliminar'
]);
export async function tratar(req, env) {
  const url = new URL(req.url); const https = url.protocol === 'https:';
  if (!url.pathname.startsWith('/api/')) return null;
  if (!liberadas.has(url.pathname.slice(5))) throw new Falha(404, 'Módulo em desenvolvimento.');
  return encaminhar(req, env, true);
}

// Logs sem segredos: só nome, mensagem e 3 linhas da pilha, com valores sensíveis e cadeias longas omitidos.
const SENSIVEL = /\b((?:palavra|senha|password|segredo|cifra|token|hash|sal|iv|chave|cookie|authorization|pepper)[a-z_]*"?\s*[:=]\s*)("[^"]*"|'[^']*'|[^\s,;)}]+)/gi;
export const limparLog = (t) => String(t ?? '').replace(SENSIVEL, '$1[omitido]').replace(/[A-Za-z0-9+/_-]{24,}={0,2}/g, '[omitido]');
export function registarErro(e) {
  console.error('Erro interno', limparLog(e?.name || 'Error') + ': ' + limparLog(e?.message), limparLog(String(e?.stack || '').split('\n').slice(1, 4).join(' | ')));
}

export default {
  async fetch(req, env) {
    let resposta;
    try {
      const url = new URL(req.url);
      if (accessAtivo(env) && !isento(url, req.method) && !(await verificarAccess(req, env))) resposta = json(403, { erro: 'Acesso negado.' });
      else resposta = (await tratar(req, env)) || await env.ASSETS.fetch(req);
    } catch (e) {
      if (!e.status) registarErro(e);
      resposta = json(e.status || 500, e.status ? { ...(e.extra || {}), erro: e.message } : { erro: 'Não foi possível concluir o pedido.' });
    }
    const r = new Response(resposta.body, resposta);
    for (const [k, v] of Object.entries(CABECALHOS)) r.headers.set(k, v);
    if (env.HOMOLOGACAO === '1') r.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    return r;
  },
  // Geração diária (triggers.crons em wrangler.jsonc). As falhas por cliente ficam na base; um erro geral fica nos registos do Worker.
  async scheduled(_evento, env) {
    // Geração diária suspensa nesta distribuição.
  },
};
