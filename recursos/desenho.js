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
    <button id="dePainel"><i>${M.icone('fixar')}</i><span>Mandar p/ painel</span></button>
    <button id="deLer"><i>🔤</i><span>Escrita → texto</span></button></div>`,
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
      <button id="deFormas" title="Formas perfeitas: círculo, retângulo, triângulo e reta saem certinhos">✨</button>
    </div>`
  ],
  gesto, desenhar: desenharCursor, entrar: () => { redesenhar(); }
});

const cv = document.getElementById('quadroAr'), g = cv.getContext('2d');
const est = { cor: CORES[0], larg: LARGURAS[1], borracha: false, formas: false, tracos: [], atuais: {}, aberta: {} };
try { est.tracos = JSON.parse(localStorage.getItem(CHAVE)) || []; } catch {}
try { est.formas = localStorage.getItem('maos-desenho-formas') === '1'; } catch {}

// ---- formas perfeitas: reconhece reta, círculo/elipse, triângulo, retângulo e linha quebrada ----
const dd = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function rdp(p, eps) {   // simplificação Ramer–Douglas–Peucker (acha os "cantos")
  if (p.length < 3) return p.slice();
  const [a, b] = [p[0], p[p.length - 1]], L = dd(a, b) || 1e-9;
  let maxD = 0, idx = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d = Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / L;
    if (d > maxD) { maxD = d; idx = i; }
  }
  if (maxD <= eps) return [a, b];
  return rdp(p.slice(0, idx + 1), eps).slice(0, -1).concat(rdp(p.slice(idx), eps));
}
// cantos de um traço fechado: divide no ponto mais longe do início (o RDP não funciona com início = fim)
// e depois tira "cantos" que estão no meio de um lado (quando a pessoa começou a desenhar no meio do lado)
function cantosFechado(px, eps) {
  let longe = 0, md = 0;
  px.forEach((p, i) => { const d = dd(p, px[0]); if (d > md) { md = d; longe = i; } });
  const anel = px.concat([px[0]]);
  const v = rdp(anel.slice(0, longe + 1), eps).slice(0, -1).concat(rdp(anel.slice(longe), eps).slice(0, -1));
  for (let mudou = true; mudou && v.length > 3;) {
    mudou = false;
    for (let i = 0; i < v.length; i++) {
      const a = v[(i + v.length - 1) % v.length], b = v[(i + 1) % v.length], p = v[i], L = dd(a, b) || 1e-9;
      const d = Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / L;
      if (d < eps) { v.splice(i, 1); mudou = true; break; }
    }
  }
  return v;
}
function densificar(v, fechado) {   // muitos pontos em cada lado: o desenho suave não arredonda os cantos
  const out = [], n = v.length, lados = fechado ? n : n - 1;
  for (let i = 0; i < lados; i++) {
    const a = v[i], b = v[(i + 1) % n], k = Math.max(2, Math.round(dd(a, b) / 6));
    for (let j = 0; j < k; j++) out.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
  }
  out.push(fechado ? v[0] : v[n - 1]);
  return out;
}
export function reconhecer(px) {   // px: pontos em pixels → { forma, pts } ou null
  if (px.length < 5) return null;
  let L = 0; for (let i = 1; i < px.length; i++) L += dd(px[i - 1], px[i]);
  const xs = px.map(p => p[0]), ys = px.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const diag = Math.hypot(x1 - x0, y1 - y0);
  if (L < 40 || diag < 25) return null;
  const corda = dd(px[0], px[px.length - 1]);
  if (corda / L > 0.94) return { forma: 'reta', pts: densificar([px[0], px[px.length - 1]], false) };
  const fechado = corda < Math.max(28, L * 0.2);
  if (fechado) {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2 || 1, ry = (y1 - y0) / 2 || 1;
    const err = px.map(([x, y]) => Math.abs(Math.hypot((x - cx) / rx, (y - cy) / ry) - 1));
    const medio = err.reduce((s, e) => s + e, 0) / err.length;
    const v = cantosFechado(px, diag * 0.07);
    // poucos cantos bem marcados = polígono; curva redondinha = círculo/elipse
    if (v.length === 3) return { forma: 'triângulo', pts: densificar(v, true) };
    if (v.length === 4) {
      // retângulo "de pé" (lados quase na horizontal/vertical) vira o retângulo exato da caixa
      const ang = Math.atan2(v[1][1] - v[0][1], v[1][0] - v[0][0]) % (Math.PI / 2);
      const reto = Math.min(Math.abs(ang), Math.PI / 2 - Math.abs(ang)) < 0.22;
      const q = reto ? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] : v;
      return { forma: Math.abs((x1 - x0) - (y1 - y0)) < 0.12 * diag && reto ? 'quadrado' : 'retângulo', pts: densificar(q, true) };
    }
    if (medio < 0.13) {
      const redondo = Math.abs(rx - ry) / Math.max(rx, ry) < 0.15, r = (rx + ry) / 2;
      const e = [];
      for (let i = 0; i <= 72; i++) { const a = i / 72 * Math.PI * 2; e.push([cx + Math.cos(a) * (redondo ? r : rx), cy + Math.sin(a) * (redondo ? r : ry)]); }
      return { forma: redondo ? 'círculo' : 'elipse', pts: e };
    }
    if (v.length >= 5 && v.length <= 6) return { forma: 'polígono', pts: densificar(v, true) };
    return null;
  }
  const v = rdp(px, diag * 0.04);
  if (v.length <= 5) return { forma: 'linha', pts: densificar(v, false) };
  return null;
}
function perfeitar(t) {
  const r = reconhecer(t.pts.map(([x, y]) => [x * M.W, y * M.H]));
  if (!r) return;
  t.pts = r.pts.map(([x, y]) => [+(x / M.W).toFixed(4), +(y / M.H).toFixed(4)]);
  t.forma = r.forma;
  M.setStatus('✨ ' + r.forma[0].toUpperCase() + r.forma.slice(1));
}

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
  if (!t.pts.length) return;
  if (est.formas && !t.borracha) perfeitar(t);
  est.tracos.push(t); salvar();
  if (est.formas && !t.borracha) redesenhar();
  window.MNA.desenho?.aoTraco?.(t);      // modo colaborativo manda o traço para a outra pessoa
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
const bFormas = document.getElementById('deFormas');
bFormas.classList.toggle('on', est.formas);
bFormas.onclick = () => {
  est.formas = !est.formas; bFormas.classList.toggle('on', est.formas);
  try { localStorage.setItem('maos-desenho-formas', est.formas ? '1' : '0'); } catch {}
  M.setStatus(est.formas ? '✨ Formas perfeitas: desenhe um círculo, retângulo, triângulo ou reta e solte' : 'Formas perfeitas desligado (traço livre)');
};
// escrita à mão no ar → texto digitado (leitor de texto em português)
document.getElementById('deLer').onclick = async () => {
  if (!est.tracos.length) return M.setStatus('Escreva alguma coisa no ar primeiro (letras grandes ajudam)');
  M.setStatus('🔤 Lendo a sua escrita…');
  // traço escuro em fundo branco, com margem: é assim que o leitor de texto lê melhor
  const c = document.createElement('canvas'), esc = Math.min(1, 1600 / M.W);
  c.width = Math.round(M.W * esc); c.height = Math.round(M.H * esc);
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.strokeStyle = '#000'; x.lineCap = x.lineJoin = 'round';
  for (const t of est.tracos) {
    if (t.borracha) continue;
    x.lineWidth = Math.max(6, t.larg) * esc; x.beginPath();
    t.pts.forEach(([px, py], i) => i ? x.lineTo(px * c.width, py * c.height) : x.moveTo(px * c.width, py * c.height));
    x.stroke();
  }
  try {
    const texto = (await M.ocr(c)).replace(/\s+\n/g, '\n').trim();
    if (!texto) return M.setStatus('Não consegui ler — escreva com letras de forma, grandes e separadas');
    try { await navigator.clipboard.writeText(texto); } catch {}
    M.createPanel({ x: M.W / 2 - 180, y: 90, w: 360, h: 200, title: 'Texto da escrita', tipo: 'nota', text: texto });
    M.savePanels();
    M.setStatus(`🔤 Li: "${texto.slice(0, 60)}" — virou uma nota (aba Painéis) e foi copiado`);
  } catch (e) { M.setStatus('Não deu para ler a escrita: ' + e.message); }
};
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
window.MNA.desenho = { limpar: () => { est.tracos = []; redesenhar(); salvar(); }, desfazer: () => document.getElementById('deDesfazer').click(),
  // modo colaborativo: traço que veio da outra pessoa
  adicionar(t) { if (!t || !Array.isArray(t.pts)) return; est.tracos.push(t); if (M.mode === 'desenho') { ajustarTamanho(); desenharTraco(t); } salvar(); },
  aoTraco: null, reconhecer };
