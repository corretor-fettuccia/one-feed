#!/usr/bin/env bash
# Fontes das legendas e da capa (as mesmas que o editor usa na prévia). Licença: SIL Open Font License.
set -euo pipefail
mkdir -p fontes ~/.fonts
base="https://github.com/google/fonts/raw/main/ofl"
for f in poppins/Poppins-ExtraBold.ttf poppins/Poppins-SemiBold.ttf anton/Anton-Regular.ttf; do
  curl -fsSL --retry 3 -o "fontes/$(basename "$f")" "$base/$f"
done
cp fontes/*.ttf ~/.fonts/
fc-cache -f >/dev/null
