/** Reads and writes the quiz question files for the scripts, and hands out ids that were never used. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const SECTIONS = ['football', 'fawazeer', 'general', 'history', 'cinema'];
/** English ids are moved up by this much in the app (EN_ID_OFFSET in src/data/quizSections.ts). */
export const EN_OFFSET = 100000;
/** Generated Arabic questions are numbered from here. */
export const GEN_FIRST_ID = 10001;

export const pathOf = (section, lang, gen = false) =>
  resolve(ROOT, 'src/data', lang === 'en' ? `en/${section}Quiz.en.json` : gen ? `gen/${section}Quiz.gen.json` : `${section}Quiz.json`);

export function read(path) {
  if (!existsSync(path)) return [];
  const file = JSON.parse(readFileSync(path, 'utf8'));
  return Array.isArray(file) ? file : file.questions;
}

/** Writes the list back in the file's own shape and indentation. */
export function write(path, questions) {
  const raw = existsSync(path) ? readFileSync(path, 'utf8') : '{"questions":[]}';
  const file = JSON.parse(raw);
  const out = Array.isArray(file) ? questions : { ...file, ...(file.totalQuestions !== undefined ? { totalQuestions: questions.length } : {}), questions };
  const indent = raw.match(/^[[{]\r?\n( +)/)?.[1].length ?? 0;
  writeFileSync(path, JSON.stringify(out, null, indent) + (raw.endsWith('\n') ? '\n' : ''));
}

/** Every question of one language, all sections. */
export const wholeBank = (lang) => SECTIONS.flatMap((s) => [...read(pathOf(s, lang)), ...(lang === 'ar' ? read(pathOf(s, 'ar', true)) : [])]);

/**
 * Ids of removed questions (src/data/quizAliases.json). Players' progress is stored by id, so an id that was used once must
 * never be given to another question.
 */
export function retiredIds(section, lang) {
  const path = resolve(ROOT, 'src/data/quizAliases.json');
  if (!existsSync(path)) return [];
  return JSON.parse(readFileSync(path, 'utf8'))
    .filter(([quiz, id]) => quiz === `mcq:${section}` && (lang === 'en' ? id >= EN_OFFSET : id < EN_OFFSET))
    .map(([, id]) => (lang === 'en' ? id - EN_OFFSET : id));
}

/** The first id no question of this file ever had. */
export function nextId(section, lang, gen = false) {
  const used = [...read(pathOf(section, lang, gen)).map((q) => q.id), ...retiredIds(section, lang).filter((id) => lang === 'en' || (id >= GEN_FIRST_ID) === gen)];
  return used.reduce((max, id) => Math.max(max, id), gen ? GEN_FIRST_ID - 1 : 0) + 1;
}
