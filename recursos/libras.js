// ============ Aba "Libras" (tecla L) — alfabeto manual ============
// Você ensina o app com a SUA mão (cerca de 2 s por letra) e depois ele reconhece as letras e vai
// escrevendo a palavra. Assim funciona com qualquer pessoa, mão e câmera.
// Letras com movimento (H, J, K, X, Y, Z, Ç): faça a forma final, parada.
const M = window.MNA;
const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÇ'.split('');
const COM_MOVIMENTO = new Set(['H', 'J', 'K', 'X', 'Y', 'Z', 'Ç']);
const CHAVE = 'maos-libras', SEGURAR = 650;
M.registrarIcone('libras', '<path d="M8 13V6a1.5 1.5 0 0 1 3 0v5M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11.5V7a1.5 1.5 0 0 1 3 0v7c0 4-2.7 7-6.5 7-2.4 0-4.1-1.2-5.4-3.1L3.5 14a1.5 1.5 0 0 1 2.5-1.6L8 15"/><path d="M19 3.5l1.5 1.5M21 7.5h-2" opacity=".8"/>');

M.registrarModo('libras', {
  nome: 'Libras', icone: 'libras', tecla: 'l', dica: 'Faça as letras do alfabeto manual · segure para escrever',
  ajuda: `<ul class="cmds"><li><span>🎓</span><div><b>Ensine primeiro</b>"Treinar letras": para cada letra, faça o sinal e segure parado ~2 s</div></li>
    <li><span>✋</span><div><b>Para escrever</b>faça a letra e segure ~0,7 s — ela entra na palavra (segure mais para repetir a mesma letra)</div></li>
    <li><span>↔️</span><div><b>Letras com movimento</b>H, J, K, X, Y, Z e Ç: faça a forma final, parada</div></li>
    <li><span>🔊</span><div><b>Falar</b>o app lê a palavra em voz alta · <b>📌 Virar nota</b> manda para um painel</div></li></ul>`,
  cartoes: [`<aside id="lbCard" class="ext-ui cartao-lado"><h3>🤟 Libras</h3>
    <div id="lbPalavra" aria-live="polite">—</div>
    <div class="lb-acoes"><button data-l="espaco">␣ Espaço</button><button data-l="apagar">⌫ Apagar</button><button data-l="limpar">🧹 Limpar</button>
      <button data-l="falar">🔊 Falar</button><button data-l="nota">📌 Virar nota</button></div>
    <div class="lb-treino"><button id="lbTreinar">🎓 Treinar letras</button><button id="lbParar" hidden>⏹ Parar treino</button><button id="lbPular" hidden>⏭ Pular letra</button></div>
    <small id="lbInfo"></small>
    <div id="lbGrade"></div>
    <small class="lb-dica">Toque numa letra para treinar só ela de novo. Quanto melhor o treino (boa luz, mão inteira na imagem), melhor o reconhecimento.</small></aside>`],
  gesto, desenhar, entrar: () => desenharGrade(), sair: () => pararTreino()
});

const est = { amostras: {}, palavra: '', fila: [], fase: null, t0: 0, coleta: [], cand: null, ultimaLetra: null, ultimaT: 0 };
try { est.amostras = JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch {}
const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(est.amostras)); } catch { M.setStatus('Sem espaço para guardar o treino'); } };

// ---- 14 números por pose: dedos (11, não mudam com a distância) + orientação da mão (3) ----
const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
function vetor(h) {
  const P = h.mundo || h.lm; if (!P) return null;
  const tam = d3(P[0], P[9]) || 1e-6;
  const v = [d3(P[4], P[17]) / (d3(P[3], P[17]) || 1e-6)];
  for (const [t, j] of [[8, 6], [12, 10], [16, 14], [20, 18]]) v.push(d3(P[t], P[0]) / (d3(P[j], P[0]) || 1e-6));
  for (const [a, b] of [[4, 8], [8, 12], [12, 16], [16, 20], [4, 20], [4, 12]]) v.push(d3(P[a], P[b]) / tam);
  // orientação: para onde apontam os dedos na tela e para que lado a palma está virada
  const ang = Math.atan2(h.pts[9].y - h.pts[0].y, h.pts[9].x - h.pts[0].x);
  v.push(Math.cos(ang) * 0.7, Math.sin(ang) * 0.7);
  if (h.mundo) {
    const a = h.mundo, ux = a[5].x - a[0].x, uy = a[5].y - a[0].y, uz = a[5].z - a[0].z, wx = a[17].x - a[0].x, wy = a[17].y - a[0].y, wz = a[17].z - a[0].z;
    const nz = ux * wy - uy * wx, n = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, nz) || 1;
    v.push(nz / n * 0.7);
  } else v.push(0);
  return v;
}
const distV = (a, b) => Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0));
function reconhecer(v) {
  const notas = [];
  for (const [l, lista] of Object.entries(est.amostras)) {
    const ds = lista.map(s => distV(v, s)).sort((a, b) => a - b);
    notas.push({ l, d: (ds[0] + (ds[1] ?? ds[0]) + (ds[2] ?? ds[0])) / 3 });   // média dos 3 vizinhos mais perto
  }
  notas.sort((a, b) => a.d - b.d);
  const [a, b] = notas;
  if (!a || a.d > 0.42) return null;                    // nada parecido com o treino
  if (b && b.d - a.d < 0.035) return null;              // duas letras empatadas: não chuta
  return a;
}

