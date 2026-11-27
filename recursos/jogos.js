// ============ Aba "Jogos" (tecla J) — minijogos de reflexo e coordenação, com ranking ============
// Bolhas: estoure com a ponta do dedo (evite as vermelhas). Caminho: leve o dedo pelo trilho sem sair.
// Cores: pegue as bolas com a pinça e solte no cesto da mesma cor. Ótimos para treinar a mão.
const M = window.MNA;
const CHAVE = 'maos-jogos';
M.registrarIcone('jogos', '<rect x="2.5" y="7" width="19" height="11" rx="5.5"/><path d="M7.5 10.5v4M5.5 12.5h4"/><circle cx="15.5" cy="11.2" r="1" fill="currentColor"/><circle cx="17.8" cy="13.6" r="1" fill="currentColor"/>');

const JOGOS = {
  bolhas: { nome: 'Bolhas', icone: '🫧', dica: 'Estoure as bolhas com a ponta do indicador. Douradas valem mais; vermelhas tiram pontos.', tempo: 45 },
  caminho: { nome: 'Caminho', icone: '〰️', dica: 'Encoste o dedo no círculo verde e siga o trilho até o fim sem sair dele.', tempo: 90 },
  cores: { nome: 'Cores', icone: '🎨', dica: 'Pegue cada bola com a pinça e solte no cesto da mesma cor.', tempo: 60 }
};
let ranking = {};
try { ranking = JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch {}

M.registrarModo('jogos', {
  nome: 'Jogos', icone: 'jogos', tecla: 'j', dica: 'Minijogos de reflexo e coordenação com a mão',
  ajuda: `<ul class="cmds"><li><span>🫧</span><div><b>Bolhas</b>toque nas bolhas com a ponta do indicador</div></li>
    <li><span>〰️</span><div><b>Caminho</b>siga o trilho com o dedo sem sair dele</div></li>
    <li><span>🎨</span><div><b>Cores</b>pinça para pegar a bola · solte no cesto da mesma cor</div></li></ul>`,
  cartoes: [`<aside id="jgCard" class="ext-ui cartao-lado"><h3>🎮 Jogos</h3><div id="jgLista"></div></aside>`],
  gesto, desenhar, entrar: () => { listar(); }, sair: () => parar(false)
});

// o placar não é "cartão da aba" (a troca de aba mostraria ele mesmo sem partida): aparece só jogando
const hud = document.createElement('div');
hud.id = 'jgHud'; hud.className = 'ext-ui cartao-topo'; hud.hidden = true;
hud.innerHTML = `<b id="jgNome"></b><span id="jgPontos">0</span><span id="jgTempo"></span><button id="jgParar">⏹ Parar</button>`;
document.body.appendChild(hud);
const card = document.getElementById('jgCard');
const jg = { jogo: null, pontos: 0, fim: 0, t0: 0, coisas: [], extra: {} };
const quem = () => M.pessoas?.atual?.nome || 'Você';
const area = () => { const r = document.getElementById('bar')?.getBoundingClientRect(); const x0 = r && r.right < M.W * 0.4 ? r.right + 30 : 40; return { x0, x1: M.W - 40, y0: 90, y1: M.H - 70 }; };
const sorte = (a, b) => a + Math.random() * (b - a);

function listar() {
  const el = document.getElementById('jgLista');
  el.innerHTML = Object.entries(JOGOS).map(([id, j]) => {
    const top = (ranking[id] || []).slice(0, 5);
    return `<div class="jg-jogo"><div class="jg-topo"><span class="jg-ic">${j.icone}</span><div><b>${j.nome}</b><small>${j.dica}</small></div></div>
      <button data-jogar="${id}" class="jg-jogar">▶ Jogar</button>
      ${top.length ? `<ol class="jg-rank">${top.map(r => `<li><span></span><b>${r.pontos}</b></li>`).join('')}</ol>` : '<small class="jg-vazio">Sem recordes ainda</small>'}</div>`;
  }).join('');
  for (const [id] of Object.entries(JOGOS)) el.querySelectorAll(`[data-jogar="${id}"] ~ .jg-rank li span`).forEach((s, i) => s.textContent = ranking[id][i].nome);
  el.querySelectorAll('[data-jogar]').forEach(b => b.onclick = () => comecar(b.dataset.jogar));
}

function comecar(id) {
  Object.assign(jg, { jogo: id, pontos: 0, t0: performance.now(), fim: performance.now() + JOGOS[id].tempo * 1000, coisas: [], extra: { proximo: 0, erros: 0 } });
  card.hidden = true; hud.hidden = false;
  document.getElementById('jgNome').textContent = JOGOS[id].icone + ' ' + JOGOS[id].nome;
  if (id === 'caminho') montarCaminho();
  if (id === 'cores') montarCestos();
  M.setStatus(JOGOS[id].dica);
}
function parar(guardar = true) {
  if (!jg.jogo) return;
  const id = jg.jogo, pontos = Math.round(jg.pontos);
  jg.jogo = null; hud.hidden = true; card.hidden = M.mode !== 'jogos';
  if (guardar) {
    const lista = (ranking[id] ||= []);
    lista.push({ nome: quem(), pontos, data: Date.now() });
    lista.sort((a, b) => b.pontos - a.pontos); ranking[id] = lista.slice(0, 10);
    try { localStorage.setItem(CHAVE, JSON.stringify(ranking)); } catch {}
    const pos = ranking[id].findIndex(r => r.pontos === pontos && r.nome === quem());
    M.setStatus(`🏁 ${JOGOS[id].nome}: ${pontos} pontos${pos === 0 ? ' — NOVO RECORDE! 🏆' : pos > 0 && pos < 5 ? ` — ${pos + 1}º lugar` : ''}`);
    M.onda(M.W / 2, M.H / 2, '#ffd166', 5);
  }
  listar();
}
document.getElementById('jgParar').onclick = () => parar(false);

// ---------- Bolhas ----------
function bolhas(vis, agora) {
  const a = area();
  if (agora > jg.extra.proximo) {   // aparecem cada vez mais rápido
    const prog = (agora - jg.t0) / (JOGOS.bolhas.tempo * 1000);
    jg.extra.proximo = agora + 900 - prog * 550;
    const tipo = Math.random() < 0.12 ? 'ouro' : Math.random() < 0.15 ? 'ruim' : 'normal';
    jg.coisas.push({ x: sorte(a.x0 + 40, a.x1 - 40), y: sorte(a.y0 + 40, a.y1 - 40), r: tipo === 'ouro' ? 30 : 42, nasce: agora, vida: 2400 - prog * 900, tipo });
  }
  for (const h of vis) {
    if (h.virtual) continue;
    const p = h.pts?.[8] || h.point;    // ponta do indicador
    for (const b of jg.coisas) {
      if (b.morta || Math.hypot(p.x - b.x, p.y - b.y) > b.r + 8) continue;
      b.morta = agora;
      const ganho = b.tipo === 'ouro' ? 30 : b.tipo === 'ruim' ? -15 : 10 + Math.round(10 * (1 - (agora - b.nasce) / b.vida));
      jg.pontos = Math.max(0, jg.pontos + ganho);
      M.onda(b.x, b.y, b.tipo === 'ruim' ? '#ff5c6c' : b.tipo === 'ouro' ? '#ffd166' : '#4fd1ff', 1.6);
      M.tocarSom(b.tipo === 'ruim' ? 'erro' : 'clique');
    }
  }
  jg.coisas = jg.coisas.filter(b => b.morta ? agora - b.morta < 200 : agora - b.nasce < b.vida);
}
function desenharBolhas(o, agora) {
  for (const b of jg.coisas) {
    const t = b.morta ? 1 + (agora - b.morta) / 200 : Math.min(1, (agora - b.nasce) / 180);
    const resto = b.morta ? 0 : 1 - (agora - b.nasce) / b.vida;
    const cor = b.tipo === 'ouro' ? '#ffd166' : b.tipo === 'ruim' ? '#ff5c6c' : '#4fd1ff';
    o.save(); o.globalAlpha = b.morta ? Math.max(0, 2 - t) : 0.9;
    o.strokeStyle = cor; o.lineWidth = 3; o.fillStyle = cor + '33';
    o.beginPath(); o.arc(b.x, b.y, b.r * t, 0, 7); o.fill(); o.stroke();
    if (!b.morta) { o.lineWidth = 4; o.beginPath(); o.arc(b.x, b.y, b.r + 7, -Math.PI / 2, -Math.PI / 2 + resto * Math.PI * 2); o.stroke(); }
    if (b.tipo === 'ruim') { o.fillStyle = cor; o.font = '700 22px Inter'; o.textAlign = 'center'; o.fillText('✕', b.x, b.y + 8); }
    o.restore();
  }
}

// ---------- Caminho ----------
function montarCaminho() {
  const a = area(), n = 6, pts = [];
  for (let i = 0; i < n; i++) pts.push({ x: a.x0 + 30 + (a.x1 - a.x0 - 60) * i / (n - 1), y: sorte(a.y0 + 60, a.y1 - 60) });
  // curva suave (Catmull-Rom) com muitos pontos
  const trilho = [];
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    for (let t = 0; t < 1; t += 0.02) {
      const t2 = t * t, t3 = t2 * t;
      trilho.push({ x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
                    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3) });
    }
  }
  trilho.push(pts[n - 1]);
  Object.assign(jg.extra, { trilho, larg: 34, ondeEsta: 0, andando: false, foraT: 0, inicioT: 0 });
}
function caminho(vis, agora) {
  const e = jg.extra, h = vis.find(x => !x.virtual); if (!h) return;
  const p = h.pts?.[8] || h.point;
  // ponto do trilho mais perto, procurando só um pouco à frente (não dá para "pular" o caminho)
  let melhor = e.ondeEsta, md = Infinity;
  for (let i = Math.max(0, e.ondeEsta - 5); i < Math.min(e.trilho.length, e.ondeEsta + 25); i++) {
    const d = Math.hypot(p.x - e.trilho[i].x, p.y - e.trilho[i].y); if (d < md) { md = d; melhor = i; }
  }
  if (!e.andando) {
    if (Math.hypot(p.x - e.trilho[0].x, p.y - e.trilho[0].y) < e.larg) { e.andando = true; e.inicioT = agora; e.ondeEsta = 0; M.tocarSom('pega'); }
    jg.pontos = 0; return;
  }
  if (md > e.larg) {   // saiu do trilho: volta um pedaço e perde tempo
    if (agora - e.foraT > 600) { e.erros++; e.foraT = agora; e.ondeEsta = Math.max(0, e.ondeEsta - 20); M.tocarSom('erro'); M.setStatus('Saiu do trilho! Volte para o ponto marcado'); }
    return;
  }
  e.ondeEsta = Math.max(e.ondeEsta, melhor);
  const prog = e.ondeEsta / (e.trilho.length - 1);
  const seg = (agora - e.inicioT) / 1000;
  jg.pontos = Math.max(0, Math.round(prog * 1000 - e.erros * 60 - seg * 5));
  if (prog >= 0.995) { jg.pontos += Math.max(0, 300 - Math.round(seg * 6)); parar(true); }
}
function desenharCaminho(o) {
  const e = jg.extra; if (!e.trilho) return;
  o.save(); o.lineCap = o.lineJoin = 'round';
  o.strokeStyle = 'rgba(79,209,255,.18)'; o.lineWidth = e.larg * 2;
  o.beginPath(); e.trilho.forEach((p, i) => i ? o.lineTo(p.x, p.y) : o.moveTo(p.x, p.y)); o.stroke();
  o.strokeStyle = 'rgba(79,209,255,.6)'; o.lineWidth = 2; o.setLineDash([8, 8]); o.stroke(); o.setLineDash([]);
  o.strokeStyle = '#7dffa8'; o.lineWidth = 6;   // parte já feita
  o.beginPath(); e.trilho.slice(0, e.ondeEsta + 1).forEach((p, i) => i ? o.lineTo(p.x, p.y) : o.moveTo(p.x, p.y)); o.stroke();
  const ini = e.trilho[0], fim = e.trilho[e.trilho.length - 1], aqui = e.trilho[e.ondeEsta];
  o.fillStyle = '#7dffa8'; o.beginPath(); o.arc(ini.x, ini.y, e.larg * 0.8, 0, 7); o.fill();
  o.fillStyle = '#ffd166'; o.beginPath(); o.arc(fim.x, fim.y, e.larg * 0.8, 0, 7); o.fill();
  o.font = '700 14px Inter'; o.textAlign = 'center'; o.fillStyle = '#02121a';
  o.fillText(e.andando ? '' : 'INÍCIO', ini.x, ini.y + 5); o.fillText('FIM', fim.x, fim.y + 5);
  if (e.andando) { o.strokeStyle = '#fff'; o.lineWidth = 3; o.beginPath(); o.arc(aqui.x, aqui.y, 12, 0, 7); o.stroke(); }
  o.restore();
}

