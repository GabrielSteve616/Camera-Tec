// ============ Assistente de postura e cansaço + mouse com a cabeça ============
// Postura: avisa se você está perto demais da tela, com a cabeça torta/baixa, piscando pouco,
// com sono, e lembra das pausas (regra 20-20-20). Funciona em todas as abas quando ligado.
// Mouse com a cabeça: o nariz move o cursor do app; piscar devagar = clique; abrir a boca = segurar/arrastar.
const M = window.MNA;
const grupo = document.getElementById('grosto');
for (const [id, ic, txt] of [['poLigar', 'postura', 'Assistente de postura'], ['cbLigar', 'cabecaMouse', 'Mouse com a cabeça']]) {
  const b = document.createElement('button'); b.id = id; b.innerHTML = `<i>${M.icone(ic)}</i><span>${txt}</span>`; grupo.appendChild(b);
}
const secao = document.createElement('section');
secao.id = 'poSecao';
secao.innerHTML = `<h4>🧘 Postura <b id="poNota">desligado</b></h4><div id="poItens"></div>`;
document.getElementById('rostoCard').appendChild(secao);
const aviso = document.createElement('div');
aviso.id = 'poAviso'; aviso.className = 'ext-ui'; aviso.hidden = true;
aviso.innerHTML = `<span id="poTexto"></span><button id="poOk">OK</button>`;
document.body.appendChild(aviso);

const MIN = 60000;
const REGRAS = {
  perto: { txt: '📏 Muito perto da tela — afaste-se um pouco (uns 50–70 cm)', seg: 5, espera: 3 * MIN },
  torta: { txt: '↔️ Cabeça inclinada para o lado — endireite o pescoço', seg: 8, espera: 3 * MIN },
  baixa: { txt: '🧍 Cabeça baixa — endireite as costas e levante o queixo', seg: 10, espera: 3 * MIN },
  piscar: { txt: '👁️ Você está piscando pouco — pisque devagar algumas vezes para descansar a vista', seg: 0, espera: 5 * MIN },
  sono: { txt: '😴 Olhos fechados há um tempo — está com sono? Que tal uma pausa?', seg: 2, espera: 1 * MIN },
  pausa: { txt: '⏰ 20 min de tela: olhe para algo bem longe (6 m) por 20 segundos', seg: 0, espera: 20 * MIN }
};
const po = { ligado: false, base: null, desde: {}, ultimo: {}, sessao: 0, ausente: 0, t: 0, estado: {} };
const cb = { ligado: false, centro: null, x: 0, y: 0, fechado: 0, clique: 0, segurando: false, ultimaFace: 0 };
M.precisaRosto(() => (po.ligado || cb.ligado) && M.mode !== 'pc');

function medidas(r) {
  const olhos = M.dist(r.pts[33], r.pts[263]) / M.W;
  const rolar = Math.atan2(r.pts[263].y - r.pts[33].y, r.pts[263].x - r.pts[33].x) * 180 / Math.PI;
  return { olhos, rolar: Math.abs(rolar) > 90 ? 180 - Math.abs(rolar) : Math.abs(rolar), incl: r.incl };
}
function bip() {
  try {
    const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain();
    o.frequency.value = 880; g.gain.setValueAtTime(0.0001, a.currentTime); g.gain.exponentialRampToValueAtTime(0.12, a.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.35); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.4);
    setTimeout(() => a.close(), 600);
  } catch {}
}
let avisoT = null;
function avisar(tipo) {
  const agora = Date.now();
  if (agora - (po.ultimo[tipo] || 0) < REGRAS[tipo].espera) return;
  po.ultimo[tipo] = agora;
  document.getElementById('poTexto').textContent = REGRAS[tipo].txt;
  aviso.hidden = false; bip();
  clearTimeout(avisoT); avisoT = setTimeout(() => aviso.hidden = true, 9000);
}
document.getElementById('poOk').onclick = () => { aviso.hidden = true; };

