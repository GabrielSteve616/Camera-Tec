// ============ Aba "Sistema" (tecla S) — monitor holográfico do PC + casa inteligente ============
const M = window.MNA;
M.registrarIcone('sistema', '<circle cx="12" cy="12" r="8.5"/><path d="M12 12l4.5-4.5"/><path d="M12 3.5v2M20.5 12h-2M12 20.5v-2M3.5 12h2" opacity=".7"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>');

M.registrarModo('sistema', {
  nome: 'Sistema', icone: 'sistema', tecla: 's', dica: 'O computador em tempo real · casa inteligente',
  ajuda: `<ul class="cmds"><li><span>💻</span><div><b>Anéis</b>processador, memória, disco e bateria em tempo real</div></li>
    <li><span>🧱</span><div><b>Programas mais pesados</b>pinça em "Fechar" duas vezes fecha o programa (os do sistema são protegidos)</div></li>
    <li><span>🏠</span><div><b>Casa inteligente</b>liga e desliga aparelhos do Home Assistant (configure o controle_pc/casa.json)</div></li></ul>`,
  cartoes: [`<aside id="siCard" class="ext-ui cartao-lado"><h3>🧱 Programas mais pesados</h3><div id="siProc"><small>Carregando…</small></div>
      <h3 style="margin-top:14px">🏠 Casa inteligente</h3><div id="siCasa"><small>Carregando…</small></div></aside>`],
  entrar: () => { atualizar(); atualizarCasa(); est.timer = setInterval(atualizar, 1500); },
  sair: () => clearInterval(est.timer),
  desenhar
});

const est = { dados: null, erro: null, timer: null, mostra: { cpu: 0, mem: 0, disco: 0, bat: 0 }, armado: {} };
async function atualizar() {
  try { const r = await fetch('/api/sistema', { cache: 'no-store' }); if (!r.ok) throw new Error(); est.dados = await r.json(); est.erro = null; }
  catch { est.erro = 'Para ver o computador, abra o app pelo "Abrir Maos no Ar.bat".'; }
  desenharProcessos();
}
function desenharProcessos() {
  const box = document.getElementById('siProc');
  if (est.erro) { box.innerHTML = `<small class="si-aviso"></small>`; box.firstChild.textContent = est.erro; return; }
  box.innerHTML = '';
  const maior = Math.max(...est.dados.processos.map(p => p.mb), 1);
  for (const p of est.dados.processos) {
    const l = document.createElement('div'); l.className = 'si-proc';
    l.innerHTML = `<div><b></b><span class="barra"><i style="width:${p.mb / maior * 100}%"></i></span></div><em></em><button></button>`;
    l.querySelector('b').textContent = p.nome; l.querySelector('em').textContent = p.mb >= 1024 ? (p.mb / 1024).toFixed(1) + ' GB' : p.mb + ' MB';
    const b = l.querySelector('button');
    if (p.protegido) { b.textContent = '🔒'; b.disabled = true; b.title = 'Programa do sistema'; }
    else {
      b.textContent = est.armado[p.nome] && Date.now() - est.armado[p.nome] < 3000 ? 'Fechar?' : 'Fechar';
      b.onclick = async () => {
        if (!(est.armado[p.nome] && Date.now() - est.armado[p.nome] < 3000)) { est.armado[p.nome] = Date.now(); b.textContent = 'Fechar?'; return; }
        delete est.armado[p.nome]; b.textContent = '…';
        const r = await fetch('/api/encerrar', { method: 'POST', headers: { 'X-Maos-No-Ar': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ nome: p.nome }) }).then(x => x.json()).catch(() => ({ ok: false, erro: 'sem o servidor' }));
        M.setStatus(r.ok ? `${p.nome} fechado` : 'Não fechou: ' + r.erro);
        atualizar();
      };
    }
    box.appendChild(l);
  }
}
// ---- casa inteligente ----
async function atualizarCasa() {
  const box = document.getElementById('siCasa');
  let c;
  try { c = await fetch('/api/casa', { cache: 'no-store' }).then(r => r.json()); }
  catch { box.innerHTML = '<small class="si-aviso">Precisa abrir pelo "Abrir Maos no Ar.bat".</small>'; return; }
  if (!c.configurado) { box.innerHTML = '<small class="si-aviso"></small>'; box.firstChild.textContent = c.ajuda; return; }
  box.innerHTML = '';
  for (const d of c.dispositivos) {
    const l = document.createElement('div'); l.className = 'si-casa';
    l.innerHTML = `<b></b><button data-a="ligar">Ligar</button><button data-a="desligar">Desligar</button>`;
    l.querySelector('b').textContent = (d.tipo === 'light' ? '💡 ' : '🔌 ') + d.nome;
    l.querySelectorAll('button').forEach(b => b.onclick = () => window.MNA.casa.agir(d.nome, b.dataset.a));
    box.appendChild(l);
  }
}
window.MNA.casa = {
  async agir(nome, acao) {
    const r = await fetch('/api/casa/acao', { method: 'POST', headers: { 'X-Maos-No-Ar': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ nome, acao }) })
      .then(x => x.json()).catch(() => ({ ok: false, erro: 'abra pelo "Abrir Maos no Ar.bat"' }));
    M.setStatus(r.ok ? '🏠 ' + r.feito : '🏠 ' + r.erro);
    return r;
  }
};

