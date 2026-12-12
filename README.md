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

O modo desafio tem o seu link: `/r/<acertos>/#<acertos>.<palavras>.<nome>`. Ele leva a sequência inteira, na ordem. Quem passa da última palavra do link recebe uma continuação calculada da própria sequência (`chainWord` em `src/difficulty.js`), igual para todos. São 30 páginas de preview; a última serve de 30 acertos para cima. Mudar `src/words.js` muda a continuação dos links já enviados, mas não as palavras que eles levam.

## Palavra do dia e progresso

- **Página inicial:** `/` deixa escolher entre a palavra do dia, o modo desafio e as palavras livres. Um link de desafio pula essa tela e abre direto no jogo. A escolha fica no histórico do navegador (`src/home.js`), então o botão voltar leva para a página inicial e recarregar mantém o jogo aberto; na palavra livre, recarregar sorteia outra.
- **Palavra do dia:** uma por dia, igual para todo mundo, com uma tentativa só. Vira à meia-noite de São Paulo. Sai de `src/daily-words.js` pela data (`src/daily.js`), sem servidor. A ordem da lista é congelada: para estender, só acrescente no fim, e antes de 2027-12-13, quando as 366 palavras acabam e a lista recomeça (depois disso, mudar o tamanho muda a palavra de todos os dias).
- **Modo desafio:** o máximo de palavras com um boneco só (`src/run.js`). Os erros se acumulam de uma palavra para a outra, cada acerto devolve uma chance, e o sexto erro encerra a rodada. As palavras começam fáceis e chegam às mais difíceis na 12ª (`src/difficulty.js`): difícil é a palavra com letras raras, medida por quantos erros faria quem chuta as letras mais comuns primeiro. A rodada que vem de um link é comparada com quem mandou, não conta para o recorde e fica salva à parte: abrir o link de novo, ou a resposta a ele, mostra a rodada já jogada. A rodada fica salva, então sair ou recarregar não devolve chances nem troca a palavra. O recorde também fica salvo. A exceção é o navegador com armazenamento cheio ou bloqueado: aí tudo só dura até fechar ou recarregar a página.
- **Palavra livre:** sorteada entre as que o jogador ainda não acertou (`src/progress.js`). As que ele errou podem voltar. Quando acertar todas, o sorteio recomeça. Nenhuma palavra do dia está na lista livre, e um teste garante isso. Este modo não tem compartilhamento; o resultado da palavra do dia, do modo desafio e da resposta a um link tem.
- **Desafio por link:** joga a palavra do link mesmo que ela já tenha sido acertada, e não conta duas vezes.
- **Onde fica salvo:** no `localStorage` do navegador (`forca:won`, `forca:daily`, `forca:run`, `forca:best`, `forca:link-runs`). O navegador de dentro do WhatsApp, o Safari e o Chrome têm cada um o seu, e limpar os dados do site zera a contagem.

## Rodar

Precisa de Node 22+.

```bash
npm ci
npm test
npm run dev
```

`npm run dev` gera `dist/` e serve em http://localhost:8787. Para abrir um desafio local, jogue a palavra do dia até o fim e use "Copiar mensagem".

## Build e deploy

`npm run build` roda os testes e gera `dist/`: a home, as 21 páginas `/d/<6|7|8>-<0..5|x>/`, as 30 `/r/<1..30>/`, uma imagem de preview 1200×630 para cada (Satori + resvg, mesma ilustração do jogo) e os arquivos do jogo. A build falha se alguma imagem não for PNG ou passar de 300KB.

O deploy é um Cloudflare Worker só com arquivos estáticos (`wrangler.jsonc`), ligado ao repo pelo Workers Builds:

- comando de build no painel: `npm ci` (só instala; a build de verdade é o `build.command` do `wrangler.jsonc`, que o wrangler roda antes de cada deploy)
- comando de deploy: o padrão (`npx wrangler deploy`)
- push na `main` publica em `forca.felipemfp.dev`; PRs ganham URL de preview

Para checar a configuração sem publicar: `npx -y wrangler@4 deploy --dry-run`.

## Lista de palavras

`src/words.js` (818 palavras, jogo livre) é gerado por `scripts/filter-words.js`, que desconta as de `src/daily-words.js`; fonte, licença e o comando para regerar estão em [src/words.LICENSE.md](src/words.LICENSE.md).
