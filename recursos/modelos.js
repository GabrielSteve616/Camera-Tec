// ============ Objeto 3D: exportar STL/GLB + "Meus modelos" (últimos arquivos abertos) + glTF com vários arquivos ============
import { exportar, miniatura } from './util3d.js';
const M = window.MNA, T = M.THREE;
const EXT_MODELO = /\.(glb|gltf|obj|stl)$/i;
const MAX_MODELOS = 12, MAX_BYTES = 60 * 1024 * 1024;

// ---- botões no grupo do Objeto 3D ----
const bObj = document.getElementById('exportarObj');
bObj.querySelector('span').textContent = 'Exportar .obj';
const novo = (id, ic, txt, titulo) => { const b = document.createElement('button'); b.id = id; b.title = titulo; b.innerHTML = `<i>${ic}</i><span>${txt}</span>`; return b; };
const bStl = novo('exportarStl', '🖨️', 'Exportar p/ impressora 3D (.stl)', 'Arquivo STL em milímetros, apoiado na mesa — pronto para o fatiador (Cura, PrusaSlicer...)');
const bGlb = novo('exportarGlb', '⤓', 'Exportar .glb (com cores)', 'glTF binário: guarda cores, texturas e nomes das peças');
const bLista = novo('meusModelos', '🗂️', 'Meus modelos', 'Os últimos modelos que você abriu');
bObj.after(bStl, bGlb);
document.getElementById('openFile').after(bLista);

function modeloAtual() {
  const pivot = M.modelo3d; if (!pivot) return null;
  const c = pivot.children[0]?.clone(true); if (!c) return null;
  c.traverse(o => { if (o.isMesh && o.userData.base) o.position.copy(o.userData.base); });   // peças no lugar (mesmo se abertas)
  return c;
}
async function exportarAtual(formato) {
  const obj = modeloAtual(); if (!obj) return M.setStatus('Abra um modelo primeiro');
  try { M.setStatus(await exportar(obj, nomeAtual || 'modelo', formato)); }
  catch (e) { M.setStatus('Não deu para exportar: ' + e.message); }
}
bStl.onclick = () => exportarAtual('stl');
bGlb.onclick = () => exportarAtual('glb');
let nomeAtual = null;
document.querySelectorAll('[data-shape]').forEach(b => b.addEventListener('click', () => { nomeAtual = b.dataset.shape; }));

// ---- "Meus modelos": guarda os arquivos abertos no navegador (IndexedDB) ----
let banco = null;
function abrirBanco() {
  return banco ||= new Promise((ok, erro) => {
    const r = indexedDB.open('maos-modelos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('arquivos', { keyPath: 'id' });
    r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error);
  });
}
async function transacao(modo, f) {
  const db = await abrirBanco();
  return new Promise((ok, erro) => {
    const tx = db.transaction('arquivos', modo), st = tx.objectStore('arquivos');
    const r = f(st); tx.oncomplete = () => ok(r?.result); tx.onerror = () => erro(tx.error);
  });
}
const listar = () => transacao('readonly', st => st.getAll()).then(l => (l || []).sort((a, b) => b.t - a.t));
async function guardar(arquivos, principal) {
  const total = arquivos.reduce((s, f) => s + f.size, 0);
  if (total > MAX_BYTES) return;   // muito grande para guardar no navegador (abre normalmente, só não fica na lista)
  const id = principal.name.toLowerCase() + ':' + total;
  const item = { id, nome: principal.name, t: Date.now(), mini: null, arquivos: arquivos.map(f => ({ nome: f.name, tipo: f.type, dados: f })) };
  try {
    await transacao('readwrite', st => st.put(item));
    const todos = await listar();
    for (const velho of todos.slice(MAX_MODELOS)) await transacao('readwrite', st => st.delete(velho.id));
    // miniatura depois que o modelo aparece na tela
    setTimeout(async () => { const mini = miniatura(); if (mini) { item.mini = mini; await transacao('readwrite', st => st.put(item)); } }, 900);
  } catch (e) { console.warn('[modelos] não guardou:', e); }
}

// arquivos escolhidos no "Abrir…"
document.getElementById('file').addEventListener('change', e => {
  const f = e.target.files[0];
  if (f && EXT_MODELO.test(f.name)) { nomeAtual = f.name.replace(EXT_MODELO, ''); guardar([f], f); }
});

