// ============ Aba "Desenho no ar" (tecla 9) ============
// Pinça = desenhar · mão fechada (punho) esfregando = apagar · botões no topo: cor, espessura, desfazer, salvar.
const M = window.MNA;
const CORES = ['#4fd1ff', '#ff8a4c', '#7dffa8', '#ffd166', '#ff5c8a', '#b18cff', '#ffffff'];
const LARGURAS = [4, 9, 18];
const CHAVE = 'maos-desenho';

M.registrarModo('desenho', {
  nome: 'Desenho no ar', icone: 'desenho', tecla: '9', dica: 'Pinça e mova = desenhar · punho esfregando = apagar',
  grupo: `<div class="group"><div class="secao">Desenho</div>
    <button id="deDesfazer"><i>${M.icone('desfazer')}</i><span>Desfazer</span></button>
    <button id="deLimpar"><i>${M.icone('limpar')}</i><span>Limpar tudo</span></button>
    <button id="deSalvar"><i>${M.icone('salvar')}</i><span>Salvar imagem</span></button>
    <button id="dePainel"><i>${M.icone('fixar')}</i><span>Mandar p/ painel</span></button></div>`,
  ajuda: `<ul class="cmds"><li><span>👌</span><div><b>Pinça e mova</b>desenha com a cor escolhida</div></li>
    <li><span>✊</span><div><b>Mão fechada esfregando</b>apaga por onde passa, como uma borracha</div></li>
    <li><span>🎨</span><div><b>Paleta no topo</b>pinça numa cor ou espessura para trocar</div></li>
    <li><span>👐</span><div><b>Duas mãos</b>cada uma desenha o seu traço</div></li>
    <li><span>🖱️</span><div><b>Mouse</b>também desenha (arraste)</div></li></ul>`,
  cartoes: [
    `<canvas id="quadroAr"></canvas>`,
    `<div id="desenhoBarra" class="ext-ui cartao-topo">
      ${CORES.map((c, i) => `<button class="cor${i ? '' : ' on'}" data-cor="${c}" style="--c:${c}" title="Cor"></button>`).join('')}
      <span class="sep"></span>
      ${LARGURAS.map((l, i) => `<button class="larg${i === 1 ? ' on' : ''}" data-larg="${l}" title="Espessura"><b style="width:${l}px;height:${l}px"></b></button>`).join('')}
      <span class="sep"></span>
      <button id="deBorracha" title="Borracha (a pinça apaga)">🩹</button>
    </div>`
  ],
  gesto, desenhar: desenharCursor, entrar: () => { redesenhar(); }
});

const cv = document.getElementById('quadroAr'), g = cv.getContext('2d');
const est = { cor: CORES[0], larg: LARGURAS[1], borracha: false, tracos: [], atuais: {}, aberta: {} };
try { est.tracos = JSON.parse(localStorage.getItem(CHAVE)) || []; } catch {}

