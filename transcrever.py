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


def transcrever_clipes(edicao, arquivos, existente=None, modelo=None):
    """arquivos: {arquivo: caminho local}. Só transcreve o que ainda não foi transcrito."""
    saida = {"clipes": dict((existente or {}).get("clipes", {}))}
    faltam = []
    vistos = set()
    for c in edicao.get("clipes", []):
        if c.get("tipo") == "foto" or c["arquivo"] in vistos:
            continue
        vistos.add(c["arquivo"])
        if any(v.get("arquivo") == c["arquivo"] for v in saida["clipes"].values()):
            continue
        faltam.append(c)
    # clipes que vieram de um mesmo arquivo (um clipe dividido) usam a mesma transcrição
    if faltam:
        if modelo is None:
            from faster_whisper import WhisperModel
            modelo = WhisperModel(MODELO, device="cpu", compute_type="int8")
        with tempfile.TemporaryDirectory() as tmp:
            for c in faltam:
                origem = arquivos[c["arquivo"]]
                palavras = []
                if tem_audio(origem):
                    wav = Path(tmp) / "audio.wav"
                    rodar(["ffmpeg", "-y", "-v", "error", "-i", origem, "-vn", "-ac", "1", "-ar", "16000", wav])
                    trechos, _ = modelo.transcribe(str(wav), language="pt", word_timestamps=True,
                                                   vad_filter=True, beam_size=5)
                    for t in trechos:
                        for w in t.words or []:
                            texto = w.word.strip()
                            if texto:
                                palavras.append({"t": texto, "i": round(w.start, 3), "f": round(w.end, 3),
                                                 "p": round(float(w.probability), 3)})
                print(f"{c.get('nome') or c['arquivo']}: {len(palavras)} palavras")
                saida["clipes"][c["id"]] = {"arquivo": c["arquivo"], "palavras": palavras}
    # todo clipe aponta para a transcrição do seu arquivo
    por_arquivo = {v["arquivo"]: v for v in saida["clipes"].values() if v.get("arquivo")}
    for c in edicao.get("clipes", []):
        if c.get("tipo") != "foto" and c["arquivo"] in por_arquivo:
            saida["clipes"][c["id"]] = por_arquivo[c["arquivo"]]
    ids = {c["id"] for c in edicao.get("clipes", [])}
    saida["clipes"] = {k: v for k, v in saida["clipes"].items() if k in ids}
    saida["gerado_em"] = projetos.agora().strftime("%Y-%m-%d %H:%M:%S")
    return saida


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
        existente = {} if de_novo else _carregar(pasta / "transcricao.json", {})
        resultado = transcrever_clipes(edicao, arquivos, existente)
    (pasta / "transcricao.json").write_text(json.dumps(resultado, ensure_ascii=False, indent=1) + "\n",
                                           encoding="utf-8")
    total = sum(len(v["palavras"]) for v in resultado["clipes"].values())
    print(f"Transcrição pronta: {total} palavras")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
