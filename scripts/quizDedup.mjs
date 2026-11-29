/**
 * What makes two quiz questions THE SAME question even when the words differ. Used by quizMerge.mjs, quizgen/topup.mjs
 * and the test src/test/quizNoRepeats.test.ts, so a repeat can neither be added nor shipped.
 *
 *   isRepeat(a, b)  — certainly the same: the same content words and the same right answer.
 *   isSuspect(a, b) — the same words asking for the same thing, or the same right answer and wordings close enough that a
 *                     person must decide. A pair that really is two
 *                     questions is written in scripts/quiz-distinct.json; anything else makes the test fail.
 * A question here is { question, options, correctAnswerIndex }.
 */
const plain = (s) =>
  String(s).normalize('NFKD').replace(/[ً-ٰٟـ̀-ͯ]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase();

// Letters, digits and symbols (an emoji puzzle IS its symbols); the Arabic article and a leading و/ب/ل are dropped.
const words = (s) =>
  plain(s).replace(/[^\p{L}\p{N}\p{S}\p{M}‍]+/gu, ' ').trim().split(' ').filter(Boolean)
    .map((w) => w.replace(/^[وبل]?ال(?=...)/, '').replace(/^لل(?=...)/, ''));

const wordSet = (s) => new Set(words(s));
const FILL = wordSet(
  'ما ماذا من هو هي في على الى عن مع دولة مدينة نادي منتخب اللاعب لاعب كرة القدم الفيلم فيلم المصري المصرية المسلسل مسلسل مسرحية ' +
  'الذي التي كبرى غزوة اسم شخصية دور عام سنة رواية بطولة رسمية the a an of in is are which what who was were did does do to s name called',
);
const SYNONYMS = new Map();
for (const group of ['اخرج مخرج اخرجت مخرجة', 'جسد جسدت ادي ادت لعب لعبت قدم قدمت قدمها اداها جسدها', 'كتب مولف كاتب', 'وقت وقعت', 'played portrayed', 'directed director', 'wrote writer']) {
  const [first, ...rest] = group.split(' ').map((w) => words(w)[0]);
  rest.forEach((w) => SYNONYMS.set(w, first));
}

/** What is being asked FOR (a city, a year, a film …): FILL drops these words, so they are compared on their own. */
const ASKS = wordSet('مدينة عام سنة فيلم مسلسل مسرحية');
const cache = new WeakMap();
export function profile(q) {
  let p = cache.get(q);
  if (!p) {
    // «في أي عام وُلد الكاتب X» and «... وُلد X» ask one thing: the trade in front of a name does not make it another question
    const text = q.question
      .replace(/\((19|20)\d\d\)/g, ' ')
      .replace(/_/g, ' ')
      .replace(/^(في أي عام (?:وُلد|توفي)) (?:العالم|الكاتب|الفنان|اللاعب|لاعب كرة القدم|(?:العسكري|السياسي)(?: المصري)?)(?= )/u, '$1');
    const tokens = new Set(words(text).filter((w) => !FILL.has(w)).map((w) => SYNONYMS.get(w) ?? w));
    const answer = words(q.options[q.correctAnswerIndex]).filter((w) => w !== 'م' && w !== 'the');
    const quoted = [...q.question.matchAll(/[«"“']([^«»"”']{2,60})[»"”']/g)].map((m) => words(m[1]).join(' ')).filter(Boolean);
    // the answer with its vowel letters and spaces out: «أبو ظبي»/«أبوظبي», «داكار»/«دكار» are one answer
    const bones = answer.join('').replace(/[اوي]/g, '').replace(/ه$/, '');
    const asks = [...new Set(words(text).filter((w) => ASKS.has(w)))].map((w) => (w === words('سنة')[0] ? words('عام')[0] : w)).sort().join(' ');
    p = { asks, tokens, bones, key: [...tokens].sort().join(' '), answer: answer.join(' '), answerWords: new Set(answer), quoted: new Set(quoted), numbers: (q.question.match(/\d+/g) ?? []).sort().join(',') };
    cache.set(q, p);
  }
  return p;
}

const within = (a, b) => [...a].every((x) => b.has(x));
const sameAnswer = (a, b) => a.answer === b.answer;
const nearAnswer = (a, b) => sameAnswer(a, b) || (a.answerWords.size > 0 && b.answerWords.size > 0 && (within(a.answerWords, b.answerWords) || within(b.answerWords, a.answerWords)));

/** The text as the app compares it (contentKey): the very same words are one question, whatever its answers say. */
const sameText = (a, b) => a.question.replace(/\s+/g, ' ').trim() === b.question.replace(/\s+/g, ' ').trim();

export function isRepeat(a, b) {
  if (sameText(a, b)) return true;
  const x = profile(a), y = profile(b);
  return x.key === y.key && sameAnswer(x, y);
}

const grams = (w) => { const g = new Set(); const s = ` ${w} `; for (let i = 0; i < s.length - 1; i++) g.add(s.slice(i, i + 2)); return g; };
/** 0..1 — how alike two words are spelled (آرسنال / ارسنال, كارلوس / كارلس). */
const spelled = (a, b) => { const x = grams(a), y = grams(b); let n = 0; for (const g of x) if (y.has(g)) n++; return (2 * n) / (x.size + y.size); };

const sameQuestion = (x, y) => x.tokens.size > 0 && x.key === y.key && x.asks === y.asks;

export function isSuspect(a, b) {
  const x = profile(a), y = profile(b);
  // the same words asking for the same thing, whatever the answer says: «سيؤول»/«سول», «فرنسي»/«فرنسا», or one answer is wrong
  if (sameQuestion(x, y)) return true;
  if (!nearAnswer(x, y) && !(x.bones.length > 2 && x.bones === y.bones)) return false;
  if (x.key === y.key) return true;
  // the same sum under other names: «منى … 6 علب … 5» and «هدى … 5 علب … 6»
  if (x.numbers.includes(',') && x.numbers === y.numbers) return true;
  const onlyX = [...x.tokens].filter((t) => !y.tokens.has(t));
  const onlyY = [...y.tokens].filter((t) => !x.tokens.has(t));
  const shared = x.tokens.size - onlyX.length;
  if (shared === 0) return false;
  if (onlyX.length === 0 || onlyY.length === 0) return true; // one wording holds the other
  // the same words spelled another way (a different number is a different question)
  const close = (from, to) => from.every((t) => !/\d/.test(t) && to.some((u) => spelled(t, u) >= 0.7));
  if (close(onlyX, onlyY) && close(onlyY, onlyX)) return true;
  // the same quoted title asked about with the same answer
  if ([...x.quoted].some((t) => y.quoted.has(t))) return true;
  // mostly the same words
  return shared / (shared + onlyX.length + onlyY.length) >= 0.75;
}

/** Every pair (i < j) of `list` that `test` accepts. Only questions whose answers share a word are compared. */
export function pairs(list, test) {
  const byWord = new Map();
  list.forEach((q, i) => {
    const p = profile(q);
    new Set([...p.answerWords, `~${p.bones}`, `=${p.key}`, `?${list[i].question.replace(/\s+/g, ' ').trim()}`]).forEach((w) => (byWord.get(w) ?? byWord.set(w, []).get(w)).push(i));
  });
  const seen = new Set(), out = [];
  for (const ids of byWord.values()) {
    for (let a = 0; a < ids.length; a++) {
      for (let b = a + 1; b < ids.length; b++) {
        const k = ids[a] * 100000 + ids[b];
        if (seen.has(k)) continue;
        seen.add(k);
        if (test(list[ids[a]], list[ids[b]])) out.push([list[ids[a]], list[ids[b]]]);
      }
    }
  }
  return out;
}

/**
 * An index of the questions already in the bank: `find(q)` returns the first one `q` repeats or is too close to (or null),
 * `add(q)` adds one. For adding questions: whatever it finds must not go in.
 */
export function bankIndex(list = []) {
  const byWord = new Map();
  const texts = new Map();
  const keys = (q) => { const p = profile(q); return new Set([...p.answerWords, `~${p.bones}`, `=${p.key}`]); };
  const textOf = (q) => q.question.replace(/\s+/g, ' ').trim();
  const add = (q) => {
    texts.set(textOf(q), q);
    keys(q).forEach((w) => (byWord.get(w) ?? byWord.set(w, []).get(w)).push(q));
  };
  list.forEach(add);
  const find = (q) => {
    if (texts.has(textOf(q))) return texts.get(textOf(q));
    for (const w of keys(q)) {
      const hit = (byWord.get(w) ?? []).find((other) => isSuspect(q, other));
      if (hit) return hit;
    }
    return null;
  };
  return { add, find };
}
