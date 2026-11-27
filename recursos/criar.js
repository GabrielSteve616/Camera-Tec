// ============ Aba "Criar" (tecla K) — montar e esculpir em 3D com as mãos ============
// MONTAR: escolha uma forma e faça uma pinça rápida para colocar (encaixa em cima de outras peças);
//   pinça numa peça e arraste para mover; com ela segura, a OUTRA mão em pinça gira (para os lados)
//   e muda o tamanho (afastando/aproximando as mãos). Arraste até a lixeira para apagar.
// ESCULPIR: uma bola de argila. Pinça na argila e arraste = puxa/afunda aquele pedaço (como argila de verdade);
//   ferramentas Inflar, Afundar, Achatar e Alisar funcionam segurando a pinça sobre a argila.
//   "Torno" gira a argila: o que você faz vale para a volta toda (vasos, copos, peões).
// Pinça no vazio e arraste = gira a câmera · duas mãos em pinça no vazio = zoom.
const M = window.MNA, T = M.THREE;
M.registrarIcone('criar', '<path d="M12 2.5 20.5 7.3v9.4L12 21.5 3.5 16.7V7.3z"/><path d="M12 12v9.5M3.5 7.3 12 12l8.5-4.7"/><path d="M17 3l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>');

const FORMAS = {
  cubo: ['🟦', () => new T.BoxGeometry(1, 1, 1)], esfera: ['⚪', () => new T.SphereGeometry(0.55, 40, 28)],
  cilindro: ['🥫', () => new T.CylinderGeometry(0.5, 0.5, 1, 40)], cone: ['🔺', () => new T.ConeGeometry(0.55, 1.1, 40)],
  toro: ['🍩', () => new T.TorusGeometry(0.45, 0.17, 20, 48)], piramide: ['🔻', () => new T.ConeGeometry(0.65, 1, 4)],
  placa: ['▭', () => new T.BoxGeometry(1.6, 0.15, 1)], tubo: ['⭕', () => new T.TorusGeometry(0.5, 0.06, 12, 60)]
};
const CORES = ['#4fd1ff', '#ff8a4c', '#7dffa8', '#ffd166', '#ff5c8a', '#b18cff', '#f5f5f5', '#3a4250', '#c2a878'];
const ACABAMENTOS = { fosco: { roughness: 0.85, metalness: 0 }, brilho: { roughness: 0.18, metalness: 0.05 }, metal: { roughness: 0.25, metalness: 0.9 },
  vidro: { roughness: 0.05, metalness: 0, transparent: true, opacity: 0.45 }, neon: { roughness: 0.4, metalness: 0, emissive: 1 } };

