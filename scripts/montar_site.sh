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
