"""
Casa inteligente pelo Home Assistant (funciona com quase todas as marcas: Tuya/Smart Life, Philips Hue,
Sonoff, Xiaomi, Alexa…, desde que estejam ligadas ao seu Home Assistant).

Configuração: copie "casa.exemplo.json" para "casa.json" e preencha o endereço do Home Assistant,
o token de acesso (Perfil > Tokens de acesso de longa duração) e os aparelhos.
O token fica só neste arquivo, no seu computador; a página nunca vê o token.
"""
import json
import os
import urllib.error
import urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
CAMINHO = os.path.join(AQUI, "casa.json")
ACOES = {"ligar": "turn_on", "desligar": "turn_off", "alternar": "toggle"}


def _config():
    if not os.path.exists(CAMINHO):
        return None
    with open(CAMINHO, encoding="utf-8") as f:
        return json.load(f)


def listar():
    c = _config()
    if not c:
        return {"configurado": False, "dispositivos": [],
                "ajuda": "Copie controle_pc/casa.exemplo.json para casa.json e preencha o endereço e o token do seu Home Assistant."}
    return {"configurado": True, "dispositivos": [{"nome": d["nome"], "tipo": d["entity_id"].split(".")[0]} for d in c.get("dispositivos", [])]}


def _pedir(c, caminho, corpo=None):
    url = c["home_assistant"]["url"].rstrip("/") + caminho
    req = urllib.request.Request(url, data=json.dumps(corpo).encode() if corpo is not None else None,
                                 method="POST" if corpo is not None else "GET")
    req.add_header("Authorization", "Bearer " + c["home_assistant"]["token"])
    req.add_header("Content-Type", "application/json")
    with urllib.request.urlopen(req, timeout=6) as r:
        return json.loads(r.read() or b"null")


def agir(nome, acao):
    """Liga/desliga/alterna um aparelho da lista (só os que estão no casa.json)."""
    c = _config()
    if not c:
        raise ValueError("casa inteligente não configurada (falta o casa.json)")
    if acao not in ACOES:
        raise ValueError("ação inválida")
    alvo = next((d for d in c.get("dispositivos", []) if d["nome"].lower() == str(nome).lower().strip()), None)
    if not alvo:
        raise ValueError(f"aparelho '{nome}' não está na lista do casa.json")
    dominio = alvo["entity_id"].split(".")[0]
    try:
        _pedir(c, f"/api/services/{dominio}/{ACOES[acao]}", {"entity_id": alvo["entity_id"]})
    except urllib.error.HTTPError as e:
        raise ValueError("o Home Assistant recusou (confira o token)" if e.code == 401 else f"o Home Assistant respondeu erro {e.code}")
    except (urllib.error.URLError, TimeoutError):
        raise ValueError("não consegui falar com o Home Assistant (confira o endereço no casa.json)")
    return f"{alvo['nome']}: {acao}"
