# Tarefas: Forca — Desafio por link

Plano: [`plan.md`](plan.md). Spec: [`../docs/ideas/forca-desafio.md`](../docs/ideas/forca-desafio.md).

Testes: `node --test`. Build: `node scripts/build.js`.

**Status (PR #2):** Tasks 2–8 implementadas e testadas (`node --test`, navegador em 375×812). Tasks 1 e 9 têm todo o código no repo (`wrangler.jsonc`, CI, README); falta só o que depende do deploy real: conferir `forca.felipemfp.dev` no ar e colar os previews no WhatsApp (Android e iOS). Desvio do plano: 7 desfechos por tamanho, 22 páginas.

---

## Phase 1: Fundação

## Task 1: Worker no Cloudflare com esqueleto no ar

**Description:** O preview do WhatsApp já foi validado no futrivia (`og:*` estático) e no ondepassa (preview diferente por caminho), então não há spike. Esta tarefa monta o deploy no esquema do futrivia: `wrangler.jsonc` com o Worker `forca` servindo `./dist`, um `scripts/build.js` que por enquanto só copia `site/` para `dist/`, e um `site/index.html` mínimo com `og:*` da home. Felipe cria o Worker no painel ligado a `felipemfp/forca` (Workers Builds). Com isso, toda tarefa seguinte já tem URL https para abrir no celular e no navegador embutido do WhatsApp.

**Acceptance criteria:**
- [ ] Push na `main` publica em `https://forca.felipemfp.dev`; PR ganha URL de preview
- [ ] A home publicada tem `og:title`, `og:description` e `og:image` (absoluta, PNG 1200×630, <300KB)
- [ ] `npx -y wrangler@<versão> deploy --dry-run` passa localmente

**Verification:**
- [ ] `curl -s https://forca.felipemfp.dev/ | grep og:` mostra as tags certas
- [ ] Manual check: colar a URL no WhatsApp e ver o preview

**Dependencies:** None (o passo do painel é do Felipe)

**Files likely touched:**
- `wrangler.jsonc`, `package.json`, `scripts/build.js`
- `site/index.html`, `site/og/home.png`

**Estimated scope:** Small

## Task 2: Lista de palavras curada

**Description:** Montar `src/words.js` com ~500–1000 substantivos/adjetivos comuns em PT-BR de 6–8 letras, a partir de uma lista de frequência com licença aberta, filtrada por script e revisada à mão.

**Acceptance criteria:**
- [ ] `src/words.js` exporta um array com ≥500 palavras, sem duplicatas, todas com 6–8 letras e só letras (com acento/cedilha permitidos)
- [ ] Fonte e licença registradas em `src/words.LICENSE.md`
- [ ] Script de filtro reprodutível em `scripts/filter-words.js`

**Verification:**
- [ ] Tests pass: `node --test test/words.test.js` (tamanho, charset, sem duplicata, sem maiúscula inicial de nome próprio)
- [ ] Manual check: ler uma amostra aleatória de 50 e não encontrar verbo conjugado nem palavra rara

**Dependencies:** None

**Files likely touched:**
- `scripts/filter-words.js`
- `src/words.js`, `src/words.LICENSE.md`
- `test/words.test.js`

**Estimated scope:** Small

### Checkpoint: Fundação
- [ ] Home no ar em `forca.felipemfp.dev`, preview aparecendo no WhatsApp
- [ ] Lista aprovada
- [ ] Revisão com Felipe antes de seguir

---

## Phase 2: Jogo jogável

## Task 3: Núcleo do jogo (lógica pura)

**Description:** Módulo sem DOM que guarda o estado da partida: palavra, letras chutadas, erros (máx. 6), ganhou/perdeu, e máscara de exibição com a grafia original. Escrever primeiro os testes de todas as formas de falhar (acento, cedilha, chute repetido, chute após fim de jogo).

**Acceptance criteria:**
- [ ] Chutar `A` em `MAÇÃS` revela `A` e `Ã`; chutar `C` revela `Ç`
- [ ] Chute repetido não conta erro; chute após o fim não altera o estado
- [ ] 6 erros = perdeu; todas as letras reveladas = ganhou

**Verification:**
- [ ] Tests pass: `node --test test/game.test.js` (escritos antes do código)

**Dependencies:** None

**Files likely touched:**
- `src/game.js`
- `test/game.test.js`

**Estimated scope:** Small

## Task 4: UI jogável com palavra aleatória

**Description:** `index.html` que sorteia uma palavra da lista e permite jogar até o fim: boneco em SVG que avança a cada erro, teclado A–Z em tela com botões grandes, tela de fim com a palavra revelada e botão "jogar de novo".

**Acceptance criteria:**
- [ ] Partida completa (ganhar e perder) jogável só com o teclado em tela
- [ ] Teclas já usadas ficam desabilitadas e marcadas como acerto/erro
- [ ] Layout usável em 360px de largura, sem zoom

**Verification:**
- [ ] Manual check: jogar 3 partidas no celular (Chrome Android e Safari iOS)
- [ ] Console sem erros

**Dependencies:** Task 2, Task 3

**Files likely touched:**
- `index.html`, `src/ui.js`, `src/style.css`, `src/hangman.svg.js`

**Estimated scope:** Medium

## Task 5: Codificação do desafio no fragmento

**Description:** `encode({word, name})` → payload e `decode(payload)` → `{word, name}` ou `null`, seguindo o contrato do link em `plan.md`. Também `challengePath(length, outcome)` → `/d/7-2/`.

**Acceptance criteria:**
- [ ] Ida e volta preserva palavra com acento/cedilha e nome com emoji
- [ ] Payload truncado, vazio ou com lixo → `null` (nunca exceção)
- [ ] A palavra não aparece legível no payload

**Verification:**
- [ ] Tests pass: `node --test test/challenge.test.js`

**Dependencies:** None

**Files likely touched:**
- `src/challenge.js`
- `test/challenge.test.js`

**Estimated scope:** Small

### Checkpoint: Jogo
- [ ] `node --test` verde
- [ ] Partida completa no celular
- [ ] Revisão com Felipe

---

## Phase 3: Desafio e preview

## Task 6: Fluxo de desafio (gerar link e abrir link)

**Description:** Ao fim da partida, pedir o nome uma vez (guardado em `localStorage`), montar o link `/d/<n>-<e>/#<payload>` e o texto do WhatsApp com emoji, e compartilhar via Web Share API ou `wa.me/?text=`. Ao abrir um link de desafio, carregar a palavra do fragmento e mostrar "Fulano te desafiou".

**Acceptance criteria:**
- [ ] O link gerado, aberto em outro aparelho, carrega a mesma palavra e o nome
- [ ] Sem Web Share API, o botão abre `wa.me` com o texto
- [ ] `localStorage` indisponível não quebra o jogo (pede o nome toda vez)

**Verification:**
- [ ] Tests pass: `node --test test/share.test.js` (montagem do texto e do link)
- [ ] Manual check: gerar no celular A, abrir no B

**Dependencies:** Task 4, Task 5

**Files likely touched:**
- `src/share.js`, `src/ui.js`, `d/index.html` (shell que as páginas geradas reutilizam)
- `test/share.test.js`

**Estimated scope:** Medium

## Task 7: Build das 22 páginas OG

**Description:** `scripts/build.js` gera `dist/` com a home e as 21 páginas `/d/<6|7|8>-<0..5|x>/index.html`, cada uma com suas `og:*` e um PNG 1200×630 renderizado a partir de um template SVG. Reaproveitar o render de um dos projetos irmãos: Chromium headless como no futrivia (`tools/render-og.sh`) ou Satori como no ondepassa (`src/web/og.ts`), e a checagem de PNG <300KB de `scripts/check-og.sh`.

**Acceptance criteria:**
- [ ] `dist/` contém exatamente 22 HTMLs e 22 PNGs
- [ ] Cada HTML tem `og:image` absoluta apontando para um PNG que existe, <300KB
- [ ] Cada página carrega o mesmo jogo (o fragmento continua funcionando)

**Verification:**
- [ ] Tests pass: `node --test test/build.test.js` (roda a build num diretório temporário e confere contagem, tags e tamanhos)
- [ ] Manual check: abrir 3 PNGs e conferir o texto

**Dependencies:** Task 5 (contrato do caminho)

**Files likely touched:**
- `scripts/build.js`, `scripts/og-template.js`
- `test/build.test.js`, `package.json`

**Estimated scope:** Medium

## Task 8: Cadeia de respostas

**Description:** Quem termina um desafio recebe o próprio link de resposta (mesma palavra, caminho do seu desfecho, seu nome) e o texto "Respondi o desafio de Fulano: 1 erro".

**Acceptance criteria:**
- [ ] A resposta gera um link com a mesma palavra e o caminho do novo desfecho
- [ ] O texto cita quem desafiou
- [ ] Uma cadeia A → B → C funciona com a mesma palavra

**Verification:**
- [ ] Tests pass: `node --test test/share.test.js` (casos de resposta)
- [ ] Manual check: cadeia de 3 aparelhos ou abas

**Dependencies:** Task 6

**Files likely touched:**
- `src/share.js`, `src/ui.js`
- `test/share.test.js`

**Estimated scope:** Small

### Checkpoint: Desafio
- [ ] `node --test` verde, `node scripts/build.js` limpo
- [ ] Fluxo completo desafio → resposta funcionando
- [ ] Revisão com Felipe

---

## Phase 4: No ar

## Task 9: Deploy e verificação final no WhatsApp

**Description:** Garantir que o comando de build do Worker no painel é `node --test && node scripts/build.js` (agora gerando as 22 páginas em `dist/`), adicionar um workflow do GitHub Actions que roda `node --test` em PRs, e conferir o preview de todos os desfechos de um tamanho, com e sem `#` no link. (Já validado no ondepassa; aqui é só conferir que as 21 páginas saíram certas.)

**Acceptance criteria:**
- [ ] Site no ar em `https://forca.felipemfp.dev`, deploy automático na `main`
- [ ] Previews de `/d/7-0/` até `/d/7-x/` corretos no WhatsApp
- [ ] Jogo funciona no navegador embutido do WhatsApp (Android e iOS)
- [ ] README com a URL, como rodar os testes e como fazer a build

**Verification:**
- [ ] Manual check: prints dos previews e de uma partida dentro do WhatsApp
- [ ] PR com teste vermelho mostra o check falhando; build do Worker falha com teste vermelho

**Dependencies:** Task 7, Task 8

**Files likely touched:**
- `.github/workflows/test.yml`, `README.md`

**Estimated scope:** Small

### Checkpoint: Completo
- [ ] Todos os critérios do MVP atendidos
- [ ] Pronto para revisão
