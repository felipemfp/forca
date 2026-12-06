# Implementation Plan: Forca — Desafio por link

Source spec: [`docs/ideas/forca-desafio.md`](../docs/ideas/forca-desafio.md)

## Overview

Site estático de forca em PT-BR: palavra aleatória de 6–8 letras, desafio enviado por link no WhatsApp, preview que muda conforme o resultado (22 páginas OG pré-geradas), palavra e nome do desafiante no `#` do link, e cadeia de respostas sem backend.

## Architecture Decisions

- **Vanilla:** HTML + CSS + JS em ES modules, sem framework e sem bundler. O que roda no navegador é exatamente o que está no repo.
- **Testes:** `node --test` (runner nativo do Node, sem dependência). A lógica pura (`src/game.js`, `src/challenge.js`, `src/words.js`) não toca no DOM, então é testada direto no Node.
- **Build = gerar páginas OG:** um script Node (`scripts/build.js`) gera `dist/` com a home, as 21 páginas `/d/<n>-<e>/index.html` e os PNGs. Como renderizar os PNGs fica decidido na Task 7, partindo do que já existe: o futrivia renderiza um SVG com Chromium headless (`tools/render-og.sh`) e o ondepassa monta o card em HTML com Satori (`src/web/og.ts`, `workers-og`) e confere tamanho/formato com `scripts/check-og.sh`.
- **Contrato do link (congelado na Task 5, antes da UI depender dele):** `/d/<tamanho>-<desfecho>/#<payload>`, com `desfecho` ∈ `0..5 | x` (vencer com 6 erros é impossível: o 6º erro é a derrota, x) e `payload` = base64url(XOR(palavra UTF-8)) + `.` + base64url(nome). Payload inválido → abre a home com partida nova, nunca uma tela quebrada.
- **Normalização:** comparação por letra sem diacrítico (`NFD` + remover `\p{M}`); a exibição mantém a grafia original.
- **Hospedagem: Cloudflare Workers com arquivos estáticos** (decidido por Felipe), no mesmo esquema do futrivia: Worker `forca` sem script, `wrangler.jsonc` com `assets.directory: "./dist"`, `previews: {}` e rota `forca.felipemfp.dev` com `custom_domain: true` (como no ondepassa). Deploy pela integração Git (Workers Builds): push na `main` publica em produção e cada PR ganha uma URL de preview via `npx wrangler preview`. Comando de build no painel: `node --test && node scripts/build.js`, então teste vermelho bloqueia o deploy. `wrangler` só via `npx -y wrangler@<versão fixa>`, sem instalação global. A Task 1 só cria o Worker e publica um esqueleto; o preview do WhatsApp já foi validado no futrivia (`og:*` estático) e no ondepassa (preview diferente por caminho), então não há spike.

## Task List

Detalhes, critérios e verificação em [`todo.md`](todo.md).

### Phase 1: Fundação
- [x] Task 1: Worker no Cloudflare com esqueleto no ar
- [x] Task 2: Lista de palavras curada

### Checkpoint: Fundação
- [ ] Home no ar em `forca.felipemfp.dev`, preview aparecendo no WhatsApp
- [ ] Lista com ≥500 palavras revisadas

### Phase 2: Jogo jogável
- [x] Task 3: Núcleo do jogo (lógica pura)
- [x] Task 4: UI jogável com palavra aleatória
- [x] Task 5: Codificação do desafio no fragmento

### Checkpoint: Jogo
- [ ] `node --test` verde
- [ ] Partida completa jogável no navegador do celular

### Phase 3: Desafio e preview
- [x] Task 6: Fluxo de desafio (gerar link e abrir link)
- [x] Task 7: Build das 22 páginas OG
- [x] Task 8: Cadeia de respostas

### Checkpoint: Desafio
- [ ] Link gerado no jogo abre a mesma palavra em outro aparelho
- [ ] Preview correto para cada desfecho

### Phase 4: No ar
- [ ] Task 9: Deploy e verificação final no WhatsApp

### Checkpoint: Completo
- [ ] Todos os critérios do MVP atendidos
- [ ] Pronto para revisão

## Parallelization

- Task 2 (lista) é independente de tudo, exceto a Task 4, que consome a lista.
- Tasks 3 e 5 são lógica pura sem arquivos em comum: dá para rodar em paralelo.
- A Task 7 depende só do contrato do link (Task 5) e pode andar junto com a Task 6.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Preview do WhatsApp não muda por caminho | Resolvido | Validado no ondepassa (`/flamengo` vs `/vasco`); o `#` nunca vai ao servidor. Task 9 confere de passagem. |
| Lista de palavras ruim (verbos conjugados, nomes próprios, palavras raras) | High | Script de filtro + revisão manual + teste que trava as regras de formato |
| Navegador embutido do WhatsApp quebra algo (Web Share, `localStorage`) | Med | Fallback: `wa.me/?text=`; `localStorage` envolto em try/catch |
| Acentos tratados errado | Med | Testes de normalização escritos antes do código (Task 3) |
| Licença da lista de frequência não permite redistribuir | Med | Escolher a fonte na Task 2 e registrar a licença no repo |

## Open Questions

- Fonte da lista de palavras e licença (Task 2).
