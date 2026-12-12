#!/usr/bin/env node
// Builds src/words.js, the secret-word list for the hangman game.
//
// Usage:
//   node scripts/filter-words.js <src-dir>            # writes src/words.js
//   node scripts/filter-words.js <src-dir> --dump     # prints the candidates, writes nothing
//
// <src-dir> holds the files `lexico`, `icf` and `conjugações` downloaded from
// https://github.com/fserb/pt-br at commit SOURCE_SHA below (MIT, see
// src/words.LICENSE.md). The script makes no network calls and is deterministic:
// the same input files always produce the same output.
//
// Stages (counts are printed to stderr):
//   1. lexico entries, NFC
//   2. charset: lowercase PT-BR letters only (no hyphen, space, ü, digits)
//   3. length: 6 to 8 letters
//   4. frequency: ICF <= ICF_CUTOFF (lower ICF = more frequent), or in INCLUDE
//   5. not a verb form (present in `conjugações`), unless in VERB_HOMOGRAPHS
//   6. no plural / adverb endings (-s, -mente), unless in SINGULAR_S
//   7. not in EXCLUDE (manual review)
//   8. balance: per length, every INCLUDE word plus the most frequent of the
//      rest, up to PER_LENGTH words
//   9. plus EXTRA (hand-picked from the words stage 8 cut), minus the word of
//      the day schedule in src/daily-words.js, so the two never share a word

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DAILY_WORDS } from '../src/daily-words.js';

const SOURCE_REPO = 'fserb/pt-br';
const SOURCE_SHA = '93ba2a6f3b2f85262fba72df09d448c6bb2fa50a';
const ICF_CUTOFF = 11.5;
const LETTERS = /^[a-záàâãéêíóôõúç]+$/;

// Everyday nouns and adjectives that are spelled exactly like a verb form
// (e.g. "abraço" is also "eu abraço"). The noun reading is the one people
// know, so they survive stage 5.
const VERB_HOMOGRAPHS = [
  'abraço', 'abrigo', 'acordo', 'advogado', 'agenda', 'agulha', 'alarme',
  'alerta', 'alimento', 'almoço', 'amarelo', 'aparelho', 'arquivo', 'asfalto',
  'atraso', 'aumento', 'aventura', 'azeite', 'balança', 'balanço',
  'brilho', 'brinde', 'cadastro', 'caminho', 'cansado', 'casado',
  'centro', 'chamado', 'cheiro', 'cheque', 'cimento', 'colorido', 'começo',
  'completo', 'concerto', 'concurso', 'conforto', 'contente', 'contrato',
  'controle', 'conversa', 'costume', 'costura', 'cozinha', 'cuidado', 'debate',
  'deputado', 'desafio', 'descanso', 'desconto', 'desculpa', 'desejo',
  'desenho', 'deserto', 'desfile', 'destaque', 'destino', 'detalhe',
  'diploma', 'dourado', 'emprego', 'encontro', 'endereço', 'ensino', 'equipe',
  'escova', 'esforço', 'esmalte', 'espaço', 'espelho', 'espuma', 'estado',
  'estoque', 'estranho', 'estrela', 'estudo', 'exemplo', 'fermento', 'figura',
  'filtro', 'fracasso', 'governo', 'guarda', 'impacto', 'imposto', 'ingresso',
  'inteiro', 'inveja', 'lanche', 'limite', 'maneira', 'mergulho', 'mistura',
  'modelo', 'motivo', 'namorado', 'namoro', 'objetivo', 'objeto', 'obrigado',
  'oferta', 'orgulho', 'ouvido', 'passeio', 'pedido', 'perfeito', 'perfume',
  'pergunta', 'pesado', 'pesquisa', 'piloto', 'planta', 'preguiça', 'preparo',
  'processo', 'programa', 'projeto', 'queixa', 'receita', 'recheio', 'recorde',
  'reforma', 'registro', 'reserva', 'resgate', 'respeito', 'resumo', 'retorno',
  'retrato', 'revista', 'sagrado', 'salgado', 'secreto', 'segredo', 'seguro',
  'sentido', 'sobrado', 'socorro', 'soldado', 'sorteio', 'suporte', 'tabela',
  'teclado', 'tecido', 'telefone', 'torneio', 'trabalho', 'treino', 'trilha',
  'triunfo', 'vacina', 'varejo', 'vestido', 'visita',
  // also in INCLUDE (rarer than ICF_CUTOFF)
  'brinco', 'cometa', 'fantasia', 'formiga', 'vassoura',
];

