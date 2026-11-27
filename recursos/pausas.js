// ============ Pausas ativas e ergonomia ============
// Conta o tempo de uso e, no intervalo escolhido, chama uma pausa curta com alongamento guiado — a câmera confere
// cada exercício (abrir/fechar as mãos, tocar cada dedo no polegar...). Guarda o resumo do dia.
// Completa o "Assistente de postura" (aba Rosto), que cuida da distância, pescoço e piscadas.
const M = window.MNA;
const CHAVE = 'maos-pausas', MIN = 60000;
const hoje = () => new Date().toISOString().slice(0, 10);
let cfg = { ligado: false, intervalo: 45, dia: hoje(), usoMin: 0, pausas: 0, adiadas: 0 };
try { cfg = { ...cfg, ...JSON.parse(localStorage.getItem(CHAVE)) }; } catch {}
if (cfg.dia !== hoje()) Object.assign(cfg, { dia: hoje(), usoMin: 0, pausas: 0, adiadas: 0 });
const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(cfg)); } catch {} };

const EXERCICIOS = [
  { id: 'abrefecha', icone: '✊✋', titulo: 'Abra e feche as mãos', texto: 'Feche bem e abra bem, 10 vezes (uma ou as duas mãos).', meta: 10 },
  { id: 'dedos', icone: '👌', titulo: 'Polegar em cada dedo', texto: 'Encoste o polegar na ponta do indicador, médio, anelar e mínimo — e volte. 2 vezes.', meta: 8 },
  { id: 'abertas', icone: '🙌', titulo: 'Estique os dedos', texto: 'Mostre as duas mãos bem abertas, dedos afastados, por 5 segundos.', meta: 5 },
  { id: 'longe', icone: '🔭', titulo: 'Olhe para longe', texto: 'Olhe para algo a uns 6 metros (janela, fundo da sala) por 20 segundos. Pisque devagar.', meta: 20, tempo: true },
  { id: 'costas', icone: '🧘', titulo: 'Costas e ombros', texto: 'Levante, alongue os braços para cima e gire os ombros para trás. Respire fundo 3 vezes.', meta: 20, tempo: true }
];

// ---- botão (aba Rosto) e cartões ----
const grupo = document.getElementById('grosto');
const botao = document.createElement('button');
botao.id = 'paLigar'; botao.innerHTML = `<i>⏱️</i><span>Pausas ativas</span>`;
grupo.appendChild(botao);
const card = document.createElement('aside');
card.id = 'paCard'; card.className = 'ext-ui'; card.hidden = true;
document.body.appendChild(card);
const chamada = document.createElement('div');
chamada.id = 'paChamada'; chamada.className = 'ext-ui'; chamada.hidden = true;
document.body.appendChild(chamada);

function resumo() {
  return `<div class="pa-resumo"><div><b>${Math.floor(cfg.usoMin / 60)}h${String(Math.round(cfg.usoMin % 60)).padStart(2, '0')}</b><small>de uso hoje</small></div>
    <div><b>${cfg.pausas}</b><small>pausas feitas</small></div><div><b>${Math.max(0, Math.round(cfg.intervalo - uso.desdePausa / MIN))} min</b><small>até a próxima</small></div></div>`;
}
function desenharCard() {
  card.innerHTML = `<header><b>⏱️ Pausas ativas</b><button id="paFechar" title="Fechar">×</button></header>
    ${resumo()}
    <div class="pe-linha"><span>Lembrar</span><button id="paOnOff" class="pe-onoff ${cfg.ligado ? 'on' : ''}">${cfg.ligado ? 'Ligado' : 'Desligado'}</button></div>
    <div class="pe-linha"><span>A cada</span><div class="seg pe-seg">${[30, 45, 60, 90].map(m => `<button data-min="${m}" class="${cfg.intervalo === m ? 'on' : ''}">${m} min</button>`).join('')}</div></div>
    <button id="paAgora" class="co-grande">🧘 Fazer uma pausa agora (2 min)</button>
    <small class="pe-nota">Pausas curtas a cada 30–60 min diminuem a dor nas mãos, punhos, costas e o cansaço da vista. Ligue também o <b>Assistente de postura</b>.</small>`;
  card.querySelector('#paFechar').onclick = () => abrirCard(false);
  card.querySelector('#paOnOff').onclick = () => { cfg.ligado = !cfg.ligado; salvar(); desenharCard(); M.setStatus(cfg.ligado ? `⏱️ Vou lembrar de uma pausa a cada ${cfg.intervalo} min` : 'Lembretes de pausa desligados'); };
  card.querySelectorAll('[data-min]').forEach(b => b.onclick = () => { cfg.intervalo = +b.dataset.min; salvar(); desenharCard(); });
  card.querySelector('#paAgora').onclick = () => { abrirCard(false); comecarPausa(); };
}
function abrirCard(on) { card.hidden = !on; botao.classList.toggle('on', on || cfg.ligado); if (on) desenharCard(); }
botao.onclick = () => abrirCard(card.hidden);
botao.classList.toggle('on', cfg.ligado);