function postura() {
  const agora = Date.now(), r = M.rosto;
  if (agora - po.t < 500) return;     // 2x por segundo basta
  const dt = po.t ? agora - po.t : 0; po.t = agora;
  if (!r) {   // longe da tela: conta como pausa depois de 2 min
    po.ausente += dt; if (po.ausente > 2 * MIN) po.sessao = 0;
    for (const k in po.desde) po.desde[k] = 0;
    return;
  }
  po.ausente = 0; po.sessao += dt;
  const m = medidas(r);
  if (!po.base) { po.base = m; M.setStatus('Assistente de postura: posição atual guardada como a "boa"'); }
  const cond = {
    perto: m.olhos > po.base.olhos * 1.25,
    torta: m.rolar > 12,
    baixa: m.incl - po.base.incl > 0.07,
    sono: r.fechaA > 0.6 && r.fechaB > 0.6
  };
  for (const [k, ok] of Object.entries(cond)) {
    po.desde[k] = ok ? (po.desde[k] || agora) : 0;
    if (ok && agora - po.desde[k] > REGRAS[k].seg * 1000) avisar(k);
  }
  const porMin = M.ro.presenca > MIN ? M.ro.tempos.length : null;
  if (porMin != null && porMin < 8) avisar('piscar');
  if (po.sessao > 20 * MIN) { avisar('pausa'); po.sessao = 0; }
  po.estado = { m, cond, porMin };
  if (M.mode === 'rosto') mostrarEstado();
}
function mostrarEstado() {
  const { m, cond, porMin } = po.estado; if (!m) return;
  const itens = [
    ['Distância', cond.perto ? 'perto demais' : 'boa', !cond.perto],
    ['Pescoço', cond.torta ? `torto ${Math.round(m.rolar)}°` : 'reto', !cond.torta],
    ['Cabeça', cond.baixa ? 'baixa' : 'boa', !cond.baixa],
    ['Piscadas', porMin == null ? 'medindo…' : `${porMin}/min`, porMin == null || porMin >= 8],
    ['Tempo de tela', `${Math.floor(po.sessao / MIN)} min`, po.sessao < 20 * MIN]
  ];
  document.getElementById('poItens').innerHTML = itens.map(([k, v, ok]) => `<div><span>${k}</span><b class="${ok ? 'ok' : 'ruim'}">${v}</b></div>`).join('');
  const ruins = itens.filter(i => !i[2]).length;
  const n = document.getElementById('poNota'); n.textContent = ruins ? 'atenção' : 'boa'; n.className = ruins ? 'ruim' : 'ok';
}

// ---- mouse com a cabeça ----
M.maosVirtuais(() => {
  if (po.ligado) postura();
  if (!cb.ligado || M.mode === 'pc' || M.mode === 'amb') return null;
  const r = M.rosto, agora = performance.now();
  if (!r) return agora - cb.ultimaFace < 300 && cb.ultima ? [cb.ultima] : null;
  cb.ultimaFace = agora;
  const nariz = r.pts[1];
  if (!cb.centro) { cb.centro = { ...nariz }; cb.x = M.W / 2; cb.y = M.H / 2; }
  const alvoX = M.W / 2 + (nariz.x - cb.centro.x) * 4.2, alvoY = M.H / 2 + (nariz.y - cb.centro.y) * 5.2;
  const k = Math.hypot(alvoX - cb.x, alvoY - cb.y) > 40 ? 0.45 : 0.18;   // longe: vai rápido · perto: firme
  cb.x += (Math.max(0, Math.min(M.W, alvoX)) - cb.x) * k;
  cb.y += (Math.max(0, Math.min(M.H, alvoY)) - cb.y) * k;
  // piscar devagar (0,25–1 s com os dois olhos) = clique · boca aberta = segurar
  const fechado = r.fechaA > 0.55 && r.fechaB > 0.55;
  let progresso = 0;
  if (fechado) { cb.fechado ||= agora; progresso = Math.min(1, (agora - cb.fechado) / 250); }
  else { if (cb.fechado && agora - cb.fechado > 250 && agora - cb.fechado < 1000) cb.clique = 3; cb.fechado = 0; }
  const boca = (r.bs.jawOpen || 0) > 0.45;
  const pinch = boca || cb.clique > 0;
  if (cb.clique > 0) cb.clique--;
  // enquanto pisca, o cursor fica parado (piscar mexe um pouco a cabeça)
  const ponto = cb.travado && fechado ? cb.travado : { x: cb.x, y: cb.y };
  cb.travado = fechado ? (cb.travado || ponto) : null;
  cb.ultima = M.maoVirtual('Cabeça', ponto, { pinch, progresso: fechado ? progresso : 0, rotulo: boca ? 'segurando' : 'cabeça', cor: '#ffd166' });
  return [cb.ultima];
});

document.getElementById('poLigar').onclick = e => {
  po.ligado = !po.ligado; e.currentTarget.classList.toggle('on', po.ligado);
  if (po.ligado) { M.iniciarRosto(); po.base = null; po.sessao = 0; M.setStatus('Assistente de postura ligado — fique na sua posição boa por 1 segundo'); }
  document.getElementById('poNota').textContent = po.ligado ? 'medindo…' : 'desligado';
  if (!po.ligado) document.getElementById('poItens').innerHTML = '';
};
document.getElementById('cbLigar').onclick = e => {
  cb.ligado = !cb.ligado; e.currentTarget.classList.toggle('on', cb.ligado);
  cb.centro = null;
  if (cb.ligado) { M.iniciarRosto(); M.setStatus('Mouse com a cabeça: olhe reto para a tela. Pisque devagar = clique · abra a boca = segurar'); }
};
window.MNA.postura = { recentrar: () => { cb.centro = null; po.base = null; } };
