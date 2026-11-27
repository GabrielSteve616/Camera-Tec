// ============ Medir objetos reais em cm com uma referência (aba Capturar) ============
// Coloque um cartão (tamanho de cartão de crédito) ou uma folha A4 ao lado do objeto, na mesma distância da câmera.
// O app acha a referência sozinho (ou você marca as duas pontas dela com a pinça) e passa a medir em centímetros:
// pinça e arraste de uma ponta à outra do objeto. Duas mãos em pinça = distância entre elas, ao vivo.
const M = window.MNA;
const REFS = {
  cartao: { nome: 'Cartão', icone: '💳', cm: 8.56, curto: 5.4, dica: 'cartão de banco/crédito, identidade nova ou crachá' },
  a4: { nome: 'Folha A4', icone: '📄', cm: 29.7, curto: 21, dica: 'folha de papel A4 (sulfite)' },
  moeda: { nome: 'Moeda R$ 1', icone: '🪙', cm: 2.7, dica: 'moeda de 1 real (diâmetro)' },
  regua: { nome: '10 cm', icone: '📏', cm: 10, dica: 'marque 10 cm numa régua' }
};
const est = { ligado: false, ref: 'cartao', pxPorCm: null, medidas: [], arrasto: null, calib: null, dupla: null };

const botao = document.createElement('button');
botao.id = 'medirRef'; botao.innerHTML = `<i>📐</i><span>Medir em cm</span>`;
botao.title = 'Mede objetos reais usando um cartão ou folha A4 como referência';
document.getElementById('gcap').appendChild(botao);
const card = document.createElement('div');
card.id = 'mdCard'; card.className = 'ext-ui cartao-baixo'; card.hidden = true;
card.innerHTML = `${Object.entries(REFS).map(([k, r]) => `<button data-ref="${k}" title="${r.dica}">${r.icone} ${r.nome}</button>`).join('')}
  <span class="sep"></span><button id="mdAchar" title="Acha o cartão/folha na imagem sozinho">🔎 Achar sozinho</button>
  <button id="mdMarcar" title="Pinça numa ponta da referência e arraste até a outra">✋ Marcar</button>
  <button id="mdLimpar">🧹</button><span id="mdEscala"></span>`;
document.body.appendChild(card);

function marcarRef() { card.querySelectorAll('[data-ref]').forEach(b => b.classList.toggle('on', b.dataset.ref === est.ref)); }
function mostrarEscala() {
  const el = card.querySelector('#mdEscala');
  el.textContent = est.pxPorCm ? `1 cm = ${est.pxPorCm.toFixed(1)} px` : 'sem escala ainda';
  el.className = est.pxPorCm ? 'ok' : '';
}
function ligar(on) {
  est.ligado = on; card.hidden = !on; botao.classList.toggle('on', on);
  M.bloquearGestos(on);           // enquanto mede, a pinça não mexe nos painéis/capturas
  if (on) {
    marcarRef(); mostrarEscala();
    M.setStatus(`📐 Ponha ${REFS[est.ref].dica} ao lado do objeto e toque em "Achar sozinho" (ou "Marcar")`);
  }
}
botao.onclick = () => ligar(!est.ligado);
card.querySelectorAll('[data-ref]').forEach(b => b.onclick = () => { est.ref = b.dataset.ref; est.pxPorCm = null; marcarRef(); mostrarEscala(); M.setStatus(`Referência: ${REFS[est.ref].dica}`); });
card.querySelector('#mdLimpar').onclick = () => { est.medidas = []; M.setStatus('Medidas apagadas'); };
card.querySelector('#mdMarcar').onclick = () => { est.calib = 'esperando'; M.setStatus(`✋ Pinça numa ponta ${est.ref === 'moeda' ? 'da moeda' : 'do lado comprido da referência'} e arraste até a outra ponta`); };
card.querySelector('#mdAchar').onclick = () => {
  if (est.ref === 'moeda' || est.ref === 'regua') return M.setStatus('Para moeda/régua use "Marcar" (pinça de uma ponta à outra)');
  const r = acharReferencia();
  if (!r) return M.setStatus('Não achei — use fundo escuro atrás da folha/cartão, luz boa, e tente de novo (ou use "Marcar")');
  est.pxPorCm = r.longo / REFS[est.ref].cm;
  est.achado = { ...r, t: performance.now() };
  mostrarEscala();
  const prop = r.longo / r.curto, esperado = REFS[est.ref].cm / REFS[est.ref].curto;
  M.setStatus(`✅ Referência achada${Math.abs(prop - esperado) > 0.25 ? ' (formato um pouco diferente — confira se está de frente para a câmera)' : ''}. Agora pinça e arraste sobre o objeto`);
};
const obs = new MutationObserver(() => { if (est.ligado && M.mode !== 'cap') ligar(false); });
obs.observe(document.body, { attributes: true, attributeFilter: ['class'] });

