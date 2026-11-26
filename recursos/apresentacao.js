// ============ Aba "Apresentação" (tecla 0) ============
// Abre um PDF ou imagens e passa as páginas deslizando a mão. Indicador apontado = laser.
// Opcional: os mesmos gestos passam os slides do PowerPoint aberto no PC.
const M = window.MNA;
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/';

M.registrarModo('apres', {
  nome: 'Apresentação', icone: 'apresentacao', tecla: '0', dica: 'Deslize a mão para passar · aponte = laser',
  grupo: `<div class="group"><div class="secao">Apresentação</div>
    <label class="btn" id="apAbrir"><i>${M.icone('abrir')}</i><span>Abrir PDF / imagens</span><input type="file" accept="application/pdf,image/*" multiple hidden></label>
    <button id="apPc"><i>${M.icone('computador')}</i><span>Passar slides do PC</span></button></div>`,
  ajuda: `<ul class="cmds"><li><span>👋</span><div><b>Deslize a mão para a esquerda</b>próxima página · para a direita: volta</div></li>
    <li><span>☝️</span><div><b>Aponte com o indicador</b>vira um laser vermelho na tela</div></li>
    <li><span>📂</span><div><b>Abrir</b>um PDF ou várias imagens (ou arraste para a janela)</div></li>
    <li><span>🖥️</span><div><b>Passar slides do PC</b>os mesmos gestos passam o PowerPoint aberto no computador</div></li>
    <li><span>⌨️</span><div><b>Teclado</b>setas ← → também passam</div></li></ul>`,
  cartoes: [
    `<div id="apPalco"><canvas id="apSlide"></canvas><div id="apVazio">📂 Abra um PDF ou imagens<br><small>botão "Abrir" na barra, ou arraste o arquivo para cá</small></div></div>`,
    `<div id="apControles" class="ext-ui cartao-baixo"><button id="apAnt">◀</button><b id="apNum">—</b><button id="apProx">▶</button></div>`
  ],
  gesto, desenhar: desenharLaser, entrar: () => mostrar()
});

const est = { pdf: null, imgs: [], i: 0, n: 0, pc: false, rastros: {}, laser: {}, ultimoT: 0 };
const cv = document.getElementById('apSlide'), g = cv.getContext('2d');

async function carregarPdfJs() {
  if (window.pdfjsLib) return window.pdfjsLib;
  await new Promise((ok, erro) => {
    const s = document.createElement('script'); s.src = PDFJS + 'pdf.min.js';
    s.onload = ok; s.onerror = () => erro(new Error('sem internet para baixar o leitor de PDF'));
    document.head.appendChild(s);
  });
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js';
  return window.pdfjsLib;
}
async function abrirArquivos(arqs) {
  arqs = [...arqs];
  const pdf = arqs.find(f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
  try {
    if (pdf) {
      M.setStatus('Abrindo PDF…');
      const lib = await carregarPdfJs();
      est.pdf = await lib.getDocument({ data: await pdf.arrayBuffer() }).promise;
      est.imgs = []; est.n = est.pdf.numPages;
    } else {
      const imgs = arqs.filter(f => f.type.startsWith('image/'));
      if (!imgs.length) return;
      est.pdf = null;
      est.imgs = await Promise.all(imgs.map(f => new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.src = URL.createObjectURL(f); })));
      est.n = est.imgs.length;
    }
    est.i = 0;
    if (M.mode !== 'apres') M.setMode('apres');
    await mostrar();
    M.setStatus(`Apresentação aberta: ${est.n} página(s)`);
  } catch (e) { M.setStatus('Não deu para abrir: ' + e.message); }
}
let renderizando = null;
async function mostrar() {
  document.getElementById('apVazio').hidden = est.n > 0;
  cv.hidden = !est.n;
  document.getElementById('apNum').textContent = est.n ? `${est.i + 1} / ${est.n}` : (est.pc ? 'slides do PC' : '—');
  if (!est.n) return;
  const maxW = M.W - M.direitaBarra() - 60, maxH = M.H - 120, dpr = Math.min(devicePixelRatio, 2);
  if (est.pdf) {
    const pag = await est.pdf.getPage(est.i + 1);
    const v1 = pag.getViewport({ scale: 1 }), esc = Math.min(maxW / v1.width, maxH / v1.height);
    const vp = pag.getViewport({ scale: esc * dpr });
    renderizando?.cancel?.();
    cv.width = vp.width; cv.height = vp.height; cv.style.width = vp.width / dpr + 'px'; cv.style.height = vp.height / dpr + 'px';
    renderizando = pag.render({ canvasContext: g, viewport: vp });
    try { await renderizando.promise; } catch {}
  } else {
    const im = est.imgs[est.i], esc = Math.min(maxW / im.width, maxH / im.height);
    cv.width = im.width * esc * dpr; cv.height = im.height * esc * dpr;
    cv.style.width = im.width * esc + 'px'; cv.style.height = im.height * esc + 'px';
    g.drawImage(im, 0, 0, cv.width, cv.height);
  }
}
function passar(d) {
  const agora = performance.now();
  if (agora - est.ultimoT < 600) return;
  est.ultimoT = agora;
  if (est.pc) { M.acaoPC(d > 0 ? 'slide_proximo' : 'slide_anterior').then(r => { if (!r.ok) M.setStatus(r.erro); }); }
  if (est.n) { const n = Math.max(0, Math.min(est.n - 1, est.i + d)); if (n !== est.i) { est.i = n; mostrar(); } }
  piscarSeta(d);
}
function piscarSeta(d) {
  const b = document.getElementById(d > 0 ? 'apProx' : 'apAnt');
  b.classList.add('hot'); setTimeout(() => b.classList.remove('hot'), 250);
}

