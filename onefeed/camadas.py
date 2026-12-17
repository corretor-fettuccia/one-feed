"""Camadas sobre o vídeo (textos e GIFs/adesivos), desenhadas quadro a quadro com o Pillow.

Gera um vídeo com fundo transparente (PNG dentro de .mov) só do trecho em que há camadas; a montagem
final o põe por cima do vídeo. As contas de posição, tamanho, giro, transparência e efeitos vêm de
onefeed/animacao.py, iguais às da prévia do editor.
"""

import math
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageSequence

from . import animacao as an
from . import edicao as ed
from . import legendas

FPS = 30


def _cor(hexa, alfa=255):
    h = (hexa or "#FFFFFF").lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), alfa)


def _arquivo_fonte(id_fonte):
    nome, arq = legendas.FONTES_TEXTO.get(id_fonte or "negrito", legendas.FONTES_TEXTO["negrito"])
    caminho = legendas.PASTA_FONTES / arq
    if not caminho.exists():
        reserva = sorted(legendas.PASTA_FONTES.glob("Poppins-*.ttf")) or sorted(Path("/usr/share/fonts").rglob("DejaVuSans-Bold.ttf"))
        caminho = reserva[0] if reserva else None
    return nome, caminho


class Texto:
    """Um texto da ferramenta Texto. Desenha o bloco inteiro (todas as linhas) numa imagem transparente
    cujo centro é o ponto (x, y) do texto, como a prévia (que centraliza o bloco nesse ponto)."""

    def __init__(self, dados, largura, altura):
        self.d = dados
        self.texto = str(dados.get("texto") or "")
        self.px = min(largura, altura) * max(20, min(300, float(dados.get("tamanho", 80)))) / 1000
        nome, arq = _arquivo_fonte(dados.get("fonte"))
        self.fonte = ImageFont.truetype(str(arq), max(4, round(self.px))) if arq else ImageFont.load_default(round(self.px))
        self.linha = legendas.fator(nome) * self.px  # mesma altura de linha da prévia
        self.cache = {}

    def imagem(self, letras=1.0):
        n = len(self.texto) if letras >= 1 else int(len(self.texto) * letras)
        if n in self.cache:
            return self.cache[n]
        trecho = self.texto[:n]
        img = self._desenhar(trecho) if trecho.strip() else None
        self.cache[n] = img
        return img

    def _desenhar(self, trecho):
        d, f, px = self.d, self.fonte, self.px
        linhas = trecho.split("\n")
        asc, desc = f.getmetrics()
        larguras = [f.getlength(l) for l in linhas]
        folga = round(px * 0.6)
        W = round(max(larguras + [1]) + 2 * folga)
        H = round(len(linhas) * self.linha + 2 * folga)
        img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        fundo = d.get("fundo") or "contorno"
        cor = _cor(d.get("cor") or "#FFFFFF")
        cor_fundo = _cor(d.get("cor_fundo") or "#000000")
        posicoes = []
        for i, (l, lw) in enumerate(zip(linhas, larguras)):
            topo_linha = folga + i * self.linha
            topo_conteudo = topo_linha + (self.linha - (asc + desc)) / 2
            posicoes.append(((W - lw) / 2, topo_conteudo, topo_conteudo + asc, l, lw))
        if fundo == "caixa":
            caixa = ImageDraw.Draw(img)
            for x, topo, _base, l, lw in posicoes:
                if l.strip():
                    caixa.rounded_rectangle([x - 0.25 * px, topo - 0.1 * px, x + lw + 0.25 * px, topo + asc + desc + 0.1 * px],
                                            radius=0.2 * px, fill=cor_fundo)
        if fundo == "sombra":
            sombra = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            ds = ImageDraw.Draw(sombra)
            for x, _topo, base, l, _lw in posicoes:
                ds.text((x, base + 0.06 * px), l, font=f, fill=(0, 0, 0, 166), anchor="ls")
            img = Image.alpha_composite(img, sombra.filter(ImageFilter.GaussianBlur(max(1, 0.07 * px))))
        desenho = ImageDraw.Draw(img)
        contorno = max(1, round(px * 0.07)) if fundo == "contorno" else 0
        for x, _topo, base, l, _lw in posicoes:
            desenho.text((x, base), l, font=f, fill=cor, anchor="ls",
                         stroke_width=contorno, stroke_fill=cor_fundo if contorno else None)
        return img


