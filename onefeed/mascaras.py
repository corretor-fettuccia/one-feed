"""Máscaras e recorte do fundo de um clipe.

- Formas: cartao, circulo, faixa, moldura, estrela, coracao, losango e texto (o vídeo aparece dentro das letras).
- Inverter: o vídeo aparece fora da forma; dentro dela fica o fundo.
- Máscara animada: mascara.chaves = [{"t", "x", "y", "w", "h"}] (t = segundos desde o início do clipe).
- Recorte do fundo: clipe.recorte = {"modo": "verde" | "inteligente", "cor", "tolerancia", "suavidade", "derramamento"}.
- Fundo (o que aparece atrás): clipe.fundo = {"tipo": "desfocado" | "cor" | "imagem", "cor", "arquivo"}.

As formas e a conta do fundo verde são as mesmas da prévia (pagina/editor/app.js e edicao.js).
"""

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from . import animacao as an

FORMAS_NOVAS = ("estrela", "coracao", "losango", "texto")
MODELO = Path("modelos") / "selfie_segmenter.tflite"


def _f(v, padrao):
    try:
        return float(v)
    except (TypeError, ValueError):
        return padrao


def caixa_no_tempo(mascara, local):
    """x, y, w, h (frações da tela) da máscara no tempo local do clipe, com os pontos de animação."""
    m = mascara or {}
    chaves = m.get("chaves") or []
    base = {"x": _f(m.get("x"), 0.08), "y": _f(m.get("y"), 0.3), "w": _f(m.get("w"), 0.84), "h": _f(m.get("h"), 0.4)}
    v = {k: an.valor_chave(chaves, k, local, base[k]) for k in base}
    if (m.get("forma") or "") == "faixa":
        v["x"], v["w"] = 0.0, 1.0
    return v


def precisa_quadros(clipe):
    """Este clipe precisa ser montado quadro a quadro por causa da máscara ou do recorte?"""
    m = clipe.get("mascara") or {}
    rec = (clipe.get("recorte") or {}).get("modo") or "nenhum"
    fundo = (clipe.get("fundo") or {}).get("tipo") or "desfocado"
    forma = m.get("forma") or "nenhuma"
    return (rec != "nenhum" or fundo != "desfocado" or forma in FORMAS_NOVAS
            or (forma not in ("nenhuma", "pessoa") and (m.get("inverter") or len(m.get("chaves") or []) >= 1)))


# ---------- formas (mesmos desenhos da prévia, função formaPath em app.js) ----------

def pontos_estrela(W, H, n=5, interno=0.45):
    cx, cy = W / 2, H / 2
    pts = []
    for k in range(2 * n):
        r = 1.0 if k % 2 == 0 else interno
        a = -math.pi / 2 + k * math.pi / n
        pts.append((cx + math.cos(a) * r * W / 2, cy + math.sin(a) * r * H / 2))
    return pts


def pontos_coracao(W, H, passos=80):
    """Curva do coração (equação clássica), ajustada à caixa."""
    bruto = []
    for k in range(passos):
        t = 2 * math.pi * k / passos
        x = 16 * math.sin(t) ** 3
        y = -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))
        bruto.append((x, y))
    x0, x1 = min(p[0] for p in bruto), max(p[0] for p in bruto)
    y0, y1 = min(p[1] for p in bruto), max(p[1] for p in bruto)
    return [((x - x0) / (x1 - x0) * W, (y - y0) / (y1 - y0) * H) for x, y in bruto]


def pontos_losango(W, H):
    return [(W / 2, 0), (W, H / 2), (W / 2, H), (0, H / 2)]


def tamanho_texto(fonte_arq, texto, W, H):
    """Maior tamanho de letra em que o texto cabe na caixa (90% da largura e da altura)."""
    linhas = (texto or "TEXTO").split("\n")
    teste = 100
    f = ImageFont.truetype(str(fonte_arq), teste) if fonte_arq else ImageFont.load_default(teste)
    larg = max(f.getlength(l) for l in linhas) or 1
    asc, desc = f.getmetrics()
    alt = len(linhas) * (asc + desc) or 1
    return max(4, int(teste * min(W * 0.9 / larg, H * 0.9 / alt)))


