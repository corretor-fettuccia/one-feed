/* Regras da linha do tempo, iguais às de onefeed/edicao.py (o vídeo final é montado lá).
   Se mudar uma, mude a outra: tests/test_edicao.py confere as duas com os mesmos exemplos. */
(function (raiz) {
  "use strict";

  const FORMATOS = { "9:16": [1080, 1920], "1:1": [1080, 1080], "16:9": [1920, 1080] };
  const FOTO_PADRAO = 3.0;
  const SILENCIO_MAX = 0.6;
  const FOLGA_FALA = 0.15;

  // Mesmos estilos de onefeed/legendas.py
  const ESTILOS = {
    destaque: { nome: "Destaque", fonte: "Poppins", peso: 800, caixaAlta: false, contorno: 4, sombra: 2, fundo: null, escala: 1.0 },
    caixa: { nome: "Caixa preta", fonte: "Poppins", peso: 600, caixaAlta: false, contorno: 0, sombra: 0, fundo: "rgba(0,0,0,.85)", escala: 0.9 },
    impacto: { nome: "Impacto", fonte: "Anton", peso: 400, caixaAlta: true, contorno: 3, sombra: 4, fundo: null, escala: 1.15 },
    limpo: { nome: "Simples", fonte: "Poppins", peso: 600, caixaAlta: false, contorno: 1.5, sombra: 3, fundo: null, escala: 0.9 },
    marca: { nome: "One Feed", fonte: "Poppins", peso: 800, caixaAlta: false, contorno: 0, sombra: 0, fundo: "#83599F", escala: 0.95 },
    karaoke: { nome: "Karaokê", fonte: "Poppins", peso: 800, caixaAlta: true, contorno: 4, sombra: 2, fundo: null, escala: 0.95 },
  };
  const POSICOES = { embaixo: [2, 0.22], meio: [5, 0.0], "em cima": [8, 0.16] };
  // Fontes da ferramenta Texto (mesmos nomes de onefeed/legendas.py, FONTES_TEXTO)
  const FONTES_TEXTO = {
    // linha: altura da linha no vídeo final (o programa de legendas usa a altura total da fonte)
    negrito: { nome: "Negrito", css: "Poppins", peso: 800, linha: 1.76 },
    classica: { nome: "Clássica", css: "Poppins", peso: 600, linha: 1.76 },
    impacto: { nome: "Impacto", css: "Anton", peso: 400, linha: 1.73 },
    moderna: { nome: "Moderna", css: "Bebas Neue", peso: 400, linha: 1.2 },
    manuscrita: { nome: "Manuscrita", css: "Pacifico", peso: 400, linha: 1.75 },
  };

  const r3 = (x) => Math.round(x * 1000) / 1000;
  function num(v, padrao) {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : padrao;
  }

  function tamanho(edicao) {
    return FORMATOS[edicao.formato] || FORMATOS["9:16"];
  }

  function faixaDoClipe(c) {
    if (c.tipo === "foto") return [0, Math.max(0.5, num(c.duracao, FOTO_PADRAO))];
    const dur = num(c.duracao, 0);
    const ini = Math.max(0, num(c.inicio, 0));
    let fim = num(c.fim, dur) || dur;
    if (dur) fim = Math.min(fim, dur);
    if (fim <= ini) fim = ini + 0.1;
    return [ini, fim];
  }

  function trechosDeFala(palavras, ini, fim) {
    const dentro = palavras.filter((p) => p.f > ini && p.i < fim).sort((a, b) => a.i - b.i);
    const trechos = [];
    for (const p of dentro) {
      const a = Math.max(ini, p.i - FOLGA_FALA), b = Math.min(fim, p.f + FOLGA_FALA);
      const ult = trechos[trechos.length - 1];
      if (ult && a - ult[1] <= SILENCIO_MAX) ult[1] = Math.max(ult[1], b);
      else trechos.push([a, b]);
    }
    return trechos.map(([a, b]) => [r3(a), r3(b)]);
  }

  function segmentos(edicao, transcricao) {
    const falas = (transcricao && transcricao.clipes) || {};
    const saida = [];
    let t = 0;
    for (const c of edicao.clipes || []) {
      const [ini, fim] = faixaDoClipe(c);
      const vel = c.tipo === "foto" ? 1 : Math.min(2, Math.max(0.5, num(c.velocidade, 1)));
      let partes = [[ini, fim]];
      if (c.remover_silencios && c.tipo !== "foto") {
        const achados = trechosDeFala(((falas[c.id] || {}).palavras) || [], ini, fim);
        if (achados.length) partes = achados;
      }
      for (const [a, b] of partes) {
        const dur = (b - a) / vel;
        saida.push({ clipe: c, ini: a, fim: b, vel, saida_ini: r3(t), saida_fim: r3(t + dur) });
        t += dur;
      }
    }
    return saida;
  }

  function duracaoTotal(edicao, transcricao) {
    const s = segmentos(edicao, transcricao);
    return s.length ? s[s.length - 1].saida_fim : 0;
  }

  function fontesDeAudio(edicao) {
    const audio = edicao.audio || {}, saida = [];
    const narr = audio.narracao || {};
    if (narr.ativa && narr.fonte === "gravacao" && narr.arquivo) saida.push(["__narracao", 0]);
    const trilha = audio.trilha || {};
    if (trilha.legendar) saida.push(["__trilha", 0]);
    return saida;
  }

  function palavrasNoVideo(edicao, transcricao) {
    const correcoes = ((edicao.legendas || {}).correcoes) || {};
    const falas = (transcricao && transcricao.clipes) || {};
    const saida = [];
    for (const seg of segmentos(edicao, transcricao)) {
      const cid = seg.clipe.id;
      const palavras = ((falas[cid] || {}).palavras) || [];
      palavras.forEach((p, n) => {
        const meio = (p.i + p.f) / 2;
        if (!(seg.ini <= meio && meio < seg.fim)) return;
        const chave = cid + ":" + n;
        const texto = String(chave in correcoes ? correcoes[chave] : p.t).trim();
        if (!texto) return;
        const i = seg.saida_ini + (Math.max(p.i, seg.ini) - seg.ini) / seg.vel;
        const f = seg.saida_ini + (Math.min(p.f, seg.fim) - seg.ini) / seg.vel;
        saida.push({ t: texto, i: r3(i), f: r3(Math.max(f, i + 0.05)), p: p.p == null ? 1 : p.p, chave, original: p.t });
      });
    }
    const segs = segmentos(edicao, transcricao);
    const total = segs.length ? segs[segs.length - 1].saida_fim : 0;
    for (const [base, inicio] of fontesDeAudio(edicao)) {
      (((falas[base] || {}).palavras) || []).forEach((p, n) => {
        const i = p.i + inicio;
        if (i >= total) return;
        const chave = base + ":" + n;
        const texto = String(chave in correcoes ? correcoes[chave] : p.t).trim();
        if (!texto) return;
        const f = Math.min(p.f + inicio, total);
        saida.push({ t: texto, i: r3(i), f: r3(Math.max(f, i + 0.05)), p: p.p == null ? 1 : p.p, chave, original: p.t });
      });
    }
    return saida.sort((a, b) => a.i - b.i);
  }

  const FIM_DE_FRASE = /[.!?…]$/;

  function blocosDeLegenda(palavras, porVez) {
    const limite = !porVez ? 7 : parseInt(porVez, 10);
    const blocos = [];
    let atual = [];
    for (const w of palavras) {
      const ult = atual[atual.length - 1];
      if (ult && (atual.length >= limite || w.i - ult.f > 0.5 || FIM_DE_FRASE.test(ult.t))) {
        blocos.push(atual);
        atual = [];
      }
      atual.push(w);
    }
    if (atual.length) blocos.push(atual);
    return blocos.map((b, n) => {
      const ini = b[0].i;
      let fim = b[b.length - 1].f;
      if (n + 1 < blocos.length && blocos[n + 1][0].i - fim < 0.3) fim = blocos[n + 1][0].i;
      return { i: ini, f: fim, palavras: b };
    });
  }

  /* Onde está o tempo t do vídeo final: qual pedaço e qual momento do arquivo de origem. */
  function ondeEsta(segs, t) {
    for (const s of segs) {
      if (t >= s.saida_ini && t < s.saida_fim) return { seg: s, origem: s.ini + (t - s.saida_ini) * s.vel };
    }
    return null;
  }

  const api = { FORMATOS, ESTILOS, POSICOES, FONTES_TEXTO, FOTO_PADRAO, tamanho, faixaDoClipe, trechosDeFala, segmentos,
    duracaoTotal, palavrasNoVideo, fontesDeAudio, blocosDeLegenda, ondeEsta };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.Edicao = api;
})(this);