// Singular nouns and adjectives ending in -s, which stage 6 would otherwise
// drop as plurals.
const SINGULAR_S = ['chinês', 'francês', 'japonês', 'ônibus', 'simples'];

// Concrete, everyday words (food, animals, objects, clothes, jobs, nature)
// that every Brazilian knows but that news-heavy corpora rank as rare, so they
// miss ICF_CUTOFF. They skip stage 4 and the stage 8 cap; every other stage
// still applies (a typo or verb form here is reported as a warning).
const INCLUDE = [
  // food
  'abacate', 'abacaxi', 'abóbora', 'acerola', 'alface', 'amendoim', 'ameixa',
  'baunilha', 'biscoito', 'bolacha', 'bolinho', 'bombom', 'canjica',
  'castanha', 'cenoura', 'cereja', 'chiclete', 'cocada', 'coxinha', 'empada',
  'farofa', 'feijoada', 'gelatina', 'gengibre', 'goiaba', 'goiabada',
  'hortelã', 'iogurte', 'lasanha', 'linguiça', 'macarrão', 'maionese',
  'mandioca', 'maracujá', 'melancia', 'mexerica', 'mingau', 'morango',
  'mostarda', 'paçoca', 'pamonha', 'panqueca', 'pastel', 'pepino', 'pêssego',
  'picolé', 'pimentão', 'pirulito', 'pitanga', 'polenta', 'presunto',
  'quindim', 'rapadura', 'salsicha', 'sardinha', 'sorvete', 'tapioca',
  'torrada', 'vinagre',
  // animals
  'abelha', 'cabrito', 'camarão', 'camelo', 'canguru', 'capivara', 'caracol',
  'coruja', 'elefante', 'esquilo', 'formiga', 'galinha', 'girafa', 'golfinho',
  'gorila', 'jabuti', 'jacaré', 'joaninha', 'lagarta', 'lagosta', 'macaco',
  'minhoca', 'mosquito', 'ovelha', 'papagaio', 'pinguim', 'raposa', 'sereia',
  'tubarão', 'tucano',
  // home and objects
  'almofada', 'âncora', 'armazém', 'baralho', 'bandeja', 'barraca', 'barril',
  'cachecol', 'caneca', 'caneta', 'chaleira', 'chaminé', 'chaveiro',
  'chinelo', 'chuveiro', 'cobertor', 'colchão', 'cortina', 'envelope',
  'esponja', 'estojo', 'fralda', 'gaiola', 'gaveta', 'lençol', 'lixeira',
  'maleta', 'mochila', 'moldura', 'parafuso', 'pijama', 'poltrona',
  'sabonete', 'sacola', 'telhado', 'tesoura', 'tigela', 'tijolo', 'toalha',
  'torneira', 'vassoura',
  // clothes and accessories
  'bermuda', 'brinco', 'casaco', 'chapéu', 'chuteira', 'gravata', 'jaqueta',
  'pulseira', 'sandália',
  // music, play and celebration
  'bolinha', 'boneco', 'confete', 'fantasia', 'flauta', 'fogueira',
  'medalha', 'pandeiro', 'peteca', 'sanfona', 'saxofone', 'tambor', 'troféu',
  'trompete', 'violino',
  // people and jobs
  'ajudante', 'bombeiro', 'carteiro', 'detetive', 'inventor', 'madrinha',
  'maestro', 'padeiro', 'padrinho', 'palhaço', 'pedreiro', 'pescador',
  'pintor', 'pirata', 'porteiro', 'vizinho',
  // nature and places
  'bosque', 'caverna', 'cascata', 'cometa', 'coqueiro', 'diamante', 'foguete',
  'galáxia', 'girassol', 'moinho', 'neblina', 'orquídea', 'palmeira',
  'pérola', 'pirâmide', 'riacho', 'tronco', 'trovão', 'vulcão',
  // adjectives
  'corajoso', 'cremoso', 'esperto', 'fabuloso', 'generoso', 'gentil',
  'honesto', 'luminoso', 'quieto', 'redondo', 'saboroso', 'valente',
];

