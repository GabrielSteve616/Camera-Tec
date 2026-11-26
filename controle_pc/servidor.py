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
import registro  # noqa: E402

log = registro.obter("servidor")
# o servidor só responde a pedidos feitos para estes nomes: bloqueia o ataque em que um site
# malicioso "aponta" o próprio domínio para 127.0.0.1 (DNS rebinding) para ler a página/API.
HOSTS_OK = {f"localhost:{PORTA}", f"127.0.0.1:{PORTA}", "localhost", "127.0.0.1"}
# só estes arquivos podem ser baixados pelo navegador (o resto — código Python, casa.json
# com o token, .git, logs — nunca sai do servidor)
ESTATICOS = re.compile(r"^/(maos_no_ar\.html|recursos/[\w.-]+\.(js|css)|vendor/[\w./-]+\.(js|mjs|css|wasm|task|tflite|data|json|jpg|png|traineddata\.gz))$")
_ultimos_logs = []


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=RAIZ, **kw)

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
        if not self.path.startswith("/api/"):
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
    print(f"Mãos no Ar rodando em {url}  (feche esta janela para encerrar)")
    if "--sem-navegador" not in sys.argv:
        webbrowser.open(url)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        parar()


if __name__ == "__main__":
    main()
