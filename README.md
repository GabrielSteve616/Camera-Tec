# ✋ Mãos no Ar

Controle o computador, objetos 3D, painéis e muito mais **com as mãos, pela webcam** — sem tocar em nada.
Tudo roda no seu computador: a câmera é processada localmente e nenhuma imagem sai daqui sem você pedir.

**Versão 2.2.0** · Windows 10/11 · Chrome ou Edge · webcam comum

---

## Como abrir

1. Dê dois cliques em **`Abrir Maos no Ar.bat`**.
   - Na primeira vez ele prepara o ambiente Python e instala as dependências (precisa de internet e do Python 3.12, com "Add to PATH" marcado).
2. O navegador abre em `http://localhost:8770`. Permita a câmera.
3. Na primeira vez, faça o **🎓 Treino guiado** (1 minuto) para aprender os gestos.

Para fechar, feche a janela preta.

**Sem a janela preta:** dê dois cliques em **`Instalar como aplicativo.bat`** (uma vez). Ele cria o atalho **Mãos no Ar** na área de trabalho
e no menu Iniciar: abre escondido, com um ícone ✋ perto do relógio (botão direito: abrir, iniciar com o Windows, registros, sair).

## Gestos básicos

| Gesto | O que faz |
|---|---|
| ☝️ Indicador | move o cursor |
| 👌 Pinça (polegar + indicador) | clica · segure e arraste para mover/girar |
| ✋ Mão aberta | abre as peças no Objeto 3D |
| ✊ Punho | monta peças · segura o cubo · apaga no desenho |
| 👐 Duas mãos em pinça | zoom, tamanho e rotação |

O anel em volta do cursor enche conforme você fecha os dedos: mostra quanto falta para clicar.

## Abas

| Tecla | Aba | Para que serve |
|---|---|---|
| 1 | Objeto 3D | gira, abre peças, ficha técnica, régua, corte, raio-X, pegar e jogar peças, objeto na palma (RA), **Meus modelos**, exportar .stl (impressora 3D) / .glb / .obj |
| 2 | Painéis | notas, sites, janelas do PC e imagens flutuando; áreas de trabalho |
| 3 | Capturar | detecta objetos, **mede em cm** (cartão/A4 como referência), lê texto (OCR), QR/código de barras, planilha, análise com IA |
| 4 | Rosto e olhos | malha do rosto, olhar, piscadas, postura, **pausas ativas**, mouse com a cabeça, scanner 3D do rosto |
| 5 | Ambiente 3D | vire a cabeça e o cenário vira junto; 4 cenários; ande com a pinça |
| 6 | Cubo mágico | cubo 3D com dica, modo ensinar e ranking |
| 7 | Testes | mede precisão da mão, do olhar e da cabeça, com gráfico de evolução |
| 8 | Computador | controla mouse, abas, janelas, volume e música do PC — **gestos mudam conforme o programa** (PowerPoint, Spotify, YouTube, Excel…) |
| 9 | Desenho no ar | desenhe com a pinça · ✨ formas perfeitas · 🔤 escrita vira texto |
| 0 | Apresentação | PDF/imagens; passe páginas deslizando a mão; laser |
| G | Meus gestos | grave gestos e ligue a ações |
| J | Jogos | Bolhas (reflexo), Caminho (coordenação), Cores (pegar e soltar), com ranking |
| K | Criar | monte com formas ou **esculpa argila** com a mão (com torno) · exporta .stl/.glb/.obj |
| L | Libras | ensine o alfabeto manual e escreva palavras |
| S | Sistema | monitor do PC e casa inteligente |
| M | Globo | Terra 3D com dia/noite real e clima ao vivo |
| F | Física | crie e jogue objetos com gravidade |

Na barra: **👤 Perfil**, **Visão de análise**, **Comandos de voz**, **Teclado no ar**, **Sons**; em *Mais opções*: **👥 Colaborar** e **🎬 Modo tutorial**. Tecla **H** = comandos da aba atual.

## Novidades da 2.2

- **👤 Perfis:** cada pessoa com seus ajustes (sensibilidade da pinça, gestos, calibração do olhar, recordes). Toque no seu nome na barra para trocar.
- **Clique por permanência** (no 👤 Perfil): pare o dedo sobre um botão e ele clica sozinho — para quem não consegue fazer a pinça.
- **👥 Colaborar:** num PC toque em *Criar uma sala*; no outro (mesma rede Wi-Fi/cabo), *Entrar* com o endereço e o código de 6 números.
  Vocês mexem juntos no Objeto 3D e no Desenho e veem as mãos um do outro. Na 1ª vez o Windows pergunta sobre o firewall: libere em **redes privadas**.
- **🎬 Modo tutorial:** mostra o gesto, o rastro do dedo e os passos numerados — toque em *Gravar* para fazer um vídeo ensinando alguém.

## Modo offline