// Final size per length: INCLUDE words plus the most frequent of the rest.
const PER_LENGTH = 330;

// Good words that the PER_LENGTH cap cut, picked one by one. Do NOT just raise
// PER_LENGTH instead: what is left below the cap still holds swear words, names
// and grim words that were never added to EXCLUDE.
const EXTRA = [
  'abrigo', 'adesivo', 'agulha', 'alívio', 'altitude', 'ângulo', 'anônimo', 'antena', 'aprendiz',
  'aquário', 'árbitro', 'armário', 'asfalto', 'bacalhau', 'bagagem', 'balada', 'balança', 'balcão',
  'barreira', 'basquete', 'beijinho', 'bilhão', 'bilhete', 'boletim', 'bondade', 'brinde', 'bronze',
  'cabine', 'caderno', 'caixinha', 'calçada', 'cansaço', 'cansado', 'capacete', 'cartório', 'carvão',
  'caseiro', 'catedral', 'célula', 'cerâmica', 'certidão', 'cheque', 'cimento', 'cintura', 'círculo',
  'coberta', 'colheita', 'contente', 'convívio', 'correia', 'costume', 'costura', 'criatura',
  'cristal', 'crochê', 'crônica', 'curioso', 'defeito', 'delicado', 'delícia', 'deserto', 'desfile',
  'dinâmico', 'diploma', 'elevação', 'escova', 'espuma', 'esquina', 'estante', 'estável', 'estímulo',
  'estômago', 'extrato', 'fachada', 'fantasma', 'fermento', 'fígado', 'filhote', 'filósofo',
  'flexível', 'fortuna', 'fracasso', 'fresco', 'fumaça', 'futsal', 'garganta', 'garrafa', 'gerador',
  'ginásio', 'goleiro', 'gráfica', 'gramado', 'gratidão', 'herança', 'humilde', 'impulso', 'infinito',
  'injeção', 'inovador', 'invenção', 'japonês', 'joelho', 'jogada', 'lâmpada', 'lanche', 'lanterna',
  'lareira', 'legenda', 'leilão', 'maratona', 'marcador', 'marinho', 'mecânico', 'mergulho',
  'milagre', 'mineral', 'monitor', 'monstro', 'moradia', 'mosaico', 'natação', 'nervoso', 'notável',
  'noturno', 'olímpico', 'orelha', 'oriental', 'oxigênio', 'pânico', 'panorama', 'paralelo',
  'pássaro', 'pincel', 'placar', 'planalto', 'plantão', 'poeira', 'porção', 'portão', 'postal',
  'poupança', 'preguiça', 'preparo', 'proteína', 'quarenta', 'quintal', 'rapidez', 'recado',
  'receptor', 'recheio', 'reflexo', 'remédio', 'resgate', 'retrato', 'ridículo', 'ritual', 'rodovia',
  'salada', 'salgado', 'secador', 'selvagem', 'semanal', 'sensor', 'sertão', 'sétimo', 'sigilo',
  'similar', 'sincero', 'síntese', 'sobrado', 'sobrinho', 'soldado', 'subida', 'suspense', 'tanque',
  'tatuagem', 'terraço', 'térreo', 'tesouro', 'textura', 'típico', 'torcedor', 'trajeto', 'triunfo',
  'tropical', 'umidade', 'urgente', 'vacina', 'vegetal', 'viajante', 'vínculo', 'visível', 'volante',
  'xadrez', 'zagueiro',
];

