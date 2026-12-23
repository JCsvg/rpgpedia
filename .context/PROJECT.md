# RPGPedia

Site estático (React, TypeScript, Vite) de fichas, mesa virtual e campanhas para F&M 2.5.2. Item 12 do ciclo do github-portifolio (2026-12-23). Demo em https://jcsvg.github.io/rpgpedia/ (Pages por Actions, `.github/workflows/pages.yml`).

## Onde está cada coisa

- `src/regras/`: cálculos da ficha (com páginas do livro) e dados.
- `src/mapa/`: modelo da cena, importador das cenas de Revoada, geometria (visão, luz, áreas), desenho em canvas, sons.
- `src/ui/`: telas. Identidade: volume de mangá (branco, preto, retícula, azul #2438e8; vermelho só no 20 natural e em perigo), Dela Gothic One e Zen Kaku Gothic New.
- `test/` (vitest) e `e2e/demo.mjs` (playwright-core com /usr/bin/chromium).

## Regras do projeto

- Texto de regra e lore não entram no repo: só números e nomes. Nada de arte de terceiros nem dos mapas autorais de Revoada.
- Dados de exemplo são genéricos (personagem "de exemplo", mapa de uma escola).

## Falta (não feito)

- Partida pela internet (WebRTC ou backend) e, com backend: contas, convites com permissão de edição, perfis públicos, comunidade compartilhada, denúncia e moderação.
- Ficha: multiclasse, habilidades de especialização, talentos, aptidões, limites de feitiços por nível.
- Mesa: pinça para zoom no celular (há botões), iluminação colorida, imagem de fundo do mapa inteiro, importar as artes do editor de Revoada.
- Campanha: técnicas como item separado no acervo (o tipo existe no modelo, sem tela).

## Conferir com o JC

- Kamo, "a partir do nível 10, soma o modificador de Constituição ao total": lido como uma única vez.
- Ordem das fórmulas veio do livro v2.5.2; o exemplo do nível 1 (p. 44) é teste automatizado.
