// ============ Aba "Globo" (tecla M) ============
// A Terra em 3D com dia e noite de verdade (posição do Sol agora), nuvens e cidades.
// Pinça e arraste gira · duas mãos dão zoom · pinça rápida numa cidade mostra o clima ao vivo (Open-Meteo, sem chave).
const M = window.MNA, T = M.THREE;
const TEX = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/textures/planets/';
M.registrarIcone('globo', '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.5 5.5 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.5-3.5-8.5s1-5.9 3.5-8.5z"/>');

const CIDADES = [
  ['São Paulo', -23.55, -46.63], ['Rio de Janeiro', -22.91, -43.17], ['Brasília', -15.79, -47.88], ['Curitiba', -25.43, -49.27],
  ['Salvador', -12.97, -38.5], ['Manaus', -3.12, -60.02], ['Buenos Aires', -34.6, -58.38], ['Lisboa', 38.72, -9.14],
  ['Nova York', 40.71, -74.01], ['Londres', 51.51, -0.13], ['Paris', 48.86, 2.35], ['Tóquio', 35.68, 139.69],
  ['Sydney', -33.87, 151.21], ['Cairo', 30.04, 31.24], ['Moscou', 55.76, 37.62], ['Cidade do México', 19.43, -99.13]
];
const MODO = {
  nome: 'Globo', icone: 'globo', tecla: 'm', dica: 'Pinça e arraste gira · pinça rápida numa cidade = clima',
  ajuda: `<ul class="cmds"><li><span>👌</span><div><b>Pinça e arraste</b>gira a Terra</div></li>
    <li><span>👐</span><div><b>Duas mãos em pinça</b>afaste ou aproxime para dar zoom</div></li>
    <li><span>📍</span><div><b>Pinça rápida numa cidade</b>mostra o clima de agora (ou toque na lista)</div></li>
    <li><span>🌗</span><div><b>Dia e noite</b>a sombra é a posição real do Sol neste momento; as luzes das cidades acendem no lado da noite</div></li></ul>`,
  cartoes: [`<aside id="glCard" class="ext-ui cartao-lado"><h3>🌍 Globo</h3><small style="color:var(--muted)">Escolha uma cidade para ver o clima agora.</small>
    <div id="glClima" hidden></div><div id="glCidades"></div>
    <button id="glEu" style="width:100%;margin-top:8px" title="Usa a localização do navegador e manda a posição aproximada ao Open-Meteo para buscar o clima">📍 Clima onde eu estou</button></aside>`],
  gesto, desenhar: desenharRotulos, entrar: () => { criar(); }
};
M.registrarModo('globo', MODO);

