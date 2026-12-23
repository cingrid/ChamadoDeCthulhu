// Cadastro, entrada, recuperação de senha e saída.
const Acesso = (() => {
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const d = document.getElementById('acesso'); let modo = 'cadastrar', aoFechar = null;
  const campo = (id, rotulo, extra = '', dica = '') => `<label>${rotulo}<input id="${id}" name="${id}" required ${extra}>${dica ? `<small class="fr">${dica}</small>` : ''}</label>`;
  function abrir(m = 'cadastrar', aviso = '') {
    modo = m; const novo = m === 'cadastrar', rec = m === 'recuperar', cod = Nuvem.info.codigoCadastro;
    d.innerHTML = `<button class="x" type="button" data-m="fechar" aria-label="Fechar">×</button><h2>${novo ? 'Criar cadastro' : rec ? 'Trocar a senha' : 'Entrar'}</h2>${aviso ? `<p>${E(aviso)}</p>` : ''}${Nuvem.info.erro ? `<p class="falha">${E(Nuvem.info.erro)}</p>` : ''}
    <div class="linha abas"><button type="button" data-m="cadastrar" aria-pressed="${novo}">Criar cadastro</button><button type="button" data-m="entrar" aria-pressed="${m === 'entrar'}">Já tenho cadastro</button></div>
    <form id="fAcesso">${novo ? campo('nome', 'Como quer ser chamada(o)', 'maxlength="40" autocomplete="nickname"') : ''}${campo('usuario', 'Usuário', 'maxlength="30" autocomplete="username" autocapitalize="none" spellcheck="false"', novo ? 'De 3 a 30 letras sem acento, números, ponto, hífen ou sublinhado.' : '')}
    ${rec ? campo('codigo', 'Código de recuperação', 'maxlength="60" autocomplete="off" autocapitalize="characters"', 'Foi mostrado no cadastro.') : ''}${campo('senha', rec ? 'Senha nova' : 'Senha', `type="password" ${m === 'entrar' ? 'autocomplete="current-password"' : 'minlength="8" autocomplete="new-password"'}`, m === 'entrar' ? '' : '8 caracteres ou mais.')}
    ${novo && cod ? campo('convite', 'Código de cadastro', 'maxlength="100" autocomplete="off"', 'Peça a quem administra o jogo.') : ''}<p class="falha" id="falha" role="alert"></p><p class="linha"><button class="pri">${novo ? 'Criar cadastro' : rec ? 'Trocar a senha e entrar' : 'Entrar'}</button>${m === 'entrar' ? '<button type="button" data-m="recuperar">Esqueci a senha</button>' : ''}</p></form>`;
    if (!d.open) d.showModal(); d.querySelector('input').focus();
  }
  function mostrarCodigo(c) {
    d.innerHTML = `<h2>Guarde este código</h2><p>Se você esquecer a senha, só este código permite trocá-la. Ele não aparece de novo.</p><p class="codigo">${E(c)}</p><p class="linha"><button type="button" data-m="copiar" data-c="${E(c)}">Copiar</button><button type="button" class="pri" data-m="pronto">Já guardei</button></p>`; aoFechar = () => location.reload();
  }
  d.addEventListener('click', async e => { const b = e.target.closest('[data-m]'); if (!b) return; const m = b.dataset.m; if (m === 'fechar') d.close(); else if (m === 'pronto') location.reload(); else if (m === 'copiar') { try { await navigator.clipboard.writeText(b.dataset.c); b.textContent = 'Copiado'; } catch (x) { b.textContent = 'Selecione e copie'; } } else abrir(m); });
  d.addEventListener('close', () => { if (aoFechar) aoFechar(); });
  d.addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, b = f.querySelector('.pri'); b.disabled = true; d.querySelector('#falha').textContent = '';
    try { const r = await Nuvem.pedir('conta', { acao: modo, ...Object.fromEntries(new FormData(f)) }); if (r.recuperacao) mostrarCodigo(r.recuperacao); else location.reload(); }
    catch (x) { d.querySelector('#falha').textContent = x.message || 'Não deu certo. Tente de novo.'; b.disabled = false; }
  });
  return { abrir, sair: async () => { await Nuvem.pedir('conta', { acao: 'sair' }); location.hash = ''; location.reload(); }, apagar: senha => Nuvem.pedir('conta', { acao: 'apagar', senha }).then(() => { location.hash = ''; location.reload(); }) };
})();
