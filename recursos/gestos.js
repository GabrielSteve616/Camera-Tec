// ============ Aba "Meus gestos" (tecla G) ============
// Você grava um gesto seu (🤘, 🤙, 👍, ✌…) e escolhe o que ele faz. Funciona em todas as abas.
// Como reconhece: cada pose vira 11 números que não mudam se a mão girar ou chegar perto/longe
// (quanto cada dedo está esticado + distâncias entre as pontas). Compara com as amostras gravadas.
const M = window.MNA;
const CHAVE = 'maos-gestos';
const SEGURAR_MS = 650, ESPERA_MS = 1500;

M.registrarModo('gestos', {
  nome: 'Meus gestos', icone: 'gestos', tecla: 'g', dica: 'Grave um gesto e escolha o que ele faz',
  grupo: `<div class="group"><div class="secao">Meus gestos</div>
    <button id="geGravar"><i>${M.icone('gestos')}</i><span>Gravar novo gesto</span></button>
    <button id="geAtivo" class="on"><i>${M.icone('alvo')}</i><span>Gestos ligados</span></button></div>`,
  ajuda: `<ul class="cmds"><li><span>⏺</span><div><b>Gravar novo gesto</b>conta 3 s, faça o gesto e segure parado por 2 s</div></li>
    <li><span>🎯</span><div><b>Escolha o que ele faz</b>trocar de aba, capturar, tocar/pausar música, print, abrir a calculadora…</div></li>
    <li><span>✋</span><div><b>Para usar</b>faça o gesto e segure ~0,7 s em qualquer aba — um anel enche e a ação acontece</div></li>
    <li><span>💡</span><div><b>Dica</b>use gestos diferentes da pinça, mão aberta, punho e apontar (esses já têm função)</div></li></ul>`,
  cartoes: [`<aside id="geCard" class="ext-ui cartao-lado"><h3>✋ Meus gestos</h3><div id="geEstado">Nenhum gesto gravado ainda.</div><div id="geLista"></div><div id="geAcoes" hidden></div></aside>`],
  gesto: () => {}, entrar: () => desenharLista()
});

const est = { gestos: [], ativo: true, fase: null, t0: 0, amostras: [], cand: {}, ultimo: {}, acoesPC: [] };
try { est.gestos = JSON.parse(localStorage.getItem(CHAVE)) || []; } catch {}
const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(est.gestos)); } catch {} };

// ---- os 11 números de uma pose ----
const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
function vetor(h) {
  const P = h.mundo || h.lm; if (!P) return null;
  const tam = d3(P[0], P[9]) || 1e-6;
  const v = [d3(P[4], P[17]) / (d3(P[3], P[17]) || 1e-6)];
  for (const [t, j] of [[8, 6], [12, 10], [16, 14], [20, 18]]) v.push(d3(P[t], P[0]) / (d3(P[j], P[0]) || 1e-6));
  for (const [a, b] of [[4, 8], [8, 12], [12, 16], [16, 20], [4, 20], [4, 12]]) v.push(d3(P[a], P[b]) / tam);
  return v;
}
const distV = (a, b) => Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0));

