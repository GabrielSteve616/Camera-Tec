// ============ Modo tutorial: para gravar a tela ensinando alguém ============
// Mostra na tela (e portanto na gravação) o gesto que você está fazendo, um rastro do dedo, e cada botão
// clicado vira um passo numerado ("Passo 3: Explodir"). Use junto com "Gravar a tela".
const M = window.MNA;
const est = { ligado: false, passo: 0, legenda: '', legT: 0, cand: '', candT: 0, rastro: [], passos: [], titulo: '', tituloT: 0 };

const botao = document.createElement('button');
botao.id = 'tutorialBotao'; botao.title = 'Mostra os gestos e os passos na tela — ótimo para gravar um tutorial';
botao.innerHTML = `<i>🎬</i><span>Modo tutorial</span>`;
const gravar = document.getElementById('gravarBotao');
(gravar || document.getElementById('ajuda')).insertAdjacentElement(gravar ? 'afterend' : 'beforebegin', botao);
const card = document.createElement('div');
card.id = 'tuCard'; card.className = 'ext-ui cartao-topo'; card.hidden = true;
card.innerHTML = `<input id="tuTitulo" maxlength="60" placeholder="Título do tutorial (opcional)"><button id="tuTeclado" title="Escrever com a mão">⌨️</button>
  <button id="tuMostrar">Mostrar título</button><button id="tuZerar" title="Recomeçar a contagem de passos">1️⃣</button><button id="tuGravar">⏺ Gravar</button><button id="tuSair">Sair</button>`;
document.body.appendChild(card);

function ligar(on) {
  est.ligado = on; card.hidden = !on; botao.classList.toggle('on', on);
  if (on) { est.passo = 0; est.passos = []; M.setStatus('🎬 Modo tutorial: seus gestos e cliques aparecem na tela. Toque em "Gravar" quando quiser'); }
}
botao.onclick = () => ligar(!est.ligado);
card.querySelector('#tuSair').onclick = () => ligar(false);
card.querySelector('#tuZerar').onclick = () => { est.passo = 0; est.passos = []; M.setStatus('Contagem de passos zerada'); };
card.querySelector('#tuTeclado').onclick = () => { const i = card.querySelector('#tuTitulo'); i.focus(); M.teclado?.abrir(true); };
card.querySelector('#tuMostrar').onclick = () => { est.titulo = card.querySelector('#tuTitulo').value.trim(); est.tituloT = performance.now(); };
// gravar: com clique de mouse o navegador deixa gravar a aba inteira; com a mão, grava as camadas do app
card.querySelector('#tuGravar').onclick = e => {
  est.titulo = card.querySelector('#tuTitulo').value.trim(); est.tituloT = performance.now() + 600; est.passo = 0; est.passos = [];
  if (e.isTrusted && gravar) gravar.click(); else M.gravar?.alternar();
};

// ---- passos: cada botão clicado (com a mão, a cabeça ou o mouse) ----
document.addEventListener('click', e => {
  if (!est.ligado) return;
  const b = e.target.closest?.(M.UI_SEL);
  if (!b || card.contains(b) || b === botao) return;
  const nome = (b.querySelector('span')?.textContent || b.textContent || b.title || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!nome) return;
  const r = b.getBoundingClientRect();
  est.passos.push({ n: ++est.passo, nome, x: r.left + r.width / 2, y: r.top + r.height / 2, t: performance.now() });
  est.passos = est.passos.slice(-4);
}, true);

