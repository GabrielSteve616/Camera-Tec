"""
Controle do PC com a mão (webcam) — mouse, abas e janelas.

Gestos (mão de frente para a câmera):
  ☝  Só o indicador levantado ............ move o mouse
  👌 Pinça polegar + indicador ............ clique esquerdo (segurar = arrastar)
     Pinça polegar + médio ............... clique direito
  ✌  Indicador + médio .................... rolar (suba / desça a mão)
  🤟 Indicador + médio + anelar ........... ABAS: deslize p/ direita = próxima aba,
                                             p/ esquerda = aba anterior (Ctrl+Tab)
  🖐  Mão aberta (4 ou 5 dedos) ............ JANELAS (Alt+Tab): deslize para escolher,
                                             feche a mão / abaixe para confirmar
  ✊ Punho fechado (segure ~0,3s) ......... AGARRA a janela sob o cursor e move junto.
                                             Ao soltar perto da borda:
                                               topo = maximizar, esquerda/direita = encaixar
                                               metade da tela, baixo = minimizar
  🤙 Polegar + mínimo por 1s .............. pausa / retoma o controle
Teclas na janela da câmera: Q ou ESC = sair, H = mostrar/ocultar legenda
"""
import os
import json
import time
import math
import threading
import ctypes
import urllib.request
from ctypes import wintypes

import cv2
import numpy as np
import pyautogui
import mediapipe as mp
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision

import perfis

MODEL_URL = ("https://storage.googleapis.com/mediapipe-models/hand_landmarker/"
             "hand_landmarker/float16/1/hand_landmarker.task")
MODEL_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "hand_landmarker.task")
JANELA = "Controle com a mao"

# ---------- ajustes ----------
CAM_INDEX = 0
MARGEM = 0.18           # área útil da câmera (ignora bordas) -> mais fácil chegar nos cantos
PINCA_ON = 0.30         # distância normalizada para "fechar" a pinça
PINCA_OFF = 0.42        # distância para "abrir" (histerese evita cliques fantasmas)
SCROLL_GANHO = 1500
PASSO_ABA = 0.07        # quanto deslizar (fração da imagem) para trocar 1 aba
PASSO_JANELA = 0.06     # idem para Alt+Tab
FRAMES_POSE = 4         # quadros seguidos para confirmar um gesto (evita trocas acidentais)
TEMPO_AGARRAR = 0.3     # segundos de punho fechado para agarrar janela
GANHO_JANELA = 1.6      # quanto a janela anda em relação à mão
BORDA = 0.03            # fração da tela considerada "borda" para encaixar
PREVIEW_W = 480         # largura da janelinha da câmera
TODOS_MONITORES = True  # True = a mão cobre todos os monitores; False = só o principal
# -----------------------------

# ---------- ajustes que a página (aba Computador) pode mudar: config.json ----------
CONFIG_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "config.json")
# valores já afinados: cursor ágil (a mão cobre ~60% da imagem), pouco atraso e clique fácil
CONFIG_PADRAO = {"velocidade": 1.2, "suavidade": 0.35, "pinca": 1.3, "clique": "dois_dedos", "ia": "chatgpt", "perfis": True}
PERFIS_LIGADOS = True   # gestos que mudam conforme o programa aberto (perfis.py)
TIPOS_CLIQUE = ("dois_dedos", "arminha", "pinca", "parar")
CLIQUE = "dois_dedos"
ARMA_ON, ARMA_OFF = 0.30, 0.42   # polegar encostado na lateral do indicador
JUNTOS_ON, JUNTOS_OFF = 0.28, 0.40   # pontas do indicador e do médio encostadas
TEMPO_DIREITO = 0.7     # segurar o clique parado = clique direito
ARRASTO_PX = 25         # segurar o clique e mover mais que isso = arrastar
PARADO_PX = 30          # modo "parar a mão": raio em que a mão conta como parada
TEMPO_PARADO = 1.0      # ... e quanto tempo parada para clicar
FILTRO = {"min_cutoff": 1.7, "beta": 0.012, "d_cutoff": 2.5}   # d_cutoff alto = percebe logo que a mão começou a mexer
_config_mtime = None


def ler_config():
    try:
        with open(CONFIG_PATH, encoding="utf-8") as f:
            return {**CONFIG_PADRAO, **json.load(f)}
    except Exception:
        return dict(CONFIG_PADRAO)


