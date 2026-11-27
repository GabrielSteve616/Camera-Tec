"""
Gestos que mudam conforme o programa aberto (aba Computador).

O controle do PC olha qual janela está na frente (nome do programa + título) e escolhe um perfil:
no PowerPoint, deslizar com 3 dedos passa slide; no Spotify, troca de música; no YouTube, avança 10 s...
Sem perfil especial, vale o padrão (Ctrl+Tab = trocar de aba).

Só teclas fixas desta lista são usadas: a página não consegue mandar teclas novas por aqui.
"""
import ctypes
import os
import time
from ctypes import wintypes

# gestos que os perfis podem trocar:
#   deslizar_dir / deslizar_esq = 3 dedos (🤟) deslizando para a direita / esquerda
#   joinha = 👍 segurado
# cada ação: (teclas para pyautogui.hotkey, texto do aviso)
PADRAO = {
    "deslizar_dir": (("ctrl", "tab"), "proxima aba >"),
    "deslizar_esq": (("ctrl", "shift", "tab"), "< aba anterior"),
    "joinha": (("playpause",), "tocar / pausar"),
}

NAVEGADORES = {"chrome.exe", "msedge.exe", "firefox.exe", "opera.exe", "brave.exe", "vivaldi.exe"}

# id -> nome, programas (.exe), pedaços do título (só para navegadores), ações, dica
PERFIS = {
    "powerpoint": {
        "nome": "PowerPoint", "exe": {"powerpnt.exe"},
        "titulo": ("google slides", "apresentações google", "apresentacoes google"),
        "acoes": {"deslizar_dir": (("right",), "proximo slide >"), "deslizar_esq": (("left",), "< slide anterior"),
                  "joinha": (("shift", "f5"), "apresentar daqui")},
        "dica": "3 dedos deslizando = passar slide · joinha = apresentar",
    },
    "pdf": {
        "nome": "PDF", "exe": {"acrord32.exe", "acrobat.exe", "sumatrapdf.exe", "foxitpdfreader.exe"},
        "titulo": (".pdf",),
        "acoes": {"deslizar_dir": (("pagedown",), "proxima pagina >"), "deslizar_esq": (("pageup",), "< pagina anterior")},
        "dica": "3 dedos deslizando = passar página",
    },
    "youtube": {
        "nome": "YouTube", "exe": set(), "titulo": ("youtube",),
        "acoes": {"deslizar_dir": (("l",), "avancou 10 s >"), "deslizar_esq": (("j",), "< voltou 10 s"),
                  "joinha": (("k",), "tocar / pausar")},
        "dica": "3 dedos deslizando = avançar/voltar 10 s · joinha = pausar",
    },
    "netflix": {
        "nome": "Vídeo no navegador", "exe": set(), "titulo": ("netflix", "prime video", "disney+", "globoplay"),
        "acoes": {"deslizar_dir": (("right",), "avancou >"), "deslizar_esq": (("left",), "< voltou"),
                  "joinha": (("space",), "tocar / pausar")},
        "dica": "3 dedos deslizando = avançar/voltar · joinha = pausar",
    },
    "spotify": {
        "nome": "Spotify", "exe": {"spotify.exe"}, "titulo": ("spotify",),
        "acoes": {"deslizar_dir": (("nexttrack",), "proxima musica >"), "deslizar_esq": (("prevtrack",), "< musica anterior")},
        "dica": "3 dedos deslizando = trocar de música · joinha = pausar",
    },
    "video": {
        "nome": "Player de vídeo", "exe": {"vlc.exe", "wmplayer.exe", "video.ui.exe", "microsoft.media.player.exe", "mpc-hc64.exe", "potplayermini64.exe"},
        "titulo": (),
        "acoes": {"deslizar_dir": (("right",), "avancou >"), "deslizar_esq": (("left",), "< voltou"),
                  "joinha": (("space",), "tocar / pausar")},
        "dica": "3 dedos deslizando = avançar/voltar · joinha = pausar",
    },
    "excel": {
        "nome": "Excel", "exe": {"excel.exe"}, "titulo": (),
        "acoes": {"deslizar_dir": (("ctrl", "pagedown"), "proxima planilha >"), "deslizar_esq": (("ctrl", "pageup"), "< planilha anterior")},
        "dica": "3 dedos deslizando = trocar de planilha",
    },
    "word": {
        "nome": "Word", "exe": {"winword.exe"}, "titulo": (),
        "acoes": {"deslizar_dir": (("pagedown",), "desceu a pagina"), "deslizar_esq": (("pageup",), "subiu a pagina")},
        "dica": "3 dedos deslizando = descer/subir a página",
    },
    "explorador": {
        "nome": "Explorador de arquivos", "exe": {"explorer.exe"}, "titulo": (),
        "acoes": {"deslizar_dir": (("alt", "right"), "avancar >"), "deslizar_esq": (("alt", "left"), "< voltar")},
        "dica": "3 dedos deslizando = voltar/avançar pasta",
    },
    "navegador": {
        "nome": "Navegador", "exe": NAVEGADORES, "titulo": (), "acoes": {},
        "dica": "3 dedos deslizando = trocar de aba",
    },
}
# ordem de teste: sites específicos antes do "navegador" genérico
ORDEM = ["youtube", "netflix", "spotify", "powerpoint", "pdf", "video", "excel", "word", "explorador", "navegador"]