// arrastar: um .gltf com os arquivos dele (.bin, texturas) — ou um modelo comum (guarda na lista)
addEventListener('drop', e => {
  const arqs = [...(e.dataTransfer?.files || [])];
  const gltf = arqs.find(f => /\.gltf$/i.test(f.name));
  if (gltf && arqs.length > 1) {
    e.preventDefault(); e.stopImmediatePropagation(); document.body.classList.remove('dragging');
    abrirGltfVarios(arqs, gltf); guardar(arqs, gltf); return;
  }
  const m = arqs.find(f => EXT_MODELO.test(f.name));
  if (m && !arqs.some(f => f.type.startsWith('image/'))) { nomeAtual = m.name.replace(EXT_MODELO, ''); guardar([m], m); }
}, { capture: true });

async function abrirGltfVarios(arqs, gltf) {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const urls = new Map(arqs.map(f => [f.name.toLowerCase(), URL.createObjectURL(f)]));
  const gerente = new T.LoadingManager();
  // o .gltf aponta para "pasta/textura.png": acha pelo nome do arquivo entre os que você arrastou
  gerente.setURLModifier(u => urls.get(decodeURIComponent(u.split(/[\\/]/).pop()).toLowerCase()) || u);
  new GLTFLoader(gerente).load(urls.get(gltf.name.toLowerCase()), g => {
    g.scene.userData.escala = 1;
    nomeAtual = gltf.name.replace(EXT_MODELO, '');
    M.carregarModelo(g.scene, nomeAtual);
    M.setStatus(`Modelo carregado: ${gltf.name} (+${arqs.length - 1} arquivo(s))`);
    setTimeout(() => urls.forEach(u => URL.revokeObjectURL(u)), 5000);
  }, undefined, e => M.setStatus('Erro no modelo: ' + (e.message || e)));
}

async function reabrir(item) {
  const arqs = item.arquivos.map(a => new File([a.dados], a.nome, { type: a.tipo }));
  const principal = arqs.find(f => f.name === item.nome) || arqs[0];
  nomeAtual = principal.name.replace(EXT_MODELO, '');
  M.setMode('3d');
  if (arqs.length > 1 && /\.gltf$/i.test(principal.name)) abrirGltfVarios(arqs, principal);
  else M.carregarArquivo(principal);
  item.t = Date.now(); transacao('readwrite', st => st.put(item)).catch(() => {});
  abrirLista(false);
}

// ---- cartão da lista ----
const card = document.createElement('aside');
card.id = 'mmCard'; card.className = 'ext-ui cartao-lado'; card.hidden = true;
card.innerHTML = `<h3>🗂️ Meus modelos</h3><small class="mm-nota">Os últimos ${MAX_MODELOS} modelos que você abriu ficam guardados neste navegador.</small>
  <div id="mmLista"></div><button id="mmFechar" class="mm-largo">Fechar</button>`;
document.body.appendChild(card);
async function abrirLista(on) {
  card.hidden = !on; bLista.classList.toggle('on', on);
  if (!on) return;
  const el = document.getElementById('mmLista');
  let itens = [];
  try { itens = await listar(); } catch {}
  el.innerHTML = itens.length ? '' : '<p class="mm-vazio">Nenhum modelo ainda. Use "Abrir…" ou arraste um arquivo .glb, .gltf, .obj ou .stl para a tela.</p>';
  for (const it of itens) {
    const linha = document.createElement('div'); linha.className = 'mm-item';
    linha.innerHTML = `<div class="mm-mini">${it.mini ? `<img alt="" src="${it.mini}">` : '🧊'}</div><div class="mm-txt"><b></b><small>${new Date(it.t).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</small></div>
      <button class="mm-abrir">Abrir</button><button class="mm-apagar" title="Tirar da lista">🗑️</button>`;
    linha.querySelector('b').textContent = it.nome;
    linha.querySelector('.mm-abrir').onclick = () => reabrir(it);
    linha.querySelector('.mm-apagar').onclick = async () => { await transacao('readwrite', st => st.delete(it.id)); abrirLista(true); };
    el.appendChild(linha);
  }
}
bLista.onclick = () => abrirLista(card.hidden);
document.getElementById('mmFechar').onclick = () => abrirLista(false);
addEventListener('keydown', e => { if (e.key === 'Escape' && !card.hidden) abrirLista(false); });
// some ao sair do Objeto 3D
const obs = new MutationObserver(() => { if (M.mode !== '3d' && !card.hidden) abrirLista(false); });
obs.observe(document.body, { attributes: true, attributeFilter: ['class'] });

window.MNA.modelos = { listar, exportarAtual };
