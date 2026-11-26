// ============ Gravar a tela do app e tirar foto ============
// Gravar: com o MOUSE, o navegador deixa gravar a aba inteira (painéis, botões, tudo). Com a mão (o navegador
// não deixa pedir isso sem um clique de verdade), grava a câmera + 3D + desenhos + mãos. Sai um vídeo .webm.
// Foto: salva um PNG com a câmera, o 3D, os desenhos e as mãos.
const M = window.MNA;
M.registrarIcone('gravar', '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4" fill="currentColor"/>');
M.registrarIcone('foto', '<path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h2.7L9 4.5h6L16.8 7h2.7A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="3.6"/>');

const bar = document.getElementById('bar'), ajuda = document.getElementById('ajuda');
const bGravar = document.createElement('button'); bGravar.id = 'gravarBotao'; bGravar.innerHTML = `<i>${M.icone('gravar')}</i><span>Gravar a tela</span>`;
const bFoto = document.createElement('button'); bFoto.id = 'fotoBotao'; bFoto.innerHTML = `<i>${M.icone('foto')}</i><span>Foto da tela</span>`;
bar.insertBefore(bGravar, ajuda); bar.insertBefore(bFoto, ajuda);
const selo = document.createElement('div'); selo.id = 'recSelo'; selo.hidden = true; document.body.appendChild(selo);

// junta as camadas visíveis do app numa imagem só
const comp = document.createElement('canvas'), cg = comp.getContext('2d');
const visivel = e => e && !e.hidden && e.offsetParent !== null && getComputedStyle(e).display !== 'none';
function compor() {
  const W = M.W, H = M.H;
  if (comp.width !== W || comp.height !== H) { comp.width = W; comp.height = H; }
  cg.globalAlpha = 1; cg.fillStyle = '#05070c'; cg.fillRect(0, 0, W, H);
  const v = M.video, op = +getComputedStyle(v).opacity;
  if (v.videoWidth && op > 0.01) {   // vídeo espelhado e "cortado" igual na tela (object-fit: cover)
    const s = Math.max(W / v.videoWidth, H / v.videoHeight), dw = v.videoWidth * s, dh = v.videoHeight * s;
    cg.save(); cg.globalAlpha = op; cg.translate(W, 0); cg.scale(-1, 1); cg.drawImage(v, (W - dw) / 2, (H - dh) / 2, dw, dh); cg.restore();
  }
  for (const id of ['holo', 'three', 'quadroAr', 'overlay']) { const c = document.getElementById(id); if (visivel(c) && c.width) cg.drawImage(c, 0, 0, W, H); }
  const slide = document.getElementById('apSlide');   // slide da apresentação
  if (M.mode === 'apres' && visivel(slide)) { const r = slide.getBoundingClientRect(); cg.drawImage(slide, r.left, r.top, r.width, r.height); }
  return comp;
}
const nomeArquivo = ext => `maos-no-ar-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.${ext}`;
function baixar(url, nome) { const a = document.createElement('a'); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); }

bFoto.onclick = () => {
  baixar(compor().toDataURL('image/png'), nomeArquivo('png'));
  M.onda(M.W / 2, M.H / 2, '#ffffff', 6); M.tocarSom('clique');
  M.setStatus('📷 Foto salva em Downloads');
};

const est = { rec: null, partes: [], tela: null, timer: null, t0: 0, desenho: null };
async function comecar(eventoReal) {
  let stream = null, modo = 'app';
  if (eventoReal && navigator.mediaDevices?.getDisplayMedia) {
    try {   // aba inteira (com painéis e botões); o navegador pergunta qual aba — escolha esta
      stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, displaySurface: 'browser' }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include' });
      modo = 'aba'; est.tela = stream;
      stream.getVideoTracks()[0].onended = () => parar();
    } catch { stream = null; }
  }
  if (!stream) {   // sem permissão de gravar a aba: grava as camadas do app
    stream = compor().captureStream(30);
    est.desenho = setInterval(compor, 33);
  }
  const tipo = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
  est.partes = [];
  est.rec = new MediaRecorder(stream, { mimeType: tipo, videoBitsPerSecond: 6_000_000 });
  est.rec.ondataavailable = e => { if (e.data.size) est.partes.push(e.data); };
  est.rec.onstop = () => {
    const url = URL.createObjectURL(new Blob(est.partes, { type: 'video/webm' }));
    baixar(url, nomeArquivo('webm')); setTimeout(() => URL.revokeObjectURL(url), 5000);
    M.setStatus('⏺ Gravação salva em Downloads (.webm — abre no navegador ou no VLC)');
  };
  est.rec.start(1000);
  est.t0 = Date.now();
  bGravar.classList.add('gravando'); bGravar.querySelector('span').textContent = 'Parar gravação';
  selo.hidden = false;
  est.timer = setInterval(() => { const s = Math.floor((Date.now() - est.t0) / 1000); selo.textContent = `● REC ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 250);
  M.setStatus(modo === 'aba' ? '⏺ Gravando a aba inteira' : '⏺ Gravando (câmera, 3D, desenhos e mãos — para gravar os painéis também, comece com o mouse)');
}
function parar() {
  if (!est.rec) return;
  if (est.rec.state !== 'inactive') est.rec.stop();
  est.tela?.getTracks().forEach(t => t.stop());
  clearInterval(est.desenho); clearInterval(est.timer);
  Object.assign(est, { rec: null, tela: null, desenho: null });
  bGravar.classList.remove('gravando'); bGravar.querySelector('span').textContent = 'Gravar a tela';
  selo.hidden = true;
}
bGravar.addEventListener('click', e => { if (est.rec) parar(); else comecar(e.isTrusted); });
window.MNA.gravar = { alternar: () => est.rec ? parar() : comecar(false), foto: () => bFoto.click() };
