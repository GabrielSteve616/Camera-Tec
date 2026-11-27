// ============ Organiza a barra ============
// As funções do dia a dia ficam à mostra; as de diversão/testes vão para pastas que abrem e fecham.
// Nada é removido: os atalhos de teclado, a voz e os gestos continuam levando para todas as abas.
const M = window.MNA;
const bar = document.getElementById('bar');
const btn = id => bar.querySelector(`[data-mode="${id}"]`) || document.getElementById(id);

function pasta(chave, titulo, itens, antesDe) {
  const lista = itens.map(btn).filter(Boolean);
  if (!lista.length) return;
  const botao = document.createElement('button');
  botao.className = 'pasta-botao'; botao.id = 'pasta-' + chave;
  botao.innerHTML = `<i>📁</i><span></span><em class="seta">▸</em>`;
  botao.querySelector('span').textContent = titulo;
  const conteudo = document.createElement('div');
  conteudo.className = 'pasta-conteudo';
  bar.insertBefore(botao, antesDe); bar.insertBefore(conteudo, antesDe);
  lista.forEach(b => conteudo.appendChild(b));
  let aberta = false;
  try { aberta = localStorage.getItem('maos-pasta-' + chave) === '1'; } catch {}
  const abrir = on => {
    aberta = on; conteudo.hidden = !on; botao.classList.toggle('aberta', on);
    try { localStorage.setItem('maos-pasta-' + chave, on ? '1' : ''); } catch {}
  };
  botao.onclick = () => abrir(!aberta);
  abrir(aberta);
  // se a aba ativa (ou um botão ligado) estiver dentro da pasta, ela abre sozinha
  setInterval(() => { if (!aberta && conteudo.querySelector('[data-mode].on')) abrir(true); }, 300);
}

// ordem das abas principais (as mais úteis primeiro)
const principais = ['3d', 'panels', 'cap', 'rosto', 'desenho', 'apres', 'gestos', 'sistema', 'pc'];
const depoisDoModo = bar.querySelector('.group');   // o 1º grupo de botões da aba vem logo depois da lista de abas
for (const id of principais) { const b = btn(id); if (b) bar.insertBefore(b, depoisDoModo); }
pasta('extras', 'Mais funções', ['jogos', 'amb', 'cubo', 'testes', 'globo', 'fisica'], depoisDoModo);
pasta('visual', 'Mais opções', ['colabBotao', 'tutorialBotao', 'toggleHolo', 'hudBotao', 'outraTela', 'fotoBotao'], document.getElementById('ajuda'));