const MODO = {
  nome: 'Criar', icone: 'criar', tecla: 'k', dica: 'Montar formas ou esculpir argila com a mão',
  ajuda: `<ul class="cmds"><li><span>🧱</span><div><b>Montar</b>escolha a forma e faça uma pinça rápida para colocar (encaixa em cima das outras)</div></li>
    <li><span>✋</span><div><b>Mover</b>pinça numa peça e arraste · a <b>outra mão</b> em pinça gira (para os lados) e muda o tamanho (afaste/aproxime)</div></li>
    <li><span>🗑️</span><div><b>Apagar</b>arraste a peça até a lixeira embaixo</div></li>
    <li><span>🏺</span><div><b>Esculpir</b>pinça na argila e arraste = puxa ou afunda · Inflar/Afundar/Achatar/Alisar = segure a pinça sobre a argila</div></li>
    <li><span>🌀</span><div><b>Torno</b>a argila gira: o que você faz vale para a volta toda (vasos, copos)</div></li>
    <li><span>🎥</span><div><b>Câmera</b>pinça no vazio e arraste = gira a vista · duas mãos = zoom</div></li>
    <li><span>⤓</span><div><b>Exportar / Ver no 3D</b>salva em .obj ou leva para a aba Objeto 3D</div></li></ul>`,
  cartoes: [`<aside id="crCard" class="ext-ui cartao-lado">
    <div class="cr-modos"><button data-cm="montar" class="on">🧱 Montar</button><button data-cm="esculpir">🏺 Esculpir</button></div>
    <div id="crMontar">
      <div class="secao">Forma</div><div class="cr-grade" id="crFormas"></div>
      <label class="cr-check"><input type="checkbox" id="crGrade" checked> Encaixar na grade</label>
    </div>
    <div id="crEsculpir" hidden>
      <div class="secao">Ferramenta</div>
      <div class="cr-grade cr-ferr"><button data-f="puxar" class="on">✋ Puxar</button><button data-f="inflar">🎈 Inflar</button><button data-f="afundar">👇 Afundar</button><button data-f="achatar">▬ Achatar</button><button data-f="alisar">🧽 Alisar</button><button id="crTorno">🌀 Torno</button></div>
      <div class="secao">Pincel</div>
      <div class="cr-grade cr-pincel"><button data-r="0.25">Fino</button><button data-r="0.45" class="on">Médio</button><button data-r="0.75">Grosso</button></div>
      <button id="crNovaArgila" class="cr-largo">🔄 Nova bola de argila</button>
    </div>
    <div class="secao">Cor</div><div class="cr-cores" id="crCores"></div>
    <div class="secao">Acabamento</div>
    <div class="cr-grade cr-acab">${Object.keys(ACABAMENTOS).map((a, i) => `<button data-a="${a}"${i ? '' : ' class="on"'}>${a[0].toUpperCase() + a.slice(1)}</button>`).join('')}</div>
    <div class="cr-grade cr-acoes"><button id="crDesfazer">↶ Desfazer</button><button id="crRefazer">↷ Refazer</button><button id="crDuplicar">⧉ Duplicar</button>
      <button id="crApagar">🗑️ Apagar</button><button id="crLimpar">🧹 Limpar</button><button id="crVer">🧊 Ver no 3D</button></div>
    <div class="secao">Exportar</div>
    <div class="cr-grade cr-export"><button data-exp="stl" title="Para impressora 3D (milímetros, apoiado na mesa)">🖨️ .stl</button><button data-exp="glb" title="Com cores (Windows, Blender, sites)">⤓ .glb</button><button data-exp="obj" title="Blender e outros programas 3D">⤓ .obj</button></div>
    <small id="crInfo"></small></aside>`,
    `<div id="crLixeira">🗑️ Solte aqui para apagar</div>`],
  gesto, desenhar: quadro, entrar: () => criarCena()
};
M.registrarModo('criar', MODO);

const est = {
  modo: 'montar', forma: 'cubo', cor: CORES[0], acab: 'fosco', grade: true, ferr: 'puxar', raio: 0.45, torno: false,
  sel: null, segura: {}, orb: { th: 0.7, ph: 0.95, r: 9, alvo: new T.Vector3(0, 0.6, 0) }, orbAlvo: null, dois: null,
  desfazer: [], refazer: [], salvarT: null
};
let cena, cam, pecas, argila, contorno, chao;
const ray = new T.Raycaster(), V = (x, y) => new T.Vector2(x / M.W * 2 - 1, -(y / M.H) * 2 + 1);

