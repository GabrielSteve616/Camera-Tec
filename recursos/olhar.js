// ============ Controle com os olhos + 3D com profundidade ============
// 👁️ Olhar + pinça: olhe para um botão/peça e faça a pinça EM QUALQUER LUGAR — o clique vai onde você olha
//    (a mão pode ficar parada no colo). Olhar para uma peça do 3D já mostra a ficha dela.
// 👁️ Mouse com os olhos: o olhar move o cursor; olhar parado ~1 s num ponto = clique. Sem mãos.
// 🧊 Profundidade pela cabeça: no Objeto 3D, mexer a cabeça muda o ângulo de visão (efeito holograma).
// Dica: calibre o olhar (aba Rosto > "Calibrar olhar") para ficar bem mais preciso.
const M = window.MNA;
M.registrarIcone('olho', '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>');
M.registrarIcone('profundidade', '<path d="M12 2.5 20.5 7.3v9.4L12 21.5 3.5 16.7V7.3z"/><path d="M8 9.5l4 2.3 4-2.3M12 11.8v5"/><path d="M1.5 12h2M20.5 12h2"/>');

const est = { olharPinca: false, mouseOlho: false, prof: false, x: 0, y: 0, ok: false,
              parado: null, cliqueN: 0, armado: false, apertoT: 0, centro: null, cam: null };
M.precisaRosto(() => (est.olharPinca || est.mouseOlho || (est.prof && M.mode === '3d')) && M.mode !== 'pc');

// botões: na aba Rosto (junto do "Calibrar olhar") e no Objeto 3D
function botao(onde, id, icone, texto, antes) {
  const b = document.createElement('button'); b.id = id;
  b.innerHTML = `<i>${M.icone(icone)}</i><span>${texto}</span>`;
  onde.insertBefore(b, antes || null); return b;
}
const grosto = document.getElementById('grosto');
const bOP = botao(grosto, 'olharPinca', 'olho', 'Olhar + pinça', grosto.children[2]);
const bMO = botao(grosto, 'mouseOlho', 'olho', 'Mouse com os olhos', grosto.children[3]);
const g3d = document.getElementById('g3d');
const bPr = botao(g3d, 'prof3d', 'profundidade', 'Profundidade pela cabeça', document.getElementById('explode'));

function ligar(chave, b, on, msg) {
  est[chave] = on; b.classList.toggle('on', on);
  if (on) { M.iniciarRosto(); M.setStatus(msg); }
  if (chave === 'mouseOlho' && on && est.olharPinca) ligar('olharPinca', bOP, false);
  if (chave === 'olharPinca' && on && est.mouseOlho) ligar('mouseOlho', bMO, false);
}
bOP.onclick = () => ligar('olharPinca', bOP, !est.olharPinca, '👁️ Olhar + pinça: olhe para o que quer e faça a pinça em qualquer lugar' + (M.ro.calib ? '' : ' (calibre o olhar para mais precisão)'));
bMO.onclick = () => ligar('mouseOlho', bMO, !est.mouseOlho, '👁️ Mouse com os olhos: olhe para um botão e segure o olhar 1 s para clicar' + (M.ro.calib ? '' : ' (calibre o olhar antes!)'));
bPr.onclick = () => {
  est.prof = !est.prof; bPr.classList.toggle('on', est.prof); est.centro = null;
  if (est.prof) { M.iniciarRosto(); M.setStatus('🧊 Mexa a cabeça para os lados e para cima/baixo: o modelo muda de ângulo como um holograma'); }
};

