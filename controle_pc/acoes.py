"""
Ações no computador pedidas pela página (gestos personalizados, comandos de voz, teclado no ar).

Só existe uma LISTA FECHADA de ações: a página escolhe pelo nome e nada mais é executado.
A digitação usa SendInput com caracteres Unicode (acentos funcionam, ao contrário do pyautogui.write).
"""
import ctypes
import os
import subprocess
import time
import webbrowser
from ctypes import wintypes

import pyautogui

pyautogui.FAILSAFE = False
pyautogui.PAUSE = 0


def _programa(cmd):
    def abrir():
        subprocess.Popen(cmd, shell=False, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    return abrir


# nome -> (descrição para a página, função)
ACOES = {
    "play_pause": ("Tocar / pausar música", lambda: pyautogui.press("playpause")),
    "proxima": ("Próxima música", lambda: pyautogui.press("nexttrack")),
    "anterior": ("Música anterior", lambda: pyautogui.press("prevtrack")),
    "volume_mais": ("Aumentar volume", lambda: pyautogui.press("volumeup", presses=2)),
    "volume_menos": ("Diminuir volume", lambda: pyautogui.press("volumedown", presses=2)),
    "mudo": ("Mudo / com som", lambda: pyautogui.press("volumemute")),
    "print": ("Tirar print (recorte)", lambda: pyautogui.hotkey("win", "shift", "s")),
    "area_trabalho": ("Mostrar a área de trabalho", lambda: pyautogui.hotkey("win", "d")),
    "alt_tab": ("Trocar de janela", lambda: pyautogui.hotkey("alt", "tab")),
    "fechar_janela": ("Fechar janela", lambda: pyautogui.hotkey("alt", "f4")),
    "copiar": ("Copiar", lambda: pyautogui.hotkey("ctrl", "c")),
    "colar": ("Colar", lambda: pyautogui.hotkey("ctrl", "v")),
    "desfazer": ("Desfazer", lambda: pyautogui.hotkey("ctrl", "z")),
    "zoom_mais": ("Zoom +", lambda: pyautogui.hotkey("ctrl", "+")),
    "zoom_menos": ("Zoom −", lambda: pyautogui.hotkey("ctrl", "-")),
    "nova_aba": ("Nova aba do navegador", lambda: pyautogui.hotkey("ctrl", "t")),
    "lupa_mais": ("Lupa: aproximar a tela", lambda: pyautogui.hotkey("win", "+")),
    "lupa_menos": ("Lupa: afastar a tela", lambda: pyautogui.hotkey("win", "-")),
    "lupa_fechar": ("Lupa: fechar", lambda: pyautogui.hotkey("win", "esc")),
    "slide_proximo": ("Próximo slide (PowerPoint/PDF)", lambda: pyautogui.press("right")),
    "slide_anterior": ("Slide anterior (PowerPoint/PDF)", lambda: pyautogui.press("left")),
    "calculadora": ("Abrir a calculadora", _programa(["calc.exe"])),
    "bloco_notas": ("Abrir o bloco de notas", _programa(["notepad.exe"])),
    "explorador": ("Abrir o explorador de arquivos", _programa(["explorer.exe"])),
    "navegador": ("Abrir o navegador", lambda: webbrowser.open("https://www.google.com")),
    "bloquear": ("Bloquear o computador", lambda: ctypes.windll.user32.LockWorkStation()),
}


def listar():
    return [{"id": k, "nome": v[0]} for k, v in ACOES.items()]


def executar(nome, vezes=1):
    if nome not in ACOES:
        raise ValueError("ação desconhecida")
    vezes = max(1, min(int(vezes), 10))
    for _ in range(vezes):
        ACOES[nome][1]()
        if vezes > 1:
            time.sleep(0.02)
    return ACOES[nome][0]


# ---------- digitação Unicode (SendInput) ----------
INPUT_KEYBOARD = 1
KEYEVENTF_KEYUP = 0x0002
KEYEVENTF_UNICODE = 0x0004
VK = {"\b": 0x08, "\n": 0x0D, "\t": 0x09}

ULONG_PTR = wintypes.WPARAM


class KEYBDINPUT(ctypes.Structure):
    _fields_ = [("wVk", wintypes.WORD), ("wScan", wintypes.WORD), ("dwFlags", wintypes.DWORD),
                ("time", wintypes.DWORD), ("dwExtraInfo", ULONG_PTR)]


class MOUSEINPUT(ctypes.Structure):   # só para o tamanho da união ficar certo
    _fields_ = [("dx", wintypes.LONG), ("dy", wintypes.LONG), ("mouseData", wintypes.DWORD),
                ("dwFlags", wintypes.DWORD), ("time", wintypes.DWORD), ("dwExtraInfo", ULONG_PTR)]


class _UNIAO(ctypes.Union):
    _fields_ = [("ki", KEYBDINPUT), ("mi", MOUSEINPUT)]


class INPUT(ctypes.Structure):
    _fields_ = [("type", wintypes.DWORD), ("u", _UNIAO)]


def _enviar(vk=0, scan=0, flags=0):
    ev = INPUT(type=INPUT_KEYBOARD)
    ev.u.ki = KEYBDINPUT(wVk=vk, wScan=scan, dwFlags=flags, time=0, dwExtraInfo=0)
    ctypes.windll.user32.SendInput(1, ctypes.byref(ev), ctypes.sizeof(INPUT))


def digitar(texto):
    texto = str(texto)[:500]
    for ch in texto:
        if ch in VK:
            _enviar(vk=VK[ch]); _enviar(vk=VK[ch], flags=KEYEVENTF_KEYUP)
            continue
        for unidade in _utf16(ch):     # caracteres fora do BMP (emoji) viram 2 unidades
            _enviar(scan=unidade, flags=KEYEVENTF_UNICODE)
            _enviar(scan=unidade, flags=KEYEVENTF_UNICODE | KEYEVENTF_KEYUP)
    return len(texto)


def _utf16(ch):
    b = ch.encode("utf-16-le")
    return [int.from_bytes(b[i:i + 2], "little") for i in range(0, len(b), 2)]


if os.name != "nt":  # pragma: no cover - o projeto é para Windows
    raise ImportError("acoes.py só funciona no Windows")