// ---- contar o uso (página visível e alguém por perto: mão, rosto, mouse ou teclado nos últimos 2 min) ----
const uso = { desdePausa: 0, ultimaAtividade: performance.now(), t: performance.now(), avisou: false };
for (const ev of ['pointermove', 'keydown']) addEventListener(ev, () => { uso.ultimaAtividade = performance.now(); }, { passive: true });
M.aoQuadro(vis => { if (vis.some(h => !h.virtual)) uso.ultimaAtividade = performance.now(); });
setInterval(() => {
  const agora = performance.now(), dt = agora - uso.t; uso.t = agora;
  if (cfg.dia !== hoje()) Object.assign(cfg, { dia: hoje(), usoMin: 0, pausas: 0, adiadas: 0 });
  const presente = document.visibilityState === 'visible' && (agora - uso.ultimaAtividade < 2 * MIN || M.rosto);
  if (!presente) { if (agora - uso.ultimaAtividade > 5 * MIN) uso.desdePausa = 0; return; }   // saiu 5 min = já foi uma pausa
  uso.desdePausa += dt; cfg.usoMin += dt / MIN; salvar();
  if (cfg.ligado && !rotina.ativa && chamada.hidden && uso.desdePausa > cfg.intervalo * MIN) chamar();
  if (!card.hidden) card.querySelector('.pa-resumo').outerHTML = resumo();
}, 5000);

function chamar() {
  chamada.innerHTML = `<b>🧘 Hora de uma pausa ativa</b><small>${Math.round(uso.desdePausa / MIN)} min seguidos. São só 2 minutos — a câmera te guia.</small>
    <div><button id="paSim" class="co-grande">Começar</button><button id="paDepois">Daqui a 10 min</button></div>`;
  chamada.hidden = false; M.tocarSom('clique');
  chamada.querySelector('#paSim').onclick = () => { chamada.hidden = true; comecarPausa(); };
  chamada.querySelector('#paDepois').onclick = () => { chamada.hidden = true; cfg.adiadas++; salvar(); uso.desdePausa = (cfg.intervalo - 10) * MIN; };
}

