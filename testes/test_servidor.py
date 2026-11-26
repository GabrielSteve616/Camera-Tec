"""Testes do servidor local: segurança (arquivos, Host, cabeçalho), ações, sistema, casa e configuração.
Nada é executado de verdade no PC: as ações perigosas são testadas só pela recusa."""
import http.client
import json
import os
import sys
import threading
import unittest

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "controle_pc"))
import acoes  # noqa: E402
import casa  # noqa: E402
import servidor  # noqa: E402
import sistema  # noqa: E402

PORTA = 8779


class TestServidor(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        servidor.HOSTS_OK = {f"localhost:{PORTA}", f"127.0.0.1:{PORTA}"}
        cls.srv = servidor.Servidor(("127.0.0.1", PORTA), servidor.Handler)
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        cls.srv.server_close()

    def pedir(self, metodo, caminho, host=None, cab=None, corpo=None):
        con = http.client.HTTPConnection("127.0.0.1", PORTA, timeout=10)
        con.request(metodo, caminho, body=corpo, headers={"Host": host or f"localhost:{PORTA}", **(cab or {})})
        r = con.getresponse()
        dados = r.read()
        con.close()
        return r, dados

    # ---- arquivos ----
    def test_pagina_e_recursos_abrem(self):
        for c in ("/", "/maos_no_ar.html", "/recursos/recursos.js", "/recursos/recursos.css"):
            self.assertEqual(self.pedir("GET", c)[0].status, 200, c)

    def test_arquivos_internos_nao_saem(self):
        for c in ("/controle_pc/servidor.py", "/controle_pc/config.json", "/controle_pc/casa.exemplo.json",
                  "/.git/config", "/logs/maos.log", "/recursos/../controle_pc/casa.py", "/recursos/", "/testes/test_servidor.py"):
            self.assertEqual(self.pedir("GET", c)[0].status, 404, c)

    def test_outro_host_e_recusado(self):
        self.assertEqual(self.pedir("GET", "/", host="site-malicioso.com")[0].status, 403)
        self.assertEqual(self.pedir("GET", "/api/sistema", host="evil.test")[0].status, 403)

    def test_cabecalhos_de_protecao(self):
        r, _ = self.pedir("GET", "/")
        self.assertEqual(r.getheader("X-Content-Type-Options"), "nosniff")
        self.assertEqual(r.getheader("X-Frame-Options"), "DENY")

    # ---- API ----
    def test_post_sem_cabecalho_proprio_e_recusado(self):
        self.assertEqual(self.pedir("POST", "/api/acao", corpo=b"{}")[0].status, 403)

    def test_acao_fora_da_lista_e_recusada(self):
        r, dados = self.pedir("POST", "/api/acao", cab={"X-Maos-No-Ar": "1"}, corpo=json.dumps({"acao": "format c:"}).encode())
        self.assertEqual(r.status, 200)
        self.assertFalse(json.loads(dados)["ok"])

    def test_config_invalida_e_recusada(self):
        r, _ = self.pedir("POST", "/api/pc/config", cab={"X-Maos-No-Ar": "1"}, corpo=json.dumps({"clique": "virus"}).encode())
        self.assertEqual(r.status, 400)

    def test_modo_offline_troca_enderecos(self):
        if not servidor.trocas_offline():
            self.skipTest("modo offline não baixado neste PC (vendor/)")
        _, html = self.pedir("GET", "/")
        html = html.decode("utf-8")
        self.assertIn("window.MNA_OFFLINE = true", html)
        self.assertIn(f"http://localhost:{PORTA}/vendor/three/build/three.module.js", html)
        self.assertNotIn("cdn.jsdelivr.net/npm/three@", html)
        r, _ = self.pedir("GET", "/vendor/mediapipe/wasm/vision_wasm_internal.wasm")
        self.assertEqual(r.status, 200)
        self.assertEqual(r.getheader("Content-Type"), "application/wasm")
        self.assertEqual(self.pedir("GET", "/vendor/../controle_pc/casa.exemplo.json")[0].status, 404)

    def test_status_e_sistema(self):
        self.assertIn("rodando", json.loads(self.pedir("GET", "/api/pc/status")[1]))
        s = json.loads(self.pedir("GET", "/api/sistema")[1])
        for k in ("cpu", "mem", "disco", "processos"):
            self.assertIn(k, s)


class TestModulos(unittest.TestCase):
    def test_lista_de_acoes_fechada(self):
        ids = {a["id"] for a in acoes.listar()}
        self.assertIn("play_pause", ids)
        with self.assertRaises(ValueError):
            acoes.executar("rm -rf /")

    def test_digitacao_unicode(self):
        self.assertEqual(acoes._utf16("ã"), [227])
        self.assertEqual(len(acoes._utf16("😀")), 2)

    def test_programas_do_sistema_protegidos(self):
        for nome in ("explorer.exe", "svchost.exe", "csrss.exe", "python.exe", "naoexe"):
            with self.assertRaises(ValueError):
                sistema.encerrar(nome)

    def test_casa_sem_configuracao(self):
        if os.path.exists(casa.CAMINHO):
            self.skipTest("casa.json existe neste PC")
        self.assertFalse(casa.listar()["configurado"])
        with self.assertRaises(ValueError):
            casa.agir("luz", "ligar")


if __name__ == "__main__":
    unittest.main()
