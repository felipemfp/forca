# Forca — Desafio por link

## Problem Statement

Como fazer uma forca em português em que eu jogo uma palavra, mando o desafio no grupo do WhatsApp e o preview do link já provoca quem recebe a tentar a mesma palavra?

**Para quem:** grupos de amigos e família no WhatsApp.
**Sucesso:** no ar, funcionando, com o preview certo no WhatsApp. Sem meta de uso.

## Recommended Direction

Site 100% estático (HTML/JS puro), servido como arquivos estáticos num Cloudflare Worker, igual ao futrivia, em `forca.felipemfp.dev`. Cada partida sorteia uma palavra de 6 a 8 letras de uma lista curada. No fim, o jogo monta o link `/d/<tamanho>-<erros>/#<palavra-codificada>.<nome>` e um texto pronto com emoji para o WhatsApp.

O preview sai de **22 páginas pré-geradas**: 3 tamanhos × 7 desfechos (venceu com 0–5 erros, ou perdeu no 6º), mais a home. Cada uma tem `og:title`, `og:description` e uma `og:image` PNG própria. O robô do WhatsApp não executa JS e ignora o `#`, então a palavra e o nome viajam no fragmento sem aparecer no preview. Quem recebe joga a mesma palavra e, ao terminar, ganha o próprio link de resposta, que leva à mesma palavra e à página do seu resultado. A cadeia continua no grupo sem backend nenhum.

A qualidade está nos detalhes de português: normalização de acento e cedilha, lista revisada à mão e teclado A–Z grande em tela, que funcione no navegador embutido do WhatsApp.

## Key Assumptions to Validate

- [x] O WhatsApp monta o preview a partir de `og:*` estático, com `og:image` PNG 1200×630 absoluta. Validado no [futrivia](https://github.com/felipemfp/futrivia).
- [x] Caminhos diferentes do mesmo domínio ganham previews diferentes. Validado no [ondepassa](https://github.com/felipemfp/ondepassa) (`/flamengo` vs `/vasco`).
- [x] O `#` não entra no preview: o fragmento nunca é enviado ao servidor (RFC 3986), então o robô do WhatsApp pede só o caminho. Conferido no WhatsApp depois do deploy (2026-12-06).
- [ ] Dá para montar uma lista boa de ~500–1000 palavras. Teste: um script filtra uma lista de frequência com licença aberta, depois revisão manual.
- [ ] O jogo funciona no navegador embutido do WhatsApp. Teste: abrir o link de dentro do app nos dois sistemas.

## Premissas aceitas

- O nome de quem desafia não aparece no preview (o site é estático e o nome vai no `#`). Ele aparece na mensagem de quem enviou e dentro do jogo.
- A palavra no link é só disfarçada (base64url com XOR simples), não secreta. Entre amigos, aceitável. Codificar a própria palavra, não um índice, para que editar a lista não quebre links antigos.
- Acentos: apertar A revela A/Á/Ã/Â/À; C revela C/Ç. Na tela aparece a grafia original.

## MVP Scope

**Dentro:** jogo da forca (6 erros, boneco em SVG), teclado A–Z em tela, normalização de acentos, lista curada, codificação da palavra no `#`, nome do desafiante (pedido uma vez, guardado em `localStorage`), 22 páginas OG geradas por script na build, botão "Compartilhar no WhatsApp" (`wa.me/?text=`) e Web Share API como alternativa, cadeia de respostas.

## Not Doing (and Why)

- **og:image dinâmica / edge function**: o projeto é estático, e as 21 variações cobrem o que importa no preview.
- ~~**Palavra do dia igual para todos**~~: entrou em 2026-12-12, junto com o contador de palavras acertadas. Ver "Palavra do dia e progresso" no README.
- **O desafiante escolher a palavra**: precisa validar contra o dicionário e filtrar palavrão; fica para a v2.
- **Ranking, contas, estatísticas no servidor**: não há backend, e o público é um grupo de amigos.
- **Esconder a palavra contra trapaça**: num site estático é impossível, e entre amigos não importa.
- **Analytics**: o sucesso é "no ar e funcionando". Se quiser medir a cadeia depois, um contador sem cookies resolve.

## Open Questions

- De qual lista de frequência em PT-BR vem a lista, e com qual licença?
- ~~Onde hospedar?~~ Cloudflare Workers com arquivos estáticos, em `forca.felipemfp.dev`.

Plano de implementação: [`tasks/plan.md`](../../tasks/plan.md). Tarefas: [`tasks/todo.md`](../../tasks/todo.md).
