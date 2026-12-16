"""Publica as publicações do plano.json (montado pelo agenda.py), cada uma na sua rede.

O resultado fica anotado no projeto.json de cada vídeo: status, id do post, data ou o erro.
Uma publicação com erro é tentada de novo na rodada seguinte, até o limite de tentativas.

  python publicar.py --pasta baixados --base-url https://usuario.github.io/one-feed/v
"""

import argparse
import json
import sys
import subprocess
from pathlib import Path

from onefeed import projetos
from onefeed.redes import linkedin, meta, tiktok, youtube

RAIZ = Path(__file__).resolve().parent
CHAVES = {
    "facebook": (lambda: meta.configurado("facebook"), "META_TOKEN e FB_PAGE_ID"),
    "instagram": (lambda: meta.configurado("instagram"), "META_TOKEN e IG_USER_ID"),
    "youtube": (youtube.configurado, "YT_CLIENT_ID, YT_CLIENT_SECRET e YT_REFRESH_TOKEN"),
    "tiktok": (tiktok.configurado, "TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET e TIKTOK_REFRESH_TOKEN"),
    "linkedin": (linkedin.configurado, "LINKEDIN_TOKEN"),
}


def max_tentativas():
    try:
        return int(json.loads((RAIZ / "config.json").read_text(encoding="utf-8")).get("tentativas", 3))
    except (FileNotFoundError, json.JSONDecodeError, ValueError):
        return 3


def horizontal(projeto, video):
    """O vídeo é deitado (16:9)? Vem do formato escolhido no editor; sem ele, mede o arquivo."""
    formato = projeto.get("formato")
    if formato:
        return formato == "16:9"
    try:
        r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                            "stream=width,height:stream_side_data=rotation", "-of", "json", str(video)],
                           capture_output=True, text=True, timeout=60)
        s = json.loads(r.stdout)["streams"][0]
        w, h = int(s["width"]), int(s["height"])
        girado = any(abs(int(d.get("rotation", 0))) in (90, 270) for d in s.get("side_data_list", []))
        if girado:
            w, h = h, w
        return w > h * 1.05
    except Exception:  # sem ffprobe ou arquivo estranho: trata como vertical (Short)
        return False


def enviar(rede, projeto, pub, video, capa, base_url):
    """Publica uma publicação e devolve o id do post. Lança RuntimeError com a explicação se falhar."""
    ok, falta = CHAVES[rede]
    if not ok():
        raise RuntimeError(f"faltam {falta} nos Secrets do repositório")
    if not video.exists():
        raise RuntimeError(f"o vídeo {video.name} não foi encontrado na página de downloads (Releases > videos)")
    texto, nome = projetos.legenda(projeto, pub), projetos.titulo(projeto, pub)
    if rede in projetos.PRECISA_LINK:
        if not base_url:
            raise RuntimeError("falta o link público do vídeo (GitHub Pages)")
        url = f"{base_url.rstrip('/')}/{video.name}"
        if not meta.esperar_link(url):
            raise RuntimeError(f"o link público não respondeu: {url}")
        if rede == "facebook":
            return meta.publicar_facebook(url, texto, nome)
        capa_url = f"{base_url.rstrip('/')}/{capa.name}" if capa and capa.exists() else ""
        return meta.publicar_instagram(url, texto, capa_url)
    if rede == "youtube":
        return youtube.publicar(video, texto, nome, capa if capa and capa.exists() else None,
                                shorts=not horizontal(projeto, video))
    if rede == "tiktok":
        return tiktok.publicar(video, texto)
    if rede == "linkedin":
        return linkedin.publicar(video, texto)
    raise RuntimeError(f"rede desconhecida: {rede}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--plano", default=str(RAIZ / "plano.json"))
    ap.add_argument("--pasta", default=str(RAIZ / "baixados"))
    ap.add_argument("--base-url", default="")
    args = ap.parse_args()

    try:
        plano = json.loads(Path(args.plano).read_text(encoding="utf-8"))
    except FileNotFoundError:
        plano = []
    if not plano:
        print("Nada para publicar.")
        return 0

    limite = max_tentativas()
    pasta_arquivos = Path(args.pasta)
    falhas = 0
    for item in plano:
        pasta = projetos.PASTA / item["projeto"]
        dados = json.loads((pasta / "projeto.json").read_text(encoding="utf-8"))
        pub = dados["publicacoes"][item["indice"]]
        rede = pub.get("rede", "")
        nome_rede = projetos.NOMES.get(rede, rede)
        video = pasta_arquivos / (dados.get("video") or "")
        capa = pasta_arquivos / dados["capa"] if dados.get("capa") else None
        print(f"{pasta.name} → {nome_rede}")
        try:
            id_post = enviar(rede, dados, pub, video, capa, args.base_url)
            pub.update(status="publicado", id=id_post, publicado_em=projetos.agora().strftime(projetos.FORMATO))
            pub.pop("erro", None)
            print(f"  {nome_rede}: publicado ({id_post})")
        except Exception as e:  # uma rede com problema não impede as outras
            falhas += 1
            pub["tentativas"] = int(pub.get("tentativas", 0)) + 1
            pub["erro"] = str(e)[:500]
            pub["status"] = "falhou" if pub["tentativas"] >= limite else "erro"
            volta = "desisti depois de várias tentativas" if pub["status"] == "falhou" else "tento de novo na próxima rodada"
            print(f"::error::{pasta.name} → {nome_rede}: {e} ({volta})")
        # Grava a cada publicação: se a execução cair no meio, o que já saiu não sai de novo.
        projetos.salvar(pasta, dados)
    return 1 if falhas else 0


if __name__ == "__main__":
    sys.exit(main())
