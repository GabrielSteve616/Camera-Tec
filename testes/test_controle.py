"""Testes do controle do PC: gestos, filtro do cursor e leitor da câmera (sem câmera e sem mexer no mouse)."""
import os
import sys
import time
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "controle_pc"))
import numpy as np  # noqa: E402

import controle_mao as c  # noqa: E402


class P:
    def __init__(self, x, y):
        self.x, self.y = x, y


def mao_joinha():
    # pulso embaixo, polegar apontando para cima, dedos dobrados
    return [P(0.5, 0.8)] + [P(0.45, 0.7), P(0.42, 0.6), P(0.41, 0.5), P(0.40, 0.4)] + [P(0.5 + 0.02 * i, 0.62) for i in range(16)]


class TestGestos(unittest.TestCase):
    def test_joinha_vira_midia(self):
        self.assertTrue(c.joinha(mao_joinha()))
        self.assertEqual(c.classificar([True, False, False, False, False], 9, 9, False, mao_joinha()), "midia")

    def test_chifres_viram_volume(self):
        self.assertEqual(c.classificar([False, True, False, False, True], 9, 9, False, mao_joinha()), "volume")

    def test_punho_sem_polegar_para_cima(self):
        mao = [P(0.5, 0.8)] + [P(0.5, 0.7)] * 20
        self.assertEqual(c.classificar([False, False, False, False, False], 9, 9, False, mao), "punho")

    def test_pinca_vira_modo_mouse(self):
        self.assertEqual(c.classificar([True, True, True, True, True], 0.1, 9), "apontar")

    def test_mao_aberta_troca_janelas(self):
        self.assertEqual(c.classificar([True, True, True, True, True], 9, 9), "janelas")

    def test_pausa(self):
        self.assertEqual(c.classificar([True, False, False, False, True], 9, 9), "pausa")


class TestFiltro(unittest.TestCase):
    def test_parado_fica_firme_e_movimento_acompanha(self):
        f, t = c.FiltroEuro(), 0.0
        rng = np.random.default_rng(1)
        saidas = []
        for _ in range(60):           # parado com tremido de ±3 px
            t += 1 / 30
            saidas.append(f(500 + rng.uniform(-3, 3), t))
        self.assertLess(np.std(saidas[20:]), 2.0)
        for i in range(20):           # andando 20 px por quadro
            t += 1 / 30
            y = f(500 + 20 * (i + 1), t)
        self.assertGreater(y, 500 + 20 * 20 - 60)   # atraso pequeno: menos de 3 quadros


class CapFalsa:
    def __init__(self, n_ok, atraso):
        self.n, self.n_ok, self.atraso = 0, n_ok, atraso

    def read(self):
        time.sleep(self.atraso)
        self.n += 1
        return (self.n <= self.n_ok, np.full((4, 4, 3), self.n, np.uint8) if self.n <= self.n_ok else None)


class TestLeitorCamera(unittest.TestCase):
    def test_sempre_o_quadro_mais_novo(self):
        leitor = c.LeitorCamera(CapFalsa(10**6, 1 / 30))
        vistos = []
        for _ in range(4):
            vistos.append(int(leitor.ler()[0, 0, 0]))
            time.sleep(0.1)
        leitor.fechar()
        self.assertTrue(all(b - a >= 2 for a, b in zip(vistos, vistos[1:])), vistos)

    def test_camera_que_cai_e_detectada(self):
        leitor = c.LeitorCamera(CapFalsa(2, 0.001))
        resultados = [leitor.ler(1.5) is not None for _ in range(5)]
        leitor.fechar()
        self.assertFalse(leitor.ok)
        self.assertFalse(resultados[-1])


if __name__ == "__main__":
    unittest.main()