def aplicar_config():
    """Relê config.json quando ele muda (dá para ajustar com o programa rodando)."""
    global MARGEM, PINCA_ON, PINCA_OFF, ARMA_ON, ARMA_OFF, JUNTOS_ON, JUNTOS_OFF, CLIQUE, _config_mtime, PERFIS_LIGADOS
    try:
        mt = os.path.getmtime(CONFIG_PATH)
    except OSError:
        mt = 0
    if mt == _config_mtime:
        return
    _config_mtime = mt
    c = ler_config()
    vel = min(max(float(c["velocidade"]), 0.3), 2.0)
    MARGEM = 0.06 + 0.12 * vel                  # mais velocidade = menos movimento da mão
    p = min(max(float(c["pinca"]), 0.5), 1.6)
    PINCA_ON, PINCA_OFF = 0.30 * p, 0.42 * p    # mais sensível = clica com os dedos mais afastados
    ARMA_ON, ARMA_OFF = 0.30 * p, 0.42 * p
    JUNTOS_ON, JUNTOS_OFF = 0.28 * p, 0.40 * p
    CLIQUE = c["clique"] if c.get("clique") in TIPOS_CLIQUE else "dois_dedos"
    PERFIS_LIGADOS = c.get("perfis") is not False
    s = min(max(float(c["suavidade"]), 0.0), 1.0)
    FILTRO["min_cutoff"] = 2.5 - 2.2 * s        # mais suave = menos tremido (e um pouco mais lento)


class FiltroEuro:
    """Filtro 'One Euro': segura o tremido quando a mão está parada,
    mas responde rápido quando ela se move depressa."""

    def __init__(self):
        self.x, self.dx, self.t = None, 0.0, None

    @staticmethod
    def _alpha(corte, dt):
        tau = 1.0 / (2 * math.pi * corte)
        return 1.0 / (1.0 + tau / dt)

    def __call__(self, x, t):
        if self.x is None:
            self.x, self.t = x, t
            return x
        dt = max(t - self.t, 1e-3)
        self.t = t
        a_d = self._alpha(FILTRO["d_cutoff"], dt)
        self.dx = a_d * (x - self.x) / dt + (1 - a_d) * self.dx
        a = self._alpha(FILTRO["min_cutoff"] + FILTRO["beta"] * abs(self.dx), dt)
        self.x = a * x + (1 - a) * self.x
        return self.x

    def reset(self):
        self.x = None

pyautogui.FAILSAFE = False
pyautogui.PAUSE = 0

# ================= Windows API (mover janelas) =================
user32 = ctypes.windll.user32
try:
    ctypes.windll.shcore.SetProcessDpiAwareness(2)
except Exception:
    user32.SetProcessDPIAware()

GA_ROOT = 2
SW_MAXIMIZE, SW_MINIMIZE, SW_RESTORE = 3, 6, 9
SWP_NOSIZE, SWP_NOZORDER, SWP_NOACTIVATE = 0x1, 0x4, 0x10
IGNORAR_CLASSES = {"Progman", "WorkerW", "Shell_TrayWnd", "Shell_SecondaryTrayWnd"}
user32.WindowFromPoint.argtypes = [wintypes.POINT]
user32.WindowFromPoint.restype = wintypes.HWND
user32.GetAncestor.argtypes = [wintypes.HWND, wintypes.UINT]
user32.GetAncestor.restype = wintypes.HWND


def janela_em(x, y):
    hwnd = user32.WindowFromPoint(wintypes.POINT(int(x), int(y)))
    if not hwnd:
        return None
    root = user32.GetAncestor(hwnd, GA_ROOT)
    cls = ctypes.create_unicode_buffer(256)
    user32.GetClassNameW(root, cls, 256)
    return None if cls.value in IGNORAR_CLASSES else root


def titulo(hwnd):
    buf = ctypes.create_unicode_buffer(256)
    user32.GetWindowTextW(hwnd, buf, 256)
    return buf.value


def retangulo(hwnd):
    r = wintypes.RECT()
    user32.GetWindowRect(hwnd, ctypes.byref(r))
    return r.left, r.top, r.right - r.left, r.bottom - r.top


def mover_janela(hwnd, x, y):
    user32.SetWindowPos(hwnd, 0, int(x), int(y), 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE)


def ativar(hwnd):
    user32.SetForegroundWindow(hwnd)
    if user32.GetForegroundWindow() != hwnd:
        # truque comum: um "alt" vazio libera o SetForegroundWindow
        pyautogui.press("alt")
        user32.SetForegroundWindow(hwnd)


# ================= mão =================
def baixar_modelo():
    if os.path.exists(MODEL_PATH):
        return
    # modo offline: usa a cópia que o baixar_offline.py guardou em vendor/
    local = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "vendor", "modelos", "hand_landmarker.task")
    if os.path.exists(local):
        import shutil
        shutil.copyfile(local, MODEL_PATH)
        return
    print("Baixando modelo de mão (~8 MB)...")
    urllib.request.urlretrieve(MODEL_URL, MODEL_PATH)


