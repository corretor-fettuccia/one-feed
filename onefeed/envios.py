"""Arquivos enviados pelo editor (vídeos, fotos, músicas e capas).

O navegador não consegue mandar arquivos para a página de downloads (Releases) do GitHub,
então o editor guarda cada arquivo no ramo "envios" do repositório, em partes de até 8 MB:
  p/<projeto>/<arquivo>.000, .001, ...     (clipes e capa de um projeto)
  musicas/<arquivo>.000, ...               (músicas enviadas, reaproveitadas entre projetos)
Os workflows baixam esse ramo para a pasta envios/ e juntam as partes aqui.
"""

import shutil
from pathlib import Path

PASTA = Path("envios")


def partes(base):
    base = Path(base)
    achadas = sorted(base.parent.glob(base.name + ".[0-9][0-9][0-9]"))
    return achadas


def juntar(relativo, destino, pasta=PASTA):
    """Junta as partes de envios/<relativo> em destino. Devolve o destino, ou erro se faltar."""
    lista = partes(Path(pasta) / relativo)
    if not lista:
        inteiro = Path(pasta) / relativo
        if inteiro.exists():
            shutil.copyfile(inteiro, destino)
            return Path(destino)
        raise FileNotFoundError(f"o arquivo '{relativo}' não foi enviado (ou o envio não terminou)")
    with open(destino, "wb") as saida:
        for parte in lista:
            with open(parte, "rb") as f:
                shutil.copyfileobj(f, saida)
    return Path(destino)


def do_projeto(projeto, arquivo, destino, pasta=PASTA):
    return juntar(f"p/{projeto}/{arquivo}", destino, pasta)
