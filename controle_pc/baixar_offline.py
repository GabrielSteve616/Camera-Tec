"""
Modo offline do Mãos no Ar: baixa (uma vez) todas as bibliotecas e modelos que a página busca na internet
para a pasta vendor/. Depois disso o servidor local passa a entregar as cópias locais sozinho — o app abre
e funciona sem internet (menos o que é internet por natureza: clima, análise com IA, YouTube/mapas nos painéis).

Uso:  python baixar_offline.py          (baixa o que falta; pode rodar de novo quando quiser)
      python baixar_offline.py --refazer  (apaga e baixa tudo de novo)

As versões são fixas (as mesmas que o app usa) e cada arquivo tem o SHA-256 registrado em vendor/manifesto.json.
"""
import hashlib
import io
import json
import os
import re
import shutil
import sys
import tarfile
import time
import urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VENDOR = os.path.join(RAIZ, "vendor")
UA = {"User-Agent": "MaosNoAr-offline/2.0"}
CHROME = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"}

# endereço na internet (como aparece no código) -> caminho local (o servidor troca um pelo outro)
TROCAS = {
    "https://cdn.jsdelivr.net/npm/three@0.160.0": "/vendor/three",
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14": "/vendor/mediapipe",
    "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task": "/vendor/modelos/hand_landmarker.task",
    "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task": "/vendor/modelos/face_landmarker.task",
    "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite": "/vendor/modelos/efficientdet_lite0.tflite",
    "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js": "/vendor/tesseract/tesseract.min.js",
    "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/": "/vendor/pdfjs/",
    "https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js": "/vendor/zxing/index.min.js",
    "https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js": "/vendor/esm/cannon-es.js",
    "https://cdn.jsdelivr.net/npm/delaunator@5.0.1/+esm": "/vendor/esm/delaunator.mjs",
    "https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/textures/planets/": "/vendor/texturas/",
    "https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Rajdhani:wght@500;600;700&display=swap": "/vendor/fontes/fontes.css",
}

# pacotes npm: (nome, versão, pasta local, filtro de arquivos dentro do pacote)
PACOTES = [   # o último item é um arquivo que prova que o pacote já foi baixado
    ("three", "0.160.0", "three", lambda n: n == "build/three.module.js" or n.startswith("examples/jsm/"), "three/build/three.module.js"),
    ("@mediapipe/tasks-vision", "0.10.14", "mediapipe", lambda n: n == "vision_bundle.mjs" or n.startswith("wasm/"), "mediapipe/vision_bundle.mjs"),
    ("tesseract.js", "5.1.1", "tesseract", lambda n: n in ("dist/tesseract.min.js", "dist/worker.min.js"), "tesseract/worker.min.js"),
    ("tesseract.js-core", "5.1.1", "tesseract/core", lambda n: n in ("tesseract-core-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js"), "tesseract/core/tesseract-core-simd-lstm.wasm.js"),
    ("pdfjs-dist", "3.11.174", "pdfjs", lambda n: n in ("build/pdf.min.js", "build/pdf.worker.min.js"), "pdfjs/pdf.worker.min.js"),
    ("@zxing/library", "0.21.3", "zxing", lambda n: n == "umd/index.min.js", "zxing/index.min.js"),
    ("cannon-es", "0.20.0", "esm", lambda n: n == "dist/cannon-es.js", "esm/cannon-es.js"),
]
MANTER_PASTAS = ("three", "@mediapipe/tasks-vision")   # nesses a estrutura de pastas do pacote é mantida
ARQUIVOS = [
    ("https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task", "modelos/hand_landmarker.task"),
    ("https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task", "modelos/face_landmarker.task"),
    ("https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite", "modelos/efficientdet_lite0.tflite"),
    ("https://cdn.jsdelivr.net/npm/@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz", "tesseract/lang/por.traineddata.gz"),
    ("https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/textures/planets/earth_atmos_2048.jpg", "texturas/earth_atmos_2048.jpg"),
    ("https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/textures/planets/earth_lights_2048.png", "texturas/earth_lights_2048.png"),
    ("https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/textures/planets/earth_clouds_1024.png", "texturas/earth_clouds_1024.png"),
]


def baixar(url, cabecalhos=UA, tentativas=3):
    for i in range(tentativas):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=cabecalhos), timeout=120) as r:
                return r.read()
        except Exception as e:  # rede instável: tenta de novo
            if i == tentativas - 1:
                raise RuntimeError(f"não consegui baixar {url}: {e}") from e
            time.sleep(2 * (i + 1))


def gravar(rel, dados):
    caminho = os.path.join(VENDOR, *rel.split("/"))
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    with open(caminho, "wb") as f:
        f.write(dados)
    return caminho


