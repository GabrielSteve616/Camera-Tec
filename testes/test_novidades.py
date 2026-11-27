"""Testes da versão 2.2: gestos por programa (perfis.py), modo colaborativo (colab.py), bandeja e atalhos."""
import http.client
import json
import os
import sys
import tempfile
import threading
import unittest
from unittest import mock

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "controle_pc"))
import colab  # noqa: E402
import perfis  # noqa: E402
import servidor  # noqa: E402


class TestPerfis(unittest.TestCase):
    def test_programas_conhecidos(self):
        self.assertEqual(perfis.escolher("POWERPNT.EXE", "Apresentação1 - PowerPoint"), "powerpoint")
        self.assertEqual(perfis.escolher("Spotify.exe", "Spotify Premium"), "spotify")
        self.assertEqual(perfis.escolher("vlc.exe", "filme.mp4 - VLC"), "video")
        self.assertEqual(perfis.escolher("EXCEL.EXE", "Pasta1 - Excel"), "excel")

    def test_sites_so_dentro_do_navegador(self):
        self.assertEqual(perfis.escolher("chrome.exe", "Música boa - YouTube - Google Chrome"), "youtube")
        self.assertEqual(perfis.escolher("msedge.exe", "contrato.pdf - Microsoft Edge"), "pdf")
        self.assertEqual(perfis.escolher("chrome.exe", "Google - Google Chrome"), "navegador")
        # "YouTube" no título do Bloco de Notas não muda nada
        self.assertIsNone(perfis.escolher("notepad.exe", "links do youtube.txt - Bloco de Notas"))

    def test_acoes_e_padrao(self):
        self.assertEqual(perfis.acao("powerpoint", "deslizar_dir")[0], ("right",))
        self.assertEqual(perfis.acao("spotify", "joinha")[0], ("playpause",))      # sem ação própria: padrão
        self.assertEqual(perfis.acao(None, "deslizar_esq")[0], ("ctrl", "shift", "tab"))

    def test_so_teclas_da_lista(self):
        for p in perfis.PERFIS.values():
            for teclas, _ in p["acoes"].values():
                self.assertTrue(all(t in perfis.TECLAS_OK for t in teclas), teclas)
        for teclas, _ in perfis.PADRAO.values():
            self.assertTrue(all(t in perfis.TECLAS_OK for t in teclas), teclas)

    def test_detector_nao_consulta_toda_hora(self):
        chamadas = []
        d = perfis.Detector(intervalo=10, ler=lambda: chamadas.append(1) or {"exe": "powerpnt.exe", "titulo": ""})
        for _ in range(50):
            self.assertEqual(d.atual(), "powerpoint")
        self.assertEqual(len(chamadas), 1)
        self.assertIn("slide", d.descricao())

    def test_controle_usa_o_perfil(self):
        import controle_mao
        ctl = controle_mao.Controle()
        ctl.perfis = perfis.Detector(ler=lambda: {"exe": "powerpnt.exe", "titulo": ""})
        with mock.patch.object(controle_mao.pyautogui, "press") as press, mock.patch.object(controle_mao.pyautogui, "hotkey") as hotkey:
            ctl.gesto_do_programa("deslizar_dir")
            press.assert_called_once_with("right")
            ctl.perfis = perfis.Detector(ler=lambda: {"exe": "notepad.exe", "titulo": ""})
            ctl.gesto_do_programa("deslizar_dir")
            hotkey.assert_called_once_with("ctrl", "tab")


class TestSala(unittest.TestCase):
    def test_fila_de_eventos(self):
        s = colab.Sala("123456")
        s.publicar("ana#1", "traco", {"pts": [[0.1, 0.2]]})
        s.publicar("bia#2", "3d", {"q": [0, 0, 0, 1]})
        r = s.ler(1, "bia#2")
        self.assertEqual([e["tipo"] for e in r["eventos"]], ["3d"])
        self.assertEqual(r["seq"], 2)
        self.assertEqual(r["pessoas"], ["ana#1", "bia#2"])

    def test_limites(self):
        s = colab.Sala()
        self.assertEqual(len(s.codigo), 6)
        with self.assertRaises(ValueError):
            s.publicar("x", "traco", {"pts": "a" * (colab.MAX_EVENTO + 10)})
        for i in range(colab.MAX_PESSOAS):
            s.publicar(f"p{i}", "oi", {})
        with self.assertRaises(ValueError):
            s.publicar("mais-um", "oi", {})
        for _ in range(colab.MAX_EVENTOS + 50):
            s.publicar("p0", "maos", {})
        self.assertLessEqual(len(s.eventos), colab.MAX_EVENTOS)

    def test_so_rede_local(self):
        for ip in ("192.168.0.12", "10.0.0.5", "172.20.1.1"):
            self.assertTrue(colab.rede_local(ip), ip)
        for ip in ("8.8.8.8", "127.0.0.1", "169.254.1.1", "exemplo.com", "", "192.168.0.1:80"):
            self.assertFalse(colab.rede_local(ip), ip)
        c = colab.Colab(porta=8782)
        with self.assertRaises(ValueError):
            c.entrar("8.8.8.8", "123456")         # nunca manda nada para a internet
        with self.assertRaises(ValueError):
            c.entrar("192.168.0.12", "12ab")       # código inválido nem tenta conectar


PORTA_APP, PORTA_SALA = 8783, 8784


