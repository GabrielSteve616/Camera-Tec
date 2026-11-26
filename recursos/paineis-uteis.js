// ============ Painéis úteis: timer/pomodoro, lista de tarefas, calculadora e relógio ============
// Aparecem no "Novo painel" (aba Painéis). Botões grandes para apertar com a pinça; tudo fica salvo.
const M = window.MNA;
const salvar = () => M.savePanels();
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(ss).padStart(2, '0'); };

// ---------- timer / pomodoro ----------
M.registrarTipoPainel('timer', '⏱️', 'Timer / Pomodoro', (p, corpo) => {
  const e = p._estado ||= { resta: 5 * 60000, total: 5 * 60000, fim: null, rotulo: '' };
  corpo.innerHTML = '';
  const box = el(`<div class="w w-timer"><div class="w-tempo"></div><div class="w-rotulo"></div><div class="w-barra"><i></i></div>
    <div class="w-botoes"><button data-a="+1">+1 min</button><button data-a="+5">+5 min</button><button data-a="pomo">🍅 25</button><button data-a="pausa">☕ 5</button></div>
    <div class="w-botoes"><button data-a="play" class="w-grande"></button><button data-a="zero">↺ Zerar</button></div></div>`);
  corpo.appendChild(box);
  box.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
    const a = b.dataset.a, agora = Date.now(), restante = e.fim ? e.fim - agora : e.resta;
    if (a === '+1' || a === '+5') { const add = (a === '+1' ? 1 : 5) * 60000; if (e.fim) e.fim += add; else e.resta = restante + add; e.total = Math.max(e.total, (e.fim ? e.fim - agora : e.resta)); e.rotulo = ''; }
    if (a === 'pomo' || a === 'pausa') { const t = (a === 'pomo' ? 25 : 5) * 60000; e.total = t; e.fim = agora + t; e.resta = t; e.rotulo = a === 'pomo' ? '🍅 Foco' : '☕ Pausa'; }
    if (a === 'play') { if (e.fim) { e.resta = e.fim - agora; e.fim = null; } else if (e.resta > 0) e.fim = agora + e.resta; }
    if (a === 'zero') { e.fim = null; e.resta = e.total; }
    p.classList.remove('w-alerta'); salvar(); atualizar(p);
  });
  atualizar(p);
});
function atualizar(p) {
  const e = p._estado, box = p.querySelector('.w'); if (!e || !box) return;
  if (p.dataset.tipo === 'timer') {
    const restante = e.fim ? e.fim - Date.now() : e.resta;
    box.querySelector('.w-tempo').textContent = fmt(restante);
    box.querySelector('.w-rotulo').textContent = e.rotulo || (e.fim ? 'contando…' : restante <= 0 ? 'acabou!' : 'parado');
    box.querySelector('.w-barra i').style.width = (e.total ? Math.max(0, Math.min(1, restante / e.total)) * 100 : 0) + '%';
    box.querySelector('[data-a="play"]').textContent = e.fim ? '⏸ Pausar' : '▶ Iniciar';
    if (e.fim && restante <= 0) {   // acabou: toca, pisca e avisa
      e.fim = null; e.resta = 0; salvar();
      p.classList.add('w-alerta');
      [0, 350, 700].forEach(t => setTimeout(() => M.tocarSom('clique'), t));
      M.setStatus(`⏱️ ${p.querySelector('.title').textContent}: tempo esgotado!` + (e.rotulo === '🍅 Foco' ? ' Hora da pausa ☕' : ''));
    }
  } else if (p.dataset.tipo === 'relogio') {
    const d = new Date();
    box.querySelector('.w-tempo').textContent = d.toLocaleTimeString('pt-BR');
    box.querySelector('.w-rotulo').textContent = d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    box.querySelector('.w-seg').style.setProperty('--s', d.getSeconds() / 60);
  }
}
setInterval(() => document.querySelectorAll('.panel[data-tipo="timer"], .panel[data-tipo="relogio"]').forEach(atualizar), 250);

// ---------- relógio ----------
M.registrarTipoPainel('relogio', '🕐', 'Relógio', (p, corpo) => {
  p._estado ||= { v: 1 };
  corpo.innerHTML = '<div class="w w-relogio"><div class="w-seg"></div><div class="w-tempo"></div><div class="w-rotulo"></div></div>';
  atualizar(p);
});

