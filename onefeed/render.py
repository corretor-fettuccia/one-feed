"""Monta o vídeo final com o FFmpeg, a partir da edição salva pelo editor.

Etapas: cada pedaço da linha do tempo vira um trecho no tamanho final (com corte, velocidade
e máscara) -> os trechos são emendados -> entram a narração, a trilha (que abaixa quando
alguém fala) e as legendas -> a capa é gerada.
"""

import json
import math
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from . import animacao as an
from . import camadas
from . import edicao as ed
from . import legendas
from . import mascaras

FPS = 30
VOZES = ("pt-BR-FranciscaNeural", "pt-BR-AntonioNeural", "pt-BR-ThalitaNeural")


def rodar(cmd):
    r = subprocess.run([str(c) for c in cmd], capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"{Path(str(cmd[0])).name} falhou:\n{r.stderr[-2500:]}")
    return r.stdout


def tem_audio(arquivo):
    saida = rodar(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index",
                   "-of", "csv=p=0", arquivo])
    return bool(saida.strip())


# ---------- máscaras ----------

def _caixa(mascara, largura, altura):
    forma = (mascara or {}).get("forma") or "nenhuma"
    if forma == "nenhuma":
        return 0, 0, largura, altura
    if forma == "faixa":
        h = float(mascara.get("h", 0.4))
        y = float(mascara.get("y", (1 - h) / 2))
        x, w = 0.0, 1.0
    else:
        x, y = float(mascara.get("x", 0.08)), float(mascara.get("y", 0.3))
        w, h = float(mascara.get("w", 0.84)), float(mascara.get("h", 0.4))
    x, y = max(0.0, min(x, 0.95)), max(0.0, min(y, 0.95))
    w, h = max(0.05, min(w, 1 - x)), max(0.05, min(h, 1 - y))
    W, H = round(w * largura) // 2 * 2, round(h * altura) // 2 * 2
    return round(x * largura), round(y * altura), max(W, 2), max(H, 2)