// Manual review: candidates that pass the mechanical filters but break the
// game's rules.
const EXCLUDE = [
  // function words: pronouns, adverbs, prepositions, conjunctions
  'afinal', 'alguém', 'alguma', 'apesar', 'aquela', 'aquele', 'aquilo',
  'bastante', 'comigo', 'conosco', 'contigo', 'contra', 'contudo', 'daquele',
  'daquilo', 'debaixo', 'dentre', 'dentro', 'diante', 'durante', 'embaixo',
  'embora', 'enquanto', 'entanto', 'exceto', 'mediante', 'naquela', 'naquele',
  'nenhum', 'ninguém', 'perante', 'porque', 'porquê', 'portanto', 'próprio',
  'qualquer', 'quando', 'quanto', 'repente', 'sempre', 'sequer', 'talvez',
  'também', 'todavia',
  // feminine forms of adjectives / participles (masculine kept when present)
  'aberta', 'absoluta', 'avançada', 'bonita', 'branca', 'casada', 'coletiva',
  'composta', 'contínua', 'criada', 'direta', 'divina', 'enviada', 'errada',
  'fechada', 'francesa', 'futura', 'inglesa', 'italiana', 'lançada', 'latina',
  'ligada', 'máxima', 'médica', 'mínima', 'morena', 'negativa', 'olhada',
  'orgânica', 'passada', 'pequena', 'perdida', 'plástica', 'positiva',
  'prévia', 'primeira', 'privada', 'quarta', 'quinta', 'seguida', 'segunda',
  'sonora', 'terceira', 'traseira', 'última',
  // infinitives
  'clicar',
  // proper names, places, brands, clubs, holidays
  'áfrica', 'alberto', 'almeida', 'amaral', 'américa', 'andrade', 'angola',
  'augusto', 'barbosa', 'batista', 'bernardo', 'bíblia', 'brasil', 'caetano',
  'canadá', 'carolina', 'catarina', 'cristo', 'ferreira', 'flamengo', 'frança',
  'holanda', 'isabel', 'israel', 'juliana', 'machado', 'maranhão', 'mariana',
  'marina', 'monteiro', 'moreira', 'nogueira', 'oliveira', 'páscoa',
  'patrícia', 'paraíba', 'paraná', 'paulista', 'pereira', 'rafael', 'recife',
  'ribeirão', 'ribeiro', 'roberto', 'rodrigo', 'salvador', 'santana',
  'santiago', 'silveira', 'teresa', 'vanessa', 'vicente', 'vieira', 'xavier',
  // Portugal-only spellings
  'aluguer', 'blogue', 'concelho', 'contacto', 'desporto', 'registo', 'sector',
  // English loanwords
  'design', 'designer', 'diesel', 'download', 'fashion', 'gospel', 'hardware',
  'master', 'notebook', 'ranking', 'resort', 'shopping', 'single', 'software',
  'standard', 'tablet', 'trailer', 'website', 'workshop',
  // legal, bureaucratic or too abstract
  'acórdão', 'âmbito', 'docente', 'edital', 'ementa', 'espírita', 'estatuto',
  'fixação', 'inciso', 'inserção', 'intuito', 'judicial', 'jurídico',
  'obtenção', 'plenário', 'relator', 'salarial', 'seletivo', 'sentença',
  'temática', 'teologia', 'tribunal', 'unitário',
  'acervo', 'adesão', 'aspecto', 'autoria', 'auxílio', 'cobrança', 'conceito',
  'conduta', 'contexto', 'corporal', 'critério', 'dimensão', 'eficácia',
  'emissão', 'entidade', 'essência', 'gestão', 'gestor', 'hipótese',
  'inclusão', 'integral', 'mandato', 'mérito', 'mestrado', 'nutrição',
  'ocupação', 'ofício', 'regime', 'restante', 'retirada', 'titular', 'tópico',
  'usuário',
  // adverbs / comparatives that also read as nouns or adjectives
  'amanhã', 'melhor',
  // club names, religion-specific
  'comunhão', 'cristão', 'grêmio', 'tricolor',
  // euphemism for a swear word
  'carvalho',
  // second pass: dull bureaucratic words, names and loanwords near the cut
  'colocada', 'filipe', 'freire', 'layout', 'márcio', 'matriz', 'módulo',
  'núcleo', 'operação', 'oposição', 'percurso', 'postagem', 'prévio',
  'recepção', 'redução', 'regional', 'remoto', 'resenha', 'servidor',
  'votação',
  // grim, violent, medical, sexual or offensive for a family group
  'amante', 'câncer', 'criminal', 'ditadura', 'denúncia', 'doença', 'doente',
  'execução', 'explosão', 'extinção', 'guerra', 'idiota', 'infecção',
  'inferno', 'prisão', 'sangue', 'sexual', 'síndrome', 'terror', 'tráfico',
  'tragédia', 'violação', 'virgem', 'vítima', 'cadeia',
  'cirurgia', 'conflito', 'exército', 'incêndio', 'inimigo',
];

const len = (w) => [...w].length;

