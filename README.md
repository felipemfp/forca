# Forca

Forca em português para jogar e desafiar amigos no WhatsApp. Você adivinha uma palavra de 6 a 8 letras e manda o link do desafio; quem recebe joga a mesma palavra e pode responder com o próprio resultado.

No ar em https://forca.felipemfp.dev. Ideia e plano em [docs/ideas/forca-desafio.md](docs/ideas/forca-desafio.md) e [tasks/plan.md](tasks/plan.md).

## Como funciona o link

```
https://forca.felipemfp.dev/d/7-2/#<palavra>.<nome>
                            │   │  └─ palavra (XOR + base64url) e nome de quem desafiou
                            │   └──── desfecho: 0–5 erros, ou x (perdeu)
                            └──────── tamanho da palavra
```

O caminho escolhe uma das 21 páginas pré-geradas, e é dele que o WhatsApp monta o preview (título e imagem com o resultado). O `#` nunca vai para o servidor, então a palavra não aparece no preview. A palavra só está disfarçada, não escondida.

## Rodar

Precisa de Node 22+.

```bash
npm ci
npm test
npm run dev
```

`npm run dev` gera `dist/` e serve em http://localhost:8787. Para abrir um desafio local, jogue até o fim e use "Copiar mensagem".

## Build e deploy

`npm run build` roda os testes e gera `dist/`: a home, as 21 páginas `/d/<6|7|8>-<0..5|x>/`, uma imagem de preview 1200×630 para cada (Satori + resvg, mesma ilustração do jogo) e os arquivos do jogo. A build falha se alguma imagem não for PNG ou passar de 300KB.

O deploy é um Cloudflare Worker só com arquivos estáticos (`wrangler.jsonc`), ligado ao repo pelo Workers Builds:

- comando de build no painel: `npm ci` (só instala; a build de verdade é o `build.command` do `wrangler.jsonc`, que o wrangler roda antes de cada deploy)
- comando de deploy: o padrão (`npx wrangler deploy`)
- push na `main` publica em `forca.felipemfp.dev`; PRs ganham URL de preview

Para checar a configuração sem publicar: `npx -y wrangler@4 deploy --dry-run`.

## Lista de palavras

`src/words.js` é gerado por `scripts/filter-words.js`; fonte, licença e o comando para regerar estão em [src/words.LICENSE.md](src/words.LICENSE.md).
