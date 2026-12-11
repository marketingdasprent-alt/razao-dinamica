export type TipoCliente = 'singular' | 'coletiva';
export interface Cliente {
  codigo: string;
  nome: string;
  tipo: TipoCliente;
}

type Entrada = { codigo: string; nome: string; tipo: string };
type Resultado = { cliente: Cliente } | { erro: string; campo: keyof Entrada };

export function validarCliente(entrada: Entrada, clientes: readonly Cliente[]): Resultado {
  const codigo = entrada.codigo.trim().toUpperCase();
  const nome = entrada.nome.trim();
  const { tipo } = entrada;
  if (!/^[A-Z0-9-]{3,20}$/.test(codigo)) {
    return { erro: 'Indique um código de 3 a 20 caracteres com letras, números ou hífen.', campo: 'codigo' };
  }
  if (clientes.some((cliente) => cliente.codigo === codigo)) {
    return { erro: 'Este código já foi utilizado.', campo: 'codigo' };
  }
  if (!nome || nome.length > 120) {
    return { erro: 'Indique o nome com até 120 caracteres.', campo: 'nome' };
  }
  if (tipo !== 'singular' && tipo !== 'coletiva') {
    return { erro: 'Seleccione o tipo de pessoa.', campo: 'tipo' };
  }
  return { cliente: { codigo, nome, tipo } };
}

function normalizar(valor: string) {
  return valor.trim().normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-PT');
}

export function filtrarClientes(clientes: readonly Cliente[], pesquisa: string) {
  const termo = normalizar(pesquisa);
  return clientes.filter(({ codigo, nome }) =>
    normalizar(codigo).includes(termo) || normalizar(nome).includes(termo),
  );
}

export function lerClientes(valor: string | null): Cliente[] {
  if (valor === null) return [];
  const dados: unknown = JSON.parse(valor);
  if (!Array.isArray(dados)) throw new Error('Lista inválida.');
  const clientes: Cliente[] = [];
  for (const linha of dados) {
    if (!linha || typeof linha.codigo !== 'string' || typeof linha.nome !== 'string' || typeof linha.tipo !== 'string') {
      throw new Error('Registo inválido.');
    }
    const resultado = validarCliente(linha, clientes);
    if ('erro' in resultado) throw new Error(resultado.erro);
    clientes.push(resultado.cliente);
  }
  return clientes;
}