// ---- ações que um gesto pode fazer ----
const clicar = sel => document.querySelector(sel)?.click();
function acoesApp() {
  const abas = [...document.querySelectorAll('#bar [data-mode]')].map(b => ({ id: 'aba:' + b.dataset.mode, nome: '→ ' + b.querySelector('span').textContent, grupo: 'Abas' }));
  return abas.concat([
    { id: 'capturar', nome: '📸 Capturar a tela da câmera', grupo: 'No app' },
    { id: 'explodir', nome: '💥 Abrir / montar peças (3D)', grupo: 'No app' },
    { id: 'resetar', nome: '↺ Resetar o 3D', grupo: 'No app' },
    { id: 'holograma', nome: '🔷 Ligar/desligar holograma', grupo: 'No app' },
    { id: 'teclado', nome: '⌨️ Abrir o teclado no ar', grupo: 'No app' },
    { id: 'voz', nome: '🎤 Ligar/desligar comandos de voz', grupo: 'No app' },
    { id: 'cubo_embaralhar', nome: '🔀 Embaralhar o cubo', grupo: 'No app' },
    { id: 'cubo_desfazer', nome: '↶ Desfazer no cubo', grupo: 'No app' },
    { id: 'desenho_desfazer', nome: '↶ Desfazer desenho', grupo: 'No app' },
    { id: 'slide_prox', nome: '▶ Próxima página (apresentação)', grupo: 'No app' },
    { id: 'slide_ant', nome: '◀ Página anterior (apresentação)', grupo: 'No app' },
    { id: 'tela_cheia', nome: '⛶ Tela cheia', grupo: 'No app' },
    { id: 'hud', nome: '🎯 Varredura (visão de análise)', grupo: 'No app' },
    { id: 'raiox', nome: '☢ Raio-X no modelo 3D', grupo: 'No app' },
    { id: 'recolher', nome: '↺ Recolher peças jogadas', grupo: 'No app' },
    { id: 'olharpinca', nome: '👁️ Ligar/desligar olhar + pinça', grupo: 'No app' },
    { id: 'mouseolho', nome: '👁️ Ligar/desligar mouse com os olhos', grupo: 'No app' },
    { id: 'gravar', nome: '⏺ Gravar / parar gravação', grupo: 'No app' },
    { id: 'foto', nome: '📷 Foto da tela', grupo: 'No app' },
    { id: 'timer', nome: '⏱️ Novo timer', grupo: 'No app' },
    { id: 'tarefas', nome: '✅ Nova lista de tarefas', grupo: 'No app' }
  ], est.acoesPC.map(a => ({ id: 'pc:' + a.id, nome: '🖥️ ' + a.nome, grupo: 'No computador' })));
}
function executar(acao) {
  const [tipo, arg] = acao.split(':');
  if (tipo === 'aba') return M.setMode(arg);
  if (tipo === 'pc') return M.acaoPC(arg).then(r => { if (!r.ok) M.setStatus(r.erro); });
  const f = {
    capturar: () => { if (M.mode !== 'cap') { M.setMode('cap'); setTimeout(() => clicar('#capTela'), 400); } else clicar('#capTela'); },
    explodir: () => { if (M.mode !== '3d') M.setMode('3d'); clicar('#explode'); },
    resetar: () => clicar('#reset'), holograma: () => clicar('#toggleHolo'), tela_cheia: () => clicar('#telaCheia'),
    teclado: () => M.teclado?.abrir(true), voz: () => M.voz?.alternar(),
    cubo_embaralhar: () => clicar('#cuboEmbaralhar'), cubo_desfazer: () => clicar('#cuboDesfazer'),
    desenho_desfazer: () => M.desenho?.desfazer(), slide_prox: () => M.apresentacao?.proxima(), slide_ant: () => M.apresentacao?.anterior(),
    olharpinca: () => M.olhar?.pinca(), mouseolho: () => M.olhar?.mouse(),
    hud: () => M.hud?.varrer(), gravar: () => M.gravar?.alternar(), foto: () => M.gravar?.foto(),
    timer: () => M.novoPainel?.('timer', 'Timer'), tarefas: () => M.novoPainel?.('tarefas', 'Tarefas'), raiox: () => { if (M.mode !== '3d') M.setMode('3d'); clicar('#raioX'); }, recolher: () => clicar('#recolher')
  }[tipo];
  f?.();
}
const nomeAcao = id => acoesApp().find(a => a.id === id)?.nome || id.replace(/^pc:/, '🖥️ ');

// ---- gravar ----
function gravar() {
  if (est.fase) return;
  if (M.mode !== 'gestos') M.setMode('gestos');
  est.fase = 'contando'; est.t0 = performance.now(); est.amostras = [];
  document.getElementById('geAcoes').hidden = true;
}
function quadroGravacao(vis) {
  const agora = performance.now();
  const h = vis.find(x => !x.virtual && !x.fantasma);
  if (est.fase === 'contando' && agora - est.t0 > 3000) { est.fase = 'gravando'; est.t0 = agora; }
  else if (est.fase === 'gravando') {
    if (h) { const v = vetor(h); if (v) est.amostras.push(v); }
    if (agora - est.t0 > 2000) {
      if (est.amostras.length < 10) { est.fase = null; M.setStatus('Não vi sua mão direito — tente de novo, com a mão bem na frente da câmera'); return; }
      est.fase = 'escolher'; mostrarEscolha();
    }
  }
}
async function mostrarEscolha() {
  est.acoesPC = await M.listarAcoesPC();
  const box = document.getElementById('geAcoes');
  box.hidden = false;
  const grupos = {};
  for (const a of acoesApp()) (grupos[a.grupo] ||= []).push(a);
  box.innerHTML = `<h4>O que esse gesto faz?</h4>` + Object.entries(grupos).map(([g, l]) =>
    `<div class="ge-grupo"><small>${g}</small>${l.map(a => `<button data-acao="${a.id}"></button>`).join('')}</div>`).join('') +
    `<button id="geCancelar" class="ge-cancelar">Cancelar</button>`;
  box.querySelectorAll('[data-acao]').forEach(b => { b.textContent = nomeAcao(b.dataset.acao); b.onclick = () => salvarGesto(b.dataset.acao); });
  document.getElementById('geCancelar').onclick = () => { est.fase = null; box.hidden = true; };
  if (!est.acoesPC.length) box.insertAdjacentHTML('beforeend', '<small class="ge-nota">Ações do computador aparecem quando o app é aberto pelo "Abrir Maos no Ar.bat".</small>');
}
function salvarGesto(acao) {
  const a = est.amostras, c = a[0].map((_, i) => a.reduce((s, v) => s + v[i], 0) / a.length);
  const espalho = a.reduce((s, v) => s + distV(v, c), 0) / a.length;
  const passo = Math.max(1, Math.floor(a.length / 20));
  const g = { id: Date.now().toString(36), nome: 'Gesto ' + (est.gestos.length + 1), acao, amostras: a.filter((_, i) => i % passo === 0).map(v => v.map(x => +x.toFixed(3))),
              raio: +Math.max(0.22, espalho * 3).toFixed(3) };
  // avisa se ficou parecido demais com um gesto que já existe
  const parecido = est.gestos.find(o => o.amostras.some(s => distV(s, c) < Math.min(o.raio, g.raio)));
  est.gestos.push(g); salvar();
  est.fase = null; document.getElementById('geAcoes').hidden = true;
  desenharLista();
  M.setStatus(`Gesto salvo: ${nomeAcao(acao)}` + (parecido ? ` — atenção: parecido com "${parecido.nome}"` : ''));
}
function desenharLista() {
  const box = document.getElementById('geLista');
  document.getElementById('geEstado').textContent = est.gestos.length ? `${est.gestos.length} gesto(s) · ${est.ativo ? 'ligados' : 'desligados'}` : 'Nenhum gesto gravado ainda. Toque em "Gravar novo gesto".';
  box.innerHTML = '';
  for (const g of est.gestos) {
    const l = document.createElement('div'); l.className = 'ge-item';
    l.innerHTML = `<div><b></b><small></small></div><button title="Apagar">🗑️</button>`;
    l.querySelector('b').textContent = g.nome; l.querySelector('small').textContent = nomeAcao(g.acao);
    let armado = 0;
    l.querySelector('button').onclick = e => {
      if (Date.now() - armado > 3000) { armado = Date.now(); e.currentTarget.textContent = 'Apagar?'; return; }
      est.gestos = est.gestos.filter(x => x !== g); salvar(); desenharLista();
    };
    box.appendChild(l);
  }
}

