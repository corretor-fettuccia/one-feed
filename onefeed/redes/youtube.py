"""YouTube (Shorts) pela YouTube Data API v3.

Secrets: YT_CLIENT_ID, YT_CLIENT_SECRET e YT_REFRESH_TOKEN, de um projeto do Google Cloud exclusivo do One Feed.
Enquanto o projeto do Google Cloud não passar pela auditoria da API do YouTube, o vídeo fica Privado.
"""

import os
import re

import requests

TOKEN_URL = "https://oauth2.googleapis.com/token"
UPLOAD_URL = "https://www.googleapis.com/upload/youtube/v3/videos"
CAPA_URL = "https://www.googleapis.com/upload/youtube/v3/thumbnails/set"


def credenciais():
    return tuple(os.environ.get(n, "").strip() for n in ("YT_CLIENT_ID", "YT_CLIENT_SECRET", "YT_REFRESH_TOKEN"))


def configurado():
    return all(credenciais())


def _access_token():
    cid, segredo, refresh = credenciais()
    r = requests.post(TOKEN_URL, timeout=60, data={
        "client_id": cid, "client_secret": segredo, "refresh_token": refresh, "grant_type": "refresh_token"})
    dados = r.json() if r.content else {}
    if not r.ok or "access_token" not in dados:
        dica = ""
        if dados.get("error") == "invalid_grant":
            dica = (" A autorização venceu ou foi revogada: gere um novo YT_REFRESH_TOKEN na página de conexão"
                    " (e deixe a tela de consentimento do Google em produção, senão vence em 7 dias).")
        raise RuntimeError(f"YouTube (login): {dados.get('error_description') or dados.get('error') or r.status_code}.{dica}")
    return dados["access_token"]


def _limpar(texto):
    return re.sub(r"[<>]", "", texto or "").strip()


def _erro(r):
    try:
        e = r.json().get("error", {})
        return f"{e.get('message')} (código {e.get('code')})"
    except ValueError:
        return r.text[:300]


def montar_titulo(titulo, legenda, nome_arquivo, shorts=True):
    """Título do vídeo (até 100 letras). #Shorts só entra em vídeo vertical ou quadrado:
    vídeo horizontal (16:9) vira vídeo normal no YouTube."""
    base = _limpar(titulo) or _limpar((legenda or "").splitlines()[0] if legenda else "") or nome_arquivo
    if not shorts or "#shorts" in base.lower():
        return base[:100]
    sufixo = " #Shorts"
    return base[:100 - len(sufixo)].rstrip() + sufixo


def publicar(caminho_video, legenda, titulo="", capa=None, shorts=True):
    descricao = _limpar(legenda)[:4900]
    tags = [t.lstrip("#") for t in re.findall(r"#\w+", legenda or "")][:15]
    token = _access_token()
    tamanho = caminho_video.stat().st_size
    r = requests.post(UPLOAD_URL, timeout=60,
                      params={"uploadType": "resumable", "part": "snippet,status"},
                      headers={"Authorization": f"Bearer {token}", "X-Upload-Content-Type": "video/mp4",
                               "X-Upload-Content-Length": str(tamanho)},
                      json={"snippet": {"title": montar_titulo(titulo, legenda, caminho_video.stem, shorts),
                                        "description": descricao, "tags": tags, "categoryId": "22",
                                        "defaultLanguage": "pt-BR"},
                            "status": {"privacyStatus": "public", "selfDeclaredMadeForKids": False}})
    if not r.ok or "Location" not in r.headers:
        raise RuntimeError(f"YouTube (início do envio): {_erro(r)}")
    with open(caminho_video, "rb") as f:
        r = requests.put(r.headers["Location"], data=f, timeout=900,
                         headers={"Authorization": f"Bearer {token}", "Content-Type": "video/mp4",
                                  "Content-Length": str(tamanho)})
    if not r.ok:
        raise RuntimeError(f"YouTube (envio): {_erro(r)}")
    dados = r.json()
    status = (dados.get("status") or {}).get("privacyStatus")
    if status and status != "public":
        print(f"  YouTube: o vídeo ficou como '{status}' (projeto ainda sem auditoria da API do YouTube)")
    if capa and dados.get("id"):
        _enviar_capa(token, dados["id"], capa)
    return dados.get("id")


def _enviar_capa(token, video_id, capa):
    """Capa personalizada: só funciona em canal verificado; se falhar, o vídeo continua publicado."""
    tipo = "image/png" if capa.suffix.lower() == ".png" else "image/jpeg"
    try:
        r = requests.post(CAPA_URL, params={"videoId": video_id}, data=capa.read_bytes(), timeout=120,
                          headers={"Authorization": f"Bearer {token}", "Content-Type": tipo})
        if not r.ok:
            print(f"  YouTube: capa não aplicada ({_erro(r)}); o canal precisa estar verificado")
    except requests.RequestException as e:
        print(f"  YouTube: capa não aplicada ({e})")