def dist(a, b):
    return math.hypot(a.x - b.x, a.y - b.y)


def dedos_levantados(lm):
    """[polegar, indicador, médio, anelar, mínimo] (True = levantado)."""
    tamanho = dist(lm[0], lm[9])
    polegar = dist(lm[4], lm[17]) > tamanho * 0.9 and dist(lm[4], lm[5]) > tamanho * 0.45
    outros = [dist(lm[t], lm[0]) > dist(lm[p], lm[0]) * 1.1
              for t, p in ((8, 6), (12, 10), (16, 14), (20, 18))]
    return [polegar] + outros


def joinha(lm):
    """👍 polegar para cima (ponta bem acima da base) com os outros dedos dobrados."""
    tamanho = dist(lm[0], lm[9])
    return lm[4].y < lm[3].y < lm[2].y and lm[4].y < lm[5].y - tamanho * 0.35


def classificar(d, pinca_idx, pinca_med, dois_juntos=False, lm=None):
    pol, ind, med, ane, mini = d
    if pinca_idx < PINCA_ON or pinca_med < PINCA_ON:
        return "apontar"                      # pinças são tratadas no modo apontar
    if ind and mini and not med and not ane:
        return "volume"                       # 🤘 + girar a mão = volume
    if lm is not None and not ind and not med and not ane and not mini and joinha(lm):
        return "midia"                        # 👍 segurado = tocar/pausar
    if ind and med and ane and mini:
        return "janelas"
    if ind and med and ane and not mini:
        return "abas"
    if ind and med and not ane and not mini:
        # no clique "dois dedos": juntos = clique (modo mouse); separados em V = rolar
        return "apontar" if dois_juntos else "rolar"
    if pol and mini and not ind and not med and not ane:
        return "pausa"
    if not ind and not med and not ane and not mini:
        return "punho"
    return "apontar"


NOMES = {"apontar": "mouse", "rolar": "rolando", "abas": "ABAS", "janelas": "JANELAS (Alt+Tab)",
         "punho": "agarrar janela", "pausa": "pausa", "volume": "VOLUME (gire a mao)", "midia": "tocar/pausar"}
GRAUS_VOLUME = 12       # girar a mão 12° = 1 passo de volume (2%)
TEMPO_MIDIA = 0.6       # segurar o 👍 por isso = tocar/pausar
COMO_CLICAR = {
    "dois_dedos": "indicador + medio JUNTOS = clique",
    "arminha": "arminha: encoste o polegar no indicador = clique",
    "pinca": "pinca polegar+indicador = clique",
    "parar": "pare a mao 1s = clique",
}
LEGENDA = ["", "segure parado 0,7s = clique direito | mova = arrastar",
           "2 dedos: rolar | 3 dedos + deslizar: abas",
           "mao aberta + deslizar: janelas", "punho: agarrar/mover janela",
           "chifres (indicador+minimo) + girar: volume | joinha: tocar/pausar", "polegar+minimo 1s: pausa"]


