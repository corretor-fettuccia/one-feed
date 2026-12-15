"""Agenda por rede: cada publicação sai no seu horário, e só uma vez."""
import sys
import unittest
from datetime import datetime
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import agenda  # noqa: E402
import agendar  # noqa: E402
from onefeed import projetos  # noqa: E402

AGORA = datetime(2026, 12, 16, 10, 0, tzinfo=projetos.FUSO)


def projeto(*pubs, capa=""):
    return {"titulo": "Apê", "legenda": "geral", "video": "x.mp4", "capa": capa, "publicacoes": list(pubs)}


class LerQuando(unittest.TestCase):
    def test_formatos(self):
        for texto in ("16/12/2026 09:00", "2026-12-16 09:00", " 16/12/2026  09:00 ", "16/12/2026 09h00"):
            self.assertEqual(projetos.ler_quando(texto), "2026-12-16 09:00")
        self.assertEqual(projetos.ler_quando("16/12/2026 9h"), "2026-12-16 09:00")

    def test_agora_e_vazio(self):
        self.assertEqual(projetos.ler_quando("Agora", AGORA), "2026-12-16 10:00")
        self.assertIsNone(projetos.ler_quando("  "))

    def test_invalida(self):
        with self.assertRaises(ValueError):
            projetos.ler_quando("amanhã cedo")


class Vencidas(unittest.TestCase):
    def test_so_o_que_chegou_na_hora_e_pendente(self):
        p = projeto(
            {"rede": "instagram", "quando": "2026-12-16 09:00", "status": "agendado"},
            {"rede": "tiktok", "quando": "2026-12-16 19:00", "status": "agendado"},
            {"rede": "facebook", "quando": "2026-12-16 08:00", "status": "publicado"},
            {"rede": "youtube", "quando": "2026-12-16 07:00", "status": "erro", "tentativas": 1},
            {"rede": "linkedin", "quando": "2026-12-16 07:00", "status": "erro", "tentativas": 3},
        )
        lista = projetos.vencidas(AGORA, 3, [(Path("p1"), p)])
        self.assertEqual([p["publicacoes"][i]["rede"] for _, p, i in lista], ["youtube", "instagram"])

    def test_plano_pede_link_so_para_meta_e_lista_arquivos(self):
        p = projeto({"rede": "tiktok", "quando": "2026-12-16 09:00", "status": "agendado"}, capa="x-capa.jpg")
        plano, arquivos, link = agenda.montar_plano(8, 3, AGORA, [(Path("p1"), p)])
        self.assertEqual(len(plano), 1)
        self.assertEqual(arquivos, ["x.mp4", "x-capa.jpg"])
        self.assertFalse(link)
        p["publicacoes"].append({"rede": "instagram", "quando": "2026-12-16 09:30", "status": "agendado"})
        self.assertTrue(agenda.montar_plano(8, 3, AGORA, [(Path("p1"), p)])[2])

    def test_limite_por_rodada(self):
        pubs = [{"rede": "tiktok", "quando": f"2026-12-16 0{h}:00", "status": "agendado"} for h in range(1, 6)]
        self.assertEqual(len(agenda.montar_plano(2, 3, AGORA, [(Path("p1"), projeto(*pubs))])[0]), 2)


class Agendar(unittest.TestCase):
    def test_horarios_diferentes_por_rede(self):
        amb = {"QUANDO_INSTAGRAM": "16/12/2026 09:00", "QUANDO_TIKTOK": "agora", "QUANDO_LINKEDIN": ""}
        pubs = agendar.montar_publicacoes(amb, AGORA)
        self.assertEqual([(p["rede"], p["quando"]) for p in pubs],
                         [("instagram", "2026-12-16 09:00"), ("tiktok", "2026-12-16 10:00")])

    def test_exige_uma_rede(self):
        with self.assertRaises(ValueError):
            agendar.montar_publicacoes({}, AGORA)

    def test_erro_diz_qual_rede(self):
        with self.assertRaisesRegex(ValueError, "YouTube"):
            agendar.montar_publicacoes({"QUANDO_YOUTUBE": "depois"}, AGORA)

    def test_nome_unico(self):
        pubs = [{"quando": "2026-12-16 09:00"}]
        with mock.patch.object(projetos, "PASTA", Path("/nao/existe")):
            self.assertEqual(agendar.nome_do_projeto("Apê no Centro!", pubs), "2026-12-16-ape-no-centro")


class Publicar(unittest.TestCase):
    def test_sem_chaves_vira_erro_explicado(self):
        import publicar
        with mock.patch.dict("os.environ", {}, clear=True):
            with self.assertRaisesRegex(RuntimeError, "LINKEDIN_TOKEN"):
                publicar.enviar("linkedin", projeto(), {}, Path("x.mp4"), None, "")


if __name__ == "__main__":
    unittest.main()