// ---- anéis holográficos ----
function anel(o, x, y, r, valor, cor, titulo, texto, sub, t) {
  o.lineCap = 'round';
  o.strokeStyle = 'rgba(79,209,255,.12)'; o.lineWidth = 14; o.beginPath(); o.arc(x, y, r, 0, 7); o.stroke();
  o.strokeStyle = cor; o.lineWidth = 14; o.beginPath(); o.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, valor / 100)); o.stroke();
  o.strokeStyle = 'rgba(191,239,255,.35)'; o.lineWidth = 1.5; o.setLineDash([3, 7]);
  o.beginPath(); o.arc(x, y, r + 20, t / 1800, t / 1800 + Math.PI * 1.4); o.stroke(); o.setLineDash([]);
  for (let i = 0; i < 40; i++) {   // marcações em volta
    const a = i / 40 * Math.PI * 2, r1 = r - 22, r2 = r1 - (i % 5 ? 4 : 9);
    o.strokeStyle = 'rgba(79,209,255,.3)'; o.lineWidth = 1;
    o.beginPath(); o.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); o.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2); o.stroke();
  }
  o.textAlign = 'center'; o.fillStyle = '#eef8ff'; o.font = '700 32px Rajdhani, Inter, sans-serif'; o.fillText(texto, x, y + 8);
  o.fillStyle = cor; o.font = '700 14px Rajdhani, Inter, sans-serif'; o.fillText(titulo, x, y - r - 30);
  o.fillStyle = 'rgba(191,239,255,.7)'; o.font = '600 12px Inter, sans-serif'; o.fillText(sub, x, y + 30);
}
const corPara = v => v > 85 ? '#ff5c6c' : v > 65 ? '#ffd166' : '#4fd1ff';
function desenhar(o) {
  const t = performance.now(), W = M.W, H = M.H, d = est.dados;
  const x0 = M.direitaBarra() + 30, x1 = W - 350, cx = (x0 + x1) / 2;
  o.save();
  if (!d) { o.fillStyle = '#9fb0cc'; o.font = '600 18px Inter, sans-serif'; o.textAlign = 'center'; o.fillText(est.erro || 'Lendo o computador…', cx, H / 2); o.restore(); return; }
  const m = est.mostra, k = 0.12;   // números andam suave até o valor novo
  m.cpu += (d.cpu - m.cpu) * k; m.mem += (d.mem.pct - m.mem) * k; m.disco += (d.disco.pct - m.disco) * k; m.bat += ((d.bateria?.pct ?? 0) - m.bat) * k;
  const larg = x1 - x0, r = Math.max(50, Math.min(92, larg / 9.5)), passo = larg / 4, y = H * 0.42;
  anel(o, x0 + passo * 0.5, y, r, m.cpu, corPara(m.cpu), 'PROCESSADOR', Math.round(m.cpu) + '%', `${d.nucleos} núcleos`, t);
  anel(o, x0 + passo * 1.5, y, r, m.mem, corPara(m.mem), 'MEMÓRIA', Math.round(m.mem) + '%', `${d.mem.usado_gb} de ${d.mem.total_gb} GB`, t + 400);
  anel(o, x0 + passo * 2.5, y, r, m.disco, corPara(m.disco), 'DISCO', Math.round(m.disco) + '%', `${d.disco.livre_gb} GB livres`, t + 800);
  if (d.bateria) anel(o, x0 + passo * 3.5, y, r, m.bat, m.bat < 20 ? '#ff5c6c' : '#7dffa8', 'BATERIA', Math.round(m.bat) + '%', d.bateria.carregando ? 'carregando ⚡' : 'na bateria', t + 1200);
  else anel(o, x0 + passo * 3.5, y, r, 100, '#7dffa8', 'ENERGIA', '⚡', 'na tomada', t + 1200);
  o.textAlign = 'center'; o.fillStyle = 'rgba(191,239,255,.75)'; o.font = '600 15px Rajdhani, Inter, sans-serif';
  o.fillText(`LIGADO HÁ ${d.ligado_h} H  ·  ${new Date().toLocaleTimeString('pt-BR')}`, cx, y + r + 70);
  if (d.disco.pct > 90) { o.fillStyle = '#ffd166'; o.fillText('⚠ DISCO QUASE CHEIO — libere espaço para o PC não ficar lento', cx, y + r + 94); }
  o.restore();
}
