"""Transcreve a fala dos clipes de um projeto (detecção da fala para as legendas).

Uso: python transcrever.py <projeto> [--de-novo]
Lê projetos/<projeto>/edicao.json, junta os clipes do ramo "envios" (pasta envios/) e grava
projetos/<projeto>/transcricao.json com cada palavra e o momento em que ela é falada.
"""

import json
import sys
import tempfile
from pathlib import Path

from onefeed import envios, projetos
from onefeed.render import rodar, tem_audio

MODELO = "small"


def _carregar(caminho, padrao):
    try:
        return json.loads(Path(caminho).read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return padrao


def _ouvir(modelo, origem, tmp):
    """Palavras faladas num arquivo de áudio ou vídeo, com o tempo de cada uma."""
    palavras = []
    if not tem_audio(origem):
        return palavras
    # O FFmpeg entrega o áudio já pronto (mono, 16 kHz, números de 32 bits); assim o modelo não precisa
    # abrir o arquivo sozinho (a biblioteca que ele usa para isso muda de versão e quebra).
    import numpy as np
    bruto = Path(tmp) / "audio.f32"
    rodar(["ffmpeg", "-y", "-v", "error", "-i", origem, "-vn", "-ac", "1", "-ar", "16000", "-f", "f32le", bruto])
    audio = np.fromfile(bruto, dtype=np.float32)
    if not audio.size:
        return palavras
    trechos, _ = modelo.transcribe(audio, language="pt", word_timestamps=True, vad_filter=True, beam_size=5)
    for t in trechos:
        for w in t.words or []:
            texto = w.word.strip()
            if texto:
                palavras.append({"t": texto, "i": round(w.start, 3), "f": round(w.end, 3),
                                 "p": round(float(w.probability), 3)})
    return palavras


def transcrever_clipes(edicao, arquivos, existente=None, modelo=None, extras=None):
    """arquivos: {arquivo: caminho local}. extras: {"__trilha" ou "__narracao": (assinatura, caminho)}.
    Só transcreve o que ainda não foi transcrito (ou mudou de arquivo)."""
    antes = dict((existente or {}).get("clipes", {}))
    saida = {"clipes": dict(antes)}
    extras = extras or {}
    faltam = []  # (chave, assinatura, caminho, nome)
    vistos = set()
    for c in edicao.get("clipes", []):
        if c.get("tipo") == "foto" or c["arquivo"] in vistos:
            continue
        vistos.add(c["arquivo"])
        if any(v.get("arquivo") == c["arquivo"] for v in antes.values()):
            continue
        faltam.append((c["id"], c["arquivo"], arquivos[c["arquivo"]], c.get("nome") or c["arquivo"]))
    for chave, (assinatura, caminho) in extras.items():
        if (antes.get(chave) or {}).get("arquivo") != assinatura:
            faltam.append((chave, assinatura, caminho, "trilha de áudio" if chave == "__trilha" else "narração gravada"))
    if faltam:
        if modelo is None:
            from faster_whisper import WhisperModel
            modelo = WhisperModel(MODELO, device="cpu", compute_type="int8")
        with tempfile.TemporaryDirectory() as tmp:
            for chave, assinatura, caminho, nome in faltam:
                palavras = _ouvir(modelo, caminho, tmp)
                print(f"{nome}: {len(palavras)} palavras")
                saida["clipes"][chave] = {"arquivo": assinatura, "palavras": palavras}
    # clipes que vieram de um mesmo arquivo (um clipe dividido ou duplicado) usam a mesma transcrição
    por_arquivo = {v["arquivo"]: v for k, v in saida["clipes"].items() if v.get("arquivo") and not k.startswith("__")}
    for c in edicao.get("clipes", []):
        if c.get("tipo") != "foto" and c["arquivo"] in por_arquivo:
            saida["clipes"][c["id"]] = por_arquivo[c["arquivo"]]
    validas = {c["id"] for c in edicao.get("clipes", [])} | set(extras) | {k for k in antes if k.startswith("__")}
    saida["clipes"] = {k: v for k, v in saida["clipes"].items() if k in validas}
    saida["gerado_em"] = projetos.agora().strftime("%Y-%m-%d %H:%M:%S")
    return saida


def baixar_url(url, destino):
    import shutil
    import requests
    with requests.get(url, stream=True, timeout=120, headers={"User-Agent": "OneFeed/1.0"}) as r:
        if not r.ok:
            raise RuntimeError(f"não consegui baixar a música (HTTP {r.status_code})")
        with open(destino, "wb") as f:
            shutil.copyfileobj(r.raw, f)
    return Path(destino)


def juntar_extras(projeto, edicao, pasta, trilha_baixada=None, narracao_baixada=None):
    """Arquivos de áudio fora dos clipes que devem virar legenda (ver onefeed.edicao.fontes_de_audio)."""
    audio = edicao.get("audio") or {}
    extras = {}
    narr = audio.get("narracao") or {}
    if narr.get("ativa") and narr.get("fonte") == "gravacao" and narr.get("arquivo"):
        caminho = narracao_baixada or envios.do_projeto(projeto, narr["arquivo"], Path(pasta) / narr["arquivo"])
        extras["__narracao"] = (f"narr:{narr['arquivo']}", caminho)
    trilha = audio.get("trilha") or {}
    if trilha.get("legendar"):
        if trilha.get("fonte") == "envio" and trilha.get("arquivo"):
            caminho = trilha_baixada or envios.juntar(f"musicas/{trilha['arquivo']}", Path(pasta) / trilha["arquivo"])
            extras["__trilha"] = (f"musica:{trilha['arquivo']}", caminho)
        elif trilha.get("url"):
            caminho = trilha_baixada or baixar_url(trilha["url"], Path(pasta) / "trilha.mp3")
            extras["__trilha"] = (f"url:{trilha['url']}", caminho)
    return extras


def juntar_clipes(projeto, edicao, pasta):
    arquivos = {}
    for c in edicao.get("clipes", []):
        if c["arquivo"] not in arquivos:
            arquivos[c["arquivo"]] = envios.do_projeto(projeto, c["arquivo"], Path(pasta) / c["arquivo"])
    return arquivos


def main(args):
    if not args:
        print("uso: python transcrever.py <projeto>")
        return 2
    projeto = args[0]
    de_novo = "--de-novo" in args
    pasta = projetos.PASTA / projeto
    edicao = _carregar(pasta / "edicao.json", None)
    if not edicao:
        print(f"::error::projetos/{projeto}/edicao.json não existe")
        return 1
    with tempfile.TemporaryDirectory() as tmp:
        arquivos = juntar_clipes(projeto, edicao, tmp)
        extras = juntar_extras(projeto, edicao, tmp)
        existente = {} if de_novo else _carregar(pasta / "transcricao.json", {})
        resultado = transcrever_clipes(edicao, arquivos, existente, extras=extras)
    (pasta / "transcricao.json").write_text(json.dumps(resultado, ensure_ascii=False, indent=1) + "\n",
                                           encoding="utf-8")
    total = sum(len(v["palavras"]) for v in resultado["clipes"].values())
    print(f"Transcrição pronta: {total} palavras")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
