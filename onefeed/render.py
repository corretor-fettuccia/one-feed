"""Monta o vídeo final com o FFmpeg, a partir da edição salva pelo editor.

Etapas: cada pedaço da linha do tempo vira um trecho no tamanho final (com corte, velocidade
e máscara) -> os trechos são emendados -> entram a narração, a trilha (que abaixa quando
alguém fala) e as legendas -> a capa é gerada.
"""

import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from . import edicao as ed
from . import legendas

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
               narracao_gravada=None):
    """arquivos: {nome do arquivo do clipe: caminho local}. trilha: caminho da música ou None.
    Devolve um resumo (duração, se teve legenda, etc.)."""
    pasta = Path(pasta)
    pasta.mkdir(parents=True, exist_ok=True)
    largura, altura = ed.tamanho(edicao_dados)
    audio_cfg = edicao_dados.get("audio") or {}
    segs = ed.segmentos(edicao_dados, transcricao)
    if not segs:
        raise ValueError("a linha do tempo está vazia: adicione pelo menos um clipe")

    trechos = [renderizar_trecho(seg, arquivos[seg["clipe"]["arquivo"]], pasta, n, largura, altura,
                                 audio_cfg.get("original", 100)) for n, seg in enumerate(segs)]
    lista = pasta / "trechos.txt"
    lista.write_text("".join(f"file '{t.name}'\n" for t in trechos))
    emendado = pasta / "emendado.mp4"
    rodar(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lista, "-c", "copy", emendado])
    duracao = segs[-1]["saida_fim"]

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
    if palavras or legendas.tem_textos(edicao_dados):
        arq_ass = pasta / "legendas.ass"
        arq_ass.write_text(legendas.gerar_ass(edicao_dados, palavras), encoding="utf-8")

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
    vf = ["-vf", f"subtitles={arq_ass.name}:fontsdir=fontes"] if arq_ass else []
    cmd = ["ffmpeg", "-y", "-v", "error", *entradas]
    if filtros:
        cmd += ["-filter_complex", ";".join(filtros)]
    cmd += ["-map", "0:v", *mapa_audio, *vf, "-t", f"{duracao:.3f}",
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
    return {"duracao": round(duracao, 2), "legendas": bool(arq_ass), "narracao": bool(arq_narr),
            "trilha": bool(trilha), "trechos": len(segs)}


def salvar_json(caminho, dados):
    Path(caminho).write_text(json.dumps(dados, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
