// Convenção de nomes dos ficheiros enviados: <cliente>_<tipo>_<mês>_<ano>, ex.: razao_dinamica_iva_12_26.pdf.
// Também aceita NIF em vez do nome, trimestre (t4) e ano com 4 algarismos. Sem armazenamento: só classifica.

// tipo no nome -> [rótulo, pasta da ficha]
export const TIPOS = {
  iva: ['IVA', 'Fiscal'], irc: ['IRC', 'Fiscal'], irs: ['IRS', 'Fiscal'], ies: ['IES', 'Fiscal'], saft: ['SAF-T', 'Fiscal'],
  dmr: ['DMR', 'Fiscal'], retencoes: ['Retenções na fonte', 'Fiscal'], selo: ['Imposto do selo', 'Fiscal'], modelo22: ['Modelo 22', 'Fiscal'],
  ss: ['Segurança Social', 'Segurança Social'], seguranca_social: ['Segurança Social', 'Segurança Social'], salarios: ['Salários', 'Segurança Social'], ferias: ['Mapa de férias', 'Segurança Social'],
  extrato: ['Extrato bancário', 'Financeiro'], faturas: ['Faturas', 'Financeiro'], recibos: ['Recibos', 'Financeiro'], banco: ['Extrato bancário', 'Financeiro'],
  contrato: ['Contrato', 'Contratos'],
};
const SUFIXOS = new Set(['lda', 'sa', 'unipessoal', 'ltd', 'limitada', 'sociedade', 'de', 'e']);

export const slug = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const nucleo = (t) => slug(t).split('_').filter((p) => p && !SUFIXOS.has(p)).join('_');

// clientes: [{ id, nome, nif }]. Devolve { cliente, tipo, rotulo, pasta, mes, trimestre, ano } ou { erro }.
export function classificar(ficheiro, clientes, hoje = new Date()) {
  const partes = slug(String(ficheiro ?? '').replace(/\.[a-z0-9]{2,5}$/i, '')).split('_').filter(Boolean);
  if (partes.length < 3) return { erro: 'Nome fora da convenção cliente_tipo_mês_ano.' };
  // Período no fim: [mês|tN] ano, ou só ano.
  const ano2 = (v) => /^\d{2}$/.test(v) ? 2000 + Number(v) : /^\d{4}$/.test(v) ? Number(v) : null;
  let ano = ano2(partes.at(-1)), mes = null, trimestre = null, fim = partes.length - 1;
  if (ano === null) return { erro: 'Falta o ano no fim do nome.' };
  const ant = partes[fim - 1];
  if (/^(0?[1-9]|1[0-2])$/.test(ant)) { mes = Number(ant); fim--; }
  else if (/^t[1-4]$/.test(ant)) { trimestre = Number(ant[1]); fim--; }
  // Ano isolado com 2 algarismos confunde-se com um mês (iva_12): exige 4 algarismos.
  if (mes === null && trimestre === null && partes.at(-1).length === 2) return { erro: 'Indique o mês e o ano, ou o ano com quatro algarismos.' };
  if (ano < 2000 || ano > hoje.getFullYear() + 1) return { erro: 'Ano inválido.' };
  // Tipo: o maior conjunto de partes reconhecido imediatamente antes do período.
  let tipo = null, ini = fim;
  for (let n = Math.min(2, fim - 1); n >= 1 && !tipo; n--) { const k = partes.slice(fim - n, fim).join('_'); if (TIPOS[k]) { tipo = k; ini = fim - n; } }
  if (!tipo) return { erro: 'Tipo de documento não reconhecido.' };
  const chave = partes.slice(0, ini).join('_');
  if (!chave) return { erro: 'Falta o cliente no início do nome.' };
  const achados = /^\d{9}$/.test(chave)
    ? clientes.filter((c) => String(c.nif).replace(/\D/g, '') === chave)
    : clientes.filter((c) => nucleo(c.nome) === nucleo(chave) || slug(c.nome) === chave);
  if (achados.length !== 1) return { erro: achados.length ? 'Mais de um cliente corresponde ao nome.' : 'Cliente não encontrado na carteira.' };
  const [rotulo, pasta] = TIPOS[tipo];
  return { cliente: achados[0].id, tipo, rotulo, pasta, mes, trimestre, ano };
}