// ---------- cena ----------
function criarCena() {
  if (cena) return;
  cena = new T.Scene(); cena.background = new T.Color(0x070c16); cena.fog = new T.Fog(0x070c16, 22, 50);
  cam = new T.PerspectiveCamera(45, M.W / M.H, 0.1, 200);
  M.registrarCamera(cam);
  const rg = new T.PMREMGenerator(M.renderer);
  import('three/addons/environments/RoomEnvironment.js').then(({ RoomEnvironment }) => { cena.environment = rg.fromScene(new RoomEnvironment(), 0.04).texture; });
  cena.add(new T.HemisphereLight(0xdff4ff, 0x18202e, 0.9));
  const sol = new T.DirectionalLight(0xffffff, 1.5); sol.position.set(6, 10, 7); cena.add(sol);
  chao = new T.Mesh(new T.CircleGeometry(14, 64), new T.MeshStandardMaterial({ color: 0x0c1524, roughness: 0.95 }));
  chao.rotation.x = -Math.PI / 2; cena.add(chao);
  const g = new T.GridHelper(24, 48, 0x4fd1ff, 0x15304a); g.material.transparent = true; g.material.opacity = 0.45; cena.add(g);
  pecas = new T.Group(); cena.add(pecas);
  contorno = new T.BoxHelper(undefined, 0xffd166); contorno.visible = false; cena.add(contorno);
  MODO.cena = cena; MODO.camera = cam;
  carregar();
  if (!argila) novaArgila();
  aplicarModo();
}
function material(cor = est.cor, acab = est.acab) {
  const a = ACABAMENTOS[acab], c = new T.Color(cor);
  return new T.MeshStandardMaterial({ color: c, roughness: a.roughness, metalness: a.metalness, transparent: !!a.transparent, opacity: a.opacity ?? 1,
    emissive: a.emissive ? c : 0x000000, emissiveIntensity: a.emissive ? 0.9 : 0, side: a.transparent ? T.DoubleSide : T.FrontSide });
}
function novaPeca(forma, pos, cor = est.cor, acab = est.acab, rotY = 0, esc = 1) {
  const m = new T.Mesh(FORMAS[forma][1](), material(cor, acab));
  m.userData = { forma, cor, acab };
  m.position.copy(pos); m.rotation.y = rotY; m.scale.setScalar(esc);
  pecas.add(m); return m;
}
function novaArgila() {
  if (argila) cena.remove(argila);
  const geo = new T.SphereGeometry(1.4, 160, 120);
  geo.deleteAttribute('uv');
  argila = new T.Mesh(geo, material('#c2a878', 'fosco'));
  argila.userData = { cor: '#c2a878', acab: 'fosco' };
  argila.position.set(0, 1.5, 0);
  argila.visible = est.modo === 'esculpir';
  cena.add(argila);
  prepararVizinhos();
}
// vizinhos de cada vértice (para alisar) — a esfera tem costuras: vértices na mesma posição viram um só
function prepararVizinhos() {
  const pos = argila.geometry.attributes.position, n = pos.count, idx = argila.geometry.index.array;
  const chave = i => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
  const grupo = new Map(), dono = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = chave(i); if (!grupo.has(k)) grupo.set(k, i); dono[i] = grupo.get(k); }
  const viz = Array.from({ length: n }, () => new Set());
  for (let t = 0; t < idx.length; t += 3) for (const [a, b] of [[idx[t], idx[t + 1]], [idx[t + 1], idx[t + 2]], [idx[t + 2], idx[t]]]) { viz[dono[a]].add(dono[b]); viz[dono[b]].add(dono[a]); }
  argila.userData.dono = dono; argila.userData.viz = viz.map(s => [...s]);
}

// ---------- câmera (órbita) ----------
function posCamera() {
  const o = est.orb, s = Math.sin(o.ph);
  cam.position.set(o.alvo.x + o.r * s * Math.sin(o.th), o.alvo.y + o.r * Math.cos(o.ph), o.alvo.z + o.r * s * Math.cos(o.th));
  cam.lookAt(o.alvo);
}
function girarVista(dx, dy) { est.orb.th -= dx * 0.008; est.orb.ph = Math.max(0.25, Math.min(1.5, est.orb.ph - dy * 0.006)); }

