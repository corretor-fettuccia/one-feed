"""A prévia (pagina/editor/edicao.js) e a montagem (onefeed/mascaras.py) recortam do mesmo jeito."""

import json
import shutil
import subprocess
import unittest
from pathlib import Path

import numpy as np

from onefeed import mascaras as ms

JS = Path(__file__).resolve().parents[1] / "pagina" / "editor" / "edicao.js"
MASC = {"forma": "estrela", "x": 0.2, "y": 0.3, "w": 0.5, "h": 0.4,
        "chaves": [{"t": 0, "x": 0.4, "y": 0.45, "w": 0.1, "h": 0.1}, {"t": 1.5, "x": 0.05, "y": 0.2, "w": 0.9, "h": 0.6}]}
TEMPOS = [0, 0.3, 0.75, 1.2, 2]
CORES = [(0, 255, 0), (20, 200, 40), (120, 180, 100), (200, 30, 30), (90, 90, 90), (10, 60, 250), (255, 255, 255)]
RECORTES = [{"cor": "#00FF00"}, {"cor": "#00C040", "tolerancia": 0.25, "suavidade": 0.15, "derramamento": 1},
            {"cor": "#0047BB", "derramamento": 0.3}]


def py():
    alfas = []
    for rec in RECORTES:
        bgr = np.array([[[b, g, r] for r, g, b in CORES]], dtype=np.uint8)
        a, img = ms.alfa_verde(np, bgr, rec)
        alfas.append([[round(float(a[0, i]), 4)] + [round(float(img[0, i, k]), 2) for k in (2, 1, 0)] for i in range(len(CORES))])
    return {
        "caixa": [{k: round(v, 4) for k, v in ms.caixa_no_tempo(MASC, t).items()} for t in TEMPOS],
        "faixa": {k: round(v, 4) for k, v in ms.caixa_no_tempo({"forma": "faixa", "y": 0.2, "h": 0.3}, 0).items()},
        "estrela": [[round(x, 3), round(y, 3)] for x, y in ms.pontos_estrela(300, 200)],
        "coracao": [[round(x, 3), round(y, 3)] for x, y in ms.pontos_coracao(300, 200)],
        "losango": [[round(x, 3), round(y, 3)] for x, y in ms.pontos_losango(300, 200)],
        "verde": alfas,
    }


JS_CODIGO = """
const E = require(%s);
const MASC = %s, TEMPOS = %s, CORES = %s, RECORTES = %s;
const r4 = (v) => Math.round(v * 1e4) / 1e4, r3 = (v) => Math.round(v * 1e3) / 1e3, r2 = (v) => Math.round(v * 100) / 100;
const obj = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, r4(v)]));
const pts = (l) => l.map(([x, y]) => [r3(x), r3(y)]);
console.log(JSON.stringify({
  caixa: TEMPOS.map((t) => obj(E.caixaNoTempo(MASC, t))),
  faixa: obj(E.caixaNoTempo({forma: "faixa", y: 0.2, h: 0.3}, 0)),
  estrela: pts(E.pontosEstrela(300, 200)), coracao: pts(E.pontosCoracao(300, 200)), losango: pts(E.pontosLosango(300, 200)),
  verde: RECORTES.map((rec) => { const f = E.chaveVerde(rec); return CORES.map(([r, g, b]) => { const [a, r2_, g2, b2] = f(r, g, b); return [r4(a), r2(r2_), r2(g2), r2(b2)]; }); }),
}));
"""


@unittest.skipUnless(shutil.which("node"), "precisa do node")
class TestMascaras(unittest.TestCase):
    def test_mesmo_resultado(self):
        codigo = JS_CODIGO % (json.dumps(str(JS)), json.dumps(MASC), json.dumps(TEMPOS), json.dumps(CORES), json.dumps(RECORTES))
        js = json.loads(subprocess.run(["node", "-e", codigo], capture_output=True, text=True, check=True).stdout)
        p = py()
        for chave in p:
            a, b = json.dumps(p[chave]), json.dumps(js[chave])
            if a != b:
                x, y = np.array(_achatar(p[chave]), float), np.array(_achatar(js[chave]), float)
                self.assertEqual(x.shape, y.shape, chave)
                self.assertTrue(np.allclose(x, y, atol=0.02), f"{chave}: {a[:300]} != {b[:300]}")

    def test_verde_some_e_pessoa_fica(self):
        bgr = np.array([[[0, 255, 0], [60, 120, 200]]], dtype=np.uint8)
        a, _ = ms.alfa_verde(np, bgr, {"cor": "#00FF00"})
        self.assertLess(a[0, 0], 0.01)
        self.assertGreater(a[0, 1], 0.99)

    def test_precisa_quadros(self):
        self.assertFalse(ms.precisa_quadros({"mascara": {"forma": "cartao"}}))
        self.assertTrue(ms.precisa_quadros({"mascara": {"forma": "coracao"}}))
        self.assertTrue(ms.precisa_quadros({"mascara": {"forma": "cartao", "inverter": True}}))
        self.assertTrue(ms.precisa_quadros({"recorte": {"modo": "verde"}}))
        self.assertTrue(ms.precisa_quadros({"fundo": {"tipo": "cor"}}))
        self.assertFalse(ms.precisa_quadros({}))


def _achatar(v):
    if isinstance(v, dict):
        return [x for k in sorted(v) for x in _achatar(v[k])]
    if isinstance(v, (list, tuple)):
        return [x for i in v for x in _achatar(i)]
    return [v]


if __name__ == "__main__":
    unittest.main()
