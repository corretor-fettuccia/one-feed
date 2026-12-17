"""A prévia (pagina/editor/edicao.js) e a montagem (onefeed/animacao.py) animam do mesmo jeito."""

import json
import shutil
import subprocess
import unittest
from pathlib import Path

from onefeed import animacao as an

JS = Path(__file__).resolve().parents[1] / "pagina" / "editor" / "edicao.js"
TEMPOS = [0, 0.05, 0.2, 0.39, 0.5, 1.0, 1.7, 2.4, 2.8, 2.95, 3.0]
CAMADAS = [
    {"inicio": 0.0, "fim": 3.0, "texto": "Olá", "entrada": e, "saida": s, "continuo": c,
     "x": 0.5, "y": 0.4, "chaves": ch}
    for e, s, c, ch in [
        ("aparecer", "nenhuma", "nenhum", []),
        ("subir", "sumir", "pulsar", []),
        ("esquerda", "descer", "balancar", [{"t": 0, "x": 0.2, "escala": 1}, {"t": 2, "x": 0.8, "escala": 2}]),
        ("pop", "encolher", "flutuar", [{"t": 1, "rot": 0, "opacidade": 1}, {"t": 2.5, "rot": 90, "opacidade": 0.2}]),
        ("maquina", "subir", "nenhum", []),
        ("zoom", "nenhuma", "nenhum", []),
    ]
] + [{"inicio": 0.5, "fim": 2.5, "animacao": "pop"},
      {"inicio": 0.0, "fim": 3.0, "entrada": "zoom", "saida": "sumir", "dur_entrada": 0.15, "dur_saida": 0.6}]
AJUSTE = {"zoom": 1.2, "x": 0, "chaves": [{"t": 0, "zoom": 1, "x": -0.2, "y": 0, "rot": 0, "opacidade": 0},
                                         {"t": 2, "zoom": 2, "x": 0.3, "y": 0.1, "rot": 15, "opacidade": 1}]}


BLOCO = {"i": 1.0, "f": 2.2, "palavras": [{"t": "Boas", "i": 1.0, "f": 1.3}, {"t": "festas", "i": 1.4, "f": 1.8},
                                           {"t": "pessoal", "i": 1.9, "f": 2.2}]}
ANIMS = [{"entrada": "palavra", "destaque": "pulo", "saida": "sumir", "duracao": 0.3},
         {"entrada": "pop", "destaque": "caixa", "saida": "encolher"}, {"entrada": "direita", "duracao": 0.5}]
T_LEG = [0.9, 1.0, 1.05, 1.2, 1.45, 1.95, 2.1, 2.19]


def py():
    return {
        "camadas": [[{k: round(v, 4) for k, v in an.estado_camada(c, t).items()} for t in TEMPOS] for c in CAMADAS],
        "clipe": [{k: round(an.ajuste_no_tempo(AJUSTE, t)[k], 4) for k in ("zoom", "x", "y", "rot", "opacidade")} for t in TEMPOS],
        "legenda": [[_achatar(an.estado_legenda(BLOCO, t, a)) for t in T_LEG] for a in ANIMS],
    }


def _achatar(e):
    saida = {"ativa": e["ativa"], "visiveis": e["visiveis"], "pulo": e["pulo"]}
    saida.update({"ef_" + k: round(v, 4) for k, v in e["efeito"].items()})
    return saida


def js():
    codigo = f"""
const E = require({json.dumps(str(JS))});
const T = {json.dumps(TEMPOS)}, C = {json.dumps(CAMADAS)}, A = {json.dumps(AJUSTE)};
const B = {json.dumps(BLOCO)}, AN = {json.dumps(ANIMS)}, TL = {json.dumps(T_LEG)};
const ach = (e) => Object.assign({{ativa: e.ativa, visiveis: e.visiveis, pulo: e.pulo}}, Object.fromEntries(Object.entries(e.efeito).map(([k, v]) => ["ef_" + k, Math.round(v * 1e4) / 1e4])));
const r4 = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v * 1e4) / 1e4]));
console.log(JSON.stringify({{
  camadas: C.map(c => T.map(t => r4(E.estadoCamada(c, t)))),
  clipe: T.map(t => {{ const a = E.ajusteNoTempo(A, t); return r4({{zoom: a.zoom, x: a.x, y: a.y, rot: a.rot, opacidade: a.opacidade}}); }}),
  legenda: AN.map(a => TL.map(t => ach(E.estadoLegenda(B, t, a)))),
}}));"""
    return json.loads(subprocess.run(["node", "-e", codigo], capture_output=True, text=True, check=True).stdout)


class Animacao(unittest.TestCase):
    def test_chaves(self):
        self.assertEqual(an.valor_chave([{"t": 0, "x": 0}, {"t": 2, "x": 1}], "x", 1, 9), 0.5)
        self.assertEqual(an.valor_chave([{"t": 0, "x": 0}, {"t": 2, "x": 1}], "x", 5, 9), 1.0)
        self.assertEqual(an.valor_chave([], "x", 1, 9), 9)

    def test_efeitos(self):
        self.assertEqual(an.estado_camada(CAMADAS[0], 0)["opacidade"], 0)
        self.assertEqual(an.estado_camada(CAMADAS[0], 1.5)["opacidade"], 1)
        self.assertLess(an.estado_camada(CAMADAS[4], 0.1)["letras"], 1)

    @unittest.skipUnless(shutil.which("node"), "precisa do Node")
    def test_igual_ao_editor(self):
        a, b = py(), js()
        for ca, cb in zip(a["camadas"], b["camadas"]):
            for ea, eb in zip(ca, cb):
                for k in ea:
                    self.assertAlmostEqual(ea[k], eb[k], places=3, msg=k)
        for la, lb in zip(a["legenda"], b["legenda"]):
            for ea, eb in zip(la, lb):
                for k in ea:
                    self.assertAlmostEqual(ea[k], eb[k], places=3, msg="legenda " + k)
        for ea, eb in zip(a["clipe"], b["clipe"]):
            for k in ea:
                self.assertAlmostEqual(ea[k], eb[k], places=3, msg=k)


if __name__ == "__main__":
    unittest.main()
