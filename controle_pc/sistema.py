"""
Dados do computador para o "Monitor do sistema" holográfico — só funções do próprio Windows (ctypes),
sem instalar nada: processador, memória, disco, bateria, tempo ligado e os programas que mais pesam.
"""
import csv
import ctypes
import io
import os
import shutil
import subprocess
import time
from ctypes import wintypes

k32 = ctypes.windll.kernel32


class _MEM(ctypes.Structure):
    _fields_ = [("dwLength", wintypes.DWORD), ("dwMemoryLoad", wintypes.DWORD),
                ("ullTotalPhys", ctypes.c_ulonglong), ("ullAvailPhys", ctypes.c_ulonglong),
                ("ullTotalPageFile", ctypes.c_ulonglong), ("ullAvailPageFile", ctypes.c_ulonglong),
                ("ullTotalVirtual", ctypes.c_ulonglong), ("ullAvailVirtual", ctypes.c_ulonglong),
                ("ullAvailExtendedVirtual", ctypes.c_ulonglong)]


class _BATERIA(ctypes.Structure):
    _fields_ = [("ACLineStatus", ctypes.c_byte), ("BatteryFlag", ctypes.c_byte), ("BatteryLifePercent", ctypes.c_byte),
                ("SystemStatusFlag", ctypes.c_byte), ("BatteryLifeTime", wintypes.DWORD), ("BatteryFullLifeTime", wintypes.DWORD)]


def _tempos():
    ocioso, kernel, usuario = wintypes.FILETIME(), wintypes.FILETIME(), wintypes.FILETIME()
    k32.GetSystemTimes(ctypes.byref(ocioso), ctypes.byref(kernel), ctypes.byref(usuario))
    v = lambda f: (f.dwHighDateTime << 32) | f.dwLowDateTime
    return v(ocioso), v(kernel) + v(usuario)


_ultimo = {"t": _tempos(), "cpu": 0.0}
_cache_proc = {"t": 0, "lista": []}

# programas do sistema que nunca podem ser fechados por aqui
PROTEGIDOS = {"system", "system idle process", "registry", "smss.exe", "csrss.exe", "wininit.exe", "winlogon.exe",
              "services.exe", "lsass.exe", "svchost.exe", "dwm.exe", "explorer.exe", "fontdrvhost.exe", "memory compression",
              "secure system", "lsaiso.exe", "sihost.exe", "ctfmon.exe", "audiodg.exe", "conhost.exe", "msmpeng.exe",
              "python.exe", "pythonw.exe"}


def cpu():
    ocioso, total = _tempos()
    o0, t0 = _ultimo["t"]
    if total - t0 > 0:
        _ultimo["cpu"] = max(0.0, min(100.0, 100.0 * (1 - (ocioso - o0) / (total - t0))))
    _ultimo["t"] = (ocioso, total)
    return round(_ultimo["cpu"], 1)


def processos(n=8):
    """Os n programas que mais usam memória (tasklist), em cache por 3 s."""
    if time.time() - _cache_proc["t"] < 3:
        return _cache_proc["lista"][:n]
    try:
        saida = subprocess.run(["tasklist", "/fo", "csv", "/nh"], capture_output=True, text=True, timeout=5,
                               creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)).stdout
    except Exception:
        return []
    soma = {}
    for linha in csv.reader(io.StringIO(saida)):
        if len(linha) < 5:
            continue
        nome, pid, mem = linha[0], linha[1], linha[4]
        kb = int("".join(c for c in mem if c.isdigit()) or 0)
        p = soma.setdefault(nome.lower(), {"nome": nome, "mb": 0, "pids": [], "protegido": nome.lower() in PROTEGIDOS})
        p["mb"] += kb / 1024
        p["pids"].append(int(pid))
    lista = sorted(soma.values(), key=lambda p: -p["mb"])
    for p in lista:
        p["mb"] = round(p["mb"])
    _cache_proc.update(t=time.time(), lista=lista)
    return lista[:n]


def resumo():
    m = _MEM(); m.dwLength = ctypes.sizeof(_MEM); k32.GlobalMemoryStatusEx(ctypes.byref(m))
    b = _BATERIA(); k32.GetSystemPowerStatus(ctypes.byref(b))
    disco = shutil.disk_usage(os.environ.get("SystemDrive", "C:") + "\\")
    bateria = None if b.BatteryFlag == -128 or b.BatteryLifePercent == -1 else {
        "pct": b.BatteryLifePercent & 0xFF, "carregando": b.ACLineStatus == 1}
    return {
        "cpu": cpu(), "nucleos": os.cpu_count(),
        "mem": {"pct": m.dwMemoryLoad, "usado_gb": round((m.ullTotalPhys - m.ullAvailPhys) / 2**30, 1), "total_gb": round(m.ullTotalPhys / 2**30, 1)},
        "disco": {"pct": round(disco.used / disco.total * 100), "livre_gb": round(disco.free / 2**30), "total_gb": round(disco.total / 2**30)},
        "bateria": bateria,
        "ligado_h": round(k32.GetTickCount64() / 3_600_000, 1),
        "processos": processos(),
    }


def encerrar(nome):
    """Fecha um programa pelo nome (todas as janelas dele). Programas do sistema são recusados."""
    nome = str(nome).strip()
    if not nome or nome.lower() in PROTEGIDOS or not nome.lower().endswith(".exe"):
        raise ValueError("esse programa é do sistema (ou inválido) e não pode ser fechado por aqui")
    r = subprocess.run(["taskkill", "/im", nome], capture_output=True, text=True, timeout=8,
                       creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    time.sleep(1.5)
    _cache_proc["t"] = 0
    vivos = [p for p in processos(50) if p["nome"].lower() == nome.lower()]
    _cache_proc["t"] = 0
    if vivos:   # não fechou pedindo com educação: força
        subprocess.run(["taskkill", "/im", nome, "/f"], capture_output=True, text=True, timeout=8,
                       creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        _cache_proc["t"] = 0
    return (r.stdout or r.stderr or "").strip()[:200]