function readLines(dir, name) {
  return fs
    .readFileSync(path.join(dir, name), 'utf8')
    .normalize('NFC')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function filterWords(dir, log = () => {}) {
  const lexico = readLines(dir, 'lexico');
  const conj = new Set(readLines(dir, 'conjugações'));
  const icf = new Map(
    readLines(dir, 'icf').map((line) => {
      const [w, v] = line.split(',');
      return [w, Number(v)];
    }),
  );
  const homographs = new Set(VERB_HOMOGRAPHS);
  const singularS = new Set(SINGULAR_S);
  const include = new Set(INCLUDE);
  const exclude = new Set(EXCLUDE);

  let words = [...new Set(lexico)];
  log('1 lexico', words);
  words = words.filter((w) => LETTERS.test(w));
  log('2 charset', words);
  words = words.filter((w) => len(w) >= 6 && len(w) <= 8);
  log('3 length 6-8', words);
  words = words.filter((w) => include.has(w) || (icf.has(w) && icf.get(w) <= ICF_CUTOFF));
  log(`4 icf <= ${ICF_CUTOFF} or INCLUDE`, words);
  words = words.filter((w) => !conj.has(w) || homographs.has(w));
  log('5 not a verb form', words);
  words = words.filter((w) => singularS.has(w) || !/(s|mente)$/.test(w));
  log('6 no -s / -mente', words);

  // A list entry that never reaches stage 7 is a typo, a verb form or stale.
  const reached = new Set(words);
  const lists = { EXCLUDE, VERB_HOMOGRAPHS, SINGULAR_S, INCLUDE, EXTRA };
  for (const [name, list] of Object.entries(lists)) {
    for (const w of list) if (!reached.has(w)) log(`warning: ${name} entry unused: ${w}`);
    if (new Set(list).size !== list.length) log(`warning: ${name} has duplicates`);
  }
  for (const w of [...VERB_HOMOGRAPHS, ...SINGULAR_S, ...INCLUDE, ...EXTRA]) {
    if (exclude.has(w)) log(`warning: both allowed and excluded: ${w}`);
  }

  words = words.filter((w) => !exclude.has(w));
  log('7 manual exclusions', words);

  // Missing ICF (INCLUDE only) sorts as rarest; ties break alphabetically.
  const rank = (w) => icf.get(w) ?? Infinity;
  const byFreq = (a, b) => rank(a) - rank(b) || a.localeCompare(b, 'pt-BR');
  const kept = [];
  for (const n of [6, 7, 8]) {
    const ofLen = words.filter((w) => len(w) === n);
    const fixed = ofLen.filter((w) => include.has(w));
    const rest = ofLen.filter((w) => !include.has(w)).sort(byFreq);
    kept.push(...fixed, ...rest.slice(0, Math.max(0, PER_LENGTH - fixed.length)));
  }
  log(`8 ${PER_LENGTH} per length`, kept);

  const reviewed = new Set(words);
  const daily = new Set(DAILY_WORDS);
  words = [...new Set([...kept, ...EXTRA.filter((w) => reviewed.has(w))])]
    .filter((w) => !daily.has(w))
    .sort((a, b) => a.localeCompare(b, 'pt-BR'));
  log('9 plus EXTRA, minus daily words', words);
  return words;
}

function render(words) {
  const lines = words.map((w) => `  '${w}',`).join('\n');
  return `// Generated by \`node scripts/filter-words.js <src-dir>\` from ${SOURCE_REPO}@${SOURCE_SHA}.
// Do not edit by hand: change the filters or lists in scripts/filter-words.js and re-run.
// Source license: see src/words.LICENSE.md.
export const WORDS = [
${lines}
];
`;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const [dir, flag] = process.argv.slice(2);
  if (!dir) {
    console.error('usage: node scripts/filter-words.js <src-dir> [--dump]');
    process.exit(1);
  }
  const log = (stage, ws) => {
    if (!ws) return console.error(stage);
    const per = [6, 7, 8].map((n) => ws.filter((w) => len(w) === n).length);
    console.error(`${stage}: ${ws.length}` + (ws.every((w) => len(w) <= 8 && len(w) >= 6) ? ` (6/7/8: ${per.join('/')})` : ''));
  };
  const words = filterWords(dir, log);
  if (flag === '--dump') {
    console.log(words.join('\n'));
  } else {
    const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'words.js');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, render(words));
    console.error(`wrote ${out}`);
  }
}
