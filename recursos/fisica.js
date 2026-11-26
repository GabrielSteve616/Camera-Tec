// ============ Aba "Física" (tecla F) ============
// Uma sala com gravidade de verdade (cannon-es). Pinça rápida no vazio cria um objeto; pinça num objeto
// pega ele — arraste e solte em movimento para jogar. Gravidade da Terra, da Lua ou zero.
const M = window.MNA, T = M.THREE;
M.registrarIcone('fisica', '<circle cx="12" cy="12" r="2.2"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8"/><path d="M5 19l2.5-2.5M19 19l-2.5-2.5"/><circle cx="18" cy="6" r="1.6"/>');

const MODO = {
  nome: 'Física', icone: 'fisica', tecla: 'f', dica: 'Pinça rápida cria · pinça e arraste pega e joga',
  ajuda: `<ul class="cmds"><li><span>👌</span><div><b>Pinça rápida no vazio</b>cria um objeto onde está a mão</div></li>
    <li><span>✊</span><div><b>Pinça num objeto e arraste</b>pega ele; solte em movimento para jogar</div></li>
    <li><span>🌍</span><div><b>Gravidade</b>Terra, Lua ou zero (tudo flutua)</div></li>
    <li><span>🖱️</span><div><b>Mouse</b>clique cria, arraste pega e joga</div></li></ul>`,
  cartoes: [`<aside id="fiCard" class="ext-ui cartao-lado"><h3>🧪 Laboratório de física</h3>
    <small style="color:var(--muted);display:block;margin-bottom:8px">Pinça rápida cria · pinça e arraste joga</small>
    <div class="secao" style="margin:4px 0">Objeto novo</div>
    <div class="grade-b"><button data-tipo="bola" class="on">⚪ Bola</button><button data-tipo="cubo">🟦 Cubo</button><button data-tipo="misto">🎲 Misto</button></div>
    <div class="secao" style="margin:4px 0">Gravidade</div>
    <div class="grade-b"><button data-g="-9.82" class="on">🌍 Terra</button><button data-g="-1.62">🌕 Lua</button><button data-g="0">🚀 Zero</button></div>
    <div class="grade-b"><button id="fiChuva">🌧️ Chuva</button><button id="fiTorre">🧱 Torre</button><button id="fiLimpar">🧹 Limpar</button></div>
    <small id="fiInfo" style="color:var(--muted)"></small></aside>`],
  gesto, desenhar: passo, entrar: () => criar()
};
M.registrarModo('fisica', MODO);

