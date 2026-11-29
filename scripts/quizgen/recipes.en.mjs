/** The English counterparts of recipes.mjs (same Wikidata facts, English labels). Used by topup.mjs. */
const LABEL = 'SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }';
const q = (where) => `SELECT DISTINCT ?item ?itemLabel ?ans ?ansLabel ?sl WHERE { ${where} ?item wikibase:sitelinks ?sl. %BAND% ${LABEL} }`;
const PLAYER = '?item wdt:P106 wd:Q937857; wdt:P413 ?pos;';
const CLUB = '?item wdt:P31 wd:Q476028;';
const FILM = '?item wdt:P31 wd:Q11424; wdt:P495 wd:Q79;';
const SERIES = '?item wdt:P31 wd:Q5398426; wdt:P495 wd:Q79;';
const FAMOUS = [[100, 9999], [60, 100], [40, 60]];
const EGYPT = [[20, 9999], [10, 20], [6, 10], [4, 6], [3, 4], [2, 3]];
const r = (section, id, category, emoji, kind, where, ask, explain, extra = {}) =>
  ({ section, id: `en-${id}`, lang: 'en', category, emoji, kind, query: q(where), ask, explain, bands: FAMOUS, minSl: 40, ...extra });
const EG = { bands: EGYPT, minSl: 2 };

export const RECIPES_EN = [
  r('football', 'fb-nat', 'Players', '⚽', 'entity', `${PLAYER} wdt:P27 ?ans.`, (n) => `What is the nationality of footballer ${n}?`, (n, a) => `${n} is a footballer from ${a}.`),
  r('football', 'fb-birth', 'Players', '🎂', 'year', `${PLAYER} wdt:P569 ?ans.`, (n) => `In which year was footballer ${n} born?`, (n, a) => `${n} was born in ${a}.`),
  r('football', 'fb-founded', 'Clubs', '📅', 'year', `${CLUB} wdt:P571 ?ans.`, (n) => `In which year was the club ${n} founded?`, (n, a) => `${n} was founded in ${a}.`, { minSl: 40 }),
  r('general', 'g-painting', 'Art', '🎨', 'entity', '?item wdt:P31 wd:Q3305213; wdt:P170 ?ans.', (n) => `Who painted "${n}"?`, (n, a) => `"${n}" was painted by ${a}.`, { bands: [[60, 9999], [30, 60], [20, 30]], minSl: 20 }),
  r('general', 'g-novel', 'Literature', '📚', 'entity', '?item wdt:P31 wd:Q8261; wdt:P50 ?ans.', (n) => `Who wrote the novel "${n}"?`, (n, a) => `"${n}" was written by ${a}.`, { bands: [[60, 9999], [40, 60]] }),
  r('general', 'g-element', 'Science', '🧪', 'literal', '?item wdt:P31 wd:Q11344; wdt:P246 ?ans.', (n) => `What is the chemical symbol of ${n}?`, (n, a) => `The symbol of ${n} is ${a}.`),
  r('history', 'h-battle', 'Wars and battles', '⚔️', 'year', '?item wdt:P31 wd:Q178561; wdt:P585 ?ans.', (n) => `In which year was the ${n.replace(/^the\s+/i, '')} fought?`, (n, a) => `The ${n.replace(/^the\s+/i, '')} was fought in ${a}.`, { bands: [[60, 9999], [40, 60], [25, 40]], minSl: 25 }),
  r('history', 'h-war', 'Wars and battles', '⚔️', 'year', '?item wdt:P31 wd:Q198; wdt:P580 ?ans.', (n) => `In which year did the ${n.replace(/^the\s+/i, '')} begin?`, (n, a) => `The ${n.replace(/^the\s+/i, '')} began in ${a}.`),
  r('history', 'h-monarch-birth', 'Historical figures', '👑', 'year', '?item wdt:P106 wd:Q116; wdt:P569 ?ans.', (n) => `In which year was ${n} born?`, (n, a) => `${n} was born in ${a}.`),
  r('history', 'h-monarch-death', 'Historical figures', '👑', 'year', '?item wdt:P106 wd:Q116; wdt:P570 ?ans.', (n) => `In which year did ${n} die?`, (n, a) => `${n} died in ${a}.`),
  r('cinema', 'c-director', 'Egyptian films', '🎬', 'entity', `${FILM} wdt:P57 ?ans.`, (n) => `Who directed the Egyptian film "${n}"?`, (n, a) => `"${n}" was directed by ${a}.`, EG),
  r('cinema', 'c-year', 'Egyptian films', '🎬', 'year', `${FILM} wdt:P577 ?ans.`, (n) => `In which year was the Egyptian film "${n}" released?`, (n, a) => `"${n}" was released in ${a}.`, EG),
  r('cinema', 'c-writer', 'Egyptian films', '✍️', 'entity', `${FILM} wdt:P58 ?ans.`, (n) => `Who wrote the screenplay of the Egyptian film "${n}"?`, (n, a) => `The screenplay of "${n}" was written by ${a}.`, EG),
  r('cinema', 'c-actor', 'Egyptian stars', '⭐', 'year', '?item wdt:P106 wd:Q33999; wdt:P27 wd:Q79; wdt:P569 ?ans.', (n) => `In which year was the Egyptian performer ${n} born?`, (n, a) => `${n} was born in ${a}.`, EG),
  r('cinema', 'c-series', 'Egyptian series', '📺', 'entity', `${SERIES} wdt:P57 ?ans.`, (n) => `Who directed the Egyptian series "${n}"?`, (n, a) => `"${n}" was directed by ${a}.`, EG),
];
