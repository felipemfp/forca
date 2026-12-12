# Word list source and license

`src/words.js` and `src/daily-words.js` are derived from the PT-BR dictionary collection by Fernando Serboncini.

- Source: https://github.com/fserb/pt-br
- Commit: `93ba2a6f3b2f85262fba72df09d448c6bb2fa50a`
- Files used: `lexico` (word list), `icf` (inverse corpus frequency), `conjugações` (verb forms, used to exclude them)
- License: MIT

## Regenerate

```sh
SHA=93ba2a6f3b2f85262fba72df09d448c6bb2fa50a
DIR="$(mktemp -d)"
curl -sSfL -o "$DIR/lexico" "https://raw.githubusercontent.com/fserb/pt-br/$SHA/lexico"
curl -sSfL -o "$DIR/icf" "https://raw.githubusercontent.com/fserb/pt-br/$SHA/icf"
curl -sSfL -o "$DIR/conjugações" "https://raw.githubusercontent.com/fserb/pt-br/$SHA/conjuga%C3%A7%C3%B5es"
node scripts/filter-words.js "$DIR"
node --test test/words.test.js
```

The filter stages, the frequency cutoff and the hand-curated allow and exclusion lists live in `scripts/filter-words.js`.

## MIT License (from the source repository)

Copyright 2021 Fernando Serboncini

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
