"""Cria um projeto agendado a partir de um vídeo pronto (até o editor ficar pronto, a entrada é esta).

O vídeo vem da página de downloads "Vídeos para agendar" (Releases > entrada) ou de um link direto.
Ele vai para a página de downloads "videos" com o nome do projeto, e o projeto.json é criado em projetos/.

Lê tudo de variáveis de ambiente (o formulário do workflow "Agendar vídeo"):
  VIDEO, TITULO, LEGENDA, CAPA e QUANDO_INSTAGRAM, QUANDO_FACEBOOK, QUANDO_YOUTUBE,
  QUANDO_TIKTOK, QUANDO_LINKEDIN (data e hora de Brasília, 'agora' ou vazio = não publica nessa rede).
"""

import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import requests

from onefeed import projetos

ENTRADA, VIDEOS = "entrada", "videos"


def gh(*args, **kw):
    r = subprocess.run(["gh", *args], capture_output=True, text=True, **kw)
    if r.returncode != 0:
        raise RuntimeError(f"gh {' '.join(args[:3])}: {r.stderr.strip()[:300]}")
    return r.stdout


def montar_publicacoes(ambiente, referencia=None):
    """Lê o horário de cada rede. Devolve a lista de publicações ou lança ValueError explicando o erro."""
    ref = referencia or projetos.agora()
    publicacoes = []
    for rede in projetos.REDES:
        bruto = ambiente.get(f"QUANDO_{rede.upper()}", "")
        try:
            quando = projetos.ler_quando(bruto, ref)
        except ValueError as e:
            raise ValueError(f"{projetos.NOMES[rede]}: {e}") from None
        if quando:
            if projetos.momento(quando) < ref.replace(second=0, microsecond=0):
                print(f"::warning::{projetos.NOMES[rede]}: {quando} já passou; vai sair na próxima rodada")
            publicacoes.append({"rede": rede, "quando": quando, "status": "agendado"})
    if not publicacoes:
        raise ValueError("preencha o horário de pelo menos uma rede (ou escreva 'agora')")
    return publicacoes


def nome_do_projeto(titulo, publicacoes):
    primeira = min(p["quando"] for p in publicacoes)[:10]
    base = f"{primeira}-{projetos.slug(titulo)}"
    nome, n = base, 2
    while (projetos.PASTA / nome).exists():
        nome, n = f"{base}-{n}", n + 1
    return nome


def obter(origem, pasta_tmp):
    """Baixa o arquivo: de um link https ou da página de downloads 'entrada'. Devolve o caminho."""
    origem = origem.strip()
    if origem.lower().startswith(("http://", "https://")):
        destino = pasta_tmp / (Path(origem.split("?")[0]).name or "arquivo")
        with requests.get(origem, stream=True, timeout=120) as r:
            if not r.ok:
                raise RuntimeError(f"não consegui baixar {origem} (HTTP {r.status_code})")
            with open(destino, "wb") as f:
                shutil.copyfileobj(r.raw, f)
        return destino
    gh("release", "download", ENTRADA, "--pattern", origem, "--dir", str(pasta_tmp), "--clobber")
    destino = pasta_tmp / origem
    if not destino.exists():
        raise RuntimeError(f"'{origem}' não está em Releases > Vídeos para agendar")
    return destino


def legenda_do_txt(video_origem, pasta_tmp):
    """Se houver um .txt com o mesmo nome do vídeo em 'entrada', ele vira a legenda (aceita várias linhas)."""
    if video_origem.lower().startswith(("http://", "https://")):
        return "", None
    txt = Path(video_origem).with_suffix(".txt").name
    try:
        caminho = obter(txt, pasta_tmp)
    except RuntimeError:
        return "", None
    return caminho.read_text(encoding="utf-8").strip(), txt


def main(ambiente=os.environ):
    video_origem = ambiente.get("VIDEO", "").strip()
    titulo = ambiente.get("TITULO", "").strip()
    if not video_origem:
        print("::error::Informe o vídeo: o nome do arquivo em Releases > Vídeos para agendar, ou um link.")
        return 1
    try:
        publicacoes = montar_publicacoes(ambiente)
    except ValueError as e:
        print(f"::error::{e}")
        return 1
    titulo = titulo or Path(video_origem.split("?")[0]).stem.replace("-", " ").replace("_", " ")
    nome = nome_do_projeto(titulo, publicacoes)

    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        legenda = ambiente.get("LEGENDA", "").strip().replace(" // ", "\n")
        txt_usado = None
        if not legenda:
            legenda, txt_usado = legenda_do_txt(video_origem, tmp)
        arq_video = obter(video_origem, tmp)
        final_video = tmp / f"{nome}.mp4"
        arq_video.rename(final_video)
        enviar = [str(final_video)]
        capa_nome = ""
        if ambiente.get("CAPA", "").strip():
            arq_capa = obter(ambiente["CAPA"], tmp)
            capa_nome = f"{nome}-capa{arq_capa.suffix.lower() or '.jpg'}"
            arq_capa.rename(tmp / capa_nome)
            enviar.append(str(tmp / capa_nome))
        gh("release", "upload", VIDEOS, *enviar, "--clobber")

    dados = {"titulo": titulo, "legenda": legenda, "video": f"{nome}.mp4", "capa": capa_nome,
             "criado_em": projetos.agora().strftime(projetos.FORMATO), "publicacoes": publicacoes}
    pasta = projetos.PASTA / nome
    pasta.mkdir(parents=True)
    projetos.salvar(pasta, dados)

    # O arquivo já está guardado em "videos": tira da entrada para ela não acumular.
    if not video_origem.lower().startswith(("http://", "https://")):
        for arq in filter(None, (video_origem, txt_usado, ambiente.get("CAPA", "").strip())):
            if not arq.lower().startswith(("http://", "https://")):
                try:
                    gh("release", "delete-asset", ENTRADA, arq, "--yes")
                except RuntimeError as e:
                    print(f"::warning::não consegui tirar {arq} da entrada: {e}")

    resumo = [f"## Agendado: {titulo}", "", "| Rede | Quando (Brasília) |", "|---|---|"]
    resumo += [f"| {projetos.NOMES[p['rede']]} | {p['quando']} |" for p in publicacoes]
    print("\n".join(resumo))
    if ambiente.get("GITHUB_STEP_SUMMARY"):
        with open(ambiente["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write("\n".join(resumo) + f"\n\nProjeto: `projetos/{nome}/projeto.json`\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
