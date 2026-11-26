// ============ Visão de análise (HUD) ============
// Miras que "travam" nos objetos e nas mãos, com dados ao lado, radar no canto e varredura.
// Funciona por cima de qualquer aba (menos Computador). Liga pelo botão na barra.
const M = window.MNA;
const botao = document.createElement('button');
botao.id = 'hudBotao';
botao.innerHTML = `<i>${M.icone('alvo')}</i><span>Visão de análise</span>`;
document.getElementById('bar').insertBefore(botao, document.getElementById('ajuda'));

const est = { ligado: false, varredura: 0, travas: new Map(), achados: [] };
M.precisaObjetos(() => est.ligado && M.mode !== 'pc');

function ligar(on) {
  est.ligado = on; botao.classList.toggle('on', on);
  if (on) { M.iniciarDetector(); est.varredura = performance.now(); M.setStatus('Visão de análise ligada — aponte para um objeto para travar a mira'); }
}
botao.onclick = () => ligar(!est.ligado);

const ciano = a => `rgba(79,209,255,${a})`, laranja = a => `rgba(255,138,76,${a})`;
function cantos(o, x, y, w, h, c) {
  o.beginPath();
  for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) { o.moveTo(cx, cy + sy * c); o.lineTo(cx, cy); o.lineTo(cx + sx * c, cy); }
  o.stroke();
}
function rotulo(o, x, y, linhas, cor) {
  o.font = '600 12px Rajdhani, Inter, sans-serif';
  const w = Math.max(...linhas.map(l => o.measureText(l).width)) + 14, h = linhas.length * 15 + 8;
  o.fillStyle = 'rgba(4,14,24,.88)'; o.fillRect(x, y, w, h);
  o.fillStyle = cor; o.fillRect(x, y, 2, h);
  o.fillStyle = '#dff8ff'; linhas.forEach((l, i) => o.fillText(l, x + 8, y + 16 + i * 15));
}
M.aoDesenhar(o => {
  if (!est.ligado || M.mode === 'pc') return;
  const agora = performance.now(), W = M.W, H = M.H;
  const maos = M.hands.filter(h => !h.virtual);
  o.save(); o.lineWidth = 2;
  // ---- objetos: mira que fecha (anima) e trava quando a mão aponta ----
  const dets = M.mode === 'cap' ? [] : M.deteccoes;   // na aba Capturar a própria aba já desenha as caixas
  const vistos = new Set();
  dets.forEach((d, i) => {
    const id = d.cls + ':' + Math.round(d.box.x / 80) + ':' + Math.round(d.box.y / 80);
    vistos.add(id);
    const t0 = est.travas.get(id) ?? (est.travas.set(id, agora), agora);
    const ent = Math.min(1, (agora - t0) / 350), folga = (1 - ent) * 30;
    const { x, y, w, h } = d.box;
    const apontado = maos.some(m => m.point.x > x && m.point.x < x + w && m.point.y > y && m.point.y < y + h);
    o.strokeStyle = apontado ? laranja(0.95) : ciano(0.85);
    cantos(o, x - folga, y - folga, w + folga * 2, h + folga * 2, 18);
    if (apontado) {   // travado: retícula girando no centro
      const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) * 0.18 + 10;
      o.save(); o.translate(cx, cy); o.rotate(agora / 500);
      o.beginPath(); for (let k = 0; k < 4; k++) { o.moveTo(Math.cos(k * Math.PI / 2) * r * 0.5, Math.sin(k * Math.PI / 2) * r * 0.5); o.lineTo(Math.cos(k * Math.PI / 2) * r, Math.sin(k * Math.PI / 2) * r); }
      o.stroke(); o.beginPath(); o.arc(0, 0, r, 0.3, 1.3); o.arc(0, 0, r, Math.PI + 0.3, Math.PI + 1.3); o.stroke(); o.restore();
    }
    if (ent > 0.6) rotulo(o, x + w + 8, y, [
      `${apontado ? '◉ TRAVADO' : '◌ ALVO ' + String(i + 1).padStart(2, '0')}`,
      `${d.nome.toUpperCase()} · ${Math.round(d.score * 100)}%`,
      `${Math.round(w)}×${Math.round(h)} px`
    ], apontado ? '#ff8a4c' : '#4fd1ff');
  });
  for (const k of est.travas.keys()) if (!vistos.has(k)) est.travas.delete(k);
  // ---- mãos: anel na palma com dados ----
  for (const h of maos) {
    const p = h.pts[9], r = 46;
    o.strokeStyle = ciano(0.6); o.setLineDash([4, 6]);
    o.beginPath(); o.arc(p.x, p.y, r, agora / 900, agora / 900 + Math.PI * 1.5); o.stroke(); o.setLineDash([]);
    const abertos = h.dedos ? h.dedos.filter(Boolean).length : 0;
    rotulo(o, p.x + r + 8, p.y - 24, [
      `MÃO ${h.key.startsWith('Left') ? 'ESQ' : h.key.startsWith('Right') ? 'DIR' : ''}`,
      h.pinch ? 'PINÇA' : h.fist ? 'PUNHO' : `${abertos} DEDO(S)`,
      `X ${String(Math.round(p.x)).padStart(4, '0')} Y ${String(Math.round(p.y)).padStart(4, '0')}`
    ], '#4fd1ff');
  }
  // ---- rosto (quando a aba usa o rosto) ----
  if (M.rosto) {
    const pts = M.rosto.pts; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < pts.length; i += 4) { const q = pts[i]; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
    o.strokeStyle = 'rgba(125,255,168,.8)'; cantos(o, x0 - 10, y0 - 10, x1 - x0 + 20, y1 - y0 + 20, 16);
    rotulo(o, x1 + 18, y0, ['ROSTO', `CABEÇA ${Math.round(M.rosto.giro)}°`], '#7dffa8');
  }
  // ---- varredura: um anel que se espalha a partir do centro ----
  const tv = (agora - est.varredura) / 1600;
  if (tv < 1) {
    const R = Math.hypot(W, H) * tv;
    o.strokeStyle = ciano(0.5 * (1 - tv)); o.lineWidth = 3;
    o.beginPath(); o.arc(W / 2, H / 2, R, 0, 7); o.stroke();
    o.font = '700 18px Rajdhani, Inter, sans-serif'; o.fillStyle = ciano(1 - tv);
    o.fillText(`VARREDURA · ${dets.length} OBJETO(S) · ${maos.length} MÃO(S)${M.rosto ? ' · 1 ROSTO' : ''}`, W / 2 - 170, H / 2 - 30);
  }
  // ---- radar no canto ----
  const rx = W - 90, ry = H - 140, rr = 62;
  o.fillStyle = 'rgba(4,14,24,.8)'; o.beginPath(); o.arc(rx, ry, rr, 0, 7); o.fill();
  o.strokeStyle = ciano(0.35); o.lineWidth = 1;
  for (const f of [1, 0.66, 0.33]) { o.beginPath(); o.arc(rx, ry, rr * f, 0, 7); o.stroke(); }
  o.beginPath(); o.moveTo(rx - rr, ry); o.lineTo(rx + rr, ry); o.moveTo(rx, ry - rr); o.lineTo(rx, ry + rr); o.stroke();
  const ang = (agora / 1200) % (Math.PI * 2);
  const g = o.createLinearGradient(rx, ry, rx + Math.cos(ang) * rr, ry + Math.sin(ang) * rr);
  g.addColorStop(0, ciano(0)); g.addColorStop(1, ciano(0.8));
  o.strokeStyle = g; o.lineWidth = 2; o.beginPath(); o.moveTo(rx, ry); o.lineTo(rx + Math.cos(ang) * rr, ry + Math.sin(ang) * rr); o.stroke();
  const ponto = (x, y, cor) => { const px = rx + (x / W - 0.5) * rr * 1.8, py = ry + (y / H - 0.5) * rr * 1.8; o.fillStyle = cor; o.beginPath(); o.arc(px, py, 3.5, 0, 7); o.fill(); };
  dets.forEach(d => ponto(d.box.x + d.box.w / 2, d.box.y + d.box.h / 2, '#ff8a4c'));
  maos.forEach(h => ponto(h.pts[9].x, h.pts[9].y, '#4fd1ff'));
  if (M.rosto) ponto(M.rosto.pts[1].x, M.rosto.pts[1].y, '#7dffa8');
  o.font = '600 10px Rajdhani, Inter, sans-serif'; o.fillStyle = ciano(0.8); o.fillText('RADAR', rx - 14, ry + rr + 14);
  o.restore();
});
window.MNA.hud = { ligar, varrer: () => { if (!est.ligado) ligar(true); est.varredura = performance.now(); } };