// ---- achar o retângulo claro (folha/cartão) na imagem da câmera ----
const tela = document.createElement('canvas'), tg = tela.getContext('2d', { willReadFrequently: true });
export function maiorRetanguloClaro(dados, w, h) {
  // limiar automático (Otsu) separa o claro (papel) do fundo
  const cinza = new Uint8Array(w * h), hist = new Array(256).fill(0);
  for (let i = 0; i < w * h; i++) { const v = (dados[i * 4] * 0.299 + dados[i * 4 + 1] * 0.587 + dados[i * 4 + 2] * 0.114) | 0; cinza[i] = v; hist[v]++; }
  let soma = 0; for (let i = 0; i < 256; i++) soma += i * hist[i];
  let sB = 0, wB = 0, melhor = 0, lim = 128;
  for (let i = 0; i < 256; i++) {
    wB += hist[i]; if (!wB) continue; const wF = w * h - wB; if (!wF) break;
    sB += i * hist[i]; const mB = sB / wB, mF = (soma - sB) / wF, v = wB * wF * (mB - mF) ** 2;
    if (v > melhor) { melhor = v; lim = i; }
  }
  // maior mancha clara que não encosta muito na borda
  const vis = new Uint8Array(w * h); let mancha = null;
  for (let s = 0; s < w * h; s++) {
    if (vis[s] || cinza[s] <= lim) continue;
    const fila = [s], pts = []; vis[s] = 1; let borda = 0;
    while (fila.length) {
      const p = fila.pop(), x = p % w, y = (p / w) | 0; pts.push(p);
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) borda++;
      for (const q of [p - 1, p + 1, p - w, p + w]) {
        if (q < 0 || q >= w * h || vis[q] || cinza[q] <= lim) continue;
        if ((q % w === 0 && p % w === w - 1) || (p % w === 0 && q % w === w - 1)) continue;
        vis[q] = 1; fila.push(q);
      }
    }
    if (pts.length > w * h * 0.004 && borda < pts.length * 0.02 && (!mancha || pts.length > mancha.length)) mancha = pts;
  }
  if (!mancha) return null;
  // contorno convexo + menor retângulo que envolve (gira para achar o retângulo "deitado" na imagem)
  const P = mancha.map(p => [p % w, (p / w) | 0]);
  const casco = convexo(P);
  let best = null;
  for (let i = 0; i < casco.length; i++) {
    const a = casco[i], b = casco[(i + 1) % casco.length], ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const c = Math.cos(-ang), s = Math.sin(-ang);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of casco) { const rx = x * c - y * s, ry = x * s + y * c; x0 = Math.min(x0, rx); x1 = Math.max(x1, rx); y0 = Math.min(y0, ry); y1 = Math.max(y1, ry); }
    const area = (x1 - x0) * (y1 - y0);
    if (!best || area < best.area) best = { area, lados: [x1 - x0, y1 - y0], ang, caixa: [x0, x1, y0, y1] };
  }
  const preenchido = mancha.length / best.area;   // retângulo de verdade enche ~90%+ da caixa
  if (preenchido < 0.75) return null;
  const c = Math.cos(best.ang), s = Math.sin(best.ang), [x0, x1, y0, y1] = best.caixa;
  const cantos = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([rx, ry]) => [rx * c - ry * s, rx * s + ry * c]);
  return { longo: Math.max(...best.lados), curto: Math.min(...best.lados), cantos };
}
function convexo(P) {
  P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cruz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const baixo = [], cima = [];
  for (const p of P) { while (baixo.length >= 2 && cruz(baixo[baixo.length - 2], baixo[baixo.length - 1], p) <= 0) baixo.pop(); baixo.push(p); }
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (cima.length >= 2 && cruz(cima[cima.length - 2], cima[cima.length - 1], p) <= 0) cima.pop(); cima.push(p); }
  return baixo.slice(0, -1).concat(cima.slice(0, -1));
}
function acharReferencia() {
  const v = M.video; if (!v.videoWidth) return null;
  const w = 320, h = Math.round(320 * v.videoHeight / v.videoWidth);
  tela.width = w; tela.height = h; tg.drawImage(v, 0, 0, w, h);
  const r = maiorRetanguloClaro(tg.getImageData(0, 0, w, h).data, w, h);
  if (!r) return null;
  // pixels da imagem pequena → pixels da tela (o vídeo cobre a tela inteira, espelhado)
  const s = Math.max(M.W / v.videoWidth, M.H / v.videoHeight) * (v.videoWidth / w);
  const dw = v.videoWidth * Math.max(M.W / v.videoWidth, M.H / v.videoHeight), dh = v.videoHeight * Math.max(M.W / v.videoWidth, M.H / v.videoHeight);
  const paraTela = ([x, y]) => [M.W - ((M.W - dw) / 2 + x / w * dw), (M.H - dh) / 2 + y / h * dh];
  return { longo: r.longo * s, curto: r.curto * s, cantos: r.cantos.map(paraTela) };
}

