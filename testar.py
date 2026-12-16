"""Testa as chaves de cada rede sem publicar nada: só leituras.

Mostra, para cada rede, se as chaves estão nos Secrets e se a rede aceita a conexão.
O TikTok não é testado de verdade porque cada teste trocaria a chave dele; só confere se ela existe.
"""

import os
import sys

import requests

from onefeed.redes import linkedin, meta, tiktok, youtube

API = meta.API


def testar_meta():
    linhas, ok = [], True
    token = os.environ.get("META_TOKEN", "").strip()
    if not token:
        return False, ["Facebook e Instagram: falta o META_TOKEN"]
    r = requests.get(f"{API}/me", params={"fields": "id,name", "access_token": token}, timeout=60)
    if not r.ok:
        return False, [f"Meta: chave recusada ({meta.erro_meta(r)})"]
    linhas.append(f"Meta: chave aceita (conta {r.json().get('name')})")
    r = requests.get(f"{API}/debug_token", params={"input_token": token, "access_token": token}, timeout=60)
    if r.ok:
        d = r.json().get("data", {})
        app = d.get("application")
        if app and app != "One Feed":
            ok = False
            linhas.append(f"Meta: ATENÇÃO, a chave é do app '{app}', não do One Feed")
        elif app:
            linhas.append("Meta: chave do app One Feed")
        faltam = {"pages_manage_posts", "pages_read_engagement", "pages_show_list",
                  "instagram_basic", "instagram_content_publish"} - set(d.get("scopes", []))
        if faltam:
            ok = False
            linhas.append(f"Meta: faltam permissões: {', '.join(sorted(faltam))}")
    if meta.configurado("facebook"):
        pagina = os.environ["FB_PAGE_ID"].strip()
        r = requests.get(f"{API}/{pagina}", timeout=60,
                         params={"fields": "name", "access_token": meta.token_da_pagina()})
        if r.ok:
            linhas.append(f"Facebook: Página '{r.json().get('name')}' acessível")
        else:
            ok = False
            linhas.append(f"Facebook: Página não acessível ({meta.erro_meta(r)})")
    else:
        ok = False
        linhas.append("Facebook: falta o FB_PAGE_ID")
    if meta.configurado("instagram"):
        ig = os.environ["IG_USER_ID"].strip()
        r = requests.get(f"{API}/{ig}", params={"fields": "username", "access_token": token}, timeout=60)
        if r.ok:
            linhas.append(f"Instagram: @{r.json().get('username')} acessível")
            r = requests.get(f"{API}/{ig}/content_publishing_limit", timeout=60,
                             params={"fields": "quota_usage,config", "access_token": token})
            if r.ok and r.json().get("data"):
                d = r.json()["data"][0]
                total = (d.get("config") or {}).get("quota_total", "?")
                linhas.append(f"Instagram: {d.get('quota_usage', 0)} de {total} publicações usadas nas últimas 24 h")
        else:
            ok = False
            linhas.append(f"Instagram: conta não acessível ({meta.erro_meta(r)})")
    else:
        ok = False
        linhas.append("Instagram: falta o IG_USER_ID")
    return ok, linhas


def testar_youtube():
    if not youtube.configurado():
        return None, ["YouTube: ainda sem chaves"]
    try:
        youtube._access_token()
        return True, ["YouTube: chave aceita"]
    except RuntimeError as e:
        return False, [str(e)]


def testar_tiktok():
    if not tiktok.configurado():
        return None, ["TikTok: ainda sem chaves"]
    return True, ["TikTok: chaves presentes (não testadas, para não trocar a chave)"]


def testar_linkedin():
    if not linkedin.configurado():
        return None, ["LinkedIn: ainda sem chave"]
    r = requests.get("https://api.linkedin.com/v2/userinfo", timeout=60,
                     headers={"Authorization": f"Bearer {os.environ['LINKEDIN_TOKEN'].strip()}"})
    if r.ok:
        return True, [f"LinkedIn: chave aceita ({r.json().get('name')})"]
    return False, [f"LinkedIn: chave recusada (HTTP {r.status_code})"]


def main():
    falhas = 0
    saida = ["## Teste das conexões (nada foi publicado)", ""]
    for teste in (testar_meta, testar_youtube, testar_tiktok, testar_linkedin):
        try:
            ok, linhas = teste()
        except requests.RequestException as e:
            ok, linhas = False, [f"{teste.__name__}: sem resposta ({e})"]
        marca = {True: "✅", False: "❌", None: "⏳"}[ok]
        falhas += ok is False
        saida += [f"- {marca} {linha}" for linha in linhas]
    texto = "\n".join(saida)
    print(texto)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write(texto + "\n")
    return 1 if falhas else 0


if __name__ == "__main__":
    sys.exit(main())
