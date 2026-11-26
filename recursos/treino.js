// ============ Treino guiado (1 minuto) ============
// Ensina os gestos na prática e confere cada um: mostrar a mão, mirar, pinça, soltar, apertar botão,
// arrastar, punho e duas mãos. Enquanto roda, as abas não reagem às mãos (só o treino).
const M = window.MNA;
const card = document.createElement('div');
card.id = 'treinoCard'; card.className = 'ext-ui'; card.hidden = true;
card.innerHTML = `<div class="tr-topo"><span id="trPasso"></span><div id="trPontos"></div></div>
  <div class="tr-corpo"><span id="trIcone"></span><div><b id="trTitulo"></b><small id="trTexto"></small></div></div>
  <div id="trExtra"></div>
  <div class="tr-botoes"><button id="trPular">Pular este passo</button><button id="trSair">Sair do treino</button></div>`;
document.body.appendChild(card);

const PASSOS = [
  { id: 'mao', icone: '🖐', titulo: 'Mostre a mão aberta', texto: 'Levante a mão aberta na frente da câmera, a uns 50 cm. Ela aparece desenhada na tela.' },
  { id: 'mirar', icone: '🎯', titulo: 'Mire nos alvos', texto: 'O cursor fica na ponta do indicador. Leve-o até cada círculo (3 alvos).' },
  { id: 'pinca', icone: '👌', titulo: 'Faça uma pinça', texto: 'Encoste a ponta do polegar na ponta do indicador. O anel em volta do cursor mostra quanto falta.' },
  { id: 'soltar', icone: '✋', titulo: 'Agora solte', texto: 'Afaste o polegar do indicador. Pinça + soltar rápido = um clique.' },
  { id: 'botao', icone: '🔘', titulo: 'Aperte o botão', texto: 'Leve o cursor até o botão azul abaixo (ele acende) e faça uma pinça rápida.' },
  { id: 'arrastar', icone: '📦', titulo: 'Arraste o quadrado', texto: 'Faça a pinça em cima do quadrado, arraste até a área verde e solte.' },
  { id: 'punho', icone: '✊', titulo: 'Feche a mão', texto: 'Feche a mão em punho por um instante. No 3D ele monta as peças; no cubo, segura o cubo.' },
  { id: 'duas', icone: '👐', titulo: 'Mostre as duas mãos', texto: 'Levante as duas mãos. Com as duas em pinça você dá zoom e muda o tamanho das coisas.' }
];
const est = { ativo: false, i: 0, n: 0, alvos: [], caixa: null, zona: null, segura: null, viuPinca: false, t: 0 };

function area() { const x0 = M.direitaBarra() + 60, x1 = M.W - 80, y0 = 230, y1 = M.H - 120; return { x0, x1, y0, y1 }; }
const sorteio = a => ({ x: a.x0 + Math.random() * (a.x1 - a.x0), y: a.y0 + Math.random() * (a.y1 - a.y0) });
function iniciar() {
  document.getElementById('tutorial').hidden = true;
  try { localStorage.setItem('maos-tutorial-visto', '1'); } catch {}
  document.getElementById('help').hidden = true;
  est.ativo = true; est.i = 0; M.bloquearGestos(true); card.hidden = false;
  mostrar();
}
function sair(concluiu) {
  est.ativo = false; M.bloquearGestos(false); card.hidden = !concluiu;
  if (concluiu) {
    document.getElementById('trPasso').textContent = 'Treino concluído';
    document.getElementById('trPontos').innerHTML = '';
    document.getElementById('trIcone').textContent = '🎉';
    document.getElementById('trTitulo').textContent = 'Pronto! Você já sabe os gestos principais';
    document.getElementById('trTexto').textContent = 'Dica: com luz na frente e a mão inteira na imagem, tudo fica mais preciso. A tecla H mostra os comandos de cada aba.';
    document.getElementById('trExtra').innerHTML = '<button id="trIr3d">🧊 Ir para o Objeto 3D</button><button id="trFechar">Fechar</button>';
    document.getElementById('trIr3d').onclick = () => { card.hidden = true; M.setMode('3d'); };
    document.getElementById('trFechar').onclick = () => { card.hidden = true; };
    document.getElementById('trPular').hidden = document.getElementById('trSair').hidden = true;
    M.tocarSom?.('clique');
  }
}
function mostrar() {
  const p = PASSOS[est.i];
  document.getElementById('trPular').hidden = document.getElementById('trSair').hidden = false;
  document.getElementById('trPasso').textContent = `Passo ${est.i + 1} de ${PASSOS.length}`;
  document.getElementById('trPontos').innerHTML = PASSOS.map((_, k) => `<i class="${k < est.i ? 'ok' : k === est.i ? 'agora' : ''}"></i>`).join('');
  document.getElementById('trIcone').textContent = p.icone;
  document.getElementById('trTitulo').textContent = p.titulo;
  document.getElementById('trTexto').textContent = p.texto;
  const extra = document.getElementById('trExtra'); extra.innerHTML = '';
  est.n = 0; est.viuPinca = false; est.t = performance.now(); est.segura = null;
  if (p.id === 'mirar') { est.alvos = [sorteio(area()), sorteio(area()), sorteio(area())]; }
  if (p.id === 'botao') {
    const b = document.createElement('button'); b.id = 'trBotaoTeste'; b.textContent = '👆 Me aperte com a pinça';
    b.onclick = () => passou(); extra.appendChild(b);
  }
  if (p.id === 'arrastar') {
    const a = area();
    est.caixa = { x: a.x0 + 40, y: (a.y0 + a.y1) / 2 - 40, w: 80, h: 80 };
    est.zona = { x: a.x1 - 220, y: (a.y0 + a.y1) / 2 - 90, w: 180, h: 180 };
  }
}
function passou() {
  M.tocarSom?.('clique');
  est.i++;
  if (est.i >= PASSOS.length) sair(true); else mostrar();
}
document.getElementById('trPular').onclick = () => { est.i++; est.i >= PASSOS.length ? sair(true) : mostrar(); };
document.getElementById('trSair').onclick = () => sair(false);