class Controle:
    def __init__(self):
        if TODOS_MONITORES:
            gm = user32.GetSystemMetrics
            self.tela_x, self.tela_y, self.tela_w, self.tela_h = gm(76), gm(77), gm(78), gm(79)
        else:
            self.tela_x, self.tela_y = 0, 0
            self.tela_w, self.tela_h = pyautogui.size()
        self.sx, self.sy = pyautogui.position()
        self.fx, self.fy = FiltroEuro(), FiltroEuro()
        self.clk = "solto"            # solto | pendente | arrastando | feito
        self.clk_t, self.clk_pos = 0.0, (0, 0)
        self.pronto = False
        self.dw_pos, self.dw_t, self.dw_armado = None, 0.0, False
        self.medidor = None           # (valor, limite) para desenhar na janelinha
        self.progresso = 0.0          # anel de "segurar" (clique direito / parar a mão)
        self.esq = False
        self.dir = False
        self.ativo = True
        self.pose = "nenhuma"
        self.pose_cand, self.pose_n = None, 0
        self.ancora = None            # posição x de referência para deslizar
        self.alt_preso = False
        self.scroll_ref = None
        self.punho_t = None
        self.agarrada = None          # (hwnd, x0, y0, mao_x0, mao_y0)
        self.pausa_t = None
        self.vol_ang = None
        self.midia_t, self.midia_feito = None, False
        self.msg, self.msg_t = "", 0
        self.perfis = perfis.Detector()

    def aviso(self, t):
        self.msg, self.msg_t = t, time.time()

    def gesto_do_programa(self, gesto):
        """Faz o gesto do jeito do programa aberto (PowerPoint, Spotify...) — ou o padrão."""
        perfil = self.perfis.atual() if PERFIS_LIGADOS else None
        teclas, aviso = perfis.acao(perfil, gesto)
        if all(t in perfis.TECLAS_OK for t in teclas):   # só teclas da lista fixa
            pyautogui.hotkey(*teclas) if len(teclas) > 1 else pyautogui.press(teclas[0])
        self.aviso(aviso)

    # ---- troca de pose com "debounce" ----
    def atualizar_pose(self, nova):
        if nova == self.pose:
            self.pose_cand, self.pose_n = None, 0
            return False
        if nova == self.pose_cand:
            self.pose_n += 1
        else:
            self.pose_cand, self.pose_n = nova, 1
        # pinças e mouse respondem rápido; gestos de sistema exigem confirmação
        frames = {"apontar": 1, "janelas": FRAMES_POSE * 2}.get(nova, FRAMES_POSE)
        if self.pose_n >= frames:
            self.sair_pose()
            self.pose = nova
            self.pose_cand, self.pose_n = None, 0
            return True
        return False

    def sair_pose(self):
        if self.alt_preso:
            pyautogui.keyUp("alt")
            self.alt_preso = False
            self.aviso("janela escolhida")
        if self.agarrada:
            self.soltar_janela()
        if self.esq:
            pyautogui.mouseUp()
            self.esq = False
        self.clk = "solto"
        self.pronto = False
        self.dw_pos, self.dw_armado = None, False
        self.progresso, self.medidor = 0.0, None
        self.ancora = None
        self.scroll_ref = None
        self.punho_t = None
        self.vol_ang = None
        self.midia_t, self.midia_feito = None, False

    # ---- janelas ----
    def soltar_janela(self):
        hwnd = self.agarrada[0]
        self.agarrada = None
        self.fx.reset(); self.fy.reset()
        x, y = (self.sx - self.tela_x) / self.tela_w, (self.sy - self.tela_y) / self.tela_h
        if y < BORDA:
            user32.ShowWindow(hwnd, SW_MAXIMIZE); self.aviso("maximizada")
        elif y > 1 - BORDA:
            user32.ShowWindow(hwnd, SW_MINIMIZE); self.aviso("minimizada")
        elif x < BORDA:
            ativar(hwnd); pyautogui.hotkey("win", "left"); self.aviso("encaixada a esquerda")
        elif x > 1 - BORDA:
            ativar(hwnd); pyautogui.hotkey("win", "right"); self.aviso("encaixada a direita")
        else:
            self.aviso("janela solta")

    def mapear(self, px, py):
        """Posição da mão (0..1 na câmera) -> ponto na tela, sem suavizar."""
        nx = np.clip((px - MARGEM) / (1 - 2 * MARGEM), 0, 1)
        ny = np.clip((py - MARGEM) / (1 - 2 * MARGEM), 0, 1)
        return self.tela_x + nx * self.tela_w, self.tela_y + ny * self.tela_h

    def mover_para(self, alvo):
        t = time.time()
        self.sx = self.fx(alvo[0], t)
        self.sy = self.fy(alvo[1], t)
        pyautogui.moveTo(int(self.sx), int(self.sy))

    def mover_cursor(self, px, py):
        self.mover_para(self.mapear(px, py))

    # ---- clique (mesma lógica para arminha e pinça) ----
    def maquina_clique(self, apertado, alvo, agora):
        """Soltar rápido = clique · segurar parado = clique direito · segurar e mover = arrastar.
        Enquanto decide, o cursor fica congelado onde você mirou."""
        self.progresso = 0.0
        if self.clk == "solto":
            if apertado:
                self.clk, self.clk_t, self.clk_pos = "pendente", agora, alvo
            else:
                self.mover_para(alvo)
        elif self.clk == "pendente":
            andou = math.hypot(alvo[0] - self.clk_pos[0], alvo[1] - self.clk_pos[1])
            if not apertado:
                pyautogui.click(); self.clk = "solto"; self.aviso("clique")
            elif andou > ARRASTO_PX:
                pyautogui.mouseDown(); self.esq = True; self.clk = "arrastando"; self.aviso("arrastando")
            elif agora - self.clk_t >= TEMPO_DIREITO:
                pyautogui.click(button="right"); self.clk = "feito"; self.aviso("clique direito")
            else:
                self.progresso = (agora - self.clk_t) / TEMPO_DIREITO
        elif self.clk == "arrastando":
            self.mover_para(alvo)
            if not apertado:
                pyautogui.mouseUp(); self.esq = False; self.clk = "solto"; self.aviso("soltou")
        elif self.clk == "feito" and not apertado:
            self.clk = "solto"

    def clique_parado(self, alvo, agora):
        """Modo 'parar a mão': cursor parado por TEMPO_PARADO = clique."""
        self.mover_para(alvo)
        p = (self.sx, self.sy)
        if self.dw_pos is None or math.hypot(p[0] - self.dw_pos[0], p[1] - self.dw_pos[1]) > PARADO_PX:
            # mexeu: arma um novo clique (só depois de ter se movido de verdade)
            if self.dw_pos is not None:
                self.dw_armado = True
            self.dw_pos, self.dw_t = p, agora
        self.progresso = 0.0
        if self.dw_armado:
            self.progresso = (agora - self.dw_t) / TEMPO_PARADO
            if self.progresso >= 1:
                pyautogui.click(); self.aviso("clique")
                self.dw_armado, self.progresso = False, 0.0

    def deslizar(self, x, passo):
        """Retorna +1/-1 quando a mão anda 'passo' para a direita/esquerda."""
        if self.ancora is None:
            self.ancora = x
            return 0
        dx = x - self.ancora
        if abs(dx) >= passo:
            self.ancora = x
            return 1 if dx > 0 else -1
        return 0

    # ---- quadro a quadro ----
    def processar(self, lm):
        aplicar_config()
        tamanho = dist(lm[0], lm[9]) + 1e-6
        pinca_idx = dist(lm[4], lm[8]) / tamanho
        pinca_med = dist(lm[4], lm[12]) / tamanho
        # no punho fechado a ponta do dedo encosta na palma (perto da junta da base):
        # aí o polegar perto dela NÃO é pinça. Numa pinça o dedo fica meio esticado.
        if dist(lm[8], lm[5]) < tamanho * 0.45:
            pinca_idx = 9.0
        if dist(lm[12], lm[9]) < tamanho * 0.45:
            pinca_med = 9.0
        # arminha: ponta do polegar encostada na lateral do indicador (juntas 5 e 6)
        arma = min(dist(lm[4], lm[5]), dist(lm[4], lm[6])) / tamanho
        dedos = dedos_levantados(lm)
        # dois dedos: distância entre as pontas do indicador e do médio
        juntos = dist(lm[8], lm[12]) / tamanho
        if CLIQUE == "dois_dedos" and not dedos[2] and self.clk == "solto":
            juntos = 9.0                      # médio dobrado: não é clique
        dois_juntos = CLIQUE == "dois_dedos" and juntos < (JUNTOS_OFF if self.clk != "solto" else JUNTOS_ON)
        bruta = classificar(dedos, pinca_idx if CLIQUE == "pinca" else 9.0,
                            pinca_med if CLIQUE == "pinca" else 9.0, dois_juntos, lm)
        # enquanto um clique está em andamento, continua no modo mouse
        if self.clk != "solto":
            bruta = "apontar"

        # pausa: polegar + mínimo segurados 1s (funciona mesmo pausado)
        if bruta == "pausa":
            self.pausa_t = self.pausa_t or time.time()
            if time.time() - self.pausa_t > 1.0:
                self.ativo = not self.ativo
                self.sair_pose()
                self.pose = "nenhuma"
                self.pausa_t = time.time() + 2  # evita alternar de novo logo em seguida
                self.aviso("RETOMADO" if self.ativo else "PAUSADO")
        else:
            self.pausa_t = None
        if not self.ativo:
            return

        self.atualizar_pose(bruta)
        palma_x, palma_y = lm[9].x, lm[9].y

        if self.pose == "apontar":
            # o cursor segue a junta da base do indicador: ela quase não mexe quando você
            # faz a pinça, então o clique sai onde você mirou
            agora = time.time()
            alvo = self.mapear(lm[5].x, lm[5].y)
            if CLIQUE == "parar":
                self.medidor = None
                self.clique_parado(alvo, agora)
            else:
                if CLIQUE == "pinca":
                    valor, on, off = pinca_idx, PINCA_ON, PINCA_OFF
                    # pinça polegar + médio continua sendo clique direito direto
                    if not self.dir and pinca_med < PINCA_ON and self.clk == "solto":
                        pyautogui.click(button="right"); self.dir = True; self.aviso("clique direito")
                    elif self.dir and pinca_med > PINCA_OFF:
                        self.dir = False
                elif CLIQUE == "dois_dedos":
                    valor, on, off = juntos, JUNTOS_ON, JUNTOS_OFF
                else:
                    valor, on, off = arma, ARMA_ON, ARMA_OFF
                # só vale apertar depois de ter aberto o polegar pelo menos uma vez:
                # assim apontar com o polegar dobrado não vira clique sozinho
                if valor > off:
                    self.pronto = True
                if self.clk == "solto":
                    apertado = self.pronto and valor < on
                    if apertado:
                        self.pronto = False
                else:
                    apertado = valor < off             # histerese: só solta quando abrir bem
                self.medidor = (min(valor, 1.0), on, apertado)
                self.maquina_clique(apertado, alvo, agora)

        elif self.pose == "rolar":
            if self.scroll_ref is None:
                self.scroll_ref = lm[8].y
            delta = self.scroll_ref - lm[8].y
            if abs(delta) > 0.02:
                pyautogui.scroll(int(delta * SCROLL_GANHO))
                self.scroll_ref = lm[8].y

        elif self.pose == "abas":
            s = self.deslizar(palma_x, PASSO_ABA)
            if s:
                self.gesto_do_programa("deslizar_dir" if s > 0 else "deslizar_esq")

        elif self.pose == "janelas":
            if not self.alt_preso:
                pyautogui.keyDown("alt")
                pyautogui.press("tab")
                self.alt_preso = True
                self.ancora = palma_x
            s = self.deslizar(palma_x, PASSO_JANELA)
            if s > 0:
                pyautogui.press("tab")
            elif s < 0:
                pyautogui.keyDown("shift"); pyautogui.press("tab"); pyautogui.keyUp("shift")

        elif self.pose == "volume":
            # botão de volume: o ângulo da mão (pulso -> base do dedo médio) é o "botão"
            ang = math.degrees(math.atan2(lm[9].y - lm[0].y, lm[9].x - lm[0].x))
            if self.vol_ang is None:
                self.vol_ang = ang
            giro = (ang - self.vol_ang + 180) % 360 - 180
            passos = int(giro / GRAUS_VOLUME)
            if passos:
                # girar para a direita (horário na imagem espelhada) = mais volume
                pyautogui.press("volumeup" if passos > 0 else "volumedown", presses=abs(passos))
                self.vol_ang += passos * GRAUS_VOLUME
                self.aviso("volume +" if passos > 0 else "volume -")
            self.medidor = None

        elif self.pose == "midia":
            self.midia_t = self.midia_t or time.time()
            self.progresso = min(1.0, (time.time() - self.midia_t) / TEMPO_MIDIA)
            if self.progresso >= 1 and not self.midia_feito:
                self.gesto_do_programa("joinha"); self.midia_feito = True

        elif self.pose == "punho":
            if self.agarrada is None:
                self.punho_t = self.punho_t or time.time()
                if time.time() - self.punho_t >= TEMPO_AGARRAR:
                    hwnd = janela_em(self.sx, self.sy)
                    if hwnd:
                        if user32.IsZoomed(hwnd):
                            user32.ShowWindow(hwnd, SW_RESTORE)
                        ativar(hwnd)
                        x0, y0, _, _ = retangulo(hwnd)
                        self.agarrada = (hwnd, x0, y0, palma_x, palma_y, self.sx, self.sy)
                        self.aviso("agarrou: " + (titulo(hwnd)[:30] or "janela"))
                    else:
                        self.punho_t = time.time() + 1  # nada aqui; tenta de novo em 1s
            else:
                hwnd, x0, y0, mx0, my0, cx0, cy0 = self.agarrada
                dx = (palma_x - mx0) * self.tela_w * GANHO_JANELA
                dy = (palma_y - my0) * self.tela_h * GANHO_JANELA
                mover_janela(hwnd, x0 + dx, y0 + dy)
                # o cursor acompanha (usado para detectar as bordas ao soltar)
                self.sx = float(np.clip(cx0 + dx, self.tela_x, self.tela_x + self.tela_w - 1))
                self.sy = float(np.clip(cy0 + dy, self.tela_y, self.tela_y + self.tela_h - 1))
                pyautogui.moveTo(self.sx, self.sy)

    def sem_mao(self):
        self.sair_pose()
        self.pose = "nenhuma"
        self.pose_cand, self.pose_n = None, 0
        self.fx.reset(); self.fy.reset()


