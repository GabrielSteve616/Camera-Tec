"""
Modo colaborativo: duas (ou mais) pessoas, cada uma no seu PC da mesma rede, mexendo no mesmo
objeto 3D ou desenho ao mesmo tempo.

Como funciona (e por que é seguro):
- Cada PC continua abrindo o app em http://localhost (a câmera só funciona assim no navegador).
- Quem cria a sala liga uma porta SÓ PARA A SALA (8771) na rede local. Ela não entrega a página,
  arquivos nem a API do PC: só recebe e devolve "eventos" (girou o objeto, desenhou um traço...).
- Para entrar é preciso o código de 6 números da sala. Errou muitas vezes, aquele endereço fica bloqueado.
- Quem entra numa sala não abre porta nenhuma: o servidor local dele repassa os eventos para a sala
  (e só para endereços da rede local — nunca para a internet).
- A sala fecha quando quem criou fecha (ou depois de 6 horas).
"""
import ipaddress
import json
import secrets
import socket
import threading
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORTA_SALA = 8771
MAX_EVENTOS = 600          # eventos guardados (os mais antigos saem)
MAX_EVENTO = 64 * 1024     # bytes por evento (um traço grande cabe com folga)
MAX_PESSOAS = 8
DURACAO = 6 * 3600
TENTATIVAS = 10            # códigos errados por minuto antes de bloquear o endereço


class Sala:
    """Fila de eventos da sala (vive no PC de quem criou)."""

    def __init__(self, codigo=None):
        self.codigo = codigo or f"{secrets.randbelow(10**6):06d}"
        self.criada = time.time()
        self.eventos = []          # (seq, dict)
        self.seq = 0
        self.pessoas = {}          # nome -> último contato
        self.trava = threading.Lock()

    def expirou(self):
        return time.time() - self.criada > DURACAO

    def publicar(self, de, tipo, dados):
        de, tipo = str(de)[:40], str(tipo)[:30]
        corpo = json.dumps(dados)
        if len(corpo) > MAX_EVENTO:
            raise ValueError("evento grande demais")
        with self.trava:
            if de not in self.pessoas and len(self.pessoas) >= MAX_PESSOAS:
                raise ValueError("sala cheia")
            self.pessoas[de] = time.time()
            self.seq += 1
            self.eventos.append((self.seq, {"seq": self.seq, "de": de, "tipo": tipo, "dados": dados, "t": time.time()}))
            del self.eventos[:-MAX_EVENTOS]
            return self.seq

    def ler(self, desde, quem=None):
        with self.trava:
            if quem:
                self.pessoas[str(quem)[:40]] = time.time()
            agora = time.time()
            for k in [k for k, t in self.pessoas.items() if agora - t > 15]:
                del self.pessoas[k]          # sumiu há 15 s: saiu da sala
            novos = [e for s, e in self.eventos if s > desde]
            return {"seq": self.seq, "eventos": novos[-200:], "pessoas": sorted(self.pessoas)}


def rede_local(ip):
    """Só endereços de rede de casa/escritório (192.168.x, 10.x, 172.16-31.x)."""
    try:
        a = ipaddress.ip_address(ip)
    except ValueError:
        return False
    return a.version == 4 and a.is_private and not a.is_loopback and not a.is_link_local


