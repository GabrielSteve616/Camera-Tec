"""
Servidor local do "Mãos no Ar".

- Abre a página (maos_no_ar.html) em http://localhost:8770
- Na aba "Computador", a página pede para este servidor ligar o controle do PC com a mão.
  A câmera passa da página para cá; ao voltar para outra aba, ela volta para a página.

Só aceita conexões do próprio computador (127.0.0.1).
"""
import json
import os
import sys
import threading
import webbrowser
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
PORTA = 8770
sys.path.insert(0, AQUI)

import controle_mao  # noqa: E402

trava = threading.Lock()
controle = {"thread": None, "parar": None, "estado": {}}


def rodando():
    t = controle["thread"]
    return bool(t and t.is_alive())


def iniciar():
    with trava:
        if rodando():
            return
        parar = threading.Event()
        estado = {}

        def alvo():
            try:
                controle_mao.rodar(parar, estado)
            except Exception as e:  # mostra o erro na página
                estado["erro"] = str(e)
                log.exception("erro no controle do PC")

        controle.update(parar=parar, estado=estado, thread=threading.Thread(target=alvo, daemon=True))
        controle["thread"].start()


def parar():
    with trava:
        if controle["parar"]:
            controle["parar"].set()
        t = controle["thread"]
    if t:
        t.join(timeout=5)  # espera soltar a câmera


import re  # noqa: E402
import time  # noqa: E402
import urllib.parse  # noqa: E402
import colab  # noqa: E402
import registro  # noqa: E402

COLAB = colab.Colab()

log = registro.obter("servidor")
# o servidor só responde a pedidos feitos para estes nomes: bloqueia o ataque em que um site
# malicioso "aponta" o próprio domínio para 127.0.0.1 (DNS rebinding) para ler a página/API.
HOSTS_OK = {f"localhost:{PORTA}", f"127.0.0.1:{PORTA}", "localhost", "127.0.0.1"}
# só estes arquivos podem ser baixados pelo navegador (o resto — código Python, casa.json
# com o token, .git, logs — nunca sai do servidor)
ESTATICOS = re.compile(r"^/(maos_no_ar\.html|recursos/[\w.-]+\.(js|css)|vendor/(?!.*\.\.)[\w./-]+\.(js|mjs|css|wasm|task|tflite|data|json|jpg|png|woff2|gz))$")
_ultimos_logs = []

# ---- modo offline: com vendor/ baixado (baixar_offline.py), a página e os recursos são entregues com os
# endereços da internet trocados pelas cópias locais. Sem vendor/, tudo funciona como antes (pela internet).
VENDOR = os.path.join(RAIZ, "vendor")
_offline = {"mtime": None, "trocas": []}


def trocas_offline():
    caminho = os.path.join(VENDOR, "manifesto.json")
    try:
        mt = os.path.getmtime(caminho)
    except OSError:
        return []
    if mt != _offline["mtime"]:
        try:
            with open(caminho, encoding="utf-8") as f:
                todas = json.load(f).get("trocas", {})
            # só troca o que realmente foi baixado (download incompleto continua usando a internet no resto)
            ok = [(cdn, local) for cdn, local in todas.items()
                  if os.path.exists(os.path.join(RAIZ, *local.strip("/").split("/")))]
            _offline.update(mtime=mt, trocas=sorted(ok, key=lambda t: -len(t[0])))
            log.info("modo offline: %d de %d bibliotecas locais", len(ok), len(todas))
        except (OSError, ValueError) as e:
            log.warning("manifesto do modo offline com problema: %s", e)
            _offline.update(mtime=mt, trocas=[])
    return _offline["trocas"]