def desenhar(frame, lm, ctl, legenda):
    h, w = frame.shape[:2]
    cv2.rectangle(frame, (int(MARGEM * w), int(MARGEM * h)),
                  (int((1 - MARGEM) * w), int((1 - MARGEM) * h)), (255, 160, 0), 1)
    if lm:
        for a, b in ((0, 1), (1, 2), (2, 3), (3, 4), (0, 5), (5, 6), (6, 7), (7, 8), (5, 9), (9, 10),
                     (10, 11), (11, 12), (9, 13), (13, 14), (14, 15), (15, 16), (13, 17), (17, 18),
                     (18, 19), (19, 20), (0, 17)):
            cv2.line(frame, (int(lm[a].x * w), int(lm[a].y * h)), (int(lm[b].x * w), int(lm[b].y * h)),
                     (0, 200, 100), 2)
    if not ctl.ativo:
        status, cor = "PAUSADO (polegar+minimo 1s)", (0, 0, 255)
    elif not lm:
        status, cor = "sem mao", (180, 180, 180)
    else:
        status, cor = NOMES.get(ctl.pose, ctl.pose), (0, 255, 255)
        if ctl.pose == "punho" and not ctl.agarrada and ctl.punho_t:
            prog = min(1, (time.time() - ctl.punho_t) / TEMPO_AGARRAR)
            cv2.ellipse(frame, (int(lm[9].x * w), int(lm[9].y * h)), (30, 30), -90, 0, prog * 360, (0, 255, 255), 3)
    cv2.putText(frame, status, (10, 32), cv2.FONT_HERSHEY_SIMPLEX, 0.9, cor, 2)
    if ctl.msg and time.time() - ctl.msg_t < 1.5:
        cv2.putText(frame, ctl.msg, (10, 66), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2)
    # medidor do clique: barra que enche conforme o polegar se aproxima; a linha é o ponto do clique
    if lm and ctl.ativo and ctl.medidor and ctl.pose == "apontar":
        valor, limite, apertado = ctl.medidor
        x0, y0, bw, bh = w - 230, 16, 210, 22
        cheio = int(bw * (1 - min(valor, 1.0)))
        cv2.rectangle(frame, (x0, y0), (x0 + bw, y0 + bh), (80, 80, 80), -1)
        cv2.rectangle(frame, (x0, y0), (x0 + cheio, y0 + bh), (0, 220, 0) if apertado else (0, 200, 255), -1)
        lx = x0 + int(bw * (1 - limite))
        cv2.line(frame, (lx, y0 - 4), (lx, y0 + bh + 4), (255, 255, 255), 2)
        cv2.putText(frame, "CLIQUE" if apertado else "clique", (x0, y0 + bh + 22),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 1, cv2.LINE_AA)
    # anel de "segurar" (clique direito ou modo parar a mão)
    if lm and ctl.progresso > 0.05:
        c = (int(lm[5].x * w), int(lm[5].y * h))
        cv2.ellipse(frame, c, (34, 34), -90, 0, min(ctl.progresso, 1) * 360, (0, 255, 0), 4)
    if legenda:
        LEGENDA[0] = COMO_CLICAR.get(CLIQUE, "")
        LEGENDA[2] = ("2 dedos SEPARADOS (V): rolar" if CLIQUE == "dois_dedos" else "2 dedos: rolar") \
            + " | 3 dedos + deslizar: abas"
        for i, t in enumerate(LEGENDA):
            cv2.putText(frame, t, (10, h - 12 - 22 * (len(LEGENDA) - 1 - i)), cv2.FONT_HERSHEY_SIMPLEX,
                        0.55, (230, 230, 230), 1, cv2.LINE_AA)


