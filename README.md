# RPGPedia

Fichas, mesa virtual e editor de mapas para Feiticeiros & Maldições 2.5.2, direto no navegador.

**Demo: https://jcsvg.github.io/rpgpedia/**

![Mesa com a visão do mestre e a do jogador lado a lado](docs/mesa.png)

## O que dá para fazer

- **Fichas:** criação por valores fixos, compra por pontos ou 4d6; origem, especialização, perícias, resistências, vida, energia, defesa; técnica com feitiços que gastam energia; inventário; histórico; link de leitura e exportação em JSON.
- **Mesa:** paredes, portas, janelas, pisos, móveis, imagens próprias, vários andares ligados por escadas, grade quadrada, hexagonal ou livre, névoa de guerra, escuridão com luzes, régua e áreas (círculo, cone, linha), sons sintetizados, camada só do mestre, visões lado a lado, versões, PNG e JSON.
- **Campanhas:** iniciativa com condições por rodada, sessões com presença e resumo, diário com anotações privadas, biblioteca de PNJs e criaturas, convite por link.
- **Acervo:** fichas e mapas com versões, favoritos, notas, comentários e pacote para trocar com o grupo.

## Limites

É um site estático. Tudo fica no `localStorage` do navegador. A sincronia em tempo real acontece entre abas do mesmo navegador (por exemplo, a tela do jogador em um projetor). Não há conta, servidor, partida pela internet, perfis públicos nem moderação.

A ficha cobre uma especialização por personagem (sem multiclasse) e não calcula habilidades, talentos e aptidões: use os campos de ajuste.

## Rodar

```bash
npm install
npm run dev
npm test                       # regras, dados, geometria e importação
npm run build && npm run e2e   # percorre o site no Chromium do sistema
```

React, TypeScript, Vite e Canvas 2D. A visão dos personagens é um polígono calculado por lançamento de raios nas paredes (`src/mapa/geometria.ts`).

## Créditos

Projeto de fã, sem fins lucrativos. Os cálculos seguem o Livro de Regras v2.5.2 de Feiticeiros & Maldições, de Setsugiri e equipe; o texto das regras não faz parte deste repositório. Jujutsu Kaisen é de Gege Akutami.
