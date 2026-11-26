// ============ Scanner 3D do rosto ============
// Junta ~2,5 s dos 478 pontos 3D do rosto (média = menos tremido), costura uma malha de triângulos
// e mostra como holograma na aba Objeto 3D (gira, dá zoom, exporta .obj). Nada sai do computador.
const M = window.MNA, T = M.THREE;
const QUADROS = 45;

const botao = document.createElement('button');
botao.id = 'scanRosto';
botao.innerHTML = `<i>${M.icone('rosto')}</i><span>Escanear rosto 3D</span>`;
document.getElementById('grosto').appendChild(botao);

const est = { ativo: false, amostras: [], t0: 0 };
M.precisaRosto(() => est.ativo);

function iniciar() {
  if (est.ativo) return;
  if (M.mode !== 'rosto') M.setMode('rosto');
  M.iniciarRosto();
  est.ativo = true; est.amostras = []; est.t0 = performance.now();
  M.setStatus('Escaneando: olhe reto para a câmera e fique parado…');
}
M.aoQuadro(() => {
  if (!est.ativo) return;
  const r = M.rosto;
  if (r?.lm3 && r.lm3.length >= 468) {
    const ult = est.amostras[est.amostras.length - 1];
    if (ult !== r.lm3) est.amostras.push(r.lm3);
  }
  if (est.amostras.length >= QUADROS) terminar();
  else if (performance.now() - est.t0 > 9000) { est.ativo = false; M.setStatus('Não consegui ver seu rosto direito — fique de frente, com luz no rosto, e tente de novo'); }
});
// laser varrendo o rosto enquanto escaneia
M.aoDesenhar(o => {
  if (!est.ativo || !M.rosto) return;
  const pts = M.rosto.pts;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  const prog = est.amostras.length / QUADROS, y = y0 + (y1 - y0) * ((performance.now() / 700) % 1);
  o.save();
  o.strokeStyle = 'rgba(79,209,255,.9)'; o.lineWidth = 2; o.shadowBlur = 0;
  o.strokeRect(x0 - 14, y0 - 14, x1 - x0 + 28, y1 - y0 + 28);
  const g = o.createLinearGradient(0, y - 40, 0, y + 2); g.addColorStop(0, 'rgba(79,209,255,0)'); g.addColorStop(1, 'rgba(79,209,255,.35)');
  o.fillStyle = g; o.fillRect(x0 - 14, y - 40, x1 - x0 + 28, 42);
  o.fillStyle = '#bfefff'; o.fillRect(x0 - 14, y, x1 - x0 + 28, 2);
  o.fillStyle = 'rgba(79,209,255,.8)';
  for (let i = 0; i < pts.length; i += 3) o.fillRect(pts[i].x - 1, pts[i].y - 1, 2, 2);
  o.font = '700 15px Rajdhani, Inter, sans-serif'; o.fillStyle = '#4fd1ff';
  o.fillText(`ESCANEANDO… ${Math.round(prog * 100)}%`, x0 - 14, y0 - 22);
  o.fillRect(x0 - 14, y1 + 20, (x1 - x0 + 28) * prog, 4);
  o.restore();
});

async function terminar() {
  est.ativo = false;
  M.setStatus('Montando o holograma do rosto…');
  try {
    const n = est.amostras[0].length, vw = M.video.videoWidth || 1280, vh = M.video.videoHeight || 720, asp = vw / vh;
    // média dos quadros (tira o tremido) e centraliza
    const P = Array.from({ length: n }, (_, i) => {
      const s = est.amostras.reduce((a, l) => ({ x: a.x + l[i].x, y: a.y + l[i].y, z: a.z + l[i].z }), { x: 0, y: 0, z: 0 });
      return { x: s.x / est.amostras.length * asp, y: s.y / est.amostras.length, z: s.z / est.amostras.length * asp };
    });
    const c = P.reduce((a, p) => ({ x: a.x + p.x / n, y: a.y + p.y / n, z: a.z + p.z / n }), { x: 0, y: 0, z: 0 });
    const largura = Math.max(...P.map(p => p.x)) - Math.min(...P.map(p => p.x));
    const k = 2 / largura;
    // espelhado como no espelho (igual à tela) e com y para cima
    const verts = P.map(p => [-(p.x - c.x) * k, -(p.y - c.y) * k, -(p.z - c.z) * k]);
    // triângulos: Delaunay nos pontos vistos de frente; tira triângulos compridos demais (buracos dos olhos/boca)
    const { default: Delaunator } = await import('https://cdn.jsdelivr.net/npm/delaunator@5.0.1/+esm');
    const d = Delaunator.from(verts, v => v[0], v => v[1]);
    const lados = [];
    const tri = [];
    const comp = (a, b) => Math.hypot(verts[a][0] - verts[b][0], verts[a][1] - verts[b][1]);
    for (let i = 0; i < d.triangles.length; i += 3) lados.push(Math.max(comp(d.triangles[i], d.triangles[i + 1]), comp(d.triangles[i + 1], d.triangles[i + 2]), comp(d.triangles[i + 2], d.triangles[i])));
    const mediana = [...lados].sort((a, b) => a - b)[Math.floor(lados.length / 2)];
    for (let i = 0, t = 0; i < d.triangles.length; i += 3, t++) if (lados[t] < mediana * 3.2) tri.push(d.triangles[i], d.triangles[i + 1], d.triangles[i + 2]);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(verts.flat(), 3));
    geo.setIndex(tri); geo.computeVertexNormals();
    const grupo = new T.Group(); grupo.name = 'Rosto escaneado';
    const pele = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0x7fe0ff, emissive: 0x0a3550, roughness: 0.35, metalness: 0.2, transparent: true, opacity: 0.85, side: T.DoubleSide }));
    pele.name = 'Malha do rosto';
    pele.userData.info = { funcao: `Rosto escaneado com ${n} pontos e ${tri.length / 3} triângulos.`, material: 'Holograma' };
    grupo.add(pele);
    const fio = new T.LineSegments(new T.WireframeGeometry(geo), new T.LineBasicMaterial({ color: 0xbff3ff, transparent: true, opacity: 0.35 }));
    fio.userData.enfeite = true; pele.add(fio);
    const pontos = new T.Points(geo, new T.PointsMaterial({ color: 0xffffff, size: 0.018 }));
    pele.add(pontos);
    M.carregarModelo(grupo, 'rosto-escaneado');
    M.setStatus(`Rosto escaneado: ${n} pontos, ${tri.length / 3} triângulos — gire com a pinça · "Exportar modelo (.obj)" salva o arquivo`);
  } catch (e) { M.setStatus('Não deu para montar o holograma: ' + e.message); }
}
botao.onclick = iniciar;