TECLAS_OK = {"ctrl", "shift", "alt", "tab", "left", "right", "pageup", "pagedown", "space", "f5", "j", "k", "l",
             "playpause", "nexttrack", "prevtrack"}


def escolher(exe, titulo):
    """Qual perfil vale para este programa/título (ou None = padrão)."""
    exe, titulo = (exe or "").lower(), (titulo or "").lower()
    navegador = exe in NAVEGADORES
    for pid in ORDEM:
        p = PERFIS[pid]
        if exe in p["exe"] and pid != "navegador":
            return pid
        # sites/arquivos só contam dentro de um navegador (ex.: "YouTube" no título do Chrome)
        if navegador and any(t in titulo for t in p["titulo"]):
            return pid
    return "navegador" if navegador else None


def acao(perfil, gesto):
    """(teclas, aviso) do gesto no perfil — ou o padrão."""
    return PERFIS.get(perfil, {}).get("acoes", {}).get(gesto) or PADRAO[gesto]


# ---------- janela da frente (Windows) ----------
if os.name == "nt":
    _user32 = ctypes.windll.user32
    _kernel32 = ctypes.windll.kernel32
    _user32.GetForegroundWindow.restype = wintypes.HWND
    _kernel32.OpenProcess.restype = wintypes.HANDLE
    PROCESS_QUERY_LIMITED_INFORMATION = 0x1000


def janela_ativa():
    """{'exe': 'powerpnt.exe', 'titulo': '...'} da janela em primeiro plano."""
    if os.name != "nt":
        return {"exe": "", "titulo": ""}
    hwnd = _user32.GetForegroundWindow()
    if not hwnd:
        return {"exe": "", "titulo": ""}
    buf = ctypes.create_unicode_buffer(512)
    _user32.GetWindowTextW(hwnd, buf, 512)
    titulo = buf.value
    pid = wintypes.DWORD()
    _user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
    exe = ""
    h = _kernel32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid.value)
    if h:
        try:
            nome = ctypes.create_unicode_buffer(1024)
            tam = wintypes.DWORD(1024)
            if _kernel32.QueryFullProcessImageNameW(h, 0, nome, ctypes.byref(tam)):
                exe = os.path.basename(nome.value)
        finally:
            _kernel32.CloseHandle(h)
    return {"exe": exe.lower(), "titulo": titulo}


class Detector:
    """Guarda o perfil atual e só consulta o Windows a cada meio segundo (é rápido, mas não precisa a cada quadro)."""

    def __init__(self, intervalo=0.5, ler=janela_ativa):
        self.intervalo, self.ler = intervalo, ler
        self.t, self.perfil, self.info = 0.0, None, {"exe": "", "titulo": ""}

    def atual(self):
        agora = time.monotonic()
        if agora - self.t >= self.intervalo:
            self.t = agora
            try:
                self.info = self.ler()
                self.perfil = escolher(self.info["exe"], self.info["titulo"])
            except OSError:
                self.perfil = None
        return self.perfil

    def descricao(self):
        p = PERFIS.get(self.perfil)
        return f"{p['nome']}: {p['dica']}" if p else ""


def listar():
    return [{"id": k, "nome": PERFIS[k]["nome"], "dica": PERFIS[k]["dica"]} for k in ORDEM]