class Handler(SimpleHTTPRequestHandler):
    # tipos certos para módulos, WebAssembly, modelos e fontes (o Windows nem sempre conhece)
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".mjs": "text/javascript",
                      ".wasm": "application/wasm", ".task": "application/octet-stream", ".tflite": "application/octet-stream",
                      ".woff2": "font/woff2", ".gz": "application/gzip", ".json": "application/json"}

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=RAIZ, **kw)

    def _entregar_offline(self, caminho):
        """Página/recurso com os endereços da internet trocados pelos locais (modo offline)."""
        trocas = trocas_offline()
        if not trocas:
            return False
        arquivo = os.path.join(RAIZ, *caminho.strip("/").split("/"))
        try:
            with open(arquivo, encoding="utf-8") as f:
                texto = f.read()
        except OSError:
            return False
        base = "http://" + self.headers.get("Host", f"localhost:{PORTA}")
        for cdn, local in trocas:
            texto = texto.replace(cdn, base + local)
        if caminho.endswith(".html"):
            texto = texto.replace("<head>", "<head><script>window.MNA_OFFLINE = true;</script>", 1)
        corpo = texto.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", ("text/html" if caminho.endswith(".html") else "text/css" if caminho.endswith(".css") else "text/javascript") + "; charset=utf-8")
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)
        return True

    def log_message(self, *a):
        pass

    def log_error(self, formato, *args):
        log.info("http: " + formato, *args)   # 404 de ícone etc. é normal: só no arquivo, não na tela

    def end_headers(self):
        # proteção básica em todas as respostas
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        if self.path.startswith("/vendor/"):
            self.send_header("Cache-Control", "public, max-age=31536000, immutable")   # bibliotecas com versão fixa
        elif not self.path.startswith("/api/"):
            self.send_header("Cache-Control", "no-cache")   # sempre a versão nova depois de atualizar
        super().end_headers()

    def _host_ok(self):
        if (self.headers.get("Host") or "").lower() in HOSTS_OK:
            return True
        log.warning("pedido recusado: Host %r", self.headers.get("Host"))
        self.send_error(403, "Host não permitido")
        return False

    def do_HEAD(self):
        if self._host_ok():
            super().do_HEAD()

    def responder(self, dados):
        corpo = json.dumps(dados).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def list_directory(self, path):
        self.send_error(404)   # não mostra a lista de arquivos

    def do_GET(self):
        if not self._host_ok():
            return
        caminho, _, consulta = self.path.partition("?")
        if caminho in ("/", "/index.html"):
            self.path = "/maos_no_ar.html" + ("?" + consulta if consulta else "")
            caminho = "/maos_no_ar.html"
        if not caminho.startswith("/api/") and not ESTATICOS.match(caminho):
            return self.send_error(404)
        if (caminho == "/maos_no_ar.html" or caminho.startswith("/recursos/")) and self._entregar_offline(caminho):
            return
        if self.path.startswith("/api/pc/status"):
            return self.responder({"rodando": rodando(), **controle["estado"]})
        if self.path.startswith("/api/pc/config"):
            return self.responder(controle_mao.ler_config())
        if self.path.startswith("/api/acoes"):
            import acoes
            return self.responder(acoes.listar())
        if self.path.startswith("/api/sistema"):
            import sistema
            return self.responder(sistema.resumo())
        if self.path.startswith("/api/perfis"):
            import perfis
            return self.responder(perfis.listar())
        if caminho == "/api/colab/estado":
            return self.responder(COLAB.estado())
        if caminho == "/api/colab/eventos":
            args = dict(p.split("=", 1) for p in consulta.split("&") if "=" in p)
            try:
                return self.responder(COLAB.eventos(int(args.get("desde", "0")), urllib.parse.unquote(args.get("quem", ""))))
            except ValueError as e:
                return self.responder({"erro": str(e)})
        if self.path.startswith("/api/casa"):
            import casa
            try:
                return self.responder(casa.listar())
            except (ValueError, KeyError, OSError) as e:
                return self.responder({"configurado": False, "dispositivos": [], "ajuda": "casa.json com erro: " + str(e)[:120]})
        return super().do_GET()

    def do_POST(self):
        if not self._host_ok():
            return
        # cabeçalho próprio: outros sites não conseguem enviar (o navegador bloqueia sem CORS)
        if self.headers.get("X-Maos-No-Ar") != "1":
            return self.send_error(403)
        if self.path == "/api/log":
            # erros da página: vão para logs/maos.log (no máximo 30 por minuto)
            agora = time.time()
            _ultimos_logs[:] = [t for t in _ultimos_logs if agora - t < 60]
            if len(_ultimos_logs) < 30:
                _ultimos_logs.append(agora)
                try:
                    n = min(int(self.headers.get("Content-Length", 0)), 4096)
                    p = json.loads(self.rfile.read(n) or b"{}")
                    log.error("página: %s | %s", str(p.get("msg", ""))[:500], str(p.get("onde", ""))[:300])
                except (ValueError, TypeError):
                    pass
            return self.responder({"ok": True})
        if self.path == "/api/pc/start":
            iniciar()
            return self.responder({"rodando": True})
        if self.path == "/api/analisar":
            try:
                n = int(self.headers.get("Content-Length", 0))
                if n > 12_000_000:
                    return self.send_error(413)
                pedido = json.loads(self.rfile.read(n) or b"{}")
            except (ValueError, TypeError):
                return self.send_error(400)
            # qual IA usar: "chatgpt" (padrão) ou "claude"
            ia = pedido.get("ia") if pedido.get("ia") in ("chatgpt", "claude") else controle_mao.ler_config().get("ia", "chatgpt")
            try:  # carrega só quando usar (os pacotes das IAs são opcionais)
                if ia == "claude":
                    import analise_ia as modulo
                else:
                    import analise_gpt as modulo
            except ImportError:
                pacote = "anthropic" if ia == "claude" else "openai"
                return self.responder({"erro": f"Falta o pacote da IA. Rode: pip install {pacote} (no ambiente .maos-venv)."})
            try:
                resultado = modulo.analisar(pedido.get("imagem", ""), str(pedido.get("contexto", "")))
            except Exception as e:  # nunca derruba o servidor por causa da análise
                log.exception("falha na análise com IA")
                resultado = {"erro": "Falha inesperada na análise: " + str(e)[:160]}
            return self.responder(resultado)
        if self.path == "/api/pc/config":
            try:
                n = min(int(self.headers.get("Content-Length", 0)), 4096)
                novo = json.loads(self.rfile.read(n) or b"{}")
                cfg = controle_mao.ler_config()
                for k in controle_mao.CONFIG_PADRAO:
                    if k not in novo:
                        continue
                    if k == "clique":
                        if novo[k] not in controle_mao.TIPOS_CLIQUE:
                            raise ValueError("tipo de clique inválido")
                        cfg[k] = novo[k]
                    elif k == "ia":
                        if novo[k] not in ("chatgpt", "claude"):
                            raise ValueError("IA inválida")
                        cfg[k] = novo[k]
                    elif k == "perfis":
                        if not isinstance(novo[k], bool):
                            raise ValueError("perfis: true ou false")
                        cfg[k] = novo[k]
                    else:
                        cfg[k] = float(novo[k])
                with open(controle_mao.CONFIG_PATH, "w", encoding="utf-8") as f:
                    json.dump(cfg, f, indent=2)
                return self.responder(cfg)
            except (ValueError, TypeError):
                return self.send_error(400)
        if self.path in ("/api/encerrar", "/api/casa/acao"):
            # fechar programa (monitor do sistema) / ligar-desligar aparelho (casa inteligente)
            try:
                n = min(int(self.headers.get("Content-Length", 0)), 2048)
                pedido = json.loads(self.rfile.read(n) or b"{}")
                if self.path == "/api/encerrar":
                    import sistema
                    feito = sistema.encerrar(pedido.get("nome", ""))
                else:
                    import casa
                    feito = casa.agir(pedido.get("nome", ""), pedido.get("acao", ""))
                return self.responder({"ok": True, "feito": feito})
            except (ValueError, TypeError, KeyError, OSError) as e:
                return self.responder({"ok": False, "erro": str(e)})
        if self.path in ("/api/acao", "/api/digitar"):
            # gestos personalizados / voz / teclado no ar: só ações da lista fechada em acoes.py
            try:
                n = min(int(self.headers.get("Content-Length", 0)), 4096)
                pedido = json.loads(self.rfile.read(n) or b"{}")
                import acoes
                if self.path == "/api/acao":
                    feito = acoes.executar(str(pedido.get("acao", "")), pedido.get("vezes", 1))
                else:
                    feito = acoes.digitar(pedido.get("texto", ""))
                return self.responder({"ok": True, "feito": feito})
            except (ValueError, TypeError) as e:
                return self.responder({"ok": False, "erro": str(e)})
        if self.path.startswith("/api/colab/"):
            # modo colaborativo (colab.py): criar sala, entrar, sair, mandar eventos
            try:
                n = int(self.headers.get("Content-Length", 0))
                if n > 80_000:
                    return self.send_error(413)
                p = json.loads(self.rfile.read(n) or b"{}")
                if self.path == "/api/colab/criar":
                    return self.responder(COLAB.criar())
                if self.path == "/api/colab/sair":
                    return self.responder(COLAB.sair())
                if self.path == "/api/colab/entrar":
                    return self.responder(COLAB.entrar(p.get("endereco", ""), p.get("codigo", "")))
                if self.path == "/api/colab/enviar":
                    return self.responder(COLAB.enviar(p.get("de", "?"), p.get("tipo", ""), p.get("dados")))
            except (ValueError, TypeError) as e:
                return self.responder({"erro": str(e)})
            except OSError as e:   # porta da sala ocupada etc.
                log.warning("modo colaborativo: %s", e)
                return self.responder({"erro": "não deu para abrir a sala nesta rede: " + str(e)[:120]})
            return self.send_error(404)
        if self.path == "/api/pc/stop":
            parar()
            return self.responder({"rodando": rodando()})
        self.send_error(404)


