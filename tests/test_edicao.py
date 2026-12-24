"""A prévia do editor (pagina/editor/edicao.js) e a montagem (onefeed/edicao.py) precisam dar
o mesmo resultado. Estes testes rodam os dois com os mesmos exemplos."""

import json
import shutil
import subprocess
import unittest
from pathlib import Path

from onefeed import edicao as ed
from onefeed import legendas

RAIZ = Path(__file__).resolve().parents[1]
JS = RAIZ / "pagina" / "editor" / "edicao.js"

EDICAO = {
    "id": "x", "formato": "9:16",
    "clipes": [
        {"id": "c1", "arquivo": "c1.mp4", "tipo": "video", "duracao": 8, "inicio": 1, "fim": 7, "velocidade": 1.25,
         "remover_silencios": True},
        {"id": "c2", "arquivo": "c2.mp4", "tipo": "video", "duracao": 6, "inicio": 0, "fim": 9, "velocidade": 3},
        {"id": "f1", "arquivo": "f1.jpg", "tipo": "foto", "duracao": 2.5},
        {"id": "c3", "arquivo": "c1.mp4", "tipo": "video", "duracao": 8, "inicio": 5, "fim": 4},
    ],
    "sobrepostos": [
        {"id": "s1", "arquivo": "c2.mp4", "tipo": "video", "duracao": 6, "inicio": 1, "fim": 5, "velocidade": 1.5, "entra": 2.25},
        {"id": "s2", "arquivo": "f1.jpg", "tipo": "foto", "duracao": 2, "entra": -1},
        {"id": "s3", "arquivo": "c1.mp4", "tipo": "video", "duracao": 8, "inicio": 0, "fim": 8},
    ],
    "legendas": {"ativa": True, "palavras_por_vez": 3, "correcoes": {"c1:1": "pessoal!", "c1:3": "", "__trilha:1": "Feliz"}},
    "audio": {"trilha": {"fonte": "envio", "arquivo": "m.mp3", "legendar": True}},
}
TRANSCRICAO = {"clipes": {
    "c1": {"arquivo": "c1.mp4", "palavras": [
        {"t": "Olá,", "i": 1.2, "f": 1.5, "p": 0.99}, {"t": "pesoal", "i": 1.55, "f": 1.9, "p": 0.4},
        {"t": "hoje", "i": 2.0, "f": 2.3, "p": 0.9}, {"t": "vou", "i": 2.35, "f": 2.5, "p": 0.9},
        {"t": "mostrar", "i": 2.55, "f": 3.0, "p": 0.9}, {"t": "um", "i": 5.0, "f": 5.2, "p": 0.9},
        {"t": "apê.", "i": 5.25, "f": 5.7, "p": 0.9}, {"t": "Fora", "i": 7.5, "f": 7.8, "p": 0.9}]},
    "c2": {"arquivo": "c2.mp4", "palavras": [{"t": "Sala", "i": 0.5, "f": 0.9, "p": 0.8}]},
    "__trilha": {"arquivo": "musica:m.mp3", "palavras": [
        {"t": "Boas", "i": 0.3, "f": 0.6, "p": 0.9}, {"t": "festas", "i": 0.6, "f": 1.0, "p": 0.9},
        {"t": "longe", "i": 99, "f": 99.5, "p": 0.9}]},
}}


def resumo_py():
    segs = ed.segmentos(EDICAO, TRANSCRICAO)
    palavras = ed.palavras_no_video(EDICAO, TRANSCRICAO)
    return {
        "sobre": [[s["clipe"]["id"], s["ini"], s["fim"], s["vel"], s["saida_ini"], s["saida_fim"]]
                  for s in ed.segmentos_sobrepostos(EDICAO)],
        "segs": [[s["clipe"]["id"], s["ini"], s["fim"], s["vel"], s["saida_ini"], s["saida_fim"]] for s in segs],
        "palavras": [[w["t"], w["i"], w["f"], w["chave"]] for w in palavras],
        "blocos": [[b["i"], b["f"], [w["t"] for w in b["palavras"]]] for b in ed.blocos_de_legenda(palavras, 3)],
        "frases": [[b["i"], b["f"], len(b["palavras"])] for b in ed.blocos_de_legenda(palavras, 0)],
    }