let cena, cam, terra, nuvens, marcadores = [], mat;
const est = { rotX: 0.35, rotY: -1.2, alvoZ: 3.4, ultimo: {}, dois: null, parado: 0, sel: null };
function latLon(lat, lon, r = 1) {
  const phi = (90 - lat) * Math.PI / 180, th = (lon + 180) * Math.PI / 180;
  return new T.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
}
function solAgora() {   // ponto da Terra que está com o Sol a pino agora
  const d = new Date(), inicio = Date.UTC(d.getUTCFullYear(), 0, 0), dia = (d - inicio) / 864e5;
  const decl = -23.44 * Math.cos(2 * Math.PI / 365 * (dia + 10));
  const horas = d.getUTCHours() + d.getUTCMinutes() / 60;
  return latLon(decl, -(horas - 12) * 15).normalize();
}
function criar() {
  if (cena) return;
  cena = new T.Scene(); cena.background = new T.Color(0x01040a);
  cam = new T.PerspectiveCamera(42, M.W / M.H, 0.1, 100); cam.position.set(0, 0, est.alvoZ);
  M.registrarCamera(cam);
  MODO.cena = cena; MODO.camera = cam;   // o app desenha esta cena quando a aba está aberta
  const carregar = new T.TextureLoader();
  const tex = n => { const t = carregar.load(TEX + n); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  mat = new T.ShaderMaterial({
    uniforms: { dia: { value: tex('earth_atmos_2048.jpg') }, noite: { value: tex('earth_lights_2048.png') }, sol: { value: solAgora() } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D dia; uniform sampler2D noite; uniform vec3 sol; varying vec2 vUv; varying vec3 vN;
      void main(){ float l = dot(normalize(vN), sol); float m = smoothstep(-0.12, 0.18, l);
        vec3 d = texture2D(dia, vUv).rgb * (0.35 + 0.9 * max(l, 0.0)); vec3 n = texture2D(noite, vUv).rgb * vec3(1.6, 1.3, 0.9) + vec3(0.0, 0.01, 0.03);
        gl_FragColor = vec4(mix(n, d, m), 1.0); }`
  });
  terra = new T.Mesh(new T.SphereGeometry(1, 96, 64), mat);
  cena.add(terra);
  nuvens = new T.Mesh(new T.SphereGeometry(1.012, 64, 48), new T.MeshBasicMaterial({ map: tex('earth_clouds_1024.png'), transparent: true, opacity: 0.35, depthWrite: false }));
  terra.add(nuvens);
  // atmosfera: brilho azul na borda
  cena.add(new T.Mesh(new T.SphereGeometry(1.07, 64, 48), new T.ShaderMaterial({
    transparent: true, side: T.BackSide, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position,1.0); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.5); gl_FragColor = vec4(0.31, 0.75, 1.0, f * 0.9); }'
  })));
  const estrelas = new Float32Array(3000);
  for (let i = 0; i < 1000; i++) { const v = new T.Vector3().randomDirection().multiplyScalar(40 + Math.random() * 10); estrelas.set([v.x, v.y, v.z], i * 3); }
  const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.BufferAttribute(estrelas, 3));
  cena.add(new T.Points(ge, new T.PointsMaterial({ color: 0xffffff, size: 0.08 })));
  for (const [nome, lat, lon] of CIDADES) adicionarMarcador(nome, lat, lon);
  const lista = document.getElementById('glCidades');
  for (const [nome] of CIDADES) { const b = document.createElement('button'); b.textContent = nome; b.onclick = () => escolher(marcadores.find(m => m.userData.nome === nome)); lista.appendChild(b); }
}
function adicionarMarcador(nome, lat, lon, cor = 0xffd166) {
  const m = new T.Mesh(new T.SphereGeometry(0.014, 12, 8), new T.MeshBasicMaterial({ color: cor }));
  m.position.copy(latLon(lat, lon, 1.005));
  const alvo = new T.Mesh(new T.SphereGeometry(0.05, 8, 6), new T.MeshBasicMaterial({ visible: false }));   // área maior para acertar com a mão
  m.add(alvo); alvo.userData.dono = m;
  m.userData = { nome, lat, lon };
  terra.add(m); marcadores.push(m);
  return m;
}
const ray = new T.Raycaster();
function marcadorEm(p) {
  if (!terra) return null;
  ray.setFromCamera(new T.Vector2(p.x / M.W * 2 - 1, -(p.y / M.H) * 2 + 1), cam);
  const h = ray.intersectObjects(marcadores.flatMap(m => [m, m.children[0]]), false)[0];
  if (!h) return null;
  const m = h.object.userData.dono || h.object;
  // só vale se a cidade estiver do lado de cá do globo
  const t = ray.intersectObject(terra, false)[0];
  return !t || h.distance <= t.distance + 0.02 ? m : null;
}
// ---- clima ----
const TEMPO = { 0: '☀️ céu limpo', 1: '🌤️ quase limpo', 2: '⛅ parcialmente nublado', 3: '☁️ nublado', 45: '🌫️ neblina', 48: '🌫️ neblina', 51: '🌦️ garoa fraca', 53: '🌦️ garoa', 55: '🌧️ garoa forte',
  61: '🌧️ chuva fraca', 63: '🌧️ chuva', 65: '🌧️ chuva forte', 71: '🌨️ neve fraca', 73: '🌨️ neve', 75: '❄️ neve forte', 80: '🌦️ pancadas de chuva', 81: '🌧️ pancadas fortes', 82: '⛈️ pancadas muito fortes', 95: '⛈️ trovoadas', 96: '⛈️ trovoadas com granizo', 99: '⛈️ trovoadas com granizo' };
async function escolher(m) {
  if (!m) return;
  est.sel = m;
  // gira o globo até a cidade ficar de frente
  est.rotY = -(m.userData.lon + 90) * Math.PI / 180; est.rotX = m.userData.lat * Math.PI / 180 * 0.9;
  const box = document.getElementById('glClima'); box.hidden = false;
  box.innerHTML = `<b></b><br><small>Buscando o clima…</small>`; box.querySelector('b').textContent = '📍 ' + m.userData.nome;
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${m.userData.lat.toFixed(2)}&longitude=${m.userData.lon.toFixed(2)}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day&timezone=auto`;
    const r = await fetch(u).then(x => x.json()), c = r.current;
    const hora = new Date().toLocaleTimeString('pt-BR', { timeZone: r.timezone, hour: '2-digit', minute: '2-digit' });
    box.innerHTML = `<b></b><b class="grande">${Math.round(c.temperature_2m)}°C</b>${TEMPO[c.weather_code] || '—'} · ${c.is_day ? 'dia' : 'noite'}<br>
      Sensação ${Math.round(c.apparent_temperature)}°C · umidade ${c.relative_humidity_2m}% · vento ${Math.round(c.wind_speed_10m)} km/h<br><small>Hora local: ${hora}</small>`;
    box.querySelector('b').textContent = '📍 ' + m.userData.nome;
  } catch { box.querySelector('small').textContent = 'Sem internet para buscar o clima.'; }
}
document.addEventListener('click', e => {
  if (e.target.id !== 'glEu') return;
  if (!navigator.geolocation) { M.setStatus('Este navegador não informa a localização'); return; }
  M.setStatus('Pedindo sua localização ao navegador…');
  navigator.geolocation.getCurrentPosition(p => {
    const lat = +p.coords.latitude.toFixed(2), lon = +p.coords.longitude.toFixed(2);   // aproximada (~1 km)
    marcadores.filter(m => m.userData.nome === 'Você').forEach(m => { terra.remove(m); marcadores.splice(marcadores.indexOf(m), 1); });
    escolher(adicionarMarcador('Você', lat, lon, 0x7dffa8));
  }, () => M.setStatus('Localização negada — escolha uma cidade da lista'), { timeout: 10000 });
});

// ---- gestos ----
function gesto(vis) {
  if (!terra) return;
  const pin = vis.filter(h => h.pinch && !h.consumed);
  if (pin.length >= 2) {
    const d = M.dist(pin[0].point, pin[1].point);
    if (est.dois) est.alvoZ = Math.min(8, Math.max(1.6, est.alvoZ * est.dois / d));
    est.dois = d;
  } else est.dois = null;
  for (const h of vis) {
    const u = est.ultimo[h.key];
    if (pin.length === 1 && h.pinch && !h.consumed && u?.pinch) {
      est.rotY += (h.point.x - u.x) * 0.006 * est.alvoZ / 3.4;
      est.rotX = Math.max(-1.3, Math.min(1.3, est.rotX + (h.point.y - u.y) * 0.006 * est.alvoZ / 3.4));
      est.parado = performance.now();
    }
    if (h.tap) escolher(marcadorEm(h.point));
    est.ultimo[h.key] = { x: h.point.x, y: h.point.y, pinch: h.pinch && !h.consumed };
  }
}
// mouse: arrastar gira, roda dá zoom, clique escolhe a cidade
let arrasto = null;
addEventListener('pointerdown', e => { if (M.mode === 'globo' && (e.target.id === 'overlay' || e.target === document.body || e.target.id === 'video')) arrasto = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; });
addEventListener('pointermove', e => {
  if (!arrasto) return;
  est.rotY += (e.clientX - arrasto.x) * 0.006; est.rotX = Math.max(-1.3, Math.min(1.3, est.rotX + (e.clientY - arrasto.y) * 0.006));
  arrasto.x = e.clientX; arrasto.y = e.clientY; est.parado = performance.now();
});
addEventListener('pointerup', e => { if (arrasto && Math.hypot(e.clientX - arrasto.x0, e.clientY - arrasto.y0) < 6) escolher(marcadorEm({ x: e.clientX, y: e.clientY })); arrasto = null; });
addEventListener('wheel', e => { if (M.mode === 'globo') est.alvoZ = Math.min(8, Math.max(1.6, est.alvoZ * (e.deltaY > 0 ? 1.08 : 0.93))); }, { passive: true });

// ---- por quadro: gira, atualiza o Sol, rótulos das cidades ----
function desenharRotulos(o) {
  if (!terra) return;
  const agora = performance.now();
  if (agora - est.parado > 4000) est.rotY += 0.0012;   // parado: gira devagar sozinho
  terra.rotation.y += (est.rotY - terra.rotation.y) * 0.15;
  terra.rotation.x += (est.rotX - terra.rotation.x) * 0.15;
  nuvens.rotation.y += 0.0004;
  cam.position.z += (est.alvoZ - cam.position.z) * 0.12;
  if (agora % 60000 < 20) mat.uniforms.sol.value = solAgora();
  terra.updateMatrixWorld();
  const camDir = cam.position.clone().normalize();
  const sob = M.hands.map(h => marcadorEm(h.point)).find(Boolean);
  o.save(); o.font = '600 12px Inter, sans-serif';
  for (const m of marcadores) {
    const w = m.getWorldPosition(new T.Vector3());
    if (w.clone().normalize().dot(camDir) < 0.15) continue;   // atrás do globo
    const p = w.project(cam), x = (p.x + 1) / 2 * M.W, y = (1 - p.y) / 2 * M.H;
    const destaque = m === sob || m === est.sel;
    o.fillStyle = destaque ? '#ffd166' : 'rgba(223,248,255,.75)';
    o.beginPath(); o.arc(x, y, destaque ? 6 : 3, 0, 7); o.fill();
    if (destaque || est.alvoZ < 2.6) o.fillText(m.userData.nome, x + 9, y + 4);
  }
  o.restore();
}