// ---------- desfazer / salvar ----------
function foto() {
  return est.modo === 'esculpir'
    ? { tipo: 'argila', pos: Float32Array.from(argila.geometry.attributes.position.array), cor: argila.userData.cor, acab: argila.userData.acab }
    : { tipo: 'pecas', lista: pecas.children.map(m => ({ ...m.userData, p: m.position.toArray(), r: m.rotation.y, s: m.scale.x })) };
}
function aplicarFoto(f) {
  if (f.tipo === 'argila') {
    argila.geometry.attributes.position.array.set(f.pos); argila.geometry.attributes.position.needsUpdate = true; argila.geometry.computeVertexNormals();
    argila.material = material(f.cor, f.acab); argila.userData.cor = f.cor; argila.userData.acab = f.acab;
  } else {
    selecionar(null); pecas.clear();
    for (const d of f.lista) novaPeca(d.forma, new T.Vector3().fromArray(d.p), d.cor, d.acab, d.r, d.s);
  }
}
function guardarPasso() { est.desfazer.push(foto()); if (est.desfazer.length > 25) est.desfazer.shift(); est.refazer = []; salvarDepois(); }
function salvarDepois() {
  clearTimeout(est.salvarT);
  est.salvarT = setTimeout(() => {
    try {
      localStorage.setItem('maos-criar', JSON.stringify(pecas.children.map(m => ({ ...m.userData, p: m.position.toArray().map(v => +v.toFixed(3)), r: +m.rotation.y.toFixed(3), s: +m.scale.x.toFixed(3) }))));
      const p = argila.geometry.attributes.position.array, b = new Uint8Array(p.buffer.slice(0));
      let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
      localStorage.setItem('maos-argila', JSON.stringify({ pos: btoa(s), cor: argila.userData.cor, acab: argila.userData.acab }));
    } catch { M.setStatus('Sem espaço para guardar a criação — exporte em .obj para não perder'); }
  }, 600);
}
function carregar() {
  try { (JSON.parse(localStorage.getItem('maos-criar')) || []).forEach(d => novaPeca(d.forma, new T.Vector3().fromArray(d.p), d.cor, d.acab, d.r, d.s)); } catch {}
  try {
    const a = JSON.parse(localStorage.getItem('maos-argila'));
    if (a) {
      novaArgila();
      const bin = atob(a.pos), b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
      const pos = new Float32Array(b.buffer);
      if (pos.length === argila.geometry.attributes.position.array.length) aplicarFoto({ tipo: 'argila', pos, cor: a.cor, acab: a.acab });
    }
  } catch {}
}

// ---------- montar ----------
function selecionar(m) {
  est.sel = m;
  contorno.visible = !!m && est.modo === 'montar';
  if (m) contorno.setFromObject(m);
  document.getElementById('crInfo').textContent = m ? `Selecionada: ${m.userData.forma} · pinça e arraste para mover` : `${pecas.children.length} peça(s)`;
}
function pecaEm(p) { ray.setFromCamera(V(p.x, p.y), cam); return ray.intersectObjects(pecas.children, false)[0] || null; }
const passo = v => est.grade ? Math.round(v * 4) / 4 : v;
function colocar(p) {
  ray.setFromCamera(V(p.x, p.y), cam);
  const h = ray.intersectObjects(pecas.children, false)[0];
  const geo = FORMAS[est.forma][1](); geo.computeBoundingBox();
  const meia = new T.Vector3(); geo.boundingBox.getSize(meia).multiplyScalar(0.5);
  let pos;
  if (h) {   // em cima (ou ao lado) da peça acertada
    const n = h.face.normal.clone().transformDirection(h.object.matrixWorld).round();
    pos = h.point.clone().add(n.clone().multiply(meia).multiplyScalar(1.0));
    if (Math.abs(n.y) > 0.5) { const b = new T.Box3().setFromObject(h.object); pos.y = (n.y > 0 ? b.max.y + meia.y : b.min.y - meia.y); }
  } else {
    const q = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), new T.Vector3());
    if (!q || q.length() > 13) return;
    pos = q.setY(meia.y);
  }
  pos.x = passo(pos.x); pos.z = passo(pos.z);
  guardarPasso();
  const m = novaPeca(est.forma, pos);
  selecionar(m); M.onda?.(p.x, p.y, est.cor, 1.2); M.tocarSom?.('clique');
}
const naLixeira = p => Math.abs(p.x - M.W / 2) < 180 && p.y > M.H - 110;
function moverPeca(m, p, plano) {
  ray.setFromCamera(V(p.x, p.y), cam);
  const q = ray.ray.intersectPlane(plano, new T.Vector3()); if (!q) return;
  const b = new T.Box3().setFromObject(m), base = m.position.y - b.min.y;
  m.position.set(passo(q.x), Math.max(base, q.y), passo(q.z));
  contorno.setFromObject(m);
}