// deslizar: a palma anda rápido para um lado (mão sem pinça)
function gesto(vis) {
  const agora = performance.now();
  for (const h of vis) {
    if (h.virtual) continue;
    const apontando = h.dedos[1] && !h.dedos[2] && !h.dedos[3] && !h.pinch;
    est.laser[h.key] = apontando ? h.point : null;
    const r = (est.rastros[h.key] ||= []);
    r.push({ x: h.pts[9].x, t: agora });
    while (r.length && agora - r[0].t > 320) r.shift();
    if (h.pinch || apontando || r.length < 4) continue;
    const dx = r[r.length - 1].x - r[0].x;
    if (Math.abs(dx) > M.W * 0.18) { passar(dx < 0 ? 1 : -1); r.length = 0; }
  }
  for (const k of Object.keys(est.laser)) if (!vis.some(h => h.key === k)) est.laser[k] = null;
}
const trilhas = {};
function desenharLaser(o) {
  for (const [k, p] of Object.entries(est.laser)) {
    const t = (trilhas[k] ||= []);
    if (p) { t.push({ ...p }); if (t.length > 14) t.shift(); } else t.shift();
    if (!t.length) continue;
    o.save(); o.lineCap = 'round';
    for (let i = 1; i < t.length; i++) {
      o.strokeStyle = `rgba(255,40,60,${i / t.length * 0.5})`; o.lineWidth = 2 + i / t.length * 6;
      o.beginPath(); o.moveTo(t[i - 1].x, t[i - 1].y); o.lineTo(t[i].x, t[i].y); o.stroke();
    }
    const u = t[t.length - 1];
    o.fillStyle = 'rgba(255,40,60,.35)'; o.beginPath(); o.arc(u.x, u.y, 16, 0, 7); o.fill();
    o.fillStyle = '#ff2b3c'; o.beginPath(); o.arc(u.x, u.y, 7, 0, 7); o.fill();
    o.fillStyle = '#fff'; o.beginPath(); o.arc(u.x, u.y, 2.5, 0, 7); o.fill();
    o.restore();
  }
}

document.querySelector('#apAbrir input').onchange = e => abrirArquivos(e.target.files);
document.getElementById('apAnt').onclick = () => passar(-1);
document.getElementById('apProx').onclick = () => passar(1);
document.getElementById('apPc').onclick = e => {
  est.pc = !est.pc; e.currentTarget.classList.toggle('on', est.pc);
  M.setStatus(est.pc ? 'Os gestos agora passam os slides do PowerPoint/PDF aberto no PC (deixe ele na frente)' : 'Passar slides do PC: desligado');
  mostrar();
};
addEventListener('keydown', e => {
  if (M.mode !== 'apres' || e.target.closest?.('input,textarea,[contenteditable="true"]')) return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); est.ultimoT = 0; passar(1); }
  if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); est.ultimoT = 0; passar(-1); }
});
// PDF arrastado para a janela abre aqui (antes de o app tentar abrir como modelo 3D)
addEventListener('drop', e => {
  const arqs = [...(e.dataTransfer?.files || [])];
  const ehPdf = arqs.some(f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
  if (ehPdf || (M.mode === 'apres' && arqs.some(f => f.type.startsWith('image/')))) {
    e.preventDefault(); e.stopImmediatePropagation(); document.body.classList.remove('dragging');
    abrirArquivos(arqs);
  }
}, true);
addEventListener('resize', () => { if (M.mode === 'apres') mostrar(); });
window.MNA.apresentacao = { proxima: () => { est.ultimoT = 0; passar(1); }, anterior: () => { est.ultimoT = 0; passar(-1); } };
