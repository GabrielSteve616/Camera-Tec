// Carrega os recursos extras do Mãos no Ar. Cada arquivo é independente: se um falhar, os outros continuam.
const css = document.createElement('link');
css.rel = 'stylesheet'; css.href = new URL('./recursos.css', import.meta.url).href;
document.head.appendChild(css);

const esperar = () => window.MNA ? Promise.resolve() : new Promise(r => addEventListener('mna-pronto', r, { once: true }));
await esperar();

for (const nome of ['icones', 'desenho', 'apresentacao', 'teclado', 'gestos', 'voz', 'postura', 'scanner', 'hud', 'sistema', 'globo', 'fisica', 'paineis-uteis', 'gravar', 'olhar', 'pessoas', 'modelos', 'medidas', 'jogos', 'pausas', 'tutorial', 'colab', 'organizar', 'ar', 'libras', 'treino', 'criar', 'sobre']) {
  try { await import(`./${nome}.js`); }
  catch (e) { console.error(`[recursos] ${nome}.js não carregou:`, e); }
}