// ---------- esculpir ----------
const tmp = new T.Vector3(), nrm = new T.Vector3();
function pontoArgila(p) { ray.setFromCamera(V(p.x, p.y), cam); return ray.intersectObject(argila, false)[0] || null; }
// aplica a ferramenta em volta do ponto (no espaço da argila). Com o torno, vale para a volta toda.
function pincel(centro, forca, desloc) {
  const geo = argila.geometry, pos = geo.attributes.position, nor = geo.attributes.normal, R = est.raio, dono = argila.userData.dono;
  const local = argila.worldToLocal(centro.clone());
  const altura = local.y, raioH = Math.hypot(local.x, local.z);
  const media = new T.Vector3();
  if (est.ferr === 'achatar') {   // altura média da região, para achatar até ela
    let n = 0; for (let i = 0; i < pos.count; i++) { tmp.fromBufferAttribute(pos, i); if (tmp.distanceTo(local) < R) { media.add(tmp); n++; } } if (n) media.divideScalar(n);
  }
  const novos = new Map();
  for (let i = 0; i < pos.count; i++) {
    if (dono[i] !== i) continue;
    tmp.fromBufferAttribute(pos, i);
    const d = est.torno ? Math.hypot(tmp.y - altura, Math.hypot(tmp.x, tmp.z) - raioH) : tmp.distanceTo(local);
    if (d > R) continue;
    const f = forca * (0.5 + 0.5 * Math.cos(Math.PI * d / R));   // pincel suave nas bordas
    nrm.fromBufferAttribute(nor, i);
    if (est.ferr === 'puxar' && desloc) {
      const dl = desloc.clone();
      if (est.torno) { const rad = new T.Vector3(tmp.x, 0, tmp.z).normalize(); const ref = new T.Vector3(local.x, 0, local.z).normalize(); dl.set(rad.x * dl.dot(ref), dl.y, rad.z * dl.dot(ref)); }
      tmp.addScaledVector(dl, f);
    } else if (est.ferr === 'inflar') tmp.addScaledVector(nrm, 0.02 * f);
    else if (est.ferr === 'afundar') tmp.addScaledVector(nrm, -0.02 * f);
    else if (est.ferr === 'achatar') { const alvo = media.clone().sub(tmp).dot(nrm); tmp.addScaledVector(nrm, alvo * 0.15 * f); }
    else if (est.ferr === 'alisar') {
      const viz = argila.userData.viz[i]; if (!viz.length) continue;
      const m = new T.Vector3(); for (const j of viz) m.add(new T.Vector3().fromBufferAttribute(pos, j)); m.divideScalar(viz.length);
      tmp.lerp(m, 0.35 * f);
    }
    novos.set(i, tmp.clone());
  }
  for (let i = 0; i < pos.count; i++) { const v = novos.get(dono[i]); if (v) pos.setXYZ(i, v.x, v.y, v.z); }
  pos.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
}

