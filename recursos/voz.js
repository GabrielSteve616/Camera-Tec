// ============ Comandos de voz ============
// Fale junto com os gestos: "objeto", "painéis", "capturar", "abrir peças", "próxima", "tocar música"…
// Usa o reconhecimento de voz do navegador (Chrome/Edge): precisa de internet e do microfone.
const M = window.MNA;
const Reconhecedor = window.SpeechRecognition || window.webkitSpeechRecognition;

const botao = document.createElement('button');
botao.id = 'vozBotao';
botao.innerHTML = `<i>${M.icone('voz')}</i><span>Comandos de voz</span>`;
document.getElementById('bar').insertBefore(botao, document.getElementById('ajuda'));
const balao = document.createElement('div');
balao.id = 'vozBalao'; balao.hidden = true;
document.body.appendChild(balao);

const sem = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const clicar = sel => document.querySelector(sel)?.click();
const pc = a => M.acaoPC(a).then(r => r.ok ? null : M.setStatus(r.erro));
// [palavras que disparam, o que faz, descrição]. A ordem importa: as mais específicas primeiro.
const COMANDOS = [
  [/^(digitar|escrever|digite|escreva) (.+)/, m => digitar(m[2]), 'digitar …'],
  [/^(anotar|nota|anote) (.+)/, m => { M.setMode('panels'); M.createPanel({ x: M.W / 2 - 170, y: 80, w: 340, h: 200, title: 'Nota de voz', tipo: 'nota', text: m[2] }); M.savePanels(); }, 'anotar …'],
  [/abr\w* (as |o )?(pecas|modelo)|explodir|desmontar/, () => { if (M.mode !== '3d') M.setMode('3d'); if (!document.querySelector('#explode.on')) clicar('#explode'); }, 'abrir peças'],
  [/montar|fech\w* (as )?pecas|juntar/, () => { if (document.querySelector('#explode.on')) clicar('#explode'); }, 'montar'],
  [/resetar|centralizar|reiniciar visao/, () => clicar('#reset'), 'resetar'],
  [/embaralhar/, () => { M.setMode('cubo'); clicar('#cuboEmbaralhar'); }, 'embaralhar'],
  [/desfazer|voltar jogada/, () => M.mode === 'desenho' ? M.desenho?.desfazer() : clicar('#cuboDesfazer'), 'desfazer'],
  [/limpar (o )?desenho|apagar tudo/, () => M.desenho?.limpar(), 'limpar desenho'],
  [/(tirar )?(print|captura de tela)/, () => pc('print'), 'print'],
  [/^capturar|^fotografar|^tirar foto/, () => { if (M.mode !== 'cap') { M.setMode('cap'); setTimeout(() => clicar('#capTela'), 400); } else clicar('#capTela'); }, 'capturar'],
  [/(tocar|pausar|play|pause|continuar) (a )?musica|^tocar$|^pausar$/, () => pc('play_pause'), 'tocar / pausar música'],
  [/proxima musica/, () => pc('proxima'), 'próxima música'],
  [/musica anterior/, () => pc('anterior'), 'música anterior'],
  [/(aumentar|subir|mais) (o )?volume|volume mais|volume alto/, () => M.acaoPC('volume_mais', 3), 'aumentar volume'],
  [/(diminuir|baixar|menos) (o )?volume|volume menos|volume baixo/, () => M.acaoPC('volume_menos', 3), 'diminuir volume'],
  [/^mudo|sem som|tirar o som/, () => pc('mudo'), 'mudo'],
  [/^(proxima|proximo|avancar|passar)/, () => M.apresentacao?.proxima(), 'próxima página'],
  [/^(anterior|voltar)$/, () => M.apresentacao?.anterior(), 'voltar página'],
  [/holograma/, () => clicar('#toggleHolo'), 'holograma'],
  [/esconder camera|mostrar camera|^camera$/, () => clicar('#toggleCam'), 'câmera'],
  [/tela cheia/, () => clicar('#telaCheia'), 'tela cheia'],
  [/(abrir |abre )?teclado/, () => M.teclado?.abrir(true), 'teclado'],
  [/fechar teclado/, () => M.teclado?.fechar(), 'fechar teclado'],
  [/ajuda|comandos/, () => clicar('#ajuda'), 'ajuda'],
  [/calculadora/, () => pc('calculadora'), 'calculadora'],
  [/bloco de notas/, () => pc('bloco_notas'), 'bloco de notas'],
  [/area de trabalho/, () => pc('area_trabalho'), 'área de trabalho'],
  [/olhar (e|mais) pinca|clicar com o olhar/, () => M.olhar?.pinca(true), 'olhar + pinça'],
  [/mouse (com|pelos?) (os )?olhos?/, () => M.olhar?.mouse(true), 'mouse com os olhos'],
  [/desligar (o )?olhar|parar (o )?olhar/, () => { M.olhar?.pinca(false); M.olhar?.mouse(false); }, 'desligar olhar'],
  [/profundidade|efeito holograma/, () => { M.setMode('3d'); M.olhar?.profundidade(); }, 'profundidade 3D'],
  [/(fechar|tirar) (a )?lupa/, () => pc('lupa_fechar'), 'fechar lupa'],
  [/lupa|aumentar a tela|aproximar a tela/, () => pc('lupa_mais'), 'lupa'],
  [/diminuir a tela|afastar a tela/, () => pc('lupa_menos'), 'afastar lupa'],
  [/(parar|terminar) (a )?grava/, () => M.gravar?.alternar(), 'parar gravação'],
  [/gravar (a )?tela|comecar a gravar/, () => M.gravar?.alternar(), 'gravar a tela'],
  [/(tirar )?foto da tela/, () => M.gravar?.foto(), 'foto da tela'],
  [/(criar |novo |abrir )?(timer|temporizador|cronometro)/, () => novoPainel('timer', 'Timer'), 'timer'],
  [/pomodoro/, () => novoPainel('timer', 'Pomodoro'), 'pomodoro'],
  [/(lista de )?tarefas/, () => novoPainel('tarefas', 'Tarefas'), 'lista de tarefas'],
  [/calculadora no app|calculadora aqui/, () => novoPainel('calculadora', 'Calculadora'), 'calculadora no app'],
  [/relogio|que horas/, () => novoPainel('relogio', 'Relógio'), 'relógio'],
  [/varredura|escanear (o )?ambiente/, () => M.hud?.varrer(), 'varredura'],
  [/visao de analise|modo (de )?analise|ligar (o )?hud/, () => M.hud?.ligar(true), 'visão de análise'],
  [/escanear (o |meu )?rosto/, () => document.getElementById('scanRosto')?.click(), 'escanear rosto'],
  [/raio ?x/, () => { M.setMode('3d'); document.getElementById('raioX')?.click(); }, 'raio-X'],
  [/^(ligar|acender) (a |o |as |os )?(.+)/, m => M.casa?.agir(m[3], 'ligar'), 'ligar … (casa)'],
  [/^(desligar|apagar) (a |o |as |os )?(.+)/, m => M.casa?.agir(m[3], 'desligar'), 'desligar … (casa)'],
  [/sistema|computador agora|desempenho/, () => M.setMode('sistema'), 'sistema'],
  [/globo|terra|mapa|clima/, () => M.setMode('globo'), 'globo'],
  [/fisica|laboratorio/, () => M.setMode('fisica'), 'física'],
  // abas (por último: "objeto", "cubo"... aparecem dentro de outras frases)
  [/objeto|modelo|3d|caminhao/, () => M.setMode('3d'), 'objeto 3D'],
  [/paineis|painel|quadro/, () => M.setMode('panels'), 'painéis'],
  [/capturas?|camera de captura/, () => M.setMode('cap'), 'capturar'],
  [/rosto|olhos/, () => M.setMode('rosto'), 'rosto'],
  [/ambiente/, () => M.setMode('amb'), 'ambiente'],
  [/cubo/, () => M.setMode('cubo'), 'cubo'],
  [/testes?/, () => M.setMode('testes'), 'testes'],
  [/desenh/, () => M.setMode('desenho'), 'desenho'],
  [/apresenta|slides?/, () => M.setMode('apres'), 'apresentação'],
  [/gestos/, () => M.setMode('gestos'), 'meus gestos'],
  [/computador|mouse/, () => M.setMode('pc'), 'computador']
];
function novoPainel(tipo, titulo) {
  if (M.mode !== 'panels') M.setMode('panels');
  const n = M.paineis.length;
  M.createPanel({ x: M.direitaBarra() + 30 + (n % 4) * 40, y: 40 + (n % 4) * 30, w: tipo === 'calculadora' ? 300 : 340, h: tipo === 'calculadora' ? 420 : tipo === 'relogio' ? 220 : 300, title: titulo, tipo });
  M.savePanels();
}
window.MNA.novoPainel = novoPainel;
function digitar(texto) {
  const alvo = document.activeElement?.closest?.('textarea, input, [contenteditable="true"]');
  if (alvo) { alvo.setRangeText?.(texto + ' ', alvo.selectionStart, alvo.selectionEnd, 'end'); alvo.dispatchEvent(new Event('input', { bubbles: true })); return; }
  M.digitarPC(texto + ' ').then(r => M.setStatus(r.ok ? 'Digitado no PC' : r.erro));
}
function entender(frase) {
  const f = sem(frase).replace(/^(ok |ei |por favor )+/, '');
  for (const [re, fazer, desc] of COMANDOS) {
    const m = f.match(re);
    if (m) { fazer(m); return desc; }
  }
  return null;
}

