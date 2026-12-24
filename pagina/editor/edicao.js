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

  /* Vídeos e fotos por cima (faixa Sobrepor). Cada um começa em "entra" (tempo do vídeo final); a ordem da
     lista é a ordem das camadas (o último fica na frente). Não mudam a duração do vídeo. */
  function segmentosSobrepostos(edicao) {
    return (edicao.sobrepostos || []).map((c) => {
      const [ini, fim] = faixaDoClipe(c);
      const vel = c.tipo === "foto" ? 1 : Math.min(2, Math.max(0.5, num(c.velocidade, 1)));
      const entra = Math.max(0, num(c.entra, 0));
      return { clipe: c, ini, fim, vel, saida_ini: r3(entra), saida_fim: r3(entra + (fim - ini) / vel) };
    });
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

  // ---------- animação: mesmas contas de onefeed/animacao.py ----------
  const PROPS_CAMADA = { x: 0.5, y: 0.4, escala: 1, rot: 0, opacidade: 1 };
  const PROPS_CLIPE = { zoom: 1, x: 0, y: 0, rot: 0, opacidade: 1 };
  const DUR_ENTRADA = 0.4, DUR_SAIDA = 0.35;
  const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const suave = (p) => { p = lim(p); return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; };
  const saiRapido = (p) => { p = lim(p); return 1 - Math.pow(1 - p, 3); };

  function valorChave(chaves, prop, t, padrao) {
    const pontos = (chaves || []).filter((c) => prop in c).sort((a, b) => a.t - b.t);
    if (!pontos.length) return padrao;
    if (t <= pontos[0].t) return +pontos[0][prop];
    if (t >= pontos[pontos.length - 1].t) return +pontos[pontos.length - 1][prop];
    for (let i = 0; i + 1 < pontos.length; i++) {
      const a = pontos[i], b = pontos[i + 1];
      if (a.t <= t && t <= b.t) {
        const vao = b.t - a.t;
        const p = vao > 1e-6 ? suave((t - a.t) / vao) : 1;
        return +a[prop] + (+b[prop] - +a[prop]) * p;
      }
    }
    return +pontos[pontos.length - 1][prop];
  }

  function efeitos(c, t) {
    const ini = +(c.inicio || 0), fim = +(c.fim || 0);
    const dt = t - ini, resto = fim - t, dur = Math.max(0.05, fim - ini);
    const legado = { aparecer: "aparecer", subir: "subir", pop: "pop", nenhuma: "nenhuma" };
    const entrada = c.entrada || legado[c.animacao || ""] || "aparecer";
    const saida = c.saida || "nenhuma", continuo = c.continuo || "nenhum";
    let op = 1, dx = 0, dy = 0, esc = 1, rot = 0, letras = 1;
    const dEnt = Math.max(0.05, +c.dur_entrada || DUR_ENTRADA), dSai = Math.max(0.05, +c.dur_saida || DUR_SAIDA);
    const p = lim(dt / dEnt), e = saiRapido(p);
    if (["aparecer", "subir", "descer", "esquerda", "direita", "zoom"].includes(entrada)) op *= p;
    if (entrada === "subir") dy += (1 - e) * 0.05;
    else if (entrada === "descer") dy -= (1 - e) * 0.05;
    else if (entrada === "esquerda") dx -= (1 - e) * 0.3;
    else if (entrada === "direita") dx += (1 - e) * 0.3;
    else if (entrada === "zoom") esc *= 0.3 + 0.7 * e;
    else if (entrada === "pop") {
      op *= lim(dt / 0.08);
      if (dt < 0.22) esc *= 0.4 + 0.7 * lim(dt / 0.22);
      else if (dt < 0.32) esc *= 1.1 - 0.1 * ((dt - 0.22) / 0.1);
    } else if (entrada === "maquina") {
      const n = Math.max(1, String(c.texto || "").length);
      letras = lim(dt / Math.max(0.3, Math.min(dur * 0.6, 0.06 * n)));
    }
    const q = lim(resto / dSai), s = saiRapido(q);
    if (["sumir", "subir", "descer", "encolher"].includes(saida)) op *= q;
    if (saida === "subir") dy -= (1 - s) * 0.05;
    else if (saida === "descer") dy += (1 - s) * 0.05;
    else if (saida === "encolher") esc *= 0.3 + 0.7 * s;
    if (continuo === "pulsar") esc *= 1 + 0.06 * Math.sin(2 * Math.PI * dt / 0.9);
    else if (continuo === "balancar") rot += 6 * Math.sin(2 * Math.PI * dt / 1.2);
    else if (continuo === "flutuar") dy += 0.012 * Math.sin(2 * Math.PI * dt / 1.6);
    return { op: lim(op), dx, dy, esc: Math.max(0, esc), rot, letras };
  }

  function estadoCamada(c, t) {
    const local = t - +(c.inicio || 0);
    const v = {};
    for (const [k, padrao] of Object.entries(PROPS_CAMADA)) v[k] = valorChave(c.chaves, k, local, c[k] == null ? padrao : +c[k]);
    const ef = efeitos(c, t);
    return { x: v.x + ef.dx, y: v.y + ef.dy, escala: Math.max(0, v.escala * ef.esc), rot: v.rot + ef.rot,
      opacidade: lim(v.opacidade * ef.op), letras: ef.letras };
  }

  function ajusteNoTempo(ajuste, local) {
    const a = Object.assign({}, ajuste || {});
    for (const [k, padrao] of Object.entries(PROPS_CLIPE)) {
      const bruto = (ajuste || {})[k];
      let base = bruto == null ? padrao : +bruto;
      if (k === "zoom" && !base) base = 1;
      a[k] = valorChave((ajuste || {}).chaves, k, local, base);
    }
    return a;
  }

  // legendas animadas (mesma conta de onefeed/animacao.py, estado_legenda)
  function estadoLegenda(bloco, t, anim) {
    anim = anim || {};
    const ws = bloco.palavras;
    let ativa = -1;
    for (let n = 0; n < ws.length; n++) {
      const ini = n === 0 ? bloco.i : ws[n].i, fim = n + 1 < ws.length ? ws[n + 1].i : bloco.f;
      if (ini <= t && t < fim) { ativa = n; break; }
    }
    const entrada = anim.entrada || "nenhuma";
    let visiveis = ws.length;
    if (entrada === "palavra") visiveis = ws.filter((w, n) => n === 0 || w.i <= t).length;
    let pulo = 1;
    if ((anim.destaque || "cor") === "pulo" && ativa >= 0) {
      const inicio = ativa === 0 ? bloco.i : ws[ativa].i;
      pulo = 1 + 0.15 * Math.max(0, 1 - (t - inicio) / 0.25);
    }
    const dur = +anim.duracao || 0.25;
    const camada = { inicio: bloco.i, fim: bloco.f, entrada: entrada === "palavra" ? "nenhuma" : entrada,
      saida: anim.saida || "nenhuma", dur_entrada: dur, dur_saida: dur };
    return { ativa, visiveis, pulo: Math.round(pulo * 1000) / 1000, efeito: efeitos(camada, t) };
  }

  // ---------- máscaras e recorte: mesmas contas de onefeed/mascaras.py ----------
  function caixaNoTempo(m, local) {
    m = m || {};
    const num = (v, p) => (v == null || isNaN(+v) ? p : +v);
    const base = { x: num(m.x, 0.08), y: num(m.y, 0.3), w: num(m.w, 0.84), h: num(m.h, 0.4) };
    const v = {};
    for (const k of Object.keys(base)) v[k] = valorChave(m.chaves, k, local, base[k]);
    if ((m.forma || "") === "faixa") { v.x = 0; v.w = 1; }
    return v;
  }

  function pontosEstrela(W, H, n = 5, interno = 0.45) {
    const pts = [];
    for (let k = 0; k < 2 * n; k++) {
      const r = k % 2 === 0 ? 1 : interno, a = -Math.PI / 2 + k * Math.PI / n;
      pts.push([W / 2 + Math.cos(a) * r * W / 2, H / 2 + Math.sin(a) * r * H / 2]);
    }
    return pts;
  }

  function pontosCoracao(W, H, passos = 80) {
    const bruto = [];
    for (let k = 0; k < passos; k++) {
      const t = 2 * Math.PI * k / passos;
      bruto.push([16 * Math.pow(Math.sin(t), 3), -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]);
    }
    const xs = bruto.map((p) => p[0]), ys = bruto.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    return bruto.map(([x, y]) => [(x - x0) / (x1 - x0) * W, (y - y0) / (y1 - y0) * H]);
  }

  function pontosLosango(W, H) { return [[W / 2, 0], [W, H / 2], [W / 2, H], [0, H / 2]]; }

  /* Prepara o fundo verde: devolve uma função (r, g, b) -> [alfa, r, g, b] com o verde tirado das bordas. */
  function chaveVerde(recorte) {
    recorte = recorte || {};
    const cor = (recorte.cor || "#00FF00").replace("#", "");
    const kr = parseInt(cor.slice(0, 2), 16), kg = parseInt(cor.slice(2, 4), 16), kb = parseInt(cor.slice(4, 6), 16);
    const cb = (r, g, b) => 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    const cr = (r, g, b) => 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
    const kcb = cb(kr, kg, kb), kcr = cr(kr, kg, kb);
    const tol = recorte.tolerancia ?? 0.15, suav = Math.max(1e-3, recorte.suavidade ?? 0.08), derr = recorte.derramamento ?? 0.5;
    const verde = kg >= kb;
    return (r, g, b) => {
      const d = Math.hypot(cb(r, g, b) - kcb, cr(r, g, b) - kcr) / 181;
      const alfa = lim((d - tol) / suav);
      if (derr > 0) {
        if (verde) { const l = (r + b) / 2; if (g > l) g -= (g - l) * derr; }
        else { const l = (r + g) / 2; if (b > l) b -= (b - l) * derr; }
      }
      return [alfa, r, g, b];
    };
  }

  /* Onde está o tempo t do vídeo final: qual pedaço e qual momento do arquivo de origem. */
  function ondeEsta(segs, t) {
    for (const s of segs) {
      if (t >= s.saida_ini && t < s.saida_fim) return { seg: s, origem: s.ini + (t - s.saida_ini) * s.vel };
    }
    return null;
  }

  const api = { FORMATOS, ESTILOS, POSICOES, FONTES_TEXTO, FOTO_PADRAO, tamanho, faixaDoClipe, trechosDeFala, segmentos, segmentosSobrepostos,
    duracaoTotal, palavrasNoVideo, fontesDeAudio, blocosDeLegenda, ondeEsta,
    PROPS_CAMADA, PROPS_CLIPE, valorChave, efeitos, estadoCamada, ajusteNoTempo, estadoLegenda,
    caixaNoTempo, pontosEstrela, pontosCoracao, pontosLosango, chaveVerde };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.Edicao = api;
})(this);
