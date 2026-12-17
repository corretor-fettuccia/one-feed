"""Animação: pontos de animação (keyframes) e efeitos de entrada, saída e contínuos.

As mesmas contas estão em pagina/editor/edicao.js (prévia do editor). Se mudar uma, mude a outra:
tests/test_animacao.py confere as duas com os mesmos exemplos.

Camadas (textos e GIFs) guardam:
  inicio, fim, x, y (centro, fração da tela), escala (1 = normal), rot (graus), opacidade (0 a 1),
  entrada, saida, continuo (nomes dos efeitos) e chaves: [{"t": segundos desde o início da camada,
  "x":..., "y":..., "escala":..., "rot":..., "opacidade":...}].
Clipes guardam em ajuste.chaves: [{"t": segundos desde o início do clipe no vídeo, "zoom", "x", "y", "rot"}].
"""

import math

PROPS_CAMADA = {"x": 0.5, "y": 0.4, "escala": 1.0, "rot": 0.0, "opacidade": 1.0}
PROPS_CLIPE = {"zoom": 1.0, "x": 0.0, "y": 0.0, "rot": 0.0, "opacidade": 1.0}
DUR_ENTRADA = 0.4
DUR_SAIDA = 0.35

ENTRADAS = ("nenhuma", "aparecer", "subir", "descer", "esquerda", "direita", "pop", "zoom", "maquina")
SAIDAS = ("nenhuma", "sumir", "subir", "descer", "encolher")
CONTINUOS = ("nenhum", "pulsar", "balancar", "flutuar")


def _limitar(v, a=0.0, b=1.0):
    return max(a, min(b, v))


def suave(p):
    """Começa e termina devagar (ease in-out cúbico)."""
    p = _limitar(p)
    return 4 * p * p * p if p < 0.5 else 1 - ((-2 * p + 2) ** 3) / 2


def sai_rapido(p):
    """Rápido no começo, devagar no fim (ease out cúbico)."""
    p = _limitar(p)
    return 1 - (1 - p) ** 3


def valor_chave(chaves, prop, t, padrao):
    """Valor de uma propriedade no tempo t, entre os pontos de animação (com movimento suave)."""
    pontos = sorted((c for c in chaves or [] if prop in c), key=lambda c: c["t"])
    if not pontos:
        return padrao
    if t <= pontos[0]["t"]:
        return float(pontos[0][prop])
    if t >= pontos[-1]["t"]:
        return float(pontos[-1][prop])
    for a, b in zip(pontos, pontos[1:]):
        if a["t"] <= t <= b["t"]:
            vao = b["t"] - a["t"]
            p = suave((t - a["t"]) / vao) if vao > 1e-6 else 1.0
            return float(a[prop]) + (float(b[prop]) - float(a[prop])) * p
    return float(pontos[-1][prop])


def efeitos(camada, t):
    """Efeitos de entrada, saída e contínuo no tempo t (tempo do vídeo).
    Devolve op (multiplica), dx (fração da largura), dy (fração da altura), esc (multiplica),
    rot (graus, soma) e letras (fração do texto já escrito, para a máquina de escrever)."""
    ini, fim = float(camada.get("inicio", 0)), float(camada.get("fim", 0))
    dt, resto, dur = t - ini, fim - t, max(0.05, fim - ini)
    entrada = camada.get("entrada") or {"aparecer": "aparecer", "subir": "subir", "pop": "pop",
                                         "nenhuma": "nenhuma"}.get(camada.get("animacao") or "", "aparecer")
    saida = camada.get("saida") or "nenhuma"
    continuo = camada.get("continuo") or "nenhum"
    op, dx, dy, esc, rot, letras = 1.0, 0.0, 0.0, 1.0, 0.0, 1.0

    d_ent = max(0.05, float(camada.get("dur_entrada") or DUR_ENTRADA))
    d_sai = max(0.05, float(camada.get("dur_saida") or DUR_SAIDA))
    p = _limitar(dt / d_ent)
    e = sai_rapido(p)
    if entrada in ("aparecer", "subir", "descer", "esquerda", "direita", "zoom"):
        op *= p
    if entrada == "subir":
        dy += (1 - e) * 0.05
    elif entrada == "descer":
        dy -= (1 - e) * 0.05
    elif entrada == "esquerda":
        dx -= (1 - e) * 0.3
    elif entrada == "direita":
        dx += (1 - e) * 0.3
    elif entrada == "zoom":
        esc *= 0.3 + 0.7 * e
    elif entrada == "pop":
        op *= _limitar(dt / 0.08)
        if dt < 0.22:
            esc *= 0.4 + 0.7 * _limitar(dt / 0.22)
        elif dt < 0.32:
            esc *= 1.1 - 0.1 * ((dt - 0.22) / 0.1)
    elif entrada == "maquina":
        n = max(1, len(str(camada.get("texto") or "")))
        letras = _limitar(dt / max(0.3, min(dur * 0.6, 0.06 * n)))

    q = _limitar(resto / d_sai)
    s = sai_rapido(q)
    if saida in ("sumir", "subir", "descer", "encolher"):
        op *= q
    if saida == "subir":
        dy -= (1 - s) * 0.05
    elif saida == "descer":
        dy += (1 - s) * 0.05
    elif saida == "encolher":
        esc *= 0.3 + 0.7 * s

    if continuo == "pulsar":
        esc *= 1 + 0.06 * math.sin(2 * math.pi * dt / 0.9)
    elif continuo == "balancar":
        rot += 6 * math.sin(2 * math.pi * dt / 1.2)
    elif continuo == "flutuar":
        dy += 0.012 * math.sin(2 * math.pi * dt / 1.6)
    return {"op": _limitar(op), "dx": dx, "dy": dy, "esc": max(0.0, esc), "rot": rot, "letras": letras}


