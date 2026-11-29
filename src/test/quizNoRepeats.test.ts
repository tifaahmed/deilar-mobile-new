import { describe, expect, it, beforeEach } from 'vitest';
import { isRepeat, isSuspect, pairs } from '../../scripts/quizDedup.mjs';
import distinct from '../../scripts/quiz-distinct.json';
import aliases from '../data/quizAliases.json';
import { EN_ID_OFFSET, SECTIONS, sectionIn, type Question } from '../data/quizSections';
import { loadExtraQuestions } from '../data/quizExtra';
import { getProgress, recordProgress, unansweredOf } from '../utils/quizProgress';

/**
 * No question is ever asked twice, in the same words or in others, in one section or across two (owner, 2026-11-29).
 *
 * A failure names the two questions. If they ask the same thing, delete the NEW one (never an old one: players' progress is
 * stored by id). Only when they really are two different questions, add the printed key to scripts/quiz-distinct.json.
 */
type Q = Question & { quiz: string };
const bankOf = async (lang: 'ar' | 'en'): Promise<Q[]> =>
  (await Promise.all(SECTIONS.map(async (s) => {
    const own = sectionIn(s, lang).questions;
    const extra = lang === 'ar' ? await loadExtraQuestions(s.id) : [];
    return [...own, ...extra].map((q) => ({ ...q, quiz: s.key }));
  }))).flat();

const keyOf = (a: Q, b: Q) => [`${a.quiz.slice(4)}:${a.id}`, `${b.quiz.slice(4)}:${b.id}`].sort().join(' ');

describe.each(['ar', 'en'] as const)('the %s questions', (lang) => {
  it('never ask the same thing twice', async () => {
    const bank = await bankOf(lang);
    const reviewed = new Set<string>(distinct);
    const found = (pairs(bank, (a: Q, b: Q) => isRepeat(a, b) || isSuspect(a, b)) as Array<[Q, Q]>)
      .filter(([a, b]) => isRepeat(a, b) || !reviewed.has(keyOf(a, b)))
      .map(([a, b]) => `${keyOf(a, b)} | ${a.question} || ${b.question}`);
    expect(found.slice(0, 40)).toEqual([]);
  }, 120_000);

  it('never give a removed question’s id to another question', async () => {
    const ids = new Set((await bankOf(lang)).map((q) => `${q.quiz} ${q.id}`));
    const removed = (aliases as Array<[string, number, string, number]>).filter(([, id]) => id >= EN_ID_OFFSET === (lang === 'en'));
    expect(removed.filter(([quiz, id]) => ids.has(`${quiz} ${id}`))).toEqual([]);
    // and the question that stayed in its place exists
    expect(removed.filter(([, , quiz, id]) => !ids.has(`${quiz} ${id}`))).toEqual([]);
  });
});

describe('progress saved before the repeats were removed', () => {
  beforeEach(() => localStorage.clear());
  const list = aliases as Array<[string, number, string, number]>;
  const pool = (ids: number[]) => ids.map((id) => ({ id, question: `q${id}` }));

  it.each([['in the same section', true], ['in another section', false]])('counts a removed question as an answer to the one kept %s', (_where, same) => {
    const [from, fromId, to, id] = list.find(([a, , b]) => (a === b) === same)!;
    localStorage.setItem('deilar_quiz_progress_v2', JSON.stringify({ [from]: { stage: 1, seen: [fromId], solved: [fromId], stagesDone: 0, lifetime: { [fromId]: { right: 1, wrong: 0 } } } }));

    expect(unansweredOf(to, pool([id, 999999])).map((q) => q.id)).toEqual([999999]);
    expect(getProgress(from).solved).toEqual([fromId]); // what was saved is untouched
    expect(recordProgress(to, pool([id, 999999]), 999999, true).stageCompleted).toBe(true);
  });
});
