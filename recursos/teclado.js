// ============ Teclado no ar ============
// Teclado virtual que se "aperta" com a pinça. Escreve na nota/título do app, ou junta um texto
// e manda para a janela que estava aberta antes no PC (Alt+Tab e digita).
const M = window.MNA;
const LINHAS = {
  abc: ['1234567890', 'qwertyuiop', 'asdfghjklç', '⇧zxcvbnm,.⌫'],
  acentos: ['áàâãéêíóôõ', 'úüç?!@#$%&', '-_/:;()"\'+', '⇧=*<>[]{}⌫']
};

const botao = document.createElement('button');
botao.id = 'tecladoBotao';
botao.innerHTML = `<i>${M.icone('teclado')}</i><span>Teclado no ar</span>`;
document.getElementById('bar').insertBefore(botao, document.getElementById('ajuda'));

const tec = document.createElement('div');
tec.id = 'tecladoAr'; tec.className = 'ext-ui'; tec.hidden = true;
tec.innerHTML = `<header><span id="tecAlvo">—</span>
  <button data-dest="app" class="on">Escrever no app</button><button data-dest="pc">Mandar para o PC</button>
  <button id="tecFechar" title="Fechar">×</button></header>
  <div id="tecTexto" hidden></div><div id="tecTeclas"></div>`;
document.body.appendChild(tec);

const est = { aberto: false, dest: 'app', camada: 'abc', maiusc: false, buffer: '', alvo: null };
// guarda o último campo de texto que recebeu foco (com o mouse/teclado)
addEventListener('focusin', e => { if (e.target.closest?.('textarea, input[type="text"], input:not([type]), [contenteditable="true"]') && !tec.contains(e.target)) est.alvo = e.target; });

function montarTeclas() {
  const box = document.getElementById('tecTeclas'); box.innerHTML = '';
  for (const linha of LINHAS[est.camada]) {
    const l = document.createElement('div'); l.className = 'tec-linha';
    for (const ch of linha) {
      const b = document.createElement('button');
      b.className = 'tecla' + (ch === '⇧' || ch === '⌫' ? ' larga' : '') + (ch === '⇧' && est.maiusc ? ' on' : '');
      b.textContent = ch === '⇧' || ch === '⌫' ? ch : (est.maiusc ? ch.toUpperCase() : ch);
      b.onclick = () => tecla(ch);
      l.appendChild(b);
    }
    box.appendChild(l);
  }
  const l = document.createElement('div'); l.className = 'tec-linha';
  for (const [rot, ch, cls] of [[est.camada === 'abc' ? 'áç?' : 'abc', 'camada', 'larga'], ['espaço', ' ', 'espaco'], ['↵', '\n', 'larga'], ...(est.dest === 'pc' ? [['Enviar ao PC ➜', 'enviar', 'enviar']] : [])]) {
    const b = document.createElement('button'); b.className = 'tecla ' + cls; b.textContent = rot; b.onclick = () => tecla(ch); l.appendChild(b);
  }
  box.appendChild(l);
}
// para onde vai o texto no app: campo focado > nota mais da frente > nota nova
function alvoApp() {
  if (est.alvo?.isConnected) return est.alvo;
  const notas = [...document.querySelectorAll('.panel textarea')];
  if (notas.length) return notas.sort((a, b) => (+b.closest('.panel').style.zIndex || 0) - (+a.closest('.panel').style.zIndex || 0))[0];
  return null;
}
function descreverAlvo() {
  const el = document.getElementById('tecAlvo');
  if (est.dest === 'pc') { el.textContent = '🖥️ Texto para o PC'; return; }
  const a = alvoApp();
  const painel = a?.closest('.panel')?.querySelector('.title')?.textContent;
  el.textContent = a ? `✏️ Escrevendo em: ${painel ? '"' + painel + '"' : 'campo de texto'}` : '✏️ Vai criar uma nota nova';
}
function escreverApp(ch) {
  let a = alvoApp();
  if (!a) {   // sem onde escrever: cria uma nota no meio da tela
    if (M.mode !== 'panels') M.setMode('panels');
    const p = M.createPanel({ x: M.W / 2 - 170, y: 70, w: 340, h: 220, title: 'Nota', tipo: 'nota', text: '' });
    M.savePanels(); a = p.querySelector('textarea'); est.alvo = a;
  }
  if (a.isContentEditable) {
    a.textContent = ch === '\b' ? a.textContent.slice(0, -1) : a.textContent + (ch === '\n' ? '' : ch);
  } else {
    const ini = a.selectionStart ?? a.value.length, fim = a.selectionEnd ?? a.value.length;
    if (ch === '\b') { if (ini === fim && ini > 0) a.setRangeText('', ini - 1, fim, 'end'); else a.setRangeText('', ini, fim, 'end'); }
    else a.setRangeText(ch, ini, fim, 'end');
  }
  a.dispatchEvent(new Event('input', { bubbles: true }));
  descreverAlvo();
}
async function tecla(ch) {
  if (ch === 'camada') { est.camada = est.camada === 'abc' ? 'acentos' : 'abc'; montarTeclas(); return; }
  if (ch === '⇧') { est.maiusc = !est.maiusc; montarTeclas(); return; }
  if (ch === 'enviar') {
    if (!est.buffer) return;
    M.setStatus('Mandando o texto para a janela anterior…');
    const r = await M.acaoPC('alt_tab');
    if (!r.ok) { M.setStatus(r.erro); return; }
    await new Promise(ok => setTimeout(ok, 450));
    const d = await M.digitarPC(est.buffer);
    M.setStatus(d.ok ? 'Texto enviado ao PC' : d.erro);
    if (d.ok) { est.buffer = ''; mostrarBuffer(); }
    return;
  }
  const c = ch === '⌫' ? '\b' : (est.maiusc ? ch.toUpperCase() : ch);
  if (est.dest === 'pc') { est.buffer = c === '\b' ? est.buffer.slice(0, -1) : est.buffer + c; mostrarBuffer(); }
  else escreverApp(c);
  if (est.maiusc && ch !== '⇧') { est.maiusc = false; montarTeclas(); }   // maiúscula só para a próxima letra
}
function mostrarBuffer() {
  const t = document.getElementById('tecTexto');
  t.hidden = est.dest !== 'pc';
  t.textContent = est.buffer || 'Digite aqui e toque em "Enviar ao PC" — o texto vai para a janela que estava aberta antes.';
  t.classList.toggle('vazio', !est.buffer);
}
function abrir(on = !est.aberto) {
  est.aberto = on; tec.hidden = !on; botao.classList.toggle('on', on);
  if (on) { montarTeclas(); descreverAlvo(); mostrarBuffer(); }
}
botao.onclick = () => abrir();
document.getElementById('tecFechar').onclick = () => abrir(false);
tec.querySelectorAll('[data-dest]').forEach(b => b.onclick = () => {
  est.dest = b.dataset.dest;
  tec.querySelectorAll('[data-dest]').forEach(x => x.classList.toggle('on', x === b));
  montarTeclas(); descreverAlvo(); mostrarBuffer();
});
window.MNA.teclado = { abrir, fechar: () => abrir(false) };
