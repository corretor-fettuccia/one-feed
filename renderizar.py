"""Monta o vídeo de um projeto feito no editor e agenda as publicações.

Uso: python renderizar.py <projeto>
1. Lê projetos/<projeto>/edicao.json (e a transcrição; se faltar e precisar, transcreve agora).
2. Junta os clipes enviados (pasta envios/), baixa a música e monta o vídeo e a capa.
3. Manda o vídeo e a capa para Releases > videos.
4. Cria ou atualiza projetos/<projeto>/projeto.json com uma publicação por rede ligada.
   Publicações que já saíram ficam como estão.
"""

import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import requests

from onefeed import envios, projetos, render
import transcrever

VIDEOS = "videos"
LICENCAS = {"cc0": "CC0", "by": "CC BY", "by-sa": "CC BY-SA", "pdm": "domínio público"}


def gh(*args):
    r = subprocess.run(["gh", *args], capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"gh {' '.join(args[:3])}: {r.stderr.strip()[:300]}")
    return r.stdout


def ler(caminho, padrao=None):
    try:
        return json.loads(Path(caminho).read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return padrao


def precisa_transcricao(edicao):
    if (edicao.get("legendas") or {}).get("ativa"):
        return True
    return any(c.get("remover_silencios") for c in edicao.get("clipes", []))


def credito_da_musica(trilha):
    """Linha de crédito exigida pelas licenças CC BY (vai no fim da legenda do post)."""
    if not trilha or trilha.get("fonte") != "openverse":
        return ""
    lic = (trilha.get("licenca") or "").lower()
    if lic in ("cc0", "pdm"):
        return ""
    nome = LICENCAS.get(lic, f"CC {lic.upper()}")
    versao = f" {trilha['licenca_versao']}" if trilha.get("licenca_versao") else ""
    autor = f" — {trilha['autor']}" if trilha.get("autor") else ""
    return f"🎵 {trilha.get('titulo') or 'Música'}{autor} ({nome}{versao})"


def baixar_trilha(projeto, trilha, pasta):
    if not trilha:
        return None
    if trilha.get("fonte") == "openverse" and trilha.get("url"):
        destino = Path(pasta) / "trilha.mp3"
        with requests.get(trilha["url"], stream=True, timeout=120,
                          headers={"User-Agent": "OneFeed/1.0"}) as r:
            if not r.ok:
                raise RuntimeError(f"não consegui baixar a música '{trilha.get('titulo')}' (HTTP {r.status_code})")
            with open(destino, "wb") as f:
                shutil.copyfileobj(r.raw, f)
        return destino
    if trilha.get("fonte") == "envio" and trilha.get("arquivo"):
        return envios.juntar(f"musicas/{trilha['arquivo']}", Path(pasta) / trilha["arquivo"])
    return None


def montar_publicacoes(edicao, anteriores, referencia=None):
    """Publicações das redes ligadas. 'agora' vira a hora atual. As já publicadas são mantidas."""
    ref = referencia or projetos.agora()
    pub_cfg = edicao.get("publicacao") or {}
    feitas = {p["rede"]: p for p in anteriores or [] if p.get("status") == "publicado"}
    saida = []
    for rede in projetos.REDES:
        cfg = (pub_cfg.get("redes") or {}).get(rede) or {}
        if rede in feitas:
            saida.append(feitas[rede])
            continue
        if not cfg.get("ativa"):
            continue
        quando = projetos.ler_quando("agora" if cfg.get("agora") else cfg.get("quando", ""), ref)
        if not quando:
            raise ValueError(f"{projetos.NOMES[rede]}: falta a data e a hora")
        pub = {"rede": rede, "quando": quando, "status": "agendado"}
        if (cfg.get("legenda") or "").strip():
            pub["legenda"] = cfg["legenda"].strip()
        saida.append(pub)
    if not saida:
        raise ValueError("ligue pelo menos uma rede na tela Publicar")
    return saida


def resumo(texto):
    print(texto)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write(texto + "\n")


def main(args):
    if not args:
        print("uso: python renderizar.py <projeto> [--sem-enviar]")
        return 2
    projeto = args[0]
    sem_enviar = "--sem-enviar" in args
    pasta = projetos.PASTA / projeto
    edicao = ler(pasta / "edicao.json")
    if not edicao:
        print(f"::error::projetos/{projeto}/edicao.json não existe")
        return 1
    try:
        publicacoes = montar_publicacoes(edicao, (ler(pasta / "projeto.json", {}) or {}).get("publicacoes"))
    except ValueError as e:
        print(f"::error::{e}")
        return 1

    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        arquivos = transcrever.juntar_clipes(projeto, edicao, tmp)
        for c in edicao.get("sobrepostos") or []:   # vídeos e fotos por cima
            if c["arquivo"] not in arquivos:
                arquivos[c["arquivo"]] = envios.do_projeto(projeto, c["arquivo"], tmp / c["arquivo"])
        transcricao = ler(pasta / "transcricao.json", {})
        trilha_cfg = (edicao.get("audio") or {}).get("trilha")
        trilha = baixar_trilha(projeto, trilha_cfg, tmp)
        capa_cfg = edicao.get("capa") or {}
        capa_enviada = None
        if capa_cfg.get("arquivo"):
            capa_enviada = envios.do_projeto(projeto, capa_cfg["arquivo"], tmp / f"capa-enviada-{capa_cfg['arquivo']}")
        narr_cfg = (edicao.get("audio") or {}).get("narracao") or {}
        gravada = None
        if narr_cfg.get("ativa") and narr_cfg.get("fonte") == "gravacao" and narr_cfg.get("arquivo"):
            gravada = envios.do_projeto(projeto, narr_cfg["arquivo"], tmp / narr_cfg["arquivo"])
        if precisa_transcricao(edicao):
            extras = transcrever.juntar_extras(projeto, edicao, tmp, trilha_baixada=trilha, narracao_baixada=gravada)
            atual = transcrever.transcrever_clipes(edicao, arquivos, transcricao, extras=extras)
            if atual.get("clipes") != transcricao.get("clipes"):
                transcricao = atual
                (pasta / "transcricao.json").write_text(json.dumps(transcricao, ensure_ascii=False, indent=1) + "\n",
                                                       encoding="utf-8")
        adesivos = {}
        for a in edicao.get("adesivos") or []:
            if a.get("arquivo") and a["arquivo"] not in adesivos:
                adesivos[a["arquivo"]] = envios.do_projeto(projeto, a["arquivo"], tmp / f"adesivo-{a['arquivo']}")
        fundos = {}
        for c in edicao.get("clipes") or []:
            arq = (c.get("fundo") or {}).get("arquivo")
            if arq and arq not in fundos:
                if arq in arquivos:          # uma foto da própria linha do tempo
                    fundos[arq] = arquivos[arq]
                else:
                    fundos[arq] = envios.do_projeto(projeto, arq, tmp / f"fundo-{arq}")
        video, capa = tmp / f"{projeto}.mp4", tmp / f"{projeto}-capa.jpg"
        info = render.renderizar(edicao, transcricao, arquivos, trilha, tmp / "trabalho", video, capa, capa_enviada,
                                 narracao_gravada=gravada, adesivos=adesivos, fundos=fundos)
        if sem_enviar:
            Path("saida").mkdir(exist_ok=True)
            shutil.copy(video, "saida")
            shutil.copy(capa, "saida")
        else:
            gh("release", "upload", VIDEOS, str(video), str(capa), "--clobber")

    pub_cfg = edicao.get("publicacao") or {}
    legenda = (pub_cfg.get("legenda") or "").strip()
    credito = credito_da_musica(trilha_cfg)
    if credito and credito not in legenda:
        legenda = f"{legenda}\n\n{credito}".strip()
    dados = {"titulo": (pub_cfg.get("titulo") or edicao.get("titulo") or projeto).strip(),
             "legenda": legenda, "video": f"{projeto}.mp4", "capa": f"{projeto}-capa.jpg",
             "criado_em": projetos.agora().strftime(projetos.FORMATO), "editor": True,
             "formato": edicao.get("formato") or "9:16",
             "publicacoes": publicacoes}
    projetos.salvar(pasta, dados)

    edicao["estado"] = "agendado"
    edicao["renderizado_em"] = projetos.agora().strftime(projetos.FORMATO)
    edicao["duracao_final"] = info["duracao"]
    render.salvar_json(pasta / "edicao.json", edicao)

    linhas = [f"## Vídeo pronto: {dados['titulo']}", "",
              f"Duração: {info['duracao']} s · legendas: {'sim' if info['legendas'] else 'não'} · "
              f"narração: {'sim' if info['narracao'] else 'não'} · trilha: {'sim' if info['trilha'] else 'não'}",
              "", "| Rede | Quando (Brasília) | Situação |", "|---|---|---|"]
    linhas += [f"| {projetos.NOMES[p['rede']]} | {p['quando']} | {p['status']} |" for p in publicacoes]
    resumo("\n".join(linhas))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