class TestColabPelaRede(unittest.TestCase):
    """Dono e convidado de verdade (os dois neste PC: o teste libera 127.0.0.1 como se fosse a rede local)."""

    @classmethod
    def setUpClass(cls):
        servidor.HOSTS_OK = {f"localhost:{PORTA_APP}", f"127.0.0.1:{PORTA_APP}"}
        servidor.COLAB = colab.Colab(porta=PORTA_SALA)
        cls.srv = servidor.Servidor(("127.0.0.1", PORTA_APP), servidor.Handler)
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        servidor.COLAB.sair()
        cls.srv.shutdown()
        cls.srv.server_close()

    def pedir(self, metodo, caminho, corpo=None, porta=PORTA_APP, cab=None):
        con = http.client.HTTPConnection("127.0.0.1", porta, timeout=10)
        h = {"Host": f"localhost:{porta}", "X-Maos-No-Ar": "1", "Content-Type": "application/json", **(cab or {})}
        con.request(metodo, caminho, body=json.dumps(corpo) if corpo is not None else None, headers=h)
        r = con.getresponse()
        dados = json.loads(r.read() or b"{}")
        con.close()
        return r.status, dados

    def test_fluxo_completo(self):
        _, sala = self.pedir("POST", "/api/colab/criar", {})
        self.assertEqual(sala["papel"], "dono")
        codigo = sala["codigo"]
        self.pedir("POST", "/api/colab/enviar", {"de": "dono#1", "tipo": "forma", "dados": {"nome": "cubo"}})

        # a porta da sala recusa sem o código / com código errado, e não entrega nada além dos eventos
        st, _ = self.pedir("GET", "/sala/eventos?desde=0", porta=PORTA_SALA)
        self.assertEqual(st, 403)
        st, _ = self.pedir("GET", "/sala/eventos?desde=0", porta=PORTA_SALA, cab={"X-Sala": "000000" if codigo != "000000" else "111111"})
        self.assertEqual(st, 403)
        st, _ = self.pedir("GET", "/maos_no_ar.html", porta=PORTA_SALA, cab={"X-Sala": codigo})
        self.assertEqual(st, 404)

        # convidado (outro "PC"): entra pelo próprio servidor local, que repassa para a sala
        convidado = colab.Colab(porta=PORTA_SALA)
        with mock.patch.object(colab, "rede_local", lambda ip: ip == "127.0.0.1"):
            convidado.entrar("127.0.0.1", codigo)
        self.assertEqual(convidado.estado()["papel"], "convidado")
        r = convidado.eventos(0, "bia#2")
        self.assertEqual(r["eventos"][0]["dados"], {"nome": "cubo"})
        convidado.enviar("bia#2", "traco", {"pts": [[0.1, 0.1], [0.5, 0.5]]})
        _, r = self.pedir("GET", f"/api/colab/eventos?desde={r['seq']}&quem=dono%231")
        self.assertEqual(r["eventos"][-1]["tipo"], "traco")
        self.assertIn("bia#2", r["pessoas"])

        # dono fecha: o convidado recebe erro (a página dele avisa que a sala caiu)
        self.pedir("POST", "/api/colab/sair", {})
        with self.assertRaises(ValueError):
            convidado.eventos(0, "bia#2")

    def test_codigo_errado_bloqueia_depois_de_muitas_tentativas(self):
        _, sala = self.pedir("POST", "/api/colab/criar", {})
        errado = "000000" if sala["codigo"] != "000000" else "111111"
        for _ in range(colab.TENTATIVAS):
            self.assertEqual(self.pedir("GET", "/sala/eventos", porta=PORTA_SALA, cab={"X-Sala": errado})[0], 403)
        # agora nem o código certo passa por 1 minuto (força bruta não compensa)
        self.assertEqual(self.pedir("GET", "/sala/eventos", porta=PORTA_SALA, cab={"X-Sala": sala["codigo"]})[0], 429)
        self.pedir("POST", "/api/colab/sair", {})

    def test_perfis_e_config(self):
        st, lista = self.pedir("GET", "/api/perfis")
        self.assertEqual(st, 200)
        self.assertIn("powerpoint", [p["id"] for p in lista])
        con = http.client.HTTPConnection("127.0.0.1", PORTA_APP, timeout=10)
        con.request("POST", "/api/pc/config", body=json.dumps({"perfis": "sim"}),
                    headers={"Host": f"localhost:{PORTA_APP}", "X-Maos-No-Ar": "1"})
        self.assertEqual(con.getresponse().status, 400)    # só true/false
        con.close()


class TestBandejaEAtalhos(unittest.TestCase):
    def test_icone_e_comando(self):
        import bandeja
        img = bandeja.desenhar_icone(64)
        self.assertEqual(img.size, (64, 64))
        cmd = bandeja.comando_iniciar()
        self.assertIn("servidor.py", cmd)
        self.assertIn("--bandeja", cmd)

    @unittest.skipUnless(os.name == "nt", "atalhos são do Windows")
    def test_cria_atalho_numa_pasta(self):
        import atalhos
        with tempfile.TemporaryDirectory() as pasta:
            feitos = atalhos.criar([pasta])
            self.assertTrue(os.path.exists(feitos[0]))
            self.assertTrue(feitos[0].endswith(".lnk"))


if __name__ == "__main__":
    unittest.main()
