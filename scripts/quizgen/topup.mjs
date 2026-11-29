#!/usr/bin/env node
/**
 * Adds NEW Wikidata questions to a section, never a repeat. Nothing already there is changed or renumbered.
 *   node scripts/quizgen/topup.mjs <ar|en> <section> <how many> [--dry]
 * Arabic ones go to src/data/gen/<section>Quiz.gen.json, English ones to the end of src/data/en/<section>Quiz.en.json.
 * The most famous subjects are taken first, the recipes in turn.
 * QUIZGEN_SKIP=id,id leaves recipes out (e.g. one whose Wikidata query keeps timing out); QUIZGEN_OFFLINE=1 uses the cache only.
 */
import { readFileSync } from 'node:fs';
import { build, fetchBands } from './lib.mjs';
import { RECIPES } from './recipes.mjs';
import { RECIPES_EN } from './recipes.en.mjs';
import { bankIndex } from '../quizDedup.mjs';
import { nextId, pathOf, read, wholeBank, write } from '../quizBank.mjs';
import { problemWith } from '../quizMerge.mjs';

const [lang, section, count, flag] = process.argv.slice(2);
const want = Number(count);
const all = (lang === 'en' ? RECIPES_EN : RECIPES).filter((r) => r.section === section && !(process.env.QUIZGEN_SKIP ?? '').split(',').includes(r.id));
if (!['ar', 'en'].includes(lang) || !all.length || !(want > 0)) {
  console.error('Usage: node scripts/quizgen/topup.mjs <ar|en> <football|general|history|cinema> <how many> [--dry]');
  process.exit(2);
}

const lists = [];
for (const r of all) {
  const { rows } = await fetchBands(r, r.bands);
  const minSl = r.minSl ?? { football: 30, general: 20, history: 10, cinema: 3 }[section];
  const qs = build({ ...r, minSl }, rows).sort((a, b) => b.sl - a.sl);
  qs.forEach((q, i) => (q.difficulty = Math.min(10, 1 + Math.floor((i / qs.length) * 10))));
  console.error(`${r.id}: ${qs.length} candidates`);
  if (qs.length) lists.push(qs);
}

// questions a person looked at and threw out (wrong or odd Wikidata facts): never picked again
const rejected = new Set(JSON.parse(readFileSync(new URL('./rejected.json', import.meta.url), 'utf8')));
const known = bankIndex(wholeBank(lang));
const picked = [];
const at = lists.map(() => 0);
while (picked.length < want) {
  let moved = false;
  for (let l = 0; l < lists.length && picked.length < want; l++) {
    while (at[l] < lists[l].length) {
      const { sl, _source, ...q } = lists[l][at[l]++];
      if (rejected.has(q.question) || problemWith(q, () => true) || known.find(q)) continue;
      known.add(q);
      picked.push(q);
      moved = true;
      break;
    }
  }
  if (!moved) break;
}

const gen = lang === 'ar';
const path = pathOf(section, lang, gen);
let id = nextId(section, lang, gen);
const added = picked.map((q) => ({ id: id++, ...q }));
if (flag !== '--dry' && added.length) write(path, [...read(path), ...added]);
console.log(`${lang} ${section}: asked ${want}, added ${added.length}${flag === '--dry' ? ' (dry run)' : ''}`);