// ---- o "dedo" do olhar: uma mão virtual no ponto para onde você olha ----
const DWELL_MS = 1000, RAIO_PARADO = 55;
M.maosVirtuais(() => {
  if (!(est.olharPinca || est.mouseOlho) || M.mode === 'pc' || M.mode === 'amb' || M.mode === 'rosto' && M.ro.calibrando) return null;
  const r = M.rosto;
  if (!r || r.fechaA > 0.6 && r.fechaB > 0.6) return est.ok ? [M.maoVirtual('Olhar', { x: est.x, y: est.y }, { cor: '#b18cff', rotulo: '👁' })] : null;
  // suaviza bastante (o olhar treme muito) — mais forte quando o movimento é pequeno
  const d = Math.hypot(r.ponto.x - est.x, r.ponto.y - est.y), k = !est.ok ? 1 : d > 160 ? 0.35 : 0.12;
  est.x += (r.ponto.x - est.x) * k; est.y += (r.ponto.y - est.y) * k; est.ok = true;
  const agora = performance.now();
  let pinch = false, tap = false, progresso = 0, rotulo = '👁';
  if (est.olharPinca) {
    // qualquer mão de verdade em pinça vira a pinça do olhar (e não clica onde a mão está)
    const reais = M.hands.filter(h => !h.virtual && !h.fantasma);
    pinch = reais.some(h => h.pinch);
    for (const h of reais) if (h.pinch) { if (M.handMem[h.key]) M.handMem[h.key].consumed = true; h.consumed = true; }
    if (pinch && !est.apertado) est.apertoT = agora;
    if (!pinch && est.apertado && agora - est.apertoT < 400) tap = true;   // pinça rápida = toque (escolhe peça no 3D)
    est.apertado = pinch;
  }
  if (est.mouseOlho) {
    // olhar parado num lugar por 1 s = clique; precisa mexer o olhar para armar o próximo
    if (!est.parado || Math.hypot(est.x - est.parado.x, est.y - est.parado.y) > RAIO_PARADO) {
      if (est.parado) est.armado = true;
      est.parado = { x: est.x, y: est.y, t: agora };
    }
    if (est.armado) {
      progresso = Math.min(1, (agora - est.parado.t) / DWELL_MS);
      if (progresso >= 1) { est.cliqueN = 2; est.armado = false; }
    }
    if (est.cliqueN > 0) { pinch = est.cliqueN === 2; tap = est.cliqueN === 1; est.cliqueN--; }
    rotulo = est.armado ? '' : '👁 mova o olhar';
  }
  const ponto = est.mouseOlho && est.parado && est.armado ? { x: est.parado.x, y: est.parado.y } : { x: est.x, y: est.y };   // trava no alvo enquanto enche
  return [M.maoVirtual('Olhar', ponto, { pinch, tap, progresso, rotulo, cor: '#b18cff' })];
});

// ---- profundidade pela cabeça no Objeto 3D ----
M.aoDesenhar(() => {
  const cam = M.camera3d;
  if (!est.prof || M.mode !== '3d' || !M.rosto) {
    if (est.voltar) {   // desligou: volta a câmera para a frente, suave
      cam.position.x *= 0.8; cam.position.y *= 0.8; cam.lookAt(0, 0, 0);
      if (Math.abs(cam.position.x) + Math.abs(cam.position.y) < 0.01) { cam.position.set(0, 0, cam.position.z); cam.lookAt(0, 0, 0); est.voltar = false; }
    }
    return;
  }
  const n = M.rosto.pts[1], nx = n.x / M.W - 0.5, ny = n.y / M.H - 0.5;
  est.centro ||= { x: nx, y: ny };
  const alvoX = (nx - est.centro.x) * 7, alvoY = -(ny - est.centro.y) * 5;
  cam.position.x += (alvoX - cam.position.x) * 0.2;
  cam.position.y += (alvoY - cam.position.y) * 0.2;
  cam.lookAt(0, 0, 0);
  est.voltar = true;
});
window.MNA.olhar = {
  pinca: on => ligar('olharPinca', bOP, on ?? !est.olharPinca, '👁️ Olhar + pinça ligado'),
  mouse: on => ligar('mouseOlho', bMO, on ?? !est.mouseOlho, '👁️ Mouse com os olhos ligado'),
  profundidade: () => bPr.click()
};
