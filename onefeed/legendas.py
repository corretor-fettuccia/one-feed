"""Gera o arquivo de legendas (.ass) queimado no vídeo, com a palavra falada em destaque.

Os estilos têm os mesmos nomes e a mesma aparência da prévia do editor
(pagina/editor/edicao.js, ESTILOS)."""

from pathlib import Path

from . import edicao as ed

# fonte, negrito, caixa alta, contorno, sombra, caixa de fundo (cor) e escala da fonte
ESTILOS = {
    "destaque": {"fonte": "Poppins ExtraBold", "caixa_alta": False, "contorno": 4, "sombra": 2, "fundo": None, "escala": 1.0},
    "caixa":    {"fonte": "Poppins SemiBold", "caixa_alta": False, "contorno": 0, "sombra": 0, "fundo": "#000000D9", "escala": 0.9},
    "impacto":  {"fonte": "Anton", "caixa_alta": True, "contorno": 3, "sombra": 4, "fundo": None, "escala": 1.15},
    "limpo":    {"fonte": "Poppins SemiBold", "caixa_alta": False, "contorno": 1.5, "sombra": 3, "fundo": None, "escala": 0.9},
    "marca":    {"fonte": "Poppins ExtraBold", "caixa_alta": False, "contorno": 0, "sombra": 0, "fundo": "#83599F", "escala": 0.95},
    "karaoke":  {"fonte": "Poppins ExtraBold", "caixa_alta": True, "contorno": 4, "sombra": 2, "fundo": None, "escala": 0.95},
}
POSICOES = {"embaixo": (2, 0.22), "meio": (5, 0.0), "em cima": (8, 0.16)}  # alinhamento ASS, margem (fração da altura)

# Fontes dos textos (mesmos nomes de pagina/editor/edicao.js, FONTES_TEXTO). Arquivos em fontes/.
FONTES_TEXTO = {
    "negrito": ("Poppins ExtraBold", "Poppins-ExtraBold.ttf"),
    "classica": ("Poppins SemiBold", "Poppins-SemiBold.ttf"),
    "impacto": ("Anton", "Anton-Regular.ttf"),
    "moderna": ("Bebas Neue", "BebasNeue-Regular.ttf"),
    "manuscrita": ("Pacifico", "Pacifico-Regular.ttf"),
}
ARQUIVOS = {nome: arq for nome, arq in FONTES_TEXTO.values()}
ARQUIVOS["Poppins ExtraBold"] = "Poppins-ExtraBold.ttf"
PASTA_FONTES = Path("fontes")
_fatores = {}


def fator(fonte):
    """No navegador, o tamanho da letra é a altura do 'em'; no programa de legendas (libass) é a altura
    total da fonte (ascendente + descendente do Windows). Este fator converte um no outro, para o vídeo
    final sair do mesmo tamanho da prévia."""
    if fonte in _fatores:
        return _fatores[fonte]
    valor = 1.0
    arq = PASTA_FONTES / ARQUIVOS.get(fonte, "")
    try:
        from fontTools.ttLib import TTFont
        f = TTFont(str(arq), lazy=True)
        os2 = f["OS/2"]
        valor = (os2.usWinAscent + os2.usWinDescent) / f["head"].unitsPerEm
    except Exception:
        valor = {"Poppins ExtraBold": 1.76, "Poppins SemiBold": 1.76, "Anton": 1.5, "Bebas Neue": 1.2,
                 "Pacifico": 1.76}.get(fonte, 1.0)
    _fatores[fonte] = valor
    return valor


def cor_ass(hexa, alfa=None):
    """'#RRGGBB' ou '#RRGGBBAA' (AA = opacidade) -> '&HAABBGGRR' do ASS (00 = opaco)."""
    h = (hexa or "#FFFFFF").lstrip("#")
    r, g, b = h[0:2], h[2:4], h[4:6]
    if alfa is None:
        alfa = 255 - int(h[6:8], 16) if len(h) >= 8 else 0
    return f"&H{alfa:02X}{b}{g}{r}".upper()


def _tempo(s):
    s = max(0.0, s)
    h, resto = divmod(s, 3600)
    m, seg = divmod(resto, 60)
    return f"{int(h)}:{int(m):02d}:{seg:05.2f}"


def _limpo(t):
    return t.replace("\\", "").replace("{", "(").replace("}", ")").replace("\n", " ")


def gerar_ass(edicao_dados, palavras):
    """Texto do .ass para as palavras já posicionadas no vídeo final."""
    cfg = edicao_dados.get("legendas") or {}
    largura, altura = ed.tamanho(edicao_dados)
    est = ESTILOS.get(cfg.get("estilo") or "destaque", ESTILOS["destaque"])
    destaque = cfg.get("cor") or "#FFD54A"
    escala = max(0.6, min(1.6, float(cfg.get("tamanho") or 100) / 100))
    tam = round(min(largura, altura) * 0.085 * est["escala"] * escala * fator(est["fonte"]))
    alin, margem = POSICOES.get(cfg.get("posicao") or "embaixo", POSICOES["embaixo"])
    margem_v = round(altura * margem)
    if est["fundo"]:
        borda, contorno, cor_fundo = 3, max(8, round(tam / fator(est["fonte"]) * 0.22)), cor_ass(est["fundo"])
        cor_contorno, sombra = cor_fundo, 0
    else:
        borda, contorno, cor_fundo = 1, est["contorno"], "&H96000000"
        cor_contorno, sombra = "&H00000000", est["sombra"]
    linhas = [
        "[Script Info]", "ScriptType: v4.00+", f"PlayResX: {largura}", f"PlayResY: {altura}",
        "WrapStyle: 0", "ScaledBorderAndShadow: yes", "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, "
        "Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, "
        "MarginR, MarginV, Encoding",
        f"Style: Leg,{est['fonte']},{tam},&H00FFFFFF,&H00FFFFFF,{cor_contorno},{cor_fundo},0,0,0,0,100,100,0,0,"
        f"{borda},{contorno},{sombra},{alin},{round(largura * 0.08)},{round(largura * 0.08)},{margem_v},1",
        "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ]
    cor_d = cor_ass(destaque)
    for bloco in ed.blocos_de_legenda(palavras, cfg.get("palavras_por_vez", 3)):
        textos = [_limpo(w["t"].upper() if est["caixa_alta"] else w["t"]) for w in bloco["palavras"]]
        ws = bloco["palavras"]
        for n, w in enumerate(ws):
            ini = bloco["i"] if n == 0 else w["i"]
            fim = ws[n + 1]["i"] if n + 1 < len(ws) else bloco["f"]
            if fim <= ini:
                continue
            partes = [(f"{{\\c{cor_d}&}}{t}{{\\c&H00FFFFFF&}}" if k == n else t) for k, t in enumerate(textos)]
            linhas.append(f"Dialogue: 0,{_tempo(ini)},{_tempo(fim)},Leg,,0,0,0,,{' '.join(partes)}")
    return "\n".join(linhas) + "\n"
