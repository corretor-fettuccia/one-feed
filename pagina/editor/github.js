/* Conversa com o GitHub pelo navegador: lê e salva os projetos, envia os arquivos
   para o ramo "envios" e chama os workflows. Usa a chave de acesso que o dono colou
   na tela de configuração; ela fica só neste navegador. */
(function (raiz) {
  "use strict";

  const API = "https://api.github.com";
  const PARTE = 8 * 1024 * 1024; // 8 MB por parte (o GitHub aceita até 100 MB por arquivo)
  const RAMO_ENVIOS = "envios";
  const CHAVE_TOKEN = "onefeed_token";

  function descobrirRepo() {
    const salvo = localStorage.getItem("onefeed_repo");
    if (salvo) return salvo;
    const host = location.hostname;
    if (host.endsWith(".github.io")) {
      const dono = host.replace(".github.io", "");
      const nome = location.pathname.split("/").filter(Boolean)[0] || "one-feed";
      return dono + "/" + nome;
    }
    return "corretor-fettuccia/one-feed";
  }

  const GH = {
    repo: descobrirRepo(),
    ramo: "main",
    get token() { try { return localStorage.getItem(CHAVE_TOKEN) || ""; } catch (e) { return ""; } },
    set token(v) { try { if (v) localStorage.setItem(CHAVE_TOKEN, v); else localStorage.removeItem(CHAVE_TOKEN); } catch (e) { /* sem armazenamento */ } },
  };

  class ErroGitHub extends Error {
    constructor(status, mensagem) { super(mensagem); this.status = status; }
  }

  async function api(caminho, opcoes = {}) {
    const cab = Object.assign({
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    }, opcoes.headers || {});
    if (GH.token) cab.Authorization = "Bearer " + GH.token;
    let corpo = opcoes.body;
    if (corpo && typeof corpo !== "string") { corpo = JSON.stringify(corpo); cab["Content-Type"] = "application/json"; }
    const url = caminho.startsWith("http") ? caminho : API + caminho;
    let r;
    try {
      r = await fetch(url, { method: opcoes.method || "GET", headers: cab, body: corpo, cache: "no-store" });
    } catch (e) {
      throw new ErroGitHub(0, "sem conexão com o GitHub. Confira a internet e tente de novo.");
    }
    if (r.status === 204) return null;
    if (!r.ok) {
      let msg = "";
      try { msg = (await r.json()).message || ""; } catch (e) { /* sem corpo */ }
      if (r.status === 401) msg = "a chave de acesso não foi aceita (expirou ou foi apagada).";
      if (r.status === 403 && /not accessible by personal access token/i.test(msg))
        msg = "a chave de acesso não tem permissão para isso. Confira se Contents e Actions estão em \"Read and write\" e se o projeto one-feed está marcado na chave.";
      if (r.status === 403 && /rate limit/i.test(msg)) msg = "o GitHub pediu uma pausa (muitos pedidos). Tente em alguns minutos.";
      throw new ErroGitHub(r.status, msg || "erro " + r.status);
    }
    if (opcoes.bruto) return r;
    return r.json();
  }

  // ---------- texto <-> base64 ----------
  function paraBase64(texto) {
    const bytes = new TextEncoder().encode(texto);
    let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function deBase64(b64) {
    const bin = atob((b64 || "").replace(/\s/g, ""));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function blobParaBase64(blob) {
    return new Promise((ok, falha) => {
      const leitor = new FileReader();
      leitor.onload = () => ok(String(leitor.result).split(",")[1] || "");
      leitor.onerror = () => falha(leitor.error);
      leitor.readAsDataURL(blob);
    });
  }

  // ---------- arquivos do ramo principal (projetos/) ----------
  async function lerArquivo(caminho) {
    try {
      const d = await api(`/repos/${GH.repo}/contents/${caminho}?ref=${GH.ramo}`);
      let texto;
      if (d.encoding === "base64" && d.content) texto = deBase64(d.content);
      else {
        const r = await api(`/repos/${GH.repo}/git/blobs/${d.sha}`, { headers: { Accept: "application/vnd.github.raw+json" }, bruto: true });
        texto = await r.text();
      }
      return { texto, sha: d.sha };
    } catch (e) {
      if (e.status === 404) return null;
      throw e;
    }
  }

  async function lerJSON(caminho) {
    const a = await lerArquivo(caminho);
    if (!a) return null;
    try { return { dados: JSON.parse(a.texto), sha: a.sha }; } catch (e) { return null; }
  }

  async function salvarArquivo(caminho, texto, sha, mensagem) {
    const corpo = { message: mensagem, content: paraBase64(texto), branch: GH.ramo };
    for (let tentativa = 0; tentativa < 4; tentativa++) {
      if (sha) corpo.sha = sha; else delete corpo.sha;
      try {
        const r = await api(`/repos/${GH.repo}/contents/${caminho}`, { method: "PUT", body: corpo });
        return r.content.sha;
      } catch (e) {
        if (e.status !== 409 && e.status !== 422) throw e;
        // alguém (um workflow) mexeu no arquivo: pega a versão atual e grava a nossa por cima
        const atual = await lerArquivo(caminho);
        sha = atual ? atual.sha : null;
      }
    }
    throw new ErroGitHub(409, "não consegui salvar: o arquivo mudou várias vezes seguidas");
  }

  async function listarPasta(caminho, ramo) {
    try {
      const d = await api(`/repos/${GH.repo}/contents/${caminho}?ref=${ramo || GH.ramo}`);
      return Array.isArray(d) ? d : [];
    } catch (e) {
      if (e.status === 404) return [];
      throw e;
    }
  }

  // ---------- ramo "envios": arquivos grandes em partes ----------
  async function garantirRamoEnvios() {
    try {
      const ref = await api(`/repos/${GH.repo}/git/ref/heads/${RAMO_ENVIOS}`);
      return ref.object.sha;
    } catch (e) {
      if (e.status !== 404) throw e;
    }
    const leia = await api(`/repos/${GH.repo}/git/blobs`, { method: "POST", body: {
      content: "Arquivos enviados pelo editor do One Feed (vídeos, fotos, músicas). Não edite à mão.\n", encoding: "utf-8" } });
    const arvore = await api(`/repos/${GH.repo}/git/trees`, { method: "POST", body: {
      tree: [{ path: "LEIA-ME.txt", mode: "100644", type: "blob", sha: leia.sha }] } });
    const commit = await api(`/repos/${GH.repo}/git/commits`, { method: "POST", body: {
      message: "Início dos envios do editor", tree: arvore.sha, parents: [] } });
    try {
      await api(`/repos/${GH.repo}/git/refs`, { method: "POST", body: { ref: "refs/heads/" + RAMO_ENVIOS, sha: commit.sha } });
    } catch (e) {
      if (e.status !== 422) throw e; // outro envio criou ao mesmo tempo
    }
    const ref = await api(`/repos/${GH.repo}/git/ref/heads/${RAMO_ENVIOS}`);
    return ref.object.sha;
  }

  /* Envia um arquivo para envios/<caminho>.000, .001... aoAvancar(fração de 0 a 1). */
  async function enviarArquivo(caminho, arquivo, aoAvancar) {
    const total = Math.max(1, Math.ceil(arquivo.size / PARTE));
    const entradas = [];
    for (let n = 0; n < total; n++) {
      const pedaco = arquivo.slice(n * PARTE, (n + 1) * PARTE);
      let blob;
      for (let tentativa = 0; ; tentativa++) {
        try {
          blob = await api(`/repos/${GH.repo}/git/blobs`, { method: "POST", body: {
            content: await blobParaBase64(pedaco), encoding: "base64" } });
          break;
        } catch (e) {
          if (tentativa >= 2 || (e.status && e.status < 500 && e.status !== 0)) throw e;
          await new Promise((ok) => setTimeout(ok, 2000 * (tentativa + 1)));
        }
      }
      entradas.push({ path: `${caminho}.${String(n).padStart(3, "0")}`, mode: "100644", type: "blob", sha: blob.sha });
      if (aoAvancar) aoAvancar((n + 1) / total * 0.97);
    }
    for (let tentativa = 0; tentativa < 6; tentativa++) {
      const base = await garantirRamoEnvios();
      const commitBase = await api(`/repos/${GH.repo}/git/commits/${base}`);
      const arvore = await api(`/repos/${GH.repo}/git/trees`, { method: "POST", body: {
        base_tree: commitBase.tree.sha, tree: entradas } });
      const commit = await api(`/repos/${GH.repo}/git/commits`, { method: "POST", body: {
        message: "Envio: " + caminho, tree: arvore.sha, parents: [base] } });
      try {
        await api(`/repos/${GH.repo}/git/refs/heads/${RAMO_ENVIOS}`, { method: "PATCH", body: { sha: commit.sha, force: false } });
        if (aoAvancar) aoAvancar(1);
        return;
      } catch (e) {
        if (e.status !== 422 && e.status !== 409) throw e;
        await new Promise((ok) => setTimeout(ok, 800 + Math.random() * 1500)); // outro envio terminou antes
      }
    }
    throw new ErroGitHub(409, "não consegui registrar o envio, tente de novo");
  }

  /* Baixa um arquivo enviado (juntando as partes) e devolve um Blob. */
  async function baixarEnviado(pasta, nome, tipo) {
    const itens = await listarPasta(pasta, RAMO_ENVIOS);
    const partes = itens.filter((i) => i.name.startsWith(nome + ".") && /^\d{3}$/.test(i.name.slice(nome.length + 1)))
      .sort((a, b) => a.name.localeCompare(b.name));
    if (!partes.length) return null;
    const pedacos = [];
    for (const p of partes) {
      const r = await api(`/repos/${GH.repo}/git/blobs/${p.sha}`, { headers: { Accept: "application/vnd.github.raw+json" }, bruto: true });
      pedacos.push(await r.blob());
    }
    return new Blob(pedacos, { type: tipo || "" });
  }

  async function listarEnviados(pasta) {
    const itens = await listarPasta(pasta, RAMO_ENVIOS);
    const nomes = new Set();
    for (const i of itens) {
      const m = /^(.*)\.\d{3}$/.exec(i.name);
      if (m) nomes.add(m[1]);
    }
    return [...nomes];
  }

  // ---------- excluir ----------
  /* Lista todos os arquivos dentro de uma pasta (e subpastas) de um ramo. */
  async function arquivosDaPasta(pasta, ramo) {
    let ref;
    try { ref = await api(`/repos/${GH.repo}/git/ref/heads/${ramo}`); }
    catch (e) { if (e.status === 404) return []; throw e; }
    const commit = await api(`/repos/${GH.repo}/git/commits/${ref.object.sha}`);
    const arvore = await api(`/repos/${GH.repo}/git/trees/${commit.tree.sha}?recursive=1`);
    return (arvore.tree || []).filter((i) => i.type === "blob" && i.path.startsWith(pasta + "/")).map((i) => i.path);
  }

  /* Apaga arquivos de um ramo num único registro (commit). */
  async function removerDoRamo(ramo, caminhos, mensagem) {
    if (!caminhos.length) return;
    for (let tentativa = 0; tentativa < 6; tentativa++) {
      const ref = await api(`/repos/${GH.repo}/git/ref/heads/${ramo}`);
      const base = await api(`/repos/${GH.repo}/git/commits/${ref.object.sha}`);
      const arvore = await api(`/repos/${GH.repo}/git/trees`, { method: "POST", body: {
        base_tree: base.tree.sha, tree: caminhos.map((p) => ({ path: p, mode: "100644", type: "blob", sha: null })) } });
      const commit = await api(`/repos/${GH.repo}/git/commits`, { method: "POST", body: {
        message: mensagem, tree: arvore.sha, parents: [ref.object.sha] } });
      try {
        await api(`/repos/${GH.repo}/git/refs/heads/${ramo}`, { method: "PATCH", body: { sha: commit.sha, force: false } });
        return;
      } catch (e) {
        if (e.status !== 422 && e.status !== 409) throw e;
        await new Promise((ok) => setTimeout(ok, 800 + Math.random() * 1500)); // outro registro entrou antes
      }
    }
    throw new ErroGitHub(409, "não consegui apagar agora, tente de novo");
  }

  /* Apaga um projeto: a pasta em projetos/, os arquivos enviados e o vídeo e a capa em Releases > videos. */
  async function apagarProjeto(id) {
    const projeto = await arquivosDaPasta(`projetos/${id}`, GH.ramo);
    await removerDoRamo(GH.ramo, projeto, "Excluir projeto: " + id);
    const enviados = await arquivosDaPasta(`p/${id}`, RAMO_ENVIOS);
    await removerDoRamo(RAMO_ENVIOS, enviados, "Excluir arquivos enviados: " + id);
    try {
      const rel = await api(`/repos/${GH.repo}/releases/tags/videos`);
      for (const a of rel.assets || []) {
        if (a.name === `${id}.mp4` || a.name.startsWith(`${id}-capa`)) {
          await api(`/repos/${GH.repo}/releases/assets/${a.id}`, { method: "DELETE" });
        }
      }
    } catch (e) {
      if (e.status !== 404) throw e;
    }
  }

  // ---------- workflows ----------
  async function chamarWorkflow(arquivo, entradas) {
    await api(`/repos/${GH.repo}/actions/workflows/${arquivo}/dispatches`, { method: "POST", body: { ref: GH.ramo, inputs: entradas } });
  }

  /* Execução mais recente do workflow para este projeto, iniciada depois de 'desde' (Date). */
  async function execucao(arquivo, projeto, desde) {
    const d = await api(`/repos/${GH.repo}/actions/workflows/${arquivo}/runs?event=workflow_dispatch&per_page=15`);
    const limite = desde ? desde.getTime() - 60000 : 0;
    const achada = (d.workflow_runs || []).find((r) => (r.display_title || "").includes(projeto) && new Date(r.created_at).getTime() >= limite);
    return achada || null;
  }

  async function conferirAcesso() {
    const repo = await api(`/repos/${GH.repo}`);
    if (!repo.permissions || !repo.permissions.push) {
      throw new ErroGitHub(403, "a chave funciona, mas não tem permissão para gravar no projeto one-feed");
    }
    try {
      await api(`/repos/${GH.repo}/actions/workflows?per_page=1`);
    } catch (e) {
      throw new ErroGitHub(403, "a chave precisa também da permissão Actions (leitura e gravação)");
    }
    return repo;
  }

  Object.assign(GH, { ErroGitHub, api, lerArquivo, lerJSON, salvarArquivo, listarPasta, enviarArquivo, baixarEnviado,
    listarEnviados, chamarWorkflow, execucao, conferirAcesso, paraBase64, deBase64, apagarProjeto });
  raiz.GH = GH;
})(this);