def abrir_camera():
    """Abre a webcam pedindo MJPG: no Windows o formato padrão (YUY2) costuma travar em 5–15 fps
    nessa resolução; com MJPG a maioria das webcams entrega 30 fps. Buffer 1 = menos atraso."""
    cap = cv2.VideoCapture(CAM_INDEX, cv2.CAP_DSHOW)
    if not cap.isOpened():
        cap = cv2.VideoCapture(CAM_INDEX)          # outro driver, se o DirectShow falhar
    cap.set(cv2.CAP_PROP_FOURCC, cv2.VideoWriter_fourcc(*"MJPG"))
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 960)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 540)
    cap.set(cv2.CAP_PROP_FPS, 30)
    cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
    return cap


class LeitorCamera:
    """Lê a câmera numa thread própria. O processamento sempre pega o quadro MAIS NOVO e nunca
    fica esperando a câmera: menos atraso entre a mão mexer e o cursor andar."""

    def __init__(self, cap):
        self.cap, self.quadro, self.ok, self.parar = cap, None, True, False
        self.trava, self.novo = threading.Lock(), threading.Event()
        self.t = threading.Thread(target=self._rodar, daemon=True)
        self.t.start()

    def _rodar(self):
        falhas = 0
        while not self.parar:
            ok, f = self.cap.read()
            if not ok:
                # uma falha solta (USB, troca de luz) não derruba o controle; muitas seguidas = câmera caiu
                falhas += 1
                if falhas > 30:
                    self.ok = False
                    self.novo.set()
                    return
                time.sleep(0.03)
                continue
            falhas = 0
            with self.trava:
                self.quadro = f
            self.novo.set()

    def ler(self, espera=0.5):
        """Quadro novo (ou None se nenhum chegou a tempo / a câmera caiu)."""
        if not self.novo.wait(espera) or not self.ok:
            return None
        self.novo.clear()
        with self.trava:
            return self.quadro

    def fechar(self):
        self.parar = True
        self.t.join(timeout=1)