def desenhar_mascara(mascara, W, H, destino):
    """Imagem em tons de cinza: branco = aparece o vídeo, preto = aparece o fundo desfocado."""
    forma = mascara.get("forma")
    suave = max(0, int(mascara.get("suave", 0)))
    raio = max(0, int(mascara.get("raio", 0)))
    img = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(img)
    m = suave  # deixa espaço para o desfoque da borda não cortar
    if forma == "circulo":
        d.ellipse([m, m, W - 1 - m, H - 1 - m], fill=255)
    else:
        d.rounded_rectangle([m, m, W - 1 - m, H - 1 - m], radius=min(raio, W // 2, H // 2), fill=255)
    if suave:
        img = img.filter(ImageFilter.GaussianBlur(suave / 2))
    img.save(destino)


def desenhar_moldura(mascara, W, H, destino):
    raio = max(0, int(mascara.get("raio", 0)))
    esp = max(6, round(min(W, H) * 0.012))
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(img).rounded_rectangle([0, 0, W - 1, H - 1], radius=min(raio, W // 2, H // 2),
                                          outline=(255, 255, 255, 255), width=esp)
    img.save(destino)


# ---------- trechos ----------

def _cobrir(w, h):
    return f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},setsar=1"


def _atempo(vel):
    if abs(vel - 1) < 1e-3:
        return ""
    return f",atempo={vel:.4f}"  # velocidade fica entre 0.5 e 2, dentro do que um atempo aceita


AJUSTE_PADRAO = {"modo": "preencher", "zoom": 1.0, "x": 0.0, "y": 0.0, "girar": 0, "espelhar": False,
                 "brilho": 0.0, "contraste": 1.0, "saturacao": 1.0}


def ajuste_do_clipe(clipe):
    """Enquadramento e cor do clipe (aba Ajustar do editor). Valores fora da faixa são limitados."""
    a = dict(AJUSTE_PADRAO, **(clipe.get("ajuste") or {}))
    chaves = a.get("chaves") or []
    if len(chaves) == 1:  # um ponto só: vale o tempo todo
        a.update({k: v for k, v in chaves[0].items() if k in ("zoom", "x", "y")})
    a["zoom"] = min(4.0, max(0.3, float(a["zoom"])))
    a["x"], a["y"] = (min(1.5, max(-1.5, float(a[k]))) for k in ("x", "y"))
    a["girar"] = int(a["girar"]) % 360 // 90 * 90
    a["brilho"] = min(0.5, max(-0.5, float(a["brilho"])))
    a["contraste"] = min(2.0, max(0.3, float(a["contraste"])))
    a["saturacao"] = min(2.5, max(0.0, float(a["saturacao"])))
    return a


def _orientar(a):
    """Filtros de giro, espelho e cor (aplicados antes do enquadramento)."""
    f = {90: ["transpose=1"], 180: ["hflip", "vflip"], 270: ["transpose=2"]}.get(a["girar"], [])
    if a["espelhar"]:
        f.append("hflip")
    if (a["brilho"], a["contraste"], a["saturacao"]) != (0.0, 1.0, 1.0):
        f.append(f"eq=brightness={a['brilho']:.3f}:contrast={a['contraste']:.3f}:saturation={a['saturacao']:.3f}")
    return f


def _padrao(a):
    return a["modo"] == "preencher" and abs(a["zoom"] - 1) < 1e-3 and abs(a["x"]) < 1e-3 and abs(a["y"]) < 1e-3


def _enquadrar(entrada, saida, W, H, a, n):
    """Encaixa a imagem numa área W x H com o zoom e a posição do editor. O que sobrar vira fundo desfocado.
    Mesma conta da prévia (pagina/editor/app.js, desenharConteudo): escala base = cobrir (preencher) ou
    caber, vezes o zoom; centro deslocado em x*W e y*H."""
    if _padrao(a):
        return [f"{entrada}{_cobrir(W, H)}{saida}"]
    base = "max" if a["modo"] == "preencher" else "min"
    z = a["zoom"]
    escala = f"{base}({W}/iw\\,{H}/ih)*{z:.4f}"
    return [
        f"{entrada}split[e{n}a][e{n}b]",
        f"[e{n}a]{_cobrir(max(2, W // 4 * 2), max(2, H // 4 * 2))},gblur=sigma=14,eq=brightness=-0.12,scale={W}:{H},setsar=1[bg{n}]",
        f"[e{n}b]scale=w='trunc(iw*{escala}/2)*2':h='trunc(ih*{escala}/2)*2',setsar=1[fg{n}]",
        f"[bg{n}][fg{n}]overlay=x='({W}-overlay_w)/2+{a['x'] * W:.1f}':y='({H}-overlay_h)/2+{a['y'] * H:.1f}'"
        f":shortest=1,format=yuv420p{saida}",
    ]


def renderizar_trecho(seg, origem, pasta, n, largura, altura, volume_original):
    clipe = seg["clipe"]
    foto = clipe.get("tipo") == "foto"
    dur = seg["saida_fim"] - seg["saida_ini"]
    mascara = clipe.get("mascara") or {}
    forma = mascara.get("forma") or "nenhuma"
    if forma == "pessoa":
        forma = "nenhuma"  # ainda não existe: fica sem máscara
    ajuste = ajuste_do_clipe(clipe)
    saida = pasta / f"trecho-{n:03d}.mp4"

    entradas = []
    if foto:
        entradas += ["-loop", "1", "-framerate", FPS, "-t", f"{dur:.3f}", "-i", origem]
        base = f"[0:v]fps={FPS},format=yuv420p"
    else:
        entradas += ["-i", origem]
        base = (f"[0:v]trim=start={seg['ini']:.3f}:end={seg['fim']:.3f},setpts=(PTS-STARTPTS)/{seg['vel']:.4f},"
                f"fps={FPS},format=yuv420p")
    orientar = _orientar(ajuste)
    if orientar:
        base += "," + ",".join(orientar)
    filtros = []
    if forma == "nenhuma":
        filtros.append(f"{base}[src]")
        filtros += _enquadrar("[src]", "[v]", largura, altura, ajuste, "t")
    else:
        x, y, W, H = _caixa(mascara, largura, altura)
        arq_mascara = pasta / f"mascara-{n:03d}.png"
        desenhar_mascara(mascara, W, H, arq_mascara)
        entradas += ["-loop", "1", "-i", arq_mascara]
        filtros += [
            f"{base},split[a][b]",
            f"[a]{_cobrir(largura // 4 * 2, altura // 4 * 2)},gblur=sigma=18,eq=brightness=-0.12,"
            f"scale={largura}:{altura}[fundo]",
        ]
        filtros += _enquadrar("[b]", "[caixa]", W, H, ajuste, "m")
        filtros += ["[caixa]format=yuva420p[frente]", "[1:v]format=gray[alfa]",
                    "[frente][alfa]alphamerge[recorte]"]
        if forma == "moldura":
            arq_moldura = pasta / f"moldura-{n:03d}.png"
            desenhar_moldura(mascara, W, H, arq_moldura)
            entradas += ["-loop", "1", "-i", arq_moldura]
            filtros += [f"[fundo][recorte]overlay={x}:{y}:shortest=1[comrecorte]",
                        f"[comrecorte][2:v]overlay={x}:{y}:shortest=1,format=yuv420p[v]"]
        else:
            filtros.append(f"[fundo][recorte]overlay={x}:{y}:shortest=1,format=yuv420p[v]")

    vol = max(0.0, float(volume_original)) / 100 * max(0.0, float(clipe.get("volume", 100))) / 100
    if not foto and tem_audio(origem):
        filtros.append(f"[0:a]atrim=start={seg['ini']:.3f}:end={seg['fim']:.3f},asetpts=PTS-STARTPTS"
                       f"{_atempo(seg['vel'])},aresample=48000,aformat=channel_layouts=stereo,volume={vol:.3f}[a]")
        audio = ["-map", "[a]"]
    else:
        entradas += ["-f", "lavfi", "-t", f"{dur:.3f}", "-i", "anullsrc=r=48000:cl=stereo"]
        audio = ["-map", f"{entradas.count('-i') - 1}:a"]
    rodar(["ffmpeg", "-y", "-v", "error", *entradas, "-filter_complex", ";".join(filtros),
           "-map", "[v]", *audio, "-t", f"{dur:.3f}", "-r", FPS,
           "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2", saida])
    return saida


# ---------- clipes com pontos de animação ou rotação livre (quadro a quadro, OpenCV) ----------

def _dimensoes(origem):
    """Largura e altura como o vídeo aparece (já considerando a rotação gravada pelo celular)."""
    saida = rodar(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                   "stream=width,height:stream_side_data=rotation", "-of", "json", origem])
    s = json.loads(saida)["streams"][0]
    w, h = int(s["width"]), int(s["height"])
    if any(abs(int(d.get("rotation", 0) or 0)) in (90, 270) for d in s.get("side_data_list", []) or []):
        w, h = h, w
    return w, h


def _cobrir_np(np, cv2, img, W, H, extra=1.0):
    h, w = img.shape[:2]
    esc = max(W / w, H / h) * extra
    nw, nh = max(1, round(w * esc)), max(1, round(h * esc))
    r = cv2.resize(img, (nw, nh), interpolation=cv2.INTER_AREA if esc < 1 else cv2.INTER_LINEAR)
    x, y = (nw - W) // 2, (nh - H) // 2
    return r[y:y + H, x:x + W]


def _fundo_desfocado(np, cv2, img, W, H):
    """Fundo desfocado e um pouco mais escuro (igual ao da prévia e ao do caminho do FFmpeg)."""
    pequeno = _cobrir_np(np, cv2, img, max(2, W // 4), max(2, H // 4), 1.1)
    pequeno = cv2.GaussianBlur(pequeno, (0, 0), max(1.0, W / 4 / 45))
    grande = cv2.resize(pequeno, (W, H), interpolation=cv2.INTER_LINEAR).astype(np.float32)
    return grande * 0.85


_segmentador = None


def _cor_bgr(hexa):
    h = (hexa or "#000000").lstrip("#")
    return (int(h[4:6], 16), int(h[2:4], 16), int(h[0:2], 16))


def renderizar_trecho_quadros(seg, origem, pasta, n, largura, altura, volume_original, inicio_clipe, fundos=None):
    """Mesmo resultado de renderizar_trecho, mas calculando cada quadro. Permite: zoom, posição e giro que
    mudam com o tempo; máscaras novas (estrela, coração, losango, texto), invertidas ou animadas; recorte do
    fundo (verde ou inteligente) e fundo à escolha. Mesma conta da prévia (desenharConteudo e desenharClipe)."""
    import cv2
    import numpy as np

    global _segmentador
    clipe = seg["clipe"]
    foto = clipe.get("tipo") == "foto"
    dur = seg["saida_fim"] - seg["saida_ini"]
    quadros = max(1, round(dur * FPS))
    mascara = dict(clipe.get("mascara") or {})
    forma = mascara.get("forma") or "nenhuma"
    if forma == "pessoa":
        forma = "nenhuma"
    inverter = bool(mascara.get("inverter")) and forma != "nenhuma"
    recorte = clipe.get("recorte") or {}
    modo_rec = recorte.get("modo") or "nenhum"
    fundo_cfg = clipe.get("fundo") or {}
    tipo_fundo = fundo_cfg.get("tipo") or "desfocado"
    ajuste = ajuste_do_clipe(clipe)
    ajuste["chaves"] = (clipe.get("ajuste") or {}).get("chaves") or []
    ajuste["rot"] = float((clipe.get("ajuste") or {}).get("rot") or 0)

    fonte_texto = None
    if forma == "texto":
        _nome, arq = legendas.FONTES_TEXTO.get(mascara.get("fonte") or "impacto", legendas.FONTES_TEXTO["impacto"])
        cand = legendas.PASTA_FONTES / arq
        fonte_texto = cand if cand.exists() else next(iter(sorted(legendas.PASTA_FONTES.glob("*.ttf"))), None)

    # tamanho de trabalho: o lado maior até 2x a tela (qualidade boa no zoom, sem pesar)
    w0, h0 = _dimensoes(origem)
    if ajuste["girar"] in (90, 270):
        w0, h0 = h0, w0
    esc0 = min(1.0, 2 * max(largura, altura) / max(w0, h0))
    sw, sh = max(2, round(w0 * esc0 / 2) * 2), max(2, round(h0 * esc0 / 2) * 2)

    entradas = (["-loop", "1", "-framerate", str(FPS), "-t", f"{dur + 0.1:.3f}", "-i", str(origem)] if foto
                else ["-i", str(origem)])
    filtro = (f"fps={FPS}" if foto else
              f"trim=start={seg['ini']:.3f}:end={seg['fim']:.3f},setpts=(PTS-STARTPTS)/{seg['vel']:.4f},fps={FPS}")
    filtro += "".join("," + f for f in _orientar(ajuste)) + f",scale={sw}:{sh},format=bgr24"
    leitor = subprocess.Popen(["ffmpeg", "-v", "error", *entradas, "-vf", filtro, "-frames:v", str(quadros),
                               "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], stdout=subprocess.PIPE)

    # o que aparece atrás
    fundo_fixo = None
    if tipo_fundo == "cor":
        fundo_fixo = np.empty((altura, largura, 3), np.float32)
        fundo_fixo[:] = _cor_bgr(fundo_cfg.get("cor") or "#000000")
    elif tipo_fundo == "imagem" and fundos and fundos.get(fundo_cfg.get("arquivo")):
        img = cv2.imread(str(fundos[fundo_cfg["arquivo"]]), cv2.IMREAD_COLOR)
        if img is not None:
            fundo_fixo = _cobrir_np(np, cv2, img, largura, altura).astype(np.float32)
    if tipo_fundo == "transparente":
        fundo_fixo = np.zeros((altura, largura, 3), np.float32)  # sem vídeo por baixo ainda: fica preto

    if modo_rec == "inteligente" and _segmentador is None:
        _segmentador = mascaras.Segmentador()

    cache_forma, cache_moldura = {}, {}

    def forma_em(BW, BH):
        if (BW, BH) not in cache_forma:
            img = mascaras.desenhar_forma(dict(mascara, forma=forma), BW, BH, fonte_texto)
            cache_forma[(BW, BH)] = (np.asarray(img, dtype=np.float32) / 255)[..., None]
        return cache_forma[(BW, BH)]

    def moldura_em(BW, BH):
        if (BW, BH) not in cache_moldura:
            arq = pasta / f"moldura-{n:03d}.png"
            desenhar_moldura(mascara, BW, BH, arq)
            m = np.asarray(Image.open(arq).convert("RGBA"), dtype=np.float32)
            cache_moldura[(BW, BH)] = (m[..., 2::-1].copy(), m[..., 3:4] / 255)
        return cache_moldura[(BW, BH)]

    vol = max(0.0, float(volume_original)) / 100 * max(0.0, float(clipe.get("volume", 100))) / 100
    if not foto and tem_audio(origem):
        audio_in = ["-i", str(origem)]
        audio_f = (f"[1:a]atrim=start={seg['ini']:.3f}:end={seg['fim']:.3f},asetpts=PTS-STARTPTS{_atempo(seg['vel'])},"
                   f"aresample=48000,aformat=channel_layouts=stereo,volume={vol:.3f}[a]")
    else:
        audio_in = ["-f", "lavfi", "-t", f"{dur:.3f}", "-i", "anullsrc=r=48000:cl=stereo"]
        audio_f = "[1:a]anull[a]"
    saida = pasta / f"trecho-{n:03d}.mp4"
    escritor = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24",
                                 "-s", f"{largura}x{altura}", "-r", str(FPS), "-i", "-", *audio_in,
                                 "-filter_complex", audio_f, "-map", "0:v", "-map", "[a]", "-t", f"{dur:.3f}",
                                 "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
                                 "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2", str(saida)],
                                stdin=subprocess.PIPE)
    ultimo = None
    try:
        for k in range(quadros):
            dados = leitor.stdout.read(sw * sh * 3)
            if len(dados) == sw * sh * 3:
                ultimo = np.frombuffer(dados, dtype=np.uint8).reshape(sh, sw, 3)
            if ultimo is None:
                break
            src = ultimo
            local = seg["saida_ini"] + k / FPS - inicio_clipe
            a = an.ajuste_no_tempo(ajuste, local)

            # área onde a imagem do clipe é encaixada
            if forma == "nenhuma" or inverter:
                bx, by, BW, BH = 0, 0, largura, altura
            else:
                cx = mascaras.caixa_no_tempo(mascara, local)
                BW = max(2, round(min(2.5, max(0.02, cx["w"])) * largura))
                BH = max(2, round(min(2.5, max(0.02, cx["h"])) * altura))
                bx, by = round(cx["x"] * largura), round(cx["y"] * altura)

            base = (max if ajuste["modo"] != "caber" else min)(BW / sw, BH / sh)
            esc = base * max(0.05, a["zoom"])
            ang = math.radians(a["rot"])
            c, s_ = math.cos(ang) * esc, math.sin(ang) * esc
            ccx, ccy = BW / 2 + a["x"] * BW, BH / 2 + a["y"] * BH
            M = np.array([[c, -s_, ccx - (c * sw / 2 - s_ * sh / 2)],
                          [s_, c, ccy - (s_ * sw / 2 + c * sh / 2)]], dtype=np.float32)
            conteudo = cv2.warpAffine(src, M, (BW, BH), flags=cv2.INTER_LINEAR, borderValue=(0, 0, 0))
            alfa = cv2.warpAffine(np.full((sh, sw), 255, np.uint8), M, (BW, BH), flags=cv2.INTER_LINEAR)
            alfa = (alfa.astype(np.float32) / 255)[..., None]
            conteudo_f = conteudo.astype(np.float32)
            if modo_rec == "verde":
                av, conteudo_f = mascaras.alfa_verde(np, conteudo, recorte)
                alfa = alfa * av[..., None]
            elif modo_rec == "inteligente":
                alfa = alfa * _segmentador.alfa(np, cv2, conteudo)[..., None]

            fundo = fundo_fixo if fundo_fixo is not None else _fundo_desfocado(np, cv2, src, largura, altura)
            quadro = fundo.copy()
            if forma != "nenhuma" and inverter:
                cx = mascaras.caixa_no_tempo(mascara, local)
                FW = max(2, round(min(2.5, max(0.02, cx["w"])) * largura))
                FH = max(2, round(min(2.5, max(0.02, cx["h"])) * altura))
                buraco = np.zeros((altura, largura, 1), np.float32)
                _colar_np(buraco, forma_em(FW, FH), round(cx["x"] * largura), round(cx["y"] * altura))
                alfa = alfa * (1 - buraco)
            elif forma != "nenhuma":
                alfa = alfa * forma_em(BW, BH)
            camada = conteudo_f * alfa
            if (bx, by, BW, BH) == (0, 0, largura, altura):
                quadro = camada + quadro * (1 - alfa)
            else:
                _misturar_np(quadro, camada, alfa, bx, by)
                if forma == "moldura":
                    cor_m, alfa_m = moldura_em(BW, BH)
                    _misturar_np(quadro, cor_m * alfa_m, alfa_m, bx, by)
            if a.get("opacidade", 1) < 0.999:  # some no preto (transição)
                quadro = quadro * max(0.0, float(a["opacidade"]))
            escritor.stdin.write(np.clip(quadro, 0, 255).astype(np.uint8).tobytes())
    finally:
        leitor.stdout.close()
        leitor.wait()
        escritor.stdin.close()
        escritor.wait()
    if escritor.returncode != 0 or not saida.exists():
        raise RuntimeError(f"não consegui montar o clipe '{clipe.get('nome') or clipe.get('arquivo')}'")
    return saida


def _recorte_np(H, W, x, y, h, w):
    """Parte de uma área (x, y, w, h) que cai dentro da tela, e o pedaço correspondente da área."""
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x1 <= x0 or y1 <= y0:
        return None
    return (slice(y0, y1), slice(x0, x1)), (slice(y0 - y, y1 - y), slice(x0 - x, x1 - x))


def _misturar_np(quadro, camada_pre, alfa, x, y):
    """quadro[área] = camada (já multiplicada pelo alfa) + quadro * (1 - alfa), cortando o que sai da tela."""
    r = _recorte_np(quadro.shape[0], quadro.shape[1], x, y, alfa.shape[0], alfa.shape[1])
    if r:
        dst, src = r
        quadro[dst] = camada_pre[src] + quadro[dst] * (1 - alfa[src])


def _colar_np(destino, img, x, y):
    r = _recorte_np(destino.shape[0], destino.shape[1], x, y, img.shape[0], img.shape[1])
    if r:
        dst, src = r
        destino[dst] = img[src]


# ---------- vídeos e fotos por cima (faixa Sobrepor) ----------

class _Sobreposto:
    """Um vídeo ou foto por cima. A máscara e o recorte são feitos na própria imagem, que depois é posta na
    tela com o tamanho, a posição, o giro e a opacidade do momento (igual a desenharSobreposto em app.js)."""

    def __init__(self, seg, origem, largura, altura, total):
        global _segmentador
        self.seg, self.W, self.H = seg, largura, altura
        clipe = self.clipe = seg["clipe"]
        self.foto = clipe.get("tipo") == "foto"
        bruto = clipe.get("ajuste") or {}
        self.ajuste = dict(ajuste_do_clipe(clipe), **{k: bruto[k] for k in ("zoom", "x", "y") if bruto.get(k) is not None})
        self.ajuste["chaves"] = bruto.get("chaves") or []
        self.k0 = math.ceil(seg["saida_ini"] * FPS - 1e-6)
        self.k1 = min(math.ceil(min(seg["saida_fim"], total) * FPS - 1e-6), round(total * FPS))
        w0, h0 = _dimensoes(origem)
        if self.ajuste["girar"] in (90, 270):
            w0, h0 = h0, w0
        self.base = (min if self.ajuste["modo"] == "caber" else max)(largura / w0, altura / h0) * w0  # largura com zoom 1
        zooms = [float(self.ajuste["zoom"])] + [float(c["zoom"]) for c in self.ajuste["chaves"] if c.get("zoom") is not None]
        reducao = min(1.0, self.base * max(0.05, max(zooms)) / w0)   # só o tamanho que vai aparecer
        self.sw, self.sh = max(2, round(w0 * reducao / 2) * 2), max(2, round(h0 * reducao / 2) * 2)
        mascara = clipe.get("mascara") or {}
        self.mascara = dict(mascara)
        self.forma = mascara.get("forma") or "nenhuma"
        if self.forma == "pessoa":
            self.forma = "nenhuma"
        self.recorte = clipe.get("recorte") or {}
        self.modo_rec = self.recorte.get("modo") or "nenhum"
        if self.modo_rec == "inteligente" and _segmentador is None:
            _segmentador = mascaras.Segmentador()
        self.fonte = None
        if self.forma == "texto":
            _nome, arq = legendas.FONTES_TEXTO.get(mascara.get("fonte") or "impacto", legendas.FONTES_TEXTO["impacto"])
            cand = legendas.PASTA_FONTES / arq
            self.fonte = cand if cand.exists() else next(iter(sorted(legendas.PASTA_FONTES.glob("*.ttf"))), None)
        self.cache_forma = {}
        self.leitor = self.ultimo = self.pronto = None
        self.origem = origem

    def abrir(self):
        dur = self.seg["saida_fim"] - self.seg["saida_ini"]
        if self.foto:
            entradas, filtro = ["-i", str(self.origem)], []
        else:
            entradas = ["-i", str(self.origem)]
            filtro = [f"trim=start={self.seg['ini']:.3f}:end={self.seg['fim']:.3f}",
                      f"setpts=(PTS-STARTPTS)/{self.seg['vel']:.4f}", f"fps={FPS}"]
        filtro += _orientar(self.ajuste) + [f"scale={self.sw}:{self.sh}", "format=bgra" if self.foto else "format=bgr24"]
        self.canais = 4 if self.foto else 3   # PNG com fundo transparente continua transparente
        self.leitor = subprocess.Popen(["ffmpeg", "-v", "error", *entradas, "-vf", ",".join(filtro),
                                        "-frames:v", "1" if self.foto else str(max(1, math.ceil(dur * FPS) + 1)),
                                        "-f", "rawvideo", "-pix_fmt", "bgra" if self.foto else "bgr24", "-"],
                                       stdout=subprocess.PIPE)

    def fechar(self):
        if self.leitor:
            self.leitor.stdout.close()
            self.leitor.wait()
            self.leitor = None

    def _alfa_da_forma(self, np, local):
        """(alfa da máscara, moldura ou None), do tamanho da imagem."""
        cx = mascaras.caixa_no_tempo(self.mascara, local)
        x, y = round(cx["x"] * self.sw), round(cx["y"] * self.sh)
        w = max(2, round(min(2.5, max(0.02, cx["w"])) * self.sw))
        h = max(2, round(min(2.5, max(0.02, cx["h"])) * self.sh))
        chave = (x, y, w, h)
        if chave not in self.cache_forma:
            escala = min(self.sw, self.sh) / 1080
            m = dict(self.mascara, forma=self.forma, suave=round(float(self.mascara.get("suave") or 0) * escala),
                     raio=round(float(self.mascara.get("raio") or 0) * escala))
            alfa = np.zeros((self.sh, self.sw), np.uint8)
            _colar_np(alfa, np.asarray(mascaras.desenhar_forma(m, w, h, self.fonte)), x, y)
            inverter = bool(self.mascara.get("inverter"))
            borda = None
            if inverter:
                alfa = 255 - alfa
            elif self.forma == "moldura":
                img = Image.new("L", (w, h), 0)
                ImageDraw.Draw(img).rounded_rectangle([0, 0, w - 1, h - 1], radius=min(m["raio"], w // 2, h // 2),
                                                      outline=255, width=max(1, round(min(w, h) * 0.02)))
                borda = np.zeros((self.sh, self.sw), np.uint8)
                _colar_np(borda, np.asarray(img), x, y)
            if len(self.cache_forma) > 8:
                self.cache_forma.clear()
            self.cache_forma[chave] = (alfa, borda)
        return self.cache_forma[chave]

    def _imagem(self, np, cv2, local):
        """Imagem do momento já recortada: (cores multiplicadas pelo alfa, alfa), em uint8."""
        novo = False
        if self.ultimo is None or not self.foto:
            tam = self.sw * self.sh * self.canais
            dados = self.leitor.stdout.read(tam)
            if len(dados) == tam:
                self.ultimo, novo = np.frombuffer(dados, np.uint8).reshape(self.sh, self.sw, self.canais), True
        if self.ultimo is None:
            return None
        if self.pronto is not None and not novo and not self.mascara.get("chaves"):
            return self.pronto
        cor = self.ultimo[..., :3].copy() if self.canais == 4 else self.ultimo
        alfa = self.ultimo[..., 3].copy() if self.canais == 4 else np.full((self.sh, self.sw), 255, np.uint8)
        if self.modo_rec == "verde":
            av, cor_f = mascaras.alfa_verde(np, cor, self.recorte)
            cor = np.clip(cor_f, 0, 255).astype(np.uint8)
            alfa = cv2.multiply(alfa, (av * 255).astype(np.uint8), scale=1 / 255)
        elif self.modo_rec == "inteligente":
            alfa = cv2.multiply(alfa, (_segmentador.alfa(np, cv2, cor) * 255).astype(np.uint8), scale=1 / 255)
        if self.forma != "nenhuma":
            af, borda = self._alfa_da_forma(np, local)
            alfa = cv2.multiply(alfa, af, scale=1 / 255)
            if borda is not None:
                cor = cv2.add(cv2.multiply(cor, cv2.merge([255 - borda] * 3), scale=1 / 255), cv2.merge([borda] * 3))
                alfa = cv2.max(alfa, borda)
        self.pronto = (cv2.multiply(cor, cv2.merge([alfa] * 3), scale=1 / 255), alfa)
        return self.pronto

    def desenhar(self, np, cv2, quadro, k):
        if not self.k0 <= k < self.k1:
            return
        if self.leitor is None:
            self.abrir()
        local = k / FPS - self.seg["saida_ini"]
        img = self._imagem(np, cv2, local)
        if img is None:
            return
        a = an.ajuste_no_tempo(self.ajuste, local)
        op = max(0.0, min(1.0, float(a["opacidade"])))
        if op > 0.003:
            esc = self.base * max(0.05, a["zoom"]) / self.sw
            ang = math.radians(a["rot"])
            c, s = math.cos(ang) * esc, math.sin(ang) * esc
            cx, cy = self.W / 2 + a["x"] * self.W, self.H / 2 + a["y"] * self.H
            # só a parte da tela que a imagem ocupa
            mw = (abs(c) * self.sw + abs(s) * self.sh) / 2 + 2
            mh = (abs(s) * self.sw + abs(c) * self.sh) / 2 + 2
            x0, y0 = max(0, math.floor(cx - mw)), max(0, math.floor(cy - mh))
            x1, y1 = min(self.W, math.ceil(cx + mw)), min(self.H, math.ceil(cy + mh))
            if x1 > x0 and y1 > y0:
                # o centro do pixel fica em +0,5, como no canvas do navegador
                M = np.array([[c, -s, cx - x0 - 0.5 - (c * (self.sw - 1) - s * (self.sh - 1)) / 2],
                              [s, c, cy - y0 - 0.5 - (s * (self.sw - 1) + c * (self.sh - 1)) / 2]], np.float64)
                cor = cv2.warpAffine(img[0], M, (x1 - x0, y1 - y0), flags=cv2.INTER_LINEAR)
                alfa = cv2.warpAffine(img[1], M, (x1 - x0, y1 - y0), flags=cv2.INTER_LINEAR)
                if op < 0.999:
                    cor, alfa = cv2.convertScaleAbs(cor, alpha=op), cv2.convertScaleAbs(alfa, alpha=op)
                area = quadro[y0:y1, x0:x1]
                area[:] = cv2.add(cor, cv2.multiply(area, cv2.merge([255 - alfa] * 3), scale=1 / 255))
        if k + 1 >= self.k1:
            self.fechar()


def renderizar_sobrepostos(edicao_dados, arquivos, base, pasta, largura, altura, total, volume_original):
    """Põe os vídeos e fotos da faixa Sobrepor em cima do vídeo já emendado e mistura o som deles.
    Devolve o vídeo novo, ou o mesmo se não houver nada por cima."""
    segs = [s for s in ed.segmentos_sobrepostos(edicao_dados) if s["saida_ini"] < total]
    if not segs:
        return base
    import cv2
    import numpy as np

    camadas_v = [_Sobreposto(s, arquivos[s["clipe"]["arquivo"]], largura, altura, total) for s in segs]
    entradas, filtros, sons = [], [], ["[1:a]"]
    for s in segs:
        origem = arquivos[s["clipe"]["arquivo"]]
        vol = max(0.0, float(volume_original)) / 100 * max(0.0, float(s["clipe"].get("volume", 100))) / 100
        if s["clipe"].get("tipo") == "foto" or vol <= 0 or not tem_audio(origem):
            continue
        n = len(sons)
        entradas += ["-i", str(origem)]
        filtros.append(f"[{n + 1}:a]atrim=start={s['ini']:.3f}:end={s['fim']:.3f},asetpts=PTS-STARTPTS{_atempo(s['vel'])},"
                       f"aresample=48000,aformat=channel_layouts=stereo,volume={vol:.3f},"
                       f"adelay={round(s['saida_ini'] * 1000)}:all=1[s{n}]")
        sons.append(f"[s{n}]")
    audio = "1:a"
    if filtros:
        filtros.append(f"{''.join(sons)}amix=inputs={len(sons)}:duration=first:normalize=0[som]")
        audio = "[som]"
    saida = pasta / "sobreposto.mp4"
    tam = largura * altura * 3
    leitor = subprocess.Popen(["ffmpeg", "-v", "error", "-i", str(base), "-vf", f"fps={FPS},format=bgr24",
                               "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], stdout=subprocess.PIPE)
    escritor = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24",
                                 "-s", f"{largura}x{altura}", "-r", str(FPS), "-i", "-", "-i", str(base), *entradas,
                                 *(["-filter_complex", ";".join(filtros)] if filtros else []),
                                 "-map", "0:v", "-map", audio, "-t", f"{total:.3f}",
                                 "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p",
                                 "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", str(saida)],
                                stdin=subprocess.PIPE)
    k = 0
    try:
        while True:
            dados = leitor.stdout.read(tam)
            if len(dados) < tam:
                break
            if any(c.k0 <= k < c.k1 for c in camadas_v):
                quadro = np.frombuffer(bytearray(dados), np.uint8).reshape(altura, largura, 3)
                for c in camadas_v:
                    c.desenhar(np, cv2, quadro, k)
                dados = quadro.tobytes()
            escritor.stdin.write(dados)
            k += 1
    finally:
        for c in camadas_v:
            c.fechar()
        leitor.stdout.close()
        leitor.wait()
        escritor.stdin.close()
        escritor.wait()
    if escritor.returncode != 0 or not k:
        raise RuntimeError("não consegui montar os vídeos por cima")
    return saida


# ---------- narração ----------

async def _narrar(texto, voz, destino):
    import edge_tts
    try:
        comunicador = edge_tts.Communicate(texto, voz, boundary="WordBoundary")
    except TypeError:  # versões antigas já mandam as palavras
        comunicador = edge_tts.Communicate(texto, voz)
    palavras = []
    with open(destino, "wb") as f:
        async for parte in comunicador.stream():
            if parte["type"] == "audio":
                f.write(parte["data"])
            elif parte["type"] == "WordBoundary":
                i = parte["offset"] / 1e7
                palavras.append({"t": parte["text"], "i": i, "f": i + parte["duration"] / 1e7, "p": 1.0})
    return palavras


def narrar(texto, voz, destino):
    """Gera a narração com a voz escolhida. Devolve as palavras com o tempo de cada uma."""
    import asyncio
    return asyncio.run(_narrar(texto, voz if voz in VOZES else VOZES[0], destino))


# ---------- capa ----------

def fonte(tamanho, nomes=("Poppins-ExtraBold.ttf", "Poppins-Bold.ttf", "DejaVuSans-Bold.ttf")):
    for nome in nomes:
        for pasta in (Path("fontes"), Path.home() / ".fonts", Path("/usr/share/fonts")):
            achados = list(pasta.rglob(nome)) if pasta.exists() else []
            if achados:
                return ImageFont.truetype(str(achados[0]), tamanho)
    return ImageFont.load_default(tamanho)


def gerar_capa(base, texto, largura, altura, destino):
    img = Image.open(base).convert("RGB")
    escala = max(largura / img.width, altura / img.height)
    img = img.resize((round(img.width * escala), round(img.height * escala)))
    esq, topo = (img.width - largura) // 2, (img.height - altura) // 2
    img = img.crop((esq, topo, esq + largura, topo + altura))
    texto = (texto or "").strip()
    if texto:
        tam = round(min(largura, altura) * 0.1)
        f = fonte(tam)
        d = ImageDraw.Draw(img)
        linhas, atual = [], ""
        for palavra in texto.split():
            teste = f"{atual} {palavra}".strip()
            if d.textlength(teste, font=f) > largura * 0.86 and atual:
                linhas.append(atual)
                atual = palavra
            else:
                atual = teste
        linhas.append(atual)
        alt_linha = round(tam * 1.15)
        y = round(altura * 0.62) - alt_linha * len(linhas) // 2
        sombra = Image.new("RGBA", img.size, (0, 0, 0, 0))
        ds = ImageDraw.Draw(sombra)
        for n, linha in enumerate(linhas):
            x = (largura - d.textlength(linha, font=f)) / 2
            ds.text((x, y + n * alt_linha), linha, font=f, fill=(0, 0, 0, 200),
                    stroke_width=round(tam * 0.08), stroke_fill=(0, 0, 0, 200))
        img = Image.alpha_composite(img.convert("RGBA"), sombra.filter(ImageFilter.GaussianBlur(6))).convert("RGB")
        d = ImageDraw.Draw(img)
        for n, linha in enumerate(linhas):
            x = (largura - d.textlength(linha, font=f)) / 2
            d.text((x, y + n * alt_linha), linha, font=f, fill=(255, 255, 255),
                   stroke_width=round(tam * 0.05), stroke_fill=(0, 0, 0))
    img.save(destino, "JPEG", quality=90)


# ---------- tudo junto ----------

def renderizar(edicao_dados, transcricao, arquivos, trilha, pasta, destino, capa_destino, capa_enviada=None,
               narracao_gravada=None, adesivos=None, fundos=None):
    """arquivos: {nome do arquivo do clipe: caminho local}. trilha: caminho da música ou None.
    Devolve um resumo (duração, se teve legenda, etc.)."""
    pasta = Path(pasta)
    pasta.mkdir(parents=True, exist_ok=True)
    largura, altura = ed.tamanho(edicao_dados)
    audio_cfg = edicao_dados.get("audio") or {}
    segs = ed.segmentos(edicao_dados, transcricao)
    if not segs:
        raise ValueError("a linha do tempo está vazia: adicione pelo menos um clipe")

    inicio_clipe = {}
    for seg in segs:
        inicio_clipe.setdefault(seg["clipe"]["id"], seg["saida_ini"])
    trechos = []
    for n, seg in enumerate(segs):
        origem = arquivos[seg["clipe"]["arquivo"]]
        if an.clipe_animado(seg["clipe"]) or mascaras.precisa_quadros(seg["clipe"]):
            trechos.append(renderizar_trecho_quadros(seg, origem, pasta, n, largura, altura, audio_cfg.get("original", 100),
                                                     inicio_clipe[seg["clipe"]["id"]], fundos=fundos))
        else:
            trechos.append(renderizar_trecho(seg, origem, pasta, n, largura, altura, audio_cfg.get("original", 100)))
    lista = pasta / "trechos.txt"
    lista.write_text("".join(f"file '{t.name}'\n" for t in trechos))
    emendado = pasta / "emendado.mp4"
    rodar(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lista, "-c", "copy", emendado])
    duracao = segs[-1]["saida_fim"]
    emendado = renderizar_sobrepostos(edicao_dados, arquivos, emendado, pasta, largura, altura, duracao,
                                      audio_cfg.get("original", 100))

    # narração
    narr = audio_cfg.get("narracao") or {}
    arq_narr, palavras_narr, inicio_narr = None, [], 0.4
    if narr.get("ativa") and narr.get("fonte") == "gravacao" and narracao_gravada:
        arq_narr, inicio_narr = Path(narracao_gravada), 0.0
    elif narr.get("ativa") and narr.get("fonte") != "gravacao" and (narr.get("texto") or "").strip():
        arq_narr = pasta / "narracao.mp3"
        palavras_narr = narrar(narr["texto"].strip(), narr.get("voz"), arq_narr)
        palavras_narr = [dict(w, i=w["i"] + inicio_narr, f=w["f"] + inicio_narr) for w in palavras_narr]

    # legendas: a fala do vídeo + a narração
    leg_cfg = edicao_dados.get("legendas") or {}
    arq_ass = None
    palavras = []
    if leg_cfg.get("ativa"):
        palavras = ed.palavras_no_video(edicao_dados, transcricao) + [
            w for w in palavras_narr if w["i"] < duracao]
        palavras.sort(key=lambda w: w["i"])
    # textos, GIFs e a legenda: vídeo transparente desenhado quadro a quadro (com as animações)
    camada = None
    if palavras or camadas.tem_camadas(edicao_dados):
        camada = camadas.gerar(edicao_dados, adesivos or {}, pasta / "camadas.mov", palavras=palavras)

    entradas, filtros = ["-i", emendado], []
    voz = "[0:a]"
    if arq_narr:
        entradas += ["-i", arq_narr]
        vol_n = float(narr.get("volume", 100)) / 100
        filtros.append(f"[1:a]adelay={int(inicio_narr * 1000)}:all=1,aresample=48000,"
                       f"aformat=channel_layouts=stereo,volume={vol_n:.3f}[narr]")
        filtros.append("[0:a][narr]amix=inputs=2:duration=first:normalize=0[voz]")
        voz = "[voz]"
    trilha_cfg = audio_cfg.get("trilha") or {}
    if trilha:
        idx = entradas.count("-i")
        entradas += ["-stream_loop", "-1", "-i", Path(trilha)]
        vol_t = float(trilha_cfg.get("volume", 60)) / 100 * 0.5
        filtros.append(f"[{idx}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:{duracao:.3f},"
                       f"volume={vol_t:.3f},afade=t=out:st={max(0, duracao - 1.5):.3f}:d=1.5[musica]")
        if trilha_cfg.get("abaixar_na_fala", True):
            filtros.append(f"{voz}asplit=2[voz1][chave]")
            filtros.append("[musica][chave]sidechaincompress=threshold=0.03:ratio=8:attack=30:release=500[abaixada]")
            filtros.append("[voz1][abaixada]amix=inputs=2:duration=first:normalize=0[saida]")
        else:
            filtros.append(f"{voz}[musica]amix=inputs=2:duration=first:normalize=0[saida]")
        audio_final = "[saida]"
    else:
        audio_final = voz
    if audio_final == "[0:a]":
        mapa_audio = ["-map", "0:a"]
    else:
        mapa_audio = ["-map", audio_final]
    video = "[0:v]"
    if camada:
        idx = entradas.count("-i")
        entradas += ["-i", camada[0]]
        filtros.append(f"[{idx}:v]setpts=PTS-STARTPTS+{camada[1]:.3f}/TB[cam]")
        filtros.append(f"{video}[cam]overlay=0:0:eof_action=pass:format=auto[comcam]")
        video = "[comcam]"
    if arq_ass:
        filtros.append(f"{video}subtitles={arq_ass.name}:fontsdir=fontes[comleg]")
        video = "[comleg]"
    mapa_video = ["-map", "0:v"] if video == "[0:v]" else ["-map", video]
    cmd = ["ffmpeg", "-y", "-v", "error", *entradas]
    if filtros:
        cmd += ["-filter_complex", ";".join(filtros)]
    cmd += [*mapa_video, *mapa_audio, "-t", f"{duracao:.3f}",
            "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", Path(destino).resolve()]
    # o filtro de legendas acha o .ass e a pasta fontes/ pelo caminho relativo à pasta de trabalho
    fontes = Path("fontes").resolve()
    if fontes.exists() and not (pasta / "fontes").exists():
        (pasta / "fontes").symlink_to(fontes)
    r = subprocess.run([str(c) if not isinstance(c, Path) else str(c.resolve()) for c in cmd],
                       capture_output=True, text=True, cwd=pasta)
    if r.returncode != 0:
        raise RuntimeError(f"ffmpeg (montagem final) falhou:\n{r.stderr[-2500:]}")

    # capa
    capa_cfg = edicao_dados.get("capa") or {}
    if capa_enviada:
        base = capa_enviada
    else:
        base = pasta / "quadro.jpg"
        t = min(max(0.0, float(capa_cfg.get("tempo") or 0.5)), max(0.0, duracao - 0.1))
        rodar(["ffmpeg", "-y", "-v", "error", "-ss", f"{t:.3f}", "-i", emendado, "-frames:v", "1", base])
    gerar_capa(base, capa_cfg.get("texto"), largura, altura, capa_destino)
    return {"duracao": round(duracao, 2), "legendas": bool(palavras), "narracao": bool(arq_narr),
            "trilha": bool(trilha), "trechos": len(segs)}


def salvar_json(caminho, dados):
    Path(caminho).write_text(json.dumps(dados, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
