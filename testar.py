"""Testa as chaves de cada rede sem publicar nada: só leituras.

Mostra, para cada rede, se as chaves estão nos Secrets e se a rede aceita a conexão.
No TikTok, renova a chave e guarda a nova nos Secrets, como acontece antes de cada publicação.
"""

import os
import sys

import requests

from onefeed.redes import linkedin, meta, tiktok, youtube

API = meta.API


def testar_meta():
    linhas = []
    token = os.environ.get("META_TOKEN", "").strip()
    if not token:
        return [(False, "Facebook e Instagram: falta o META_TOKEN")]
    r = requests.get(f"{API}/me", params={"fields": "id,name", "access_token": token}, timeout=60)
    if not r.ok:
        return [(False, f"Meta: chave recusada ({meta.erro_meta(r)})")]
    linhas.append((True, f"Meta: chave aceita (conta {r.json().get('name')})"))
    r = requests.get(f"{API}/debug_token", params={"input_token": token, "access_token": token}, timeout=60)
    if r.ok:
        d = r.json().get("data", {})
        app = d.get("application")
        if app and app != "One Feed":
            linhas.append((False, f"Meta: ATENÇÃO, a chave é do app '{app}', não do One Feed"))
        elif app:
            linhas.append((True, "Meta: chave do app One Feed"))
        faltam = {"pages_manage_posts", "pages_read_engagement", "pages_show_list",
                  "instagram_basic", "instagram_content_publish"} - set(d.get("scopes", []))
        if faltam:
            linhas.append((False, f"Meta: faltam permissões: {', '.join(sorted(faltam))}"))
    if meta.configurado("facebook"):
        pagina = os.environ["FB_PAGE_ID"].strip()
        r = requests.get(f"{API}/{pagina}", timeout=60,
                         params={"fields": "name", "access_token": meta.token_da_pagina()})
        if r.ok:
            linhas.append((True, f"Facebook: Página '{r.json().get('name')}' acessível"))
        else:
            linhas.append((False, f"Facebook: Página não acessível ({meta.erro_meta(r)})"))
    else:
        linhas.append((False, "Facebook: falta o FB_PAGE_ID"))
    if meta.configurado("instagram"):
        ig = os.environ["IG_USER_ID"].strip()
        r = requests.get(f"{API}/{ig}", params={"fields": "username", "access_token": token}, timeout=60)
        if r.ok:
            linhas.append((True, f"Instagram: @{r.json().get('username')} acessível"))
            r = requests.get(f"{API}/{ig}/content_publishing_limit", timeout=60,
                             params={"fields": "quota_usage,config", "access_token": token})
            if r.ok and r.json().get("data"):
                d = r.json()["data"][0]
                total = (d.get("config") or {}).get("quota_total", "?")
                linhas.append((True, f"Instagram: {d.get('quota_usage', 0)} de {total} publicações usadas nas últimas 24 h"))
        else:
            linhas.append((False, f"Instagram: conta não acessível ({meta.erro_meta(r)})"))
    else:
        linhas.append((False, "Instagram: falta o IG_USER_ID"))
    return linhas


def testar_youtube():
    if not youtube.configurado():
        return [(None, "YouTube: ainda sem chaves")]
    try:
        youtube._access_token()
        return [(True, "YouTube: chave aceita")]
    except RuntimeError as e:
        return [(False, str(e))]


def testar_tiktok():
    if not tiktok.configurado():
        return [(None, "TikTok: ainda sem chaves")]
    # Renova a chave e guarda a nova com o SECRETS_TOKEN (é o mesmo caminho de cada publicação).
    try:
        acesso = tiktok._access_token()
    except RuntimeError as e:
        return [(False, str(e))]
    linhas = [(True, "TikTok: chave renovada e guardada nos Secrets (SECRETS_TOKEN funcionando)")]
    r = requests.post(f"{tiktok.API}/post/publish/creator_info/query/", timeout=60,
                      headers={"Authorization": f"Bearer {acesso}", "Content-Type": "application/json; charset=UTF-8"})
    dados = (r.json() if r.content else {}).get("data") or {}
    if r.ok and dados.get("creator_username"):
        opcoes = ", ".join(dados.get("privacy_level_options") or []) or "nenhuma"
        linhas.append((True, f"TikTok: @{dados['creator_username']} acessível (privacidade permitida: {opcoes})"))
    else:
        linhas.append((None, f"TikTok: publicação direta ainda não liberada; os vídeos vão como rascunho (HTTP {r.status_code})"))
    return linhas


def testar_linkedin():
    if not linkedin.configurado():
        return [(None, "LinkedIn: ainda sem chave")]
    r = requests.get("https://api.linkedin.com/v2/userinfo", timeout=60,
                     headers={"Authorization": f"Bearer {os.environ['LINKEDIN_TOKEN'].strip()}"})
    if r.ok:
        return [(True, f"LinkedIn: chave aceita ({r.json().get('name')})")]
    return [(False, f"LinkedIn: chave recusada (HTTP {r.status_code})")]


def main():
    falhas = 0
    saida = ["## Teste das conexões (nada foi publicado)", ""]
    for teste in (testar_meta, testar_youtube, testar_tiktok, testar_linkedin):
        try:
            linhas = teste()
        except requests.RequestException as e:
            linhas = [(False, f"{teste.__name__}: sem resposta ({e})")]
        for ok, linha in linhas:
            falhas += ok is False
            saida.append(f"- {({True: '✅', False: '❌', None: '⏳'})[ok]} {linha}")
    texto = "\n".join(saida)
    print(texto)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write(texto + "\n")
    return 1 if falhas else 0


if __name__ == "__main__":
    sys.exit(main())
