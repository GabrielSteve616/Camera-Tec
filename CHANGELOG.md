# Histórico de mudanças

## 2.2.0 — 11 novidades
- **Exportar para impressora 3D:** Objeto 3D e Criar exportam `.stl` (milímetros, maior lado 10 cm, apoiado na mesa), `.glb` (com cores) e `.obj`.
- **Meus modelos:** os últimos 12 modelos abertos ficam guardados no navegador, com miniatura, para reabrir com um toque.
  Arrastar um `.gltf` junto com o `.bin` e as texturas também funciona.
- **Gestos por programa (aba Computador):** 3 dedos deslizando e o joinha mudam conforme a janela da frente —
  PowerPoint/Google Slides (slides), PDF (páginas), YouTube (±10 s), Netflix etc., Spotify (músicas), VLC e players, Excel (planilhas),
  Word (páginas), Explorador (voltar/avançar). Liga/desliga na aba Computador. Só teclas de uma lista fixa (`perfis.py`).
- **Modo aplicativo:** `Instalar como aplicativo.bat` cria atalhos (área de trabalho e menu Iniciar) que abrem sem a janela preta,
  com ícone perto do relógio (abrir, iniciar com o Windows, registros, sair).
- **Modo colaborativo (👥 Colaborar):** pessoas em PCs da mesma rede mexem juntas no mesmo objeto 3D (giro, zoom, peças, forma)
  e no mesmo desenho, vendo as mãos umas das outras. Sala com código de 6 números, porta própria só de eventos,
  bloqueio após 10 códigos errados por minuto, e o convidado só se conecta a endereços da rede local.
- **Perfis de usuário (👤):** cada pessoa com sua sensibilidade da pinça, gestos gravados, calibração do olhar, visual, sons e recordes.
- **Clique por permanência:** parar o dedo sobre um botão clica sozinho (0,7 a 2 s) — acessibilidade para quem não consegue fazer a pinça.
- **Desenho inteligente:** "✨ Formas perfeitas" transforma o traço em reta, círculo, elipse, triângulo, retângulo/quadrado ou linha quebrada;
  "🔤 Escrita → texto" lê o que você escreveu no ar e vira uma nota (e vai para a área de transferência).
- **Jogos (J):** Bolhas (reflexo), Caminho (coordenação) e Cores (pegar e soltar com a pinça), com ranking por pessoa.
- **Medir em cm (aba Capturar):** com um cartão, folha A4, moeda de R$ 1 ou régua como referência — achada sozinha na imagem
  ou marcada com a pinça. Arraste para medir; duas mãos em pinça medem ao vivo.
- **Pausas ativas (aba Rosto):** lembrete a cada 30–90 min e alongamento guiado e conferido pela câmera; resumo do uso do dia.
- **Modo tutorial (🎬):** mostra o gesto feito, o rastro do dedo e cada botão clicado como passo numerado — aparece na gravação da tela.
- Testes automáticos: 36 (novos: perfis por programa, sala colaborativa de ponta a ponta, limites e bloqueio, atalhos e ícone).

## 2.1.0 — modo offline
- `Preparar modo offline.bat` baixa uma vez (~70 MB, 595 arquivos, versões fixas, SHA-256 registrado) todas as bibliotecas,
  modelos de IA, dados do leitor de texto em português, texturas e fontes para `vendor/`.
- O servidor passa a entregar as cópias locais automaticamente (sem mudar o código do app); sem `vendor/`, tudo segue pela internet.
- Verificado: com o modo offline, nenhum pedido vai para CDNs; os 3 modelos de IA, o leitor de texto (lendo acentos), o 3D,
  o PDF, o QR code, a física, as texturas e as fontes carregam do computador.
- Controle do PC usa o modelo local da mão quando existir. Bibliotecas locais com cache longo (abrem mais rápido).

## 2.0.0 — revisão de qualidade

### Novo
- **Aba Criar (K):** montar com 8 formas (empilha sozinho, mover, girar e mudar tamanho com a outra mão, cores, acabamentos,
  duplicar, lixeira) e **esculpir argila** com a mão (puxar, inflar, afundar, achatar, alisar, torno), desfazer/refazer, salvar automático, exportar .obj.
- **Objeto na palma (RA)**, **Libras**, **treino guiado**, tela **Sobre** com versão e privacidade.
- **Movimento da mão:** previsão de movimento (cursor se adianta ~1 quadro na direção da mão em movimento rápido) e
  mira magnética nos botões (cursor "pesa" em cima de um botão para clicar sem escorregar).

### Qualidade e segurança
- Servidor entrega só os arquivos do app (código, configurações, token e `.git` nunca saem) e recusa pedidos de outros
  domínios (proteção contra DNS rebinding); cabeçalhos de proteção em todas as respostas; página sempre na versão nova.
- Registro de erros em `logs/maos.log` (servidor, controle do PC e página), com rotação automática.
- Erros inesperados da página viram um aviso discreto; recursos extras rodam isolados (um que falhe não derruba o app).
- Corrigido: app travava ao abrir com a janela minimizada/sem tamanho.
- 21 testes automáticos (`Testar.bat`), dependências com versões fixas, lançador com mensagens claras, README.
- Projeto sob controle de versão (Git).

## 1.x
- Rastreio da mão (filtro One Euro, identidade estável, tolerância a falhas, pinça/punho em 3D, zoom que segue a mão,
  realce em pouca luz), abas Objeto 3D, Painéis, Capturar, Rosto, Ambiente, Cubo, Testes, Computador, Desenho,
  Apresentação, Meus gestos, Sistema, Globo, Física; voz, teclado no ar, HUD, postura, mouse com a cabeça, scanner 3D do rosto.