// ---- treino ----
function treinar(letras) {
  est.fila = [...letras]; proxima();
  document.getElementById('lbParar').hidden = document.getElementById('lbPular').hidden = false;
  document.getElementById('lbTreinar').hidden = true;
}
function proxima() {
  const l = est.fila.shift();
  if (!l) { pararTreino(); M.setStatus('Treino concluído! Agora faça as letras para escrever'); return; }
  est.fase = { l, etapa: 'prepara' }; est.t0 = performance.now(); est.coleta = [];
}
function pararTreino() {
  est.fase = null; est.fila = [];
  document.getElementById('lbParar').hidden = document.getElementById('lbPular').hidden = true;
  document.getElementById('lbTreinar').hidden = false;
  desenharGrade();
}
function quadroTreino(vis) {
  const f = est.fase, agora = performance.now(), h = vis.find(x => !x.virtual && !x.fantasma);
  if (f.etapa === 'prepara' && agora - est.t0 > 1800) { f.etapa = 'grava'; est.t0 = agora; }
  else if (f.etapa === 'grava') {
    if (h) { const v = vetor(h); if (v) est.coleta.push(v); }
    if (agora - est.t0 > 1600) {
      if (est.coleta.length >= 8) {
        const passo = Math.max(1, Math.floor(est.coleta.length / 20));
        est.amostras[f.l] = est.coleta.filter((_, i) => i % passo === 0).map(v => v.map(x => +x.toFixed(3)));
        salvar(); M.tocarSom?.('clique'); desenharGrade();
        proxima();
      } else { est.t0 = agora; f.etapa = 'prepara'; M.setStatus('Não vi a mão direito — repita a letra ' + f.l); }
    }
  }
}

