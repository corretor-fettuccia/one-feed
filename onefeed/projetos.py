"""Projetos agendados: cada vídeo é uma pasta em projetos/ com um projeto.json.

Um projeto tem um vídeo e várias publicações. Cada publicação tem a sua rede, o seu
horário (de Brasília) e, se quiser, a sua própria legenda e título:

{
  "titulo": "Apartamento 2 dormitórios no Centro",
  "legenda": "Texto do post, com #hashtags",
  "video": "2026-12-16-apartamento-centro.mp4",
  "capa": "",
  "publicacoes": [
    {"rede": "instagram", "quando": "2026-12-16 09:00", "status": "agendado"},
    {"rede": "tiktok", "quando": "2026-12-16 19:30", "status": "agendado",
     "legenda": "Legenda só para o TikTok"}
  ]
}

Status de cada publicação: agendado, publicado, erro (tenta de novo na próxima rodada)
e falhou (desistiu depois de várias tentativas).
"""

import json
import re
import unicodedata
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

RAIZ = Path(__file__).resolve().parents[1]
PASTA = RAIZ / "projetos"
FUSO = ZoneInfo("America/Sao_Paulo")
FORMATO = "%Y-%m-%d %H:%M"
REDES = ("instagram", "facebook", "youtube", "tiktok", "linkedin")
NOMES = {"instagram": "Instagram", "facebook": "Facebook", "youtube": "YouTube",
         "tiktok": "TikTok", "linkedin": "LinkedIn"}
PRECISA_LINK = {"facebook", "instagram"}  # a Meta baixa o vídeo de um link público
PENDENTES = ("agendado", "erro")


def agora():
    return datetime.now(FUSO)


def ler_quando(texto, referencia=None):
    """Aceita '16/12/2026 09:00', '2026-12-16 09:00' ou 'agora'. Vazio = None (rede fora)."""
    t = " ".join((texto or "").strip().lower().split())
    if not t:
        return None
    if t == "agora":
        return (referencia or agora()).strftime(FORMATO)
    for fmt in ("%d/%m/%Y %H:%M", "%Y-%m-%d %H:%M", "%Y-%m-%dT%H:%M", "%d/%m/%Y %Hh%M", "%d/%m/%Y %Hh"):
        try:
            return datetime.strptime(t, fmt).strftime(FORMATO)
        except ValueError:
            pass
    raise ValueError(f"data e hora inválida: '{texto}'. Use, por exemplo, 16/12/2026 09:00 ou agora.")


def momento(texto):
    return datetime.strptime(texto, FORMATO).replace(tzinfo=FUSO)


def slug(texto, limite=50):
    t = unicodedata.normalize("NFKD", texto or "").encode("ascii", "ignore").decode().lower()
    t = re.sub(r"[^a-z0-9]+", "-", t).strip("-")
    return (t[:limite].rstrip("-") or "video")


def carregar():
    """Lista (pasta, dados) de todos os projetos, em ordem de nome."""
    saida = []
    for arq in sorted(PASTA.glob("*/projeto.json")):
        try:
            saida.append((arq.parent, json.loads(arq.read_text(encoding="utf-8"))))
        except json.JSONDecodeError as e:
            print(f"::warning::{arq}: arquivo com erro ({e}); projeto ignorado")
    return saida


def salvar(pasta, dados):
    (pasta / "projeto.json").write_text(json.dumps(dados, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def legenda(projeto, pub):
    return (pub.get("legenda") or projeto.get("legenda") or "").strip()


def titulo(projeto, pub):
    return (pub.get("titulo") or projeto.get("titulo") or "").strip()


def vencidas(referencia=None, max_tentativas=3, projetos=None):
    """Publicações que já chegaram na hora e ainda não saíram, da mais antiga para a mais nova.
    Devolve uma lista de (pasta, dados, índice da publicação)."""
    ref = referencia or agora()
    lista = []
    for pasta, dados in (carregar() if projetos is None else projetos):
        for i, pub in enumerate(dados.get("publicacoes", [])):
            if pub.get("status", "agendado") not in PENDENTES:
                continue
            if int(pub.get("tentativas", 0)) >= max_tentativas:
                continue
            try:
                quando = momento(pub["quando"])
            except (KeyError, ValueError):
                print(f"::warning::{pasta.name}: publicação {i + 1} sem data válida; ignorada")
                continue
            if quando <= ref:
                lista.append((quando, pasta, dados, i))
    lista.sort(key=lambda x: (x[0], x[1].name, x[3]))
    return [(pasta, dados, i) for _, pasta, dados, i in lista]
