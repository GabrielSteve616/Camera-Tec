// ============ Perfis de usuário + clique por permanência ============
// Cada pessoa tem o seu perfil: sensibilidade da pinça, clique por permanência, gestos gravados,
// calibração do olhar, visual, sons, recordes e progresso. Trocar de perfil guarda o atual e carrega o outro.
// Clique por permanência (acessibilidade): parar o dedo sobre um botão por um tempo = clicar, sem pinça.
const M = window.MNA;
const LISTA = 'maos-perfis', ATUAL = 'maos-perfil-atual', AJ = 'maos-pessoa';
// o que é "de cada pessoa" (o resto — painéis, modelos, desenhos, criações — é do computador e fica para todos)
const CHAVES_PESSOAIS = [AJ, 'maos-gestos', 'maos-calib-olhar', 'maos-visual', 'maos-sons', 'maos-testes', 'maos-testes-hist',
  'maos-cubo-recorde', 'maos-cubo-ranking', 'maos-libras', 'maos-tutorial-visto', 'maos-jogos', 'maos-pausas'];
const ler = (k, padrao) => { try { const v = localStorage.getItem(k); return v == null ? padrao : JSON.parse(v); } catch { return padrao; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

let perfis = ler(LISTA, null);
if (!Array.isArray(perfis) || !perfis.length) perfis = [{ id: 'p1', nome: 'Pessoa 1', cor: '#4fd1ff', dados: {} }];
let atual = ler(ATUAL, perfis[0].id);
if (!perfis.some(p => p.id === atual)) atual = perfis[0].id;
const CORES = ['#4fd1ff', '#ff8a4c', '#7dffa8', '#ffd166', '#ff5c8a', '#b18cff'];

// ajustes da pessoa
const aj = { pinca: 1, permanencia: false, tempo: 1.0, ...ler(AJ, {}) };
function aplicar() { M.sensibilidadePinca = aj.pinca; gravar(AJ, aj); }
aplicar();

function fotografar() {   // guarda as chaves pessoais no perfil atual
  const p = perfis.find(x => x.id === atual); if (!p) return;
  p.dados = {};
  for (const k of CHAVES_PESSOAIS) { try { const v = localStorage.getItem(k); if (v != null) p.dados[k] = v; } catch {} }
  gravar(LISTA, perfis);
}
function trocar(id) {
  if (id === atual) return;
  fotografar();
  const novo = perfis.find(x => x.id === id); if (!novo) return;
  try { for (const k of CHAVES_PESSOAIS) localStorage.removeItem(k); for (const [k, v] of Object.entries(novo.dados || {})) localStorage.setItem(k, v); } catch {}
  gravar(ATUAL, id);
  sessionStorage.setItem('maos-trocou-perfil', novo.nome);
  location.reload();   // cada recurso lê as suas preferências ao abrir: recarregar é o jeito seguro de trocar tudo de uma vez
}
addEventListener('pagehide', fotografar);
setInterval(fotografar, 30000);

// ---- botão na barra + cartão ----
const pessoa = () => perfis.find(x => x.id === atual);
const botao = document.createElement('button');
botao.id = 'pessoaBotao'; botao.title = 'Perfil (cada pessoa com seus ajustes)';
botao.innerHTML = `<i>👤</i><span></span>`;
document.getElementById('bar').insertBefore(botao, document.getElementById('ajuda'));
const card = document.createElement('aside');
card.id = 'peCard'; card.className = 'ext-ui cartao-lado'; card.hidden = true;
document.body.appendChild(card);
function marcarBotao() { botao.querySelector('span').textContent = pessoa().nome; botao.querySelector('i').style.color = pessoa().cor; }

function desenhar() {
  card.innerHTML = `<h3>👤 Quem está usando?</h3>
    <div class="pe-lista">${perfis.map(p => `<button data-id="${p.id}" class="${p.id === atual ? 'on' : ''}" style="--c:${p.cor}"><b>●</b> <span></span></button>`).join('')}
      ${perfis.length < 6 ? '<button id="peNovo">＋ Nova pessoa</button>' : ''}</div>
    <div class="secao">Ajustes de ${'<span id="peNome"></span>'}</div>
    <div class="pe-linha"><span>Sensibilidade da pinça</span><div class="seg pe-seg" id="pePinca">
      <button data-v="0.85">Firme</button><button data-v="1">Normal</button><button data-v="1.2">Fácil</button></div></div>
    <small class="pe-nota">"Fácil" clica com os dedos mais afastados (bom para mãos com pouca força ou tremor).</small>
    <div class="pe-linha"><span>Clique por permanência</span><button id="pePerm" class="pe-onoff"></button></div>
    <div class="pe-linha" id="peTempoLinha"><span>Tempo parado</span><div class="seg pe-seg" id="peTempo">
      <button data-v="0.7">0,7 s</button><button data-v="1">1 s</button><button data-v="1.5">1,5 s</button><button data-v="2">2 s</button></div></div>
    <small class="pe-nota">Pare o dedo em cima de um botão: o anel enche e ele clica sozinho — sem precisar fazer a pinça.</small>
    <div class="pe-linha pe-nome"><input id="peNomeInput" maxlength="24" aria-label="Nome do perfil"><button id="peTeclado" title="Escrever com a mão (teclado no ar)">⌨️</button><button id="peRenomear">Salvar nome</button></div>
    <div class="pe-botoes">${perfis.length > 1 ? '<button id="peApagar">🗑️ Apagar perfil</button>' : ''}<button id="peFechar">Fechar</button></div>`;
  card.querySelectorAll('.pe-lista [data-id]').forEach(b => { b.querySelector('span').textContent = perfis.find(p => p.id === b.dataset.id).nome; b.onclick = () => trocar(b.dataset.id); });
  card.querySelector('#peNome').textContent = pessoa().nome;
  const marcarSeg = (sel, v) => card.querySelectorAll(sel + ' [data-v]').forEach(b => b.classList.toggle('on', Math.abs(+b.dataset.v - v) < 0.01));
  marcarSeg('#pePinca', aj.pinca); marcarSeg('#peTempo', aj.tempo);
  card.querySelectorAll('#pePinca [data-v]').forEach(b => b.onclick = () => { aj.pinca = +b.dataset.v; aplicar(); marcarSeg('#pePinca', aj.pinca); });
  card.querySelectorAll('#peTempo [data-v]').forEach(b => b.onclick = () => { aj.tempo = +b.dataset.v; aplicar(); marcarSeg('#peTempo', aj.tempo); });
  const perm = card.querySelector('#pePerm');
  const marcarPerm = () => { perm.textContent = aj.permanencia ? 'Ligado' : 'Desligado'; perm.classList.toggle('on', aj.permanencia); card.querySelector('#peTempoLinha').style.opacity = aj.permanencia ? 1 : 0.45; };
  perm.onclick = () => { aj.permanencia = !aj.permanencia; aplicar(); marcarPerm(); M.setStatus(aj.permanencia ? 'Clique por permanência ligado: pare o dedo sobre um botão' : 'Clique por permanência desligado'); };
  marcarPerm();
  card.querySelector('#peNovo')?.addEventListener('click', () => {
    fotografar();
    const n = perfis.length + 1, id = 'p' + Date.now().toString(36);
    perfis.push({ id, nome: 'Pessoa ' + n, cor: CORES[(n - 1) % CORES.length], dados: {} });
    gravar(LISTA, perfis); trocar(id);
  });
  const campo = card.querySelector('#peNomeInput');
  campo.value = pessoa().nome;
  card.querySelector('#peTeclado').onclick = () => { campo.focus(); campo.select(); M.teclado?.abrir(true); };
  const salvarNome = () => {
    const nome = campo.value.trim().slice(0, 24);
    if (nome) { pessoa().nome = nome; gravar(LISTA, perfis); marcarBotao(); desenhar(); M.setStatus('Nome salvo: ' + nome); }
  };
  card.querySelector('#peRenomear').onclick = salvarNome;
  campo.onkeydown = e => { if (e.key === 'Enter') salvarNome(); };
  card.querySelector('#peApagar')?.addEventListener('click', e => {
    const b = e.currentTarget;
    if (!b.dataset.armado) { b.dataset.armado = 1; b.textContent = 'Toque de novo'; setTimeout(() => { delete b.dataset.armado; b.textContent = '🗑️ Apagar perfil'; }, 3000); return; }
    const sai = atual; perfis = perfis.filter(p => p.id !== sai); gravar(LISTA, perfis);
    atual = null; trocar(perfis[0].id);   // atual = null: não fotografa o perfil apagado por cima de outro
  });
  card.querySelector('#peFechar').onclick = () => abrir(false);
}
function abrir(on) { card.hidden = !on; botao.classList.toggle('on', on); if (on) desenhar(); }
botao.onclick = () => abrir(card.hidden);
addEventListener('keydown', e => { if (e.key === 'Escape' && !card.hidden) abrir(false); });
marcarBotao();
const trocou = sessionStorage.getItem('maos-trocou-perfil');
if (trocou) { sessionStorage.removeItem('maos-trocou-perfil'); setTimeout(() => M.setStatus(`👤 Olá, ${trocou}! Seus ajustes foram carregados`), 1500); }

// ---- clique por permanência ----
const perm = {};   // por mão: { alvo, desde, x, y, feito }
M.aoQuadro(vis => {
  if (!aj.permanencia) return;
  const agora = performance.now(), vistas = new Set();
  for (const h of vis) {
    if (h.fantasma) continue;
    vistas.add(h.key);
    const e = perm[h.key] ||= {};
    if (h.pinch) { e.alvo = null; continue; }   // pinça continua clicando normal
    const alvo = M.alvoUi(h.point);
    const mexeu = e.x != null && Math.hypot(h.point.x - e.x, h.point.y - e.y) > 28;
    if (alvo !== e.alvo || mexeu) { e.alvo = alvo; e.desde = agora; e.x = h.point.x; e.y = h.point.y; e.feito = false; e.prog = 0; continue; }
    if (!alvo || e.feito) { e.prog = 0; continue; }
    e.prog = Math.min(1, (agora - e.desde) / (aj.tempo * 1000));
    e.px = h.point.x; e.py = h.point.y;
    if (e.prog >= 1) {
      e.feito = true; e.prog = 0;    // só clica de novo depois de sair do botão (ou mexer a mão)
      if (alvo.id === 'openFile') document.getElementById('file').click(); else alvo.click();
      const r = alvo.getBoundingClientRect();
      M.onda(r.left + r.width / 2, r.top + r.height / 2, '#7dffa8', 1.4); M.tocarSom('clique');
    }
  }
  for (const k of Object.keys(perm)) if (!vistas.has(k)) delete perm[k];
});
M.aoDesenhar(o => {
  if (!aj.permanencia) return;
  for (const e of Object.values(perm)) {
    if (!e.prog || e.prog < 0.08) continue;
    o.save(); o.lineWidth = 4; o.strokeStyle = '#7dffa8'; o.lineCap = 'round';
    o.beginPath(); o.arc(e.px, e.py, 24, -Math.PI / 2, -Math.PI / 2 + e.prog * Math.PI * 2); o.stroke(); o.restore();
  }
});

window.MNA.pessoas = { get atual() { return { ...pessoa(), dados: undefined }; }, get ajustes() { return { ...aj }; }, trocar, lista: () => perfis.map(p => ({ id: p.id, nome: p.nome })) };
