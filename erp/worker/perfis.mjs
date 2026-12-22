// Perfis antigos (coluna utilizadores.perfil). O acesso passou a ser decidido pelo cargo (worker/permissoes.mjs, 2026-12-15);
// as listas abaixo ficam como referência da matriz anterior, que os testes usam para provar que os cargos iniciais a preservam.
export const PERFIS = ['SG', 'CC', 'TC', 'AF', 'AD', 'AU'];

// SG e AD são ambos Administrador (o menu já os junta); AF é o Administrativo (DECISIONS 2026-12-14).
export const ADMINISTRA = ['SG', 'AD']; // contas, permissões, registo de ações e registo do cofre
export const CARTEIRA_TODA = ['SG', 'AD', 'AF', 'AU']; // CC e TC só veem a sua carteira (clientes.podeLer)
export const ESCREVE_CARTEIRA = ['SG', 'AD', 'AF', 'CC'];
export const VE_EQUIPA = ['SG', 'AD', 'AF'];
export const REVELA = ['SG', 'AD', 'AF']; // ver utilizadores e senhas do cofre
export const GUARDA_COFRE = ['SG', 'AD', 'AF']; // gravar credenciais e gerir acessos

export const pode = (perfil, lista) => lista.includes(perfil);

// Capacidades entregues ao front-end, para o menu e os botões seguirem o servidor.
export const capacidades = (perfil) => ({
  administrar: pode(perfil, ADMINISTRA), carteiraToda: pode(perfil, CARTEIRA_TODA), escreverCarteira: pode(perfil, ESCREVE_CARTEIRA),
  verEquipa: pode(perfil, VE_EQUIPA), revelar: pode(perfil, REVELA), guardarCofre: pode(perfil, GUARDA_COFRE),
});