def desenhar_forma(mascara, W, H, fonte_arq=None):
    """Imagem em tons de cinza do tamanho da caixa: branco = mostra o vídeo."""
    forma = mascara.get("forma") or "cartao"
    W, H = max(2, int(W)), max(2, int(H))
    img = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(img)
    suave = max(0, int(_f(mascara.get("suave"), 0)))
    m = suave
    if forma == "circulo":
        d.ellipse([m, m, W - 1 - m, H - 1 - m], fill=255)
    elif forma == "estrela":
        d.polygon(pontos_estrela(W, H), fill=255)
    elif forma == "coracao":
        d.polygon(pontos_coracao(W, H), fill=255)
    elif forma == "losango":
        d.polygon(pontos_losango(W, H), fill=255)
    elif forma == "texto":
        texto = (mascara.get("texto") or "TEXTO").upper()
        tam = tamanho_texto(fonte_arq, texto, W, H)
        f = ImageFont.truetype(str(fonte_arq), tam) if fonte_arq else ImageFont.load_default(tam)
        d.multiline_text((W / 2, H / 2), texto, font=f, fill=255, anchor="mm", align="center", spacing=0)
    else:  # cartao, faixa, moldura
        raio = max(0, int(_f(mascara.get("raio"), 0)))
        d.rounded_rectangle([m, m, W - 1 - m, H - 1 - m], radius=min(raio, W // 2, H // 2), fill=255)
    if suave:
        img = img.filter(ImageFilter.GaussianBlur(suave / 2))
    return img


# ---------- fundo verde (chroma key) ----------

def _ycbcr(r, g, b):
    cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b
    cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b
    return cb, cr


def alfa_verde(np, bgr, recorte):
    """Alfa (0 = some, 1 = fica) pelo fundo verde; mesma conta de alfaVerde em app.js.
    Devolve (alfa HxW float32, imagem com o verde tirado das bordas)."""
    cor = (recorte.get("cor") or "#00FF00").lstrip("#")
    kr, kg, kb = int(cor[0:2], 16), int(cor[2:4], 16), int(cor[4:6], 16)
    kcb, kcr = _ycbcr(kr, kg, kb)
    img = bgr.astype(np.float32)
    b, g, r = img[..., 0], img[..., 1], img[..., 2]
    cb, cr = _ycbcr(r, g, b)
    dist = np.hypot(cb - kcb, cr - kcr) / 181.0
    tol = _f(recorte.get("tolerancia"), 0.15)
    suav = max(1e-3, _f(recorte.get("suavidade"), 0.08))
    alfa = np.clip((dist - tol) / suav, 0, 1).astype(np.float32)
    derr = _f(recorte.get("derramamento"), 0.5)
    if derr > 0:
        if kg >= kb:   # fundo verde: o verde das bordas não passa da média de vermelho e azul
            limite = (r + b) / 2
            g2 = np.where(g > limite, g - (g - limite) * derr, g)
            img = np.stack([b, g2, r], axis=-1)
        else:          # fundo azul
            limite = (r + g) / 2
            b2 = np.where(b > limite, b - (b - limite) * derr, b)
            img = np.stack([b2, g, r], axis=-1)
    return alfa, img


# ---------- recorte inteligente (MediaPipe) ----------

class Segmentador:
    """Acha a pessoa no quadro (modelo selfie_segmenter do MediaPipe, o mesmo da prévia)."""

    def __init__(self):
        import mediapipe as mp
        from mediapipe.tasks.python import BaseOptions, vision
        if not MODELO.exists():
            raise RuntimeError("o modelo de recorte não foi baixado (modelos/selfie_segmenter.tflite)")
        self.mp = mp
        opcoes = vision.ImageSegmenterOptions(base_options=BaseOptions(model_asset_path=str(MODELO)),
                                              running_mode=vision.RunningMode.IMAGE,
                                              output_confidence_masks=True, output_category_mask=False)
        self.seg = vision.ImageSegmenter.create_from_options(opcoes)

    def alfa(self, np, cv2, bgr):
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        h, w = rgb.shape[:2]
        escala = 512 / max(h, w)
        pequeno = cv2.resize(rgb, (max(8, round(w * escala)), max(8, round(h * escala)))) if escala < 1 else rgb
        res = self.seg.segment(self.mp.Image(image_format=self.mp.ImageFormat.SRGB, data=np.ascontiguousarray(pequeno)))
        mascaras = res.confidence_masks
        m = mascaras[0].numpy_view() if len(mascaras) == 1 else 1 - mascaras[0].numpy_view()
        m = np.asarray(m, dtype=np.float32).reshape(pequeno.shape[:2])
        m = cv2.resize(m, (w, h), interpolation=cv2.INTER_LINEAR)
        return np.clip((m - 0.35) / 0.3, 0, 1)  # borda mais firme (mesma conta da prévia)