class Adesivo:
    """Um GIF (animado ou não), PNG ou WebP. largura = fração da largura do vídeo."""

    def __init__(self, dados, caminho, largura, altura):
        self.d = dados
        base_w = max(8, round(float(dados.get("largura", 0.4)) * largura))
        self.quadros, self.duracoes = [], []
        with Image.open(caminho) as fonte:
            for q in ImageSequence.Iterator(fonte):
                rgba = q.convert("RGBA")
                h = max(8, round(base_w * rgba.height / max(1, rgba.width)))
                self.quadros.append(rgba.resize((base_w, h), Image.LANCZOS))
                self.duracoes.append(max(20, int(q.info.get("duration", 100) or 100)))
        self.total = sum(self.duracoes)

    def imagem(self, local):
        if len(self.quadros) == 1:
            return self.quadros[0]
        ms = (local * 1000) % self.total
        for q, d in zip(self.quadros, self.duracoes):
            if ms < d:
                return q
            ms -= d
        return self.quadros[-1]


class Legenda:
    """Legenda da fala, com o estilo, o destaque da palavra falada e a animação escolhidos na tela Legendas.
    Mesmo desenho da prévia (pagina/editor/app.js, desenharLegenda)."""

    def __init__(self, edicao_dados, palavras, largura, altura):
        cfg = edicao_dados.get("legendas") or {}
        self.W, self.H = largura, altura
        est = legendas.ESTILOS.get(cfg.get("estilo") or "destaque", legendas.ESTILOS["destaque"])
        self.est = est
        escala = max(0.6, min(1.6, float(cfg.get("tamanho") or 100) / 100))
        self.px = min(largura, altura) * 0.085 * est["escala"] * escala
        arq = legendas.PASTA_FONTES / legendas.ARQUIVOS.get(est["fonte"], "")
        if not arq.exists():
            reserva = sorted(legendas.PASTA_FONTES.glob("Poppins-*.ttf"))
            arq = reserva[0] if reserva else None
        self.fonte = ImageFont.truetype(str(arq), max(4, round(self.px))) if arq else ImageFont.load_default(round(self.px))
        self.arq = arq
        self.cor_d = cfg.get("cor") or "#FFD54A"
        self.anim = cfg.get("animacao") or {}
        self.alin, self.margem = legendas.POSICOES.get(cfg.get("posicao") or "embaixo", legendas.POSICOES["embaixo"])
        self.blocos = ed.blocos_de_legenda(palavras, cfg.get("palavras_por_vez", 3))
        self.cache = {}
        self.fontes_pulo = {}

    def intervalo(self):
        if not self.blocos:
            return None
        return self.blocos[0]["i"], self.blocos[-1]["f"]

    def _fonte(self, s):
        if abs(s - 1) < 1e-3 or not self.arq:
            return self.fonte
        k = round(s, 2)
        if k not in self.fontes_pulo:
            self.fontes_pulo[k] = ImageFont.truetype(str(self.arq), max(4, round(self.px * k)))
        return self.fontes_pulo[k]

    def _render(self, ib, ativa, visiveis, pulo):
        chave = (ib, ativa, visiveis, round(pulo, 2))
        if chave in self.cache:
            return self.cache[chave]
        est, f, px = self.est, self.fonte, self.px
        b = self.blocos[ib]
        palavras = [w["t"].upper() if est["caixa_alta"] else w["t"] for w in b["palavras"]]
        espaco = f.getlength(" ")
        larg = [f.getlength(p) for p in palavras]
        pad_x = 0.35 * px if est["fundo"] else 0
        limite = self.W * 0.84 - 2 * pad_x
        linhas, atual, w_atual = [], [], 0.0
        for n, lw in enumerate(larg):
            novo = lw if not atual else w_atual + espaco + lw
            if atual and novo > limite:
                linhas.append((atual, w_atual))
                atual, w_atual = [n], lw
            else:
                atual, w_atual = atual + [n], novo
        if atual:
            linhas.append((atual, w_atual))
        lh = 1.18 * px
        asc, desc = f.getmetrics()
        folga = round(px * 0.8)
        largura_bloco = max(w for _, w in linhas) + 2 * pad_x
        Wi, Hi = round(largura_bloco + 2 * folga), round(len(linhas) * lh + 2 * folga)
        img = Image.new("RGBA", (Wi, Hi), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        contorno = max(0, round(est["contorno"] * 1.2)) if not est["fundo"] else 0
        destaque = self.anim.get("destaque") or "cor"
        cor_d = _cor(self.cor_d)
        sombra_img = Image.new("RGBA", (Wi, Hi), (0, 0, 0, 0)) if est["sombra"] and not est["fundo"] else None
        textos = []
        for li, (idxs, lw) in enumerate(linhas):
            topo = folga + li * lh + (lh - (asc + desc)) / 2
            base = topo + asc
            x = (Wi - lw) / 2
            if est["fundo"]:
                d.rounded_rectangle([x - pad_x, topo - 0.12 * px, x + lw + pad_x, topo + asc + desc + 0.12 * px],
                                    radius=0.25 * px, fill=_cor(est["fundo"][:7], int(est["fundo"][7:9], 16) if len(est["fundo"]) > 7 else 255))
            for n in idxs:
                if n < visiveis:
                    textos.append((n, x, base))
                x += larg[n] + espaco
        for n, x, base in textos:
            eh = n == ativa and destaque != "nenhum"
            if eh and destaque == "caixa":
                d.rounded_rectangle([x - 0.15 * px, base - asc - 0.08 * px, x + larg[n] + 0.15 * px, base + desc + 0.08 * px],
                                    radius=0.2 * px, fill=cor_d)
        for n, x, base in textos:
            eh = n == ativa and destaque != "nenhum"
            cor = (20, 20, 27, 255) if eh and destaque == "caixa" else cor_d if eh else (255, 255, 255, 255)
            s = pulo if eh and destaque == "pulo" else 1.0
            fonte = self._fonte(s)
            cx = x + larg[n] / 2
            if sombra_img is not None:
                ImageDraw.Draw(sombra_img).text((cx, base + est["sombra"]), palavras[n], font=fonte, anchor="ms", fill=(0, 0, 0, 204))
            d.text((cx, base), palavras[n], font=fonte, anchor="ms", fill=cor,
                   stroke_width=contorno, stroke_fill=(0, 0, 0, 255) if contorno else None)
        if sombra_img is not None:
            sombra_img = sombra_img.filter(ImageFilter.GaussianBlur(max(1, est["sombra"])))
            img = Image.alpha_composite(sombra_img, img)
        self.cache[chave] = img
        return img

    def desenhar(self, quadro, t):
        for ib, b in enumerate(self.blocos):
            if b["i"] <= t < b["f"]:
                break
        else:
            return
        e = an.estado_legenda(b, t, self.anim)
        img = self._render(ib, e["ativa"], e["visiveis"], e["pulo"])
        ef = e["efeito"]
        if ef["op"] <= 0.003 or ef["esc"] <= 0.01:
            return
        folga = round(self.px * 0.8)
        meio_h = img.height / 2
        if self.alin == 2:      # embaixo: a borda de baixo do bloco fica na margem
            cy = self.H - self.margem * self.H - (img.height - 2 * folga) / 2
        elif self.alin == 8:    # em cima
            cy = self.margem * self.H + (img.height - 2 * folga) / 2
        else:
            cy = self.H / 2
        del meio_h
        est = {"x": 0.5 + ef["dx"], "y": cy / self.H + ef["dy"], "escala": ef["esc"], "rot": ef["rot"],
               "opacidade": ef["op"]}
        _colocar(quadro, img, est, self.W, self.H)


def _colocar(quadro, img, est, largura, altura):
    if img is None or est["opacidade"] <= 0.003 or est["escala"] <= 0.01:
        return
    esc, rot = est["escala"], est["rot"]
    if abs(esc - 1) > 1e-3:
        img = img.resize((max(1, round(img.width * esc)), max(1, round(img.height * esc))), Image.BICUBIC)
    if abs(rot) > 0.01:
        img = img.rotate(-rot, resample=Image.BICUBIC, expand=True)  # positivo = sentido horário, como na prévia
    if est["opacidade"] < 0.999:
        alfa = img.getchannel("A").point(lambda a, o=est["opacidade"]: round(a * o))
        img = img.copy()
        img.putalpha(alfa)
    cx, cy = est["x"] * largura, est["y"] * altura
    _colar(quadro, img, round(cx - img.width / 2), round(cy - img.height / 2))


def _colar(quadro, img, x0, y0):
    """Põe img em quadro na posição (x0, y0), cortando o que sair da tela."""
    a, b = max(0, x0), max(0, y0)
    c, d = min(quadro.width, x0 + img.width), min(quadro.height, y0 + img.height)
    if c <= a or d <= b:
        return
    quadro.alpha_composite(img.crop((a - x0, b - y0, c - x0, d - y0)), (a, b))


def tem_camadas(edicao_dados):
    return bool([t for t in edicao_dados.get("textos") or [] if str(t.get("texto") or "").strip()]
                or edicao_dados.get("adesivos"))


def gerar(edicao_dados, arquivos_adesivos, destino, palavras=None):
    """Desenha as camadas (GIFs, textos e a legenda) e grava um vídeo transparente.
    Devolve (destino, início em segundos) ou None."""
    largura, altura = ed.tamanho(edicao_dados)
    total = ed.duracao_total(edicao_dados)
    itens = []
    for a in edicao_dados.get("adesivos") or []:
        caminho = arquivos_adesivos.get(a.get("arquivo"))
        if caminho and float(a.get("fim", 0)) > float(a.get("inicio", 0)):
            itens.append((a, Adesivo(a, caminho, largura, altura)))
    for t in edicao_dados.get("textos") or []:
        if str(t.get("texto") or "").strip() and float(t.get("fim", 0)) > float(t.get("inicio", 0)):
            itens.append((t, Texto(t, largura, altura)))
    legenda = Legenda(edicao_dados, palavras, largura, altura) if palavras else None
    faixa = legenda.intervalo() if legenda else None
    if (not itens and not faixa) or total <= 0:
        return None
    inicios = [float(d["inicio"]) for d, _ in itens] + ([faixa[0]] if faixa else [])
    fins = [float(d["fim"]) for d, _ in itens] + ([faixa[1]] if faixa else [])
    t0 = max(0.0, min(inicios))
    t1 = min(total, max(fins))
    if t1 <= t0:
        return None
    t0 = math.floor(t0 * FPS) / FPS
    n = max(1, math.ceil((t1 - t0) * FPS))
    vazio = bytes(largura * altura * 4)
    proc = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgba",
                             "-s", f"{largura}x{altura}", "-r", str(FPS), "-i", "-",
                             "-c:v", "png", "-pix_fmt", "rgba", str(destino)], stdin=subprocess.PIPE)
    try:
        for k in range(n):
            t = t0 + k / FPS
            visiveis = [(d, obj) for d, obj in itens if float(d["inicio"]) <= t < float(d["fim"])]
            com_legenda = faixa and faixa[0] <= t < faixa[1]
            if not visiveis and not com_legenda:
                proc.stdin.write(vazio)
                continue
            quadro = Image.new("RGBA", (largura, altura), (0, 0, 0, 0))
            for d, obj in visiveis:
                est = an.estado_camada(d, t)
                img = obj.imagem(est["letras"]) if isinstance(obj, Texto) else obj.imagem(t - float(d["inicio"]))
                _colocar(quadro, img, est, largura, altura)
            if com_legenda:
                legenda.desenhar(quadro, t)
            proc.stdin.write(quadro.tobytes())
    finally:
        proc.stdin.close()
        proc.wait()
    if proc.returncode != 0:
        raise RuntimeError("ffmpeg (camadas) falhou")
    return Path(destino), t0