def estado_camada(camada, t):
    """Onde e como uma camada (texto ou GIF) aparece no tempo t do vídeo."""
    local = t - float(camada.get("inicio", 0))
    chaves = camada.get("chaves") or []
    base = {k: float(camada.get(k, v) if camada.get(k) is not None else v) for k, v in PROPS_CAMADA.items()}
    v = {k: valor_chave(chaves, k, local, base[k]) for k in PROPS_CAMADA}
    ef = efeitos(camada, t)
    return {"x": v["x"] + ef["dx"], "y": v["y"] + ef["dy"], "escala": max(0.0, v["escala"] * ef["esc"]),
            "rot": v["rot"] + ef["rot"], "opacidade": _limitar(v["opacidade"] * ef["op"]), "letras": ef["letras"]}


def ajuste_no_tempo(ajuste, local):
    """Zoom, posição e rotação livre de um clipe no tempo local (segundos desde o início do clipe)."""
    chaves = (ajuste or {}).get("chaves") or []
    saida = dict(ajuste or {})
    for k, padrao in PROPS_CLIPE.items():
        bruto = (ajuste or {}).get(k)
        base = padrao if bruto is None else float(bruto)
        if k == "zoom" and not base:
            base = 1.0
        saida[k] = valor_chave(chaves, k, local, base)
    return saida


def clipe_animado(clipe):
    """O clipe precisa ser montado quadro a quadro (rotação livre ou 2 ou mais pontos de animação)?"""
    a = clipe.get("ajuste") or {}
    chaves = a.get("chaves") or []
    girado = abs(float(a.get("rot") or 0)) > 0.01 or any(abs(float(c.get("rot") or 0)) > 0.01 for c in chaves)
    transparente = (a.get("opacidade") is not None and float(a["opacidade"]) < 0.999) or any(
        c.get("opacidade") is not None and float(c["opacidade"]) < 0.999 for c in chaves)
    return len(chaves) >= 2 or girado or transparente


# ---------- legendas animadas ----------
ENTRADAS_LEGENDA = ("nenhuma", "aparecer", "pop", "subir", "zoom", "direita", "palavra")
SAIDAS_LEGENDA = ("nenhuma", "sumir", "subir", "descer", "encolher")
DESTAQUES = ("cor", "pulo", "caixa", "nenhum")


def estado_legenda(bloco, t, anim=None):
    """Como um bloco de legenda aparece no tempo t: palavra ativa, quantas palavras já aparecem
    (entrada "palavra por palavra"), o pulinho da palavra ativa e o efeito do bloco inteiro."""
    anim = anim or {}
    ws = bloco["palavras"]
    ativa = -1
    for n, w in enumerate(ws):
        ini = bloco["i"] if n == 0 else w["i"]
        fim = ws[n + 1]["i"] if n + 1 < len(ws) else bloco["f"]
        if ini <= t < fim:
            ativa = n
            break
    entrada = anim.get("entrada") or "nenhuma"
    visiveis = len(ws)
    if entrada == "palavra":
        visiveis = sum(1 for n, w in enumerate(ws) if n == 0 or w["i"] <= t)
    pulo = 1.0
    if (anim.get("destaque") or "cor") == "pulo" and ativa >= 0:
        inicio = bloco["i"] if ativa == 0 else ws[ativa]["i"]
        pulo = 1 + 0.15 * max(0.0, 1 - (t - inicio) / 0.25)
    dur = float(anim.get("duracao") or 0.25)
    camada = {"inicio": bloco["i"], "fim": bloco["f"], "entrada": "nenhuma" if entrada == "palavra" else entrada,
              "saida": anim.get("saida") or "nenhuma", "dur_entrada": dur, "dur_saida": dur}
    return {"ativa": ativa, "visiveis": visiveis, "pulo": round(pulo, 3), "efeito": efeitos(camada, t)}