// ---- reconhecer (em todas as abas) ----
M.aoQuadro(vis => {
  if (est.fase) { quadroGravacao(vis); return; }
  if (!est.ativo || !est.gestos.length || M.mode === 'pc') return;
  const agora = performance.now();
  const vistas = new Set();
  for (const h of vis) {
    if (h.virtual || h.fantasma) continue;
    vistas.add(h.key);
    let melhor = null;
    if (!h.pinch) {
      const v = vetor(h);
      if (v) for (const g of est.gestos) {
        const d = Math.min(...g.amostras.map(s => distV(v, s))) / g.raio;
        if (d < 1 && (!melhor || d < melhor.d)) melhor = { g, d };
      }
    }
    const c = est.cand[h.key];
    if (!melhor) { delete est.cand[h.key]; continue; }
    if (!c || c.g !== melhor.g) { est.cand[h.key] = { g: melhor.g, t0: agora, feito: false, ponto: h.point }; continue; }
    c.ponto = h.point;
    c.prog = Math.min(1, (agora - c.t0) / SEGURAR_MS);
    if (c.prog >= 1 && !c.feito && agora - (est.ultimo[c.g.id] || 0) > ESPERA_MS) {
      c.feito = true; est.ultimo[c.g.id] = agora;
      executar(c.g.acao);
      M.setStatus(`✋ ${c.g.nome}: ${nomeAcao(c.g.acao)}`);
    }
  }
  for (const k of Object.keys(est.cand)) if (!vistas.has(k)) delete est.cand[k];
});
M.aoDesenhar(o => {
  if (est.fase === 'contando' || est.fase === 'gravando') {
    const agora = performance.now();
    const txt = est.fase === 'contando' ? `Prepare o gesto… ${Math.ceil((3000 - (agora - est.t0)) / 1000)}` : `Gravando — segure parado (${est.amostras.length})`;
    o.save(); o.font = '700 34px Rajdhani, Inter, sans-serif'; o.textAlign = 'center';
    o.fillStyle = 'rgba(5,10,18,.75)'; o.fillRect(M.W / 2 - 260, 60, 520, 56);
    o.fillStyle = est.fase === 'gravando' ? '#ff5c6c' : '#4fd1ff'; o.fillText(txt, M.W / 2, 100);
    if (est.fase === 'gravando') { o.fillStyle = '#ff5c6c'; o.fillRect(M.W / 2 - 260, 112, 520 * Math.min(1, (agora - est.t0) / 2000), 4); }
    o.restore();
    return;
  }
  for (const c of Object.values(est.cand)) {
    if (!c.prog || c.feito) continue;
    const { x, y } = c.ponto;
    o.save(); o.strokeStyle = '#ffd166'; o.lineWidth = 4;
    o.beginPath(); o.arc(x, y, 34, -Math.PI / 2, -Math.PI / 2 + c.prog * Math.PI * 2); o.stroke();
    o.font = '600 13px Inter, sans-serif'; o.fillStyle = '#ffd166'; o.fillText(c.g.nome, x + 40, y - 20);
    o.restore();
  }
});

document.getElementById('geGravar').onclick = gravar;
document.getElementById('geAtivo').onclick = e => {
  est.ativo = !est.ativo; e.currentTarget.classList.toggle('on', est.ativo);
  e.currentTarget.querySelector('span').textContent = est.ativo ? 'Gestos ligados' : 'Gestos desligados';
  desenharLista();
};
M.listarAcoesPC().then(l => { est.acoesPC = l; desenharLista(); });
desenharLista();
