"""A edição de um vídeo (projetos/<id>/edicao.json), salva pelo editor no site.

Este arquivo tem as regras da linha do tempo. O editor (pagina/editor/edicao.js) usa as mesmas,
para a prévia no navegador bater com o vídeo final. Se mudar uma, mude a outra
(tests/test_edicao.py confere as duas com os mesmos exemplos).

Formato resumido:
{
  "id": "2026-12-16-apto-centro-k3f9",
  "titulo": "Apartamento 2 dormitórios no Centro",
  "formato": "9:16",                       # 9:16, 1:1 ou 16:9
  "clipes": [{"id": "c1", "arquivo": "c1.mp4", "tipo": "video", "nome": "Sala",
              "duracao": 12.3, "inicio": 0, "fim": 12.3, "velocidade": 1,
              "remover_silencios": false,
              "mascara": {"forma": "cartao", "x": .08, "y": .3, "w": .84, "h": .4, "raio": 40, "suave": 6}}],
  "sobrepostos": [{"id": "c9", "entra": 4.5, "...": "os mesmos campos de um clipe"}],
                                           # vídeos e fotos por cima; o último da lista fica na frente
  "audio": {"original": 100,
            "trilha": {"fonte": "openverse", "url": "...", "titulo": "...", "autor": "...",
                       "licenca": "by", "licenca_versao": "4.0", "volume": 60, "abaixar_na_fala": true},
            "narracao": {"ativa": true, "texto": "...", "voz": "pt-BR-FranciscaNeural", "volume": 100}},
  "legendas": {"ativa": true, "estilo": "destaque", "cor": "#FFD54A", "posicao": "embaixo",
               "palavras_por_vez": 3, "tamanho": 100, "correcoes": {"c1:4": "Centro"}},
  "capa": {"tempo": 2.0, "texto": "2 dorms no Centro", "arquivo": ""},
  "publicacao": {"titulo": "...", "legenda": "...",
                 "redes": {"instagram": {"ativa": true, "quando": "2026-12-18 18:30", "legenda": ""}}}
}
"""

import re

FORMATOS = {"9:16": (1080, 1920), "1:1": (1080, 1080), "16:9": (1920, 1080)}
FOTO_PADRAO = 3.0
SILENCIO_MAX = 0.6     # pausa maior que isso é cortada quando "remover silêncios" está ligado
FOLGA_FALA = 0.15      # sobra mantida antes e depois de cada trecho de fala


def tamanho(edicao):
    return FORMATOS.get(edicao.get("formato") or "9:16", FORMATOS["9:16"])


def _num(v, padrao):
    try:
        return float(v)
    except (TypeError, ValueError):
        return padrao


def faixa_do_clipe(clipe):
    """(início, fim) usados do arquivo de origem, em segundos."""
    if clipe.get("tipo") == "foto":
        return 0.0, max(0.5, _num(clipe.get("duracao"), FOTO_PADRAO))
    dur = _num(clipe.get("duracao"), 0.0)
    ini = max(0.0, _num(clipe.get("inicio"), 0.0))
    fim = _num(clipe.get("fim"), dur) or dur
    if dur:
        fim = min(fim, dur)
    if fim <= ini:
        fim = ini + 0.1
    return ini, fim


def trechos_de_fala(palavras, ini, fim):
    """Partes do clipe com fala, juntando palavras separadas por pausas curtas."""
    dentro = sorted((p for p in palavras if p["f"] > ini and p["i"] < fim), key=lambda p: p["i"])
    trechos = []
    for p in dentro:
        a, b = max(ini, p["i"] - FOLGA_FALA), min(fim, p["f"] + FOLGA_FALA)
        if trechos and a - trechos[-1][1] <= SILENCIO_MAX:
            trechos[-1][1] = max(trechos[-1][1], b)
        else:
            trechos.append([a, b])
    return [(round(a, 3), round(b, 3)) for a, b in trechos]


def segmentos(edicao, transcricao=None):
    """Lista ordenada dos pedaços que formam o vídeo final.
    Cada um: clipe, ini e fim (no arquivo de origem), vel, e saida_ini/saida_fim (no vídeo final)."""
    falas = (transcricao or {}).get("clipes", {})
    saida, t = [], 0.0
    for clipe in edicao.get("clipes", []):
        ini, fim = faixa_do_clipe(clipe)
        vel = 1.0 if clipe.get("tipo") == "foto" else min(2.0, max(0.5, _num(clipe.get("velocidade"), 1.0)))
        partes = [(ini, fim)]
        if clipe.get("remover_silencios") and clipe.get("tipo") != "foto":
            palavras = falas.get(clipe["id"], {}).get("palavras", [])
            achados = trechos_de_fala(palavras, ini, fim)
            if achados:
                partes = achados
        for a, b in partes:
            dur = (b - a) / vel
            saida.append({"clipe": clipe, "ini": a, "fim": b, "vel": vel,
                          "saida_ini": round(t, 3), "saida_fim": round(t + dur, 3)})
            t += dur
    return saida


