/* Editor do One Feed: telas Meus vídeos, Editar, Legendas e Publicar.
   A prévia roda no navegador; o vídeo final é montado pelo GitHub (workflow "Montar vídeo do editor"). */
(function () {
  "use strict";
  const E = window.Edicao, GH = window.GH;

  // ======================================================================
  // dados fixos
  // ======================================================================
  const REDES = [
    { id: "instagram", nome: "Instagram · Reels", sigla: "IG", cor: "#C13584", dica: "Usa a capa escolhida." },
    { id: "facebook", nome: "Facebook · Página", sigla: "f", cor: "#1877F2", dica: "Usa o título e a legenda." },
    { id: "youtube", nome: "YouTube · Shorts", sigla: "YT", cor: "#D62C2C", dica: "O título vira o nome do Short. Vai como privado até o Google aprovar o app." },
    { id: "tiktok", nome: "TikTok", sigla: "TT", cor: "#3A3A48", dica: "App em modo de teste no TikTok: o vídeo vai como privado ou rascunho." },
    { id: "linkedin", nome: "LinkedIn", sigla: "in", cor: "#0A66C2", dica: "Tom mais profissional costuma ir melhor." },
  ];
  const VOZES = [["pt-BR-FranciscaNeural", "Francisca (feminina)"], ["pt-BR-ThalitaNeural", "Thalita (feminina)"], ["pt-BR-AntonioNeural", "Antônio (masculina)"]];
  const CORES = [["#FFD54A", "Amarelo"], ["#5FD3A0", "Verde"], ["#FF7AB6", "Rosa"], ["#C9A8E8", "Lilás"], ["#FFFFFF", "Branco"]];
  const FORMAS = [["nenhuma", "Sem forma"], ["cartao", "Cartão"], ["circulo", "Círculo"], ["faixa", "Faixa"], ["moldura", "Moldura"],
    ["estrela", "Estrela"], ["coracao", "Coração"], ["losango", "Losango"], ["texto", "Texto"]];
  const BUSCAS_MUSICA = [["Leve", "chill"], ["Animada", "upbeat"], ["Piano", "piano"], ["Corporativa", "corporate"], ["Lo-fi", "lofi"], ["Violão", "acoustic guitar"]];
  const ID_VALIDO = /^[a-z0-9][a-z0-9-]{0,99}$/;
  // Mesmos valores de onefeed/render.py (AJUSTE_PADRAO)
  const AJUSTE_PADRAO = { modo: "preencher", zoom: 1, x: 0, y: 0, girar: 0, rot: 0, espelhar: false, brilho: 0, contraste: 1, saturacao: 1 };

  const ICONES = {
    mais: '<path d="M12 5v14M5 12h14"/>',
    tocar: '<path d="M7 4l13 8-13 8z" fill="currentColor" stroke="none"/>',
    pausar: '<path d="M7 4h4v16H7zM13 4h4v16h-4z" fill="currentColor" stroke="none"/>',
    musica: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    ok: '<path d="M20 6L9 17l-5-5"/>',
    alerta: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/>',
    microfone: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0014 0M12 17v5"/>',
    lixo: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
    setaE: '<path d="M15 18l-6-6 6-6"/>',
    setaD: '<path d="M9 18l6-6-6-6"/>',
    voltar: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/>',
    texto: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
    losango: '<path d="M12 3l9 9-9 9-9-9z"/>',
    gif: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M8 10.5H7v3h1.5v-1.2M11.5 10.5v3M15 13.5v-3h2M15 12h1.5"/>',
    tesoura: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/>',
    copiar: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 01-1-1V4a1 1 0 011-1h10a1 1 0 011 1v1"/>',
    sobrepor: '<rect x="3" y="3" width="13" height="13" rx="2"/><path d="M20 9v9a2 2 0 01-2 2H9"/>',
    ampliar: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  };

  // ======================================================================
  // utilidades
  // ======================================================================
  function h(tag, props, ...filhos) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
      else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
      else if (k === "value") el.value = v;
      else if (k === "checked") el.checked = !!v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const f of filhos.flat(Infinity)) {
      if (f == null || f === false) continue;
      el.append(f instanceof Node ? f : document.createTextNode(String(f)));
    }
    return el;
  }
  function icone(nome, tam = 18, cor = "currentColor") {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("width", tam); s.setAttribute("height", tam); s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("fill", "none"); s.setAttribute("stroke", cor); s.setAttribute("stroke-width", "2");
    s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round"); s.setAttribute("aria-hidden", "true");
    s.innerHTML = ICONES[nome] || ""; // só desenhos fixos deste arquivo
    return s;
  }
  function logo() {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("width", 18); s.setAttribute("height", 18); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
    s.innerHTML = '<path d="M4 6h14M4 12h10M4 18h6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M16 15l5 3-5 3z" fill="#fff"/>';
    return h("a", { class: "marca", href: "#/", title: "Meus vídeos" }, h("span", { class: "logo" }, s), h("strong", {}, "One Feed"));
  }
  function fmt(t) {
    t = Math.max(0, t || 0);
    const m = Math.floor(t / 60), s = t - m * 60;
    return m + ":" + s.toFixed(1).padStart(4, "0").replace(".", ",");
  }
  function fmtCurto(t) {
    t = Math.max(0, Math.round(t || 0));
    return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
  }
  function lerTempo(txt) {
    const t = String(txt || "").trim().replace(",", ".");
    if (!t) return NaN;
    if (t.includes(":")) { const [m, s] = t.split(":"); return (parseFloat(m) || 0) * 60 + (parseFloat(s) || 0); }
    return parseFloat(t);
  }
  function slug(t) {
    return (t || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).replace(/-$/, "") || "video";
  }
  function aleatorio(n = 4) {
    const letras = "abcdefghijkmnpqrstuvwxyz23456789";
    let s = "";
    const bytes = crypto.getRandomValues(new Uint8Array(n));
    for (const b of bytes) s += letras[b % letras.length];
    return s;
  }
  function hoje(desloc = 0) {
    const d = new Date(Date.now() + desloc * 86400000);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function agoraTexto() {
    const d = new Date();
    return hoje() + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }
  function dataBR(quando) {
    const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}:\d{2})/.exec(quando || "");
    return m ? `${m[3]}/${m[2]} às ${m[4]}` : quando || "";
  }
  let avisoTimer;
  function avisar(msg, ms = 4000) {
    document.querySelectorAll(".aviso-flutuante").forEach((e) => e.remove());
    const el = h("div", { class: "aviso-flutuante", role: "status" }, msg);
    document.body.append(el);
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(() => el.remove(), ms);
  }
  function mensagemErro(e) {
    return (e && e.message) ? e.message : String(e);
  }
  const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

  // ======================================================================
  // estado
  // ======================================================================
  const S = {
    ed: null,            // a edição aberta (edicao.json)
    sha: null,
    tr: null,            // transcrição
    locais: {},          // arquivo -> {url, tipo} | {carregando} | {faltando}
    envios: {},          // arquivo -> {progresso, erro, ok}
    fila: [], enviando: false,
    salvando: false, pendente: false, erroSalvar: null, timerSalvar: null,
    versao: 0,
    abaDir: "corte", abaEsq: "clipes", sel: null,
    trabalho: null,      // transcrição ou montagem em andamento
    musicas: null,       // resultados da busca
  };

  function caminhoProjeto(nome) { return `projetos/${S.ed.id}/${nome}`; }

  function edicaoNova(id) {
    const redes = {};
    for (const r of REDES) redes[r.id] = { ativa: r.id !== "tiktok", quando: "", agora: false, legenda: "" };
    return {
      versao: 1, id, titulo: "Novo vídeo", formato: "9:16", clipes: [],
      audio: { original: 100, trilha: null, narracao: { ativa: false, fonte: "tts", texto: "", voz: VOZES[0][0], volume: 100, arquivo: "" } },
      legendas: { ativa: true, estilo: "destaque", cor: "#FFD54A", posicao: "embaixo", palavras_por_vez: 3, tamanho: 100, correcoes: {} },
      capa: { tempo: 0.5, texto: "", arquivo: "" },
      publicacao: { titulo: "", legenda: "", redes },
      textos: [], adesivos: [], sobrepostos: [],
      estado: "rascunho", criado_em: agoraTexto(),
    };
  }

  function completar(ed) {
    const base = edicaoNova(ed.id);
    for (const k of Object.keys(base)) if (ed[k] == null) ed[k] = base[k];
    ed.audio = Object.assign({}, base.audio, ed.audio);
    ed.audio.narracao = Object.assign({}, base.audio.narracao, ed.audio.narracao || {});
    ed.legendas = Object.assign({}, base.legendas, ed.legendas);
    ed.capa = Object.assign({}, base.capa, ed.capa);
    ed.publicacao = Object.assign({}, base.publicacao, ed.publicacao);
    ed.publicacao.redes = Object.assign({}, base.publicacao.redes, ed.publicacao.redes || {});
    if (!Array.isArray(ed.textos)) ed.textos = [];
    if (!Array.isArray(ed.adesivos)) ed.adesivos = [];
    if (!Array.isArray(ed.sobrepostos)) ed.sobrepostos = [];
    for (const c of [...ed.clipes, ...ed.sobrepostos]) {
      c.mascara = Object.assign({ forma: "nenhuma", x: 0.08, y: 0.3, w: 0.84, h: 0.4, raio: 40, suave: 6 }, c.mascara || {});
      c.ajuste = Object.assign({}, AJUSTE_PADRAO, c.ajuste || {});
      if (c.volume == null) c.volume = 100;
    }
    return ed;
  }

  // ---------- salvar ----------
  // desfazer / refazer: guarda a edição como estava antes de cada mudança
  const HIST = { antes: [], depois: [], atual: null, pausado: false };
  function iniciarHistorico() {
    HIST.antes = []; HIST.depois = []; HIST.atual = S.ed ? JSON.stringify(S.ed) : null;
  }
  function registrarHistorico() {
    if (HIST.pausado || !S.ed) return;
    const agora = JSON.stringify(S.ed);
    if (agora === HIST.atual) return;
    if (HIST.atual) HIST.antes.push(HIST.atual);
    if (HIST.antes.length > 80) HIST.antes.shift();
    HIST.depois = [];
    HIST.atual = agora;
    atualizarBotoesHistorico();
  }
  function voltarHistorico(para) {
    const de = para === "desfazer" ? HIST.antes : HIST.depois;
    const outro = para === "desfazer" ? HIST.depois : HIST.antes;
    if (!de.length) return;
    outro.push(HIST.atual);
    HIST.atual = de.pop();
    S.ed = completar(JSON.parse(HIST.atual));
    if (!objetoSel()) escolher(null);
    HIST.pausado = true;
    mudou();
    HIST.pausado = false;
    if (S.tela === "editar") { desenharEsquerda(); desenharDireita(); desenharLinhaTempo(); buscar(P.tempo); }
    else redesenhar();
    atualizarBotoesHistorico();
  }
  function atualizarBotoesHistorico() {
    if (UI.btDesfazer) UI.btDesfazer.disabled = !HIST.antes.length;
    if (UI.btRefazer) UI.btRefazer.disabled = !HIST.depois.length;
  }

  function mudou(redesenharTudo) {
    S.versao++;
    registrarHistorico();
    S.pendente = true;
    try { localStorage.setItem("onefeed_rascunho_" + S.ed.id, JSON.stringify(S.ed)); } catch (e) { /* cheio */ }
    clearTimeout(S.timerSalvar);
    S.timerSalvar = setTimeout(salvar, 2500);
    atualizarEstado();
    if (redesenharTudo) redesenhar();
    else if (UI.linhaTempo) desenharLinhaTempo();
  }

  async function salvar() {
    if (!S.ed) return;
    if (S.salvando) { S.pendente = true; return; }
    if (!S.pendente) return;
    S.salvando = true; S.pendente = false;
    atualizarEstado();
    try {
      S.ed.atualizado_em = agoraTexto();
      const texto = JSON.stringify(S.ed, null, 2) + "\n";
      S.sha = await GH.salvarArquivo(caminhoProjeto("edicao.json"), texto, S.sha, "Editor: " + (S.ed.titulo || S.ed.id));
      S.erroSalvar = null;
    } catch (e) {
      S.erroSalvar = mensagemErro(e);
      S.pendente = true;
      clearTimeout(S.timerSalvar);
      S.timerSalvar = setTimeout(salvar, 8000);
    } finally {
      S.salvando = false;
      atualizarEstado();
      if (S.pendente && !S.erroSalvar) salvar();
    }
  }

  async function salvarAgora() {
    clearTimeout(S.timerSalvar);
    S.pendente = true;
    while (S.salvando) await esperar(300);
    await salvar();
    if (S.erroSalvar) throw new Error("não consegui salvar: " + S.erroSalvar);
  }

  window.addEventListener("beforeunload", (ev) => {
    if (S.pendente || S.salvando || S.fila.length || S.enviando) { ev.preventDefault(); ev.returnValue = ""; }
  });

  // ---------- envios ----------
  function enviar(caminho, arquivo, chave) {
    S.envios[chave] = { progresso: 0 };
    S.fila.push({ caminho, arquivo, chave });
    processarFila();
  }
  async function processarFila() {
    if (S.enviando) return;
    S.enviando = true;
    while (S.fila.length) {
      const item = S.fila[0];
      try {
        await GH.enviarArquivo(item.caminho, item.arquivo, (f) => { S.envios[item.chave] = { progresso: f }; atualizarEstado(); atualizarMidias(); });
        S.envios[item.chave] = { progresso: 1, ok: true };
      } catch (e) {
        S.envios[item.chave] = { erro: mensagemErro(e) };
        avisar("Não consegui enviar um arquivo: " + mensagemErro(e), 7000);
      }
      S.fila.shift();
      atualizarEstado(); atualizarMidias();
    }
    S.enviando = false;
    atualizarEstado();
  }
  function enviosPendentes() {
    return Object.values(S.envios).filter((v) => !v.ok && !v.erro).length;
  }
  function enviosComErro() {
    return Object.entries(S.envios).filter(([, v]) => v.erro).map(([k]) => k);
  }

  // ---------- arquivos para a prévia ----------
  const MIME = { mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", m4v: "video/mp4", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav", ogg: "audio/ogg" };
  const extensao = (nome) => (/\.([a-z0-9]+)$/i.exec(nome || "") || [, ""])[1].toLowerCase();

  async function garantirLocais() {
    const faltam = [...new Set([...S.ed.clipes, ...S.ed.sobrepostos].map((c) => c.arquivo))].filter((a) => !S.locais[a]);
    for (const a of faltam) S.locais[a] = { carregando: true };
    if (faltam.length) atualizarMidias();
    for (const a of faltam) {
      try {
        const blob = await GH.baixarEnviado(`p/${S.ed.id}`, a, MIME[extensao(a)]);
        if (!blob) { S.locais[a] = { faltando: true }; S.envios[a] = { erro: "envio incompleto" }; }
        else { S.locais[a] = { url: URL.createObjectURL(blob) }; S.envios[a] = { ok: true, progresso: 1 }; }
      } catch (e) {
        S.locais[a] = { faltando: true, erro: mensagemErro(e) };
      }
      atualizarMidias(); atualizarEstado();
    }
  }

  const elementos = {}; // arquivo (ou "sobre:" + id) -> <video> ou <img> da prévia
  function midia(arquivo, tipo, chave = arquivo) {
    const local = S.locais[arquivo];
    if (!local || !local.url) return null;
    let el = elementos[chave];
    if (el && el.dataset.url === local.url) return el;
    if (tipo === "foto") el = new Image();
    else {
      el = document.createElement("video");
      el.playsInline = true; el.preload = "auto"; el.muted = true; el.crossOrigin = "anonymous";
    }
    el.dataset.url = local.url;
    el.src = local.url;
    elementos[chave] = el;
    return el;
  }
  // um vídeo por cima tem o seu próprio elemento: o mesmo arquivo pode estar também na faixa Vídeo
  const ehSobre = (c) => S.ed.sobrepostos.includes(c);
  function midiaDe(c) { return midia(c.arquivo, c.tipo, ehSobre(c) ? "sobre:" + c.id : c.arquivo); }

  // ---------- objeto escolhido: sempre um só (clipe, vídeo por cima, texto ou GIF) ----------
  function escolher(tipo, id) {
    S.ultimo = tipo || null;
    S.sel = tipo === "clipe" ? id : null;
    S.selTexto = tipo === "texto" ? id : null;
    S.selAdesivo = tipo === "gif" ? id : null;
  }
  function objetoSel() {
    const c = clipeSel();
    if (c) return { tipo: ehSobre(c) ? "sobre" : "clipe", nome: ehSobre(c) ? "vídeo por cima" : "clipe", obj: c };
    const t = textoSel();
    if (t) return { tipo: "texto", nome: "texto", obj: t };
    const g = adesivoSel();
    return g ? { tipo: "gif", nome: "GIF", obj: g } : null;
  }
  function removerObjeto(o) {
    if (!o) return;
    if (o.tipo === "texto") removerTexto(o.obj);
    else if (o.tipo === "gif") removerAdesivo(o.obj);
    else removerClipe(o.obj);
  }
  function duplicarObjeto(o) {
    if (!o) return;
    if (o.tipo === "texto") duplicarTexto(o.obj);
    else if (o.tipo === "gif") duplicarAdesivo(o.obj);
    else duplicarClipe(o.obj);
  }
  function limparEscolha() {
    escolher(null);
    atualizarMidias(); desenharDireita(); desenharLinhaTempo();
  }

  // ======================================================================
  // roteamento
  // ======================================================================
  const UI = {};
  window.addEventListener("hashchange", rotear);

  async function rotear() {
    pararPrevia();
    const partes = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    if (!GH.token || partes[0] === "config") return telaConfig();
    try {
      if (partes[0] === "novo") return await novoProjeto();
      if (partes[0] === "p" && partes[1]) {
        if (!ID_VALIDO.test(partes[1])) { location.hash = "#/"; return; }
        await abrirProjeto(partes[1]);
        if (!S.ed) return;
        S.tela = partes[2] || "editar";
        redesenhar();
        return;
      }
      S.tela = "lista";
      await telaLista();
    } catch (e) {
      telaErro(e);
    }
  }

  function redesenhar() {
    if (!S.ed) return;
    pararPrevia();
    if (S.tela === "legendas") telaLegendas();
    else if (S.tela === "publicar") telaPublicar();
    else telaEditor();
  }

  function montar(...filhos) {
    const app = document.getElementById("app");
    app.replaceChildren(...filhos);
    window.scrollTo(0, 0);
  }

  function telaErro(e) {
    montar(h("header", { class: "topo" }, logo()),
      h("div", { class: "config" },
        h("div", { class: "alerta erro" }, icone("alerta"), h("div", {}, h("strong", {}, "Algo deu errado. "), mensagemErro(e))),
        e && e.status === 401 ? h("a", { class: "btn principal", href: "#/config" }, "Configurar a chave de acesso") : h("a", { class: "btn", href: "#/" }, "Voltar para Meus vídeos")));
  }

  // ======================================================================
  // configuração (chave de acesso)
  // ======================================================================
  function telaConfig() {
    S.ed = null;
    const campo = h("input", { type: "password", class: "caixa", id: "token", autocomplete: "off", spellcheck: "false", placeholder: "github_pat_…" });
    const saida = h("div", { role: "status" });
    const botao = h("button", { class: "btn principal", type: "submit" }, "Salvar e conferir");
    const form = h("form", { class: "coluna", onsubmit: async (ev) => {
      ev.preventDefault();
      const valor = campo.value.trim();
      if (!valor) return;
      botao.disabled = true;
      saida.replaceChildren(h("span", { class: "apagado" }, "Conferindo…"));
      const anterior = GH.token;
      GH.token = valor;
      try {
        await GH.conferirAcesso();
        campo.value = "";
        saida.replaceChildren(h("div", { class: "alerta ok" }, icone("ok", 18, "#5FD3A0"), "Tudo certo! Abrindo o editor…"));
        setTimeout(() => { location.hash = "#/"; }, 900);
      } catch (e) {
        GH.token = anterior;
        saida.replaceChildren(h("div", { class: "alerta erro" }, icone("alerta"), "Não funcionou: " + mensagemErro(e)));
      } finally { botao.disabled = false; }
    } },
    h("label", { class: "campo", for: "token" }, "Chave de acesso do GitHub", campo), botao, saida);

    montar(h("header", { class: "topo" }, logo()),
      h("main", { class: "config" },
        h("h1", { style: { fontSize: "26px" } }, "Ligar o editor ao seu GitHub"),
        h("p", {}, "O editor guarda os vídeos e os projetos no seu repositório ", h("strong", {}, GH.repo),
          ". Para isso ele precisa de uma chave de acesso, criada uma única vez. A chave fica guardada só neste navegador."),
        h("ol", {},
          h("li", {}, "Abra ", h("a", { href: "https://github.com/settings/personal-access-tokens/new", target: "_blank", rel: "noopener" }, "a página de criar chave no GitHub"), "."),
          h("li", {}, "Nome: ", h("code", {}, "One Feed - editor"), ". Validade: a que preferir."),
          h("li", {}, "Em Repository access, escolha ", h("strong", {}, "Only select repositories"), " e marque ", h("code", {}, GH.repo.split("/")[1]), "."),
          h("li", {}, "Em Permissions > Repository permissions, ponha ", h("strong", {}, "Contents"), " e ", h("strong", {}, "Actions"), " em Read and write."),
          h("li", {}, "Clique em Generate token, copie a chave e cole abaixo.")),
        form,
        GH.token ? h("button", { class: "btn perigo", type: "button", onclick: () => { GH.token = ""; avisar("Chave apagada deste navegador."); telaConfig(); } }, "Apagar a chave deste navegador") : null));
    campo.focus();
  }

  // ======================================================================
  // Meus vídeos
  // ======================================================================
  function situacao(projeto) {
    const pubs = (projeto && projeto.publicacoes) || [];
    if (!pubs.length) return { classe: "rascunho", texto: "Rascunho" };
    const feitas = pubs.filter((p) => p.status === "publicado").length;
    const ruim = pubs.find((p) => p.status === "falhou" || p.status === "erro");
    if (ruim) return { classe: "erro", texto: "Erro no " + (REDES.find((r) => r.id === ruim.rede) || {}).sigla };
    if (feitas === pubs.length) return { classe: "publicado", texto: "Publicado" };
    if (feitas) return { classe: "andamento", texto: `Em andamento · ${feitas} de ${pubs.length}` };
    return { classe: "agendado", texto: "Agendado" };
  }

  async function telaLista() {
    S.ed = null;
    const grade = h("div", { class: "grade-videos" }, h("p", { class: "apagado" }, "Carregando seus vídeos…"));
    const proxima = h("span", { class: "apagado" }, "");
    let filtro = "todos";
    const abas = h("div", { class: "abas", role: "tablist" });
    let itens = [];

    function desenharAbas() {
      abas.replaceChildren(...[["todos", "Todos"], ["agendado", "Agendados"], ["publicado", "Publicados"], ["rascunho", "Rascunhos"]].map(([id, nome]) =>
        h("button", { role: "tab", "aria-selected": String(filtro === id), class: filtro === id ? "ativa" : "", onclick: () => { filtro = id; desenharAbas(); desenharGrade(); } }, nome)));
    }
    function desenharGrade() {
      const lista = itens.filter((i) => filtro === "todos" || i.sit.classe === filtro || (filtro === "agendado" && i.sit.classe === "andamento"));
      if (!lista.length) {
        grade.replaceChildren(h("div", { class: "cartao coluna", style: { gridColumn: "1 / -1", alignItems: "flex-start" } },
          h("strong", {}, itens.length ? "Nada aqui por enquanto." : "Você ainda não tem vídeos no editor."),
          h("a", { class: "btn principal", href: "#/novo" }, icone("mais", 16, "#fff"), "Fazer o primeiro vídeo")));
        return;
      }
      grade.replaceChildren(...lista.map((i) => {
        const capa = i.projeto && i.projeto.capa ? h("img", { alt: "", loading: "lazy", src: `https://github.com/${GH.repo}/releases/download/videos/${encodeURIComponent(i.projeto.capa)}` }) : null;
        const redes = ((i.projeto && i.projeto.publicacoes) || []).map((p) => {
          const r = REDES.find((x) => x.id === p.rede) || { sigla: "?", cor: "#444" };
          return h("span", { title: r.nome + ": " + p.status, style: { background: r.cor, opacity: p.status === "publicado" ? "1" : ".55" } }, r.sigla);
        });
        const quando = ((i.projeto && i.projeto.publicacoes) || []).map((p) => p.quando).sort()[0];
        const info = [i.ed && i.ed.duracao_final ? fmtCurto(i.ed.duracao_final) : null,
          i.projeto ? `${(i.projeto.publicacoes || []).length} redes` : `${(i.ed && i.ed.clipes || []).length} clipes`,
          quando ? "a partir de " + dataBR(quando) : null].filter(Boolean).join(" · ");
        const conteudo = [h("div", { class: "mini" }, capa),
          h("div", { class: "coluna", style: { gap: "8px", minWidth: 0, flex: 1 } },
            h("span", { style: { fontWeight: 600, lineHeight: 1.3 } }, i.titulo),
            h("span", { class: "apagado pequeno" }, info),
            h("span", { class: "selo " + i.sit.classe }, i.sit.texto),
            h("div", { class: "redes-mini" }, redes))];
        const link = i.ed ? h("a", { class: "video-cartao", href: `#/p/${i.id}` }, conteudo)
          : h("a", { class: "video-cartao", href: `https://github.com/${GH.repo}/tree/main/projetos/${i.id}`, target: "_blank", rel: "noopener", title: "Agendado pelo formulário (fora do editor)" }, conteudo);
        const excluir = h("button", { class: "excluir-video", "aria-label": `Excluir "${i.titulo}"`, title: "Excluir", onclick: () => excluirVideo(i) }, icone("lixo", 16));
        return h("div", { class: "video-item" }, link, excluir);
      }));
    }

    async function excluirVideo(i) {
      const pubs = (i.projeto && i.projeto.publicacoes) || [];
      const feitas = pubs.filter((p) => p.status === "publicado").length;
      const pendentes = pubs.filter((p) => p.status === "agendado" || p.status === "erro").length;
      const avisos = [`Excluir "${i.titulo}"?`, "",
        "Apaga a edição, os arquivos enviados e o vídeo montado. Não dá para desfazer."];
      if (pendentes) avisos.push(pendentes === 1 ? "A publicação ainda agendada deste vídeo será cancelada." : `As ${pendentes} publicações ainda agendadas deste vídeo serão canceladas.`);
      if (feitas) avisos.push((feitas === 1 ? "O post já publicado continua" : `Os ${feitas} posts já publicados continuam`) + " nas redes (apague por lá, se quiser).");
      if (!confirm(avisos.join("\n"))) return;
      itens = itens.filter((x) => x !== i);
      desenharGrade();
      avisar(`Excluindo "${i.titulo}"…`, 8000);
      try {
        await GH.apagarProjeto(i.id);
        try { localStorage.removeItem("onefeed_rascunho_" + i.id); } catch (e) { /* sem armazenamento */ }
        avisar(`"${i.titulo}" foi excluído.`);
      } catch (e) {
        avisar("Não consegui excluir: " + mensagemErro(e), 8000);
        telaLista();
      }
    }

    montar(h("header", { class: "topo" }, h("div", { style: { flex: "1 1 200px" } }, logo()),
      h("span", { class: "pequeno apagado", title: "Versão do editor" }, "versão " + VERSAO),
      h("a", { class: "pequeno", href: "#/config" }, "Chave de acesso"),
      h("a", { class: "btn principal", href: "#/novo" }, icone("mais", 16, "#fff"), "Novo vídeo")),
    h("main", { class: "lista" },
      h("div", { class: "linha", style: { alignItems: "flex-end", gap: "16px" } },
        h("div", { class: "coluna", style: { gap: "4px", flex: "1 1 300px" } }, h("h1", { style: { fontSize: "28px" } }, "Meus vídeos"), proxima),
        abas),
      grade));
    desenharAbas();

    const pastas = (await GH.listarPasta("projetos")).filter((i) => i.type === "dir" && ID_VALIDO.test(i.name));
    const lidos = [];
    for (let n = 0; n < pastas.length; n += 6) {
      lidos.push(...await Promise.all(pastas.slice(n, n + 6).map(async (p) => {
        const [ed, pr] = await Promise.all([GH.lerJSON(`projetos/${p.name}/edicao.json`), GH.lerJSON(`projetos/${p.name}/projeto.json`)]);
        return { id: p.name, ed: ed && ed.dados, projeto: pr && pr.dados };
      })));
    }
    itens = lidos.filter((i) => i.ed || i.projeto).map((i) => Object.assign(i, {
      titulo: (i.ed && i.ed.titulo) || (i.projeto && i.projeto.titulo) || i.id,
      sit: situacao(i.projeto),
    })).sort((a, b) => b.id.localeCompare(a.id));
    const futuras = itens.flatMap((i) => ((i.projeto && i.projeto.publicacoes) || []).filter((p) => p.status === "agendado").map((p) => ({ p, i })))
      .sort((a, b) => a.p.quando.localeCompare(b.p.quando));
    if (futuras.length) {
      const r = REDES.find((x) => x.id === futuras[0].p.rede);
      proxima.textContent = `Próxima publicação: ${r ? r.nome.split(" ·")[0] : futuras[0].p.rede}, ${dataBR(futuras[0].p.quando)}`;
    }
    desenharGrade();
  }

  // ======================================================================
  // abrir / criar projeto
  // ======================================================================
  async function abrirProjeto(id) {
    if (S.ed && S.ed.id === id) return;
    if (S.ed && S.pendente) await salvar();
    montar(h("p", { style: { padding: "24px" } }, "Abrindo o projeto…"));
    const [ed, tr] = await Promise.all([GH.lerJSON(`projetos/${id}/edicao.json`), GH.lerJSON(`projetos/${id}/transcricao.json`)]);
    if (!ed) {
      S.ed = null;
      telaErro(new Error("este projeto não foi feito no editor ou não existe mais."));
      return;
    }
    Object.keys(elementos).forEach((k) => delete elementos[k]);
    Object.assign(S, { ed: completar(ed.dados), sha: ed.sha, tr: tr ? tr.dados : null, locais: {}, envios: {}, trabalho: null, versao: S.versao + 1, pendente: false, erroSalvar: null });
    P.tempo = 0;
    iniciarHistorico();
    if (S.ed.clipes[0]) escolher("clipe", S.ed.clipes[0].id); else escolher(null);
    garantirLocais();
    garantirGifs();
    if (S.ed.estado === "montando") retomarMontagem();
  }

  async function novoProjeto() {
    const id = `${hoje()}-video-${aleatorio()}`;
    S.ed = completar(edicaoNova(id));
    S.sha = null; S.tr = null; S.locais = {}; S.envios = {}; escolher(null); S.trabalho = null;
    S.pendente = true;
    iniciarHistorico();
    await salvarAgora();
    history.replaceState(null, "", `#/p/${id}`);
    S.tela = "editar";
    redesenhar();
  }

  // ======================================================================
  // topo das telas do projeto
  // ======================================================================
  function topoProjeto(ativa) {
    const titulo = h("input", { value: S.ed.titulo, "aria-label": "Título do vídeo", maxlength: "90",
      oninput: (ev) => { S.ed.titulo = ev.target.value; mudou(); } });
    UI.estado = h("span", { class: "estado", role: "status" });
    const etapa = (id, nome, href) => h("a", { href, class: ativa === id ? "ativa" : "", "aria-current": ativa === id ? "page" : null }, nome);
    const prox = ativa === "editar" ? ["#/p/" + S.ed.id + "/legendas", "Continuar para legendas"]
      : ativa === "legendas" ? ["#/p/" + S.ed.id + "/publicar", "Continuar para publicar"] : null;
    const topo = h("header", { class: "topo" }, logo(),
      h("div", { class: "titulo-projeto" }, titulo, UI.estado),
      h("nav", { class: "etapas", "aria-label": "Etapas" },
        etapa("editar", "1 · Editar", `#/p/${S.ed.id}`),
        etapa("legendas", "2 · Legendas", `#/p/${S.ed.id}/legendas`),
        etapa("publicar", "3 · Publicar", `#/p/${S.ed.id}/publicar`)),
      prox ? h("a", { class: "btn principal", href: prox[0] }, prox[1]) : null);
    atualizarEstado();
    return topo;
  }

  function atualizarEstado() {
    if (!UI.estado || !S.ed) return;
    const pend = enviosPendentes();
    let txt;
    if (pend) {
      const prog = Object.values(S.envios).filter((v) => !v.ok && !v.erro).reduce((a, v) => a + (v.progresso || 0), 0) / pend;
      txt = `Enviando ${pend} ${pend > 1 ? "arquivos" : "arquivo"} (${Math.round(prog * 100)}%) · não feche a página`;
    } else if (S.erroSalvar) txt = "Sem conexão para salvar, tentando de novo…";
    else if (S.salvando || S.pendente) txt = "Salvando…";
    else txt = "Tudo salvo · " + fmtCurto(E.duracaoTotal(S.ed, S.tr)) + " · " + S.ed.formato;
    UI.estado.textContent = txt;
  }

  // ======================================================================
  // PRÉVIA (canvas): toca a linha do tempo, desenha máscaras e legendas
  // ======================================================================
  const P = { tempo: 0, tocando: false, idx: 0, ativo: null, raf: 0, ultimo: 0, canvas: null, ctx: null, legenda: null,
    chaveLegenda: "", musica: null, musicaUrl: "", arrasto: null, cacheVersao: -1, segs: [], sobre: [], palavras: [], blocos: [], aoMudarTempo: null };

  function larguraPrevia(formato, pequena) {
    const base = formato === "16:9" ? 560 : formato === "1:1" ? 420 : 300;
    return pequena ? Math.round(base * 0.62) : base;
  }

  function criarPrevia(opcoes = {}) {
    const [W, H] = E.tamanho(S.ed);
    const largura = opcoes.largura || larguraPrevia(S.ed.formato, opcoes.pequena);
    const altura = Math.round(largura * H / W);
    const escala = Math.min(2, window.devicePixelRatio || 1);
    const canvas = h("canvas", { width: Math.round(largura * escala), height: Math.round(altura * escala), "aria-label": "Prévia do vídeo", role: "img" });
    const legenda = h("div", { class: "legenda-previa", "aria-hidden": "true" });
    const aviso = h("div", { class: "aviso-palco oculto" });
    const botaoTocar = h("button", { class: "tocar", "aria-label": "Tocar", onclick: () => alternarTocar() }, icone("tocar", 16, "#14141B"));
    const barra = h("div", { class: "barra", role: "slider", "aria-label": "Posição no vídeo", tabindex: "0", "aria-valuemin": "0" }, h("span", {}));
    const tempo = h("span", { class: "tempo" }, "0:00 / 0:00");
    barra.addEventListener("pointerdown", (ev) => {
      const ir = (e2) => {
        const r = barra.getBoundingClientRect();
        buscar(Math.max(0, Math.min(1, (e2.clientX - r.left) / r.width)) * P.dur);
      };
      ir(ev);
      barra.setPointerCapture(ev.pointerId);
      barra.onpointermove = ir;
      barra.onpointerup = () => { barra.onpointermove = null; };
    });
    barra.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowRight") { buscar(P.tempo + 1); ev.preventDefault(); }
      if (ev.key === "ArrowLeft") { buscar(P.tempo - 1); ev.preventDefault(); }
    });
    const camadaTextos = h("div", { class: "camada-textos" });
    const palco = h("div", { class: "palco", style: { width: largura + "px", height: altura + "px" } },
      canvas, camadaTextos, legenda, aviso, h("div", { class: "controles" }, botaoTocar, barra, tempo));
    P.camadaTextos = camadaTextos; P.chaveTextos = "";
    Object.assign(P, { canvas, ctx: canvas.getContext("2d"), legenda, aviso, botaoTocar, barra, rotuloTempo: tempo, largura, altura, W, H, escala, palco, cacheVersao: -1, chaveLegenda: "" });
    if (opcoes.mascaraArrastavel) ligarArrastoMascara(canvas);
    cancelAnimationFrame(P.raf);
    P.ultimo = performance.now();
    P.raf = requestAnimationFrame(quadro);
    return palco;
  }

  function pararPrevia() {
    P.tocando = false;
    cancelAnimationFrame(P.raf);
    if (P.ativo && P.ativo.pause) P.ativo.pause();
    P.ativo = null;
    pausarSobrepostos();
    if (P.musica) P.musica.pause();
    if (window.speechSynthesis) speechSynthesis.cancel();
  }

  function atualizarCache() {
    if (P.cacheVersao === S.versao) return;
    P.cacheVersao = S.versao;
    P.segs = E.segmentos(S.ed, S.tr);
    P.sobre = E.segmentosSobrepostos(S.ed);
    P.dur = P.segs.length ? P.segs[P.segs.length - 1].saida_fim : 0;
    P.palavras = S.ed.legendas.ativa ? E.palavrasNoVideo(S.ed, S.tr) : [];
    P.blocos = E.blocosDeLegenda(P.palavras, S.ed.legendas.palavras_por_vez);
    P.chaveLegenda = "";
    if (P.tempo > P.dur) P.tempo = 0;
  }

  function indiceEm(t) {
    for (let i = 0; i < P.segs.length; i++) if (t < P.segs[i].saida_fim) return i;
    return P.segs.length;
  }

  function buscar(t) {
    atualizarCache();
    P.tempo = Math.max(0, Math.min(t, Math.max(0, P.dur - 0.01)));
    P.idx = indiceEm(P.tempo);
    const seg = P.segs[P.idx];
    if (P.ativo && P.ativo.pause && (!seg || midia(seg.clipe.arquivo, seg.clipe.tipo) !== P.ativo)) { P.ativo.pause(); P.ativo = null; }
    if (seg && seg.clipe.tipo !== "foto") {
      const v = midia(seg.clipe.arquivo, seg.clipe.tipo);
      if (v) {
        const alvo = seg.ini + (P.tempo - seg.saida_ini) * seg.vel;
        if (Math.abs(v.currentTime - alvo) > 0.05) v.currentTime = alvo;
        if (P.tocando) iniciarVideo(v, seg, false);
      }
    }
    if (P.musica && P.tocando) sincronizarMusica(false);
    if (P.aoMudarTempo) P.aoMudarTempo(P.tempo);
  }

  function iniciarVideo(v, seg, posicionar) {
    if (posicionar) v.currentTime = seg.ini + (P.tempo - seg.saida_ini) * seg.vel;
    v.playbackRate = seg.vel;
    v.muted = false;
    v.volume = Math.max(0, Math.min(1, (S.ed.audio.original ?? 100) / 100 * (seg.clipe.volume ?? 100) / 100));
    const pr = v.play();
    if (pr && pr.catch) pr.catch(() => { /* o navegador pode pedir um clique antes */ });
    P.ativo = v;
  }

  function alternarTocar(forcar) {
    atualizarCache();
    P.tocando = forcar != null ? forcar : !P.tocando;
    if (P.tocando && P.tempo >= P.dur - 0.05) P.tempo = 0;
    if (P.tocando) { P.idx = indiceEm(P.tempo); P.ativo = null; P.ultimo = performance.now(); }
    else { if (P.ativo && P.ativo.pause) P.ativo.pause(); P.ativo = null; if (P.musica) P.musica.pause(); }
    if (P.botaoTocar) {
      P.botaoTocar.replaceChildren(icone(P.tocando ? "pausar" : "tocar", 16, "#14141B"));
      P.botaoTocar.setAttribute("aria-label", P.tocando ? "Pausar" : "Tocar");
    }
  }

  function pausarSobrepostos() {
    for (const [k, v] of Object.entries(elementos)) if (k.startsWith("sobre:") && v.pause && !v.paused) v.pause();
  }

  /* Os vídeos por cima seguem o relógio da prévia: tocam só no seu tempo e são reposicionados se escorregarem. */
  function sincronizarSobrepostos(esperando) {
    const usados = new Set();
    for (const s of P.sobre) {
      const c = s.clipe;
      if (c.tipo === "foto") continue;
      const v = midiaDe(c);
      if (!v) continue;
      usados.add(v);
      const dentro = P.tempo >= s.saida_ini && P.tempo < s.saida_fim;
      const alvo = s.ini + Math.max(0, P.tempo - s.saida_ini) * s.vel;
      if (P.tocando && dentro && !esperando) {
        const vol = Math.max(0, Math.min(1, (S.ed.audio.original ?? 100) / 100 * (c.volume ?? 100) / 100));
        v.muted = vol === 0; v.volume = vol;
        if (Math.abs(v.playbackRate - s.vel) > 0.001) v.playbackRate = s.vel;
        if (!v.seeking && Math.abs(v.currentTime - alvo) > 0.25) v.currentTime = alvo;
        if (v.paused && !v.ended) { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); }
      } else {
        if (!v.paused) v.pause();
        // parado, ou quase na hora de entrar: deixa o quadro certo pronto
        const perto = P.tempo < s.saida_ini && s.saida_ini - P.tempo < 1.5;
        if ((dentro || perto) && v.readyState >= 1 && !v.seeking && Math.abs(v.currentTime - alvo) > 0.05) v.currentTime = alvo;
      }
    }
    for (const [k, v] of Object.entries(elementos)) if (k.startsWith("sobre:") && v.pause && !v.paused && !usados.has(v)) v.pause();
  }

  function falandoEm(t) {
    return P.palavras.some((w) => t >= w.i - 0.1 && t <= w.f + 0.25);
  }

  function urlDaTrilha() {
    const tr = S.ed.audio.trilha;
    if (!tr) return "";
    if (tr.fonte === "openverse") return tr.url;
    const local = S.locais["musica:" + tr.arquivo];
    return local && local.url ? local.url : "";
  }

  /* A música segue o relógio da prévia: no momento t do vídeo ela está em t (dando a volta quando acaba),
     igual ao vídeo final. Se ela escorregar (vídeo carregando, corte mudou a duração, play de novo
     depois de pausar), é reposicionada. */
  function sincronizarMusica(esperando) {
    const url = urlDaTrilha();
    if (!url || !P.tocando) { if (P.musica) P.musica.pause(); return; }
    if (!P.musica || P.musicaUrl !== url) {
      if (P.musica) P.musica.pause();
      P.musica = new Audio(url);
      P.musica.loop = true;
      P.musica.preload = "auto";
      P.musicaUrl = url;
    }
    const m = P.musica;
    if (esperando) { if (!m.paused) m.pause(); return; }   // o vídeo ainda está carregando: a música espera junto
    const vol = (S.ed.audio.trilha.volume ?? 60) / 100 * 0.5 * (S.ed.audio.trilha.abaixar_na_fala !== false && falandoEm(P.tempo) ? 0.35 : 1);
    m.volume = Math.max(0, Math.min(1, vol));
    if (Number.isFinite(m.duration) && m.duration > 0) {
      const alvo = P.tempo % m.duration;
      let diferenca = Math.abs(m.currentTime - alvo);
      diferenca = Math.min(diferenca, m.duration - diferenca); // perto da volta do loop
      if (diferenca > 0.25 && !m.seeking) m.currentTime = alvo;
    }
    if (m.paused) { const pr = m.play(); if (pr && pr.catch) pr.catch(() => {}); }
  }

  function quadro(agora) {
    P.raf = requestAnimationFrame(quadro);
    if (!P.canvas || !P.canvas.isConnected) { cancelAnimationFrame(P.raf); return; }
    atualizarCache();
    const dt = Math.min(0.25, (agora - P.ultimo) / 1000);
    P.ultimo = agora;

    let esperando = false;
    if (P.tocando) {
      const seg = P.segs[P.idx];
      if (!seg) { alternarTocar(false); P.tempo = 0; P.idx = 0; }
      else if (seg.clipe.tipo === "foto") {
        if (P.ativo && P.ativo.pause) { P.ativo.pause(); P.ativo = null; }
        P.tempo += dt;
        if (P.tempo >= seg.saida_fim) { P.idx++; }
      } else {
        const v = midia(seg.clipe.arquivo, seg.clipe.tipo);
        if (!v || v.readyState < 2 || v.seeking) { esperando = true; }
        else {
          if (P.ativo !== v) { if (P.ativo && P.ativo.pause) P.ativo.pause(); iniciarVideo(v, seg, true); }
          else if (Math.abs(v.playbackRate - seg.vel) > 0.001) v.playbackRate = seg.vel;
          if (!v.seeking) P.tempo = seg.saida_ini + (v.currentTime - seg.ini) / seg.vel;
          if (v.currentTime >= seg.fim - 0.03 || v.ended) {
            P.tempo = seg.saida_fim;
            P.idx++;
            const prox = P.segs[P.idx];
            if (!prox || prox.clipe.arquivo !== seg.clipe.arquivo) { v.pause(); P.ativo = null; }
            else if (prox) { v.currentTime = prox.ini; v.playbackRate = prox.vel; }
          }
        }
      }
      if (P.tocando) sincronizarMusica(esperando);
      if (P.aoMudarTempo) P.aoMudarTempo(P.tempo);
    }
    sincronizarSobrepostos(esperando);
    desenharQuadro();
  }

  function cobrir(ctx, src, sw, sh, x, y, w, h) {
    const esc = Math.max(w / sw, h / sh);
    const lw = w / esc, lh = h / esc;
    ctx.drawImage(src, (sw - lw) / 2, (sh - lh) / 2, lw, lh, x, y, w, h);
  }

  // ---------- pontos de animação (keyframes) ----------
  function inicioDoClipe(c) {
    if (ehSobre(c)) return Math.max(0, +c.entra || 0);
    const seg = (P.segs && P.segs.length ? P.segs : E.segmentos(S.ed, S.tr)).find((x) => x.clipe.id === c.id);
    return seg ? seg.saida_ini : 0;
  }
  function fimDoClipe(c) {
    if (ehSobre(c)) return E.segmentosSobrepostos({ sobrepostos: [c] })[0].saida_fim;
    const segs = (P.segs && P.segs.length ? P.segs : E.segmentos(S.ed, S.tr)).filter((x) => x.clipe.id === c.id);
    return segs.length ? segs[segs.length - 1].saida_fim : 0;
  }
  /* alvo: {obj (onde ficam as chaves e os valores), props (padrões), local (tempo local agora)} */
  function alvoDoClipe(c) { return { obj: c.ajuste, props: E.PROPS_CLIPE, local: P.tempo - inicioDoClipe(c), dentro: P.tempo >= inicioDoClipe(c) - 0.001 && P.tempo <= fimDoClipe(c) + 0.001 }; }
  function alvoDaCamada(x) { return { obj: x, props: E.PROPS_CAMADA, local: P.tempo - x.inicio, dentro: P.tempo >= x.inicio - 0.001 && P.tempo <= x.fim + 0.001 }; }
  function valorAtual(alvo, prop) {
    const base = alvo.obj[prop] == null ? alvo.props[prop] : +alvo.obj[prop];
    return E.valorChave(alvo.obj.chaves, prop, alvo.local, base);
  }
  function chaveAqui(alvo) {
    return (alvo.obj.chaves || []).find((k) => Math.abs(k.t - alvo.local) < 0.05) || null;
  }
  /* Muda uma propriedade animável: com pontos de animação, grava no ponto deste momento (cria se não houver). */
  function definirAnimavel(alvo, prop, valor) {
    const chaves = alvo.obj.chaves;
    if (!chaves || !chaves.length) { alvo.obj[prop] = valor; return; }
    let k = chaveAqui(alvo);
    if (!k) {
      k = { t: Math.round(Math.max(0, alvo.local) * 100) / 100 };
      for (const p of Object.keys(alvo.props)) k[p] = Math.round(valorAtual(alvo, p) * 1000) / 1000;
      chaves.push(k);
      chaves.sort((a, b) => a.t - b.t);
    }
    k[prop] = valor;
  }
  function marcarPonto(alvo) {
    alvo.obj.chaves = alvo.obj.chaves || [];
    if (chaveAqui(alvo)) return;
    const k = { t: Math.round(Math.max(0, alvo.local) * 100) / 100 };
    for (const p of Object.keys(alvo.props)) k[p] = Math.round(valorAtual(alvo, p) * 1000) / 1000;
    alvo.obj.chaves.push(k);
    alvo.obj.chaves.sort((a, b) => a.t - b.t);
  }

  /* Bloco de controles "Animação" (pontos) para os painéis. inicioAbs: tempo do vídeo onde t=0 do objeto. */
  function secaoPontos(alvo, inicioAbs, nomeObjeto) {
    const chaves = alvo.obj.chaves || [];
    const aqui = chaveAqui(alvo);
    const anteriores = chaves.filter((k) => k.t < alvo.local - 0.05);
    const proximos = chaves.filter((k) => k.t > alvo.local + 0.05);
    const ir = (k) => buscar(inicioAbs + k.t + 0.001);
    return h("div", { class: "cartao coluna", style: { gap: "10px" } },
      h("div", { class: "linha", style: { justifyContent: "space-between" } },
        h("strong", { class: "linha", style: { gap: "6px" } }, icone("losango", 14, "#FFD54A"), "Animação (pontos)"),
        h("span", { class: "apagado pequeno" }, chaves.length ? `${chaves.length} ${chaves.length === 1 ? "ponto" : "pontos"}` : "sem pontos")),
      h("span", { class: "apagado pequeno" }, chaves.length < 2
        ? `Marque um ponto, mude a posição do cursor, ajuste ${nomeObjeto} e marque outro: o movimento entre os pontos é feito sozinho.`
        : "Com o cursor em cima de um ponto, o que você mudar fica nele. Mexendo fora dos pontos, um ponto novo é criado."),
      alvo.dentro ? null : h("div", { class: "alerta aviso pequeno" }, `Ponha o cursor dentro do tempo d${nomeObjeto.startsWith("o ") ? "o" : "e"} ${nomeObjeto.replace(/^(o|a) /, "")} para marcar pontos.`),
      h("div", { class: "linha" },
        h("button", { class: "btn", disabled: !anteriores.length, "aria-label": "Ponto anterior", onclick: () => ir(anteriores[anteriores.length - 1]) }, "◀"),
        aqui
          ? h("button", { class: "btn perigo", onclick: () => { alvo.obj.chaves = chaves.filter((k) => k !== aqui); mudou(); desenharDireita(); } }, icone("losango", 14), "Apagar este ponto")
          : h("button", { class: "btn principal", disabled: !alvo.dentro, onclick: () => { marcarPonto(alvo); mudou(); desenharDireita(); } }, icone("losango", 14, "#fff"), "Marcar ponto aqui"),
        h("button", { class: "btn", disabled: !proximos.length, "aria-label": "Próximo ponto", onclick: () => ir(proximos[0]) }, "▶"),
        chaves.length ? h("button", { class: "btn vazado", onclick: () => {
          for (const p of Object.keys(alvo.props)) if (chaves[0][p] != null) alvo.obj[p] = chaves[0][p];
          alvo.obj.chaves = []; mudou(); desenharDireita();
        } }, "Tirar a animação") : null));
  }

  // ---------- transições prontas (criam pontos de animação no começo ou no fim do clipe) ----------
  const TRANS_ENTRADA = [["preto", "Aparecer do preto"], ["zoom", "Zoom"], ["direita", "Da direita"], ["esquerda", "Da esquerda"], ["baixo", "De baixo"], ["girar", "Girando"]];
  const TRANS_SAIDA = [["preto", "Sumir no preto"], ["zoom", "Zoom"], ["esquerda", "Para a esquerda"], ["direita", "Para a direita"], ["cima", "Para cima"], ["girar", "Girando"]];

  function estadoDaTransicao(tipo, base) {
    const e = Object.assign({}, base);
    if (tipo === "preto") e.opacidade = 0;
    else if (tipo === "zoom") { e.zoom = base.zoom * 1.7; e.opacidade = 0; }
    else if (tipo === "direita") { e.x = base.x + 1; e.opacidade = 0; }
    else if (tipo === "esquerda") { e.x = base.x - 1; e.opacidade = 0; }
    else if (tipo === "baixo") { e.y = base.y + 1; e.opacidade = 0; }
    else if (tipo === "cima") { e.y = base.y - 1; e.opacidade = 0; }
    else if (tipo === "girar") { e.rot = base.rot - 90; e.zoom = base.zoom * 0.3; e.opacidade = 0; }
    return e;
  }

  function aplicarTransicao(c, lado, tipo, dur) {
    const a = c.ajuste;
    const L = Math.max(0.2, fimDoClipe(c) - inicioDoClipe(c));
    const d = Math.min(dur, L / 2);
    a.chaves = (a.chaves || []).filter((k) => (lado === "entrada" ? k.t > d + 0.01 : k.t < L - d - 0.01));
    if (tipo === "nenhuma") { mudou(); desenharDireita(); return; }
    const valores = (t) => {
      const v = {};
      for (const p of Object.keys(E.PROPS_CLIPE)) v[p] = Math.round(E.valorChave(a.chaves, p, t, a[p] == null ? E.PROPS_CLIPE[p] : +a[p]) * 1000) / 1000;
      return v;
    };
    if (lado === "entrada") {
      const normal = valores(d);
      a.chaves.push(Object.assign({ t: 0 }, estadoDaTransicao(tipo, normal)), Object.assign({ t: Math.round(d * 100) / 100 }, normal));
    } else {
      const t1 = Math.round((L - d) * 100) / 100, normal = valores(t1);
      a.chaves.push(Object.assign({ t: t1 }, normal), Object.assign({ t: Math.round(L * 100) / 100 }, estadoDaTransicao(tipo, normal)));
    }
    a.chaves.sort((x, y) => x.t - y.t);
    c[lado === "entrada" ? "transicao_entrada" : "transicao_saida"] = tipo;
    mudou(); desenharDireita();
    const inicio = inicioDoClipe(c);
    buscar(lado === "entrada" ? inicio : Math.max(inicio, inicio + L - d - 0.3));
    alternarTocar(true);
  }

  function secaoTransicoes(c) {
    // num vídeo por cima não há preto atrás: ele aparece e some sobre o vídeo principal
    const nomes = (lista) => (ehSobre(c) ? lista.map(([id, n]) => [id, id === "preto" ? n.split(" ")[0] : n]) : lista);
    const dur = h("select", { "aria-label": "Duração da transição", class: "caixa", style: { width: "auto" } },
      ...[[0.3, "0,3 s"], [0.5, "0,5 s"], [0.8, "0,8 s"], [1.2, "1,2 s"]].map(([v, n]) => h("option", { value: v, selected: v === (c.transicao_dur || 0.5) }, n)));
    dur.addEventListener("change", () => { c.transicao_dur = parseFloat(dur.value); mudou(); });
    const grupo = (lado, lista, atual) => h("div", { class: "linha" },
      ...[["nenhuma", "Nenhuma"], ...lista].map(([id, nome]) => h("button", { class: "pilula" + ((atual || "nenhuma") === id ? " ativa" : ""),
        onclick: () => aplicarTransicao(c, lado, id, parseFloat(dur.value)) }, nome)));
    return h("div", { class: "cartao coluna", style: { gap: "10px" } },
      h("strong", {}, "Transição do clipe"),
      h("span", { class: "apagado pequeno" }, "Cria os pontos de animação no começo ou no fim do clipe. Depois dá para ajustar cada ponto."),
      h("label", { class: "linha pequeno" }, "Duração", dur),
      h("span", { class: "campo" }, "Entrada"), grupo("entrada", nomes(TRANS_ENTRADA), c.transicao_entrada),
      h("span", { class: "campo" }, "Saída"), grupo("saida", nomes(TRANS_SAIDA), c.transicao_saida));
  }

  // marca ou apaga um ponto no elemento escolhido (botão ◆ da linha do tempo e tecla K)
  function alternarPonto() {
    const camada = camadaSel();
    const c = camada ? null : clipeSel();
    const alvo = camada ? alvoDaCamada(camada) : c ? alvoDoClipe(c) : null;
    if (!alvo) return avisar("Escolha um clipe, uma foto, um texto ou um GIF primeiro.");
    if (!alvo.dentro) return avisar("Ponha o cursor dentro do tempo do elemento escolhido.");
    const aqui = chaveAqui(alvo);
    if (aqui) { alvo.obj.chaves = alvo.obj.chaves.filter((k) => k !== aqui); avisar("Ponto apagado."); }
    else { marcarPonto(alvo); avisar("Ponto marcado. Mude o cursor de lugar e ajuste o elemento para criar o movimento."); }
    if (!camada) S.abaDir = "ajustar";
    mudou(); desenharDireita();
  }

  function ajustePadrao(a) {
    return a.modo !== "caber" && Math.abs((a.zoom ?? 1) - 1) < 1e-3 && !a.x && !a.y;
  }

  /* Encaixa a imagem na área (x, y, w, h) com o zoom, a posição, o giro, o espelho e a cor do clipe.
     Mesma conta de onefeed/render.py (_enquadrar e _orientar). */
  function desenharConteudo(ctx, el, sw, sh, a, x, y, w, hh, local, semFundo) {
    a = Object.assign({}, AJUSTE_PADRAO, a || {});
    if (a.chaves && a.chaves.length) a = E.ajusteNoTempo(a, local || 0);
    const cor = (a.brilho || a.contraste !== 1 || a.saturacao !== 1)
      ? `brightness(${(1 + (a.brilho || 0) * 1.4).toFixed(3)}) contrast(${a.contraste}) saturate(${a.saturacao})` : "none";
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, hh); ctx.clip();
    const girado = a.girar === 90 || a.girar === 270;
    const rw = girado ? sh : sw, rh = girado ? sw : sh;
    if (!semFundo && (!ajustePadrao(a) || girado || a.rot)) {
      // fundo desfocado onde a imagem não cobre
      ctx.save();
      ctx.filter = `blur(${Math.max(4, Math.round(w / 30))}px) brightness(0.85)`;
      ctx.translate(x + w / 2, y + hh / 2);
      if (a.espelhar) ctx.scale(-1, 1);
      ctx.rotate(a.girar * Math.PI / 180);
      const sb = Math.max(w / rw, hh / rh) * 1.1;
      ctx.drawImage(el, -sw * sb / 2, -sh * sb / 2, sw * sb, sh * sb);
      ctx.restore();
    }
    const base = a.modo === "caber" ? Math.min(w / rw, hh / rh) : Math.max(w / rw, hh / rh);
    const esc = base * (a.zoom || 1);
    ctx.filter = cor;
    ctx.translate(x + w / 2 + (a.x || 0) * w, y + hh / 2 + (a.y || 0) * hh);
    if (a.rot) ctx.rotate(a.rot * Math.PI / 180);   // giro livre (mesma ordem de onefeed/render.py)
    if (a.espelhar) ctx.scale(-1, 1);
    ctx.rotate(a.girar * Math.PI / 180);
    ctx.drawImage(el, -sw * esc / 2, -sh * esc / 2, sw * esc, sh * esc);
    ctx.restore();
  }

  /* Moldura com alças em volta da imagem do clipe escolhido (para aumentar, diminuir e mover na prévia). */
  function desenharAlcasClipe(ctx, seg, el, sw, sh, cw, ch, local) {
    if (S.tela !== "editar" || S.abaDir === "mascara" || S.ultimo !== "clipe" || seg.clipe.id !== S.sel || P.tocando) return;
    const [bx, by, bw, bh] = caixaDoConteudo(seg.clipe, cw, ch, local);
    const a = E.ajusteNoTempo(Object.assign({}, AJUSTE_PADRAO, seg.clipe.ajuste || {}), local);
    const girado = a.girar === 90 || a.girar === 270;
    const rw = girado ? sh : sw, rh = girado ? sw : sh;
    const esc = (a.modo === "caber" ? Math.min(bw / rw, bh / rh) : Math.max(bw / rw, bh / rh)) * (a.zoom || 1);
    const cx = bx + bw / 2 + (a.x || 0) * bw, cy = by + bh / 2 + (a.y || 0) * bh;
    const hw = rw * esc / 2, hh = rh * esc / 2, ang = (a.rot || 0) * Math.PI / 180;
    const cantos = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => [cx + x * Math.cos(ang) - y * Math.sin(ang), cy + x * Math.sin(ang) + y * Math.cos(ang)]);
    // alças sempre visíveis: nos cantos da parte da imagem que aparece na tela
    const xs = cantos.map((p) => p[0]), ys = cantos.map((p) => p[1]);
    const d = 10 * P.escala;
    const x0 = Math.max(Math.min(...xs), bx, 0) + d, x1 = Math.min(Math.max(...xs), bx + bw, cw) - d;
    const y0 = Math.max(Math.min(...ys), by, 0) + d, y1 = Math.min(Math.max(...ys), by + bh, ch) - d;
    ctx.save();
    ctx.strokeStyle = "#FFD54A"; ctx.lineWidth = 2 * P.escala; ctx.setLineDash([8 * P.escala, 6 * P.escala]);
    ctx.beginPath(); cantos.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke();
    ctx.setLineDash([]);
    const alcas = x1 > x0 && y1 > y0 ? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] : [];
    const t = 9 * P.escala;
    for (const [x, y] of alcas) {
      ctx.fillStyle = "#FFD54A"; ctx.fillRect(x - t, y - t, 2 * t, 2 * t);
      ctx.strokeStyle = "#14141B"; ctx.lineWidth = 1.5 * P.escala; ctx.strokeRect(x - t, y - t, 2 * t, 2 * t);
    }
    ctx.restore();
    P.alcasClipe = { alcas, centro: [cx, cy] };
  }

  /* Caixa da máscara (com os pontos de animação) no tempo local do clipe. */
  function caixaDaMascara(m, cw, ch, local) {
    const v = E.caixaNoTempo(m, local || 0);
    return [v.x * cw, v.y * ch, v.w * cw, v.h * ch];
  }
  const temForma = (m) => !!(m && m.forma && m.forma !== "nenhuma" && m.forma !== "pessoa");
  /* Área onde a imagem do clipe é encaixada: a caixa da máscara, ou a tela toda (sem máscara ou invertida). */
  function caixaDoConteudo(c, cw, ch, local) {
    if (ehSobre(c)) return [0, 0, cw, ch];   // a máscara de um vídeo por cima vai junto com a imagem dele
    const m = c.mascara || {};
    return temForma(m) && !m.inverter ? caixaDaMascara(m, cw, ch, local) : [0, 0, cw, ch];
  }
  function alvoDaMascara(c) {
    const ini = inicioDoClipe(c);
    return { obj: c.mascara, props: { x: 0.08, y: 0.3, w: 0.84, h: 0.4 }, local: P.tempo - ini, dentro: P.tempo >= ini - 0.001 && P.tempo <= fimDoClipe(c) + 0.001 };
  }

  // ---------- máscara, recorte do fundo e fundo (mesma conta de onefeed/render.py, renderizar_trecho_quadros) ----------
  const MP_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
  const MP_MODELO = "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";
  const REC = { telas: {}, imagens: {}, seg: null, estado: "", ts: 0, ultimo: null };

  function telaAux(nome, w, hh) {
    let t = REC.telas[nome];
    if (!t) t = REC.telas[nome] = document.createElement("canvas");
    w = Math.max(1, Math.round(w)); hh = Math.max(1, Math.round(hh));
    if (t.width !== w || t.height !== hh) { t.width = w; t.height = hh; }
    return t;
  }

  function imagemDeFundo(arquivo) {
    if (!arquivo) return null;
    const local = S.locais["fundo:" + arquivo] || S.locais[arquivo];
    if (!local || !local.url) return null;
    let img = REC.imagens[local.url];
    if (!img) { img = REC.imagens[local.url] = new Image(); img.onload = () => desenharQuadro(); img.src = local.url; }
    return img.complete && img.naturalWidth ? img : null;
  }

  function carregarFundoEnviado(arquivo) {
    const k = "fundo:" + arquivo;
    if (!arquivo || S.locais[k] || S.locais[arquivo]) return;
    S.locais[k] = { carregando: true };
    GH.baixarEnviado(`p/${S.ed.id}`, arquivo, MIME[extensao(arquivo)] || "image/jpeg").then((blob) => {
      S.locais[k] = blob ? { url: URL.createObjectURL(blob) } : { faltando: true };
      desenharQuadro();
    }).catch(() => { S.locais[k] = { faltando: true }; });
  }

  /* Desenha a forma (preenchida) da máscara na caixa (x, y, w, hh). */
  function preencherForma(ctx, m, x, y, w, hh, cw, escala) {
    const k = escala || cw / P.W;
    const suave = Math.max(0, m.suave || 0) * k;
    const mg = m.forma === "texto" ? 0 : suave;
    ctx.save();
    if (suave) ctx.filter = `blur(${(suave / 2).toFixed(2)}px)`;
    ctx.fillStyle = "#fff";
    const poligono = (pts) => { ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(x + px, y + py) : ctx.moveTo(x + px, y + py))); ctx.closePath(); ctx.fill(); };
    if (m.forma === "circulo") { ctx.beginPath(); ctx.ellipse(x + w / 2, y + hh / 2, Math.max(1, w / 2 - mg), Math.max(1, hh / 2 - mg), 0, 0, Math.PI * 2); ctx.fill(); }
    else if (m.forma === "estrela") poligono(E.pontosEstrela(w, hh));
    else if (m.forma === "coracao") poligono(E.pontosCoracao(w, hh));
    else if (m.forma === "losango") poligono(E.pontosLosango(w, hh));
    else if (m.forma === "texto") {
      const f = E.FONTES_TEXTO[m.fonte || "impacto"] || E.FONTES_TEXTO.impacto;
      const linhas = (m.texto || "TEXTO").toUpperCase().split("\n");
      ctx.font = `${f.peso} 100px "${f.css}", sans-serif`;
      const larg = Math.max(1, ...linhas.map((l) => ctx.measureText(l).width));
      const med = ctx.measureText("Hg");
      const alt1 = (med.fontBoundingBoxAscent || 80) + (med.fontBoundingBoxDescent || 20);
      const tam = Math.max(4, Math.floor(100 * Math.min(w * 0.9 / larg, hh * 0.9 / (alt1 * linhas.length))));
      ctx.font = `${f.peso} ${tam}px "${f.css}", sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const passo = alt1 * tam / 100;
      linhas.forEach((l, i) => ctx.fillText(l, x + w / 2, y + hh / 2 + (i - (linhas.length - 1) / 2) * passo));
    } else {
      ctx.beginPath();
      ctx.roundRect(x + mg, y + mg, Math.max(1, w - 2 * mg), Math.max(1, hh - 2 * mg), Math.min((m.raio || 0) * k, w / 2, hh / 2));
      ctx.fill();
    }
    ctx.restore();
  }

  function desenharFundoDoClipe(ctx, c, el, sw, sh, cw, ch) {
    const f = c.fundo || {};
    if (f.tipo === "cor") { ctx.fillStyle = f.cor || "#000000"; ctx.fillRect(0, 0, cw, ch); return; }
    if (f.tipo === "transparente") { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, cw, ch); return; }
    if (f.tipo === "imagem") {
      const img = imagemDeFundo(f.arquivo);
      if (img) { cobrir(ctx, img, img.naturalWidth, img.naturalHeight, 0, 0, cw, ch); return; }
      if (f.arquivo) carregarFundoEnviado(f.arquivo);
    }
    ctx.save();
    ctx.filter = `blur(${Math.round(cw / 40)}px) brightness(0.85)`;
    cobrir(ctx, el, sw, sh, -cw * 0.05, -ch * 0.05, cw * 1.1, ch * 1.1);
    ctx.restore();
  }

  function tiraVerde(lx, x, y, w, hh, recorte) {
    x = Math.max(0, Math.floor(x)); y = Math.max(0, Math.floor(y));
    w = Math.min(lx.canvas.width - x, Math.ceil(w)); hh = Math.min(lx.canvas.height - y, Math.ceil(hh));
    if (w < 1 || hh < 1) return;
    const img = lx.getImageData(x, y, w, hh), d = img.data;
    const chave = E.chaveVerde(recorte);
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const [a, r, g, b] = chave(d[i], d[i + 1], d[i + 2]);
      d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = Math.round(d[i + 3] * a);
    }
    lx.putImageData(img, x, y);
  }

  async function prepararRecorte() {
    if (REC.seg || REC.estado === "carregando") return;
    REC.estado = "carregando";
    try {
      const vision = await import(MP_URL + "/vision_bundle.mjs");
      const arquivos = await vision.FilesetResolver.forVisionTasks(MP_URL + "/wasm");
      REC.seg = await vision.ImageSegmenter.createFromOptions(arquivos, {
        baseOptions: { modelAssetPath: MP_MODELO, delegate: "CPU" }, runningMode: "VIDEO",
        outputConfidenceMasks: true, outputCategoryMask: false });
      REC.estado = "pronto";
    } catch (e) {
      console.warn("recorte inteligente:", e);
      REC.estado = "falhou";
    }
    desenharQuadro();
    if (S.abaDir === "mascara") desenharDireita();
  }

  /* Apaga o fundo da camada (só a pessoa fica), com o modelo do MediaPipe. */
  function recortePessoa(lx, x, y, w, hh, chave) {
    if (!REC.seg) { prepararRecorte(); return false; }
    const esc = Math.min(1, 256 / Math.max(w, hh));
    const pw = Math.max(8, Math.round(w * esc)), ph = Math.max(8, Math.round(hh * esc));
    let masc = REC.ultimo && REC.ultimo.chave === chave ? REC.ultimo.tela : null;
    if (!masc) {
      const peq = telaAux("pessoa-entrada", pw, ph);
      const px = peq.getContext("2d", { willReadFrequently: true });
      px.clearRect(0, 0, pw, ph);
      px.drawImage(lx.canvas, x, y, w, hh, 0, 0, pw, ph);
      REC.ts = Math.max(REC.ts + 1, performance.now());
      const res = REC.seg.segmentForVideo(peq, REC.ts);
      const ms = res.confidenceMasks || [];
      if (!ms.length) return false;
      const val = ms[0].getAsFloat32Array(), mw = ms[0].width, mh = ms[0].height, inv = ms.length > 1;
      masc = telaAux("pessoa-mascara", mw, mh);
      const mx = masc.getContext("2d");
      const im = mx.createImageData(mw, mh);
      for (let i = 0; i < val.length; i++) {
        const v = inv ? 1 - val[i] : val[i];
        im.data[i * 4 + 3] = Math.round(Math.max(0, Math.min(1, (v - 0.35) / 0.3)) * 255);
      }
      mx.putImageData(im, 0, 0);
      for (const m of ms) m.close();
      REC.ultimo = { chave, tela: masc };
    }
    lx.save();
    lx.globalCompositeOperation = "destination-in";
    lx.drawImage(masc, x, y, w, hh);
    lx.restore();
    return true;
  }

  /* Clipe com máscara, recorte ou fundo escolhido. */
  function desenharClipeMascarado(ctx, seg, el, sw, sh, cw, ch, local) {
    const c = seg.clipe, m = c.mascara || {}, rec = c.recorte || {};
    desenharFundoDoClipe(ctx, c, el, sw, sh, cw, ch);
    const [x, y, w, hh] = caixaDoConteudo(c, cw, ch, local);
    const L = telaAux("camada", cw, ch);
    const lx = L.getContext("2d", { willReadFrequently: true });
    lx.clearRect(0, 0, cw, ch);
    desenharConteudo(lx, el, sw, sh, c.ajuste, x, y, w, hh, local, true);
    if (rec.modo === "verde") tiraVerde(lx, x, y, w, hh, rec);
    else if (rec.modo === "inteligente") recortePessoa(lx, x, y, w, hh, `${c.id}:${(el.currentTime || 0).toFixed(3)}:${Math.round(x)},${Math.round(y)},${Math.round(w)},${Math.round(hh)}:${JSON.stringify(c.ajuste)}`);
    if (temForma(m)) {
      const [mx, my, mw, mh] = caixaDaMascara(m, cw, ch, local);
      const F = telaAux("forma", cw, ch), fx = F.getContext("2d");
      fx.clearRect(0, 0, cw, ch);
      preencherForma(fx, m, mx, my, mw, mh, cw);
      lx.save();
      lx.globalCompositeOperation = m.inverter ? "destination-out" : "destination-in";
      lx.drawImage(F, 0, 0);
      lx.restore();
    }
    ctx.drawImage(L, 0, 0);
    if (temForma(m) && m.forma === "moldura" && !m.inverter) {
      const raio = Math.min((m.raio || 0) * cw / P.W, w / 2, hh / 2);
      ctx.save(); ctx.strokeStyle = "#fff"; ctx.lineWidth = Math.max(3, Math.min(w, hh) * 0.012);
      ctx.beginPath(); ctx.roundRect(x, y, w, hh, raio); ctx.stroke(); ctx.restore();
    }
    if (temForma(m) && S.tela === "editar" && S.abaDir === "mascara" && c.id === S.sel && !P.tocando) {
      const [mx, my, mw, mh] = caixaDaMascara(m, cw, ch, local);
      ctx.save(); ctx.setLineDash([8, 6]); ctx.strokeStyle = "#C9A8E8"; ctx.lineWidth = 2;
      ctx.strokeRect(mx, my, mw, mh);
      ctx.setLineDash([]); ctx.fillStyle = "#C9A8E8";
      ctx.fillRect(mx + mw - 14, my + mh - 14, 14, 14);
      ctx.restore();
    }
  }

  // ---------- vídeos e fotos por cima (mesma conta de onefeed/render.py, renderizar_sobrepostos) ----------
  /* Onde a imagem de um vídeo por cima fica na tela: centro (cx, cy), tamanho (w, h) e giro em radianos. */
  function geometriaSobre(c, cw, ch, local) {
    const el = midiaDe(c);
    const sw = el && (el.videoWidth || el.naturalWidth), sh = el && (el.videoHeight || el.naturalHeight);
    if (!sw || !sh) return null;
    const a = E.ajusteNoTempo(Object.assign({}, AJUSTE_PADRAO, c.ajuste || {}), local);
    const girado = a.girar === 90 || a.girar === 270;
    const rw = girado ? sh : sw, rh = girado ? sw : sh;
    const esc = (a.modo === "caber" ? Math.min(cw / rw, ch / rh) : Math.max(cw / rw, ch / rh)) * Math.max(0.05, a.zoom || 1);
    return { el, a, girado, w: rw * esc, h: rh * esc, cx: cw / 2 + a.x * cw, cy: ch / 2 + a.y * ch, ang: (a.rot || 0) * Math.PI / 180 };
  }

  /* Ponto da tela (frações) -> ponto na área da máscara: a tela, ou a imagem do vídeo por cima. */
  function pontoNaMascara(c, fx, fy) {
    if (!ehSobre(c)) return [fx, fy];
    const g = geometriaSobre(c, P.canvas.width, P.canvas.height, P.tempo - inicioDoClipe(c));
    if (!g) return [fx, fy];
    const dx = fx * P.canvas.width - g.cx, dy = fy * P.canvas.height - g.cy, cs = Math.cos(-g.ang), sn = Math.sin(-g.ang);
    return [(dx * cs - dy * sn) / g.w + 0.5, (dx * sn + dy * cs) / g.h + 0.5];
  }

  function desenharSobreposto(ctx, c, cw, ch, local) {
    const g = geometriaSobre(c, cw, ch, local);
    if (!g) return;
    const { el, a } = g, m = c.mascara || {}, rec = c.recorte || {};
    const op = Math.max(0, Math.min(1, a.opacidade));
    const k = Math.min(1, 1600 / Math.max(g.w, g.h));
    const L = telaAux(rec.modo === "verde" ? "sobre-verde" : "sobre", Math.max(2, g.w * k), Math.max(2, g.h * k));
    const lw = L.width, lh = L.height;
    const lx = L.getContext("2d", { willReadFrequently: rec.modo === "verde" });
    lx.clearRect(0, 0, lw, lh);
    lx.save();
    if (a.brilho || a.contraste !== 1 || a.saturacao !== 1) lx.filter = `brightness(${(1 + (a.brilho || 0) * 1.4).toFixed(3)}) contrast(${a.contraste}) saturate(${a.saturacao})`;
    lx.translate(lw / 2, lh / 2);
    if (a.espelhar) lx.scale(-1, 1);
    lx.rotate(a.girar * Math.PI / 180);
    const [iw, ih] = g.girado ? [lh, lw] : [lw, lh];
    lx.drawImage(el, -iw / 2, -ih / 2, iw, ih);
    lx.restore();
    if (rec.modo === "verde") tiraVerde(lx, 0, 0, lw, lh, rec);
    else if (rec.modo === "inteligente") recortePessoa(lx, 0, 0, lw, lh, `${c.id}:${(el.currentTime || 0).toFixed(3)}:${lw}x${lh}:${JSON.stringify(c.ajuste)}`);
    const v = E.caixaNoTempo(m, local);
    if (temForma(m)) {
      const escala = Math.min(lw, lh) / 1080;
      const [mx, my, mw, mh] = [v.x * lw, v.y * lh, v.w * lw, v.h * lh];
      const F = telaAux("sobre-forma", lw, lh), fx = F.getContext("2d");
      fx.clearRect(0, 0, lw, lh);
      preencherForma(fx, m, mx, my, mw, mh, lw, escala);
      lx.save();
      lx.globalCompositeOperation = m.inverter ? "destination-out" : "destination-in";
      lx.drawImage(F, 0, 0);
      lx.restore();
      if (m.forma === "moldura" && !m.inverter) {
        const esp = Math.max(1, Math.min(mw, mh) * 0.02), raio = Math.max(0, Math.min((m.raio || 0) * escala, mw / 2, mh / 2) - esp / 2);
        lx.save(); lx.strokeStyle = "#fff"; lx.lineWidth = esp;
        lx.beginPath(); lx.roundRect(mx + esp / 2, my + esp / 2, Math.max(1, mw - esp), Math.max(1, mh - esp), raio); lx.stroke(); lx.restore();
      }
    }
    ctx.save();
    ctx.translate(g.cx, g.cy);
    if (g.ang) ctx.rotate(g.ang);
    ctx.globalAlpha = op;
    ctx.drawImage(L, -g.w / 2, -g.h / 2, g.w, g.h);
    if (temForma(m) && S.tela === "editar" && S.abaDir === "mascara" && c.id === S.sel && !P.tocando) {
      ctx.globalAlpha = 1;
      const x = (v.x - 0.5) * g.w, y = (v.y - 0.5) * g.h, w = v.w * g.w, hh = v.h * g.h;
      ctx.setLineDash([8, 6]); ctx.strokeStyle = "#C9A8E8"; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, hh);
      ctx.setLineDash([]); ctx.fillStyle = "#C9A8E8"; ctx.fillRect(x + w - 14, y + hh - 14, 14, 14);
    }
    ctx.restore();
  }

  function sobrepostosEm(t) { return P.sobre.filter((s) => t >= s.saida_ini && t < s.saida_fim).map((s) => s.clipe); }

  /* O ponto (px, py) do canvas cai em cima da imagem deste vídeo por cima? */
  function tocaSobre(c, px, py) {
    const g = geometriaSobre(c, P.canvas.width, P.canvas.height, P.tempo - inicioDoClipe(c));
    if (!g) return false;
    const dx = px - g.cx, dy = py - g.cy, cs = Math.cos(-g.ang), sn = Math.sin(-g.ang);
    return Math.abs(dx * cs - dy * sn) <= g.w / 2 && Math.abs(dx * sn + dy * cs) <= g.h / 2;
  }

  function desenharQuadro() {
    P.alcasClipe = null;
    let alcas = null;
    const ctx = P.ctx, cw = P.canvas.width, ch = P.canvas.height;
    ctx.fillStyle = "#1A1A24";
    ctx.fillRect(0, 0, cw, ch);
    const seg = P.segs[indiceEm(Math.min(P.tempo, Math.max(0, P.dur - 0.001)))];
    let aviso = "";
    if (!P.segs.length) aviso = "Adicione vídeos ou fotos para começar.";
    else if (seg) {
      const local = S.locais[seg.clipe.arquivo];
      const el = midia(seg.clipe.arquivo, seg.clipe.tipo);
      const pronto = el && (seg.clipe.tipo === "foto" ? el.complete && el.naturalWidth : el.readyState >= 2);
      if (!local || local.carregando) aviso = "Carregando o clipe…";
      else if (local.faltando) aviso = `O envio de "${seg.clipe.nome}" não terminou. Remova o clipe e adicione o arquivo de novo.`;
      else if (el && el.error) aviso = `Este navegador não consegue mostrar "${seg.clipe.nome}". O vídeo final sai normal.`;
      if (pronto) {
        if (P.cortando && P.mostrarOrigem) { /* a alça de corte já posicionou o vídeo */ }
        else if (!P.tocando && seg.clipe.tipo !== "foto") {
          const alvo = seg.ini + (P.tempo - seg.saida_ini) * seg.vel;
          if (!el.seeking && Math.abs(el.currentTime - alvo) > 0.08) el.currentTime = alvo;
        }
        const sw = el.videoWidth || el.naturalWidth, sh = el.videoHeight || el.naturalHeight;
        const m = seg.clipe.mascara || { forma: "nenhuma" };
        const localClipe = P.tempo - inicioDoClipe(seg.clipe);
        const simples = !temForma(m) && !((seg.clipe.recorte || {}).modo && seg.clipe.recorte.modo !== "nenhum")
          && (!(seg.clipe.fundo || {}).tipo || seg.clipe.fundo.tipo === "desfocado");
        if (simples) desenharConteudo(ctx, el, sw, sh, seg.clipe.ajuste, 0, 0, cw, ch, localClipe);
        else desenharClipeMascarado(ctx, seg, el, sw, sh, cw, ch, localClipe);
        alcas = () => desenharAlcasClipe(ctx, seg, el, sw, sh, cw, ch, localClipe);
        // opacidade do clipe (transições para o preto), igual a onefeed/render.py
        const aj = seg.clipe.ajuste || {};
        if ((aj.chaves && aj.chaves.length) || (aj.opacidade != null && aj.opacidade < 1)) {
          const op = E.ajusteNoTempo(aj, localClipe).opacidade;
          if (op < 0.999) { ctx.save(); ctx.fillStyle = `rgba(0,0,0,${(1 - Math.max(0, op)).toFixed(3)})`; ctx.fillRect(0, 0, cw, ch); ctx.restore(); }
        }
      }
    }
    if (P.segs.length) for (const c of sobrepostosEm(P.tempo)) {
      const el = midiaDe(c), pronto = el && (c.tipo === "foto" ? el.complete && el.naturalWidth : el.readyState >= 2);
      if (!pronto) continue;
      const local = P.tempo - inicioDoClipe(c);
      desenharSobreposto(ctx, c, cw, ch, local);
      if (c.id === S.sel) alcas = () => desenharAlcasClipe(ctx, { clipe: c }, el, el.videoWidth || el.naturalWidth, el.videoHeight || el.naturalHeight, cw, ch, local);
    }
    if (alcas) alcas();
    P.aviso.textContent = aviso;
    P.aviso.classList.toggle("oculto", !aviso);
    // barra e tempo
    const frac = P.dur ? P.tempo / P.dur : 0;
    P.barra.firstChild.style.width = (frac * 100).toFixed(2) + "%";
    P.barra.setAttribute("aria-valuemax", P.dur.toFixed(1));
    P.barra.setAttribute("aria-valuenow", P.tempo.toFixed(1));
    P.rotuloTempo.textContent = fmtCurto(P.tempo) + " / " + fmtCurto(P.dur);
    desenharTextos();
    if (UI.cursor && UI.cursor.isConnected && P.ppsTimeline) {
      UI.cursor.style.left = (P.tempo * P.ppsTimeline) + "px";
      if (P.tocando) seguirCursor(false);
    }
    desenharLegenda();
  }

  // ---------- textos sobre o vídeo (ferramenta Texto) ----------
  function textoSel() { return (S.ed.textos || []).find((x) => x.id === S.selTexto) || null; }

  /* Aparência de um texto; mesma conta de onefeed/legendas.py (estilos_textos). */
  function estiloDoTexto(el, x, escala) {
    const f = E.FONTES_TEXTO[x.fonte] || E.FONTES_TEXTO.negrito;
    const px = Math.min(P.W, P.H) * (x.tamanho || 80) / 1000 * escala;
    const fundo = x.fundo || "contorno", cf = x.cor_fundo || "#000000";
    const c = Math.max(1, px * 0.07);
    Object.assign(el.style, {
      fontFamily: `"${f.css}", sans-serif`, fontWeight: String(f.peso), fontSize: px + "px", color: x.cor || "#FFFFFF",
      lineHeight: String(f.linha || 1.3),
      textShadow: fundo === "contorno" ? [[c, 0], [-c, 0], [0, c], [0, -c], [c, c], [-c, -c], [c, -c], [-c, c]].map(([a, b]) => `${a}px ${b}px 0 ${cf}`).join(", ")
        : fundo === "sombra" ? "0 0.06em 0.14em rgba(0,0,0,.65)" : "none",
    });
    // caixa: uma por linha, como no vídeo final
    const span = el.firstChild;
    if (span && span.style) Object.assign(span.style, fundo === "caixa"
      ? { background: cf, padding: "0.1em 0.25em", boxDecorationBreak: "clone", webkitBoxDecorationBreak: "clone" }
      : { background: "transparent", padding: "0" });
  }

  function adesivoSel() { return (S.ed.adesivos || []).find((x) => x.id === S.selAdesivo) || null; }
  function camadaSel() { return textoSel() || adesivoSel(); }
  function selecionarCamada(tipo, id) {
    escolher(tipo, id);
    S.abaDir = tipo === "gif" ? "gif" : "texto";
    atualizarMidias(); desenharDireita(); desenharLinhaTempo();
  }

  /* Textos e GIFs por cima do vídeo, com efeitos e pontos de animação (mesma conta de onefeed/camadas.py). */
  function desenharTextos() {
    const camada = P.camadaTextos;
    if (!camada) return;
    const t = P.tempo;
    const itens = [...(S.ed.adesivos || []).map((x) => ["gif", x]), ...(S.ed.textos || []).map((x) => ["texto", x])]
      .filter(([tipo, x]) => t >= x.inicio && t < x.fim && (tipo === "gif" ? x.arquivo : (x.texto || "").trim()));
    const sel = S.selTexto || S.selAdesivo || "";
    const chave = [S.versao, P.largura, sel, S.tela, itens.map(([, x]) => x.id).join(",")].join("|");
    if (chave !== P.chaveTextos) {
      P.chaveTextos = chave;
      const escala = P.largura / P.W;
      camada.replaceChildren(...itens.map(([tipo, x]) => {
        const classe = "texto-sobre" + (tipo === "gif" ? " gif-sobre" : "") + (S.tela !== "editar" ? " estatico" : x.id === sel ? " sel" : "");
        let el;
        if (tipo === "gif") {
          const local = S.locais["gif:" + x.arquivo];
          el = h("div", { class: classe, "data-id": x.id, "data-tipo": "gif" },
            local && local.url ? h("img", { src: local.url, alt: "", draggable: "false", style: { width: (x.largura || 0.4) * P.largura + "px", display: "block" } })
              : h("span", { class: "pequeno" }, "carregando GIF…"));
        } else {
          el = h("div", { class: classe, "data-id": x.id, "data-tipo": "texto" }, h("span", {}, x.texto));
          estiloDoTexto(el, x, escala);
        }
        if (S.tela === "editar") {
          ligarArrastoCamada(el, tipo, x);
          if (x.id === sel) el.append(...alcasDaCamada(el, tipo, x));
        }
        return el;
      }));
    }
    for (const el of camada.children) {
      const lista = el.dataset.tipo === "gif" ? S.ed.adesivos : S.ed.textos;
      const x = (lista || []).find((y) => y.id === el.dataset.id);
      if (!x) continue;
      const e = E.estadoCamada(x, t);
      el.style.left = e.x * 100 + "%";
      el.style.top = e.y * 100 + "%";
      el.style.opacity = String(e.opacidade);
      el.style.transform = `translate(-50%, -50%) rotate(${e.rot}deg) scale(${e.escala})`;
      el.style.setProperty("--inv", String(1 / Math.max(0.05, e.escala)));
      if (el.dataset.tipo === "texto") {
        const texto = String(x.texto || "");
        const n = e.letras >= 1 ? texto.length : Math.floor(texto.length * e.letras);
        const parte = texto.slice(0, n);
        if (el.firstChild && el.firstChild.textContent !== parte) el.firstChild.textContent = parte;
      }
    }
  }

  /* Alças de um texto ou GIF escolhido: cantos aumentam ou diminuem, a bolinha de cima gira. */
  function alcasDaCamada(el, tipo, x) {
    const centro = () => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const cantos = ["nw", "ne", "se", "sw"].map((lado) => {
      const a = h("span", { class: "alca-obj c-" + lado, title: "Arraste para aumentar ou diminuir" });
      a.addEventListener("pointerdown", (ev) => {
        ev.stopPropagation(); ev.preventDefault();
        const alvo = alvoDaCamada(x), [cx, cy] = centro();
        const d0 = Math.max(4, Math.hypot(ev.clientX - cx, ev.clientY - cy)), e0 = valorAtual(alvo, "escala");
        a.setPointerCapture(ev.pointerId);
        a.onpointermove = (e2) => {
          const v = Math.max(0.1, Math.min(6, e0 * Math.hypot(e2.clientX - cx, e2.clientY - cy) / d0));
          definirAnimavel(alvo, "escala", Math.round(v * 1000) / 1000);
          if (UI.atualizarCamada) UI.atualizarCamada();
        };
        a.onpointerup = () => { a.onpointermove = null; mudou(); if ((x.chaves || []).length) desenharDireita(); };
      });
      return a;
    });
    const girar = h("span", { class: "alca-girar", title: "Arraste para girar" });
    girar.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation(); ev.preventDefault();
      const alvo = alvoDaCamada(x), [cx, cy] = centro();
      const ang0 = Math.atan2(ev.clientY - cy, ev.clientX - cx), r0 = valorAtual(alvo, "rot");
      girar.setPointerCapture(ev.pointerId);
      girar.onpointermove = (e2) => {
        let v = r0 + (Math.atan2(e2.clientY - cy, e2.clientX - cx) - ang0) * 180 / Math.PI;
        v = ((v + 540) % 360) - 180;
        for (const alvoAng of [-180, -90, 0, 90, 180]) if (Math.abs(v - alvoAng) < 4) v = alvoAng;  // gruda nos ângulos retos
        definirAnimavel(alvo, "rot", Math.round(v));
        if (UI.atualizarCamada) UI.atualizarCamada();
      };
      girar.onpointerup = () => { girar.onpointermove = null; mudou(); if ((x.chaves || []).length) desenharDireita(); };
    });
    el.addEventListener("wheel", (ev) => {
      ev.preventDefault();
      const alvo = alvoDaCamada(x);
      definirAnimavel(alvo, "escala", Math.round(Math.max(0.1, Math.min(6, valorAtual(alvo, "escala") * Math.exp(-ev.deltaY * 0.0015))) * 1000) / 1000);
      if (UI.atualizarCamada) UI.atualizarCamada();
      clearTimeout(el._roda); el._roda = setTimeout(() => mudou(), 400);
    }, { passive: false });
    return [...cantos, girar];
  }

  function ligarArrastoCamada(el, tipo, x) {
    el.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation(); ev.preventDefault();
      // sai do campo de texto: a tecla Delete passa a valer para o objeto, não para as letras
      const foco = document.activeElement;
      if (foco && foco !== document.body && foco.blur) foco.blur();
      if ((tipo === "texto" ? S.selTexto : S.selAdesivo) !== x.id) selecionarCamada(tipo, x.id);
      const caixa = P.camadaTextos.getBoundingClientRect();
      const alvo = alvoDaCamada(x);
      const x0 = ev.clientX, y0 = ev.clientY, a0 = { x: valorAtual(alvo, "x"), y: valorAtual(alvo, "y") };
      let moveu = false;
      // na janela, não no elemento: escolher o objeto redesenha o elemento no meio do arrasto
      const mover = (e2) => {
        if (e2.pointerId !== ev.pointerId) return;
        const dx = (e2.clientX - x0) / caixa.width, dy = (e2.clientY - y0) / caixa.height;
        if (Math.abs(dx) + Math.abs(dy) > 0.004) moveu = true;
        if (!moveu) return;
        definirAnimavel(alvo, "x", Math.round(Math.max(0.02, Math.min(0.98, a0.x + dx)) * 1000) / 1000);
        definirAnimavel(alvo, "y", Math.round(Math.max(0.02, Math.min(0.98, a0.y + dy)) * 1000) / 1000);
      };
      const soltar = (e2) => {
        if (e2.pointerId !== ev.pointerId) return;
        window.removeEventListener("pointermove", mover); window.removeEventListener("pointerup", soltar); window.removeEventListener("pointercancel", soltar);
        if (moveu) { mudou(); if ((x.chaves || []).length) desenharDireita(); }
      };
      window.addEventListener("pointermove", mover); window.addEventListener("pointerup", soltar); window.addEventListener("pointercancel", soltar);
    });
    if (tipo === "texto") el.addEventListener("dblclick", () => { const campo = document.getElementById("texto-campo"); if (campo) { campo.focus(); campo.select(); } });
  }

  function adicionarTexto() {
    const dur = E.duracaoTotal(S.ed, S.tr);
    const inicio = Math.round(Math.min(P.tempo, Math.max(0, dur - 0.5)) * 10) / 10;
    const x = { id: "t" + aleatorio(5), texto: "Seu texto aqui", inicio, fim: Math.round(Math.min(dur || inicio + 3, inicio + 3) * 10) / 10,
      x: 0.5, y: 0.4, fonte: "negrito", tamanho: 80, cor: "#FFFFFF", fundo: "contorno", cor_fundo: "#000000",
      entrada: "aparecer", saida: "nenhuma", continuo: "nenhum", escala: 1, rot: 0, opacidade: 1, chaves: [] };
    if (x.fim - x.inicio < 0.5) x.fim = x.inicio + 3;
    S.ed.textos.push(x);
    escolher("texto", x.id); S.abaDir = "texto";
    mudou(); desenharDireita(); atualizarMidias();
    buscar(inicio + 0.35);
    setTimeout(() => { const campo = document.getElementById("texto-campo"); if (campo) { campo.focus(); campo.select(); } }, 50);
  }

  function removerTexto(x) {
    S.ed.textos = S.ed.textos.filter((y) => y !== x);
    escolher(null);
    mudou(); desenharDireita();
    avisar("Texto apagado. Para trazer de volta, use Desfazer (Ctrl+Z).");
  }

  function duplicarTexto(x) {
    const novo = Object.assign(JSON.parse(JSON.stringify(x)), { id: "t" + aleatorio(5), y: Math.min(0.95, (x.y ?? 0.4) + 0.08) });
    S.ed.textos.push(novo);
    escolher("texto", novo.id); S.abaDir = "texto";
    mudou(); desenharDireita();
  }

  function estiloDaLegenda(el, escalaTexto) {
    const L = S.ed.legendas, est = E.ESTILOS[L.estilo] || E.ESTILOS.destaque;
    const tam = Math.min(P.W, P.H) * 0.085 * est.escala * (L.tamanho || 100) / 100 * (escalaTexto ?? P.largura / P.W);
    const c = est.contorno * (P.largura / P.W) * 1.2;
    Object.assign(el.style, {
      fontFamily: est.fonte + ", sans-serif", fontWeight: String(est.peso), fontSize: tam + "px",
      textTransform: est.caixaAlta ? "uppercase" : "none", color: "#fff",
      background: est.fundo || "transparent",
      textShadow: est.fundo ? "none" : [
        c ? `${c}px 0 0 #000, -${c}px 0 0 #000, 0 ${c}px 0 #000, 0 -${c}px 0 #000, ${c}px ${c}px 0 #000, -${c}px -${c}px 0 #000` : null,
        est.sombra ? `0 ${est.sombra * (P.largura / P.W)}px ${est.sombra * 2 * (P.largura / P.W)}px rgba(0,0,0,.8)` : null].filter(Boolean).join(", ") || "none",
    });
    return est;
  }

  /* Legenda da fala com destaque e animação; mesma conta de onefeed/camadas.py (Legenda). */
  function desenharLegenda() {
    const L = S.ed.legendas, t = P.tempo, anim = L.animacao || {};
    const bloco = L.ativa ? (P.blocos.find((b) => t >= b.i && t < b.f) || null) : null;
    const e = bloco ? E.estadoLegenda(bloco, t, anim) : null;
    const el = P.legenda;
    const [alin, margem] = E.POSICOES[L.posicao] || E.POSICOES.embaixo;
    const chave = [S.versao, P.largura, bloco ? bloco.i : "-", e ? e.ativa : -1, e ? e.visiveis : 0].join("|");
    if (chave !== P.chaveLegenda) {
      P.chaveLegenda = chave;
      el.replaceChildren();
      P.legAtiva = null;
      if (!bloco) return;
      el.style.top = el.style.bottom = "";
      if (alin === 2) el.style.bottom = (margem * P.altura) + "px";
      else if (alin === 8) el.style.top = (margem * P.altura) + "px";
      else el.style.top = "50%";
      const span = h("span", { class: "bloco" });
      estiloDaLegenda(span);
      const destaque = anim.destaque || "cor";
      bloco.palavras.forEach((w, n) => {
        if (n) span.append(" ");
        const pal = h("span", { class: "pal" }, w.t);
        if (n >= e.visiveis) pal.style.visibility = "hidden";
        if (n === e.ativa && destaque !== "nenhum") {
          if (destaque === "caixa") Object.assign(pal.style, { background: L.cor, color: "#14141B", textShadow: "none", padding: "0.08em 0.15em", margin: "0 -0.15em", borderRadius: "0.2em" });
          else pal.style.color = L.cor;
          P.legAtiva = pal;
        }
        span.append(pal);
      });
      el.append(span);
    }
    if (!e) return;
    const ef = e.efeito;
    el.style.opacity = String(ef.op);
    el.style.transform = `${alin === 5 ? "translateY(-50%) " : ""}translate(${ef.dx * P.largura}px, ${ef.dy * P.altura}px) rotate(${ef.rot}deg) scale(${ef.esc})`;
    if (P.legAtiva) P.legAtiva.style.transform = e.pulo !== 1 ? `scale(${e.pulo})` : "";
  }

  // arrastar e redimensionar a máscara na prévia
  function ligarArrastoMascara(canvas) {
    const clipeNaPrevia = () => {
      const c = clipeSel();
      if (!c) return null;
      if (ehSobre(c)) return sobrepostosEm(P.tempo).includes(c) ? c : null;
      const seg = P.segs[indiceEm(P.tempo)];
      return seg && seg.clipe.id === c.id ? c : null;
    };
    const escolherNaPrevia = (c, aba) => {
      if (S.sel === c.id && S.abaDir === aba) return;
      escolher("clipe", c.id); S.abaDir = aba;
      atualizarMidias(); desenharDireita(); desenharLinhaTempo();
    };
    const zoomMin = (alvo) => (S.ed.sobrepostos.some((x) => x.ajuste === alvo.obj) ? 0.1 : 0.3);
    const caixaConteudo = (c) => caixaDoConteudo(c, 1, 1, P.tempo - inicioDoClipe(c));
    const ponteiros = new Map();
    canvas.addEventListener("pointerdown", (ev) => {
      const foco = document.activeElement;
      if (foco && foco !== document.body && foco.blur) foco.blur();
      const r = canvas.getBoundingClientRect();
      const k = canvas.width / r.width;
      const px = (ev.clientX - r.left) * k, py = (ev.clientY - r.top) * k;
      const alca = P.alcasClipe && P.alcasClipe.alcas.find(([x, y]) => Math.abs(px - x) < 16 * P.escala && Math.abs(py - y) < 16 * P.escala);
      // o que está embaixo do dedo: o vídeo por cima que estiver mais na frente, ou o clipe da faixa Vídeo
      const seg = P.segs[indiceEm(P.tempo)];
      const deCima = sobrepostosEm(P.tempo).reverse().find((x) => tocaSobre(x, px, py)) || (seg && seg.clipe);
      const atual = clipeNaPrevia();
      if (S.abaDir !== "mascara") {
        if (!deCima) return;
        // com um vídeo por cima já escolhido, o arrasto é dele mesmo que outro o cubra (um toque sem arrastar troca)
        const segura = atual && (alca || (ehSobre(atual) && tocaSobre(atual, px, py)));
        const c = segura ? atual : deCima;
        escolherNaPrevia(c, S.abaDir === "corte" && S.sel === c.id ? "corte" : "ajustar");
        P.trocarPara = segura && !alca && deCima !== c ? { c: deCima, x: ev.clientX, y: ev.clientY } : null;
        const alvo = alvoDoClipe(c);
        ponteiros.set(ev.pointerId, [ev.clientX, ev.clientY]);
        canvas.setPointerCapture(ev.pointerId);
        ev.preventDefault();
        if (ponteiros.size === 2) {  // pinça (dois dedos): aumentar ou diminuir
          const [p1, p2] = [...ponteiros.values()];
          P.arrasto = { pinca: true, d0: Math.hypot(p1[0] - p2[0], p1[1] - p2[1]), z0: valorAtual(alvo, "zoom"), alvo };
          return;
        }
        if (alca) {
          const [cx, cy] = P.alcasClipe.centro;
          P.arrasto = { zoomAlca: true, centro: [cx / k + r.left, cy / k + r.top], d0: Math.max(4, Math.hypot(px - cx, py - cy) / k), z0: valorAtual(alvo, "zoom"), alvo };
          return;
        }
        P.arrasto = { ajuste: true, px: (ev.clientX - r.left) / r.width, py: (ev.clientY - r.top) / r.height, a0: { x: valorAtual(alvo, "x"), y: valorAtual(alvo, "y") }, alvo, caixa: caixaConteudo(c) };
        return;
      }
      if (!atual || !temForma(atual.mascara)) { if (deCima) escolherNaPrevia(deCima, "mascara"); return; }
      const c = atual, m = c.mascara;
      const [mx, my] = pontoNaMascara(c, px / canvas.width, py / canvas.height);
      const v = E.caixaNoTempo(m, P.tempo - inicioDoClipe(c));
      const [bx, by, bw, bh] = [v.x, v.y, v.w, v.h];
      if (mx < bx - 0.02 || mx > bx + bw + 0.02 || my < by - 0.02 || my > by + bh + 0.02) return;
      const canto = mx > bx + bw - 0.06 && my > by + bh - (ehSobre(c) ? 0.06 : 0.04);
      P.arrasto = { canto, px: mx, py: my, m0: v, mascara: alvoDaMascara(c) };
      canvas.setPointerCapture(ev.pointerId);
      ev.preventDefault();
    });
    canvas.addEventListener("pointermove", (ev) => {
      if (!P.arrasto) return;
      const c = clipeSel();
      if (!c) return;
      const r = canvas.getBoundingClientRect();
      let fx = (ev.clientX - r.left) / r.width, fy = (ev.clientY - r.top) / r.height;
      if (P.arrasto.mascara) [fx, fy] = pontoNaMascara(c, fx, fy);
      const dx = fx - P.arrasto.px, dy = fy - P.arrasto.py;
      if (P.arrasto.pinca || P.arrasto.zoomAlca) {
        let fator;
        if (P.arrasto.pinca) {
          ponteiros.set(ev.pointerId, [ev.clientX, ev.clientY]);
          if (ponteiros.size < 2) return;
          const [p1, p2] = [...ponteiros.values()];
          fator = Math.hypot(p1[0] - p2[0], p1[1] - p2[1]) / Math.max(4, P.arrasto.d0);
        } else {
          fator = Math.hypot(ev.clientX - P.arrasto.centro[0], ev.clientY - P.arrasto.centro[1]) / P.arrasto.d0;
        }
        definirAnimavel(P.arrasto.alvo, "zoom", Math.round(Math.max(zoomMin(P.arrasto.alvo), Math.min(4, P.arrasto.z0 * fator)) * 1000) / 1000);
        if (UI.atualizarAjuste) UI.atualizarAjuste();
        return;
      }
      if (P.arrasto.ajuste) {
        if (ponteiros.size > 1) return;
        const [, , bw, bh] = P.arrasto.caixa;
        definirAnimavel(P.arrasto.alvo, "x", Math.round(Math.max(-1.5, Math.min(1.5, P.arrasto.a0.x + dx / bw)) * 1000) / 1000);
        definirAnimavel(P.arrasto.alvo, "y", Math.round(Math.max(-1.5, Math.min(1.5, P.arrasto.a0.y + dy / bh)) * 1000) / 1000);
        if (UI.atualizarAjuste) UI.atualizarAjuste();
        return;
      }
      const m0 = P.arrasto.m0, m = c.mascara, alvoM = P.arrasto.mascara;
      const lim = (v, a, b) => Math.max(a, Math.min(b, v));
      const por = (k, v) => definirAnimavel(alvoM, k, Math.round(v * 1000) / 1000);
      if (m.forma === "faixa") {
        if (P.arrasto.canto) por("h", lim(m0.h + dy, 0.05, 1.5));
        else por("y", lim(m0.y + dy, -0.5, 1));
      } else if (P.arrasto.canto) {
        por("w", lim(m0.w + dx, 0.05, 2)); por("h", lim(m0.h + dy, 0.03, 2));
      } else {
        por("x", lim(m0.x + dx, -1, 1)); por("y", lim(m0.y + dy, -1, 1));
      }
    });
    const soltar = (ev) => {
      ponteiros.delete(ev.pointerId);
      const troca = P.trocarPara; P.trocarPara = null;
      if (troca && Math.hypot(ev.clientX - troca.x, ev.clientY - troca.y) < 4) { P.arrasto = null; escolherNaPrevia(troca.c, "ajustar"); return; }
      if (P.arrasto && (ponteiros.size === 0 || !P.arrasto.pinca)) { const tinhaPontos = P.arrasto.alvo && (P.arrasto.alvo.obj.chaves || []).length; P.arrasto = null; mudou(); if (tinhaPontos) desenharDireita(); }
    };
    let timerRoda = null;
    canvas.addEventListener("wheel", (ev) => {
      if (S.abaDir === "mascara" || S.ultimo !== "clipe") return;
      const c = clipeNaPrevia();
      if (!c) return;
      ev.preventDefault();
      const alvo = alvoDoClipe(c);
      const z = valorAtual(alvo, "zoom") * Math.exp(-ev.deltaY * 0.0015);
      definirAnimavel(alvo, "zoom", Math.round(Math.max(zoomMin(alvo), Math.min(4, z)) * 1000) / 1000);
      if (UI.atualizarAjuste) UI.atualizarAjuste();
      clearTimeout(timerRoda);
      timerRoda = setTimeout(() => mudou(), 400);
    }, { passive: false });
    canvas.addEventListener("pointerup", soltar);
    canvas.addEventListener("pointercancel", soltar);
  }

  document.addEventListener("keydown", (ev) => {
    if (!S.ed || !P.canvas || !P.canvas.isConnected) return;
    const alvo = ev.target;
    const digitando = alvo && ((alvo.tagName === "INPUT" && !["range", "checkbox", "color", "button"].includes(alvo.type)) || alvo.tagName === "TEXTAREA" || alvo.tagName === "SELECT" || alvo.isContentEditable);
    const mod = ev.ctrlKey || ev.metaKey;
    if (mod && !digitando && (ev.key === "z" || ev.key === "Z")) { ev.preventDefault(); voltarHistorico(ev.shiftKey ? "refazer" : "desfazer"); return; }
    if (mod && !digitando && (ev.key === "y" || ev.key === "Y")) { ev.preventDefault(); voltarHistorico("refazer"); return; }
    if (digitando || mod || ev.altKey) return;
    if (ev.code === "Space" && !(alvo && alvo.tagName === "BUTTON")) { ev.preventDefault(); alternarTocar(); return; }
    if (S.tela !== "editar") return;
    const c = clipeSel(), escolhido = objetoSel();
    if (ev.key === "ArrowRight" || ev.key === "ArrowLeft") {
      if (alvo && alvo.getAttribute && (alvo.getAttribute("role") === "slider" || alvo.type === "range")) return;
      ev.preventDefault();
      buscar(P.tempo + (ev.key === "ArrowRight" ? 1 : -1) * (ev.shiftKey ? 1 : 1 / 30));
    } else if (ev.key === "Delete" || ev.key === "Backspace") { ev.preventDefault(); removerObjeto(escolhido); }
    else if (ev.key === "Escape" && escolhido) limparEscolha();
    else if (ev.key === "t" || ev.key === "T") { ev.preventDefault(); adicionarTexto(); }
    else if (ev.key === "k" || ev.key === "K") { ev.preventDefault(); alternarPonto(); }
    else if ((ev.key === "s" || ev.key === "S") && c) { ev.preventDefault(); dividirNoCursor(c); }
    else if (ev.key === "+" || ev.key === "=") mudarZoom(1.5);
    else if (ev.key === "-") mudarZoom(1 / 1.5);
  });
  let timerTamanho;
  window.addEventListener("resize", () => {
    clearTimeout(timerTamanho);
    timerTamanho = setTimeout(() => { if (S.ed && S.tela === "editar" && UI.centro && UI.centro.isConnected) { desenharCentro(); if (!S.zoomT) desenharLinhaTempo(); } }, 250);
  });

  // ======================================================================
  // TELA 1: EDITOR
  // ======================================================================
  // clipe da faixa Vídeo ou vídeo por cima
  function clipeSel() { return S.ed.clipes.find((c) => c.id === S.sel) || S.ed.sobrepostos.find((c) => c.id === S.sel) || null; }

  function telaEditor() {
    const entrada = h("input", { type: "file", accept: "video/*,image/*", multiple: true, class: "oculto",
      onchange: (ev) => { adicionarArquivos([...ev.target.files]); ev.target.value = ""; } });
    UI.entrada = entrada;
    UI.entradaSobre = h("input", { type: "file", accept: "video/*,image/*", multiple: true, class: "oculto", "data-sobre": "1",
      onchange: (ev) => { adicionarArquivos([...ev.target.files], { sobre: true }); ev.target.value = ""; } });
    UI.esq = h("aside", { class: "lateral esq", "aria-label": "Mídia" });
    UI.dir = h("aside", { class: "lateral dir", "aria-label": "Ajustes" });
    UI.centro = h("main", { class: "centro" });
    UI.linhaTempo = h("section", { class: "linha-tempo", "aria-label": "Linha do tempo" });
    UI.editor = h("div", { class: "editor" }, UI.esq, UI.centro, UI.dir);
    montar(topoProjeto("editar"), UI.editor, UI.linhaTempo, entrada, UI.entradaSobre);
    desenharEsquerda();
    desenharDireita();
    desenharLinhaTempo();
    desenharCentro();
    let assinatura = "";
    P.aoMudarTempo = () => {
      if (UI.atualizarAjuste) UI.atualizarAjuste();
      if (UI.atualizarCamada) UI.atualizarCamada();
      // redesenha o painel quando o cursor entra ou sai de um ponto de animação
      const c = S.abaDir === "ajustar" ? clipeSel() : null, x = S.abaDir === "texto" || S.abaDir === "gif" ? camadaSel() : null;
      const alvo = c ? alvoDoClipe(c) : x ? alvoDaCamada(x) : null;
      const nova = alvo ? [S.abaDir, (chaveAqui(alvo) || {}).t, alvo.dentro].join("|") : "";
      if (nova !== assinatura) {
        assinatura = nova;
        const foco = document.activeElement;
        const digitando = foco && UI.dir && UI.dir.contains(foco) && (foco.tagName === "TEXTAREA" || (foco.tagName === "INPUT" && foco.type !== "range"));
        if (alvo && !digitando && !P.tocando) desenharDireita();
      }
    };
    // soltar arquivos em qualquer lugar da tela
    const app = document.getElementById("app");
    app.ondragover = (ev) => { if ([...(ev.dataTransfer.types || [])].includes("Files")) ev.preventDefault(); };
    app.ondrop = (ev) => { if (ev.dataTransfer.files.length) { ev.preventDefault(); adicionarArquivos([...ev.dataTransfer.files]); } };
  }

  function abrirTelaCheia() {
    const [W, H] = E.tamanho(S.ed);
    const largura = Math.round(Math.max(200, Math.min(window.innerWidth - 80, (window.innerHeight - 90) * W / H)));
    const fechar = () => {
      document.removeEventListener("keydown", tecla, true);
      camada.remove();
      if (S.tela === "editar" && UI.centro && UI.centro.isConnected) desenharCentro();
    };
    const tecla = (ev) => { if (ev.key === "Escape") { ev.stopPropagation(); fechar(); } };
    const camada = h("div", { class: "tela-cheia", role: "dialog", "aria-label": "Prévia em tela cheia" },
      criarPrevia({ largura }),
      h("button", { class: "btn", onclick: fechar }, "Sair da tela cheia (Esc)"));
    document.body.append(camada);
    document.addEventListener("keydown", tecla, true);
    buscar(P.tempo);
  }

  function larguraDisponivel() {
    const [W, H] = E.tamanho(S.ed);
    const alturaLivre = window.innerHeight - 57 - Math.max(210, UI.linhaTempo ? UI.linhaTempo.offsetHeight : 240) - 100;
    const larguraLivre = (UI.centro && UI.centro.clientWidth ? UI.centro.clientWidth : 480) - 48;
    return Math.round(Math.max(180, Math.min(larguraLivre, alturaLivre * W / H)));
  }

  function desenharCentro() {
    const palco = criarPrevia({ mascaraArrastavel: true, largura: larguraDisponivel() });
    const formatos = h("div", { class: "linha", style: { justifyContent: "center" } }, ...[["9:16", "Vertical 9:16"], ["1:1", "Quadrado 1:1"], ["16:9", "Horizontal 16:9"]].map(([f, nome]) =>
      h("button", { class: "pilula" + (S.ed.formato === f ? " ativa" : ""), "aria-pressed": String(S.ed.formato === f), onclick: () => { S.ed.formato = f; mudou(); desenharCentro(); } }, nome)));
    formatos.append(h("button", { class: "pilula", title: "Ver a prévia em tela cheia (Esc para sair)", onclick: abrirTelaCheia }, icone("ampliar", 14), " Tela cheia"));
    UI.centro.replaceChildren(palco, formatos);
    buscar(P.tempo);
  }

  // ---------- esquerda: clipes e músicas ----------
  function desenharEsquerda() {
    const abas = h("div", { class: "abas", role: "tablist" }, ...[["clipes", "Clipes"], ["musicas", "Músicas"]].map(([id, nome]) =>
      h("button", { role: "tab", "aria-selected": String(S.abaEsq === id), class: S.abaEsq === id ? "ativa" : "", onclick: () => { S.abaEsq = id; desenharEsquerda(); } }, nome)));
    UI.midias = null;
    if (S.abaEsq === "musicas") {
      UI.esq.replaceChildren(abas, painelMusicas());
      return;
    }
    UI.midias = h("div", { class: "midias" });
    UI.esq.replaceChildren(abas,
      h("button", { class: "btn tracejado", onclick: () => UI.entrada.click() }, icone("mais"), "Adicionar vídeos ou fotos"),
      h("button", { class: "btn", title: "Fica por cima do vídeo principal, a partir do cursor", onclick: () => UI.entradaSobre.click() }, icone("sobrepor", 16), "Sobrepor vídeo ou foto"),
      h("span", { class: "apagado pequeno" }, "Ou arraste os arquivos para cá. Mude a ordem arrastando na linha do tempo."),
      UI.midias);
    atualizarMidias();
  }

  function atualizarMidias() {
    if (!UI.midias || !UI.midias.isConnected) return;
    const segs = E.segmentos(S.ed, S.tr);
    const sobre = E.segmentosSobrepostos(S.ed);
    UI.midias.replaceChildren(...[...S.ed.clipes, ...S.ed.sobrepostos].map((c) => {
      const local = S.locais[c.arquivo] || {};
      const env = S.envios[c.arquivo] || {};
      let mini;
      if (local.url) mini = c.tipo === "foto" ? h("img", { src: local.url, alt: "" }) : h("video", { src: local.url + "#t=0.5", muted: true, preload: "metadata", playsinline: true });
      const dur = (ehSobre(c) ? sobre : segs).filter((s) => s.clipe.id === c.id).reduce((a, s) => a + s.saida_fim - s.saida_ini, 0);
      const estado = env.erro ? h("span", { class: "dur", style: { background: "#5A2E2E" }, title: env.erro }, "falhou")
        : local.carregando ? h("span", { class: "dur" }, "carregando") : h("span", { class: "dur" }, fmtCurto(dur));
      return h("button", { class: "midia" + (c.id === S.sel ? " sel" : ""), onclick: () => selecionar(c.id, true), title: c.nome },
        h("div", { class: "mini" }, mini, env.progresso != null && !env.ok && !env.erro ? h("div", { class: "envio" }, h("span", { style: { width: Math.round(env.progresso * 100) + "%" } })) : null, estado),
        h("span", { class: "nome" }, ehSobre(c) ? "Por cima · " + c.nome : c.nome));
    }));
  }

  function selecionar(id, irPara) {
    escolher("clipe", id);
    if (S.abaDir === "texto" || S.abaDir === "gif") S.abaDir = "corte";
    if (irPara) {
      const seg = [...E.segmentos(S.ed, S.tr), ...E.segmentosSobrepostos(S.ed)].find((s) => s.clipe.id === id);
      if (seg) buscar(seg.saida_ini + 0.01);
    }
    atualizarMidias();
    desenharDireita();
    desenharLinhaTempo();
  }

  function duracaoDoVideo(url) {
    return new Promise((ok, falha) => {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.onloadedmetadata = () => ok(v.duration);
      v.onerror = () => falha(new Error("formato que o navegador não lê"));
      v.src = url;
    });
  }

  /* Põe um clipe na faixa Sobrepor a partir de "entra" (ou do cursor). O fim é cortado no fim do vídeo principal. */
  function porPorCima(c, entra) {
    const total = E.duracaoTotal(S.ed, S.tr);
    let t = entra == null ? P.tempo : entra;
    if (t > total - 0.5) t = 0;
    c.entra = Math.round(Math.max(0, t) * 100) / 100;
    const cabe = total - c.entra;
    if (c.tipo === "foto") c.duracao = Math.round(Math.max(0.5, Math.min(c.duracao || E.FOTO_PADRAO, cabe)) * 100) / 100;
    else c.fim = Math.round(Math.max(c.inicio + 0.2, Math.min(c.fim, c.inicio + cabe * (c.velocidade || 1))) * 100) / 100;
    c.remover_silencios = false;
    delete c.fundo;
    S.ed.sobrepostos.push(c);
    escolher("clipe", c.id); S.abaDir = "ajustar";
  }

  // tira um clipe da faixa Vídeo e põe por cima dos outros
  function sobreporClipe(c, entra) {
    if (S.ed.clipes.length < 2) return avisar("Este é o único clipe da faixa Vídeo. Adicione outro para ficar embaixo.");
    S.ed.clipes = S.ed.clipes.filter((x) => x !== c);
    c.mascara = { forma: "nenhuma", x: 0.08, y: 0.3, w: 0.84, h: 0.4, raio: 40, suave: 6 };
    Object.assign(c.ajuste, { modo: "caber", zoom: 0.6, x: 0, y: 0, rot: 0, opacidade: 1, chaves: [] });
    delete c.transicao_entrada; delete c.transicao_saida;
    porPorCima(c, entra);
    mudou(); atualizarMidias(); desenharDireita(); buscar(c.entra + 0.05);
    avisar("Agora ele fica por cima. Na prévia, arraste para mudar o lugar e puxe os cantos para o tamanho.", 6000);
  }

  function levarParaFaixaVideo(c) {
    S.ed.sobrepostos = S.ed.sobrepostos.filter((x) => x !== c);
    c.mascara = { forma: "nenhuma", x: 0.08, y: 0.3, w: 0.84, h: 0.4, raio: 40, suave: 6 };
    Object.assign(c.ajuste, { modo: "preencher", zoom: 1, x: 0, y: 0, rot: 0, opacidade: 1, chaves: [] });
    delete c.transicao_entrada; delete c.transicao_saida; delete c.entra;
    S.ed.clipes.push(c);
    selecionar(c.id, false); mudou(); selecionar(c.id, true);
  }

  async function adicionarArquivos(arquivos, opcoes = {}) {
    let adicionados = 0, sobre = !!opcoes.sobre;
    if (sobre && !S.ed.clipes.length) { sobre = false; avisar("A faixa Vídeo está vazia: o arquivo foi para ela. O próximo já pode ficar por cima.", 6000); }
    const cursor = opcoes.entra == null ? P.tempo : opcoes.entra;
    for (const f of arquivos) {
      const tipo = f.type.startsWith("image/") ? "foto" : f.type.startsWith("video/") || /\.(mp4|mov|m4v|webm)$/i.test(f.name) ? "video" : null;
      if (!tipo) { avisar(`"${f.name}" não é vídeo nem foto.`); continue; }
      const id = "c" + aleatorio(5);
      const ext = extensao(f.name) || (tipo === "foto" ? "jpg" : "mp4");
      const arquivo = `${id}.${ext}`;
      const url = URL.createObjectURL(f);
      let duracao = E.FOTO_PADRAO;
      if (tipo === "video") {
        try { duracao = Math.round((await duracaoDoVideo(url)) * 1000) / 1000; }
        catch (e) {
          URL.revokeObjectURL(url);
          avisar(`Não consegui ler "${f.name}" (${e.message}). Tente exportar como MP4 (H.264).`, 8000);
          continue;
        }
        if (!Number.isFinite(duracao) || duracao <= 0) { avisar(`"${f.name}" parece vazio.`); continue; }
      }
      const nome = f.name.replace(/\.[^.]+$/, "").slice(0, 40) || (tipo === "foto" ? "Foto" : "Vídeo");
      const clipe = { id, arquivo, tipo, nome, duracao, inicio: 0, fim: duracao, velocidade: 1, remover_silencios: false,
        mascara: { forma: "nenhuma", x: 0.08, y: 0.3, w: 0.84, h: 0.4, raio: 40, suave: 6 },
        ajuste: Object.assign({}, AJUSTE_PADRAO, sobre ? { modo: "caber", zoom: 0.6 } : {}), volume: 100 };
      S.locais[arquivo] = { url };
      if (sobre) porPorCima(clipe, cursor);
      else {
        S.ed.clipes.push(clipe);
        if (!objetoSel()) escolher("clipe", id);
      }
      enviar(`p/${S.ed.id}/${arquivo}`, f, arquivo);
      adicionados++;
    }
    if (!adicionados) return;
    if (S.ed.titulo === "Novo vídeo" && S.ed.clipes.length) {
      // título provisório a partir do primeiro arquivo; o dono troca no topo
    }
    mudou();
    S.abaEsq = "clipes";
    desenharEsquerda(); desenharDireita(); desenharLinhaTempo();
    if (sobre) buscar(clipeSel().entra + 0.05); else buscar(P.tempo);
  }

  // ---------- músicas ----------
  function painelMusicas() {
    const caixa = h("div", { class: "coluna" });
    const resultados = h("div", { class: "coluna", style: { gap: "8px" } });
    const busca = h("input", { class: "caixa", type: "search", placeholder: "Buscar (em inglês funciona melhor)", "aria-label": "Buscar música" });
    const ouvir = { el: null, id: null };

    async function procurar(q) {
      resultados.replaceChildren(h("span", { class: "apagado pequeno" }, "Procurando…"));
      try {
        const u = new URL("https://api.openverse.org/v1/audio/");
        u.search = new URLSearchParams({ q, category: "music", license: "cc0,by", page_size: "12", mature: "false" }).toString();
        const r = await fetch(u, { cache: "no-store" });
        if (!r.ok) throw new Error("HTTP " + r.status);
        const d = await r.json();
        S.musicas = (d.results || []).filter((m) => m.url);
        desenharResultados();
      } catch (e) {
        resultados.replaceChildren(h("div", { class: "alerta aviso pequeno" }, "A busca de músicas grátis não respondeu agora. Tente de novo ou envie uma música sua."));
      }
    }
    function tocarAmostra(url, id, botao) {
      if (ouvir.el) { ouvir.el.pause(); if (ouvir.id === id) { ouvir.el = null; ouvir.id = null; botao.replaceChildren(icone("tocar", 14)); return; } }
      ouvir.el = new Audio(url); ouvir.id = id;
      ouvir.el.volume = 0.6;
      ouvir.el.play().catch(() => avisar("Não consegui tocar esta música."));
      resultados.querySelectorAll("[data-amostra]").forEach((b) => b.replaceChildren(icone("tocar", 14)));
      botao.replaceChildren(icone("pausar", 14));
    }
    function desenharResultados() {
      if (!S.musicas || !S.musicas.length) { resultados.replaceChildren(h("span", { class: "apagado pequeno" }, "Nada encontrado. Tente outra palavra.")); return; }
      resultados.replaceChildren(...S.musicas.map((m) => {
        const tocar = h("button", { class: "btn", "data-amostra": "1", "aria-label": "Ouvir " + (m.title || "música"), style: { padding: "8px", minHeight: "36px" } }, icone("tocar", 14));
        tocar.onclick = () => tocarAmostra(m.url, m.id, tocar);
        const lic = (m.license || "").toUpperCase();
        return h("div", { class: "musica" },
          tocar,
          h("div", { class: "info" }, h("span", { style: { fontWeight: 600 } }, m.title || "Sem nome"),
            h("span", { class: "apagado pequeno" }, `${m.creator || "autor desconhecido"} · ${m.duration ? fmtCurto(m.duration / 1000) : "?"} · CC ${lic}`)),
          h("button", { class: "btn vazado", style: { padding: "8px 10px" }, onclick: () => {
            if (ouvir.el) ouvir.el.pause();
            S.ed.audio.trilha = Object.assign({ volume: 60, abaixar_na_fala: true }, keep(S.ed.audio.trilha), {
              fonte: "openverse", id: m.id, url: m.url, titulo: m.title || "Música", autor: m.creator || "",
              licenca: (m.license || "").toLowerCase(), licenca_versao: m.license_version || "", licenca_url: m.license_url || "",
              pagina: m.foreign_landing_url || "" });
            mudou();
            avisar("Música escolhida: " + (m.title || ""));
            S.abaDir = "audio"; desenharDireita();
          } }, "Usar"));
      }));
    }
    const keep = (t) => (t ? { volume: t.volume, abaixar_na_fala: t.abaixar_na_fala } : {});

    // minhas músicas (enviadas)
    const minhas = h("div", { class: "coluna", style: { gap: "8px" } }, h("span", { class: "apagado pequeno" }, "Carregando…"));
    const entradaMusica = h("input", { type: "file", accept: "audio/*", class: "oculto", onchange: async (ev) => {
      const f = ev.target.files[0]; ev.target.value = "";
      if (!f) return;
      const nome = `${slug(f.name.replace(/\.[^.]+$/, ""))}-${aleatorio(3)}.${extensao(f.name) || "mp3"}`;
      S.locais["musica:" + nome] = { url: URL.createObjectURL(f) };
      S.ed.audio.trilha = Object.assign({ volume: 60, abaixar_na_fala: true }, keep(S.ed.audio.trilha), { fonte: "envio", arquivo: nome, titulo: f.name.replace(/\.[^.]+$/, ""), autor: "", licenca: "" });
      enviar(`musicas/${nome}`, f, "musica:" + nome);
      mudou();
      S.abaDir = "audio"; desenharDireita(); carregarMinhas();
    } });
    async function carregarMinhas() {
      try {
        const nomes = await GH.listarEnviados("musicas");
        if (!nomes.length) { minhas.replaceChildren(h("span", { class: "apagado pequeno" }, "Nenhuma ainda.")); return; }
        minhas.replaceChildren(...nomes.map((n) => h("div", { class: "musica" },
          h("div", { class: "ic" }, icone("musica", 16, "#F0A65A")),
          h("div", { class: "info" }, h("span", {}, n.replace(/-[a-z0-9]{3}\.[a-z0-9]+$/, ""))),
          h("button", { class: "btn vazado", style: { padding: "8px 10px" }, onclick: () => {
            S.ed.audio.trilha = Object.assign({ volume: 60, abaixar_na_fala: true }, keep(S.ed.audio.trilha), { fonte: "envio", arquivo: n, titulo: n.replace(/-[a-z0-9]{3}\.[a-z0-9]+$/, ""), autor: "", licenca: "" });
            mudou(); carregarMusicaEnviada(); S.abaDir = "audio"; desenharDireita();
          } }, "Usar"))));
      } catch (e) { minhas.replaceChildren(h("span", { class: "apagado pequeno" }, "Não consegui listar.")); }
    }

    busca.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && busca.value.trim()) procurar(busca.value.trim()); });
    caixa.append(
      h("h2", {}, "Músicas grátis"),
      h("span", { class: "apagado pequeno" }, "Só músicas que podem ser usadas em vídeo comercial (licenças CC0 e CC BY, do Openverse). Quando a licença pede, o crédito entra sozinho na legenda do post."),
      busca,
      h("div", { class: "linha" }, ...BUSCAS_MUSICA.map(([nome, q]) => h("button", { class: "pilula", onclick: () => { busca.value = q; procurar(q); } }, nome))),
      resultados,
      h("h2", { style: { marginTop: "8px" } }, "Minhas músicas"),
      h("button", { class: "btn", onclick: () => entradaMusica.click() }, "Enviar uma música minha"),
      h("span", { class: "apagado pequeno" }, "Use só músicas que você tem direito de usar."),
      minhas, entradaMusica);
    if (S.musicas) desenharResultados(); else procurar("chill");
    carregarMinhas();
    return caixa;
  }

  async function carregarMusicaEnviada() {
    const tr = S.ed.audio.trilha;
    if (!tr || tr.fonte !== "envio" || S.locais["musica:" + tr.arquivo]) return;
    S.locais["musica:" + tr.arquivo] = { carregando: true };
    try {
      const blob = await GH.baixarEnviado("musicas", tr.arquivo, MIME[extensao(tr.arquivo)]);
      S.locais["musica:" + tr.arquivo] = blob ? { url: URL.createObjectURL(blob) } : { faltando: true };
    } catch (e) { S.locais["musica:" + tr.arquivo] = { faltando: true }; }
  }

  // ---------- direita: corte, áudio, máscara, capa ----------
  function desenharDireita() {
    if (!UI.dir || !UI.dir.isConnected) return;
    const abas = h("div", { class: "abas", role: "tablist" }, ...[["corte", "Corte"], ["ajustar", "Ajustar"], ["texto", "Texto"], ["gif", "GIF"], ["audio", "Áudio"], ["mascara", "Máscara"], ["capa", "Capa"]].map(([id, nome]) =>
      h("button", { role: "tab", "aria-selected": String(S.abaDir === id), class: S.abaDir === id ? "ativa" : "", onclick: () => { S.abaDir = id; desenharDireita(); } }, nome)));
    let corpo;
    UI.atualizarAjuste = null; UI.atualizarCamada = null;
    if (S.abaDir === "audio") corpo = painelAudio();
    else if (S.abaDir === "ajustar") corpo = painelAjustar();
    else if (S.abaDir === "texto") corpo = painelTexto();
    else if (S.abaDir === "gif") corpo = painelGif();
    else if (S.abaDir === "mascara") corpo = painelMascara();
    else if (S.abaDir === "capa") corpo = painelCapa();
    else corpo = painelCorte();
    UI.dir.replaceChildren(abas, corpo);
  }

  function semClipe() {
    const o = objetoSel();
    if (o) return h("div", { class: "apagado" }, `O que está escolhido é um ${o.nome}. Para usar esta aba, clique num clipe na linha do tempo.`);
    return h("div", { class: "apagado" }, S.ed.clipes.length ? "Escolha um clipe na linha do tempo." : "Adicione um vídeo ou uma foto para começar.");
  }

  function campoTempo(rotulo, valor, aoMudar) {
    const inp = h("input", { value: fmt(valor), inputmode: "decimal", "aria-label": rotulo });
    inp.addEventListener("change", () => {
      const v = lerTempo(inp.value);
      if (Number.isFinite(v)) aoMudar(v);
      else inp.value = fmt(valor);
    });
    return h("label", { class: "campo" }, rotulo, inp);
  }

  function painelCorte() {
    const c = clipeSel();
    if (!c) return semClipe();
    const sobre = ehSobre(c), lista = sobre ? S.ed.sobrepostos : S.ed.clipes;
    const pos = lista.indexOf(c);
    const nome = h("input", { value: c.nome, maxlength: "40", oninput: (ev) => { c.nome = ev.target.value; mudou(); atualizarMidias(); } });
    const partes = [h("label", { class: "campo" }, "Nome do clipe", nome)];
    if (sobre) partes.push(h("div", { class: "linha", style: { alignItems: "flex-end", flexWrap: "nowrap" } },
      campoTempo("Aparece no vídeo em", c.entra, (v) => { c.entra = Math.max(0, v); mudou(); desenharDireita(); }),
      h("button", { class: "btn", title: "Usar a posição atual da prévia", onclick: () => { c.entra = Math.round(P.tempo * 10) / 10; mudou(); desenharDireita(); } }, "Aqui")));
    if (c.tipo === "foto") {
      partes.push(campoTempo("Quanto tempo a foto aparece", c.duracao, (v) => { c.duracao = Math.max(0.5, Math.min(30, v)); mudou(); desenharDireita(); }));
    } else {
      const origemAtual = () => { const o = E.ondeEsta(pedacosDe(c), P.tempo); return o ? o.origem : null; };
      partes.push(
        h("div", { class: "linha", style: { alignItems: "flex-end", flexWrap: "nowrap" } },
          campoTempo("Começa em", c.inicio, (v) => { c.inicio = Math.max(0, Math.min(v, c.fim - 0.2)); mudou(); desenharDireita(); }),
          h("button", { class: "btn", title: "Usar a posição atual da prévia", onclick: () => { const o = origemAtual(); if (o == null) return avisar("Ponha a prévia dentro deste clipe."); c.inicio = Math.round(o * 10) / 10; mudou(); desenharDireita(); } }, "Aqui")),
        h("div", { class: "linha", style: { alignItems: "flex-end", flexWrap: "nowrap" } },
          campoTempo("Termina em", c.fim, (v) => { c.fim = Math.min(c.duracao, Math.max(v, c.inicio + 0.2)); mudou(); desenharDireita(); }),
          h("button", { class: "btn", title: "Usar a posição atual da prévia", onclick: () => { const o = origemAtual(); if (o == null) return avisar("Ponha a prévia dentro deste clipe."); c.fim = Math.round(o * 10) / 10; mudou(); desenharDireita(); } }, "Aqui")),
        h("span", { class: "apagado pequeno" }, `O arquivo tem ${fmt(c.duracao)}.`),
        h("label", { class: "campo" }, "Velocidade",
          h("select", { onchange: (ev) => { c.velocidade = parseFloat(ev.target.value); mudou(); } },
            ...[0.5, 0.75, 1, 1.25, 1.5, 2].map((v) => h("option", { value: v, selected: Math.abs((c.velocidade || 1) - v) < 0.01 }, v === 1 ? "Normal" : String(v).replace(".", ",") + "×")))),
        deslizante("Volume deste clipe", c.volume ?? 100, 0, 200, 5, (v) => { c.volume = v; if (P.ativo && !sobre) P.ativo.volume = Math.min(1, (S.ed.audio.original ?? 100) / 100 * v / 100); }, "%"),
        sobre ? null : h("label", { class: "marcar" }, h("input", { type: "checkbox", checked: !!c.remover_silencios, onchange: (ev) => {
          c.remover_silencios = ev.target.checked; mudou();
          if (ev.target.checked && !(S.tr && S.tr.clipes && S.tr.clipes[c.id])) avisar("Os silêncios são cortados depois que a fala for detectada (tela Legendas ou ao montar o vídeo).", 6000);
        } }), "Cortar os silêncios entre as falas"),
        h("button", { class: "btn", onclick: () => dividirNoCursor(c) }, "Dividir no ponto da prévia"));
    }
    partes.push(
      h("div", { class: "linha" },
        h("button", { class: "btn", disabled: pos === 0, onclick: () => moverClipe(c, -1), "aria-label": sobre ? "Pôr mais atrás" : "Mover para antes" }, sobre ? "Mais atrás" : [icone("setaE", 16), "Antes"]),
        h("button", { class: "btn", disabled: pos === lista.length - 1, onclick: () => moverClipe(c, 1), "aria-label": sobre ? "Pôr mais na frente" : "Mover para depois" }, sobre ? "Mais na frente" : ["Depois", icone("setaD", 16)]),
        h("button", { class: "btn perigo", onclick: () => removerClipe(c) }, icone("lixo", 16), "Remover")),
      sobre ? h("button", { class: "btn", onclick: () => levarParaFaixaVideo(c) }, "Levar para a faixa Vídeo")
        : h("button", { class: "btn", disabled: S.ed.clipes.length < 2, onclick: () => sobreporClipe(c) }, icone("sobrepor", 16), "Pôr por cima dos outros"));
    return h("div", { class: "coluna" }, h("h2", {}, (sobre ? "Por cima: " : "Clipe: ") + c.nome), ...partes);
  }

  /* Pedaços deste clipe no vídeo final (faixa Vídeo ou vídeo por cima). */
  function pedacosDe(c) {
    return ehSobre(c) ? E.segmentosSobrepostos({ sobrepostos: [c] }) : E.segmentos(S.ed, S.tr).filter((s) => s.clipe.id === c.id);
  }

  function moverClipe(c, delta) {
    const lista = ehSobre(c) ? S.ed.sobrepostos : S.ed.clipes;
    const i = lista.indexOf(c), j = i + delta;
    if (j < 0 || j >= lista.length) return;
    lista.splice(i, 1); lista.splice(j, 0, c);
    mudou(); desenharDireita(); atualizarMidias();
  }

  function removerClipe(c) {
    if (ehSobre(c)) S.ed.sobrepostos = S.ed.sobrepostos.filter((x) => x !== c);
    else S.ed.clipes = S.ed.clipes.filter((x) => x !== c);
    escolher(null);   // nada fica escolhido: outro Delete não apaga mais nada
    mudou(); desenharDireita(); atualizarMidias(); buscar(Math.min(P.tempo, E.duracaoTotal(S.ed, S.tr)));
    avisar(`"${c.nome}" removido. Para trazer de volta, use Desfazer (Ctrl+Z).`);
  }

  function dividirNoCursor(c) {
    const o = E.ondeEsta(pedacosDe(c), P.tempo);
    if (!o) return avisar("Ponha a prévia dentro deste clipe, no ponto onde quer dividir.");
    const ponto = Math.round(o.origem * 100) / 100;
    const foto = c.tipo === "foto", minimo = foto ? 0.5 : 0.2;
    if (ponto - (foto ? 0 : c.inicio) < minimo || (foto ? c.duracao : c.fim) - ponto < minimo) return avisar("Muito perto da ponta do clipe.");
    const novo = JSON.parse(JSON.stringify(c));
    novo.id = "c" + aleatorio(5);
    novo.nome = c.nome.replace(/ \(\d+\)$/, "") + " (2)";
    if (foto) { novo.duracao = Math.round((c.duracao - ponto) * 100) / 100; c.duracao = ponto; }
    else { novo.inicio = ponto; c.fim = ponto; }
    const lista = ehSobre(c) ? S.ed.sobrepostos : S.ed.clipes;
    if (ehSobre(c)) {
      const passou = P.tempo - c.entra;
      novo.entra = Math.round(P.tempo * 100) / 100;
      for (const k of [...(novo.ajuste.chaves || []), ...(novo.mascara.chaves || [])]) k.t = Math.round((k.t - passou) * 100) / 100;
    }
    lista.splice(lista.indexOf(c) + 1, 0, novo);
    if (S.tr && S.tr.clipes && S.tr.clipes[c.id]) S.tr.clipes[novo.id] = S.tr.clipes[c.id];
    // as correções de legenda continuam valendo: a chave é por clipe, então copia
    const corr = S.ed.legendas.correcoes;
    for (const k of Object.keys(corr)) if (k.startsWith(c.id + ":")) corr[novo.id + k.slice(c.id.length)] = corr[k];
    escolher("clipe", novo.id);
    mudou(); desenharDireita(); atualizarMidias();
  }

  function deslizante(rotulo, valor, min, max, passo, aoMudar, sufixo) {
    const saida = h("span", { class: "apagado" }, valor + (sufixo || ""));
    const inp = h("input", { type: "range", min, max, step: passo || 1, value: valor, "aria-label": rotulo,
      oninput: (ev) => { saida.textContent = ev.target.value + (sufixo || ""); aoMudar(parseFloat(ev.target.value)); } });
    inp.addEventListener("change", () => mudou());
    return h("label", { class: "campo" }, h("span", { class: "linha", style: { justifyContent: "space-between" } }, rotulo, saida), inp);
  }

  function painelAjustar() {
    const c = clipeSel();
    if (!c) return semClipe();
    const a = c.ajuste;
    const alvo = () => alvoDoClipe(c);
    const controles = [];
    const animaveis = new Set(["zoom", "x", "y", "rot", "opacidade"]);
    const ler = (chave) => (animaveis.has(chave) ? valorAtual(alvo(), chave) : a[chave]);
    const linha = (rotulo, chave, min, max, passo, mult, mostrar) => {
      const saida = h("span", { class: "apagado" });
      const inp = h("input", { type: "range", min, max, step: passo, "aria-label": rotulo,
        oninput: (ev) => {
          const v = parseFloat(ev.target.value) / mult;
          if (animaveis.has(chave)) definirAnimavel(alvo(), chave, v); else a[chave] = v;
          saida.textContent = mostrar(v);
        },
        onchange: () => { mudou(); if (animaveis.has(chave) && (a.chaves || []).length) desenharDireita(); } });
      controles.push(() => { const v = ler(chave); inp.value = String(Math.round(v * mult)); saida.textContent = mostrar(v); });
      return h("label", { class: "campo" }, h("span", { class: "linha", style: { justifyContent: "space-between" } },
        animaveis.has(chave) ? h("span", { class: "linha", style: { gap: "6px" } }, rotulo, (a.chaves || []).length ? icone("losango", 11, "#FFD54A") : null) : rotulo, saida), inp);
    };
    const pct = (v) => Math.round(v * 100) + "%";
    const sinal = (v) => (v > 0 ? "+" : "") + Math.round(v * 100);
    const graus = (v) => Math.round(v) + "°";
    const corpo = [
      h("h2", {}, "Ajustar: " + c.nome),
      h("span", { class: "apagado pequeno" }, "Na prévia: arraste a imagem para mover e use a rodinha do mouse para ampliar."),
      h("div", { class: "linha" }, ...[["preencher", "Preencher a tela"], ["caber", "Mostrar inteira"]].map(([id, nome]) =>
        h("button", { class: "pilula" + (a.modo === id ? " ativa" : ""), "aria-pressed": String(a.modo === id), onclick: () => { a.modo = id; mudou(); desenharDireita(); } }, nome))),
      linha(ehSobre(c) ? "Tamanho" : "Zoom", "zoom", ehSobre(c) ? 10 : 30, 400, 1, 100, pct),
      linha("Posição na horizontal", "x", -100, 100, 1, 100, sinal),
      linha("Posição na vertical", "y", -100, 100, 1, 100, sinal),
      linha("Rotação", "rot", -180, 180, 1, 1, graus),
      linha("Opacidade", "opacidade", 0, 100, 1, 100, pct),
      secaoPontos(alvo(), inicioDoClipe(c), "o clipe"),
      secaoTransicoes(c),
      h("div", { class: "linha" },
        h("button", { class: "btn", onclick: () => { a.girar = (a.girar + 270) % 360; mudou(); desenharDireita(); } }, "↺ 90°"),
        h("button", { class: "btn", onclick: () => { a.girar = (a.girar + 90) % 360; mudou(); desenharDireita(); } }, "90° ↻"),
        h("button", { class: "btn" + (a.espelhar ? " principal" : ""), "aria-pressed": String(!!a.espelhar), onclick: () => { a.espelhar = !a.espelhar; mudou(); desenharDireita(); } }, "Espelhar")),
      h("button", { class: "btn", onclick: () => { Object.assign(a, { zoom: 1, x: 0, y: 0, rot: 0, opacidade: 1, chaves: [] }); mudou(); desenharDireita(); } }, "Voltar ao normal (sem zoom, giro e animação)"),
      h("h2", { style: { marginTop: "8px" } }, "Cor"),
      linha("Brilho", "brilho", -40, 40, 1, 100, sinal),
      linha("Contraste", "contraste", 50, 180, 1, 100, pct),
      linha("Saturação", "saturacao", 0, 200, 1, 100, pct),
      h("div", { class: "linha" },
        h("button", { class: "btn", onclick: () => { Object.assign(a, { brilho: 0, contraste: 1, saturacao: 1 }); mudou(); desenharDireita(); } }, "Cor original"),
        h("button", { class: "btn", onclick: () => {
          for (const o of S.ed.clipes) if (o !== c) Object.assign(o.ajuste, { brilho: a.brilho, contraste: a.contraste, saturacao: a.saturacao });
          mudou(); avisar("Cor aplicada em todos os clipes.");
        } }, "Usar esta cor em todos")),
    ];
    UI.atualizarAjuste = () => controles.forEach((f) => f());
    UI.atualizarAjuste();
    return h("div", { class: "coluna" }, ...corpo);
  }

  function painelTexto() {
    const x = textoSel();
    const lista = S.ed.textos || [];
    if (!x) {
      return h("div", { class: "coluna" },
        h("h2", {}, "Texto"),
        h("span", { class: "apagado pequeno" }, "Escreva títulos, preços, chamadas e o que mais quiser por cima do vídeo. Cada texto tem o seu tempo na faixa Textos da linha do tempo."),
        h("button", { class: "btn principal", onclick: adicionarTexto }, icone("mais", 16, "#fff"), "Adicionar texto"),
        lista.length ? h("div", { class: "coluna", style: { gap: "6px" } }, h("span", { class: "apagado pequeno" }, "Textos deste vídeo:"),
          ...lista.map((y) => h("button", { class: "btn", style: { justifyContent: "flex-start", textAlign: "left" },
            onclick: () => { selecionarCamada("texto", y.id); buscar(y.inicio + 0.35); } },
            `${fmt(y.inicio)} · ${(y.texto || "").split("\n")[0].slice(0, 30) || "(vazio)"}`))) : null);
    }
    const opcoes = (lista2, atual, aoEscolher, rotular) => h("div", { class: "linha" }, ...lista2.map(([id, nome]) =>
      h("button", { class: "pilula" + (atual === id ? " ativa" : ""), "aria-pressed": String(atual === id), onclick: () => aoEscolher(id) }, rotular ? rotular(id, nome) : nome)));
    const cores = (atual, aoEscolher, rotulo) => h("div", { class: "cores" },
      ...["#FFFFFF", "#000000", "#FFD54A", "#FF7AB6", "#5FD3A0", "#2F63B8", "#83599F"].map((c) =>
        h("button", { "aria-label": rotulo + " " + c, class: (atual || "").toUpperCase() === c ? "ativa" : "", style: { background: c, borderColor: (atual || "").toUpperCase() === c ? "#C9A8E8" : "#3A3A48" }, onclick: () => aoEscolher(c) })),
      h("input", { type: "color", value: atual || "#FFFFFF", "aria-label": rotulo + ": outra cor", style: { width: "36px", height: "32px", border: 0, background: "none" }, onchange: (ev) => aoEscolher(ev.target.value.toUpperCase()) }));
    const mudar = (campo, valor) => { x[campo] = valor; mudou(); desenharDireita(); };
    const campoTexto = h("textarea", { id: "texto-campo", rows: "3", maxlength: "300", value: x.texto || "", "aria-label": "Texto",
      oninput: (ev) => { x.texto = ev.target.value; S.versao++; }, onchange: () => mudou() });
    const fontes = h("div", { class: "fontes-texto" }, ...Object.entries(E.FONTES_TEXTO).map(([id, f]) =>
      h("button", { class: x.fonte === id ? "ativa" : "", "aria-pressed": String(x.fonte === id), onclick: () => mudar("fonte", id) },
        h("span", { style: { fontFamily: `"${f.css}", sans-serif`, fontWeight: String(f.peso), fontSize: "20px" } }, "Aa"),
        h("span", { class: "pequeno apagado" }, f.nome))));
    return h("div", { class: "coluna" },
      h("div", { class: "linha", style: { justifyContent: "space-between" } }, h("h2", {}, "Texto"),
        h("button", { class: "btn vazado", style: { padding: "6px 10px", minHeight: "32px" }, onclick: limparEscolha }, "Ver todos")),
      h("label", { class: "campo" }, "Escreva (Enter pula linha)", campoTexto),
      h("span", { class: "apagado pequeno" }, "Na prévia, arraste o texto para mudar o lugar."),
      h("span", { class: "campo" }, "Fonte"), fontes,
      deslizante("Tamanho", x.tamanho || 80, 20, 250, 2, (v) => { x.tamanho = v; S.versao++; }, ""),
      h("span", { class: "campo" }, "Cor da letra"), cores(x.cor, (c) => mudar("cor", c), "Cor da letra"),
      h("span", { class: "campo" }, "Fundo"),
      opcoes([["nenhum", "Nenhum"], ["contorno", "Contorno"], ["caixa", "Caixa"], ["sombra", "Sombra"]], x.fundo || "contorno", (v) => mudar("fundo", v)),
      (x.fundo === "contorno" || x.fundo === "caixa" || !x.fundo) ? cores(x.cor_fundo || "#000000", (c) => mudar("cor_fundo", c), x.fundo === "caixa" ? "Cor da caixa" : "Cor do contorno") : null,
      ...painelEfeitos(x, "o texto", true),
      h("div", { class: "linha", style: { alignItems: "flex-end", flexWrap: "nowrap" } },
        campoTempo("Aparece em", x.inicio, (v) => { x.inicio = Math.max(0, Math.min(v, x.fim - 0.2)); mudou(); desenharDireita(); }),
        h("button", { class: "btn", title: "Usar a posição atual da prévia", onclick: () => { x.inicio = Math.round(Math.min(P.tempo, x.fim - 0.2) * 10) / 10; mudou(); desenharDireita(); } }, "Aqui")),
      h("div", { class: "linha", style: { alignItems: "flex-end", flexWrap: "nowrap" } },
        campoTempo("Some em", x.fim, (v) => { x.fim = Math.max(v, x.inicio + 0.2); mudou(); desenharDireita(); }),
        h("button", { class: "btn", title: "Usar a posição atual da prévia", onclick: () => { x.fim = Math.round(Math.max(P.tempo, x.inicio + 0.2) * 10) / 10; mudou(); desenharDireita(); } }, "Aqui")),
      h("div", { class: "linha" },
        h("button", { class: "btn", onclick: () => { x.x = 0.5; mudou(); } }, "Centralizar"),
        h("button", { class: "btn", onclick: () => duplicarTexto(x) }, icone("copiar", 16), "Duplicar"),
        h("button", { class: "btn perigo", onclick: () => removerTexto(x) }, icone("lixo", 16), "Apagar")),
      h("button", { class: "btn", onclick: adicionarTexto }, icone("mais", 16), "Adicionar outro texto"));
  }

  const ENTRADAS = [["nenhuma", "Nenhuma"], ["aparecer", "Aparecer"], ["subir", "Subir"], ["descer", "Descer"], ["esquerda", "Da esquerda"], ["direita", "Da direita"], ["pop", "Pop"], ["zoom", "Zoom"], ["maquina", "Máquina de escrever"]];
  const SAIDAS = [["nenhuma", "Nenhuma"], ["sumir", "Sumir"], ["subir", "Subir"], ["descer", "Descer"], ["encolher", "Encolher"]];
  const CONTINUOS = [["nenhum", "Nenhum"], ["pulsar", "Pulsar"], ["balancar", "Balançar"], ["flutuar", "Flutuar"]];

  /* Efeitos (entrada, saída, contínuo), escala/giro/transparência animáveis e pontos de animação de uma camada. */
  function painelEfeitos(x, nome, ehTexto) {
    const legado = { aparecer: "aparecer", subir: "subir", pop: "pop", nenhuma: "nenhuma" };
    const entrada = x.entrada || legado[x.animacao || ""] || "aparecer";
    const testar = (onde) => { buscar(onde); if (!P.tocando) alternarTocar(true); };
    const pilulas = (lista, atual, aoEscolher) => h("div", { class: "linha" }, ...lista.filter(([id]) => ehTexto || id !== "maquina").map(([id, n]) =>
      h("button", { class: "pilula" + (atual === id ? " ativa" : ""), "aria-pressed": String(atual === id), onclick: () => aoEscolher(id) }, n)));
    const alvo = () => alvoDaCamada(x);
    const controles = [];
    const animavel = (rotulo, prop, min, max, passo, mult, mostrar) => {
      const saida = h("span", { class: "apagado" });
      const inp = h("input", { type: "range", min, max, step: passo, "aria-label": rotulo,
        oninput: (ev) => { const v = parseFloat(ev.target.value) / mult; definirAnimavel(alvo(), prop, v); S.versao++; saida.textContent = mostrar(v); },
        onchange: () => { mudou(); if ((x.chaves || []).length) desenharDireita(); } });
      controles.push(() => { const v = valorAtual(alvo(), prop); inp.value = String(Math.round(v * mult)); saida.textContent = mostrar(v); });
      return h("label", { class: "campo" }, h("span", { class: "linha", style: { justifyContent: "space-between" } },
        h("span", { class: "linha", style: { gap: "6px" } }, rotulo, (x.chaves || []).length ? icone("losango", 11, "#FFD54A") : null), saida), inp);
    };
    const partes = [
      h("span", { class: "campo" }, "Efeito de entrada"),
      pilulas(ENTRADAS, entrada, (v) => { x.entrada = v; delete x.animacao; mudou(); desenharDireita(); testar(x.inicio + 0.01); }),
      h("span", { class: "campo" }, "Efeito de saída"),
      pilulas(SAIDAS, x.saida || "nenhuma", (v) => { x.saida = v; mudou(); desenharDireita(); testar(Math.max(x.inicio, x.fim - 1)); }),
      h("span", { class: "campo" }, "Efeito contínuo (enquanto aparece)"),
      pilulas(CONTINUOS, x.continuo || "nenhum", (v) => { x.continuo = v; mudou(); desenharDireita(); testar(x.inicio + 0.5); }),
      animavel("Escala", "escala", 10, 400, 1, 100, (v) => Math.round(v * 100) + "%"),
      animavel("Rotação", "rot", -180, 180, 1, 1, (v) => Math.round(v) + "°"),
      animavel("Opacidade", "opacidade", 0, 100, 1, 100, (v) => Math.round(v * 100) + "%"),
      secaoPontos(alvo(), x.inicio, nome),
    ];
    UI.atualizarCamada = () => controles.forEach((f) => f());
    UI.atualizarCamada();
    return partes;
  }

  // ---------- GIFs e adesivos ----------
  // ---------- busca no GIPHY ----------
  const CHAVE_GIPHY = ((window.ONEFEED_CONFIG || {}).giphy || "").trim();

  function painelGiphy() {
    const G = S.giphy = S.giphy || { tipo: "figurinhas", q: "", itens: [], offset: 0, fim: false };
    const caixa = h("div", { class: "coluna", style: { gap: "10px" } });
    if (!CHAVE_GIPHY) {
      caixa.append(h("div", { class: "alerta info pequeno" }, "A busca do GIPHY ainda não está ligada: falta a chave do GIPHY no projeto. Enquanto isso, dá para enviar GIFs do computador."));
      return caixa;
    }
    const grade = h("div", { class: "grade-giphy" });
    const estado = h("span", { class: "apagado pequeno" });
    const mais = h("button", { class: "btn oculto", onclick: () => buscar(false) }, "Mostrar mais");
    const busca = h("input", { class: "caixa", type: "search", placeholder: "Buscar (ex.: parabéns, casa) ou colar link do GIPHY", value: G.q, "aria-label": "Buscar no GIPHY" });
    let pedido = 0;

    async function buscar(novo) {
      if (novo) { G.itens = []; G.offset = 0; G.fim = false; }
      const meu = ++pedido;
      estado.textContent = "Procurando…";
      try {
        const rota = `${G.tipo === "figurinhas" ? "stickers" : "gifs"}/${G.q ? "search" : "trending"}`;
        const u = new URL("https://api.giphy.com/v1/" + rota);
        u.search = new URLSearchParams(Object.assign({ api_key: CHAVE_GIPHY, limit: "24", offset: String(G.offset), rating: "pg", bundle: "messaging_non_clips" },
          G.q ? { q: G.q, lang: "pt" } : {})).toString();
        const r = await fetch(u);
        if (r.status === 429) throw new Error("o GIPHY pediu uma pausa (limite de buscas por hora). Tente daqui a pouco.");
        if (!r.ok) throw new Error("o GIPHY respondeu com erro " + r.status);
        const d = await r.json();
        if (meu !== pedido) return;
        G.itens.push(...(d.data || []));
        G.offset += (d.data || []).length;
        G.fim = !d.pagination || G.offset >= d.pagination.total_count || !(d.data || []).length;
        desenhar();
      } catch (e) {
        if (meu === pedido) estado.textContent = "Não deu para buscar: " + mensagemErro(e);
      }
    }

    async function usar(item, botao) {
      const img = item.images || {};
      const fonte = img.downsized_medium || img.downsized || img.original || img.fixed_width;
      if (!fonte || !fonte.url) return avisar("Esse GIF não tem um arquivo para baixar.");
      botao.disabled = true;
      avisar("Baixando o GIF…");
      try {
        const r = await fetch(fonte.url);
        if (!r.ok) throw new Error("HTTP " + r.status);
        const blob = await r.blob();
        const arquivo = new File([blob], `giphy-${item.id}.gif`, { type: "image/gif" });
        enviarGif(arquivo, (item.title || "GIF").replace(/\s+GIF$/i, "").slice(0, 30) || "GIF", { giphy: item.id, pagina: item.url || "" });
      } catch (e) {
        avisar("Não consegui baixar esse GIF: " + mensagemErro(e));
      } finally { botao.disabled = false; }
    }

    function desenhar() {
      grade.replaceChildren(...G.itens.map((item) => {
        const prev = (item.images || {}).fixed_width_small || (item.images || {}).fixed_width || {};
        const b = h("button", { class: "item-giphy" + (G.tipo === "figurinhas" ? " figurinha" : ""), title: item.title || "GIF", "aria-label": "Usar " + (item.title || "GIF") },
          h("img", { src: prev.webp || prev.url, alt: "", loading: "lazy" }));
        b.onclick = () => usar(item, b);
        return b;
      }));
      estado.textContent = G.itens.length ? "" : (G.q ? "Nada encontrado. Tente outra palavra." : "");
      mais.classList.toggle("oculto", G.fim || !G.itens.length);
    }

    // link do GIPHY colado (giphy.com/gifs/nome-ID, giphy.com/stickers/nome-ID, media.giphy.com/media/ID/...)
    function idDoLink(texto) {
      const t = texto.trim();
      if (!/giphy\.com|gph\.is/i.test(t)) return null;
      let m = /giphy\.com\/media\/(?:v1\.[^/]+\/)?([A-Za-z0-9]+)/i.exec(t) || /i\.giphy\.com\/([A-Za-z0-9]+)\./i.exec(t);
      if (m) return m[1];
      m = /giphy\.com\/(?:gifs|stickers|embed|clips)\/(?:[^/?#]*-)?([A-Za-z0-9]+)(?:[/?#]|$)/i.exec(t);
      return m ? m[1] : null;
    }
    async function usarLink(texto) {
      const id = idDoLink(texto);
      if (!id) return false;
      estado.textContent = "Buscando o GIF do link…";
      try {
        const r = await fetch(`https://api.giphy.com/v1/gifs/${encodeURIComponent(id)}?api_key=${encodeURIComponent(CHAVE_GIPHY)}`);
        if (!r.ok) throw new Error(r.status === 404 ? "esse GIF não foi encontrado" : "erro " + r.status);
        const d = await r.json();
        estado.textContent = "";
        await usar(d.data, busca);
      } catch (e) { estado.textContent = "Não deu para usar o link: " + mensagemErro(e); }
      return true;
    }
    busca.addEventListener("keydown", async (ev) => {
      if (ev.key !== "Enter") return;
      if (await usarLink(busca.value)) return;
      G.q = busca.value.trim(); buscar(true);
    });
    busca.addEventListener("paste", (ev) => {
      const texto = (ev.clipboardData && ev.clipboardData.getData("text")) || "";
      if (idDoLink(texto)) { ev.preventDefault(); busca.value = ""; usarLink(texto); }
    });
    const abas = h("div", { class: "linha" }, ...[["figurinhas", "Figurinhas (as do Instagram)"], ["gifs", "GIFs"]].map(([id, nome]) =>
      h("button", { class: "pilula" + (G.tipo === id ? " ativa" : ""), "aria-pressed": String(G.tipo === id), onclick: () => { G.tipo = id; desenharDireita(); } }, nome)));
    caixa.append(
      h("h2", {}, "Buscar no GIPHY"), abas, busca,
      h("span", { class: "apagado pequeno" }, "As figurinhas são as mesmas dos GIFs do Instagram. Achou uma no giphy.com? Copie o link e cole aqui."),
      h("div", { class: "linha" }, ...["parabéns", "casa nova", "festa", "obrigado", "uau", "chave"].map((q) =>
        h("button", { class: "pilula", onclick: () => { busca.value = q; G.q = q; buscar(true); } }, q))),
      estado, grade, mais,
      h("a", { href: "https://giphy.com", target: "_blank", rel: "noopener", class: "pequeno apagado", style: { textDecoration: "none" } }, "Powered by GIPHY"));
    if (G.itens.length) desenhar(); else buscar(true);
    return caixa;
  }

  function enviarGif(arquivo, nomeDado, origem) {
    const ext = extensao(arquivo.name) || "gif";
    if (!["gif", "png", "webp", "apng"].includes(ext)) return avisar("Envie um GIF, PNG ou WebP.");
    if (arquivo.size > 25 * 1024 * 1024) return avisar("Esse arquivo passa de 25 MB. Use um GIF menor.");
    const nome = `gif-${aleatorio(5)}.${ext}`;
    S.locais["gif:" + nome] = { url: URL.createObjectURL(arquivo) };
    enviar(`p/${S.ed.id}/${nome}`, arquivo, "gif:" + nome);
    adicionarAdesivo(nome, nomeDado || arquivo.name.replace(/\.[^.]+$/, "").slice(0, 30), origem);
  }

  function adicionarAdesivo(arquivo, nome, origem) {
    const dur = E.duracaoTotal(S.ed, S.tr);
    const inicio = Math.round(Math.min(P.tempo, Math.max(0, dur - 0.5)) * 10) / 10;
    const x = { id: "g" + aleatorio(5), arquivo, nome: nome || "GIF", inicio, fim: Math.round(Math.min(dur || inicio + 3, inicio + 3) * 10) / 10,
      x: 0.5, y: 0.3, largura: 0.4, escala: 1, rot: 0, opacidade: 1, entrada: "pop", saida: "nenhuma", continuo: "nenhum", chaves: [] };
    if (origem) x.origem = origem;
    if (x.fim - x.inicio < 0.5) x.fim = x.inicio + 3;
    S.ed.adesivos.push(x);
    escolher("gif", x.id); S.abaDir = "gif";
    mudou(); desenharDireita(); atualizarMidias();
    buscar(inicio + 0.4);
  }

  function removerAdesivo(x) {
    S.ed.adesivos = S.ed.adesivos.filter((y) => y !== x);
    escolher(null);
    mudou(); desenharDireita();
    avisar("GIF apagado. Para trazer de volta, use Desfazer (Ctrl+Z).");
  }

  function duplicarAdesivo(x) { adicionarAdesivo(x.arquivo, x.nome); }

  async function garantirGifs() {
    for (const a of S.ed.adesivos || []) {
      const k = "gif:" + a.arquivo;
      if (S.locais[k]) continue;
      S.locais[k] = { carregando: true };
      try {
        const blob = await GH.baixarEnviado(`p/${S.ed.id}`, a.arquivo, MIME[extensao(a.arquivo)] || "image/gif");
        S.locais[k] = blob ? { url: URL.createObjectURL(blob) } : { faltando: true };
      } catch (e) { S.locais[k] = { faltando: true }; }
      S.versao++;
    }
  }

  function painelGif() {
    const x = adesivoSel();
    const entrada = h("input", { type: "file", accept: "image/gif,image/png,image/webp,.gif,.png,.webp,.apng", class: "oculto",
      onchange: (ev) => { const f = ev.target.files[0]; ev.target.value = ""; if (f) enviarGif(f); } });
    const usados = [...new Map((S.ed.adesivos || []).map((a) => [a.arquivo, a])).values()];
    if (!x) {
      return h("div", { class: "coluna" },
        h("h2", {}, "GIFs e adesivos"),
        h("span", { class: "apagado pequeno" }, "Ponha GIFs animados, figurinhas ou logos (PNG com fundo transparente) por cima do vídeo. Eles entram no ponto do cursor."),
        painelGiphy(),
        h("button", { class: "btn", onclick: () => entrada.click() }, icone("mais", 16), "Enviar GIF ou imagem do computador"),
        usados.length ? h("span", { class: "apagado pequeno" }, "Já usados neste vídeo (clique para pôr de novo):") : null,
        usados.length ? h("div", { class: "midias" }, ...usados.map((a) => {
          const local = S.locais["gif:" + a.arquivo] || {};
          return h("button", { class: "midia", onclick: () => adicionarAdesivo(a.arquivo, a.nome) },
            h("div", { class: "mini", style: { aspectRatio: "1" } }, local.url ? h("img", { src: local.url, alt: "", style: { objectFit: "contain" } }) : null),
            h("span", { class: "nome" }, a.nome || "GIF"));
        })) : null,
        (S.ed.adesivos || []).length ? h("div", { class: "coluna", style: { gap: "6px" } }, h("span", { class: "apagado pequeno" }, "No vídeo:"),
          ...S.ed.adesivos.map((a) => h("button", { class: "btn", style: { justifyContent: "flex-start" }, onclick: () => { selecionarCamada("gif", a.id); buscar(a.inicio + 0.4); } },
            `${fmt(a.inicio)} · ${a.nome || "GIF"}`))) : null,
        entrada);
    }
    return h("div", { class: "coluna" },
      h("div", { class: "linha", style: { justifyContent: "space-between" } }, h("h2", {}, "GIF: " + (x.nome || "")),
        h("button", { class: "btn vazado", style: { padding: "6px 10px", minHeight: "32px" }, onclick: limparEscolha }, "Ver todos")),
      h("span", { class: "apagado pequeno" }, "Na prévia, arraste o GIF para mudar o lugar."),
      deslizante("Tamanho", Math.round((x.largura || 0.4) * 100), 5, 100, 1, (v) => { x.largura = v / 100; S.versao++; }, "% da largura"),
      ...painelEfeitos(x, "o GIF", false),
      h("div", { class: "linha", style: { alignItems: "flex-end", flexWrap: "nowrap" } },
        campoTempo("Aparece em", x.inicio, (v) => { x.inicio = Math.max(0, Math.min(v, x.fim - 0.2)); mudou(); desenharDireita(); }),
        h("button", { class: "btn", onclick: () => { x.inicio = Math.round(Math.min(P.tempo, x.fim - 0.2) * 10) / 10; mudou(); desenharDireita(); } }, "Aqui")),
      h("div", { class: "linha", style: { alignItems: "flex-end", flexWrap: "nowrap" } },
        campoTempo("Some em", x.fim, (v) => { x.fim = Math.max(v, x.inicio + 0.2); mudou(); desenharDireita(); }),
        h("button", { class: "btn", onclick: () => { x.fim = Math.round(Math.max(P.tempo, x.inicio + 0.2) * 10) / 10; mudou(); desenharDireita(); } }, "Aqui")),
      h("div", { class: "linha" },
        h("button", { class: "btn", onclick: () => { x.x = 0.5; x.y = 0.5; mudou(); } }, "Centralizar"),
        h("button", { class: "btn", onclick: () => duplicarAdesivo(x) }, icone("copiar", 16), "Duplicar"),
        h("button", { class: "btn perigo", onclick: () => removerAdesivo(x) }, icone("lixo", 16), "Apagar")),
      h("button", { class: "btn", onclick: () => entrada.click() }, icone("mais", 16), "Enviar outro GIF"),
      entrada);
  }

  function painelAudio() {
    const A = S.ed.audio;
    const tr = A.trilha;
    if (tr && tr.fonte === "envio") carregarMusicaEnviada();
    const partes = [h("h2", {}, "Trilha de fundo")];
    if (tr) {
      partes.push(h("div", { class: "musica" },
        h("div", { class: "ic" }, icone("musica", 18, "#F0A65A")),
        h("div", { class: "info" }, h("span", { style: { fontWeight: 600 } }, tr.titulo || "Música"),
          h("span", { class: "apagado pequeno" }, tr.fonte === "openverse" ? `${tr.autor || ""} · licença CC ${(tr.licenca || "").toUpperCase()}` : "Enviada por você")),
        h("button", { class: "btn vazado", style: { padding: "8px 10px" }, onclick: () => { S.abaEsq = "musicas"; desenharEsquerda(); } }, "Trocar")),
      deslizante("Volume da trilha", tr.volume ?? 60, 0, 100, 1, (v) => { tr.volume = v; S.versao++; }, "%"),
      h("label", { class: "marcar" }, h("input", { type: "checkbox", checked: tr.abaixar_na_fala !== false, onchange: (ev) => { tr.abaixar_na_fala = ev.target.checked; mudou(); } }), "Baixar a música quando houver fala"),
      h("label", { class: "marcar" }, h("input", { type: "checkbox", checked: !!tr.legendar, onchange: (ev) => { tr.legendar = ev.target.checked; mudou(); } }), "Esta trilha tem voz ou letra: legendar"),
      h("button", { class: "btn perigo", onclick: () => { S.ed.audio.trilha = null; if (P.musica) P.musica.pause(); mudou(); desenharDireita(); } }, "Tirar a música"));
    } else {
      partes.push(h("span", { class: "apagado" }, "Sem música."), h("button", { class: "btn", onclick: () => { S.abaEsq = "musicas"; desenharEsquerda(); } }, icone("musica", 16), "Escolher uma música"));
    }
    partes.push(deslizante("Volume do som do vídeo", A.original ?? 100, 0, 150, 5, (v) => { A.original = v; if (P.ativo) P.ativo.volume = Math.min(1, v / 100); }, "%"));

    // narração
    const N = A.narracao;
    const modo = !N.ativa ? "nenhuma" : N.fonte === "gravacao" ? "gravacao" : "tts";
    const botoes = h("div", { class: "linha" }, ...[["nenhuma", "Sem narração"], ["tts", "Voz sintética"], ["gravacao", "Gravar minha voz"]].map(([id, nome]) =>
      h("button", { class: "pilula" + (modo === id ? " ativa" : ""), "aria-pressed": String(modo === id), onclick: () => {
        N.ativa = id !== "nenhuma"; if (id !== "nenhuma") N.fonte = id; mudou(); desenharDireita();
      } }, nome)));
    partes.push(h("h2", { style: { marginTop: "8px" } }, "Narração"), botoes);
    if (modo === "tts") {
      partes.push(
        h("label", { class: "campo" }, "Texto da narração",
          h("textarea", { rows: "4", value: N.texto || "", maxlength: "2000", oninput: (ev) => { N.texto = ev.target.value; mudou(); } })),
        h("div", { class: "linha", style: { alignItems: "flex-end", flexWrap: "nowrap" } },
          h("label", { class: "campo", style: { flex: 1 } }, "Voz",
            h("select", { onchange: (ev) => { N.voz = ev.target.value; mudou(); } }, ...VOZES.map(([v, nome]) => h("option", { value: v, selected: N.voz === v }, nome)))),
          h("button", { class: "btn", "aria-label": "Ouvir um exemplo", onclick: () => ouvirNarracao(N) }, icone("tocar", 14), "Ouvir")),
        h("span", { class: "apagado pequeno" }, "O botão Ouvir usa a voz do seu navegador, só para ter uma ideia. No vídeo entra a voz escolhida, e a narração também vira legenda."),
        deslizante("Volume da narração", N.volume ?? 100, 0, 150, 5, (v) => { N.volume = v; }, "%"));
    } else if (modo === "gravacao") {
      partes.push(painelGravacao(N));
    }
    return h("div", { class: "coluna" }, ...partes);
  }

  function ouvirNarracao(N) {
    if (!window.speechSynthesis) return avisar("Este navegador não tem voz para o exemplo.");
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(N.texto || "Escreva o texto da narração.");
    u.lang = "pt-BR";
    const voz = speechSynthesis.getVoices().find((v) => v.lang && v.lang.toLowerCase().startsWith("pt"));
    if (voz) u.voice = voz;
    speechSynthesis.speak(u);
  }

  function painelGravacao(N) {
    const estado = h("span", { class: "apagado pequeno" }, N.arquivo ? "Gravação salva." : "Grave depois de montar os clipes: a prévia toca junto para você acompanhar.");
    const botao = h("button", { class: "btn principal" }, icone("microfone", 16, "#fff"), N.arquivo ? "Gravar de novo" : "Começar a gravar");
    let gravador = null, pedacos = [];
    botao.onclick = async () => {
      if (gravador) { gravador.stop(); return; }
      let fluxo;
      try { fluxo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
      catch (e) { return avisar("Sem acesso ao microfone. Libere o microfone para este site no navegador."); }
      pedacos = [];
      gravador = new MediaRecorder(fluxo);
      gravador.ondataavailable = (ev) => { if (ev.data.size) pedacos.push(ev.data); };
      gravador.onstop = () => {
        fluxo.getTracks().forEach((t) => t.stop());
        alternarTocar(false);
        const tipo = gravador.mimeType || "audio/webm";
        const ext = tipo.includes("mp4") ? "m4a" : tipo.includes("ogg") ? "ogg" : "webm";
        const blob = new Blob(pedacos, { type: tipo });
        gravador = null;
        const nome = `narracao-${aleatorio(4)}.${ext}`;
        N.arquivo = nome; N.fonte = "gravacao"; N.ativa = true;
        S.locais["narr:" + nome] = { url: URL.createObjectURL(blob) };
        enviar(`p/${S.ed.id}/${nome}`, blob, "narr:" + nome);
        mudou(); desenharDireita();
      };
      buscar(0);
      gravador.start();
      alternarTocar(true);
      botao.replaceChildren(icone("pausar", 16, "#fff"), "Parar a gravação");
      estado.textContent = "Gravando… fale junto com a prévia.";
    };
    const local = N.arquivo && S.locais["narr:" + N.arquivo];
    return h("div", { class: "coluna" }, botao, estado,
      local && local.url ? h("audio", { controls: true, src: local.url, style: { width: "100%" } }) : null,
      deslizante("Volume da narração", N.volume ?? 100, 0, 150, 5, (v) => { N.volume = v; }, "%"));
  }

  function painelMascara() {
    const c = clipeSel();
    if (!c) return semClipe();
    const m = c.mascara;
    if (m.forma === "pessoa") m.forma = "nenhuma";
    const rec = c.recorte = c.recorte || { modo: "nenhum" };
    const fundo = c.fundo = c.fundo || { tipo: "desfocado" };
    const redesenhar = () => { mudou(); desenharDireita(); desenharQuadro(); };
    const pilulas = (lista, atual, aoEscolher) => h("div", { class: "linha" }, ...lista.map(([id, nome, desligado]) =>
      h("button", { class: "pilula" + (atual === id ? " ativa" : ""), "aria-pressed": String(atual === id), disabled: !!desligado, title: desligado || null,
        onclick: () => aoEscolher(id) }, nome)));
    const cores = (atual, aoEscolher, rotulo, lista) => h("div", { class: "cores" },
      ...lista.map((cor) => h("button", { "aria-label": rotulo + " " + cor, class: (atual || "").toUpperCase() === cor ? "ativa" : "",
        style: { background: cor, borderColor: (atual || "").toUpperCase() === cor ? "#C9A8E8" : "#3A3A48" }, onclick: () => aoEscolher(cor) })),
      h("input", { type: "color", value: atual || "#00FF00", "aria-label": rotulo + ": outra cor", style: { width: "36px", height: "32px", border: 0, background: "none" },
        onchange: (ev) => aoEscolher(ev.target.value.toUpperCase()) }));

    // 1. recorte do fundo
    const secRecorte = h("div", { class: "cartao coluna", style: { gap: "10px" } },
      h("strong", {}, "Recorte do fundo"),
      pilulas([["nenhum", "Nenhum"], ["verde", "Fundo verde"], ["inteligente", "Recorte inteligente"]], rec.modo || "nenhum", (id) => {
        rec.modo = id;
        if (id === "inteligente") prepararRecorte();
        redesenhar();
      }));
    if (rec.modo === "verde") {
      secRecorte.append(
        h("span", { class: "apagado pequeno" }, "Para vídeos gravados na frente de um pano ou parede verde (ou azul). Escolha a cor do fundo:"),
        cores(rec.cor || "#00FF00", (v) => { rec.cor = v; redesenhar(); }, "Cor do fundo", ["#00FF00", "#00B140", "#0047BB"]),
        h("button", { class: "btn", onclick: () => {
          // pega a cor do canto de cima, à esquerda, da prévia
          const el = midiaDe(c);
          if (!el) return;
          const t = telaAux("amostra", 8, 8), tx = t.getContext("2d", { willReadFrequently: true });
          const sw = el.videoWidth || el.naturalWidth, sh = el.videoHeight || el.naturalHeight;
          tx.drawImage(el, 0, 0, sw * 0.08, sh * 0.08, 0, 0, 8, 8);
          const d = tx.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0;
          for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
          const n = d.length / 4, hex = (v) => Math.round(v / n).toString(16).padStart(2, "0");
          rec.cor = ("#" + hex(r) + hex(g) + hex(b)).toUpperCase(); redesenhar(); avisar("Cor do fundo copiada do canto do vídeo.");
        } }, "Pegar a cor do canto do vídeo"),
        deslizante("Quanto tirar (tolerância)", Math.round((rec.tolerancia ?? 0.15) * 100), 2, 60, 1, (v) => { rec.tolerancia = v / 100; desenharQuadro(); }, ""),
        deslizante("Suavizar a borda", Math.round((rec.suavidade ?? 0.08) * 100), 1, 40, 1, (v) => { rec.suavidade = v / 100; desenharQuadro(); }, ""),
        deslizante("Tirar o verde das bordas", Math.round((rec.derramamento ?? 0.5) * 100), 0, 100, 5, (v) => { rec.derramamento = v / 100; desenharQuadro(); }, "%"));
    } else if (rec.modo === "inteligente") {
      secRecorte.append(h("span", { class: "apagado pequeno" },
        "Acha a pessoa no vídeo e tira o resto, sem precisar de fundo verde. Funciona melhor com uma pessoa só, de frente, com boa luz."),
        REC.estado === "carregando" ? h("div", { class: "alerta pequeno" }, "Preparando o recorte na prévia (só na primeira vez)…")
          : REC.estado === "falhou" ? h("div", { class: "alerta aviso pequeno" }, "Não deu para mostrar o recorte nesta prévia, mas o vídeo final sai recortado.") : null);
    }

    // 2. forma
    const secForma = h("div", { class: "cartao coluna", style: { gap: "10px" } },
      h("strong", {}, "Forma"),
      h("div", { class: "formas" }, ...FORMAS.map(([id, nome]) => h("button", { class: m.forma === id ? "ativa" : "", "aria-pressed": String(m.forma === id),
        onclick: () => {
          const antes = m.forma;
          m.forma = id;
          if ((id === "circulo" || id === "estrela" || id === "coracao" || id === "losango") && antes !== id && !(m.chaves || []).length) {
            const g = ehSobre(c) && geometriaSobre(c, P.W, P.H, 0);
            if (g) {   // na imagem do vídeo por cima: a maior forma redonda que cabe, no centro
              const lado = Math.min(g.w, g.h);
              Object.assign(m, { w: lado / g.w, h: lado / g.h, x: (1 - lado / g.w) / 2, y: (1 - lado / g.h) / 2 });
            } else { m.w = Math.min(m.w ?? 0.6, 0.7); m.h = Math.round(m.w * P.W / P.H * 1000) / 1000; m.x = (1 - m.w) / 2; m.y = Math.max(0, Math.min(m.y ?? 0.3, 1 - m.h)); }
          }
          if (ehSobre(c) && (id === "cartao" || id === "moldura") && !(m.chaves || []).length) Object.assign(m, { x: 0, y: 0, w: 1, h: 1 });
          if (id === "faixa") { m.h = m.h || 0.4; m.y = m.y ?? 0.3; }
          if (id === "texto" && !m.texto) { m.texto = "CASA"; m.x = 0.05; m.w = 0.9; }
          redesenhar();
        } }, nome))));
    if (temForma(m)) {
      if (m.forma === "texto") {
        secForma.append(
          h("label", { class: "campo" }, "Texto da máscara (o vídeo aparece dentro das letras)",
            h("input", { value: m.texto || "", maxlength: "40", oninput: (ev) => { m.texto = ev.target.value; desenharQuadro(); }, onchange: () => mudou() })),
          pilulas(Object.entries(E.FONTES_TEXTO).map(([id, f]) => [id, f.nome]), m.fonte || "impacto", (id) => { m.fonte = id; redesenhar(); }));
      }
      secForma.append(h("label", { class: "linha" },
        h("input", { type: "checkbox", checked: !!m.inverter, onchange: (ev) => { m.inverter = ev.target.checked; redesenhar(); } }),
        "Inverter (o vídeo aparece fora da forma; dentro fica o fundo)"));
      if (["cartao", "faixa", "moldura"].includes(m.forma)) secForma.append(deslizante("Bordas arredondadas", m.raio ?? 40, 0, 200, 2, (v) => { m.raio = v; desenharQuadro(); }, ""));
      if (m.forma !== "moldura") secForma.append(deslizante("Suavizar a borda", m.suave ?? 6, 0, 40, 1, (v) => { m.suave = v; desenharQuadro(); }, ""));
      secForma.append(h("span", { class: "apagado pequeno" }, "Na prévia, arraste a área tracejada para mover e o quadradinho do canto para mudar o tamanho."),
        secaoPontos(alvoDaMascara(c), inicioDoClipe(c), "a máscara"),
        h("span", { class: "apagado pequeno" }, "Dica: marque um ponto com a forma pequena no começo do clipe e outro com ela grande mais à frente: ela abre e revela o vídeo."));
    }

    // 3. fundo
    const fotos = S.ed.clipes.filter((o) => o.tipo === "foto");
    const entrada = h("input", { type: "file", accept: "image/*", class: "oculto", onchange: (ev) => {
      const f = ev.target.files[0]; ev.target.value = "";
      if (!f) return;
      const nome = `fundo-${aleatorio(4)}.${extensao(f.name) || "jpg"}`;
      S.locais["fundo:" + nome] = { url: URL.createObjectURL(f) };
      enviar(`p/${S.ed.id}/${nome}`, f, "fundo:" + nome);
      fundo.tipo = "imagem"; fundo.arquivo = nome; redesenhar();
    } });
    const secFundo = h("div", { class: "cartao coluna", style: { gap: "10px" } },
      h("strong", {}, "Fundo (o que aparece atrás)"),
      pilulas([["desfocado", "Vídeo desfocado"], ["cor", "Cor"], ["imagem", "Foto"]],
        fundo.tipo || "desfocado", (id) => { fundo.tipo = id; if (id === "cor" && !fundo.cor) fundo.cor = "#000000"; redesenhar(); }));
    if (fundo.tipo === "cor") secFundo.append(cores(fundo.cor, (v) => { fundo.cor = v; redesenhar(); }, "Cor do fundo",
      ["#000000", "#FFFFFF", "#83599F", "#2F63B8", "#FFD54A", "#5FD3A0"]));
    if (fundo.tipo === "imagem") {
      secFundo.append(h("button", { class: "btn", onclick: () => entrada.click() }, "Enviar uma foto de fundo"), entrada);
      if (fotos.length) secFundo.append(h("span", { class: "apagado pequeno" }, "Ou use uma foto deste vídeo:"),
        h("div", { class: "linha" }, ...fotos.map((o) => {
          const local = S.locais[o.arquivo] || {};
          return h("button", { class: "miniatura-fundo" + (fundo.arquivo === o.arquivo ? " ativa" : ""), "aria-label": "Usar " + o.nome + " como fundo",
            onclick: () => { fundo.arquivo = o.arquivo; redesenhar(); } }, local.url ? h("img", { src: local.url, alt: "" }) : o.nome);
        })));
      if (!fundo.arquivo) secFundo.append(h("span", { class: "alerta aviso pequeno" }, "Escolha uma foto. Até lá fica o vídeo desfocado."));
    }

    return h("div", { class: "coluna" },
      h("h2", {}, "Máscara e recorte: " + c.nome),
      secRecorte, secForma, ehSobre(c) ? null : secFundo,
      ehSobre(c) ? null : h("button", { class: "btn", onclick: () => {
        for (const o of S.ed.clipes) if (o !== c) {
          o.mascara = JSON.parse(JSON.stringify(m));
          o.recorte = JSON.parse(JSON.stringify(rec));
          o.fundo = JSON.parse(JSON.stringify(fundo));
        }
        mudou(); avisar("Máscara, recorte e fundo aplicados em todos os clipes.");
      } }, "Usar em todos os clipes"));
  }

  function painelCapa() {
    const C = S.ed.capa;
    const mini = h("canvas", { width: 180, height: Math.round(180 * P.H / P.W), style: { width: "90px", borderRadius: "8px", border: "2px solid #9B6BC7" } });
    const desenharMini = () => {
      const x = mini.getContext("2d");
      try { x.drawImage(P.canvas, 0, 0, mini.width, mini.height); } catch (e) { /* ainda sem quadro */ }
      if (C.texto) {
        x.font = `800 ${Math.round(mini.width * 0.1)}px Poppins, sans-serif`;
        x.textAlign = "center"; x.fillStyle = "#fff"; x.strokeStyle = "#000"; x.lineWidth = 3;
        x.strokeText(C.texto, mini.width / 2, mini.height * 0.62, mini.width * 0.9);
        x.fillText(C.texto, mini.width / 2, mini.height * 0.62, mini.width * 0.9);
      }
    };
    const temImagem = !!C.arquivo;
    setTimeout(() => { if (!temImagem) { const t = P.tempo; buscar(C.tempo || 0.5); setTimeout(() => { desenharMini(); buscar(t); }, 400); } }, 50);
    const entrada = h("input", { type: "file", accept: "image/*", class: "oculto", onchange: (ev) => {
      const f = ev.target.files[0]; ev.target.value = "";
      if (!f) return;
      const nome = `capa-${aleatorio(4)}.${extensao(f.name) || "jpg"}`;
      C.arquivo = nome;
      S.locais["capa:" + nome] = { url: URL.createObjectURL(f) };
      enviar(`p/${S.ed.id}/${nome}`, f, "capa:" + nome);
      mudou(); desenharDireita();
    } });
    const local = C.arquivo && S.locais["capa:" + C.arquivo];
    return h("div", { class: "coluna" },
      h("h2", {}, "Capa"),
      h("div", { class: "linha", style: { alignItems: "flex-start", flexWrap: "nowrap", gap: "12px" } },
        temImagem ? (local && local.url ? h("img", { src: local.url, alt: "Capa enviada", style: { width: "90px", borderRadius: "8px" } }) : h("div", { class: "cartao pequeno" }, "Imagem enviada")) : mini,
        h("span", { class: "apagado pequeno" }, temImagem ? "Usando a imagem que você enviou." : `Quadro do vídeo em ${fmt(C.tempo)}. Vale no Instagram e no YouTube.`)),
      temImagem ? null : h("button", { class: "btn", onclick: () => { C.tempo = Math.round(P.tempo * 10) / 10; mudou(); desenharDireita(); } }, "Usar o quadro que está na prévia"),
      h("label", { class: "campo" }, "Texto na capa",
        h("input", { value: C.texto || "", maxlength: "60", placeholder: "Ex.: 2 dorms no Centro", oninput: (ev) => { C.texto = ev.target.value; mudou(); if (!temImagem) desenharMini(); } })),
      temImagem ? h("button", { class: "btn perigo", onclick: () => { C.arquivo = ""; mudou(); desenharDireita(); } }, "Voltar a usar um quadro do vídeo")
        : h("button", { class: "btn", onclick: () => entrada.click() }, "Enviar imagem de capa"),
      entrada);
  }

  // ---------- linha do tempo ----------
  const ROTULO = 96;                // largura da coluna dos nomes das pistas
  const miniaturas = {};            // arquivo -> {passo, quadros: [dataURL], pronto}

  function gerarMiniaturas(c) {
    const chave = c.arquivo;
    if (miniaturas[chave]) return;
    const local = S.locais[chave];
    if (!local || !local.url) return;
    const reg = miniaturas[chave] = { quadros: [], passo: 1, pronto: false, proporcao: 1 };
    const tela = document.createElement("canvas");
    if (c.tipo === "foto") {
      const img = new Image();
      img.onload = () => {
        reg.proporcao = img.naturalWidth / img.naturalHeight;
        tela.height = 64; tela.width = Math.round(64 * reg.proporcao);
        tela.getContext("2d").drawImage(img, 0, 0, tela.width, tela.height);
        reg.quadros = [tela.toDataURL("image/jpeg", 0.6)]; reg.pronto = true;
        desenharLinhaTempo();
      };
      img.src = local.url;
      return;
    }
    const v = document.createElement("video");
    v.muted = true; v.preload = "auto"; v.src = local.url;
    v.addEventListener("loadeddata", async () => {
      reg.proporcao = (v.videoWidth || 9) / (v.videoHeight || 16);
      tela.height = 64; tela.width = Math.max(16, Math.round(64 * reg.proporcao));
      const ctx = tela.getContext("2d");
      const dur = v.duration || c.duracao || 1;
      reg.passo = Math.max(0.5, dur / 40);
      for (let t = 0; t < dur; t += reg.passo) {
        await new Promise((ok) => { v.onseeked = ok; v.currentTime = Math.min(dur - 0.05, t + 0.01); setTimeout(ok, 1500); });
        try { ctx.drawImage(v, 0, 0, tela.width, tela.height); reg.quadros.push(tela.toDataURL("image/jpeg", 0.55)); } catch (e) { break; }
        if (reg.quadros.length % 8 === 0) desenharLinhaTempo();
      }
      reg.pronto = true;
      v.removeAttribute("src"); v.load();
      desenharLinhaTempo();
    }, { once: true });
  }

  function pxPorSegundo(dur) {
    if (S.zoomT) return S.zoomT;
    const largura = (UI.linhaTempo && UI.linhaTempo.clientWidth ? UI.linhaTempo.clientWidth : 900) - ROTULO - 50;
    return Math.max(8, largura / Math.max(dur, 1));
  }

  function mudarZoom(fator, absoluto) {
    const dur = E.duracaoTotal(S.ed, S.tr);
    const atual = pxPorSegundo(dur);
    S.zoomT = absoluto != null ? absoluto : Math.max(4, Math.min(400, atual * fator));
    desenharLinhaTempo();
    seguirCursor(true);
  }

  function seguirCursor(centralizar) {
    const caixa = UI.pistas;
    if (!caixa || !UI.cursor) return;
    const x = parseFloat(UI.cursor.style.left) || 0;
    if (centralizar || x < caixa.scrollLeft || x > caixa.scrollLeft + caixa.clientWidth - 30) {
      caixa.scrollLeft = Math.max(0, x - (centralizar ? caixa.clientWidth / 2 : 40));
    }
  }

  function passoDaRegua(pps) {
    for (const p of [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120]) if (p * pps >= 70) return p;
    return 300;
  }

  function desenharLinhaTempo() {
    const el = UI.linhaTempo;
    if (!el || !el.isConnected) return;
    const rolagem = UI.pistas ? UI.pistas.scrollLeft : 0;
    const segs = E.segmentos(S.ed, S.tr);
    const dur = segs.length ? segs[segs.length - 1].saida_fim : 0;
    const pps = pxPorSegundo(dur);
    P.ppsTimeline = pps;
    const px = (t) => Math.round(t * pps) + "px";
    const largura = Math.max(dur * pps + 60, 300);

    const blocosClipes = S.ed.clipes.map((c) => {
      const meus = segs.filter((s) => s.clipe.id === c.id);
      if (!meus.length) return null;
      const ini = meus[0].saida_ini, fim = meus[meus.length - 1].saida_fim;
      gerarMiniaturas(c);
      const sel = c.id === S.sel;
      const b = h("div", { class: "bloco-t video" + (sel ? " sel" : ""), draggable: "true", role: "button", tabindex: "0",
        title: c.nome + " · arraste para mudar a ordem" + (sel ? "; puxe as pontas para cortar" : ""), "aria-label": "Clipe " + c.nome,
        style: { left: px(ini), width: `calc(${px(fim - ini)} - 2px)` },
        onclick: (ev) => {
          ev.stopPropagation();
          const r = b.parentElement.getBoundingClientRect();
          const t = (ev.clientX - r.left) / pps;
          if (S.sel !== c.id) selecionar(c.id, false);
          buscar(t);
        } });
      // miniaturas dos quadros
      const reg = miniaturas[c.arquivo];
      if (reg && reg.quadros.length) {
        const ladrilho = Math.max(18, Math.round(48 * reg.proporcao));
        const n = Math.max(1, Math.ceil((fim - ini) * pps / ladrilho));
        const tira = h("div", { class: "tira" });
        for (let k = 0; k < n; k++) {
          const tSaida = ini + (k + 0.5) * ladrilho / pps;
          const o = E.ondeEsta(meus, Math.min(tSaida, fim - 0.001));
          const tOrig = o ? o.origem : meus[0].ini;
          const q = c.tipo === "foto" ? reg.quadros[0] : reg.quadros[Math.min(reg.quadros.length - 1, Math.floor(tOrig / reg.passo))];
          tira.append(h("img", { src: q, alt: "", draggable: "false", style: { width: ladrilho + "px" } }));
        }
        b.append(tira);
      }
      b.append(h("span", { class: "nome-bloco" }, c.nome + ((c.velocidade || 1) !== 1 && c.tipo !== "foto" ? ` · ${String(c.velocidade).replace(".", ",")}×` : "")));
      for (const k of (c.ajuste && c.ajuste.chaves) || []) {
        if (k.t < -0.01 || ini + k.t > fim + 0.01) continue;
        b.append(h("span", { class: "ponto-chave", style: { left: Math.round(k.t * pps) + "px" }, title: "Ponto de animação em " + fmt(ini + k.t),
          onpointerdown: (ev) => { ev.stopPropagation(); ev.preventDefault(); if (S.sel !== c.id) selecionar(c.id, false); buscar(ini + k.t + 0.001); S.abaDir = "ajustar"; desenharDireita(); } }));
      }
      for (const k of (c.mascara && c.mascara.chaves) || []) {
        if (k.t < -0.01 || ini + k.t > fim + 0.01) continue;
        b.append(h("span", { class: "ponto-chave mascara", style: { left: Math.round(k.t * pps) + "px" }, title: "Ponto da máscara em " + fmt(ini + k.t),
          onpointerdown: (ev) => { ev.stopPropagation(); ev.preventDefault(); if (S.sel !== c.id) selecionar(c.id, false); buscar(ini + k.t + 0.001); S.abaDir = "mascara"; desenharDireita(); } }));
      }
      if (sel) {
        b.append(alcaDeCorte(c, "esq", b), alcaDeCorte(c, "dir", b));
      }
      b.addEventListener("dragstart", (ev) => {
        if (P.cortando) { ev.preventDefault(); return; }
        ev.dataTransfer.setData("text/onefeed-clipe", c.id); ev.dataTransfer.effectAllowed = "move"; b.classList.add("arrastando");
      });
      b.addEventListener("dragend", () => b.classList.remove("arrastando"));
      b.addEventListener("dragover", (ev) => { if ([...ev.dataTransfer.types].includes("text/onefeed-clipe")) ev.preventDefault(); });
      b.addEventListener("drop", (ev) => {
        const id = ev.dataTransfer.getData("text/onefeed-clipe");
        if (!id || id === c.id) return;
        ev.preventDefault(); ev.stopPropagation();
        const movido = S.ed.clipes.find((x) => x.id === id);
        const r = b.getBoundingClientRect();
        const depois = ev.clientX > r.left + r.width / 2;
        S.ed.clipes = S.ed.clipes.filter((x) => x !== movido);
        S.ed.clipes.splice(S.ed.clipes.indexOf(c) + (depois ? 1 : 0), 0, movido);
        mudou(); atualizarMidias();
      });
      b.addEventListener("keydown", (ev) => { if (ev.key === "Enter") selecionar(c.id, true); });
      return b;
    });

    // vídeos por cima: quem está mais na frente fica na raia de cima
    const pecas = E.segmentosSobrepostos(S.ed).map((s) => ({ s, raia: 0 }));
    pecas.forEach((p, i) => { for (const q of pecas.slice(0, i)) if (p.s.saida_ini < q.s.saida_fim && q.s.saida_ini < p.s.saida_fim) p.raia = Math.max(p.raia, q.raia + 1); });
    const raiasSobre = Math.max(0, ...pecas.map((p) => p.raia + 1));
    const alturaSobre = raiasSobre ? raiasSobre * 40 + 2 : 30;
    const blocosSobre = pecas.map(({ s, raia }) => blocoSobreposto(s, pps, (raiasSobre - 1 - raia) * 40 + 2));

    // textos: cada um numa "raia" para não ficarem um em cima do outro
    const raias = [];
    const textos = [...(S.ed.adesivos || []).map((x) => Object.assign({ _tipo: "gif" }, { ref: x })), ...(S.ed.textos || []).map((x) => ({ _tipo: "texto", ref: x }))]
      .sort((a, b) => a.ref.inicio - b.ref.inicio);
    const blocosTexto = textos.map(({ _tipo: tipo, ref: x }) => {
      let r = raias.findIndex((fim) => fim <= x.inicio + 0.001);
      if (r < 0) { r = raias.length; raias.push(0); }
      raias[r] = x.fim;
      const sel = x.id === (tipo === "gif" ? S.selAdesivo : S.selTexto);
      const rotulo = tipo === "gif" ? (x.nome || "GIF") : ((x.texto || "").split("\n")[0] || "(vazio)");
      const local = tipo === "gif" ? S.locais["gif:" + x.arquivo] : null;
      const b = h("div", { class: "bloco-t txt" + (tipo === "gif" ? " gif" : "") + (sel ? " sel" : ""), role: "button", tabindex: "0", "aria-label": (tipo === "gif" ? "GIF " : "Texto ") + rotulo,
        title: rotulo + " · arraste para mudar quando aparece",
        onclick: (ev) => ev.stopPropagation(),
        style: { left: px(x.inicio), width: `calc(${px(Math.max(0.1, x.fim - x.inicio))} - 2px)`, top: (r * 26 + 2) + "px", height: "24px", bottom: "auto" } },
        local && local.url ? h("img", { src: local.url, alt: "", class: "mini-gif", draggable: "false" }) : null,
        h("span", { class: "nome-txt" }, (tipo === "gif" ? "" : "T  ") + rotulo));
      for (const k of x.chaves || []) {
        b.append(h("span", { class: "ponto-chave", style: { left: Math.round(k.t * pps) + "px" }, title: "Ponto de animação em " + fmt(x.inicio + k.t),
          onpointerdown: (ev) => { ev.stopPropagation(); buscar(x.inicio + k.t + 0.001); if (!sel) selecionarCamada(tipo, x.id); } }));
      }
      if (sel) b.append(alcaDeTexto(x, "esq", b), alcaDeTexto(x, "dir", b));
      b.addEventListener("pointerdown", (ev) => {
        if (ev.target.classList.contains("alca") || ev.target.classList.contains("ponto-chave")) return;
        ev.stopPropagation();
        const x0 = ev.clientX, i0 = x.inicio, d = x.fim - x.inicio;
        let moveu = false;
        b.setPointerCapture(ev.pointerId);
        b.onpointermove = (e2) => {
          const dt = (e2.clientX - x0) / pps;
          if (Math.abs(e2.clientX - x0) > 3) moveu = true;
          x.inicio = Math.round(Math.max(0, i0 + dt) * 100) / 100;
          x.fim = Math.round((x.inicio + d) * 100) / 100;
          b.style.left = px(x.inicio);
        };
        b.onpointerup = () => {
          b.onpointermove = null;
          if (moveu) { mudou(); }
          const jaSel = tipo === "gif" ? S.selAdesivo === x.id && S.abaDir === "gif" : S.selTexto === x.id && S.abaDir === "texto";
          if (!jaSel) selecionarCamada(tipo, x.id);
          if (!moveu) buscar(Math.max(x.inicio + 0.35, Math.min(P.tempo, x.fim - 0.05)));
        };
      });
      b.addEventListener("keydown", (ev) => { if (ev.key === "Enter") selecionarCamada(tipo, x.id); });
      return b;
    });
    const alturaTextos = Math.max(1, raias.length) * 26 + 4;

    const L = S.ed.legendas;
    const palavras = L.ativa ? E.palavrasNoVideo(S.ed, S.tr) : [];
    const blocosLeg = E.blocosDeLegenda(palavras, L.palavras_por_vez).map((b) =>
      h("div", { class: "bloco-t leg", style: { left: px(b.i), width: `calc(${px(b.f - b.i)} - 2px)` }, title: b.palavras.map((w) => w.t).join(" ") }, b.palavras.map((w) => w.t).join(" ")));
    const N = S.ed.audio.narracao;
    let narr = null;
    if (N.ativa && dur) {
      const estimada = N.fonte === "gravacao" ? dur : Math.min(dur - 0.4, ((N.texto || "").split(/\s+/).filter(Boolean).length / 2.6) || 0);
      if (estimada > 0) narr = h("div", { class: "bloco-t narr", style: { left: px(N.fonte === "gravacao" ? 0 : 0.4), width: px(estimada) } }, N.fonte === "gravacao" ? "Sua voz" : "Voz sintética (tempo aproximado)");
    }
    const tr = S.ed.audio.trilha;
    const trilha = tr && dur ? h("div", { class: "bloco-t trilha", style: { left: "0", width: px(dur) } },
      `${tr.titulo || "Música"} · volume ${tr.volume ?? 60}%${tr.abaixar_na_fala !== false ? " · abaixa na fala" : ""}`) : null;

    const pista = (rotulo, classe, ...blocos) => {
      const faixa = h("div", { class: "faixa " + (classe || ""), style: { width: largura + "px" }, onclick: (ev) => {
        const r = faixa.getBoundingClientRect();
        buscar((ev.clientX - r.left) / pps);
      } }, ...blocos);
      faixa.addEventListener("dragover", (ev) => { if ([...ev.dataTransfer.types].includes("text/onefeed-clipe")) ev.preventDefault(); });
      rotulos.push([rotulo, classe]);
      return faixa;
    };
    const rotulos = [];

    // régua com marcas de tempo; arrastar nela move o cursor
    const passo = passoDaRegua(pps);
    const regua = h("div", { class: "regua", style: { width: largura + "px" } });
    for (let t = 0; t <= dur + 0.001; t += passo) regua.append(h("span", { style: { left: px(t) } }, passo < 0.5 ? (Math.floor(t / 60) + ":" + (t % 60).toFixed(2).padStart(5, "0").replace(".", ",")) : passo < 1 ? fmt(t) : fmtCurto(t)));
    regua.addEventListener("pointerdown", (ev) => {
      const ir = (e2) => { const r = regua.getBoundingClientRect(); buscar(Math.max(0, (e2.clientX - r.left) / pps)); };
      ir(ev);
      regua.setPointerCapture(ev.pointerId);
      regua.onpointermove = ir;
      regua.onpointerup = () => { regua.onpointermove = null; };
    });

    UI.cursor = h("div", { class: "cursor-t" }, h("span", { class: "cabeca" }));
    UI.cursor.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation();
      const dentro = UI.cursor.parentElement;
      UI.cursor.setPointerCapture(ev.pointerId);
      UI.cursor.onpointermove = (e2) => { const r = dentro.getBoundingClientRect(); buscar(Math.max(0, (e2.clientX - r.left) / pps)); };
      UI.cursor.onpointerup = () => { UI.cursor.onpointermove = null; };
    });

    const c = clipeSel(), escolhido = objetoSel();
    UI.btDesfazer = h("button", { class: "btn ferramenta", title: "Desfazer (Ctrl+Z)", onclick: () => voltarHistorico("desfazer") }, icone("voltar", 16), "Desfazer");
    UI.btRefazer = h("button", { class: "btn ferramenta", title: "Refazer (Ctrl+Y)", onclick: () => voltarHistorico("refazer") }, h("span", { style: { display: "inline-flex", transform: "scaleX(-1)" } }, icone("voltar", 16)), "Refazer");
    const zoom = h("input", { type: "range", min: "0", max: "100", "aria-label": "Zoom da linha do tempo", style: { width: "120px" },
      value: String(Math.round(Math.log(pps / 4) / Math.log(100) * 100)),
      oninput: (ev) => mudarZoom(null, 4 * Math.pow(100, ev.target.value / 100)) });
    const ferramentas = h("div", { class: "acoes" },
      UI.btDesfazer, UI.btRefazer,
      h("span", { class: "divisor" }),
      h("button", { class: "btn ferramenta", title: "Pôr um texto no ponto do cursor (T)", onclick: adicionarTexto }, icone("texto", 16), "Texto"),
      h("button", { class: "btn ferramenta", title: "Pôr um GIF ou adesivo", onclick: () => { S.abaDir = "gif"; limparEscolha(); } }, icone("gif", 16), "GIF"),
      h("button", { class: "btn ferramenta", title: "Pôr um vídeo ou uma foto por cima do vídeo principal, no ponto do cursor", onclick: () => UI.entradaSobre.click() }, icone("sobrepor", 16), "Sobrepor"),
      h("button", { class: "btn ferramenta", title: "Marcar ou apagar um ponto de animação no elemento escolhido, no cursor (K)", onclick: alternarPonto }, icone("losango", 16, "#FFD54A"), "Ponto"),
      h("button", { class: "btn ferramenta", disabled: !c, title: c || !escolhido ? "Dividir o clipe no cursor (S)" : "Só dá para dividir vídeos e fotos", onclick: () => c && dividirNoCursor(c) }, icone("tesoura", 16), "Dividir"),
      h("button", { class: "btn ferramenta", disabled: !escolhido, title: escolhido ? "Duplicar o " + escolhido.nome : "Escolha o que duplicar", onclick: () => duplicarObjeto(objetoSel()) }, icone("copiar", 16), "Duplicar"),
      h("button", { class: "btn ferramenta perigo", disabled: !escolhido, title: escolhido ? `Apagar o ${escolhido.nome} (Delete)` : "Escolha o que apagar", onclick: () => removerObjeto(objetoSel()) }, icone("lixo", 16), escolhido ? "Apagar " + escolhido.nome : "Apagar"),
      h("span", { style: { flex: 1 } }),
      h("span", { class: "tempo-t" }, dur ? `${S.ed.clipes.length} ${S.ed.clipes.length === 1 ? "clipe" : "clipes"} · ${fmt(dur)}` : "vazia"),
      h("span", { class: "divisor" }),
      h("button", { class: "btn ferramenta", "aria-label": "Diminuir o zoom", title: "Diminuir o zoom (-)", onclick: () => mudarZoom(1 / 1.5) }, "−"),
      zoom,
      h("button", { class: "btn ferramenta", "aria-label": "Aumentar o zoom", title: "Aumentar o zoom (+)", onclick: () => mudarZoom(1.5) }, "+"),
      h("button", { class: "btn ferramenta", title: "Mostrar o vídeo inteiro", onclick: () => { S.zoomT = null; desenharLinhaTempo(); } }, "Ajustar"));

    // nomes das pistas numa coluna fixa (como célula congelada); só as pistas rolam para os lados
    UI.pistas = h("div", { class: "pistas" });
    const dentro = h("div", { class: "pistas-dentro", style: { width: largura + "px" } },
      regua,
      UI.cursor,
      pista("Sobrepor", "sobre", blocosSobre.length ? blocosSobre : h("button", { class: "vazio-txt", onclick: (ev) => { ev.stopPropagation(); UI.entradaSobre.click(); } }, "+ clique para pôr um vídeo ou foto por cima (ou arraste um clipe para cá)")),
      pista("Vídeo", "alta", blocosClipes),
      pista("Camadas", "textos", blocosTexto.length ? blocosTexto : h("button", { class: "vazio-txt", onclick: (ev) => { ev.stopPropagation(); adicionarTexto(); } }, "+ clique para pôr um texto (ou use o botão GIF)")),
      pista("Legendas", "", blocosLeg.length ? blocosLeg : (L.ativa && dur ? h("span", { class: "apagado pequeno", style: { padding: "9px", position: "sticky", left: "0" } }, S.tr ? "sem fala detectada" : "a fala é detectada na etapa Legendas") : null)),
      pista("Narração", "", narr),
      pista("Trilha", "", trilha));
    UI.pistas.append(dentro);
    const faixaTextos = dentro.querySelector(".faixa.textos");
    if (faixaTextos) faixaTextos.style.height = alturaTextos + "px";
    const faixaSobre = dentro.querySelector(".faixa.sobre");
    faixaSobre.style.height = alturaSobre + "px";
    faixaSobre.addEventListener("dragover", (ev) => { if ([...ev.dataTransfer.types].includes("Files")) ev.preventDefault(); });
    faixaSobre.addEventListener("drop", (ev) => {
      const id = ev.dataTransfer.getData("text/onefeed-clipe"), movido = S.ed.clipes.find((x) => x.id === id);
      const t = Math.max(0, (ev.clientX - faixaSobre.getBoundingClientRect().left) / pps);
      if (!movido && !ev.dataTransfer.files.length) return;
      ev.preventDefault(); ev.stopPropagation();
      if (movido) sobreporClipe(movido, t); else adicionarArquivos([...ev.dataTransfer.files], { sobre: true, entra: t });
    });
    const altura = (classe) => (classe === "sobre" ? alturaSobre : classe === "alta" ? 52 : classe === "textos" ? alturaTextos : 30);
    const colunaRotulos = h("div", { class: "coluna-rotulos", "aria-hidden": "true" },
      h("span", { class: "rotulo regua-rotulo" }),
      ...rotulos.map(([nome, classe]) => h("span", { class: "rotulo", style: { height: altura(classe) + "px" } }, nome)));
    UI.pistas.addEventListener("wheel", (ev) => {
      if (!(ev.ctrlKey || ev.metaKey)) return;
      ev.preventDefault();
      mudarZoom(ev.deltaY < 0 ? 1.2 : 1 / 1.2);
    }, { passive: false });
    el.replaceChildren(ferramentas, h("div", { class: "area-tempo" }, colunaRotulos, UI.pistas));
    UI.pistas.scrollLeft = rolagem;
    atualizarBotoesHistorico();
    if (P.dur) UI.cursor.style.left = (P.tempo * pps) + "px";
  }

  /* Bloco de um vídeo por cima: arrastar muda quando aparece; as pontas cortam. */
  function blocoSobreposto(s, pps, topo) {
    const c = s.clipe, sel = c.id === S.sel, dur = s.saida_fim - s.saida_ini;
    gerarMiniaturas(c);
    const b = h("div", { class: "bloco-t video sobre" + (sel ? " sel" : ""), role: "button", tabindex: "0", "aria-label": "Vídeo por cima " + c.nome,
      title: c.nome + " · arraste para mudar quando aparece" + (sel ? "; puxe as pontas para cortar" : ""),
      onclick: (ev) => ev.stopPropagation(),
      style: { left: Math.round(s.saida_ini * pps) + "px", width: `calc(${Math.round(dur * pps)}px - 2px)`, top: topo + "px", height: "38px", bottom: "auto" } });
    const reg = miniaturas[c.arquivo];
    if (reg && reg.quadros.length) {
      const ladrilho = Math.max(16, Math.round(38 * reg.proporcao));
      const tira = h("div", { class: "tira" });
      for (let k = 0; k < Math.ceil(dur * pps / ladrilho); k++) {
        const orig = s.ini + Math.min(dur, (k + 0.5) * ladrilho / pps) * s.vel;
        const q = c.tipo === "foto" ? reg.quadros[0] : reg.quadros[Math.min(reg.quadros.length - 1, Math.floor(orig / reg.passo))];
        tira.append(h("img", { src: q, alt: "", draggable: "false", style: { width: ladrilho + "px" } }));
      }
      b.append(tira);
    }
    b.append(h("span", { class: "nome-bloco" }, c.nome));
    for (const [chaves, aba, classe] of [[c.ajuste.chaves, "ajustar", ""], [c.mascara.chaves, "mascara", " mascara"]]) for (const k of chaves || []) {
      if (k.t < -0.01 || k.t > dur + 0.01) continue;
      b.append(h("span", { class: "ponto-chave" + classe, style: { left: Math.round(k.t * pps) + "px" }, title: "Ponto de animação em " + fmt(s.saida_ini + k.t),
        onpointerdown: (ev) => { ev.stopPropagation(); ev.preventDefault(); if (!sel) selecionar(c.id, false); buscar(s.saida_ini + k.t + 0.001); S.abaDir = aba; desenharDireita(); } }));
    }
    if (sel) b.append(alcaDeSobreposto(c, "esq", b), alcaDeSobreposto(c, "dir", b));
    b.addEventListener("pointerdown", (ev) => {
      if (ev.target.classList.contains("alca") || ev.target.classList.contains("ponto-chave")) return;
      ev.stopPropagation();
      const x0 = ev.clientX, e0 = c.entra;
      let moveu = false;
      b.setPointerCapture(ev.pointerId);
      b.onpointermove = (e2) => {
        if (Math.abs(e2.clientX - x0) > 3) moveu = true;
        if (!moveu) return;
        c.entra = Math.round(Math.max(0, Math.min(Math.max(0, P.dur - 0.2), e0 + (e2.clientX - x0) / pps)) * 100) / 100;
        b.style.left = Math.round(c.entra * pps) + "px";
        S.versao++;
      };
      b.onpointerup = (e2) => {
        b.onpointermove = null; b.onpointerup = null;
        const r = b.parentElement.getBoundingClientRect();
        if (moveu) mudou();
        if (S.sel !== c.id) selecionar(c.id, false); else if (moveu) desenharDireita();
        buscar(moveu ? Math.max(c.entra, Math.min(P.tempo, c.entra + dur - 0.05)) : (e2.clientX - r.left) / pps);
      };
    });
    b.addEventListener("keydown", (ev) => { if (ev.key === "Enter") selecionar(c.id, true); });
    return b;
  }

  function alcaDeSobreposto(c, lado, bloco) {
    const a = h("span", { class: "alca " + lado, "aria-hidden": "true", title: lado === "esq" ? "Arraste para cortar o começo" : "Arraste para cortar o fim" });
    a.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation(); ev.preventDefault();
      const x0 = ev.clientX, c0 = { entra: c.entra, inicio: c.inicio, fim: c.fim, duracao: c.duracao };
      const pps = P.ppsTimeline || 50, foto = c.tipo === "foto", vel = foto ? 1 : (c.velocidade || 1);
      const r2 = (v) => Math.round(v * 100) / 100;
      a.setPointerCapture(ev.pointerId);
      a.onpointermove = (e2) => {
        const dt = (e2.clientX - x0) / pps;
        if (lado === "esq") {
          // o começo do bloco anda e o fim fica parado
          const d = foto ? Math.max(-c0.entra, Math.min(c0.duracao - 0.5, dt))
            : Math.max(-c0.entra, -c0.inicio / vel, Math.min((c0.fim - c0.inicio - 0.2) / vel, dt));
          c.entra = r2(c0.entra + d);
          if (foto) c.duracao = r2(c0.duracao - d); else c.inicio = r2(c0.inicio + d * vel);
        } else if (foto) c.duracao = r2(Math.max(0.5, Math.min(60, c0.duracao + dt)));
        else c.fim = r2(Math.min(c.duracao, Math.max(c0.inicio + 0.2, c0.fim + dt * vel)));
        S.versao++;
        const s = E.segmentosSobrepostos({ sobrepostos: [c] })[0];
        bloco.style.left = Math.round(s.saida_ini * pps) + "px";
        bloco.style.width = Math.max(6, (s.saida_fim - s.saida_ini) * pps - 2) + "px";
        buscar(lado === "esq" ? s.saida_ini + 0.01 : s.saida_fim - 0.05);
      };
      a.onpointerup = () => { a.onpointermove = null; mudou(); desenharDireita(); atualizarMidias(); };
    });
    return a;
  }

  function alcaDeTexto(x, lado, bloco) {
    const a = h("span", { class: "alca " + lado, "aria-hidden": "true", title: lado === "esq" ? "Arraste para mudar quando aparece" : "Arraste para mudar quando some" });
    a.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation(); ev.preventDefault();
      const x0 = ev.clientX, i0 = x.inicio, f0 = x.fim, pps = P.ppsTimeline || 50;
      a.setPointerCapture(ev.pointerId);
      a.onpointermove = (e2) => {
        const dt = (e2.clientX - x0) / pps;
        if (lado === "esq") x.inicio = Math.round(Math.max(0, Math.min(f0 - 0.2, i0 + dt)) * 100) / 100;
        else x.fim = Math.round(Math.max(i0 + 0.2, f0 + dt) * 100) / 100;
        bloco.style.left = Math.round(x.inicio * pps) + "px";
        bloco.style.width = Math.max(6, (x.fim - x.inicio) * pps - 2) + "px";
        buscar(lado === "esq" ? x.inicio + 0.01 : x.fim - 0.05);
      };
      a.onpointerup = () => { a.onpointermove = null; mudou(); desenharDireita(); };
    });
    return a;
  }

  function alcaDeCorte(c, lado, bloco) {
    const a = h("span", { class: "alca " + lado, "aria-hidden": "true", draggable: "false",
      title: lado === "esq" ? "Arraste para cortar o começo" : "Arraste para cortar o fim" });
    a.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation(); ev.preventDefault();
      P.cortando = true;
      bloco.draggable = false;
      a.setPointerCapture(ev.pointerId);
      const x0 = ev.clientX, c0 = { inicio: c.inicio, fim: c.fim, duracao: c.duracao };
      const pps = P.ppsTimeline || 50, vel = c.tipo === "foto" ? 1 : (c.velocidade || 1);
      const larg0 = bloco.getBoundingClientRect().width;
      const inicioBloco = (E.segmentos(S.ed, S.tr).find((s) => s.clipe.id === c.id) || { saida_ini: 0 }).saida_ini;
      a.onpointermove = (e2) => {
        const dt = (e2.clientX - x0) / pps;
        let novaLarg;
        if (c.tipo === "foto") {
          c.duracao = Math.round(Math.max(0.5, Math.min(30, c0.duracao + (lado === "dir" ? dt : -dt))) * 10) / 10;
          novaLarg = c.duracao * pps;
        } else if (lado === "esq") {
          c.inicio = Math.round(Math.max(0, Math.min(c0.fim - 0.2, c0.inicio + dt * vel)) * 100) / 100;
          novaLarg = larg0 - (c.inicio - c0.inicio) / vel * pps;
          P.tempo = inicioBloco; buscarOrigem(c, c.inicio);
        } else {
          c.fim = Math.round(Math.min(c.duracao, Math.max(c0.inicio + 0.2, c0.fim + dt * vel)) * 100) / 100;
          novaLarg = larg0 + (c.fim - c0.fim) / vel * pps;
          P.tempo = inicioBloco; buscarOrigem(c, c.fim - 0.05);
        }
        bloco.style.width = Math.max(6, novaLarg) + "px";
        S.versao++;
        if (UI.dicaCorte) UI.dicaCorte.textContent = c.tipo === "foto" ? fmt(c.duracao) : `${fmt(c.inicio)} → ${fmt(c.fim)}`;
      };
      UI.dicaCorte = h("span", { class: "dica-corte" });
      bloco.append(UI.dicaCorte);
      a.onpointerup = () => {
        a.onpointermove = null; P.cortando = false; P.mostrarOrigem = null; UI.dicaCorte = null;
        mudou(); desenharDireita(); atualizarMidias();
      };
    });
    return a;
  }

  // mostra na prévia o quadro de um momento do arquivo de origem do clipe (enquanto corta)
  function buscarOrigem(c, origem) {
    const v = midia(c.arquivo, c.tipo);
    if (v && c.tipo !== "foto") { P.mostrarOrigem = { clipe: c.id, origem }; if (!v.seeking) v.currentTime = origem; }
  }

  function duplicarClipe(c) {
    const novo = JSON.parse(JSON.stringify(c));
    novo.id = "c" + aleatorio(5);
    novo.nome = c.nome.replace(/ \(cópia\)$/, "") + " (cópia)";
    const lista = ehSobre(c) ? S.ed.sobrepostos : S.ed.clipes;
    if (ehSobre(c) && !(novo.ajuste.chaves || []).length) { novo.ajuste.x += 0.06; novo.ajuste.y += 0.04; }
    lista.splice(lista.indexOf(c) + 1, 0, novo);
    if (S.tr && S.tr.clipes && S.tr.clipes[c.id]) S.tr.clipes[novo.id] = S.tr.clipes[c.id];
    const corr = S.ed.legendas.correcoes;
    for (const k of Object.keys(corr)) if (k.startsWith(c.id + ":")) corr[novo.id + k.slice(c.id.length)] = corr[k];
    escolher("clipe", novo.id);
    mudou(); desenharDireita(); atualizarMidias();
  }

  // ======================================================================
  // TELA 2: LEGENDAS
  // ======================================================================
  // áudios fora dos clipes que viram legenda (mesma regra de onefeed/edicao.py e transcrever.py)
  function audiosExtras() {
    const A = S.ed.audio, lista = [];
    const N = A.narracao || {};
    if (N.ativa && N.fonte === "gravacao" && N.arquivo) lista.push({ chave: "__narracao", nome: "a narração gravada", assinatura: "narr:" + N.arquivo });
    const T = A.trilha;
    if (T && T.legendar) lista.push({ chave: "__trilha", nome: "a trilha de áudio", assinatura: T.fonte === "envio" ? "musica:" + T.arquivo : "url:" + T.url });
    return lista;
  }

  function clipesSemTranscricao() {
    const feitos = (S.tr && S.tr.clipes) || {};
    const clipes = S.ed.clipes.filter((c) => c.tipo !== "foto" && !feitos[c.id] && !Object.entries(feitos).some(([k, v]) => !k.startsWith("__") && v.arquivo === c.arquivo));
    const extras = audiosExtras().filter((x) => !feitos[x.chave] || feitos[x.chave].arquivo !== x.assinatura);
    return clipes.map((c) => ({ nome: c.nome })).concat(extras);
  }

  function fontesDeFala() {
    return S.ed.clipes.filter((c) => c.tipo !== "foto").length + audiosExtras().length;
  }

  function telaLegendas() {
    const L = S.ed.legendas;
    UI.linhaTempo = null;
    const principal = h("section", { class: "principal", "aria-label": "Texto da fala" });
    const lado = h("aside", { "aria-label": "Estilo da legenda" });
    montar(topoProjeto("legendas"), h("div", { class: "tela-dupla" }, principal, lado));

    // --- lado: prévia + estilo
    const palco = criarPrevia({ pequena: true });
    const estilos = h("div", { class: "estilos" });
    const desenharEstilos = () => estilos.replaceChildren(...Object.entries(E.ESTILOS).map(([id, est]) => {
      const amostra = h("span", {}, "Olá ", h("span", { style: { color: L.cor } }, "pessoal"));
      estiloDaLegenda(amostra, 0.24 / est.escala);
      amostra.style.padding = "2px 6px"; amostra.style.borderRadius = "4px";
      return h("button", { class: L.estilo === id ? "ativa" : "", "aria-pressed": String(L.estilo === id), onclick: () => { L.estilo = id; mudou(); desenharEstilos(); } },
        amostra, h("span", { class: "pequeno apagado" }, est.nome));
    }));
    const cores = h("div", { class: "cores" });
    const desenharCores = () => cores.replaceChildren(h("span", { style: { color: "#C8C8D4" } }, "Cor do destaque"),
      ...CORES.map(([cor, nome]) => h("button", { "aria-label": nome, "aria-pressed": String(L.cor === cor), class: L.cor === cor ? "ativa" : "", style: { background: cor }, onclick: () => { L.cor = cor; mudou(); desenharCores(); desenharEstilos(); } })),
      h("input", { type: "color", value: L.cor, "aria-label": "Outra cor", style: { width: "36px", height: "32px", border: 0, background: "none" }, onchange: (ev) => { L.cor = ev.target.value.toUpperCase(); mudou(); desenharCores(); desenharEstilos(); } }));
    desenharEstilos(); desenharCores();
    lado.append(
      h("div", { class: "linha", style: { alignItems: "flex-start", flexWrap: "nowrap", gap: "16px" } }, palco,
        h("div", { class: "coluna", style: { flex: 1, gap: "10px" } },
          h("h2", {}, "Estilo da legenda"),
          h("label", { class: "marcar" }, h("input", { type: "checkbox", checked: L.ativa, onchange: (ev) => { L.ativa = ev.target.checked; mudou(); } }), "Mostrar legendas no vídeo"),
          h("label", { class: "campo" }, "Posição", h("select", { onchange: (ev) => { L.posicao = ev.target.value; mudou(); } },
            ...[["embaixo", "Embaixo"], ["meio", "Meio"], ["em cima", "Em cima"]].map(([v, n]) => h("option", { value: v, selected: L.posicao === v }, n)))),
          h("label", { class: "campo" }, "Palavras por vez", h("select", { onchange: (ev) => { L.palavras_por_vez = parseInt(ev.target.value, 10); mudou(); desenharFrases(); } },
            ...[[3, "Até 3"], [1, "1 por vez"], [0, "Frase inteira"]].map(([v, n]) => h("option", { value: v, selected: L.palavras_por_vez === v }, n)))))),
      estilos, cores,
      deslizante("Tamanho do texto", L.tamanho || 100, 60, 160, 5, (v) => { L.tamanho = v; S.versao++; }, "%"),
      painelAnimacaoLegenda());

    // --- principal: transcrição
    const topo = h("div", { class: "coluna" });
    const frases = h("div", { class: "coluna", style: { gap: "10px" } });
    const legenda = h("div", { class: "linha pequeno apagado", style: { gap: "16px" } },
      h("span", { class: "linha", style: { gap: "6px" } }, h("span", { style: { width: "10px", height: "10px", borderRadius: "3px", background: "#83599F" } }), "Palavra falada agora"),
      h("span", { class: "linha", style: { gap: "6px" } }, h("span", { style: { width: "14px", height: "2px", background: "#F0A65A" } }), "Pouca certeza: vale conferir"),
      h("span", { class: "linha", style: { gap: "6px" } }, h("span", { style: { color: "#9EE6C4" } }, "Verde"), "= corrigida por você"));
    principal.append(topo, frases, legenda);

    function desenharTopo() {
      const faltam = clipesSemTranscricao();
      const trab = S.trabalho && S.trabalho.tipo === "transcrever" ? S.trabalho : null;
      const temVideo = fontesDeFala() > 0;
      const T = S.ed.audio.trilha;
      let caixa;
      if (trab && !trab.fim) {
        caixa = h("div", { class: "alerta info coluna", style: { alignItems: "stretch" } },
          h("strong", {}, "Detectando a fala…"),
          h("span", {}, trab.texto || "O GitHub está ouvindo os clipes. Leva de 1 a 4 minutos; pode continuar mexendo no vídeo."),
          h("div", { class: "progresso indeterminado" }, h("span", {})),
          trab.url ? h("a", { href: trab.url, target: "_blank", rel: "noopener", class: "pequeno" }, "Ver no GitHub") : null);
      } else if (trab && trab.erro) {
        caixa = h("div", { class: "alerta erro" }, icone("alerta"), h("span", { style: { flex: "1 1 240px" } }, "A detecção da fala falhou. " + trab.erro),
          trab.url ? h("a", { href: trab.url, target: "_blank", rel: "noopener" }, "Ver o erro") : null,
          h("button", { class: "btn", onclick: () => transcrever(false) }, "Tentar de novo"));
      } else if (!temVideo) {
        caixa = h("div", { class: "alerta info" }, T
          ? "Os clipes deste vídeo são fotos. Se a trilha de áudio tem voz ou letra, marque \"Legendar a trilha de áudio\" logo abaixo e clique em Detectar a fala."
          : "Este vídeo só tem fotos e não tem áudio com fala. Para ter legenda: grave sua voz ou use a voz sintética (aba Áudio da etapa Editar), ou envie uma trilha com voz e marque para legendá-la.");
      } else if (!S.tr || faltam.length === fontesDeFala()) {
        caixa = h("div", { class: "alerta info", style: { alignItems: "center" } },
          h("span", { style: { flex: "1 1 260px" } }, "Para legendar o que é falado, o One Feed ouve o áudio e escreve as palavras. Depois é só conferir aqui."),
          h("button", { class: "btn principal", onclick: () => transcrever(false) }, "Detectar a fala"));
      } else {
        caixa = h("div", { class: "alerta ok", style: { alignItems: "center" } }, icone("ok", 20, "#5FD3A0"),
          h("span", { style: { flex: "1 1 240px" } }, faltam.length ? `Fala detectada. Ainda falta ouvir: ${faltam.map((f) => f.nome).join(", ")}.` : "Fala detectada. Confira as palavras: clique em uma para corrigir."),
          faltam.length ? h("button", { class: "btn", onclick: () => transcrever(false) }, "Ouvir o que falta") : null,
          h("button", { class: "btn vazado", onclick: () => { if (confirm("Ouvir tudo de novo? As palavras que você corrigiu continuam corrigidas.")) transcrever(true); } }, "Detectar de novo"));
      }
      const N = S.ed.audio.narracao;
      const opcaoTrilha = T ? h("label", { class: "marcar" },
        h("input", { type: "checkbox", checked: !!T.legendar, onchange: (ev) => { T.legendar = ev.target.checked; mudou(); desenharTopo(); desenharFrases(); } }),
        `Legendar a trilha de áudio "${T.titulo || "música"}" (quando ela tem voz ou letra)`) : null;
      topo.replaceChildren(...[caixa, opcaoTrilha,
        N.ativa && N.fonte !== "gravacao" && (N.texto || "").trim() ? h("span", { class: "apagado pequeno" }, "A narração com voz sintética também vira legenda, com o mesmo estilo, no vídeo final.") : null].filter(Boolean));
      UI.redesenharTopoLegendas = desenharTopo;
    }

    let editando = null;
    function desenharFrases() {
      const palavras = E.palavrasNoVideo(Object.assign({}, S.ed, { legendas: Object.assign({}, L, { correcoes: {} }) }), S.tr);
      const corr = L.correcoes;
      const grupos = E.blocosDeLegenda(palavras, 0);
      UI.palavras = [];
      if (!grupos.length) { frases.replaceChildren(); return; }
      frases.replaceChildren(...grupos.map((g) => {
        const linha = h("div", { class: "frase" }, h("span", { class: "quando" }, `${fmt(g.i)} – ${fmt(g.f)}`));
        const caixaPalavras = h("div", { class: "palavras" });
        for (const w of g.palavras) {
          const atual = w.chave in corr ? corr[w.chave] : w.t;
          if (editando === w.chave) {
            const inp = h("input", { class: "palavra-edicao", value: atual, "aria-label": "Corrigir palavra" });
            const terminar = (gravar) => {
              if (gravar) {
                const novo = inp.value.trim();
                if (novo === w.t) delete corr[w.chave]; else corr[w.chave] = novo;
                mudou();
              }
              editando = null; desenharFrases();
            };
            inp.addEventListener("keydown", (ev) => { if (ev.key === "Enter") terminar(true); if (ev.key === "Escape") terminar(false); });
            inp.addEventListener("blur", () => terminar(true));
            caixaPalavras.append(inp);
            setTimeout(() => { inp.focus(); inp.select(); }, 0);
            continue;
          }
          const apagada = w.chave in corr && !String(corr[w.chave]).trim();
          const b = h("button", { class: "palavra" + (w.p < 0.6 && !(w.chave in corr) ? " duvida" : "") + (w.chave in corr ? " mudou" : ""),
            title: apagada ? "Palavra apagada (clique para trazer de volta)" : "Clique para corrigir", style: apagada ? { textDecoration: "line-through", opacity: ".5" } : null,
            onclick: () => { buscar(w.i + 0.01); editando = w.chave; desenharFrases(); } }, apagada ? w.t : atual);
          b.dataset.i = w.i; b.dataset.f = w.f;
          UI.palavras.push(b);
          caixaPalavras.append(b);
        }
        linha.append(caixaPalavras);
        linha.dataset.i = g.i; linha.dataset.f = g.f;
        return linha;
      }));
    }
    P.aoMudarTempo = (t) => {
      for (const b of UI.palavras || []) b.classList.toggle("agora", t >= +b.dataset.i && t < +b.dataset.f + 0.05);
      frases.querySelectorAll(".frase").forEach((l) => l.classList.toggle("ativa", t >= +l.dataset.i && t < +l.dataset.f + 0.3));
    };
    UI.redesenharFrases = desenharFrases;
    desenharTopo();
    desenharFrases();
    buscar(P.tempo);
  }

  function painelAnimacaoLegenda() {
    const L = S.ed.legendas;
    const A = L.animacao = Object.assign({ entrada: "nenhuma", saida: "nenhuma", destaque: "cor", duracao: 0.25 }, L.animacao || {});
    const caixa = h("div", { class: "cartao coluna", style: { gap: "10px" } });
    const testar = () => {
      const b = P.blocos.find((x) => x.f > P.tempo + 0.05) || P.blocos[0];
      if (b) { buscar(b.i); if (!P.tocando) alternarTocar(true); }
    };
    const grupo = (rotulo, lista, chave) => [h("span", { class: "campo" }, rotulo), h("div", { class: "linha" }, ...lista.map(([id, nome]) =>
      h("button", { class: "pilula" + (A[chave] === id ? " ativa" : ""), "aria-pressed": String(A[chave] === id), onclick: () => { A[chave] = id; mudou(); desenhar(); testar(); } }, nome)))];
    function desenhar() {
      caixa.replaceChildren(
        h("strong", {}, "Animação da legenda"),
        ...grupo("Entrada de cada frase", [["nenhuma", "Nenhuma"], ["aparecer", "Aparecer"], ["pop", "Pop"], ["subir", "Subir"], ["zoom", "Zoom"], ["direita", "Deslizar"], ["palavra", "Palavra por palavra"]], "entrada"),
        ...grupo("Saída", [["nenhuma", "Nenhuma"], ["sumir", "Sumir"], ["subir", "Subir"], ["descer", "Descer"], ["encolher", "Encolher"]], "saida"),
        ...grupo("Destaque da palavra falada", [["cor", "Cor"], ["pulo", "Cor + pulinho"], ["caixa", "Caixa colorida"], ["nenhum", "Sem destaque"]], "destaque"),
        deslizante("Duração da transição", Math.round(A.duracao * 100) / 100, 0.1, 0.6, 0.05, (v) => { A.duracao = v; S.versao++; }, " s"));
    }
    desenhar();
    return caixa;
  }

  async function transcrever(deNovo) {
    if (enviosPendentes()) return avisar("Espere terminar o envio dos arquivos (veja no topo).");
    if (enviosComErro().length) return avisar("Algum arquivo não foi enviado. Remova o clipe e adicione de novo.");
    if (!fontesDeFala()) return;
    S.trabalho = { tipo: "transcrever", desde: new Date(), texto: "Chamando o GitHub…" };
    if (UI.redesenharTopoLegendas) UI.redesenharTopoLegendas();
    try {
      await salvarAgora();
      await GH.chamarWorkflow("transcrever.yml", { projeto: S.ed.id, de_novo: deNovo ? "sim" : "não" });
      const ok = await acompanhar("transcrever.yml", S.trabalho, () => UI.redesenharTopoLegendas && UI.redesenharTopoLegendas());
      if (ok) {
        const tr = await GH.lerJSON(caminhoProjeto("transcricao.json"));
        S.tr = tr ? tr.dados : S.tr;
        S.versao++;
        S.trabalho = null;
        avisar("Fala detectada!");
      }
    } catch (e) {
      S.trabalho = Object.assign(S.trabalho || {}, { fim: true, erro: mensagemErro(e) });
    }
    if (S.tela === "legendas" && UI.redesenharTopoLegendas) { UI.redesenharTopoLegendas(); UI.redesenharFrases(); }
  }

  /* Acompanha um workflow até terminar. Devolve true se deu certo. */
  async function acompanhar(arquivo, trab, aoAtualizar) {
    const id = S.ed.id;
    let run = null;
    for (let n = 0; n < 400; n++) {
      await esperar(n < 3 ? 4000 : 7000);
      if (!S.ed || S.ed.id !== id) return false;
      try { run = await GH.execucao(arquivo, id, trab.desde); } catch (e) { continue; }
      if (!run) { trab.texto = "Esperando o GitHub começar…"; aoAtualizar(); continue; }
      trab.url = run.html_url;
      if (run.status === "completed") {
        trab.fim = true;
        if (run.conclusion === "success") return true;
        trab.erro = run.conclusion === "cancelled" ? "Foi cancelado." : "Veja o motivo no GitHub.";
        aoAtualizar();
        return false;
      }
      trab.texto = run.status === "queued" ? "Na fila do GitHub…" : trab.textoRodando || "Trabalhando…";
      aoAtualizar();
    }
    trab.fim = true; trab.erro = "Demorou demais. Veja no GitHub.";
    return false;
  }

  // ======================================================================
  // TELA 3: PUBLICAR
  // ======================================================================
  function telaPublicar() {
    UI.linhaTempo = null;
    const Pub = S.ed.publicacao;
    const resumo = h("section", { class: "resumo-post", "aria-label": "Resumo do post" });
    const redes = h("section", { class: "redes", "aria-label": "Redes" });
    montar(topoProjeto("publicar"), h("div", { class: "publicar" }, resumo, redes));

    // capa (miniatura) + título + legenda
    const palco = criarPrevia({ pequena: true });
    palco.style.width = "110px"; palco.style.height = Math.round(110 * P.H / P.W) + "px";
    P.largura = 110; P.altura = Math.round(110 * P.H / P.W);
    palco.querySelector(".controles").remove();
    const tr = S.ed.audio.trilha;
    const credito = tr && tr.fonte === "openverse" && !["cc0", "pdm"].includes((tr.licenca || "").toLowerCase())
      ? `🎵 ${tr.titulo || "Música"}${tr.autor ? " — " + tr.autor : ""} (CC ${(tr.licenca || "").toUpperCase()}${tr.licenca_versao ? " " + tr.licenca_versao : ""})` : "";
    resumo.append(...[
      h("div", { class: "linha", style: { alignItems: "flex-start", flexWrap: "nowrap", gap: "14px" } }, palco,
        h("div", { class: "coluna", style: { gap: "6px" } },
          h("span", { class: "apagado pequeno" }, `${fmtCurto(E.duracaoTotal(S.ed, S.tr))} · ${S.ed.formato}`),
          h("a", { href: `#/p/${S.ed.id}`, class: "pequeno", onclick: () => { S.abaDir = "capa"; } }, "Trocar capa"))),
      h("label", { class: "campo" }, "Título (YouTube e Facebook)",
        h("input", { value: Pub.titulo || S.ed.titulo, maxlength: "95", oninput: (ev) => { Pub.titulo = ev.target.value; mudou(); } })),
      h("label", { class: "campo" }, "Legenda do post (vale para todas as redes)",
        h("textarea", { rows: "8", value: Pub.legenda || "", maxlength: "2200", placeholder: "Escreva o texto do post, com #hashtags.", oninput: (ev) => { Pub.legenda = ev.target.value; mudou(); } })),
      credito ? h("span", { class: "apagado pequeno" }, "No fim da legenda entra o crédito da música, que a licença exige: ", h("br"), credito) : null,
      h("span", { class: "apagado pequeno" }, 'Quer um texto diferente numa rede? Use "Legenda própria" no cartão dela.')].filter(Boolean));

    const rodape = h("div", { class: "rodape-publicar" });
    const progresso = h("div", { class: "coluna" });

    function cartaoRede(r) {
      const cfg = Pub.redes[r.id] = Pub.redes[r.id] || { ativa: false, quando: "", agora: false, legenda: "" };
      const ligada = !!cfg.ativa;
      const [data, hora] = (cfg.quando || "").split(" ");
      const chave = h("button", { class: "chave", role: "switch", "aria-checked": String(ligada), "aria-label": `Publicar no ${r.nome}`,
        onclick: () => { cfg.ativa = !cfg.ativa; mudou(); desenharRedes(); } }, h("span", {}));
      const juntar = (d, hh) => { cfg.quando = d && hh ? `${d} ${hh}` : (d ? `${d} ${hh || ""}`.trim() : ""); mudou(); desenharRodape(); };
      const inData = h("input", { type: "date", value: data || "", "aria-label": "Data", min: hoje(), onchange: (ev) => juntar(ev.target.value, inHora.value) });
      const inHora = h("input", { type: "time", value: hora || "", "aria-label": "Hora", onchange: (ev) => juntar(inData.value, ev.target.value) });
      const modo = h("select", { "aria-label": "Quando", onchange: (ev) => { cfg.agora = ev.target.value === "agora"; mudou(); desenharRedes(); } },
        h("option", { value: "agendar", selected: !cfg.agora }, "Agendar"), h("option", { value: "agora", selected: !!cfg.agora }, "Assim que o vídeo ficar pronto"));
      const temPropria = cfg.legenda != null && cfg.legenda !== "" || cfg._abrir;
      const cartao = h("div", { class: "rede" + (ligada ? "" : " desligada") },
        h("div", { class: "cab" },
          h("div", { class: "sigla", style: { background: r.cor } }, r.sigla),
          h("div", { class: "nome" }, h("span", { style: { fontWeight: 600 } }, r.nome)),
          ligada ? h("div", { class: "quando" }, modo, cfg.agora ? null : inData, cfg.agora ? null : inHora) : h("span", { class: "apagado pequeno" }, "Não publicar"),
          chave));
      if (ligada) {
        cartao.append(h("div", { class: "extra" },
          h("div", { class: "linha" },
            h("button", { class: "btn vazado", style: { padding: "6px 10px", minHeight: "34px" }, onclick: () => {
              if (temPropria) { cfg.legenda = ""; delete cfg._abrir; } else cfg._abrir = true;
              mudou(); desenharRedes();
            } }, temPropria ? "Usar a legenda geral" : "Legenda própria"),
            h("span", { class: "apagado pequeno" }, r.dica)),
          temPropria ? h("textarea", { class: "caixa", rows: "3", value: cfg.legenda || "", maxlength: "2200", "aria-label": "Legenda própria para " + r.nome,
            placeholder: "Texto só para esta rede", oninput: (ev) => { cfg.legenda = ev.target.value; mudou(); } }) : null));
      }
      return cartao;
    }

    function desenharRedes() {
      redes.replaceChildren(
        h("div", { class: "linha", style: { gap: "10px" } },
          h("h2", { style: { fontSize: "18px", flex: "1 1 200px" } }, "Quando publicar em cada rede"),
          h("button", { class: "btn", onclick: () => {
            const primeira = REDES.map((r) => Pub.redes[r.id]).find((c) => c && c.ativa && !c.agora && /\d{2}:\d{2}$/.test(c.quando || ""));
            if (!primeira) return avisar("Preencha a data e a hora de uma rede primeiro.");
            for (const r of REDES) { const c = Pub.redes[r.id]; if (c && c.ativa) { c.quando = primeira.quando; c.agora = false; } }
            mudou(); desenharRedes();
          } }, "Mesmo horário para todas")),
        ...REDES.map(cartaoRede), rodape, progresso);
      desenharRodape();
    }

    function problemas() {
      const lista = [];
      if (!S.ed.clipes.length) lista.push("A linha do tempo está vazia.");
      if (enviosPendentes()) lista.push("Ainda estou enviando arquivos (veja no topo).");
      if (enviosComErro().length) lista.push("Algum arquivo não foi enviado: remova o clipe com aviso e adicione de novo.");
      const ligadas = REDES.filter((r) => Pub.redes[r.id] && Pub.redes[r.id].ativa);
      if (!ligadas.length) lista.push("Ligue pelo menos uma rede.");
      for (const r of ligadas) {
        const c = Pub.redes[r.id];
        if (c.agora) continue;
        if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(c.quando || "")) lista.push(`${r.nome.split(" ·")[0]}: falta a data ou a hora.`);
        else if (c.quando < agoraTexto()) lista.push(`${r.nome.split(" ·")[0]}: ${dataBR(c.quando)} já passou.`);
      }
      return lista;
    }

    function desenharRodape() {
      const lig = REDES.filter((r) => Pub.redes[r.id] && Pub.redes[r.id].ativa);
      const datas = lig.map((r) => Pub.redes[r.id]).map((c) => (c.agora ? agoraTexto() : c.quando)).filter((q) => /\d{2}:\d{2}$/.test(q || "")).sort();
      const montando = S.trabalho && S.trabalho.tipo === "montar" && !S.trabalho.fim;
      rodape.replaceChildren(
        h("span", { style: { flex: "1 1 260px", color: "#C8C8D4" } },
          `${lig.length} de 5 redes` + (datas.length ? ` · o primeiro post sai em ${dataBR(datas[0])} (horário de Brasília)` : "")),
        h("button", { class: "btn", onclick: async () => { try { await salvarAgora(); avisar("Rascunho salvo."); } catch (e) { avisar(mensagemErro(e)); } } }, "Salvar rascunho"),
        h("button", { class: "btn principal", disabled: !!montando, onclick: agendar }, S.ed.estado === "agendado" ? "Montar de novo e reagendar" : "Agendar publicações"));
    }

    function desenharProgresso() {
      const t = S.trabalho && S.trabalho.tipo === "montar" ? S.trabalho : null;
      if (!t) { progresso.replaceChildren(); return; }
      if (!t.fim) {
        progresso.replaceChildren(h("div", { class: "alerta info coluna", style: { alignItems: "stretch" } },
          h("strong", {}, "Montando o vídeo…"),
          h("span", {}, t.texto || "O GitHub está juntando os clipes, a música, a narração e as legendas. Leva de 2 a 8 minutos. Pode fechar esta página: o agendamento acontece sozinho."),
          h("div", { class: "progresso indeterminado" }, h("span", {})),
          t.url ? h("a", { href: t.url, target: "_blank", rel: "noopener", class: "pequeno" }, "Acompanhar no GitHub") : null));
      } else if (t.erro) {
        progresso.replaceChildren(h("div", { class: "alerta erro" }, icone("alerta"),
          h("span", { style: { flex: "1 1 240px" } }, "Não consegui montar o vídeo. " + t.erro),
          t.url ? h("a", { href: t.url, target: "_blank", rel: "noopener" }, "Ver o erro") : null));
      } else {
        const pubs = (t.projeto && t.projeto.publicacoes) || [];
        progresso.replaceChildren(h("div", { class: "alerta ok coluna", style: { alignItems: "stretch" } },
          h("strong", { class: "linha" }, icone("ok", 20, "#5FD3A0"), "Pronto! O vídeo foi montado e agendado."),
          h("ul", { style: { margin: 0, paddingLeft: "20px" } }, ...pubs.map((p) => {
            const r = REDES.find((x) => x.id === p.rede);
            return h("li", {}, `${r ? r.nome.split(" ·")[0] : p.rede}: ${p.status === "publicado" ? "já publicado" : dataBR(p.quando)}`);
          })),
          h("div", { class: "linha" },
            h("a", { class: "btn", href: `https://github.com/${GH.repo}/releases/download/videos/${encodeURIComponent(S.ed.id)}.mp4`, target: "_blank", rel: "noopener" }, "Baixar o vídeo pronto"),
            h("a", { class: "btn principal", href: "#/" }, "Ir para Meus vídeos"))));
      }
    }
    UI.desenharProgresso = () => { if (S.tela === "publicar") { desenharProgresso(); desenharRodape(); } };

    async function agendar() {
      const erros = problemas();
      if (erros.length) {
        progresso.replaceChildren(h("div", { class: "alerta aviso coluna", style: { alignItems: "stretch" } },
          h("strong", {}, "Antes de agendar:"), h("ul", { style: { margin: 0, paddingLeft: "20px" } }, ...erros.map((e) => h("li", {}, e)))));
        return;
      }
      S.trabalho = { tipo: "montar", desde: new Date() };
      S.ed.estado = "montando";
      S.ed.montagem_pedida_em = new Date().toISOString();
      desenharProgresso(); desenharRodape();
      try {
        await salvarAgora();
        await GH.chamarWorkflow("renderizar.yml", { projeto: S.ed.id });
        await terminarMontagem();
      } catch (e) {
        S.trabalho.fim = true; S.trabalho.erro = mensagemErro(e);
        UI.desenharProgresso();
      }
    }

    desenharRedes();
    desenharProgresso();
  }

  async function terminarMontagem() {
    const t = S.trabalho;
    const ok = await acompanhar("renderizar.yml", t, () => UI.desenharProgresso && UI.desenharProgresso());
    if (ok) {
      const [ed, pr] = await Promise.all([GH.lerJSON(caminhoProjeto("edicao.json")), GH.lerJSON(caminhoProjeto("projeto.json"))]);
      if (ed) { S.ed = completar(ed.dados); S.sha = ed.sha; S.versao++; }
      t.projeto = pr && pr.dados;
    } else if (S.ed && S.ed.estado === "montando") {
      S.ed.estado = "rascunho";
      mudou();
    }
    if (UI.desenharProgresso) UI.desenharProgresso();
  }

  async function retomarMontagem() {
    const desde = S.ed.montagem_pedida_em ? new Date(S.ed.montagem_pedida_em) : new Date(Date.now() - 3600000);
    S.trabalho = { tipo: "montar", desde };
    terminarMontagem();
  }

  // versão carregada (aparece em Meus vídeos), para saber se o navegador pegou a mais nova
  const VERSAO = ((document.currentScript && document.currentScript.src.match(/[?&]v=([a-z0-9]+)/)) || [, "local"])[1];
  // para diagnóstico no console do navegador (não contém a chave de acesso)
  window.__onefeed = { S, P };

  // ======================================================================
  rotear();
})();