def main():
    rodar()


def rodar(parar=None, estado=None):
    """Roda o controle até apertar Q, fechar a janela ou 'parar' (threading.Event) ser acionado.
    'estado' (dict opcional) recebe o gesto atual e avisos, para a página mostrar."""
    estado = estado if estado is not None else {}
    baixar_modelo()
    detector = vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(
        base_options=mp_python.BaseOptions(model_asset_path=MODEL_PATH),
        running_mode=vision.RunningMode.VIDEO,
        num_hands=1,
        min_hand_detection_confidence=0.6,
        min_tracking_confidence=0.5,
    ))

    cap = abrir_camera()
    if not cap.isOpened():
        print("Não consegui abrir a webcam.")
        estado["erro"] = "Não consegui abrir a webcam (outro programa está usando?)"
        return

    ctl = Controle()
    legenda = True
    t0 = time.monotonic()
    cv2.namedWindow(JANELA, cv2.WINDOW_NORMAL)
    posicionada = False

    leitor = LeitorCamera(cap)
    ultimo_ts = -1
    fps_n, fps_t, fps = 0, time.monotonic(), 0
    try:
        while not (parar and parar.is_set()):
            frame = leitor.ler()
            if frame is None:
                if not leitor.ok:      # muitas falhas seguidas = câmera caiu
                    estado["erro"] = "A câmera parou de mandar imagem (desconectou ou outro programa pegou)."
                    break
                if cv2.waitKey(1) & 0xFF in (ord("q"), 27):
                    break
                continue
            fps_n += 1
            if time.monotonic() - fps_t >= 1:
                fps, fps_n, fps_t = fps_n, 0, time.monotonic()
                estado["fps"] = fps
            frame = cv2.flip(frame, 1)
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            ts = max(int((time.monotonic() - t0) * 1000), ultimo_ts + 1)   # o MediaPipe exige tempo sempre crescente
            ultimo_ts = ts
            res = detector.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb), ts)
            lm = res.hand_landmarks[0] if res.hand_landmarks else None
            if lm:
                ctl.processar(lm)
            else:
                ctl.sem_mao()

            estado.update(mao=bool(lm), ativo=ctl.ativo, gesto=NOMES.get(ctl.pose, "sem mão") if lm else "sem mão",
                          aviso=ctl.msg if time.time() - ctl.msg_t < 1.5 else "",
                          perfil=ctl.perfis.descricao() if PERFIS_LIGADOS else "")
            if not lm:
                ctl.perfis.atual()        # mesmo sem mão, mostra qual programa está na frente
            desenhar(frame, lm, ctl, legenda)
            fh, fw = frame.shape[:2]
            cv2.putText(frame, f"{fps} fps", (fw - 110, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.7,
                        (80, 220, 120) if fps >= 24 else (60, 160, 255), 2, cv2.LINE_AA)
            ph = int(PREVIEW_W * fh / fw)
            cv2.imshow(JANELA, cv2.resize(frame, (PREVIEW_W, ph)))
            if not posicionada:
                # janelinha no canto inferior direito, sempre por cima
                cv2.resizeWindow(JANELA, PREVIEW_W, ph)
                pw, phh = pyautogui.size()  # monitor principal
                cv2.moveWindow(JANELA, pw - PREVIEW_W - 20, phh - ph - 90)
                cv2.setWindowProperty(JANELA, cv2.WND_PROP_TOPMOST, 1)
                posicionada = True
            k = cv2.waitKey(1) & 0xFF
            if k in (ord("q"), 27):
                break
            if k == ord("h"):
                legenda = not legenda
            if cv2.getWindowProperty(JANELA, cv2.WND_PROP_VISIBLE) < 1:
                break
    finally:
        ctl.sair_pose()            # nunca deixa Alt ou o botão do mouse presos
        leitor.fechar()
        cap.release()
        cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