const est = { ligado: false, rec: null, balaoT: null };
function mostrar(txt, ok) {
  balao.hidden = false; balao.textContent = txt; balao.className = ok === false ? 'erro' : ok ? 'ok' : '';
  clearTimeout(est.balaoT); est.balaoT = setTimeout(() => { if (!est.ligado) balao.hidden = true; else balao.textContent = '🎤 Ouvindo…'; balao.className = ''; }, 2600);
}
function ligar(on) {
  if (on && !Reconhecedor) { M.setStatus('Este navegador não tem reconhecimento de voz — use o Chrome ou o Edge'); return; }
  est.ligado = on; botao.classList.toggle('on', on);
  botao.querySelector('span').textContent = on ? 'Voz: ouvindo' : 'Comandos de voz';
  if (!on) { est.rec?.stop(); balao.hidden = true; return; }
  const rec = est.rec = new Reconhecedor();
  rec.lang = 'pt-BR'; rec.continuous = true; rec.interimResults = false; rec.maxAlternatives = 3;
  rec.onresult = e => {
    const r = e.results[e.results.length - 1];
    if (!r.isFinal) return;
    // tenta as alternativas até uma virar comando
    for (const alt of r) {
      const feito = entender(alt.transcript);
      if (feito) { mostrar(`🎤 "${alt.transcript.trim()}" → ${feito}`, true); return; }
    }
    mostrar(`🎤 "${r[0].transcript.trim()}" — não entendi`, false);
  };
  rec.onerror = e => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { M.setStatus('Microfone bloqueado: libere no cadeado da barra de endereço'); ligar(false); }
    else if (e.error === 'network') { M.setStatus('Comandos de voz precisam de internet'); ligar(false); }
  };
  rec.onend = () => { if (est.ligado && est.rec === rec) setTimeout(() => { try { rec.start(); } catch {} }, 250); };   // continua ouvindo
  try { rec.start(); mostrar('🎤 Ouvindo… diga um comando (ex.: "abrir peças")'); } catch {}
}
botao.onclick = () => ligar(!est.ligado);
window.MNA.voz = { alternar: () => ligar(!est.ligado), entender };

// lista de comandos na ajuda
const ajuda = document.createElement('ul');
ajuda.className = 'cmds';
ajuda.innerHTML = `<li><span>🎤</span><div><b>Comandos de voz</b>${COMANDOS.map(c => c[2]).filter((v, i, a) => a.indexOf(v) === i).join(' · ')}</div></li>`;
document.getElementById('help').insertBefore(ajuda, document.querySelector('#help footer'));