def resumo_js():
    codigo = f"""
const E = require({json.dumps(str(JS))});
const ED = {json.dumps(EDICAO)}, TR = {json.dumps(TRANSCRICAO)};
const segs = E.segmentos(ED, TR), pal = E.palavrasNoVideo(ED, TR);
console.log(JSON.stringify({{
  sobre: E.segmentosSobrepostos(ED).map(s => [s.clipe.id, s.ini, s.fim, s.vel, s.saida_ini, s.saida_fim]),
  segs: segs.map(s => [s.clipe.id, s.ini, s.fim, s.vel, s.saida_ini, s.saida_fim]),
  palavras: pal.map(w => [w.t, w.i, w.f, w.chave]),
  blocos: E.blocosDeLegenda(pal, 3).map(b => [b.i, b.f, b.palavras.map(w => w.t)]),
  frases: E.blocosDeLegenda(pal, 0).map(b => [b.i, b.f, b.palavras.length]),
}}));"""
    r = subprocess.run(["node", "-e", codigo], capture_output=True, text=True, check=True)
    return json.loads(r.stdout)


class Linha(unittest.TestCase):
    def test_segmentos(self):
        segs = ed.segmentos(EDICAO, TRANSCRICAO)
        # c1 sem silêncios vira 2 pedaços; c2 limita velocidade a 2× e fim à duração; c3 com fim < início
        self.assertEqual([s["clipe"]["id"] for s in segs], ["c1", "c1", "c2", "f1", "c3"])
        self.assertEqual((segs[0]["ini"], segs[0]["fim"]), (1.05, 3.15))
        self.assertEqual(segs[2]["vel"], 2.0)
        self.assertAlmostEqual(segs[2]["saida_fim"] - segs[2]["saida_ini"], 3.0, places=2)
        self.assertAlmostEqual(segs[4]["fim"] - segs[4]["ini"], 0.1, places=3)

    def test_sobrepostos(self):
        segs = ed.segmentos_sobrepostos(EDICAO)
        self.assertEqual([(s["saida_ini"], s["saida_fim"]) for s in segs], [(2.25, 4.917), (0.0, 2.0), (0.0, 8.0)])
        # não mudam a duração do vídeo
        self.assertEqual(ed.duracao_total(EDICAO, TRANSCRICAO),
                         ed.duracao_total(dict(EDICAO, sobrepostos=[]), TRANSCRICAO))

    def test_correcoes(self):
        palavras = [w["t"] for w in ed.palavras_no_video(EDICAO, TRANSCRICAO)]
        self.assertIn("pessoal!", palavras)
        self.assertNotIn("vou", palavras)       # correção vazia apaga
        self.assertNotIn("Fora", palavras)      # fora do corte
        self.assertIn("Boas", palavras)         # a trilha marcada para legendar entra
        self.assertIn("Feliz", palavras)        # com a correção
        self.assertNotIn("longe", palavras)     # depois do fim do vídeo, não

    def test_ass(self):
        texto = legendas.gerar_ass(EDICAO, ed.palavras_no_video(EDICAO, TRANSCRICAO))
        self.assertIn("PlayResY: 1920", texto)
        self.assertIn("Dialogue:", texto)
        self.assertIn("{\\c&H004AD5FF&}", texto)  # amarelo padrão no formato do ASS

    @unittest.skipUnless(shutil.which("node"), "precisa do Node para rodar o JS")
    def test_igual_ao_editor(self):
        self.assertEqual(resumo_js(), json.loads(json.dumps(resumo_py())))


if __name__ == "__main__":
    unittest.main()