// ---- legenda do gesto + rastro do dedo ----
function nomeGesto(h) {
  if (h.pinch) return '👌 Pinça (clicar / segurar)';
  if (h.fist) return '✊ Punho';
  if (h.open) return '🖐️ Mão aberta';
  const d = h.dedos || [];
  if (d[1] && d[2] && !d[3] && !d[4]) return '✌️ Dois dedos';
  if (d[1] && !d[2] && !d[3] && !d[4]) return '☝️ Apontando';
  if (d[1] && d[4] && !d[2] && !d[3]) return '🤘 Chifres';
  return '';
}
M.aoQuadro(vis => {
  if (!est.ligado) return;
  const agora = performance.now();
  const maos = vis.filter(h => !h.fantasma);
  const duas = maos.filter(h => h.pinch).length >= 2 ? '👐 Duas mãos em pinça (zoom / girar)' : maos.filter(h => h.open).length >= 2 ? '🙌 Duas mãos abertas' : '';
  const g = duas || (maos[0] ? nomeGesto(maos[0]) : '');
  if (g !== est.cand) { est.cand = g; est.candT = agora; }
  else if (g && agora - est.candT > 180 && g !== est.legenda) { est.legenda = g; est.legT = agora; }   // estável: não pisca
  for (const h of maos) {
    const p = h.pts?.[8] && !h.pinch ? h.pts[8] : h.point;
    est.rastro.push({ x: p.x, y: p.y, t: agora, cor: h.color || '#4fd1ff' });
  }
  est.rastro = est.rastro.filter(p => agora - p.t < 450).slice(-60);
});
M.aoDesenhar(o => {
  if (!est.ligado) return;
  const agora = performance.now();
  // rastro
  o.save(); o.lineCap = 'round';
  for (let i = 1; i < est.rastro.length; i++) {
    const a = est.rastro[i - 1], b = est.rastro[i]; if (Math.hypot(a.x - b.x, a.y - b.y) > 80) continue;
    o.globalAlpha = Math.max(0, 1 - (agora - b.t) / 450) * 0.7; o.strokeStyle = b.cor; o.lineWidth = 6;
    o.beginPath(); o.moveTo(a.x, a.y); o.lineTo(b.x, b.y); o.stroke();
  }
  o.restore();
  // passos (marcador no botão + lista no canto)
  for (const p of est.passos) {
    const idade = agora - p.t; if (idade > 2600) continue;
    o.save(); o.globalAlpha = Math.min(1, (2600 - idade) / 400);
    o.strokeStyle = '#ffd166'; o.lineWidth = 3; o.beginPath(); o.arc(p.x, p.y, 26 + Math.min(1, idade / 300) * 10, 0, 7); o.stroke();
    o.fillStyle = '#ffd166'; o.beginPath(); o.arc(p.x + 26, p.y - 26, 14, 0, 7); o.fill();
    o.fillStyle = '#05070c'; o.font = '800 15px Inter, sans-serif'; o.textAlign = 'center'; o.fillText(p.n, p.x + 26, p.y - 21);
    o.restore();
  }
  const ultimo = est.passos[est.passos.length - 1];
  if (ultimo && agora - ultimo.t < 4000) pilula(o, `Passo ${ultimo.n}: ${ultimo.nome}`, M.W / 2, card.hidden ? 70 : 150, '#ffd166', 22);
  if (est.legenda && agora - est.legT < 60000 && est.cand) pilula(o, est.legenda, M.W / 2, M.H - 60, '#4fd1ff', 24);
  // título no começo
  const dt = agora - est.tituloT;
  if (est.titulo && dt > 0 && dt < 3500) {
    o.save(); o.globalAlpha = Math.min(1, dt / 300, (3500 - dt) / 400);
    o.fillStyle = 'rgba(5,7,12,.82)'; o.fillRect(0, M.H / 2 - 70, M.W, 140);
    o.fillStyle = '#fff'; o.font = '800 44px Rajdhani, Inter, sans-serif'; o.textAlign = 'center'; o.fillText(est.titulo, M.W / 2, M.H / 2 + 14);
    o.restore();
  }
});
function pilula(o, txt, x, y, cor, tam) {
  o.save(); o.font = `700 ${tam}px Inter, sans-serif`; o.textAlign = 'center';
  const w = o.measureText(txt).width + tam * 1.4, h = tam * 1.9;
  o.fillStyle = 'rgba(5,7,12,.86)'; o.strokeStyle = cor; o.lineWidth = 2;
  o.beginPath(); o.roundRect(x - w / 2, y - h / 2, w, h, h / 2); o.fill(); o.stroke();
  o.fillStyle = cor; o.fillText(txt, x, y + tam * 0.36); o.restore();
}
window.MNA.tutorial = { ligar, get ligado() { return est.ligado; } };
