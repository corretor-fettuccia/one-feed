"""Facebook (vídeo na Página) e Instagram (Reels) pela API da Meta.

A Meta baixa o vídeo de um link público: o workflow coloca o arquivo no GitHub Pages.
Secrets: META_TOKEN, FB_PAGE_ID e IG_USER_ID (os mesmos do imoplace-videos).
Base: publicar.py do imoplace-videos.
"""

import os
import time

import requests

API = "https://graph.facebook.com/v21.0"
API_VIDEO = "https://graph-video.facebook.com/v21.0"


def _token():
    return os.environ.get("META_TOKEN", "").strip()


def configurado(rede):
    chave = "FB_PAGE_ID" if rede == "facebook" else "IG_USER_ID"
    return bool(_token() and os.environ.get(chave, "").strip())


def erro_meta(r):
    try:
        e = r.json().get("error", {})
        return f"{e.get('message')} (código {e.get('code')})"
    except ValueError:
        return r.text[:300]


def esperar_link(url, minutos=6):
    """O GitHub Pages leva um pouco para servir o arquivo novo."""
    fim = time.time() + minutos * 60
    while time.time() < fim:
        try:
            r = requests.head(url, timeout=20, allow_redirects=True)
            if r.status_code == 200:
                return True
        except requests.RequestException:
            pass
        time.sleep(15)
    return False


_token_pagina = None


def token_da_pagina():
    """Para postar na Página, a Meta exige o token DA PÁGINA: troca o META_TOKEN por ele."""
    global _token_pagina
    if _token_pagina:
        return _token_pagina
    page_id, token = os.environ["FB_PAGE_ID"].strip(), _token()
    try:
        r = requests.get(f"{API}/{page_id}", timeout=60, params={"fields": "access_token", "access_token": token})
        if r.ok and r.json().get("access_token"):
            _token_pagina = r.json()["access_token"]
            return _token_pagina
        print(f"  Facebook: não consegui o token da Página ({erro_meta(r)}); usando o META_TOKEN")
    except requests.RequestException as e:
        print(f"  Facebook: não consegui buscar o token da Página ({e}); usando o META_TOKEN")
    return token


def publicar_facebook(video_url, legenda, titulo=""):
    page_id = os.environ["FB_PAGE_ID"].strip()
    dados = {"file_url": video_url, "description": legenda, "access_token": token_da_pagina()}
    if titulo:
        dados["title"] = titulo[:250]
    r = requests.post(f"{API_VIDEO}/{page_id}/videos", timeout=300, data=dados)
    if not r.ok:
        msg = f"Facebook: {erro_meta(r)}"
        if "permission" in msg.lower() or "(código 100)" in msg or "(código 200)" in msg:
            msg += (" Dica: no Meta Business Suite, atribua o usuário do token à Página com permissão de"
                    " Conteúdo e gere o token com pages_manage_posts, pages_read_engagement e publish_video.")
        raise RuntimeError(msg)
    return r.json().get("id")


def publicar_instagram(video_url, legenda, capa_url=""):
    ig_id, token = os.environ["IG_USER_ID"].strip(), _token()
    dados = {"media_type": "REELS", "video_url": video_url, "caption": legenda,
             "share_to_feed": "true", "access_token": token}
    if capa_url:
        dados["cover_url"] = capa_url
    r = requests.post(f"{API}/{ig_id}/media", timeout=120, data=dados)
    if not r.ok:
        raise RuntimeError(f"Instagram (envio): {erro_meta(r)}")
    container = r.json()["id"]
    for _ in range(60):  # até 10 minutos processando
        s = requests.get(f"{API}/{container}", timeout=60,
                         params={"fields": "status_code,status", "access_token": token}).json()
        if s.get("status_code") == "FINISHED":
            break
        if s.get("status_code") in ("ERROR", "EXPIRED"):
            raise RuntimeError(f"Instagram (processamento): {s.get('status')}")
        time.sleep(10)
    else:
        raise RuntimeError("Instagram: o vídeo demorou demais para processar")
    r = requests.post(f"{API}/{ig_id}/media_publish", timeout=120,
                      data={"creation_id": container, "access_token": token})
    if not r.ok:
        raise RuntimeError(f"Instagram (publicação): {erro_meta(r)}")
    return r.json().get("id")
