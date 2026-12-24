# One Feed

Um vídeo, todas as redes, cada uma no seu horário. O One Feed publica o mesmo vídeo no
**Instagram**, **Facebook**, **YouTube (Shorts)**, **TikTok** e **LinkedIn**, com um horário
(e, se quiser, uma legenda) diferente para cada rede.

## Editor (o jeito principal)

Abra **https://corretor-fettuccia.github.io/one-feed/editor/**. São três etapas:

1. **Editar:** adicione vídeos e fotos, corte, mude a ordem (arrastando na linha do tempo), a velocidade,
   aplique máscaras, escolha uma música grátis (Openverse, licença livre para uso comercial) ou envie a sua,
   ponha narração (voz sintética ou a sua gravada) e escolha a capa.
   Também dá para pôr **textos** (fontes, cores, contorno/caixa/sombra, efeitos de entrada, saída e contínuos,
   como máquina de escrever, deslizar, pop, pulsar e balançar) e **GIFs/adesivos** por cima do vídeo, **sobrepor
   vídeos e fotos** (faixa Sobrepor, com tamanho, posição, máscara e volume próprios) e criar
   **animações com pontos (keyframes)**: marque pontos no tempo e o clipe, o texto ou o GIF se move, cresce,
   gira ou some entre eles. As contas ficam em `onefeed/animacao.py` e `pagina/editor/edicao.js`
   (`tests/test_animacao.py` confere que dão o mesmo resultado); `onefeed/camadas.py` desenha textos e GIFs.
2. **Legendas:** o One Feed ouve os clipes, escreve o que você falou (palavra por palavra) e você corrige o
   que precisar. Escolha o estilo das letras, a cor do destaque, a posição e o tamanho.
3. **Publicar:** título, legenda do post, e para cada rede o seu horário (ou "assim que ficar pronto") e,
   se quiser, uma legenda própria. **Agendar publicações** monta o vídeo no GitHub e agenda tudo.

Na primeira vez o editor pede uma **chave de acesso do GitHub** (fine-grained, só deste repositório, com
**Contents** e **Actions** em Read and write). Ela fica guardada só no navegador onde foi colada.

Como funciona por dentro:
- Os arquivos enviados ficam no ramo **envios** (em partes de 8 MB, porque o navegador não consegue
  mandar arquivos para Releases). A edição fica em `projetos/<projeto>/edicao.json`.
- **Actions > Transcrever fala** (`transcrever.py`, com faster-whisper) grava `transcricao.json`.
- **Actions > Montar vídeo do editor** (`renderizar.py`) junta tudo com o FFmpeg, manda o vídeo e a capa
  para **Releases > Vídeos agendados** e cria o `projeto.json`. Daí em diante é o mesmo agendamento de sempre.
- A prévia do editor e a montagem usam as mesmas regras (`pagina/editor/edicao.js` e `onefeed/edicao.py`);
  `tests/test_edicao.py` confere que as duas dão o mesmo resultado.

## Agendar um vídeo pronto (sem o editor)

1. **Envie o vídeo.** Abra **Releases > Vídeos para agendar**, clique no lápis (**Edit**), arraste o
   `.mp4` para a caixa de arquivos e clique em **Update release**. Aceita até 2 GB.
   - Quer uma legenda com várias linhas? Envie junto um `.txt` com o **mesmo nome** do vídeo
     (`apto-centro.mp4` → `apto-centro.txt`).
   - Quer uma capa? Envie a imagem também (vale no Instagram e no YouTube).
2. **Agende.** Abra **Actions > Agendar vídeo > Run workflow** e preencha:
   - **Vídeo:** o nome do arquivo (ex.: `apto-centro.mp4`) ou um link direto;
   - **Título** e **Legenda** (na legenda, `//` pula linha; vazio = usa o `.txt`);
   - **um horário por rede**, de Brasília: `16/12/2026 09:00`, `agora`, ou vazio para não publicar ali.
