"""
Modo aplicativo: o Mãos no Ar roda escondido, com um ícone perto do relógio (bandeja do Windows).

Menu do ícone: abrir o app · iniciar junto com o Windows · abrir a pasta de registros · sair.
Usado pelo atalho da área de trabalho/menu Iniciar (criado por atalhos.py) com pythonw (sem janela preta).
"""
import os
import sys
import webbrowser

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
ICONE = os.path.join(AQUI, "maos.ico")
CHAVE_RUN = r"Software\Microsoft\Windows\CurrentVersion\Run"
NOME_RUN = "MaosNoAr"


def desenhar_icone(tam=64):
    """Ícone simples: círculo escuro com uma mão estilizada em azul (sem arquivo de imagem externo)."""
    from PIL import Image, ImageDraw
    k = tam / 64
    img = Image.new("RGBA", (tam, tam), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse((1 * k, 1 * k, 63 * k, 63 * k), fill=(8, 14, 26, 255), outline=(79, 209, 255, 255), width=max(1, int(3 * k)))
    azul = (79, 209, 255, 255)
    # palma + 4 dedos + polegar
    d.rounded_rectangle((20 * k, 30 * k, 44 * k, 50 * k), radius=7 * k, fill=azul)
    for x, topo in ((20, 14), (26, 10), (32, 10), (38, 14)):
        d.rounded_rectangle((x * k, topo * k, (x + 5) * k, 36 * k), radius=2.5 * k, fill=azul)
    d.polygon([(44 * k, 38 * k), (52 * k, 28 * k), (55 * k, 31 * k), (46 * k, 46 * k)], fill=azul)
    return img


def garantir_ico():
    if not os.path.exists(ICONE):
        desenhar_icone(256).save(ICONE, sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (256, 256)])
    return ICONE


def comando_iniciar():
    """Linha de comando que abre o app escondido (pythonw = sem janela)."""
    pyw = os.path.join(os.path.dirname(sys.executable), "pythonw.exe")
    if not os.path.exists(pyw):
        pyw = sys.executable
    return f'"{pyw}" "{os.path.join(AQUI, "servidor.py")}" --bandeja'


def inicia_com_windows():
    import winreg
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, CHAVE_RUN) as k:
            winreg.QueryValueEx(k, NOME_RUN)
            return True
    except OSError:
        return False


def alternar_inicio(ligar):
    """Liga/desliga 'iniciar com o Windows' (só para este usuário; o app abre escondido, sem o navegador)."""
    import winreg
    with winreg.OpenKey(winreg.HKEY_CURRENT_USER, CHAVE_RUN, 0, winreg.KEY_SET_VALUE) as k:
        if ligar:
            winreg.SetValueEx(k, NOME_RUN, 0, winreg.REG_SZ, comando_iniciar() + " --sem-navegador")
        else:
            try:
                winreg.DeleteValue(k, NOME_RUN)
            except OSError:
                pass


def rodar(url, ao_sair):
    """Mostra o ícone e fica esperando (bloqueia até 'Sair'). ao_sair() encerra o servidor."""
    import pystray

    def abrir(icon=None, item=None):
        webbrowser.open(url)

    def pasta_logs(icon, item):
        pasta = os.path.join(RAIZ, "logs")
        os.makedirs(pasta, exist_ok=True)
        os.startfile(pasta)

    def inicio(icon, item):
        alternar_inicio(not inicia_com_windows())

    def sair(icon, item):
        icon.visible = False
        icon.stop()
        ao_sair()

    menu = pystray.Menu(
        pystray.MenuItem("Abrir o Mãos no Ar", abrir, default=True),
        pystray.MenuItem("Iniciar junto com o Windows", inicio, checked=lambda item: inicia_com_windows()),
        pystray.MenuItem("Abrir a pasta de registros", pasta_logs),
        pystray.Menu.SEPARATOR,
        pystray.MenuItem("Sair", sair),
    )
    pystray.Icon("maos_no_ar", desenhar_icone(64), "Mãos no Ar", menu).run()
