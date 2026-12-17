#!/usr/bin/env bash
# Monta a pasta site/ publicada no GitHub Pages: página inicial, editor, conexão, termos e privacidade.
# Os workflows que publicam o site usam este mesmo script, para nenhum deles apagar o editor.
set -euo pipefail
mkdir -p site/conectar site/termos site/privacidade site/editor
cp pagina/index.html site/index.html
cp pagina/conectar.html site/conectar/index.html
cp pagina/termos.html site/termos/index.html
cp pagina/privacidade.html site/privacidade/index.html
cp -r pagina/editor/. site/editor/
# Configuração do editor gerada na publicação (não fica no repositório).
# GIPHY_KEY: chave de busca do GIPHY (feita para uso no navegador; o GIPHY limita o uso por chave).
python3 - <<'PY' > site/editor/config.js
import json, os
print("window.ONEFEED_CONFIG = " + json.dumps({"giphy": os.environ.get("GIPHY_KEY", "")}) + ";")
PY
# Cada publicação muda o endereço dos arquivos do editor (?v=<commit>), para o navegador
# nunca ficar com uma versão antiga guardada.
versao="$(git rev-parse --short HEAD 2>/dev/null || date +%s)"
sed -i -E "s#(src|href)=\"(config\.js|edicao\.js|github\.js|app\.js|estilo\.css)\"#\1=\"\2?v=${versao}\"#g" site/editor/index.html