def segmentos_sobrepostos(edicao):
    """Vídeos e fotos por cima (faixa Sobrepor). Cada um começa em "entra" (tempo do vídeo final); a ordem
    da lista é a ordem das camadas (o último fica na frente). Não mudam a duração do vídeo."""
    saida = []
    for clipe in edicao.get("sobrepostos") or []:
        ini, fim = faixa_do_clipe(clipe)
        vel = 1.0 if clipe.get("tipo") == "foto" else min(2.0, max(0.5, _num(clipe.get("velocidade"), 1.0)))
        entra = max(0.0, _num(clipe.get("entra"), 0.0))
        saida.append({"clipe": clipe, "ini": ini, "fim": fim, "vel": vel,
                      "saida_ini": round(entra, 3), "saida_fim": round(entra + (fim - ini) / vel, 3)})
    return saida


def duracao_total(edicao, transcricao=None):
    segs = segmentos(edicao, transcricao)
    return segs[-1]["saida_fim"] if segs else 0.0


def fontes_de_audio(edicao):
    """Áudios fora dos clipes que também viram legenda: (chave na transcrição, onde começa no vídeo).
    A narração gravada começa no 0; a trilha começa no 0 quando o dono marca "legendar a trilha"."""
    audio = edicao.get("audio") or {}
    saida = []
    narr = audio.get("narracao") or {}
    if narr.get("ativa") and narr.get("fonte") == "gravacao" and narr.get("arquivo"):
        saida.append(("__narracao", 0.0))
    trilha = audio.get("trilha") or {}
    if trilha.get("legendar"):
        saida.append(("__trilha", 0.0))
    return saida


def palavras_no_video(edicao, transcricao=None):
    """Palavras faladas na posição em que aparecem no vídeo final, já com as correções do editor.
    Correção vazia apaga a palavra. Cada uma: t, i, f, p, chave ('c1:4')."""
    correcoes = (edicao.get("legendas") or {}).get("correcoes") or {}
    falas = (transcricao or {}).get("clipes", {})
    saida = []
    for seg in segmentos(edicao, transcricao):
        cid = seg["clipe"]["id"]
        for n, p in enumerate(falas.get(cid, {}).get("palavras", [])):
            meio = (p["i"] + p["f"]) / 2
            if not (seg["ini"] <= meio < seg["fim"]):
                continue
            chave = f"{cid}:{n}"
            texto = correcoes.get(chave, p["t"])
            if not str(texto).strip():
                continue
            i = seg["saida_ini"] + (max(p["i"], seg["ini"]) - seg["ini"]) / seg["vel"]
            f = seg["saida_ini"] + (min(p["f"], seg["fim"]) - seg["ini"]) / seg["vel"]
            saida.append({"t": str(texto).strip(), "i": round(i, 3), "f": round(max(f, i + 0.05), 3),
                          "p": p.get("p", 1.0), "chave": chave})
    segs = segmentos(edicao, transcricao)
    total = segs[-1]["saida_fim"] if segs else 0.0
    for base, inicio in fontes_de_audio(edicao):
        for n, p in enumerate(falas.get(base, {}).get("palavras", [])):
            i = p["i"] + inicio
            if i >= total:
                continue
            chave = f"{base}:{n}"
            texto = correcoes.get(chave, p["t"])
            if not str(texto).strip():
                continue
            f = min(p["f"] + inicio, total)
            saida.append({"t": str(texto).strip(), "i": round(i, 3), "f": round(max(f, i + 0.05), 3),
                          "p": p.get("p", 1.0), "chave": chave})
    saida.sort(key=lambda w: w["i"])
    return saida


_FIM_DE_FRASE = re.compile(r"[.!?…]$")


def blocos_de_legenda(palavras, por_vez=3):
    """Agrupa as palavras nos blocos que aparecem juntos na tela.
    por_vez = 1, 3 ou 0 (frase inteira, até 7 palavras). Uma pausa ou um ponto final fecha o bloco."""
    limite = 7 if not por_vez else int(por_vez)
    blocos, atual = [], []
    for w in palavras:
        if atual and (len(atual) >= limite or w["i"] - atual[-1]["f"] > 0.5
                      or _FIM_DE_FRASE.search(atual[-1]["t"])):
            blocos.append(atual)
            atual = []
        atual.append(w)
    if atual:
        blocos.append(atual)
    saida = []
    for n, b in enumerate(blocos):
        ini, fim = b[0]["i"], b[-1]["f"]
        if n + 1 < len(blocos) and blocos[n + 1][0]["i"] - fim < 0.3:
            fim = blocos[n + 1][0]["i"]
        saida.append({"i": ini, "f": fim, "palavras": b})
    return saida
