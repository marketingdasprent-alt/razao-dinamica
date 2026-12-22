/* Botão de mostrar/ocultar em todos os campos de palavra-passe (login, alterar palavra-passe, acessos, reautenticação). */
(() => {
  const OLHO = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const RISCADO = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.9 17.9A10.1 10.1 0 0 1 12 19c-6.4 0-10-7-10-7a18.5 18.5 0 0 1 5.1-5.9M9.9 5.2A9.7 9.7 0 0 1 12 5c6.4 0 10 7 10 7a18.5 18.5 0 0 1-2.2 3.2M1 1l22 22"/><path d="M14.1 14.1a3 3 0 0 1-4.2-4.2"/></svg>';
  const melhorar = (campo) => {
    if (campo.dataset.olho) return;
    campo.dataset.olho = '1';
    const caixa = document.createElement('span');
    caixa.className = 'pw-caixa';
    campo.parentNode.insertBefore(caixa, campo);
    caixa.appendChild(campo);
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'pw-olho';
    botao.setAttribute('aria-label', 'Mostrar palavra-passe');
    botao.setAttribute('aria-pressed', 'false');
    botao.innerHTML = OLHO;
    botao.addEventListener('click', () => {
      const ver = campo.type === 'password';
      campo.type = ver ? 'text' : 'password';
      botao.innerHTML = ver ? RISCADO : OLHO;
      botao.setAttribute('aria-label', ver ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe');
      botao.setAttribute('aria-pressed', ver ? 'true' : 'false');
      campo.focus();
    });
    caixa.appendChild(botao);
  };
  const varrer = () => document.querySelectorAll('input[type="password"]:not([data-olho])').forEach(melhorar);
  new MutationObserver(varrer).observe(document.documentElement, { childList: true, subtree: true });
  varrer();
})();