// ---- gestos: arrastar para medir / calibrar ----
const fmt = cm => cm >= 100 ? (cm / 100).toFixed(2).replace('.', ',') + ' m' : cm.toFixed(1).replace('.', ',') + ' cm';
M.aoQuadro(vis => {
  if (!est.ligado || M.mode !== 'cap') return;
  const reais = vis.filter(h => !h.virtual);
  const pincas = reais.filter(h => h.pinch);
  // duas mãos em pinça: régua ao vivo entre elas
  est.dupla = pincas.length >= 2 && est.pxPorCm ? [pincas[0].point, pincas[1].point] : null;
  if (est.dupla) { est.arrasto = null; return; }
  const h = reais[0]; if (!h) return;
  if (h.justPressed && !h.consumed && !M.alvoUi(h.point)) est.arrasto = { a: { ...h.point }, b: { ...h.point }, key: h.key };
  if (est.arrasto && est.arrasto.key === h.key) {
    est.arrasto.b = { ...h.point };
    if (!h.pinch) {   // soltou
      const { a, b } = est.arrasto, px = Math.hypot(b.x - a.x, b.y - a.y);
      est.arrasto = null;
      if (px < 12) return;
      if (est.calib === 'esperando') {
        est.calib = null; est.pxPorCm = px / REFS[est.ref].cm; mostrarEscala();
        M.setStatus(`✅ Escala marcada (${REFS[est.ref].nome} = ${REFS[est.ref].cm} cm). Agora pinça e arraste sobre o objeto`);
      } else if (est.pxPorCm) {
        est.medidas.push({ a, b, cm: px / est.pxPorCm });
        est.medidas = est.medidas.slice(-8);
        M.setStatus(`📐 ${fmt(px / est.pxPorCm)}`); M.tocarSom('clique');
      } else M.setStatus('Primeiro a escala: "Achar sozinho" ou "Marcar" a referência');
    }
  }
});
function linha(o, a, b, txt, cor) {
  o.save(); o.strokeStyle = cor; o.fillStyle = cor; o.lineWidth = 3; o.setLineDash([]);
  o.beginPath(); o.moveTo(a.x, a.y); o.lineTo(b.x, b.y); o.stroke();
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  for (const p of [a, b]) { o.beginPath(); o.moveTo(p.x - Math.sin(ang) * 9, p.y + Math.cos(ang) * 9); o.lineTo(p.x + Math.sin(ang) * 9, p.y - Math.cos(ang) * 9); o.stroke(); }
  if (txt) {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    o.font = '700 16px Inter, sans-serif'; const w = o.measureText(txt).width + 14;
    o.fillStyle = 'rgba(5,7,12,.85)'; o.fillRect(mx - w / 2, my - 30, w, 24);
    o.fillStyle = cor; o.textAlign = 'center'; o.fillText(txt, mx, my - 12);
  }
  o.restore();
}
M.aoDesenhar(o => {
  if (!est.ligado || M.mode !== 'cap') return;
  for (const m of est.medidas) linha(o, m.a, m.b, fmt(m.cm), '#7dffa8');
  if (est.arrasto) {
    const { a, b } = est.arrasto, px = Math.hypot(b.x - a.x, b.y - a.y);
    linha(o, a, b, est.calib === 'esperando' ? `${REFS[est.ref].nome} = ${REFS[est.ref].cm} cm` : est.pxPorCm ? fmt(px / est.pxPorCm) : '?', est.calib ? '#ffd166' : '#4fd1ff');
  }
  if (est.dupla) linha(o, est.dupla[0], est.dupla[1], fmt(Math.hypot(est.dupla[1].x - est.dupla[0].x, est.dupla[1].y - est.dupla[0].y) / est.pxPorCm), '#ff8a4c');
  if (est.achado && performance.now() - est.achado.t < 2500) {   // mostra onde achou a referência
    o.save(); o.strokeStyle = '#ffd166'; o.lineWidth = 3; o.beginPath();
    est.achado.cantos.forEach(([x, y], i) => i ? o.lineTo(x, y) : o.moveTo(x, y)); o.closePath(); o.stroke(); o.restore();
  }
});
window.MNA.medidas = { get escala() { return est.pxPorCm; }, maiorRetanguloClaro };
