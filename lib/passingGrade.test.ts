import { describe, expect, it } from 'vitest';
import { DEFAULT_SKD_PASSING_GRADE, evaluatePassingGrade, isOfficialSkdScale, parsePassingGrade, resolvePassingGrade } from './passingGrade';
import type { Question, Tryout } from './types';

function paper(): Tryout {
  const categories = [...Array(30).fill('TWK'), ...Array(35).fill('TIU'), ...Array(45).fill('TKP')] as Question['category'][];
  return { id: 1, name: 'SKD', type: 'SKD', passingGrade: { ...DEFAULT_SKD_PASSING_GRADE }, isTrial: false, durationMin: 100, sortOrder: 0, startDate: null, endDate: null, createdAt: '', updatedAt: '',
    questions: categories.map((category, id) => ({ id, category, question: 'Soal', correctAnswer: category === 'TKP' ? null : 0,
      questionImage: null, explanation: null, explanationImage: null, createdAt: '', updatedAt: '',
      options: Array.from({ length: 5 }, (_, i) => ({ id: id * 5 + i, questionId: id, optionIndex: i, optionText: String(i), optionImage: null, tkpValue: category === 'TKP' ? i + 1 : i === 0 ? 5 : 0 })),
    })),
  };
}
const scores = { twkScore: 65, tiuScore: 80, tkpScore: 166, totalScore: 311 };

describe('passing grade policy', () => {
  it('defaults existing SKD definitions to the official thresholds and disables SKB targets', () => {
    expect(resolvePassingGrade('SKD', null)).toEqual(DEFAULT_SKD_PASSING_GRADE);
    expect(resolvePassingGrade('SKB', undefined)).toEqual({ type: 'SKB', target: null });
  });

  it.each([
    { type: 'SKD', preset: 'custom', twk: -1, tiu: 80, tkp: 166 },
    { type: 'SKD', preset: 'custom', twk: '65', tiu: 80, tkp: 166 },
    { type: 'SKD', preset: 'cpns-2026', twk: 64, tiu: 80, tkp: 166 },
    { type: 'SKD', preset: 'custom', twk: 1.5, tiu: 80, tkp: 166 },
    { type: 'SKD', preset: 'custom', twk: 2147483648, tiu: 80, tkp: 166 },
  ])('rejects malformed or falsely labelled official policies: %j', (policy) => {
    expect(parsePassingGrade(policy, 'SKD')).toBeNull();
  });

  it('passes at the exact thresholds and requires every category even when the total is high', () => {
    expect(evaluatePassingGrade(paper(), scores).overall).toBe(true);
    const failed = evaluatePassingGrade(paper(), { twkScore: 130, tiuScore: 75, tkpScore: 200, totalScore: 405 });
    expect(failed.overall).toBe(false);
    expect(failed.categories.TIU).toEqual({ threshold: 80, passed: false });
  });

  it('withholds status for legacy single-point papers and incomplete official papers without rescaling', () => {
    const legacy = paper();
    legacy.questions[0].options[0].tkpValue = 1;
    expect(isOfficialSkdScale(legacy.questions)).toBe(false);
    expect(evaluatePassingGrade(legacy, scores).overall).toBeNull();
    expect(evaluatePassingGrade({ ...paper(), questions: [] }, scores).overall).toBeNull();
    expect(evaluatePassingGrade({ ...paper(), passingGradeUnavailable: true }, scores).overall).toBeNull();
  });

  it('can assess a compatible old snapshot with no policy and keeps custom scales explicit', () => {
    expect(evaluatePassingGrade({ ...paper(), passingGrade: undefined }, scores).overall).toBe(true);
    const custom = { ...paper(), questions: [], passingGrade: { type: 'SKD', preset: 'custom', twk: 13, tiu: 16, tkp: 166 } as const };
    expect(evaluatePassingGrade(custom, { twkScore: 13, tiuScore: 16, tkpScore: 166, totalScore: 195 }).overall).toBe(true);
  });

  it('uses equivalent 13/16/166 thresholds for frozen single-point history without changing scores', () => {
    const legacy = { ...paper(), passingGrade: undefined };
    legacy.questions = legacy.questions.map((question) => question.category === 'TKP' ? question : { ...question, options: question.options.map((option, index) => ({ ...option, tkpValue: index === question.correctAnswer ? 1 : 0 })) });
    const saved = { twkScore: 13, tiuScore: 16, tkpScore: 166, totalScore: 195 };
    const result = evaluatePassingGrade(legacy, saved);
    expect(result.overall).toBe(true);
    expect(result.categories.TWK).toEqual({ threshold: 13, passed: true });
    expect(result.categories.TIU).toEqual({ threshold: 16, passed: true });
    expect(result.description).toContain('skor tersimpan');
    expect(saved).toEqual({ twkScore: 13, tiuScore: 16, tkpScore: 166, totalScore: 195 });
    expect(evaluatePassingGrade(legacy, { ...saved, twkScore: 12, tkpScore: 220, totalScore: 248 }).overall).toBe(false);
  });

  it('uses the available linked question weights for results without snapshots', () => {
    const legacy = { ...paper(), passingGrade: undefined, passingGradeUsesCurrentQuestions: true };
    legacy.questions = legacy.questions.map((question) => question.category === 'TKP' ? question : { ...question, options: question.options.map((option, index) => ({ ...option, tkpValue: index === question.correctAnswer ? 1 : 0 })) });
    const result = evaluatePassingGrade(legacy, { twkScore: 13, tiuScore: 16, tkpScore: 166, totalScore: 195 });
    expect(result.overall).toBe(true);
    expect(result.categories.TWK?.threshold).toBe(13);
    expect(result.description).toContain('soal yang terhubung saat ini');
  });

  it('keeps actual five-point historical scores on 65/80/166 thresholds', () => {
    const legacy = { ...paper(), passingGrade: undefined };
    const result = evaluatePassingGrade(legacy, { twkScore: 15, tiuScore: 20, tkpScore: 166, totalScore: 201 });
    expect(result.categories.TWK?.threshold).toBe(65);
    expect(result.overall).toBe(false);
  });

  it('does not invent a national SKB target and compares configured targets inclusively', () => {
    const skb = { ...paper(), type: 'SKB' as const };
    expect(evaluatePassingGrade(skb, scores).overall).toBeNull();
    const configured = { ...skb, passingGrade: { type: 'SKB', target: 350 } as const };
    expect(evaluatePassingGrade(configured, { ...scores, totalScore: 350 }).overall).toBe(true);
    expect(evaluatePassingGrade(configured, { ...scores, totalScore: 349 }).overall).toBe(false);
    expect(parsePassingGrade({ type: 'SKB', target: 0 }, 'SKB')).toBeNull();
    expect(parsePassingGrade({ type: 'SKB', target: -1 }, 'SKB')).toBeNull();
  });
});