// ---------- gestos ----------
function gesto(vis) {
  if (!cena) return;
  const reais = vis.filter(h => !h.consumed || est.segura[h.key]);
  const pin = reais.filter(h => h.pinch);
  const vistas = new Set(reais.map(h => h.key));
  // duas mãos em pinça no vazio = zoom
  const livres = pin.filter(h => !est.segura[h.key] || est.segura[h.key].tipo === 'orbita');
  if (livres.length >= 2 && !Object.values(est.segura).some(s => s.tipo === 'peca' || s.tipo === 'argila')) {
    const d = M.dist(livres[0].point, livres[1].point);
    if (est.dois) est.orb.r = Math.max(3, Math.min(22, est.orb.r * est.dois / d));
    est.dois = d; return;
  }
  est.dois = null;
  for (const h of reais) {
    let s = est.segura[h.key];
    if (h.justPressed && !s) {
      if (est.modo === 'montar') {
        const hit = pecaEm(h.point);
        if (hit) {
          guardarPasso(); selecionar(hit.object);
          const n = cam.getWorldDirection(new T.Vector3()).negate();
          s = est.segura[h.key] = { tipo: 'peca', m: hit.object, plano: new T.Plane().setFromNormalAndCoplanarPoint(n, hit.object.position.clone()), ant: { ...h.point },
                                    ini: { ...h.point }, t0: performance.now(), mexeu: 0, offset: null };
        } else s = est.segura[h.key] = { tipo: 'orbita', ant: { ...h.point }, t0: performance.now(), mexeu: 0 };
      } else {
        const hit = pontoArgila(h.point);
        if (hit) { guardarPasso(); s = est.segura[h.key] = { tipo: 'argila', ant: { ...h.point }, ponto: hit.point.clone(), dist: hit.distance }; M.tocarSom?.('pega'); }
        else s = est.segura[h.key] = { tipo: 'orbita', ant: { ...h.point }, t0: performance.now(), mexeu: 0 };
      }
    }
    if (!s) continue;
    if (h.pinch) {
      const dx = h.point.x - s.ant.x, dy = h.point.y - s.ant.y;
      if (s.tipo === 'orbita') { girarVista(dx, dy); s.mexeu += Math.abs(dx) + Math.abs(dy); }
      else if (s.tipo === 'peca') {
        // outra mão em pinça: gira (para os lados) e muda o tamanho (distância entre as mãos)
        const outra = pin.find(o => o.key !== h.key && !est.segura[o.key]?.m);
        if (outra) {
          const d = M.dist(outra.point, h.point);
          if (s.d0) { s.m.rotation.y += (outra.point.x - s.ox) * 0.012; s.m.scale.setScalar(Math.max(0.2, Math.min(6, s.m.scale.x * d / s.d0))); }
          s.d0 = d; s.ox = outra.point.x; contorno.setFromObject(s.m); s.mexeu = 99;
        } else {
          s.d0 = null;
          s.mexeu = Math.max(s.mexeu, M.dist(h.point, s.ini));
          if (s.mexeu > 10) {   // só começa a mover depois de arrastar de verdade (toque rápido = empilhar)
            if (!s.offset) { s.offset = true; M.tocarSom?.('pega'); }
            moverPeca(s.m, h.point, s.plano);
          }
        }
        if (s.offset) {   // lixeira só aparece quando a peça está sendo arrastada
          document.getElementById('crLixeira').classList.toggle('ativa', naLixeira(h.point));
          document.body.classList.add('cr-arrastando');
        }
      } else if (s.tipo === 'argila') {
        if (est.ferr === 'puxar') {   // o pedaço segurado acompanha a mão (na profundidade em que foi pego)
          ray.setFromCamera(V(h.point.x, h.point.y), cam);
          const novo = ray.ray.at(s.dist, new T.Vector3());
          const desl = novo.clone().sub(s.ponto);
          if (desl.length() > 0.0005) { pincel(s.ponto, 1, argila.worldToLocal(novo.clone()).sub(argila.worldToLocal(s.ponto.clone()))); s.ponto.copy(novo); }
          void desl;
        } else {
          const hit = pontoArgila(h.point);
          if (hit) pincel(hit.point, 1);
        }
      }
      s.ant = { ...h.point };
    } else soltar(h.key, h.point);
  }
  for (const k of Object.keys(est.segura)) if (!vistas.has(k) && k !== 'mouse') soltar(k);
}
function soltar(chave, p) {
  const s = est.segura[chave]; delete est.segura[chave];
  document.body.classList.remove('cr-arrastando'); document.getElementById('crLixeira').classList.remove('ativa');
  if (!s) return;
  if (s.tipo === 'peca') {
    const rapido = s.mexeu <= 10 && performance.now() - s.t0 < 450;
    if (rapido && p) { est.desfazer.pop(); colocar(p); return; }      // toque rápido numa peça = empilha outra nela
    if (s.mexeu <= 10) { est.desfazer.pop(); M.setStatus(`Selecionada: ${s.m.userData.forma} — mude cor, duplique ou apague na barra`); return; }
    if (p && naLixeira(p)) { pecas.remove(s.m); selecionar(null); M.tocarSom?.('solta'); M.setStatus('Peça apagada'); }
    else M.tocarSom?.('solta');
    salvarDepois();
  } else if (s.tipo === 'argila') { salvarDepois(); M.tocarSom?.('solta'); }
  else if (s.tipo === 'orbita' && p && s.mexeu < 12 && performance.now() - s.t0 < 450) {   // pinça rápida no vazio
    if (est.modo === 'montar') colocar(p); else selecionar(null);
  }
}