// ---------- Cores ----------
const PALETA = [['#ff5c6c', 'vermelho'], ['#4fd1ff', 'azul'], ['#7dffa8', 'verde'], ['#ffd166', 'amarelo']];
function montarCestos() {
  const a = area(), n = PALETA.length, w = (a.x1 - a.x0) / n;
  jg.extra.cestos = PALETA.map(([cor, nome], i) => ({ cor, nome, x: a.x0 + w * i + 14, y: a.y1 - 110, w: w - 28, h: 100 }));
  jg.extra.segura = {};
}
function cores(vis, agora) {
  const e = jg.extra, a = area();
  if (jg.coisas.filter(b => !b.no).length < 3 && agora > e.proximo) {
    e.proximo = agora + 500;
    const [cor] = PALETA[Math.floor(Math.random() * PALETA.length)];
    jg.coisas.push({ x: sorte(a.x0 + 60, a.x1 - 60), y: sorte(a.y0 + 40, a.y1 - 220), r: 26, cor, nasce: agora });
  }
  const vistas = new Set();
  for (const h of vis) {
    if (h.virtual) continue;
    vistas.add(h.key);
    const b = e.segura[h.key];
    if (h.pinch && !b) {
      if (!h.justPressed) continue;
      const alvo = jg.coisas.filter(x => !x.no && !Object.values(e.segura).includes(x)).sort((p, q) => Math.hypot(h.point.x - p.x, h.point.y - p.y) - Math.hypot(h.point.x - q.x, h.point.y - q.y))[0];
      if (alvo && Math.hypot(h.point.x - alvo.x, h.point.y - alvo.y) < 60) { e.segura[h.key] = alvo; M.tocarSom('pega'); }
    } else if (h.pinch && b) { b.x += (h.point.x - b.x) * 0.6; b.y += (h.point.y - b.y) * 0.6; }
    else if (!h.pinch && b) soltar(h.key, b, agora);
  }
  for (const k of Object.keys(e.segura)) if (!vistas.has(k)) soltar(k, e.segura[k], agora);
  jg.coisas = jg.coisas.filter(b => !b.no || agora - b.no < 250);
}
function soltar(key, b, agora) {
  const e = jg.extra; delete e.segura[key];
  const cesto = e.cestos.find(c => b.x > c.x && b.x < c.x + c.w && b.y > c.y - 30 && b.y < c.y + c.h);
  if (!cesto) { M.tocarSom('solta'); return; }
  b.no = agora;
  const certo = cesto.cor === b.cor;
  jg.pontos = Math.max(0, jg.pontos + (certo ? 10 : -5));
  M.onda(b.x, b.y, certo ? '#7dffa8' : '#ff5c6c', 1.5); M.tocarSom(certo ? 'clique' : 'erro');
}
function desenharCores(o, agora) {
  const e = jg.extra; if (!e.cestos) return;
  o.save();
  for (const c of e.cestos) {
    o.fillStyle = c.cor + '22'; o.strokeStyle = c.cor; o.lineWidth = 3;
    o.beginPath(); o.roundRect(c.x, c.y, c.w, c.h, 16); o.fill(); o.stroke();
    o.fillStyle = c.cor; o.font = '700 15px Inter'; o.textAlign = 'center'; o.fillText(c.nome.toUpperCase(), c.x + c.w / 2, c.y + c.h / 2 + 5);
  }
  for (const b of jg.coisas) {
    const seg = Object.values(e.segura).includes(b);
    o.globalAlpha = b.no ? Math.max(0, 1 - (agora - b.no) / 250) : 1;
    o.fillStyle = b.cor; o.beginPath(); o.arc(b.x, b.y, b.r * (seg ? 1.15 : 1), 0, 7); o.fill();
    if (seg) { o.strokeStyle = '#fff'; o.lineWidth = 3; o.stroke(); }
  }
  o.restore();
}

// ---------- quadro a quadro ----------
function gesto(vis) {
  if (!jg.jogo) return;
  const agora = performance.now();
  if (agora >= jg.fim) return parar(true);
  ({ bolhas, caminho, cores })[jg.jogo](vis, agora);
}
function desenhar(o) {
  if (!jg.jogo) return;
  const agora = performance.now();
  ({ bolhas: desenharBolhas, caminho: desenharCaminho, cores: desenharCores })[jg.jogo](o, agora);
  document.getElementById('jgPontos').textContent = Math.round(jg.pontos) + ' pts';
  const resta = Math.max(0, Math.ceil((jg.fim - agora) / 1000));
  const t = document.getElementById('jgTempo'); t.textContent = `⏱ ${resta}s`; t.classList.toggle('pouco', resta <= 5);
}
window.MNA.jogos = { comecar, parar, get ranking() { return ranking; }, get estado() { return jg; } };
