"""
Cria os atalhos do "Mãos no Ar" na área de trabalho e no menu Iniciar (modo aplicativo, sem janela preta).
Uso: python atalhos.py            -> cria
     python atalhos.py --remover  -> apaga os atalhos (e o "iniciar com o Windows")
     python atalhos.py --pasta X  -> cria só na pasta X (usado nos testes)
"""
import os
import subprocess
import sys

import bandeja

NOME = "Mãos no Ar.lnk"


def pastas_padrao():
    perfil = os.environ.get("USERPROFILE", os.path.expanduser("~"))
    area = os.path.join(perfil, "Desktop")
    try:   # a área de trabalho pode estar no OneDrive ou em outro lugar
        import ctypes
        from ctypes import wintypes
        buf = ctypes.create_unicode_buffer(wintypes.MAX_PATH)
        ctypes.windll.shell32.SHGetFolderPathW(None, 0x10, None, 0, buf)   # CSIDL_DESKTOPDIRECTORY
        if buf.value:
            area = buf.value
    except (OSError, AttributeError):
        pass
    menu = os.path.join(os.environ.get("APPDATA", ""), "Microsoft", "Windows", "Start Menu", "Programs")
    return [p for p in (area, menu) if os.path.isdir(p)]


def criar_atalho(destino, alvo, argumentos, icone, pasta_trabalho):
    # WScript.Shell via PowerShell (vem com o Windows; sem pacote extra). Valores vão por variável de ambiente:
    # nada de montar comando com texto do usuário.
    script = ("$s=(New-Object -ComObject WScript.Shell).CreateShortcut($env:MNA_LNK);"
              "$s.TargetPath=$env:MNA_ALVO;$s.Arguments=$env:MNA_ARGS;$s.IconLocation=$env:MNA_ICO;"
              "$s.WorkingDirectory=$env:MNA_DIR;$s.Description='Controle o computador com as mãos';$s.Save()")
    env = {**os.environ, "MNA_LNK": destino, "MNA_ALVO": alvo, "MNA_ARGS": argumentos, "MNA_ICO": icone, "MNA_DIR": pasta_trabalho}
    subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", script], env=env, check=True,
                   creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))


def criar(pastas):
    icone = bandeja.garantir_ico()
    cmd = bandeja.comando_iniciar()
    alvo, args = cmd.split('" ', 1)
    feitos = []
    for pasta in pastas:
        destino = os.path.join(pasta, NOME)
        criar_atalho(destino, alvo.strip('"'), args, icone, bandeja.AQUI)
        feitos.append(destino)
    return feitos


def remover(pastas):
    for pasta in pastas:
        try:
            os.remove(os.path.join(pasta, NOME))
        except OSError:
            pass
    bandeja.alternar_inicio(False)


if __name__ == "__main__":
    args = sys.argv[1:]
    pastas = [args[args.index("--pasta") + 1]] if "--pasta" in args else pastas_padrao()
    if "--remover" in args:
        remover(pastas)
        print("Atalhos removidos.")
    else:
        for f in criar(pastas):
            print("Atalho criado:", f)
        print("\nPronto! Abra pelo atalho 'Maos no Ar': ele roda sem a janela preta, com um icone perto do relogio.")
        print("Clique com o botao direito no icone para sair ou para iniciar junto com o Windows.")