// ---------- lista de tarefas ----------
M.registrarTipoPainel('tarefas', '✅', 'Lista de tarefas', (p, corpo) => {
  const e = p._estado ||= { itens: [] };
  corpo.innerHTML = '';
  const box = el(`<div class="w w-tarefas"><form class="w-nova"><input type="text" placeholder="Nova tarefa…"><button>＋</button></form><div class="w-lista"></div>
    <div class="w-botoes"><small></small><button data-a="limpar">🧹 Tirar as feitas</button></div></div>`);
  corpo.appendChild(box);
  const input = box.querySelector('input');
  const desenhar = () => {
    const lista = box.querySelector('.w-lista'); lista.innerHTML = '';
    e.itens.forEach((it, i) => {
      const b = el(`<button class="w-item${it.ok ? ' ok' : ''}"><span>${it.ok ? '✔' : '○'}</span><b></b></button>`);
      b.querySelector('b').textContent = it.t;
      b.onclick = () => { it.ok = !it.ok; salvar(); desenhar(); if (it.ok) M.tocarSom('clique'); };
      lista.appendChild(b);
    });
    if (!e.itens.length) lista.innerHTML = '<small class="w-vazio">Nenhuma tarefa. Escreva acima (dá para usar o Teclado no ar).</small>';
    const feitas = e.itens.filter(i => i.ok).length;
    box.querySelector('.w-botoes small').textContent = e.itens.length ? `${feitas} de ${e.itens.length} feitas` : '';
  };
  box.querySelector('form').onsubmit = ev => {
    ev.preventDefault();
    const t = input.value.trim();
    // botão sem texto (apertado com a mão): foca o campo e abre o teclado no ar
    if (!t) { input.focus(); M.teclado?.abrir(true); return; }
    e.itens.push({ t, ok: false }); input.value = ''; salvar(); desenhar();
  };
  box.querySelector('[data-a="limpar"]').onclick = () => { e.itens = e.itens.filter(i => !i.ok); salvar(); desenhar(); };
  desenhar();
});

// ---------- calculadora ----------
// conta sem usar eval: lê números, + − × ÷, parênteses e % (precedência certa)
function calcular(txt) {
  const tk = txt.replace(/,/g, '.').match(/\d+(?:\.\d+)?|[-+×÷*/()%]/g) || [];
  let i = 0;
  const ver = () => tk[i], pegar = () => tk[i++];
  function expr() { let v = termo(); while (ver() === '+' || ver() === '-') v = pegar() === '+' ? v + termo() : v - termo(); return v; }
  function termo() { let v = fator(); while (['×', '÷', '*', '/'].includes(ver())) { const o = pegar(), d = fator(); v = o === '×' || o === '*' ? v * d : v / d; } return v; }
  function fator() {
    const t = pegar();
    if (t === '-') return -fator();
    if (t === '(') { const v = expr(); if (pegar() !== ')') throw 0; return pct(v); }
    if (t !== undefined && /^\d/.test(t)) return pct(parseFloat(t));
    throw 0;
  }
  const pct = v => { if (ver() === '%') { i++; return v / 100; } return v; };
  const v = expr(); if (i < tk.length || !isFinite(v)) throw 0;
  return v;
}
M.registrarTipoPainel('calculadora', '🧮', 'Calculadora', (p, corpo) => {
  const e = p._estado ||= { expr: '', res: '' };
  const TECLAS = ['C', '⌫', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '-', '1', '2', '3', '+', '(', '0', ',', ')', '='];
  corpo.innerHTML = '';
  const box = el(`<div class="w w-calc"><div class="w-visor"><small></small><b></b></div><div class="w-teclas">${TECLAS.map(t => `<button data-t="${t}"${t === '=' ? ' class="w-igual"' : ''}>${t}</button>`).join('')}</div></div>`);
  corpo.appendChild(box);
  const mostrar = () => { box.querySelector('.w-visor small').textContent = e.res ? e.expr + ' =' : ''; box.querySelector('.w-visor b').textContent = e.res || e.expr || '0'; };
  box.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
    const t = b.dataset.t;
    if (t === 'C') { e.expr = ''; e.res = ''; }
    else if (t === '⌫') { if (e.res) e.res = ''; else e.expr = e.expr.slice(0, -1); }
    else if (t === '=') {
      try { e.res = calcular(e.expr).toLocaleString('pt-BR', { maximumFractionDigits: 10 }); }
      catch { e.res = 'conta inválida'; M.tocarSom('erro'); }
    } else {
      if (e.res && e.res !== 'conta inválida') e.expr = /[\d,(]/.test(t) ? '' : e.res.replace(/\./g, '');   // continua da resposta
      e.res = ''; e.expr += t;
    }
    salvar(); mostrar();
  });
  mostrar();
});
window.MNA.calcular = calcular;