Dê dois cliques em **`Preparar modo offline.bat`** (uma vez, ~70 MB). Ele baixa para a pasta `vendor/` todas as bibliotecas
e modelos (3D, IA da mão/rosto/objetos, leitor de texto em português, PDF, QR code, física, texturas e fontes),
com o SHA-256 de cada arquivo registrado em `vendor/manifesto.json`. Depois disso o servidor entrega as cópias locais sozinho
e o app **abre e funciona sem internet**. Sem a pasta `vendor/`, tudo continua funcionando pela internet.

Continuam precisando de internet, por natureza: clima do Globo, análise com IA, sites/YouTube/mapas nos painéis e comandos de voz.

## Análise com IA (opcional)

A aba Capturar pode analisar imagens com o **ChatGPT** ou o **Claude**. Configure a chave uma vez, no PowerShell
(troque pelo valor da sua conta; nunca cole a chave em conversas ou arquivos):

```powershell
[Environment]::SetEnvironmentVariable('OPENAI_API_KEY', 'SUA_CHAVE', 'User')
```

Para o Claude use `ANTHROPIC_API_KEY`. Depois feche e abra o `Abrir Maos no Ar.bat`.

## Casa inteligente (opcional)

Funciona pelo **Home Assistant**. Copie `controle_pc/casa.exemplo.json` para `controle_pc/casa.json` e preencha o endereço,
o token de acesso de longa duração e os aparelhos. O token fica só nesse arquivo (que nunca vai para o Git nem para a página).

## Privacidade e segurança

- A câmera é processada no seu PC (MediaPipe). Só a imagem que você mandar analisar vai para a IA escolhida.
- Dados (painéis, gestos, desenhos, criações) ficam no navegador deste PC.
- O servidor local só aceita conexões do próprio computador, só entrega os arquivos do app (nunca código, configurações ou o token)
  e recusa pedidos de outros sites (proteção contra *DNS rebinding* e CSRF).
- Ações no PC vêm de uma **lista fechada** (`controle_pc/acoes.py`); programas do sistema não podem ser fechados pelo monitor.
- **Modo colaborativo:** só abre a porta 8771 enquanto a sala existir; ela só troca eventos (giro, traços, mãos) — nunca a página, arquivos, câmera ou a API do PC.
  Exige o código de 6 números (10 erros por minuto bloqueiam o endereço) e o convidado só se conecta a endereços da rede local.

## Solução de problemas

| Problema | O que fazer |
|---|---|
| Mão lenta ou falhando | luz **na frente** de você (janela atrás atrapalha); mão inteira na imagem; 50–70 cm da câmera |
| Longe da câmera | o app aproxima sozinho (zoom que segue a mão — cantos verdes na tela) |
| "Outro programa está usando a câmera" | feche Teams/Zoom/outra aba que use a câmera |
| Algo deu errado | veja `logs/maos.log`; rode `Testar.bat` |
| Colaborar não acha a sala | os dois PCs na mesma rede; no PC da sala, libere o Python no firewall (redes privadas); confira o endereço e o código |
| Medida em cm estranha | a referência (cartão/folha) tem que estar de frente para a câmera e na mesma distância do objeto |
| Versão antiga aparecendo | feche a janela preta e abra o `.bat` de novo |

## Para desenvolvedores

```
maos_no_ar.html        app principal (rastreio da mão, 3D, painéis, captura, rosto, cubo, testes…)
recursos/              funcionalidades extras (um arquivo por recurso, carregadas por recursos.js)
controle_pc/           servidor local (Python) e controle do PC
  servidor.py          servidor HTTP local + API (/api/…)
  controle_mao.py      controle do mouse/janelas pela câmera (aba Computador)
  perfis.py            gestos por programa (janela da frente -> teclas de uma lista fixa)
  colab.py             modo colaborativo (sala na rede local, só eventos, com código)
  bandeja.py atalhos.py  modo aplicativo (ícone perto do relógio, atalhos)
  acoes.py sistema.py casa.py analise_*.py registro.py
testes/                testes automáticos (python -m unittest discover -s testes)
logs/                  registro de erros (criado sozinho; fora do Git)
```

- Recursos extras usam a API `window.MNA` (veja o fim de `maos_no_ar.html`): `registrarModo`, `aoQuadro`, `aoDesenhar`, `maosVirtuais`, `acaoPC`…
  Cada recurso roda isolado: se um falhar, o resto do app continua.
- Rastreio: MediaPipe Hand Landmarker + filtro One Euro + previsão de movimento + identidade estável das mãos + tolerância a falhas curtas.
- Testes: `Testar.bat` (36 testes: gestos, filtro, câmera, segurança do servidor, modo offline, ações, sistema, casa, perfis por programa, sala colaborativa, atalhos).
- Modo offline: `controle_pc/baixar_offline.py` (versões fixas) + troca de endereços no servidor (`trocas_offline`).
- Histórico de mudanças: [CHANGELOG.md](CHANGELOG.md).