3. **Pronto.** O projeto é criado em `projetos/`, o vídeo vai para **Releases > Vídeos agendados** e
   sai da entrada. A cada 30 minutos (às hh:07 e hh:37), **Publicar agendados** confere a agenda e publica o
   que chegou na hora. O horário é aproximado: o GitHub pode atrasar alguns minutos.

## Acompanhar e mudar

Cada vídeo é uma pasta em `projetos/` com um `projeto.json`. Em cada publicação aparece:

- `"status": "agendado"`: esperando a hora;
- `"status": "publicado"`, com o `id` do post e o `publicado_em`;
- `"status": "erro"`, com o motivo: tenta de novo na rodada seguinte, até 3 vezes;
- `"status": "falhou"`: desistiu. Corrija o motivo e troque para `"agendado"` para tentar de novo.

Para mudar um horário ou a legenda de uma rede só, edite o `projeto.json` no GitHub (lápis). Uma
publicação pode ter `"legenda"` e `"titulo"` próprios; sem eles, vale o do projeto. Modelo em
`exemplos/projeto-modelo.json`.

## Configuração (uma vez)

1. **GitHub Pages:** em **Settings > Pages**, no campo **Source**, escolha **GitHub Actions**. É de lá
   que a Meta baixa o vídeo para o Facebook e o Instagram.
2. **Chaves das redes**, em **Settings > Secrets and variables > Actions**.
   **Regra: todas as chaves do One Feed são exclusivas dele.** Nenhum token, app ou cliente é
   compartilhado com outro projeto: cada rede tem um app próprio chamado "One Feed".
   Assim, revogar, renovar ou ter um problema num projeto nunca afeta o outro. Os únicos valores
   repetidos são os IDs das contas (`FB_PAGE_ID` e `IG_USER_ID`), que não são chaves.
   Rede sem chave não publica e o motivo aparece no `projeto.json`.
   - **Facebook e Instagram:** app próprio na Meta. `META_TOKEN` (exclusivo), `FB_PAGE_ID`, `IG_USER_ID`.
   - **YouTube:** projeto próprio no Google Cloud. `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN`.
     Sem a auditoria da API do YouTube, o vídeo fica **Privado**.
   - **TikTok:** app próprio no TikTok for Developers. `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`,
     `TIKTOK_REFRESH_TOKEN` e `SECRETS_TOKEN` (fine-grained token do GitHub só deste repositório, com
     **Secrets: Read and write**, para guardar a chave nova que o TikTok entrega a cada uso).
     Sem a auditoria do TikTok, o post sai privado ou vai como rascunho.
   - **LinkedIn:** app próprio no LinkedIn Developers. `LINKEDIN_TOKEN` (vale 60 dias).
3. **Site (editor e página de conexão):** é publicado sozinho a cada mudança em `pagina/`
   (**Actions > Publicar site e editor**). O endereço `.../one-feed/conectar/` precisa estar cadastrado como
   URI de redirecionamento no Google e no TikTok.

As páginas de downloads (**Vídeos para agendar** e **Vídeos agendados**) são criadas sozinhas pelo
workflow **Preparar páginas de downloads**.

## Arquivos

- `agendar.py`: cria o projeto a partir do formulário.
- `agenda.py`: confere o que chegou na hora e monta o plano da rodada.
- `publicar.py`: publica cada item do plano na sua rede e anota o resultado.
- `onefeed/projetos.py`: leitura dos projetos e das datas (fuso de Brasília).
- `onefeed/redes/`: Meta (Facebook e Instagram), YouTube, TikTok e LinkedIn.
- `testar.py` e **Actions > Testar conexões**: confere as chaves de cada rede sem publicar nada.
- `config.json`: `max_por_execucao` (publicações por rodada) e `tentativas`.
- `pagina/editor/`: o editor (roda no navegador). `renderizar.py`, `transcrever.py` e `onefeed/render.py`,
  `onefeed/legendas.py`, `onefeed/edicao.py`, `onefeed/envios.py`: a montagem do vídeo.

Testes: `python -m unittest discover -s tests`.

## Próximas etapas

- Máscara "Recorte da pessoa" (separar a pessoa do fundo).
- Limpeza automática do ramo **envios** quando ele crescer muito.