M.aoQuadro(vis => {
  if (!est.ativo) return;
  const p = PASSOS[est.i], maos = vis.filter(h => !h.virtual && !h.fantasma), h = maos[0];
  const dentro = (pt, r) => pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
  if (p.id === 'mao') { est.n = h?.open ? est.n + 1 : 0; if (est.n >= 10) passou(); }
  else if (p.id === 'mirar' && h) {
    const a = est.alvos[0];
    if (M.dist(h.point, a) < 42) { est.n++; if (est.n >= 6) { est.alvos.shift(); est.n = 0; M.onda?.(a.x, a.y, '#7dffa8', 1.4); M.tocarSom?.('pega'); if (!est.alvos.length) passou(); } }
    else est.n = 0;
  }
  else if (p.id === 'pinca') { est.n = h?.pinch ? est.n + 1 : 0; if (est.n >= 5) passou(); }
  else if (p.id === 'soltar') { if (h && !h.pinch) passou(); }
  else if (p.id === 'arrastar' && h) {
    const c = est.caixa;
    if (!est.segura && h.justPressed && M.dist(h.point, { x: c.x + c.w / 2, y: c.y + c.h / 2 }) < 70) est.segura = { dx: h.point.x - c.x, dy: h.point.y - c.y };
    if (est.segura && h.pinch) { c.x = h.point.x - est.segura.dx; c.y = h.point.y - est.segura.dy; }
    if (est.segura && !h.pinch) {
      est.segura = null;
      if (dentro({ x: c.x + c.w / 2, y: c.y + c.h / 2 }, est.zona)) { M.onda?.(c.x + c.w / 2, c.y + c.h / 2, '#7dffa8', 2); passou(); }
    }
  }
  else if (p.id === 'punho') { est.n = h?.fist ? est.n + 1 : 0; if (est.n >= 6) passou(); }
  else if (p.id === 'duas') { est.n = maos.length >= 2 ? est.n + 1 : 0; if (est.n >= 8) passou(); }
});
M.aoDesenhar(o => {
  if (!est.ativo) return;
  const p = PASSOS[est.i], t = performance.now();
  o.save();
  if (p.id === 'mirar' && est.alvos[0]) {
    est.alvos.forEach((a, k) => {
      const pulso = k === 0 ? 1 + Math.sin(t / 200) * 0.08 : 1;
      o.strokeStyle = k === 0 ? '#ffd166' : 'rgba(255,209,102,.3)'; o.lineWidth = 4;
      o.beginPath(); o.arc(a.x, a.y, 34 * pulso, 0, 7); o.stroke();
      o.beginPath(); o.arc(a.x, a.y, 8, 0, 7); o.fillStyle = o.strokeStyle; o.fill();
      if (k === 0 && est.n) { o.strokeStyle = '#7dffa8'; o.beginPath(); o.arc(a.x, a.y, 44, -Math.PI / 2, -Math.PI / 2 + est.n / 6 * Math.PI * 2); o.stroke(); }
    });
  }
  if (p.id === 'arrastar') {
    const z = est.zona, c = est.caixa;
    o.fillStyle = 'rgba(125,255,168,.12)'; o.strokeStyle = '#7dffa8'; o.setLineDash([8, 6]); o.lineWidth = 2;
    o.fillRect(z.x, z.y, z.w, z.h); o.strokeRect(z.x, z.y, z.w, z.h); o.setLineDash([]);
    o.fillStyle = '#7dffa8'; o.font = '600 14px Inter, sans-serif'; o.textAlign = 'center'; o.fillText('solte aqui', z.x + z.w / 2, z.y + z.h / 2 + 5);
    o.fillStyle = est.segura ? '#ffb15c' : '#4fd1ff'; o.fillRect(c.x, c.y, c.w, c.h);
    o.fillStyle = '#02121a'; o.font = '700 30px Inter'; o.fillText('📦', c.x + c.w / 2, c.y + c.h / 2 + 11);
  }
  o.restore();
});

// botões para abrir o treino: no guia da 1ª vez e na ajuda
const b1 = document.createElement('button'); b1.id = 'trAbrir'; b1.textContent = '🎓 Treino guiado (1 min)'; b1.onclick = iniciar;
document.getElementById('tutOk').insertAdjacentElement('beforebegin', b1);
const b2 = document.createElement('button'); b2.textContent = '🎓 Treino guiado'; b2.onclick = iniciar;
document.getElementById('abrirGuia').insertAdjacentElement('afterend', b2);
window.MNA.treino = { iniciar, get alvos() { return est.alvos; }, get caixa() { return est.caixa; }, get zona() { return est.zona; }, get passo() { return est.ativo ? PASSOS[est.i].id : null; } };