// ---- rotina guiada ----
const rotina = { ativa: false, i: 0, conta: 0, t0: 0, estado: {}, ultimoT: 0 };
const painel = document.createElement('div');
painel.id = 'paRotina'; painel.className = 'ext-ui'; painel.hidden = true;
document.body.appendChild(painel);
function comecarPausa() {
  Object.assign(rotina, { ativa: true, i: 0 }); iniciarExercicio();
  painel.hidden = false; M.bloquearGestos(true);
}
function iniciarExercicio() {
  const ex = EXERCICIOS[rotina.i];
  Object.assign(rotina, { conta: 0, t0: performance.now(), estado: {}, ultimoT: performance.now() });
  painel.innerHTML = `<div class="pa-passo">Exercício ${rotina.i + 1} de ${EXERCICIOS.length}</div>
    <div class="pa-corpo"><span class="pa-ic">${ex.icone}</span><div><b>${ex.titulo}</b><small>${ex.texto}</small></div></div>
    <div class="pa-barra"><i></i></div><div class="pa-conta"></div>
    <div class="pa-botoes"><button id="paPular">Pular ⏭</button><button id="paParar">Encerrar</button></div>`;
  painel.querySelector('#paPular').onclick = proximo;
  painel.querySelector('#paParar').onclick = () => terminar(false);
  atualizarPainel();
}
function atualizarPainel() {
  const ex = EXERCICIOS[rotina.i]; if (!ex) return;
  const v = Math.min(ex.meta, rotina.conta);
  painel.querySelector('.pa-barra i').style.width = (v / ex.meta * 100) + '%';
  painel.querySelector('.pa-conta').textContent = ex.tempo ? `${Math.ceil(ex.meta - v)} s` : `${Math.floor(v)} / ${ex.meta}`;
}
function proximo() {
  M.onda(M.W / 2, M.H / 2, '#7dffa8', 3); M.tocarSom('clique');
  if (++rotina.i >= EXERCICIOS.length) return terminar(true);
  iniciarExercicio();
}
function terminar(completa) {
  rotina.ativa = false; painel.hidden = true; M.bloquearGestos(false);
  if (completa) { cfg.pausas++; uso.desdePausa = 0; salvar(); M.setStatus('✅ Pausa feita! Bom trabalho — próxima em ' + cfg.intervalo + ' min'); }
  else uso.desdePausa = Math.max(0, uso.desdePausa - 10 * MIN);
}
const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
M.aoQuadro(vis => {
  if (!rotina.ativa) return;
  const ex = EXERCICIOS[rotina.i], agora = performance.now(), dt = (agora - rotina.ultimoT) / 1000; rotina.ultimoT = agora;
  const maos = vis.filter(h => !h.virtual && !h.fantasma), e = rotina.estado;
  if (ex.tempo) rotina.conta += dt;
  else if (ex.id === 'abrefecha') {
    for (const h of maos) {   // conta cada "fechou → abriu"
      const s = e[h.key] ||= { fechou: false };
      if (h.fist) s.fechou = true;
      else if (h.open && s.fechou) { s.fechou = false; rotina.conta++; M.tocarSom('pega'); }
    }
  } else if (ex.id === 'dedos') {
    const h = maos[0];
    if (h?.pts) {
      const tam = D(h.pts[0], h.pts[9]) || 1, ordem = [8, 12, 16, 20, 16, 12, 8, 12];   // ida e volta
      const alvo = ordem[rotina.conta % ordem.length];
      e.alvo = { x: h.pts[alvo].x, y: h.pts[alvo].y };
      if (D(h.pts[4], h.pts[alvo]) / tam < 0.32) { if (!e.tocou) { e.tocou = true; rotina.conta++; M.tocarSom('pega'); } }
      else if (D(h.pts[4], h.pts[alvo]) / tam > 0.5) e.tocou = false;
    }
  } else if (ex.id === 'abertas') {
    if (maos.filter(h => h.open).length >= 2) rotina.conta += dt;
  }
  atualizarPainel();
  if (rotina.conta >= ex.meta) proximo();
});
M.aoDesenhar(o => {   // no exercício dos dedos, mostra em qual ponta encostar
  if (!rotina.ativa || EXERCICIOS[rotina.i]?.id !== 'dedos' || !rotina.estado.alvo) return;
  const { x, y } = rotina.estado.alvo;
  o.save(); o.strokeStyle = '#ffd166'; o.lineWidth = 3; o.beginPath(); o.arc(x, y, 16 + Math.sin(performance.now() / 150) * 3, 0, 7); o.stroke(); o.restore();
});
window.MNA.pausas = { comecar: comecarPausa, get resumo() { return { ...cfg, minutosSemPausa: Math.round(uso.desdePausa / MIN) }; } };