// ---------- por quadro ----------
function quadro(o) {
  if (!cena) return;
  if (est.torno && est.modo === 'esculpir') argila.rotation.y += 0.05;
  posCamera();
  if (est.sel && contorno.visible) contorno.setFromObject(est.sel);
  // dica perto da mão
  const h = M.hands.find(x => !x.virtual);
  if (h && !h.pinch) {
    let dica = '';
    if (est.modo === 'montar') dica = pecaEm(h.point) ? '✋ pinça: mover' : `👌 pinça rápida: colocar ${est.forma}`;
    else dica = pontoArgila(h.point) ? (est.ferr === 'puxar' ? '✋ pinça e arraste: puxar a argila' : `👌 segure a pinça: ${est.ferr}`) : '🎥 pinça e arraste: girar a vista';
    o.save(); o.font = '600 13px Inter, sans-serif';
    const w = o.measureText(dica).width + 16;
    o.fillStyle = 'rgba(5,10,18,.85)'; o.fillRect(h.point.x + 24, h.point.y + 18, w, 24);
    o.fillStyle = '#dff8ff'; o.fillText(dica, h.point.x + 32, h.point.y + 35); o.restore();
    if (est.modo === 'esculpir') {   // círculo do pincel na argila
      const hit = pontoArgila(h.point);
      if (hit) {
        const a = hit.point.clone().project(cam), b = hit.point.clone().add(cam.up.clone().multiplyScalar(est.raio)).project(cam);
        const r = Math.abs((a.y - b.y) / 2 * M.H);
        o.save(); o.strokeStyle = '#ffd166'; o.lineWidth = 2; o.setLineDash([5, 5]);
        o.beginPath(); o.arc((a.x + 1) / 2 * M.W, (1 - a.y) / 2 * M.H, r, 0, 7); o.stroke(); o.restore();
      }
    }
  }
}

// ---------- mouse ----------
let mouse = null;
addEventListener('pointerdown', e => {
  if (M.mode !== 'criar' || !cena || !(e.target.id === 'overlay' || e.target === document.body || e.target.id === 'video')) return;
  const p = { x: e.clientX, y: e.clientY };
  mouse = { x0: p.x, y0: p.y, ant: p };
  const falso = { key: 'mouse', point: p, justPressed: true, pinch: true, consumed: false };
  gesto([falso]);
});
addEventListener('pointermove', e => { if (mouse && est.segura.mouse) gesto([{ key: 'mouse', point: { x: e.clientX, y: e.clientY }, pinch: true, justPressed: false }]); });
addEventListener('pointerup', e => { if (mouse) { soltar('mouse', { x: e.clientX, y: e.clientY }); mouse = null; } });
addEventListener('wheel', e => { if (M.mode === 'criar') est.orb.r = Math.max(3, Math.min(22, est.orb.r * (e.deltaY > 0 ? 1.08 : 0.93))); }, { passive: true });

