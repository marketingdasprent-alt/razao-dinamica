// Regras de obrigações. Fontes e estado em docs/OBRIGACOES-REGRAS.md. Todas [por validar] até haver aprovação registada
// (tabela obrigacoes_regras_validacao). "confirmado: false" = prazo não confirmado em fonte oficial: não gera obrigações.
// due = [meses após o mês de referência, dia]; dia 0 = último dia do mês. "agosto" = destino [mês 0-11, dia] quando o prazo cai em agosto.
const IVA = (c, m) => !c.regime_por_definir && (c.regime === 'mensal' || (c.regime === 'trimestral' && (m + 1) % 3 === 0));
const comIva = (c) => !c.regime_por_definir && c.regime !== 'nenhum';
const FPF = 'Portal das Finanças, Calendário fiscal 2026 (Quadro resumo de declarações)';
const FPP = 'Portal das Finanças, Calendário fiscal 2026 (Quadro resumo de pagamentos)';
const FSS = 'Segurança Social, Guias práticos (declaração de remunerações e pagamento de contribuições)';
export const OBRIGACOES = [
  { id: 'efat', nome: 'Comunicação de faturas (e-fatura/SAF-T)', due: [1, 5], aplica: comIva, aplicaDesc: 'com IVA definido', fonte: FPF + ': comunicação dos elementos das faturas', confirmado: true, agosto: [7, 31] },
  { id: 'ivad', nome: 'Declaração periódica de IVA', due: [2, 20], aplica: IVA, aplicaDesc: 'regime mensal; trimestral no fecho do trimestre', fonte: FPF + ': IVA, declaração periódica (mensal e trimestral)', confirmado: true, agosto: [8, 20] },
  { id: 'ivap', nome: 'Pagamento do IVA', due: [2, 25], aplica: IVA, aplicaDesc: 'regime mensal; trimestral no fecho do trimestre', fonte: FPP + ': IVA, regime mensal e trimestral', confirmado: true, agosto: [8, 25] },
  { id: 'recap', nome: 'Declaração recapitulativa de IVA', due: [1, 20], aplica: (c) => !c.regime_por_definir && !!c.intracom, aplicaDesc: 'operações intracomunitárias', fonte: FPF + ': IVA, declaração recapitulativa (envio mensal)', confirmado: true, agosto: [7, 31] },
  { id: 'dmr', nome: 'Declaração mensal de remunerações (AT)', due: [1, 10], aplica: (c) => c.trabalhadores > 0, aplicaDesc: 'com trabalhadores', fonte: FPF + ': IRS, declaração mensal de remunerações', confirmado: true, agosto: [7, 31] },
  { id: 'ret', nome: 'Pagamento de retenções IRS/IRC', due: [1, 20], aplica: (c) => c.trabalhadores > 0, aplicaDesc: 'com trabalhadores (retenção na fonte)', fonte: FPP + ': IRS-IRC, importâncias retidas na fonte', confirmado: true, agosto: [7, 31] },
  { id: 'ssdr', nome: 'Declaração de remunerações (Seg. Social)', due: [1, 10], aplica: (c) => c.trabalhadores > 0, aplicaDesc: 'com trabalhadores', fonte: FSS + ': até ao dia 10 do mês seguinte', confirmado: true, agosto: [7, 25] },
  { id: 'ssp', nome: 'Pagamento de contribuições (Seg. Social)', due: [1, 20], aplica: (c) => c.trabalhadores > 0, aplicaDesc: 'com trabalhadores', fonte: FSS + ': dia 10 a 20 do mês seguinte', confirmado: true, agosto: [7, 31] },
  { id: 'dmis', nome: 'Declaração mensal de Imposto do Selo', due: [1, 20], aplica: (c) => !!c.selo, aplicaDesc: 'sujeito a imposto do selo', fonte: FPF + ': Imposto do Selo, DMIS (e pagamento, quadro de pagamentos)', confirmado: true, agosto: [7, 31] },
  { id: 'm30', parada: true, nome: 'Modelo 30 (rendimentos de não residentes)', due: [2, 0], aplica: (c) => !!c.nao_res, aplicaDesc: 'paga rendimentos a não residentes', fonte: FPF + ': IRS-IRC, declaração mod. 30 (último dia do 2.º mês: por validar)', confirmado: true },
  // parada: deixou de ser gerada (RD-FLUXOS-01, B05); o que já existe mantém-se.
  { id: 'fecho', parada: true, nome: 'Fecho contabilístico mensal (prazo interno)', due: [1, 15], aplica: (c) => c.contab === 'Organizada', aplicaDesc: 'contabilidade organizada', fonte: 'Prazo interno do gabinete, não legal', confirmado: true },
  { id: 'pc1', nome: 'IRC, 1.º pagamento por conta', due: [0, 31], aplica: (c, m) => m === 6 && c.tipo === 'Coletiva', aplicaDesc: 'coletivas, julho', fonte: FPP + ': IRC, pagamentos por conta (31 jul, 30 set, 15 dez; meses por validar no CIRC art. 104.º)', confirmado: true },
  { id: 'pc2', nome: 'IRC, 2.º pagamento por conta', due: [0, 30], aplica: (c, m) => m === 8 && c.tipo === 'Coletiva', aplicaDesc: 'coletivas, setembro', fonte: FPP + ': IRC, pagamentos por conta', confirmado: true },
  { id: 'pc3', nome: 'IRC, 3.º pagamento por conta', due: [0, 15], aplica: (c, m) => m === 11 && c.tipo === 'Coletiva', aplicaDesc: 'coletivas, dezembro', fonte: FPP + ': IRC, pagamentos por conta', confirmado: true },
  { id: 'ies', nome: 'IES (informação empresarial simplificada)', due: [0, 15], aplica: (c, m) => m === 6 && c.tipo === 'Coletiva', aplicaDesc: 'coletivas, 15 de julho (mês por validar)', fonte: FPF + ': IRS-IRC-IVA, informação empresarial e simplificada (dia 15; mês não legível na extração)', confirmado: true },
  { id: 'mod22', nome: 'Modelo 22 de IRC', due: [0, 31], aplica: (c, m) => m === 4 && c.tipo === 'Coletiva', aplicaDesc: 'coletivas, maio', fonte: 'Quadro 2026 indica dia 30 com prorrogação por despacho; prazo legal e mês NÃO CONFIRMADOS', confirmado: false },
  { id: 'mod3', nome: 'Modelo 3 de IRS', due: [0, 30], aplica: (c, m) => m === 5 && c.tipo === 'Singular', aplicaDesc: 'singulares', fonte: 'Quadro 2026 indica dia 30; mês NÃO CONFIRMADO', confirmado: false },
  { id: 'rcbe', nome: 'RCBE (confirmação anual)', due: [0, 0], aplica: () => false, aplicaDesc: 'não definida', fonte: 'Fontes contraditórias (15 jul, 31 mar, 31 dez); NÃO CONFIRMADO', confirmado: false },
];
// Versão da regra: muda se o prazo, a aplicabilidade ou a fonte mudarem, o que invalida a aprovação anterior.
export const versaoRegra = (r) => `${r.due.join(',')}|${r.agosto ? r.agosto.join(',') : ''}|${r.aplicaDesc}|${r.confirmado ? 1 : 0}|${r.fonte}`;