// ---- escrever ----
function gesto(vis) {
  if (est.fase) { quadroTreino(vis); return; }
  const h = vis.find(x => !x.virtual && !x.fantasma);
  if (!h || !Object.keys(est.amostras).length) { est.cand = null; if (!h) est.ultimaLetra = null; return; }
  const v = vetor(h), r = v && reconhecer(v), agora = performance.now();
  if (!r) { est.cand = null; est.ultimaLetra = null; return; }
  if (!est.cand || est.cand.l !== r.l) { est.cand = { l: r.l, t0: agora, ponto: h.pts[9] }; return; }
  est.cand.ponto = h.pts[9];
  est.cand.prog = Math.min(1, (agora - est.cand.t0) / SEGURAR);
  // mesma letra de novo só segurando mais (ex.: "SS"); letra nova entra quando a barra enche
  const repetindo = est.ultimaLetra === r.l, espera = repetindo ? 1400 : 0;
  if (est.cand.prog >= 1 && agora - est.ultimaT > espera + SEGURAR) {
    est.palavra += r.l; est.ultimaLetra = r.l; est.ultimaT = agora; est.cand.t0 = agora;
    M.tocarSom?.('clique'); M.onda?.(est.cand.ponto.x, est.cand.ponto.y, '#7dffa8', 1.6);
    mostrarPalavra();
  }
}
function mostrarPalavra() { document.getElementById('lbPalavra').textContent = est.palavra || '—'; }
function desenhar(o) {
  const W = M.W, H = M.H;
  if (est.fase) {   // treino: letra enorme no meio
    const f = est.fase, agora = performance.now();
    o.save(); o.textAlign = 'center';
    o.fillStyle = 'rgba(5,10,18,.82)'; o.fillRect(W / 2 - 220, H * 0.18, 440, 230);
    o.fillStyle = f.etapa === 'grava' ? '#ff5c6c' : '#4fd1ff'; o.font = '800 120px Rajdhani, Inter, sans-serif';
    o.fillText(f.l, W / 2, H * 0.18 + 130);
    o.font = '600 18px Inter, sans-serif'; o.fillStyle = '#eef3ff';
    o.fillText(f.etapa === 'grava' ? 'Gravando… segure parado' : `Faça a letra ${f.l} em Libras${COM_MOVIMENTO.has(f.l) ? ' (forma final, parada)' : ''}`, W / 2, H * 0.18 + 175);
    const prog = Math.min(1, (agora - est.t0) / (f.etapa === 'grava' ? 1600 : 1800));
    o.fillStyle = f.etapa === 'grava' ? '#ff5c6c' : '#4fd1ff'; o.fillRect(W / 2 - 200, H * 0.18 + 200, 400 * prog, 6);
    o.font = '600 13px Inter, sans-serif'; o.fillStyle = '#9fb0cc';
    o.fillText(`faltam ${est.fila.length} letra(s)`, W / 2, H * 0.18 + 222);
    o.restore();
    return;
  }
  // palavra grande embaixo e a letra que está sendo reconhecida perto da mão
  o.save(); o.textAlign = 'center'; o.font = '800 46px Rajdhani, Inter, sans-serif';
  const txt = est.palavra || (Object.keys(est.amostras).length ? 'faça uma letra…' : 'toque em "Treinar letras" para começar');
  o.fillStyle = 'rgba(5,10,18,.8)'; const w = Math.min(W - 400, o.measureText(txt).width + 60); o.fillRect(W / 2 - w / 2, H - 120, w, 66);
  o.fillStyle = est.palavra ? '#eef8ff' : '#9fb0cc'; if (!est.palavra) o.font = '600 20px Inter, sans-serif';
  o.fillText(txt, W / 2, H - 72);
  const c = est.cand;
  if (c?.prog) {
    o.strokeStyle = '#7dffa8'; o.lineWidth = 5; o.beginPath(); o.arc(c.ponto.x, c.ponto.y - 90, 38, -Math.PI / 2, -Math.PI / 2 + c.prog * Math.PI * 2); o.stroke();
    o.fillStyle = '#7dffa8'; o.font = '800 44px Rajdhani, Inter, sans-serif'; o.fillText(c.l, c.ponto.x, c.ponto.y - 74);
  }
  o.restore();
}
function desenharGrade() {
  const g = document.getElementById('lbGrade'); g.innerHTML = '';
  for (const l of LETRAS) {
    const b = document.createElement('button');
    b.textContent = l; b.className = est.amostras[l] ? 'feita' : '';
    b.title = est.amostras[l] ? 'Treinada — toque para treinar de novo' : 'Ainda não treinada';
    b.onclick = () => treinar([l]);
    g.appendChild(b);
  }
  const n = Object.keys(est.amostras).length;
  document.getElementById('lbInfo').textContent = `${n} de ${LETRAS.length} letras treinadas`;
}
document.getElementById('lbTreinar').onclick = () => {
  const faltam = LETRAS.filter(l => !est.amostras[l]);
  treinar(faltam.length ? faltam : LETRAS);
};
document.getElementById('lbParar').onclick = pararTreino;
document.getElementById('lbPular').onclick = () => proxima();
document.querySelectorAll('#lbCard [data-l]').forEach(b => b.onclick = () => {
  const a = b.dataset.l;
  if (a === 'espaco') est.palavra += ' ';
  if (a === 'apagar') est.palavra = est.palavra.slice(0, -1);
  if (a === 'limpar') est.palavra = '';
  if (a === 'falar' && est.palavra.trim()) {
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(est.palavra.toLowerCase()); u.lang = 'pt-BR'; speechSynthesis.speak(u); } catch {}
  }
  if (a === 'nota' && est.palavra.trim()) { M.createPanel({ x: M.W / 2 - 170, y: 80, w: 340, h: 180, title: 'Libras', tipo: 'nota', text: est.palavra }); M.savePanels(); M.setStatus('Palavra mandada para um painel (aba Painéis)'); }
  est.ultimaLetra = null; mostrarPalavra();
});
desenharGrade();
window.MNA.libras = { treinar, get palavra() { return est.palavra; }, get treinando() { return est.fase?.l || null; } };