// ---------- botões ----------
const $ = s => document.querySelector(s);
function aplicarModo() {
  document.querySelectorAll('[data-cm]').forEach(b => b.classList.toggle('on', b.dataset.cm === est.modo));
  $('#crMontar').hidden = est.modo !== 'montar'; $('#crEsculpir').hidden = est.modo !== 'esculpir';
  if (pecas) { pecas.visible = est.modo === 'montar'; argila.visible = est.modo === 'esculpir'; selecionar(null); }
  est.orb.alvo.set(0, est.modo === 'esculpir' ? 1.5 : 0.6, 0); est.orb.r = est.modo === 'esculpir' ? 6.5 : 9;
  for (const id of ['crDuplicar', 'crApagar']) $('#' + id).hidden = est.modo !== 'montar';
}
document.querySelectorAll('[data-cm]').forEach(b => b.onclick = () => { est.modo = b.dataset.cm; aplicarModo(); });
$('#crFormas').innerHTML = Object.entries(FORMAS).map(([k, [ic]], i) => `<button data-forma="${k}"${i ? '' : ' class="on"'} title="${k}">${ic}<small>${k}</small></button>`).join('');
document.querySelectorAll('[data-forma]').forEach(b => b.onclick = () => { est.forma = b.dataset.forma; document.querySelectorAll('[data-forma]').forEach(x => x.classList.toggle('on', x === b)); });
$('#crCores').innerHTML = CORES.map((c, i) => `<button data-cor="${c}" style="--c:${c}"${i ? '' : ' class="on"'}></button>`).join('');
function pintar(cor, acab) {
  if (est.modo === 'esculpir') { guardarPasso(); argila.userData.cor = cor; argila.userData.acab = acab; argila.material = material(cor, acab); salvarDepois(); }
  else if (est.sel) { guardarPasso(); Object.assign(est.sel.userData, { cor, acab }); est.sel.material = material(cor, acab); salvarDepois(); }
}
document.querySelectorAll('[data-cor]').forEach(b => b.onclick = () => {
  est.cor = b.dataset.cor; document.querySelectorAll('[data-cor]').forEach(x => x.classList.toggle('on', x === b)); pintar(est.cor, est.acab);
});
document.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
  est.acab = b.dataset.a; document.querySelectorAll('[data-a]').forEach(x => x.classList.toggle('on', x === b)); pintar(est.cor, est.acab);
});
document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { est.ferr = b.dataset.f; document.querySelectorAll('[data-f]').forEach(x => x.classList.toggle('on', x === b)); });
document.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { est.raio = +b.dataset.r; document.querySelectorAll('[data-r]').forEach(x => x.classList.toggle('on', x === b)); });
$('#crTorno').onclick = () => { est.torno = !est.torno; $('#crTorno').classList.toggle('on', est.torno); };
$('#crGrade').onchange = e => { est.grade = e.target.checked; };
$('#crNovaArgila').onclick = () => { guardarPasso(); novaArgila(); salvarDepois(); };
$('#crDesfazer').onclick = () => { const f = est.desfazer.pop(); if (!f) return; est.refazer.push(foto()); aplicarFoto(f); salvarDepois(); };
$('#crRefazer').onclick = () => { const f = est.refazer.pop(); if (!f) return; est.desfazer.push(foto()); aplicarFoto(f); salvarDepois(); };
$('#crDuplicar').onclick = () => { if (!est.sel) return; guardarPasso(); const d = est.sel.userData; selecionar(novaPeca(d.forma, est.sel.position.clone().add(new T.Vector3(1.25, 0, 0)), d.cor, d.acab, est.sel.rotation.y, est.sel.scale.x)); salvarDepois(); };
$('#crApagar').onclick = () => { if (!est.sel) return; guardarPasso(); pecas.remove(est.sel); selecionar(null); salvarDepois(); };
let limparArmado = 0;
$('#crLimpar').onclick = () => {
  if (Date.now() - limparArmado > 3000) { limparArmado = Date.now(); $('#crLimpar').textContent = 'Certeza?'; setTimeout(() => $('#crLimpar').textContent = '🧹 Limpar', 3000); return; }
  guardarPasso(); if (est.modo === 'esculpir') novaArgila(); else { pecas.clear(); selecionar(null); } salvarDepois(); $('#crLimpar').textContent = '🧹 Limpar';
};
function copiaAtual() {
  if (est.modo === 'esculpir') { const m = argila.clone(); m.geometry = argila.geometry.clone(); m.name = 'Escultura'; m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); const g = new T.Group(); g.add(m); return g; }
  const g = new T.Group(); pecas.children.forEach((p, i) => { const c = p.clone(); c.name = `${p.userData.forma} ${i + 1}`; g.add(c); }); return g;
}
$('#crVer').onclick = () => {
  const g = copiaAtual(); if (!g.children.length) { M.setStatus('Crie alguma coisa primeiro'); return; }
  M.carregarModelo(g, est.modo === 'esculpir' ? 'escultura' : 'montagem');
};
document.querySelectorAll('#crCard [data-exp]').forEach(b => b.onclick = async () => {
  const g = copiaAtual(); if (!g.children.length) { M.setStatus('Crie alguma coisa primeiro'); return; }
  try {
    const { exportar } = await import('./util3d.js');
    M.setStatus(await exportar(g, est.modo === 'esculpir' ? 'escultura' : 'montagem', b.dataset.exp));
  } catch (e) { M.setStatus('Não deu para exportar: ' + e.message); }
});
window.MNA.criar = { get estado() { return { modo: est.modo, pecas: pecas?.children.length || 0, sel: est.sel?.userData.forma || null, segura: Object.keys(est.segura) }; },
  set modo(m) { est.modo = m; aplicarModo(); }, set ferramenta(f) { est.ferr = f; }, get argila() { return argila; }, get camera() { return cam; } };