let CANNON = null, mundo, cena, cam, objetos = [], tipo = 'bola';
const segura = {}, ray = new T.Raycaster(), planoZ = new T.Plane(new T.Vector3(0, 0, 1), 0);
const MAX = 60;
async function criar() {
  if (cena) return;
  try { CANNON = await import('https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js'); }
  catch { M.setStatus('Sem internet para baixar o motor de física'); return; }
  cena = new T.Scene(); cena.background = new T.Color(0x040a14); cena.fog = new T.Fog(0x040a14, 18, 40);
  cam = new T.PerspectiveCamera(50, M.W / M.H, 0.1, 100); cam.position.set(0, 4.5, 13); cam.lookAt(0, 2.5, 0);
  M.registrarCamera(cam);
  cena.add(new T.HemisphereLight(0xcfefff, 0x101828, 1.1));
  const sol = new T.DirectionalLight(0xffffff, 1.6); sol.position.set(5, 12, 8); cena.add(sol);
  const chao = new T.Mesh(new T.PlaneGeometry(16, 10), new T.MeshStandardMaterial({ color: 0x0b1626, roughness: 0.9 }));
  chao.rotation.x = -Math.PI / 2; chao.position.z = -0.5; cena.add(chao);
  const grade = new T.GridHelper(16, 16, 0x4fd1ff, 0x123048); grade.position.set(0, 0.01, -0.5); cena.add(grade);
  const paredeMat = new T.MeshBasicMaterial({ color: 0x4fd1ff, transparent: true, opacity: 0.05, side: T.DoubleSide });
  for (const [x, ry] of [[-8, Math.PI / 2], [8, Math.PI / 2]]) { const p = new T.Mesh(new T.PlaneGeometry(10, 12), paredeMat); p.position.set(x, 6, -0.5); p.rotation.y = ry; cena.add(p); }
  mundo = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
  mundo.broadphase = new CANNON.SAPBroadphase(mundo); mundo.allowSleep = true;
  mundo.defaultContactMaterial.restitution = 0.45; mundo.defaultContactMaterial.friction = 0.35;
  // chão e paredes invisíveis (sala de 16 × 10)
  for (const [pos, rot] of [[[0, 0, 0], [-Math.PI / 2, 0, 0]], [[-8, 0, 0], [0, Math.PI / 2, 0]], [[8, 0, 0], [0, -Math.PI / 2, 0]],
                            [[0, 0, -5.5], [0, 0, 0]], [[0, 0, 4.5], [0, Math.PI, 0]], [[0, 14, 0], [Math.PI / 2, 0, 0]]]) {
    const b = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
    b.position.set(...pos); b.quaternion.setFromEuler(...rot); mundo.addBody(b);
  }
  MODO.cena = cena; MODO.camera = cam;
  torre();
}
function criarObjeto(pos, t = tipo, vel) {
  if (!mundo) return;
  const ehBola = t === 'bola' || (t === 'misto' && Math.random() < 0.5);
  const tam = 0.35 + Math.random() * 0.35;
  const cor = new T.Color().setHSL(Math.random(), 0.75, 0.58);
  const mesh = new T.Mesh(ehBola ? new T.SphereGeometry(tam, 28, 18) : new T.BoxGeometry(tam * 1.6, tam * 1.6, tam * 1.6),
    new T.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.15, roughness: 0.35, metalness: 0.2 }));
  const corpo = new CANNON.Body({ mass: tam * 3, shape: ehBola ? new CANNON.Sphere(tam) : new CANNON.Box(new CANNON.Vec3(tam * 0.8, tam * 0.8, tam * 0.8)),
    linearDamping: 0.05, angularDamping: 0.1 });
  corpo.position.set(pos.x, Math.max(tam + 0.05, pos.y), pos.z || 0);
  if (vel) corpo.velocity.set(vel.x, vel.y, vel.z);
  mundo.addBody(corpo); cena.add(mesh);
  objetos.push({ mesh, corpo });
  while (objetos.length > MAX) { const o = objetos.shift(); mundo.removeBody(o.corpo); cena.remove(o.mesh); o.mesh.geometry.dispose(); }
}
function torre() { for (let i = 0; i < 8; i++) criarObjeto({ x: (i % 2) * 0.05, y: 0.6 + i * 1.15, z: 0 }, 'cubo'); }
// ponto da tela -> ponto 3D na "parede" z = 0 (onde a mão age)
function noMundo(p) {
  ray.setFromCamera(new T.Vector2(p.x / M.W * 2 - 1, -(p.y / M.H) * 2 + 1), cam);
  return ray.ray.intersectPlane(planoZ, new T.Vector3());
}
function objetoEm(p) {
  ray.setFromCamera(new T.Vector2(p.x / M.W * 2 - 1, -(p.y / M.H) * 2 + 1), cam);
  const h = ray.intersectObjects(objetos.map(o => o.mesh), false)[0];
  return h ? objetos.find(o => o.mesh === h.object) : null;
}
function pegar(chave, p) { const o = objetoEm(p); if (o) { segura[chave] = o; o.corpo.wakeUp(); } return o; }
function mover(chave, p) {
  const o = segura[chave], alvo = noMundo(p); if (!o || !alvo) return;
  alvo.y = Math.max(0.4, alvo.y);
  // "mola" até a mão: segue firme e, ao soltar, continua com a velocidade da mão (arremesso)
  const c = o.corpo.position;
  o.corpo.velocity.set((alvo.x - c.x) * 14, (alvo.y - c.y) * 14, (0 - c.z) * 14);
  o.corpo.angularVelocity.scale(0.9, o.corpo.angularVelocity);
}
function gesto(vis) {
  if (!mundo) return;
  const vistas = new Set();
  for (const h of vis) {
    vistas.add(h.key);
    if (h.justPressed && !h.consumed) pegar(h.key, h.point);
    if (h.pinch && segura[h.key]) mover(h.key, h.point);
    if (!h.pinch) delete segura[h.key];
    if (h.tap && !objetoEm(h.point)) { const q = noMundo(h.point); if (q) criarObjeto(q); }
  }
  for (const k of Object.keys(segura)) if (k !== 'mouse' && !vistas.has(k)) delete segura[k];
}
function passo(o) {
  if (!mundo) { o.fillStyle = '#9fb0cc'; o.font = '600 16px Inter'; o.fillText('Carregando o motor de física…', M.W / 2 - 110, M.H / 2); return; }
  mundo.fixedStep();
  for (const { mesh, corpo } of objetos) { mesh.position.copy(corpo.position); mesh.quaternion.copy(corpo.quaternion); }
  for (const s of Object.values(segura)) {   // anel em volta do objeto segurado
    const p = s.mesh.position.clone().project(cam);
    o.save(); o.strokeStyle = '#7dffa8'; o.lineWidth = 3; o.beginPath(); o.arc((p.x + 1) / 2 * M.W, (1 - p.y) / 2 * M.H, 30, 0, 7); o.stroke(); o.restore();
  }
  const g = mundo.gravity.y;
  document.getElementById('fiInfo').textContent = `${objetos.length} objeto(s) · gravidade ${Math.abs(g).toFixed(2).replace('.', ',')} m/s²`;
}
// mouse
let mouseDown = null;
addEventListener('pointerdown', e => { if (M.mode === 'fisica' && mundo && (e.target.id === 'overlay' || e.target === document.body || e.target.id === 'video')) { mouseDown = { x: e.clientX, y: e.clientY }; pegar('mouse', mouseDown); } });
addEventListener('pointermove', e => { if (segura.mouse) mover('mouse', { x: e.clientX, y: e.clientY }); });
addEventListener('pointerup', e => {
  if (mouseDown && !segura.mouse && Math.hypot(e.clientX - mouseDown.x, e.clientY - mouseDown.y) < 6) { const q = noMundo(mouseDown); if (q) criarObjeto(q); }
  delete segura.mouse; mouseDown = null;
});
// botões
document.querySelectorAll('#fiCard [data-tipo]').forEach(b => b.onclick = () => { tipo = b.dataset.tipo; document.querySelectorAll('#fiCard [data-tipo]').forEach(x => x.classList.toggle('on', x === b)); });
document.querySelectorAll('#fiCard [data-g]').forEach(b => b.onclick = () => {
  if (!mundo) return;
  mundo.gravity.set(0, +b.dataset.g, 0);
  objetos.forEach(o => { o.corpo.wakeUp(); o.corpo.linearDamping = +b.dataset.g === 0 ? 0.3 : 0.05; });
  document.querySelectorAll('#fiCard [data-g]').forEach(x => x.classList.toggle('on', x === b));
});
document.getElementById('fiChuva').onclick = () => { for (let i = 0; i < 15; i++) setTimeout(() => criarObjeto({ x: (Math.random() - 0.5) * 12, y: 11, z: (Math.random() - 0.5) * 3 }, 'misto'), i * 70); };
document.getElementById('fiTorre').onclick = torre;
document.getElementById('fiLimpar').onclick = () => { objetos.forEach(o => { mundo.removeBody(o.corpo); cena.remove(o.mesh); }); objetos = []; };
