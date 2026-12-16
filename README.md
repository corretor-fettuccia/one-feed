# One Feed

Um vídeo, todas as redes, cada uma no seu horário. O One Feed publica o mesmo vídeo no
**Instagram**, **Facebook**, **YouTube (Shorts)**, **TikTok** e **LinkedIn**, com um horário
(e, se quiser, uma legenda) diferente para cada rede.

A entrada é **um vídeo pronto, feito por você**. O editor (cortes, trilha, legendas pela sua fala, máscaras,
narração) vem nas próximas etapas e vai gerar esse vídeo.

## Como agendar um vídeo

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
3. **Página de conexão (YouTube e TikTok):** rode **Actions > Publicar página de conexão**. O resumo
   mostra o endereço `.../one-feed/conectar/`, que precisa estar cadastrado como URI de redirecionamento
   no Google e no TikTok.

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

Testes: `python -m unittest discover -s tests`.

## Próximas etapas

1. Editor web (GitHub Pages): montar o vídeo, trilha, narração por TTS, capa, prévia e agendamento por rede.
2. Legendas pela sua fala: detecção da fala no vídeo, transcrição palavra por palavra e revisão.
3. Edição de áudio, remover silêncios e máscaras.
