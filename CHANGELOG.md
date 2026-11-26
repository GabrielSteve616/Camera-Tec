# Histórico de mudanças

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
