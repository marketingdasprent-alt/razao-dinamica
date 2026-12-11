import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { filtrarClientes, lerClientes, validarCliente } from './clientes';
import type { Cliente } from './clientes';

const chave = 'razao-dinamica.erp.clientes-sinteticos.v1';
const tipos = { singular: 'Pessoa singular', coletiva: 'Pessoa coletiva' };

function carregar() {
  try {
    return { clientes: lerClientes(localStorage.getItem(chave)), disponivel: true };
  } catch {
    return { clientes: [], disponivel: false };
  }
}

export function ClientesPage() {
  const [{ clientes, disponivel }, actualizar] = useState(carregar);
  const [pesquisa, pesquisar] = useState('');
  const [erro, definirErro] = useState('');
  const [campoInvalido, definirCampo] = useState('');
  const [estado, definirEstado] = useState('');
  const dialogo = useRef<HTMLDialogElement>(null);
  const lista = filtrarClientes(clientes, pesquisa);

  useEffect(() => {
    function sincronizar(evento: StorageEvent) {
      if (evento.key === chave || evento.key === null) actualizar(carregar());
    }
    window.addEventListener('storage', sincronizar);
    return () => window.removeEventListener('storage', sincronizar);
  }, []);

  function abrir() {
    definirErro('');
    definirCampo('');
    dialogo.current?.querySelector('form')?.reset();
    dialogo.current?.showModal();
  }

  function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const campos = new FormData(formulario);
    try {
      const actuais = lerClientes(localStorage.getItem(chave));
      const resultado = validarCliente({
        codigo: String(campos.get('codigo') ?? ''),
        nome: String(campos.get('nome') ?? ''),
        tipo: String(campos.get('tipo') ?? ''),
      }, actuais);
      if ('erro' in resultado) {
        definirErro(resultado.erro);
        definirCampo(resultado.campo);
        (formulario.elements.namedItem(resultado.campo) as HTMLElement | null)?.focus();
        return;
      }
      const novos = [...actuais, resultado.cliente];
      localStorage.setItem(chave, JSON.stringify(novos));
      actualizar({ clientes: novos, disponivel: true });
      pesquisar('');
      definirEstado(`Cliente ${resultado.cliente.codigo} guardado neste navegador.`);
      dialogo.current?.close();
    } catch {
      definirCampo('');
      definirErro('Não foi possível guardar. Verifique o armazenamento do navegador e tente novamente.');
    }
  }

  return (
    <>
      <a className="saltar" href="#conteudo">Saltar para o conteúdo</a>
      <header className="barra">
        <div className="container marca"><strong>Razão Dinâmica</strong><span>ERP</span></div>
      </header>
      <main className="container secao" id="conteudo" tabIndex={-1}>
        <div className="cabecalho">
          <div><h1>Clientes</h1><p>Ambiente local. Utilize apenas dados fictícios.</p></div>
          <button className="primario" type="button" disabled={!disponivel} onClick={abrir}>Novo cliente</button>
        </div>
        <p className="sr" role="status">{estado}</p>
        {!disponivel ? (
          <section className="painel vazio" role="alert">
            Não foi possível ler os registos locais. Os dados existentes foram preservados.
          </section>
        ) : (
          <section className="painel" aria-label="Lista de clientes">
            <div className="filtros">
              <label htmlFor="pesquisa">Procurar por código ou nome</label>
              <input id="pesquisa" type="search" value={pesquisa} onChange={(e) => pesquisar(e.target.value)} />
            </div>
            {lista.length === 0 ? (
              <p className="vazio" role="status">
                {pesquisa.trim() ? 'Nenhum cliente corresponde à pesquisa.' : 'Ainda não existem clientes neste navegador.'}
              </p>
            ) : <Tabela clientes={lista} />}
          </section>
        )}
      </main>
      <dialog ref={dialogo} aria-labelledby="titulo-dialogo">
        <form onSubmit={guardar} onReset={() => { definirErro(''); definirCampo(''); }} noValidate>
          <h2 id="titulo-dialogo">Novo cliente</h2>
          <div className="campos">
            <label>Código interno<input name="codigo" required maxLength={20} autoFocus aria-invalid={campoInvalido === 'codigo'} aria-describedby={campoInvalido === 'codigo' ? 'erro-formulario' : undefined} /></label>
            <label>Nome<input name="nome" required maxLength={120} aria-invalid={campoInvalido === 'nome'} aria-describedby={campoInvalido === 'nome' ? 'erro-formulario' : undefined} /></label>
            <label>Tipo de pessoa
              <select name="tipo" required defaultValue="" aria-invalid={campoInvalido === 'tipo'} aria-describedby={campoInvalido === 'tipo' ? 'erro-formulario' : undefined}>
                <option value="">Seleccione o tipo</option>
                <option value="singular">{tipos.singular}</option>
                <option value="coletiva">{tipos.coletiva}</option>
              </select>
            </label>
          </div>
          <p id="erro-formulario" className="erro" role="alert">{erro}</p>
          <div className="acoes">
            <button type="button" onClick={() => dialogo.current?.close()}>Cancelar</button>
            <button className="primario" type="submit">Guardar cliente</button>
          </div>
        </form>
      </dialog>
    </>
  );
}

function Tabela({ clientes }: { clientes: Cliente[] }) {
  return (
    <table>
      <thead><tr><th scope="col">Código</th><th scope="col">Nome</th><th scope="col">Tipo</th></tr></thead>
      <tbody>{clientes.map(({ codigo, nome, tipo }) => (
        <tr key={codigo}><th scope="row">{codigo}</th><td>{nome}</td><td>{tipos[tipo]}</td></tr>
      ))}</tbody>
    </table>
  );
}
