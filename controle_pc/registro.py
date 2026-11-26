"""
Registro (log) do Mãos no Ar: erros do servidor, do controle do PC e da página vão para
logs/maos.log (até 3 arquivos de 1 MB, os mais velhos são apagados sozinhos).
Ajuda a descobrir o que aconteceu quando algo falha no computador de alguém.
"""
import logging
import os
from logging.handlers import RotatingFileHandler

PASTA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "logs")


def obter(nome="maos"):
    log = logging.getLogger(nome)
    if log.handlers:
        return log
    log.setLevel(logging.INFO)
    try:
        os.makedirs(PASTA, exist_ok=True)
        arq = RotatingFileHandler(os.path.join(PASTA, "maos.log"), maxBytes=1_000_000, backupCount=3, encoding="utf-8")
        arq.setFormatter(logging.Formatter("%(asctime)s %(levelname)-7s [%(name)s] %(message)s"))
        log.addHandler(arq)
    except OSError:
        pass   # sem permissão para gravar: segue só no console
    tela = logging.StreamHandler()
    tela.setLevel(logging.WARNING)
    tela.setFormatter(logging.Formatter("%(levelname)s: %(message)s"))
    log.addHandler(tela)
    log.propagate = False
    return log