def meus_enderecos():
    ips = set()
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ips.add(info[4][0])
    except OSError:
        pass
    try:   # descobre o IP "de saída" sem mandar nada (UDP não conecta de verdade)
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ips.add(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    return sorted(ip for ip in ips if rede_local(ip))


class _HandlerSala(BaseHTTPRequestHandler):
    """A porta da rede: só /sala/eventos (GET) e /sala/enviar (POST), com o código da sala."""
    sala = None
    falhas = {}        # ip -> [tempos de código errado]
    trava = threading.Lock()

    def log_message(self, *a):
        pass

    def _json(self, codigo, dados):
        corpo = json.dumps(dados).encode()
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def _liberado(self):
        ip = self.client_address[0]
        sala = type(self).sala
        if sala is None or sala.expirou():
            self._json(410, {"erro": "a sala foi fechada"})
            return False
        agora = time.time()
        with self.trava:
            erros = [t for t in self.falhas.get(ip, []) if agora - t < 60]
            self.falhas[ip] = erros
            if len(erros) >= TENTATIVAS:
                self._json(429, {"erro": "muitas tentativas — espere 1 minuto"})
                return False
        if not secrets.compare_digest(self.headers.get("X-Sala", ""), sala.codigo):
            with self.trava:
                self.falhas.setdefault(ip, []).append(agora)
            self._json(403, {"erro": "código da sala errado"})
            return False
        return True

    def do_GET(self):
        caminho, _, consulta = self.path.partition("?")
        if caminho != "/sala/eventos":
            return self._json(404, {"erro": "não existe"})
        if not self._liberado():
            return
        args = dict(p.split("=", 1) for p in consulta.split("&") if "=" in p)
        try:
            desde = int(args.get("desde", "0"))
        except ValueError:
            desde = 0
        self._json(200, type(self).sala.ler(desde, urllib.request.unquote(args.get("quem", ""))))

    def do_POST(self):
        if self.path != "/sala/enviar":
            return self._json(404, {"erro": "não existe"})
        if not self._liberado():
            return
        try:
            n = int(self.headers.get("Content-Length", 0))
            if n > MAX_EVENTO + 1024:
                return self._json(413, {"erro": "grande demais"})
            p = json.loads(self.rfile.read(n) or b"{}")
            seq = type(self).sala.publicar(p.get("de", "?"), p.get("tipo", ""), p.get("dados"))
            return self._json(200, {"ok": True, "seq": seq})
        except (ValueError, TypeError) as e:
            return self._json(400, {"erro": str(e)})


class Colab:
    """Estado do modo colaborativo deste PC: dono de uma sala, convidado numa sala, ou nada."""

    def __init__(self, porta=PORTA_SALA):
        self.porta = porta
        self.sala = None            # sala que este PC criou
        self.srv = None
        self.remoto = None          # (endereco, codigo) da sala em que este PC entrou
        self.trava = threading.Lock()

    # ---- criar / fechar ----
    def criar(self):
        with self.trava:
            if self.sala and not self.sala.expirou():
                return self.estado()
            self._fechar()
            sala = Sala()
            handler = type("HandlerSala", (_HandlerSala,), {"sala": sala, "falhas": {}})
            # escuta em todas as placas de rede (o Windows pode perguntar se libera no firewall: "redes privadas")
            self.srv = ThreadingHTTPServer(("0.0.0.0", self.porta), handler)
            self.srv.daemon_threads = True
            threading.Thread(target=self.srv.serve_forever, daemon=True).start()
            self.sala, self.remoto = sala, None
            return self.estado()

    def _fechar(self):
        if self.srv:
            self.srv.shutdown()
            self.srv.server_close()
        self.srv, self.sala = None, None

    def sair(self):
        with self.trava:
            self._fechar()
            self.remoto = None
        return self.estado()

    # ---- entrar na sala de outro PC ----
    def entrar(self, endereco, codigo):
        endereco = str(endereco).strip().split(":")[0]
        codigo = str(codigo).strip()
        if not rede_local(endereco):
            raise ValueError("use o endereço da rede local que aparece no outro PC (ex.: 192.168.0.12)")
        if not (codigo.isdigit() and len(codigo) == 6):
            raise ValueError("o código da sala tem 6 números")
        r = self._remoto("GET", "/sala/eventos?desde=0", None, (endereco, codigo))   # testa antes de guardar
        with self.trava:
            self._fechar()
            self.remoto = (endereco, codigo)
        return {**self.estado(), "seq": r.get("seq", 0)}

    def _remoto(self, metodo, caminho, corpo, alvo=None):
        endereco, codigo = alvo or self.remoto
        req = urllib.request.Request(f"http://{endereco}:{self.porta}{caminho}", method=metodo,
                                     data=json.dumps(corpo).encode() if corpo is not None else None,
                                     headers={"X-Sala": codigo, "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=3) as r:
                return json.loads(r.read() or b"{}")
        except urllib.error.HTTPError as e:
            try:
                msg = json.loads(e.read()).get("erro")
            except ValueError:
                msg = None
            raise ValueError(msg or f"a sala respondeu {e.code}") from None
        except (urllib.error.URLError, OSError):
            raise ValueError("não achei a sala nesse endereço (mesma rede? o outro PC liberou no firewall?)") from None

    # ---- usar ----
    def enviar(self, de, tipo, dados):
        if self.sala:
            return {"ok": True, "seq": self.sala.publicar(de, tipo, dados)}
        if self.remoto:
            return self._remoto("POST", "/sala/enviar", {"de": de, "tipo": tipo, "dados": dados})
        raise ValueError("fora de uma sala")

    def eventos(self, desde, quem=""):
        if self.sala:
            return self.sala.ler(desde, quem)
        if self.remoto:
            return self._remoto("GET", f"/sala/eventos?desde={int(desde)}&quem={urllib.request.quote(str(quem)[:40])}", None)
        raise ValueError("fora de uma sala")

    def estado(self):
        if self.sala:
            return {"papel": "dono", "codigo": self.sala.codigo, "porta": self.porta, "enderecos": meus_enderecos()}
        if self.remoto:
            return {"papel": "convidado", "endereco": self.remoto[0]}
        return {"papel": None}
