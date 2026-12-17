"""Teste do recorte inteligente no GitHub: corta a pessoa de um quadro e mostra só números (nada é publicado).

Uso: python scripts/testar_recorte.py <video> """
import subprocess
import sys
import time

import cv2
import numpy as np

sys.path.insert(0, ".")
from onefeed import mascaras  # noqa: E402

video = sys.argv[1]
saida = subprocess.run(["ffmpeg", "-v", "error", "-ss", "1", "-i", video, "-frames:v", "1", "-vf", "scale=540:-2",
                        "-f", "image2pipe", "-vcodec", "png", "-"], capture_output=True, check=True).stdout
bgr = cv2.imdecode(np.frombuffer(saida, np.uint8), cv2.IMREAD_COLOR)
seg = mascaras.Segmentador()
t0 = time.time()
for _ in range(10):
    a = seg.alfa(np, cv2, bgr)
ms = (time.time() - t0) / 10 * 1000
h, w = a.shape
centro = float(a[int(h * 0.35):int(h * 0.65), int(w * 0.35):int(w * 0.65)].mean())
cantos = float(np.mean([a[:h // 10, :w // 10].mean(), a[:h // 10, -w // 10:].mean()]))
pessoa = float((a > 0.5).mean())
print(f"::notice title=Recorte inteligente::centro={centro:.2f} cantos_de_cima={cantos:.2f} "
      f"pessoa={pessoa:.0%} tempo_por_quadro={ms:.0f}ms tamanho={w}x{h}")
res = seg.seg.segment(seg.mp.Image(image_format=seg.mp.ImageFormat.SRGB, data=np.ascontiguousarray(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))))
print(f"::notice title=Máscaras::quantidade={len(res.confidence_masks)}")
grade = cv2.resize(a, (12, 16), interpolation=cv2.INTER_AREA)
cor = cv2.resize(bgr, (12, 16), interpolation=cv2.INTER_AREA)
linhas = ["".join("#" if v > 0.66 else "+" if v > 0.33 else "." for v in l) for l in grade]
print("::notice title=Mapa (# = pessoa)::" + " | ".join(linhas))
brilho = ["".join(" .:-=+*%@"[min(8, int(v / 32))] for v in l) for l in cv2.cvtColor(cor, cv2.COLOR_BGR2GRAY)]
print("::notice title=Quadro em tons de cinza::" + " | ".join(brilho))
ok = centro > 0.5 and cantos < 0.5
print(f"::notice title=Resultado::{'OK: a pessoa fica e o fundo sai' if ok else 'ESTRANHO: conferir o índice da máscara'}")
