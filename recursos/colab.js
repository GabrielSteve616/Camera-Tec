// ============ Modo colaborativo (rede local) ============
// Duas ou mais pessoas, cada uma no seu PC da mesma rede, mexendo no mesmo objeto 3D e no mesmo desenho.
// Cada PC usa a própria câmera; o servidor de quem cria a sala repassa os eventos (controle_pc/colab.py).
// Compartilha: giro/zoom/posição do objeto 3D, peças abertas, forma escolhida, traços do desenho e as mãos (cursores).
const M = window.MNA, T = M.THREE;
const KNOME = 'maos-colab-nome';
const est = { papel: null, seq: 0, nome: '', pessoas: [], puxando: false, ultimoEnvio3d: 0, local3dT: 0, remoto3d: null,
              maosRemotas: {}, ultimoMaos: 0, aplicando: false, ultimoEx: null, erros: 0 };
try { est.nome = localStorage.getItem(KNOME) || ''; } catch {}
if (!est.nome) est.nome = (M.pessoas?.atual?.nome || 'Pessoa') + ' ' + Math.floor(Math.random() * 90 + 10);

async function api(caminho, corpo) {
  try {
    const r = await fetch('/api/colab/' + caminho, corpo === undefined ? { cache: 'no-store' }
      : { method: 'POST', headers: { 'X-Maos-No-Ar': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
    if (!r.ok) throw new Error('servidor respondeu ' + r.status);
    return await r.json();
  } catch (e) { return { erro: e.message.includes('fetch') ? 'abra o app pelo "Abrir Maos no Ar.bat" para usar o modo colaborativo' : e.message }; }
}
const ID = Math.random().toString(36).slice(2, 6);
const eu = () => est.nome + '#' + ID;                    // nome + id: duas pessoas com o mesmo nome não se confundem
const semId = s => String(s).replace(/#\w+$/, '');
const enviar = (tipo, dados) => est.papel && api('enviar', { de: eu(), tipo, dados }).then(r => { if (r.erro) aviso(r.erro); });

// ---- botão + cartão ----
const botao = document.createElement('button');
botao.id = 'colabBotao'; botao.title = 'Mexer junto com outra pessoa (outro PC na mesma rede)';
botao.innerHTML = `<i>👥</i><span>Colaborar</span>`;
document.getElementById('bar').insertBefore(botao, document.getElementById('ajuda'));
const card = document.createElement('aside');
card.id = 'coCard'; card.className = 'ext-ui cartao-lado'; card.hidden = true;
document.body.appendChild(card);
let avisoTxt = '';
function aviso(t) { avisoTxt = t; const el = card.querySelector('#coAviso'); if (el) el.textContent = t; if (t) M.setStatus('👥 ' + t); }

function desenhar() {
  const campo = (id, rot, val, ph, extra = '') => `<label class="co-campo"><span>${rot}</span><span class="co-linha"><input id="${id}" value="${val}" placeholder="${ph}" ${extra}><button data-teclado="${id}" title="Escrever com a mão">⌨️</button></span></label>`;
  let corpo;
  if (est.papel === 'dono') {
    corpo = `<div class="co-sala"><small>Código da sala</small><b id="coCodigo">${est.codigo}</b>
        <small>No outro PC: aba 👥 Colaborar → Entrar, com o endereço:</small>
        <div class="co-end">${(est.enderecos || []).map(e => `<code>${e}</code>`).join('') || '<em>sem rede local encontrada</em>'}</div></div>
      <small class="co-nota">Na primeira vez o Windows pode perguntar se libera o "Python" na rede: marque <b>redes privadas</b>.</small>`;
  } else if (est.papel === 'convidado') {
    corpo = `<div class="co-sala"><small>Conectado na sala de</small><b>${est.endereco}</b></div>`;
  } else {
    corpo = `${campo('coNome', 'Seu nome', est.nome, 'Seu nome', 'maxlength="30"')}
      <button id="coCriar" class="co-grande">＋ Criar uma sala</button>
      <div class="secao">ou entrar na sala de outro PC</div>
      ${campo('coEnd', 'Endereço do outro PC', '', '192.168.0.12', 'inputmode="decimal"')}
      ${campo('coCod', 'Código da sala', '', '6 números', 'inputmode="numeric" maxlength="6"')}
      <button id="coEntrar" class="co-grande">Entrar</button>`;
  }
  card.innerHTML = `<h3>👥 Colaborar</h3>${corpo}
    ${est.papel ? `<div class="secao">Na sala (${est.pessoas.length})</div><div class="co-pessoas">${est.pessoas.map(p => `<span class="${p === eu() ? 'eu' : ''}"></span>`).join('')}</div>
      <small class="co-nota">Vale no <b>Objeto 3D</b> (girar, zoom, abrir peças, trocar de forma) e no <b>Desenho no ar</b>. As mãos das outras pessoas aparecem como cursores com o nome.</small>
      <button id="coSair" class="co-grande co-sair">${est.papel === 'dono' ? 'Fechar a sala' : 'Sair da sala'}</button>` : ''}
    <small id="coAviso" class="co-aviso"></small><button id="coFechar" class="co-fechar">Fechar</button>`;
  card.querySelectorAll('.co-pessoas span').forEach((s, i) => s.textContent = semId(est.pessoas[i]));
  card.querySelector('#coAviso').textContent = avisoTxt;
  card.querySelectorAll('[data-teclado]').forEach(b => b.onclick = () => { const i = card.querySelector('#' + b.dataset.teclado); i.focus(); i.select(); M.teclado?.abrir(true); });
  card.querySelector('#coFechar').onclick = () => abrir(false);
  card.querySelector('#coCriar')?.addEventListener('click', async () => {
    lerNome(); aviso('Abrindo a sala…');
    const r = await api('criar', {});
    if (r.erro) return aviso(r.erro);
    entrouNaSala(r); aviso('Sala aberta! Passe o código e o endereço para a outra pessoa');
  });
  card.querySelector('#coEntrar')?.addEventListener('click', async () => {
    lerNome(); aviso('Procurando a sala…');
    const r = await api('entrar', { endereco: card.querySelector('#coEnd').value, codigo: card.querySelector('#coCod').value });
    if (r.erro) return aviso(r.erro);
    entrouNaSala(r); aviso('Conectado! Agora vocês mexem juntos');
  });
  card.querySelector('#coSair')?.addEventListener('click', async () => { await api('sair', {}); saiu('Você saiu da sala'); });
}
function lerNome() {
  const v = card.querySelector('#coNome')?.value.trim();
  if (v) { est.nome = v.slice(0, 30); try { localStorage.setItem(KNOME, est.nome); } catch {} }
}
function abrir(on) { card.hidden = !on; botao.classList.toggle('on', on || !!est.papel); if (on) desenhar(); }
botao.onclick = () => abrir(card.hidden);
addEventListener('keydown', e => { if (e.key === 'Escape' && !card.hidden) abrir(false); });

function entrouNaSala(r) {
  Object.assign(est, { papel: r.papel, codigo: r.codigo, enderecos: r.enderecos, endereco: r.endereco, seq: r.papel === 'dono' ? 0 : (r.seq || 0), erros: 0 });
  botao.classList.add('on'); botao.querySelector('span').textContent = 'Na sala';
  desenhar(); puxar();
  enviar('oi', { modo: M.mode });   // quem criou a sala responde com o estado atual (o convidado não manda: senão os dois trocariam)
}
function saiu(msg) {
  Object.assign(est, { papel: null, pessoas: [], maosRemotas: {}, remoto3d: null });
  botao.classList.toggle('on', !card.hidden); botao.querySelector('span').textContent = 'Colaborar';
  aviso(msg); if (!card.hidden) desenhar();
}
// já estava numa sala (ex.: recarregou a página)?
api('estado').then(r => { if (r.papel) entrouNaSala(r); });

// ---- receber ----
async function puxar() {
  if (!est.papel || est.puxando) return;
  est.puxando = true;
  const r = await api(`eventos?desde=${est.seq}&quem=${encodeURIComponent(eu())}`);
  est.puxando = false;
  if (!est.papel) return;
  if (r.erro) {
    if (++est.erros > 25) { saiu('A conexão com a sala caiu: ' + r.erro); return; }
  } else {
    est.erros = 0;
    if (r.seq < est.seq) est.seq = 0;     // a sala foi recriada
    for (const e of r.eventos || []) { est.seq = Math.max(est.seq, e.seq); if (e.de !== eu()) receber({ ...e, de: semId(e.de) }); }
    est.seq = Math.max(est.seq, r.seq || 0);
    const antes = est.pessoas.join('|');
    est.pessoas = r.pessoas || [];
    if (antes !== est.pessoas.join('|') && !card.hidden) desenhar();
  }
  setTimeout(puxar, r.erro ? 600 : 90);
}
function receber(e) {
  const d = e.dados || {};
  if (e.tipo === 'oi') {
    M.setStatus(`👥 ${e.de} entrou na sala`);
    if (est.papel === 'dono') {
      const forma = document.querySelector('[data-shape].on')?.dataset.shape;
      if (forma) enviar('forma', { nome: forma });
      setTimeout(() => mandar3d(true), 300);
    }
  }
  else if (e.tipo === 'maos') est.maosRemotas[e.de] = { ...d, t: performance.now() };
  else if (e.tipo === '3d') est.remoto3d = { ...d, t: performance.now(), de: e.de };
  else if (e.tipo === 'forma') {
    const b = document.querySelector(`[data-shape="${CSS.escape(String(d.nome))}"]`);
    if (b) { est.aplicando = true; b.click(); est.aplicando = false; M.setStatus(`👥 ${e.de} trocou para: ${b.textContent.trim()}`); }
  } else if (e.tipo === 'traco') M.desenho?.adicionar(d);
}

// ---- mandar: mãos, objeto 3D, forma, traços ----
document.querySelectorAll('[data-shape]').forEach(b => b.addEventListener('click', () => { if (!est.aplicando) enviar('forma', { nome: b.dataset.shape }); }));
if (M.desenho) M.desenho.aoTraco = t => enviar('traco', { cor: t.cor, larg: t.larg, borracha: t.borracha, pts: t.pts.slice(0, 1500) });

function mandar3d(forcar) {
  const h = M.holder, agora = performance.now();
  if (!forcar && agora - est.ultimoEnvio3d < 80) return;
  est.ultimoEnvio3d = agora;
  const r = n => +n.toFixed(4);
  enviar('3d', { q: h.quaternion.toArray().map(r), s: r(h.scale.x), p: h.position.toArray().map(r), ex: r(M.explodeAlvo) });
}
M.aoQuadro((vis) => {
  if (!est.papel) return;
  const agora = performance.now();
  // minhas mãos (só a ponta/cursor) — 10 vezes por segundo
  if (agora - est.ultimoMaos > 100) {
    const minhas = vis.filter(h => !h.virtual && !h.fantasma).map(h => ({ x: +(h.point.x / M.W).toFixed(4), y: +(h.point.y / M.H).toFixed(4), pinca: !!h.pinch }));
    if (minhas.length || est.mandouMaos) { enviar('maos', { modo: M.mode, maos: minhas }); est.ultimoMaos = agora; est.mandouMaos = minhas.length > 0; }
  }
  if (M.mode !== '3d') return;
  // eu estou mexendo? (pinça no objeto ou as duas mãos abrindo as peças)
  const mexendo = vis.some(h => h.pinch && !h.consumed && !h.virtual) || vis.filter(h => h.open && !h.virtual).length >= 2 || est.ultimoEx !== M.explodeAlvo && !est.aplicandoEx;
  est.ultimoEx = M.explodeAlvo; est.aplicandoEx = false;
  if (mexendo) { est.local3dT = agora; mandar3d(); }
  else if (agora - est.local3dT < 400) mandar3d();     // termina de mandar o "embalo" depois de soltar
});
// aplica o que veio da outra pessoa (suave), se eu não estiver mexendo agora
const qAlvo = new T.Quaternion(), vAlvo = new T.Vector3();
M.aoDesenhar(o => {
  if (!est.papel) return;
  const agora = performance.now();
  const r = est.remoto3d;
  if (r && M.mode === '3d' && agora - est.local3dT > 500 && agora - r.t < 3000) {
    const h = M.holder;
    qAlvo.fromArray(r.q); h.quaternion.slerp(qAlvo, 0.35);
    h.scale.setScalar(h.scale.x + (r.s - h.scale.x) * 0.35);
    h.position.lerp(vAlvo.fromArray(r.p), 0.35);
    if (Math.abs(M.explodeAlvo - r.ex) > 0.01) { est.aplicandoEx = true; M.explodeAlvo = r.ex; est.ultimoEx = r.ex; }
  }
  // cursores das outras pessoas (só quem está na mesma aba)
  for (const [nome, m] of Object.entries(est.maosRemotas)) {
    if (agora - m.t > 1500) { delete est.maosRemotas[nome]; continue; }
    if (m.modo !== M.mode) continue;
    for (const p of m.maos || []) {
      const x = p.x * M.W, y = p.y * M.H;
      o.save();
      o.fillStyle = p.pinca ? '#ffd166' : 'rgba(255,209,102,.35)'; o.strokeStyle = '#ffd166'; o.lineWidth = 2;
      o.beginPath(); o.arc(x, y, p.pinca ? 11 : 15, 0, 7); o.fill(); o.stroke();
      o.font = '600 13px Inter, sans-serif'; o.fillStyle = '#ffd166'; o.fillText('👤 ' + nome, x + 18, y - 12);
      o.restore();
    }
  }
});

window.MNA.colab = { get estado() { return { papel: est.papel, pessoas: est.pessoas, nome: est.nome }; }, enviar };
