// ============ Objeto 3D preso na mão (realidade aumentada) ============
// O modelo da aba Objeto 3D fica em cima da palma, na imagem da câmera: acompanha a posição,
// gira junto com a mão (usa os pontos 3D da mão) e cresce/encolhe com a distância.
// Punho = abre as peças na palma · pinça com a OUTRA mão = gira o objeto em cima da palma.
const M = window.MNA, T = M.THREE;
const grupo = document.getElementById('g3d');
const botao = document.createElement('button');
botao.id = 'arBotao'; botao.innerHTML = `<i>${M.icone('mao')}</i><span>Segurar na mão (RA)</span>`;
const virar = document.createElement('button');
virar.id = 'arVirar'; virar.hidden = true; virar.innerHTML = `<i>${M.icone('girar')}</i><span>Virar o objeto</span>`;
// entra no começo da seção "Bancada" (logo depois do título)
const bancada = [...grupo.querySelectorAll('.secao')].find(e => e.textContent.trim() === 'Bancada');
grupo.insertBefore(virar, bancada ? bancada.nextSibling : null);
grupo.insertBefore(botao, virar);

const est = { on: false, inverter: false, p: new T.Vector3(), q: new T.Quaternion(), s: 0, giro: 0, semMao: 0, punhoT: 0, aberto: false, pinchX: null };
const X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), mat = new T.Matrix4(), qAlvo = new T.Quaternion(), giroQ = new T.Quaternion();
const conv = p => new T.Vector3(-p.x, -p.y, -p.z);   // pontos 3D da mão -> espaço da cena (imagem espelhada)

function ligar(on) {
  est.on = on; M.arAtivo = on;
  botao.classList.toggle('on', on); virar.hidden = !on;
  document.body.classList.toggle('ar', on);
  if (on) {
    if (M.mode !== '3d') M.setMode('3d');
    est.s = 0; est.giro = 0;
    M.setStatus('Objeto na mão: mostre a palma para a câmera · punho = abrir peças · pinça com a outra mão = girar');
  } else M.setExplode(false);
}
botao.onclick = () => ligar(!est.on);
virar.onclick = () => { est.inverter = !est.inverter; };

M.aoDesenhar(() => {
  if (!est.on || M.mode !== '3d') return;
  const holder = M.holder, cam = M.camera3d, W = M.W, H = M.H;
  const maos = M.hands.filter(h => !h.virtual && h.mundo);
  // a mão que segura: a que está aberta (ou a primeira); a outra pode girar com a pinça
  const h = maos.find(m => !m.pinch) || maos[0];
  if (!h) {
    est.semMao++;
    if (est.semMao > 8) est.s += (0 - est.s) * 0.2;     // sem mão: o objeto "some" suave
  } else {
    est.semMao = 0;
    const P = h.pts, w = h.mundo;
    const c = { x: (P[0].x + P[5].x + P[9].x + P[17].x) / 4, y: (P[0].y + P[5].y + P[9].y + P[17].y) / 4 };
    const wpp = 2 * Math.tan(T.MathUtils.degToRad(cam.fov / 2)) * cam.position.z / H;
    // base da mão: dedos para "frente", normal da palma para "cima"
    Z.copy(conv(w[9])).sub(conv(w[0])).normalize();
    const lado = conv(w[5]).sub(conv(w[17]));
    Y.crossVectors(Z, lado).normalize();
    if (h.key.startsWith('Left')) Y.negate();
    if (est.inverter) Y.negate();
    X.crossVectors(Y, Z).normalize();
    Z.crossVectors(X, Y).normalize();
    mat.makeBasis(X, Y, Z); qAlvo.setFromRotationMatrix(mat);
    // a outra mão em pinça gira o objeto em volta da normal da palma
    const outra = maos.find(m => m !== h && m.pinch);
    if (outra) { if (est.pinchX != null) est.giro += (outra.point.x - est.pinchX) * 0.012; est.pinchX = outra.point.x; } else est.pinchX = null;
    giroQ.setFromAxisAngle(new T.Vector3(0, 1, 0), est.giro);
    qAlvo.multiply(giroQ);
    const tamMao = M.dist(P[0], P[9]) * wpp;
    const sAlvo = tamMao * 1.35 / 2;                 // o modelo tem ~2 unidades: fica do tamanho da palma
    const alvo = new T.Vector3((c.x - W / 2) * wpp, -(c.y - H / 2) * wpp, 0).addScaledVector(Y, sAlvo * 0.9);
    est.p.lerp(alvo, est.s < 0.01 ? 1 : 0.5);
    est.q.slerp(qAlvo, est.s < 0.01 ? 1 : 0.4);
    est.s += (sAlvo - est.s) * 0.35;
    // punho segurado 0,4 s = abre as peças · mão aberta de novo = monta
    if (h.fist) { est.punhoT ||= performance.now(); if (!est.aberto && performance.now() - est.punhoT > 400) { est.aberto = true; M.setExplode(true); } }
    else { est.punhoT = 0; if (est.aberto && h.open) { est.aberto = false; M.setExplode(false); } }
  }
  holder.position.copy(est.p); holder.quaternion.copy(est.q); holder.scale.setScalar(Math.max(0.0001, est.s));
});
window.MNA.ar = { ligar };