class Servidor(ThreadingHTTPServer):
    allow_reuse_address = False   # no Windows, isso impede dois programas na mesma porta


def main():
    url = f"http://localhost:{PORTA}/"
    try:
        srv = Servidor(("127.0.0.1", PORTA), Handler)
    except OSError:
        print("O Mãos no Ar já está aberto — abrindo a página dele.")
        print("Para usar uma versão nova, feche a outra janela preta e abra de novo.")
        if "--sem-navegador" not in sys.argv:
            webbrowser.open(url)
        return
    log.info("servidor iniciado em %s%s", url, " (modo aplicativo)" if "--bandeja" in sys.argv else "")
    if "--sem-navegador" not in sys.argv:
        webbrowser.open(url)
    if "--bandeja" in sys.argv:
        # modo aplicativo: servidor numa thread, ícone perto do relógio na principal ("Sair" encerra tudo)
        try:
            import bandeja
            threading.Thread(target=srv.serve_forever, daemon=True).start()
            bandeja.rodar(url, srv.shutdown)
            parar()
            COLAB.sair()
            return
        except ImportError:
            log.warning("pystray não instalado: rodando sem o ícone da bandeja")
    print(f"Mãos no Ar rodando em {url}  (feche esta janela para encerrar)")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        parar()
        COLAB.sair()


if __name__ == "__main__":
    main()
