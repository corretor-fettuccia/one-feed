"""Confere o que chegou na hora de publicar e monta o plano da rodada.

Escreve:
  plano.json  — as publicações desta rodada (projeto + número da publicação);
  baixar.txt  — os arquivos (vídeo e capa) que o workflow baixa da página de downloads.
No GitHub Actions, informa tem=sim/nao e link=sim/nao (Facebook/Instagram precisam do link público).
"""

import argparse
import json
import os
import sys
from pathlib import Path

from onefeed import projetos

RAIZ = Path(__file__).resolve().parent


def config():
    try:
        return json.loads((RAIZ / "config.json").read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return {}


def montar_plano(limite, max_tentativas, referencia=None, lista_projetos=None):
    vencidas = projetos.vencidas(referencia, max_tentativas, lista_projetos)[:limite]
    plano, arquivos, link = [], [], False
    for pasta, dados, i in vencidas:
        pub = dados["publicacoes"][i]
        plano.append({"projeto": pasta.name, "indice": i, "rede": pub.get("rede")})
        for arq in (dados.get("video"), dados.get("capa")):
            if arq and arq not in arquivos:
                arquivos.append(arq)
        link = link or pub.get("rede") in projetos.PRECISA_LINK
    return plano, arquivos, link


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--plano", default=str(RAIZ / "plano.json"))
    ap.add_argument("--baixar", default=str(RAIZ / "baixar.txt"))
    args = ap.parse_args()
    cfg = config()
    plano, arquivos, link = montar_plano(int(cfg.get("max_por_execucao", 8)), int(cfg.get("tentativas", 3)))

    Path(args.plano).write_text(json.dumps(plano, ensure_ascii=False, indent=2), encoding="utf-8")
    Path(args.baixar).write_text("".join(f"{a}\n" for a in arquivos), encoding="utf-8")
    if plano:
        print(f"{len(plano)} publicação(ões) na hora:")
        for p in plano:
            print(f"  {p['projeto']} → {projetos.NOMES.get(p['rede'], p['rede'])}")
    else:
        print("Nada para publicar agora.")
    saida = os.environ.get("GITHUB_OUTPUT")
    if saida:
        with open(saida, "a", encoding="utf-8") as f:
            f.write(f"tem={'sim' if plano else 'nao'}\nlink={'sim' if link else 'nao'}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