def existe(rel):
    c = os.path.join(VENDOR, *rel.split("/"))
    return os.path.exists(c) and os.path.getsize(c) > 0


def pacote(nome, versao, destino, filtro):
    base = nome.split("/")[-1]
    tgz = baixar(f"https://registry.npmjs.org/{nome}/-/{base}-{versao}.tgz")
    n = 0
    with tarfile.open(fileobj=io.BytesIO(tgz)) as t:
        for m in t.getmembers():
            if not m.isfile() or not m.name.startswith("package/"):
                continue
            rel = m.name[len("package/"):]
            if ".." in rel.split("/") or not filtro(rel):
                continue
            # pastas "build/", "dist/", "umd/" ficam no mesmo lugar que no CDN (os caminhos do código não mudam)
            gravar(f"{destino}/{rel}" if nome in MANTER_PASTAS else f"{destino}/{os.path.basename(rel)}", t.extractfile(m).read())
            n += 1
    return n


def esm(url, nome):
    """Módulo +esm do jsDelivr: baixa também os módulos que ele importa e troca os endereços por locais."""
    txt = baixar(url).decode("utf-8")
    for dep in set(re.findall(r"""["'](/npm/[^"']+/\+esm)["']""", txt)):
        dnome = re.sub(r"[^\w.-]", "_", dep.split("/npm/")[1].split("@")[0].strip("/") or "dep") + ".mjs"
        esm("https://cdn.jsdelivr.net" + dep, dnome)
        txt = txt.replace(dep, "./" + dnome)
    txt = re.sub(r"//# sourceMappingURL=.*", "", txt)
    gravar(f"esm/{nome}", txt.encode("utf-8"))


def fontes():
    css = baixar(TROCAS_INV["/vendor/fontes/fontes.css"], CHROME).decode("utf-8")
    for i, u in enumerate(sorted(set(re.findall(r"url\((https://fonts\.gstatic\.com/[^)]+)\)", css)))):
        nome = f"f{i}.woff2"
        gravar(f"fontes/{nome}", baixar(u, CHROME))
        css = css.replace(u, nome)
    gravar("fontes/fontes.css", css.encode("utf-8"))


TROCAS_INV = {v: k for k, v in TROCAS.items()}


def main():
    if "--refazer" in sys.argv and os.path.isdir(VENDOR):
        shutil.rmtree(VENDOR)
    os.makedirs(VENDOR, exist_ok=True)
    print("Baixando as bibliotecas do Mãos no Ar para o modo offline (uns 60 MB, só desta vez)...\n")
    passos = [(f"{n}@{v}", (lambda n=n, v=v, d=d, f=f: pacote(n, v, d, f)), marca) for n, v, d, f, marca in PACOTES]
    passos += [(rel, (lambda u=u, r=rel: gravar(r, baixar(u))), rel) for u, rel in ARQUIVOS]
    passos += [("delaunator (+ robust-predicates)", lambda: esm(TROCAS_INV["/vendor/esm/delaunator.mjs"], "delaunator.mjs"), "esm/delaunator.mjs"),
               ("fontes Inter e Rajdhani", fontes, "fontes/fontes.css")]
    falhas = 0
    for i, (nome, fazer, marca) in enumerate(passos, 1):
        pronto = existe(marca)
        print(f"[{i:2}/{len(passos)}] {nome:52}", end=" ", flush=True)
        if pronto:
            print("já baixado")
            continue
        try:
            fazer()
            print("ok")
        except Exception as e:
            falhas += 1
            print("FALHOU —", e)
    # manifesto: o servidor usa para trocar os endereços; o SHA-256 permite conferir a integridade depois
    arquivos = {}
    total = 0
    for pasta, _, nomes in os.walk(VENDOR):
        for n in nomes:
            if n == "manifesto.json":
                continue
            c = os.path.join(pasta, n)
            with open(c, "rb") as f:
                dados = f.read()
            total += len(dados)
            arquivos[os.path.relpath(c, VENDOR).replace("\\", "/")] = hashlib.sha256(dados).hexdigest()
    with open(os.path.join(VENDOR, "manifesto.json"), "w", encoding="utf-8") as f:
        json.dump({"versao": 1, "completo": falhas == 0, "trocas": TROCAS, "arquivos": arquivos}, f, indent=1)
    print(f"\n{len(arquivos)} arquivos, {total / 2**20:.1f} MB em vendor/.")
    if falhas:
        print(f"{falhas} item(ns) falharam — rode de novo com internet para completar. O app continua usando a internet para o que faltar.")
        return 1
    print("Pronto! Feche e abra o \"Abrir Maos no Ar.bat\": o app agora funciona sem internet.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