// ---- desenho ----
function ajustarTamanho() {
  const dpr = Math.min(devicePixelRatio, 2);
  if (cv.width === Math.round(M.W * dpr) && cv.height === Math.round(M.H * dpr)) return false;
  cv.width = Math.round(M.W * dpr); cv.height = Math.round(M.H * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return true;
}
function estilo(t) {
  g.globalCompositeOperation = t.borracha ? 'destination-out' : 'source-over';
  g.strokeStyle = t.cor; g.lineWidth = t.larg; g.lineCap = 'round'; g.lineJoin = 'round';
}
function desenharTraco(t) {
  if (t.pts.length < 1) return;
  estilo(t);
  g.beginPath();
  const p0 = t.pts[0];
  g.moveTo(p0[0] * M.W, p0[1] * M.H);
  if (t.pts.length === 1) g.lineTo(p0[0] * M.W + 0.1, p0[1] * M.H);
  // curvas suaves passando pelo meio de cada par de pontos
  for (let i = 1; i < t.pts.length - 1; i++) {
    const a = t.pts[i], b = t.pts[i + 1];
    g.quadraticCurveTo(a[0] * M.W, a[1] * M.H, (a[0] + b[0]) / 2 * M.W, (a[1] + b[1]) / 2 * M.H);
  }
  if (t.pts.length > 1) { const u = t.pts[t.pts.length - 1]; g.lineTo(u[0] * M.W, u[1] * M.H); }
  g.stroke();
  g.globalCompositeOperation = 'source-over';
}
function redesenhar() {
  ajustarTamanho();
  g.clearRect(0, 0, M.W, M.H);
  for (const t of est.tracos) desenharTraco(t);
  for (const t of Object.values(est.atuais)) desenharTraco(t);
}
addEventListener('resize', () => { if (M.mode === 'desenho') redesenhar(); });
// só o pedacinho novo (não redesenha tudo a cada quadro)
function emendar(t) {
  const n = t.pts.length; if (n < 2) return;
  estilo(t);
  const a = t.pts[n - 2], b = t.pts[n - 1];
  g.beginPath(); g.moveTo(a[0] * M.W, a[1] * M.H); g.lineTo(b[0] * M.W, b[1] * M.H); g.stroke();
  g.globalCompositeOperation = 'source-over';
}
let salvarT = null;
function salvar() {
  clearTimeout(salvarT);
  salvarT = setTimeout(() => {
    try { localStorage.setItem(CHAVE, JSON.stringify(est.tracos.slice(-400))); }
    catch { M.setStatus('Desenho grande demais para guardar — salve como imagem'); }
  }, 400);
}
function adicionarPonto(chave, x, y, borracha) {
  let t = est.atuais[chave];
  const nx = +(x / M.W).toFixed(4), ny = +(y / M.H).toFixed(4);
  if (!t) {
    t = est.atuais[chave] = { cor: est.cor, larg: borracha ? Math.max(40, est.larg * 4) : est.larg, borracha: !!borracha, pts: [[nx, ny]] };
    desenharTraco(t); return;
  }
  const u = t.pts[t.pts.length - 1];
  if (Math.hypot((nx - u[0]) * M.W, (ny - u[1]) * M.H) < 2) return;   // parado: não acumula pontos
  t.pts.push([nx, ny]); emendar(t);
}
function terminar(chave) {
  const t = est.atuais[chave]; if (!t) return;
  delete est.atuais[chave];
  if (t.pts.length) { est.tracos.push(t); salvar(); }
}

// ---- gestos: pinça desenha, mão aberta apaga ----
function gesto(vis) {
  ajustarTamanho();
  const vistas = new Set();
  for (const h of vis) {
    vistas.add(h.key);
    const borr = 'b:' + h.key;
    if (h.pinch && !h.consumed) {
      terminar(borr);
      adicionarPonto(h.key, h.point.x, h.point.y, est.borracha);
    } else {
      terminar(h.key);
      // punho por alguns quadros = borracha na palma (mão aberta é a pose de descanso: não apaga)
      est.aberta[h.key] = h.fist ? (est.aberta[h.key] || 0) + 1 : 0;
      if (est.aberta[h.key] >= 4 && !h.virtual) adicionarPonto(borr, h.pts[9].x, h.pts[9].y, true);
      else terminar(borr);
    }
  }
  for (const k of Object.keys(est.atuais)) if (!vistas.has(k.replace(/^b:/, ''))) terminar(k);
}
function desenharCursor(o) {
  for (const h of M.hands) {
    if (h.pinch) continue;
    if (est.aberta[h.key] >= 4) {   // borracha: círculo na palma
      o.save(); o.strokeStyle = '#ff5c6c'; o.setLineDash([6, 5]); o.lineWidth = 2;
      o.beginPath(); o.arc(h.pts[9].x, h.pts[9].y, Math.max(40, est.larg * 4) / 2, 0, 7); o.stroke(); o.restore();
      continue;
    }
    o.save(); o.strokeStyle = est.borracha ? '#ff5c6c' : est.cor; o.lineWidth = 2; o.globalAlpha = 0.9;
    o.beginPath(); o.arc(h.point.x, h.point.y, Math.max(3, (est.borracha ? Math.max(40, est.larg * 4) : est.larg) / 2), 0, 7); o.stroke(); o.restore();
  }
}

// ---- mouse também desenha ----
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); adicionarPonto('mouse', e.clientX, e.clientY, est.borracha || e.button === 2); });
cv.addEventListener('pointermove', e => { if (est.atuais.mouse) adicionarPonto('mouse', e.clientX, e.clientY); });
cv.addEventListener('pointerup', () => terminar('mouse'));
cv.addEventListener('contextmenu', e => e.preventDefault());

// ---- paleta e botões ----
const barra = document.getElementById('desenhoBarra');
barra.querySelectorAll('[data-cor]').forEach(b => b.onclick = () => {
  est.cor = b.dataset.cor; est.borracha = false;
  barra.querySelectorAll('[data-cor]').forEach(x => x.classList.toggle('on', x === b));
  document.getElementById('deBorracha').classList.remove('on');
});
barra.querySelectorAll('[data-larg]').forEach(b => b.onclick = () => {
  est.larg = +b.dataset.larg;
  barra.querySelectorAll('[data-larg]').forEach(x => x.classList.toggle('on', x === b));
});
document.getElementById('deBorracha').onclick = e => { est.borracha = !est.borracha; e.currentTarget.classList.toggle('on', est.borracha); };
document.getElementById('deDesfazer').onclick = () => { est.tracos.pop(); redesenhar(); salvar(); };
let limparArmado = 0;
document.getElementById('deLimpar').onclick = e => {
  const s = e.currentTarget.querySelector('span');
  if (Date.now() - limparArmado > 3000) {   // 2 toques: não apaga sem querer
    limparArmado = Date.now(); s.textContent = 'Toque de novo'; setTimeout(() => s.textContent = 'Limpar tudo', 3000); return;
  }
  limparArmado = 0; s.textContent = 'Limpar tudo';
  est.tracos = []; est.atuais = {}; redesenhar(); salvar();
};
function imagemFinal() {
  const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
  const x = c.getContext('2d'); x.fillStyle = '#05070c'; x.fillRect(0, 0, c.width, c.height); x.drawImage(cv, 0, 0);
  return c.toDataURL('image/png');
}
document.getElementById('deSalvar').onclick = () => {
  const a = document.createElement('a'); a.href = imagemFinal(); a.download = `desenho-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`;
  document.body.appendChild(a); a.click(); a.remove();
  M.setStatus('Desenho salvo na pasta de Downloads');
};
document.getElementById('dePainel').onclick = () => {
  if (!est.tracos.length) { M.setStatus('Desenhe alguma coisa primeiro'); return; }
  const w = Math.min(520, M.W * 0.4);
  M.createPanel({ x: M.W / 2 - w / 2, y: 80, w, h: w * M.H / M.W + 46, title: 'Desenho', tipo: 'imagem', img: imagemFinal() });
  M.savePanels();
  M.setStatus('Desenho colocado num painel (aba Painéis)');
};

// atalhos para outros recursos (voz / gestos personalizados)
window.MNA.desenho = { limpar: () => { est.tracos = []; redesenhar(); salvar(); }, desfazer: () => document.getElementById('deDesfazer').click() };