const iso = (d) => d.toISOString().slice(0, 10);
const somaDias = (d, n) => new Date(d.getTime() + n * 86400000);

// Feriados nacionais (sem municipais). Páscoa pelo algoritmo gregoriano.
export function feriados(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, mm = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * mm + 114) / 31), dia = ((h + l - 7 * mm + 114) % 31) + 1;
  const pascoa = new Date(Date.UTC(y, mes - 1, dia));
  const fixos = ['01-01', '04-25', '05-01', '06-10', '08-15', '10-05', '11-01', '12-01', '12-08', '12-25'].map((x) => `${y}-${x}`);
  return new Set([...fixos, iso(somaDias(pascoa, -2)), iso(pascoa), iso(somaDias(pascoa, 60))]);
}
// Se o dia não for útil (fim de semana ou feriado), o prazo passa para o dia útil seguinte.
export function diaUtilSeguinte(s) {
  let d = new Date(s + 'T00:00:00Z');
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6 || feriados(d.getUTCFullYear()).has(iso(d))) d = somaDias(d, 1);
  return iso(d);
}
export function prazo(ob, y, m) {
  const [mais, dia] = ob.due;
  let d = dia === 0 ? new Date(Date.UTC(y, m + mais + 1, 0)) : new Date(Date.UTC(y, m + mais, dia));
  // Prazos que caem em agosto passam para a data da regra de agosto (ver OBRIGACOES-REGRAS.md).
  if (ob.agosto && d.getUTCMonth() === 7) d = new Date(Date.UTC(d.getUTCFullYear(), ob.agosto[0], ob.agosto[1]));
  return diaUtilSeguinte(iso(d));
}
export const menosDias = (s, n) => iso(new Date(Date.parse(s + 'T00:00:00Z') - n * 86400000));
export const idObr = (y, m, c, o) => `${y}-${m}-${c}-${o}`;
export const periodoOk = (y, m) => Number.isInteger(y) && y >= 2000 && y <= 2099 && Number.isInteger(m) && m >= 0 && m <= 11;
