// ============ Versão e tela "Sobre" ============
const M = window.MNA;
export const VERSAO = '2.2.0';
M.versao = VERSAO;

const caixa = document.createElement('div');
caixa.id = 'sobre'; caixa.className = 'ext-ui'; caixa.hidden = true; caixa.setAttribute('role', 'dialog'); caixa.setAttribute('aria-label', 'Sobre o Mãos no Ar');
caixa.innerHTML = `<header><b>✋ Mãos no Ar <small>versão ${VERSAO}</small></b><button id="sobreFechar" title="Fechar">×</button></header>
  <p>Controle por gestos, 3D, painéis, captura com IA, criação e escultura 3D — tudo com a câmera.</p>
  <h4>Privacidade</h4>
  <ul><li>A câmera é processada <b>no seu computador</b>: nenhuma imagem sai daqui, exceto quando você pede uma análise com IA (ChatGPT/Claude) — aí só a imagem capturada é enviada.</li>
    <li>Painéis, capturas, gestos, desenhos e criações ficam guardados <b>neste navegador</b>.</li>
    <li>O clima do Globo usa só as coordenadas da cidade escolhida (Open-Meteo, sem cadastro).</li>
    <li>Modo offline: ${window.MNA_OFFLINE ? '<b>ligado</b> — bibliotecas e modelos vêm do seu computador' : 'desligado — rode "Preparar modo offline.bat" para usar sem internet'}.</li></ul>
  <h4>Suporte</h4>
  <ul><li>Erros ficam registrados em <code>logs/maos.log</code> (pasta do projeto).</li>
    <li>Testes automáticos: <code>Testar.bat</code>.</li>
    <li>Tecla <kbd>H</kbd>: comandos da aba · <kbd>?</kbd>: guia · treino guiado na ajuda.</li></ul>`;
document.body.appendChild(caixa);
const abrir = on => { caixa.hidden = !on; };
document.getElementById('sobreFechar').onclick = () => abrir(false);
const b = document.createElement('button'); b.textContent = 'ℹ️ Sobre'; b.onclick = () => abrir(true);
document.querySelector('#help footer').insertBefore(b, document.querySelector('#help footer small'));
addEventListener('keydown', e => { if (e.key === 'Escape') abrir(false); });
const logo = document.querySelector('#bar .brand'); if (logo) logo.title = `Mãos no Ar ${VERSAO}`;
